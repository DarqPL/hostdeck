# Changelog

All notable changes to Hostdeck are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

![Hostdeck v1.4.0 feature overview](docs/releases/v1.4.0-banner.png)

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

[1.4.0]: https://github.com/DarqPL/hostdeck/releases/tag/v1.4.0
