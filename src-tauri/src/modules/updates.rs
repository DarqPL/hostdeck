use crate::ssh::{pool::SshPool, terminal::TerminalManager, tunnel::TunnelManager};
use crate::AppState;
use std::sync::atomic::{AtomicUsize, Ordering};
use tauri::{ipc::Channel, utils::config::BundleType, AppHandle};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Default)]
pub struct Updates {
    pending: tokio::sync::Mutex<Option<(Update, Vec<u8>)>>,
    transfers: AtomicUsize,
}

#[derive(serde::Serialize, serde::Deserialize, PartialEq)]
pub struct Activity {
    pub(crate) servers: usize,
    terminals: usize,
    tunnels: usize,
    transfers: usize,
}

pub struct Transfer<'a>(&'a AtomicUsize);

impl Drop for Transfer<'_> {
    fn drop(&mut self) {
        self.0.fetch_sub(1, Ordering::Relaxed);
    }
}

fn supported(bundle: Option<BundleType>) -> bool {
    matches!(bundle, Some(BundleType::Nsis | BundleType::Msi))
}

pub fn enabled(app: &AppHandle) -> bool {
    supported(tauri::utils::platform::bundle_type())
        && app.config().plugins.0.contains_key("updater")
}

impl Updates {
    pub fn track_transfer(&self) -> Transfer<'_> {
        self.transfers.fetch_add(1, Ordering::Relaxed);
        Transfer(&self.transfers)
    }

    pub async fn activity(&self, state: &AppState) -> Activity {
        self.snapshot(&state.ssh_pool, &state.terminals, &state.tunnels)
            .await
    }

    pub(crate) async fn snapshot(
        &self,
        pool: &SshPool,
        terminals: &TerminalManager,
        tunnels: &TunnelManager,
    ) -> Activity {
        Activity {
            servers: pool.connected_summary().await.len(),
            terminals: terminals.active_count().await,
            tunnels: tunnels.list(None).len(),
            transfers: self.transfers.load(Ordering::Relaxed),
        }
    }

    pub async fn download(
        &self,
        app: AppHandle,
        version: String,
        progress: Channel<u64>,
    ) -> Result<(), String> {
        if !enabled(&app) {
            return Err("Updater unavailable".into());
        }
        let mut pending = self.pending.lock().await;
        *pending = None;
        let update = app
            .updater()
            .map_err(|e| e.to_string())?
            .check()
            .await
            .map_err(|e| e.to_string())?
            .filter(|u| u.version == version && u.download_url.scheme() == "https")
            .ok_or("Release changed")?;
        let mut received = 0;
        let mut previous = 0;
        let bytes = update
            .download(
                |chunk, total| {
                    received += chunk as u64;
                    if let Some(size) = total.filter(|size| *size > 0) {
                        let percent = (received * 100 / size).min(100);
                        if percent != previous {
                            previous = percent;
                            let _ = progress.send(percent);
                        }
                    }
                },
                || {},
            )
            .await
            .map_err(|e| e.to_string())?;
        *pending = Some((update, bytes));
        Ok(())
    }

    pub async fn install(&self, state: &AppState, confirmed: Activity) -> Result<bool, String> {
        let mut pending = self.pending.lock().await;
        if self.activity(state).await != confirmed {
            return Ok(false);
        }
        let (update, bytes) = pending.take().ok_or("No downloaded update")?;
        update.install(bytes).map_err(|e| e.to_string())?;
        Ok(true)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn portable_builds_cannot_install_updates() {
        assert!(!supported(None));
        assert!(supported(Some(BundleType::Nsis)));
        assert!(supported(Some(BundleType::Msi)));
    }

    #[test]
    fn finished_transfers_leave_the_active_count() {
        let updates = Updates::default();
        let first = updates.track_transfer();
        let second = updates.track_transfer();
        assert_eq!(updates.transfers.load(Ordering::Relaxed), 2);
        drop(first);
        assert_eq!(updates.transfers.load(Ordering::Relaxed), 1);
        drop(second);
        assert_eq!(updates.transfers.load(Ordering::Relaxed), 0);
    }
}
