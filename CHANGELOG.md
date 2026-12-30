# Changelog

All notable changes to Hostdeck are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

![Hostdeck v1.4.1 feature overview](docs/releases/v1.4.1-banner.png)

## [1.4.1] - 2026-12-30

### Added

- **Ported missing upstream Hostdeck v1.2.2 features**
  - **Database Studio**: auto-detect MySQL/MariaDB, PostgreSQL, and Redis (host and Docker), encrypted connection profiles, paginated data grid with inline edit/insert/delete, JSON row inspector, structure/indexes/DDL viewer, SQL console with history, Redis key editor/CLI, and CSV/JSON/SQL export.
  - **Local PC backups & restore**: stream folder (`tar.gz`) and database backups directly to a local PC folder with per-server organization and pruning; browse local archives and restore from a local backup file.
  - **Deploy, Uptime & Runbook Notes**: Git deploy records with status/deploy actions, HTTP uptime and SSL expiry monitors, and encrypted per-server notes.
  - **Production Safe Mode**: backend IPC guard blocks mutating commands (including fork env/tmux/Podman actions and MCP write tools), with a title-bar toggle and status-bar indicator.
  - **Process Manager**: searchable live process list with `SIGTERM` / `SIGKILL`.
  - **SSH & terminal upgrades**: PuTTY `.ppk` key import, Cloudflare Access SSH, SSH config `Include`, private-key file picker, terminal command history, copy/paste context menu, session log recording, `{{var}}` snippet templates, auto-switch/open shell on server click, and split panes.
  - **SFTP power tools**: remote `grep`, Local → VPS folder sync, cross-VPS file diff, archive extract/compress, editable path bars, and masked `.env` table editor.
  - **Monitoring & security**: live fleet CPU/RAM/Disk metrics with vCPU detail, Active Connections/DDoS IP aggregation with UFW blocking, Linux users + `authorized_keys` editor + `last` login history + SSHD hardening, Caddy/Tailscale/WireGuard panels, and dual-pane multi-log tail.
  - **MCP & safety**: `db_query_readonly` tool (17 tools total), wildcard Auto-Approve rules, hardened Command Guard, and extra at-rest encryption for config snapshots with legacy migration.
  - **Cross-platform releases**: macOS `.dmg` and Linux `.deb`/`.AppImage` builds in the release workflow, plus a stricter Tauri CSP.
- **Kept fork features**: Tmux Session Manager, background folder sizes and name/size sorting, `.env` Manager, Podman management, Files access modes, and signed Windows updates.

### Changed

- Merged upstream v1.2.2 history into the fork while preserving fork features and branding.
- Updated README, Vietnamese README, release banner, and version metadata to 1.4.1.
- Expanded Rust test coverage to 87 tests (including upstream PPK, Cloudflare config, auto-connect, and encrypted snapshot suites).

## [1.4.0] - 2026-12-30

### Added

- **Tmux Session Manager**
  - Discover existing tmux sessions and manage sessions, windows, and panes.
  - Create, rename, and kill sessions; create, rename, and kill windows; split and kill panes; switch the active window or pane.
  - Attach to a session (or double-click a pane to attach directly to that window/pane) in an interactive terminal tab.
  - Live ANSI-colored pane preview refreshed every 2.5 seconds, with pause/resume, line filter, copy output, and scroll-to-bottom.
  - Send multi-line input with per-pane history and a special-keys toolbar (Esc, Ctrl+C, Ctrl+D, Tab, Backspace, arrows, Enter).
- **Smarter file browsers**
  - Recursive folder sizes for both local Windows and remote VPS panes, loaded progressively in the background with bounded concurrency and cached results.
  - Sort file lists by name or size, with independent sort state per pane.
  - Concurrent SSH command execution so long-running commands do not block terminal or metrics traffic.
- **`.env` Manager**
  - Discover projects on the VPS (Node, Python, PHP, Go, Rust, Docker, and standalone env files) with a cached project index, automatic refresh, and manual Rescan.
  - View parsed key/value entries with line numbers, search, secret masking with per-row reveal, copy-value buttons, and parser warnings for duplicate keys or invalid lines.
  - Raw Monaco editing with unsaved-change confirmation, hash-based conflict detection, read-only enforcement from Files access settings, and automatic Time Machine backups before saving.
  - Create blank env files or duplicate from existing env files, rename files, and delete files with confirmation after saving a backup.
  - Compare env files to spot matching, missing, extra, and empty keys.
  - Browse Time Machine snapshots with a diff view and restore in one click.
  - Search key names across all scanned projects; results show locations only and values remain masked.
  - Restart reminder after saving or restoring env changes.

### Changed

- Updated repository links, app credits, and update-check repository to `DarqPL/hostdeck`.
- Updated English and Vietnamese documentation for the new features.
- Expanded mock-VPS integration tests and Rust unit tests to cover tmux, folder sizes, and env management.

## Earlier releases

See [GitHub Releases](https://github.com/DarqPL/hostdeck/releases) for versions before 1.4.0.

[1.4.1]: https://github.com/DarqPL/hostdeck/releases/tag/v1.4.1
[1.4.0]: https://github.com/DarqPL/hostdeck/releases/tag/v1.4.0
