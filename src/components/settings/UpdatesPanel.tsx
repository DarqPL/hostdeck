import { useEffect, useRef, useState } from "react";
import { Clock, Download, ExternalLink, PackageCheck, RefreshCw, RotateCw, SkipForward } from "lucide-react";
import { api, type UpdateActivity } from "../../lib/api";
import { installedVersion, releasesUrl } from "../../lib/appUpdates";
import { useT } from "../../lib/i18n";
import { useUpdateStore } from "../../stores/updateStore";

export function UpdatesPanel() {
  const { t } = useT();
  const {
    available, skipped, checking, hasResult, manualError, check, skip,
    downloading, progress, ready, downloadFailed, download,
  } = useUpdateStore();
  const [linkFailed, setLinkFailed] = useState(false);
  const [supported, setSupported] = useState(false);
  const [activity, setActivity] = useState<UpdateActivity | null>(null);
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const active = activity && Object.values(activity).some((count) => count > 0);
  useEffect(() => {
    void api.canInstallUpdate().then(setSupported).catch(() => setSupported(false));
  }, []);
  useEffect(() => {
    if (activity) {
      dialog.current?.showModal();
      dialog.current?.querySelector("button")?.focus();
    }
  }, [activity]);

  async function reviewOrInstall() {
    setBusy(true);
    setFailed(false);
    try {
      if (activity && await api.installUpdate(activity)) return;
      setChanged(Boolean(activity));
      setActivity(await api.updateActivity());
    } catch {
      setActivity(null);
      setFailed(true);
      if (activity) useUpdateStore.setState({ ready: null });
    } finally {
      setBusy(false);
    }
  }
  const button = "np-btn inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs disabled:opacity-50";
  return (
    <section className="rounded-xl border border-border bg-surface p-4 space-y-3">
      <h2 className="text-xs font-semibold">{t("updates.title")}</h2>
      <p className="text-xs text-muted">{t("updates.installed", { version: installedVersion })}</p>
      <div aria-live="polite" className="text-xs">
        {available && <p>{t("updates.available", { version: available })}</p>}
        {checking ? t("updates.checking") : manualError ? t("updates.failed")
          : hasResult && !available ? t("updates.current") : null}
        {linkFailed && <p>{t("updates.openFailed")}</p>}
        {downloadFailed && <p>{t("updates.downloadFailed")}</p>}
        {failed && <p>{t("updates.installFailed")}</p>}
        {downloading && <div className="mt-2 flex items-center gap-2">
          {t("updates.downloading")}
          <progress max={100} value={progress ?? undefined} aria-label={t("updates.downloading")} />
          {progress !== null && `${progress}%`}
        </div>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={checking || downloading || busy} onClick={() => void check(true)}>
          <RefreshCw aria-hidden="true" className={`size-3.5 ${checking ? "animate-spin" : ""}`} />
          {t("updates.check")}
        </button>
        {available && <>
          {supported && !downloading && <button type="button" className={button} disabled={checking || busy}
            onClick={() => {
              setFailed(false);
              if (ready === available) void reviewOrInstall();
              else void download();
            }}>
            {ready === available
              ? <PackageCheck aria-hidden="true" className="size-3.5" />
              : <Download aria-hidden="true" className="size-3.5" />}
            {t(ready === available ? "updates.review" : "updates.download")}
          </button>}
          <button type="button" className={button} onClick={async () => {
            setLinkFailed(false);
            try { await api.openExternalUrl(`${releasesUrl}/tag/${encodeURIComponent(available)}`); }
            catch { setLinkFailed(true); }
          }}>
            <ExternalLink aria-hidden="true" className="size-3.5" />
            {t("updates.view")}
          </button>
          <button type="button" className={button} disabled={available === skipped} onClick={skip}>
            <SkipForward aria-hidden="true" className="size-3.5" />
            {t(available === skipped ? "updates.skipped" : "updates.skip")}
          </button>
        </>}
      </div>
      {activity && <dialog ref={dialog} aria-labelledby="update-title" aria-describedby="update-risk update-advice"
        className="m-auto w-[440px] rounded-xl border border-border bg-surface p-5 text-inherit backdrop:bg-black/60"
        onCancel={(event) => { event.preventDefault(); if (!busy) setActivity(null); }}>
        <h3 id="update-title" className="font-semibold">{t("updates.confirm")}</h3>
        {changed && <p role="alert" className="mt-3 text-sm font-semibold">{t("updates.changed")}</p>}
        <p className="my-3 text-sm font-medium">{t("updates.counts", activity)}</p>
        <p id="update-risk" className="text-sm">{t("updates.consequences")}</p>
        <p id="update-advice" className="mt-3 text-sm">{t("updates.advice")}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={button} disabled={busy} onClick={() => setActivity(null)}>
            <Clock aria-hidden="true" className="size-3.5" />
            {t("updates.later")}
          </button>
          <button type="button" className={button} disabled={busy} onClick={() => void reviewOrInstall()}>
            <RotateCw aria-hidden="true" className="size-3.5" />
            {t(active ? "updates.disconnect" : "updates.install")}
          </button>
        </div>
      </dialog>}
    </section>
  );
}
