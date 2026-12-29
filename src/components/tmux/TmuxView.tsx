import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Eye,
  Loader2,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  Send,
  SquareTerminal,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { useAppStore } from "../../stores/appStore";
import { translate } from "../../lib/translations";
import { api } from "../../lib/api";
import { extractErrorMessage } from "../../lib/format";
import type { TmuxOverview, TmuxSession } from "../../lib/types";
import { StatusBadge } from "../ui/Primitives";

const SESSION_NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;
const POLL_INTERVAL_MS = 5000;
const CAPTURE_LINES = 200;

function formatTimestamp(seconds: number, lang: "vi" | "en"): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  return new Intl.DateTimeFormat(lang === "vi" ? "vi-VN" : "en-US", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(seconds * 1000));
}

export const TmuxView: React.FC = () => {
  const {
    servers,
    selectedServerId,
    lang,
    setHostKeyPrompt,
    refreshServers,
    pushToast,
    addTerminalTab,
    setActiveSection,
    askConfirm,
  } = useAppStore();

  const server = servers.find((s) => s.id === selectedServerId) ?? null;
  const serverId = server?.id ?? null;
  const connected = Boolean(server?.connected);

  const [overview, setOverview] = useState<TmuxOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [selectedPaneId, setSelectedPaneId] = useState<string | null>(null);

  const [preview, setPreview] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [captureNonce, setCaptureNonce] = useState(0);
  const [sendText, setSendText] = useState("");
  const [sendEnter, setSendEnter] = useState(true);
  const [sending, setSending] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const activeServerRef = useRef<string | null>(serverId);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDir, setNewDir] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  const [renameTarget, setRenameTarget] = useState<TmuxSession | null>(null);
  const [renameName, setRenameName] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    if (!serverId || !connected) return null;
    const data = await api.tmuxOverview(serverId);
    if (activeServerRef.current !== serverId) return null;
    setOverview(data);
    setLoadError(null);
    return data;
  }, [serverId, connected]);

  const loadOverview = useCallback(
    async (mode: "initial" | "silent" | "manual" = "silent") => {
      if (!serverId || !connected) return;
      if (mode !== "silent") setLoading(true);
      try {
        await fetchOverview();
      } catch (err) {
        const message = extractErrorMessage(err);
        setLoadError(message);
        if (mode === "manual") pushToast("error", message);
      } finally {
        if (mode !== "silent") setLoading(false);
      }
    },
    [serverId, connected, fetchOverview, pushToast]
  );

  useEffect(() => {
    activeServerRef.current = serverId;
    setOverview(null);
    setLoadError(null);
    setSelectedSessionId(null);
    setSelectedPaneId(null);
    setPreview("");
    setPreviewError(null);
    if (serverId && connected) {
      void loadOverview("initial");
    }
  }, [serverId, connected, loadOverview]);

  useEffect(() => {
    if (!serverId || !connected) return;
    const timer = window.setInterval(() => {
      void loadOverview("silent");
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [serverId, connected, loadOverview]);

  useEffect(() => {
    if (!createOpen && !renameTarget) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setCreateOpen(false);
      setRenameTarget(null);
      setCreateError(null);
      setRenameError(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [createOpen, renameTarget]);

  const sessions = overview?.sessions ?? [];

  const selectedSession = useMemo(
    () => sessions.find((session) => session.id === selectedSessionId) ?? sessions[0] ?? null,
    [sessions, selectedSessionId]
  );

  const panes = useMemo(
    () => selectedSession?.windows.flatMap((window) => window.panes) ?? [],
    [selectedSession]
  );

  const selectedPane =
    panes.find((pane) => pane.id === selectedPaneId) ??
    panes.find((pane) => pane.active) ??
    panes[0] ??
    null;
  const selectedPaneIdResolved = selectedPane?.id ?? null;

  useEffect(() => {
    if (!serverId || !connected || !selectedPaneIdResolved) {
      setPreview("");
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }
    let cancelled = false;
    setPreviewLoading(true);
    api
      .tmuxCapturePane(serverId, selectedPaneIdResolved, CAPTURE_LINES)
      .then((text) => {
        if (cancelled) return;
        setPreview(text);
        setPreviewError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setPreview("");
        setPreviewError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [serverId, connected, selectedPaneIdResolved, captureNonce]);

  const handleConnect = async () => {
    if (!server) return;
    setConnecting(true);
    try {
      const res = await api.connectServer(server.id, false);
      if (res.hostKeyStatus === "unknown" || res.hostKeyStatus === "mismatch") {
        setHostKeyPrompt({
          serverId: server.id,
          serverName: server.name,
          action: "connect",
          result: res,
        });
      } else if (res.ok) {
        await refreshServers();
        pushToast("success", `${server.name} (${res.latencyMs}ms)`);
      } else {
        pushToast("error", res.message);
      }
    } catch (err) {
      pushToast("error", extractErrorMessage(err));
    } finally {
      setConnecting(false);
    }
  };

  const handleRefresh = async () => {
    await loadOverview("manual");
    setCaptureNonce((value) => value + 1);
  };

  const openCreateModal = () => {
    setNewName("");
    setNewDir("");
    setCreateError(null);
    setCreateOpen(true);
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!serverId) return;
    const name = newName.trim();
    if (!name) {
      setCreateError(translate(lang, "tmux.nameRequired"));
      return;
    }
    if (!SESSION_NAME_RE.test(name)) {
      setCreateError(translate(lang, "tmux.nameInvalid"));
      return;
    }
    setBusyKey("create");
    setCreateError(null);
    try {
      await api.tmuxCreateSession(serverId, name, newDir.trim() || null);
      const data = await fetchOverview();
      const created = data?.sessions.find((session) => session.name === name);
      if (created) {
        setSelectedSessionId(created.id);
        setSelectedPaneId(null);
      }
      setCreateOpen(false);
      setNewName("");
      setNewDir("");
      pushToast("success", translate(lang, "tmux.createdToast", { name }));
    } catch (err) {
      setCreateError(extractErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  const openRenameModal = (session: TmuxSession) => {
    setRenameTarget(session);
    setRenameName(session.name);
    setRenameError(null);
  };

  const handleRename = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!serverId || !renameTarget) return;
    const name = renameName.trim();
    if (!name) {
      setRenameError(translate(lang, "tmux.nameRequired"));
      return;
    }
    if (!SESSION_NAME_RE.test(name)) {
      setRenameError(translate(lang, "tmux.nameInvalid"));
      return;
    }
    setBusyKey(`rename:${renameTarget.id}`);
    setRenameError(null);
    try {
      await api.tmuxRenameSession(serverId, renameTarget.id, name);
      await fetchOverview();
      setRenameTarget(null);
      pushToast("success", translate(lang, "tmux.renamedToast", { name }));
    } catch (err) {
      setRenameError(extractErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleKill = async (session: TmuxSession) => {
    if (!serverId) return;
    const confirmed = await askConfirm({
      title: translate(lang, "tmux.killConfirmTitle", { name: session.name }),
      message: translate(lang, "tmux.killConfirmMessage"),
      confirmLabel: translate(lang, "tmux.kill"),
      danger: true,
    });
    if (!confirmed) return;
    setBusyKey(`kill:${session.id}`);
    try {
      await api.tmuxKillSession(serverId, session.id);
      const data = await fetchOverview();
      if (selectedSession?.id === session.id) {
        setSelectedSessionId(data?.sessions[0]?.id ?? null);
        setSelectedPaneId(null);
      }
      pushToast("success", translate(lang, "tmux.killedToast", { name: session.name }));
    } catch (err) {
      pushToast("error", extractErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleAttach = async (session: TmuxSession) => {
    if (!serverId) return;
    setBusyKey(`attach:${session.id}`);
    try {
      const terminalSessionId = await api.tmuxAttach(serverId, session.id);
      addTerminalTab({
        sessionId: terminalSessionId,
        serverId,
        title: `tmux:${session.name}`,
        closed: false,
      });
      setActiveSection("terminal");
      pushToast("info", translate(lang, "tmux.attachedToast", { name: session.name }));
    } catch (err) {
      pushToast("error", extractErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!serverId || !selectedPane) return;
    if (!sendText && !sendEnter) return;
    setSending(true);
    try {
      await api.tmuxSendKeys(serverId, selectedPane.id, sendText, sendEnter);
      setSendText("");
      setCaptureNonce((value) => value + 1);
    } catch (err) {
      pushToast("error", extractErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  if (!server || !server.connected) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center">
        <div className="max-w-sm rounded-xl border border-border bg-surface p-7">
          <SquareTerminal className="mx-auto mb-3 size-8 text-muted" />
          <h3 className="text-sm font-semibold text-foreground">
            {translate(lang, "sec.tmux")}
          </h3>
          <p className="mt-1 text-xs text-muted">
            {server
              ? translate(lang, "diagnostics.nameIsOffline", { name: server.name })
              : translate(lang, "common.selectServer")}
          </p>
          {server && (
            <button
              type="button"
              onClick={() => void handleConnect()}
              disabled={connecting}
              className="np-btn-primary mt-4 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium"
            >
              {connecting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Plug className="size-3.5" />
              )}
              <span>{translate(lang, "common.connectSsh")}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const selectedSessionBusy = selectedSession
    ? busyKey === `attach:${selectedSession.id}` ||
      busyKey === `kill:${selectedSession.id}` ||
      busyKey === `rename:${selectedSession.id}`
    : false;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
        <div className="flex items-center gap-2.5">
          <SquareTerminal className="size-4 text-primary" />
          <h1 className="text-sm font-semibold text-foreground">
            {translate(lang, "sec.tmux")}
          </h1>
          <span className="text-xs text-muted">{server.name}</span>
          {overview?.installed && overview.version && (
            <span className="rounded-md bg-secondary px-2 py-0.5 font-mono-code text-[11px] text-muted">
              {overview.version}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={loading}
            className="np-btn inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{translate(lang, "common.refresh")}</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            disabled={!overview?.installed}
            className="np-btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
          >
            <Plus className="size-3.5" />
            <span>{translate(lang, "tmux.newSession")}</span>
          </button>
        </div>
      </div>

      {loadError && overview && (
        <div className="mx-5 mt-4 flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-xs text-danger">
          <span className="min-w-0 truncate">{loadError}</span>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="shrink-0 cursor-pointer underline underline-offset-2"
          >
            {translate(lang, "common.refresh")}
          </button>
        </div>
      )}

      {overview?.error && (
        <div className="mx-5 mt-4 rounded-lg border border-warning/40 bg-warning-bg px-3 py-2 text-xs text-warning">
          <span className="font-medium">
            {translate(lang, "tmux.errorBanner")}
          </span>
          {": "}
          <span className="font-mono-code break-words">{overview.error}</span>
        </div>
      )}

      {loading && !overview ? (
        <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="size-4 animate-spin text-primary" />
          <span>{translate(lang, "vault.loading")}</span>
        </div>
      ) : !overview ? (
        <div className="flex flex-1 items-center justify-center p-8 text-center">
          <div className="max-w-md rounded-xl border border-border bg-surface p-7">
            <SquareTerminal className="mx-auto mb-3 size-8 text-muted" />
            <p className="text-xs text-muted">
              {loadError ?? translate(lang, "tmux.loadFailed")}
            </p>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              className="np-btn mt-4 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
            >
              <RefreshCw className="size-3.5" />
              <span>{translate(lang, "common.refresh")}</span>
            </button>
          </div>
        </div>
      ) : !overview.installed ? (
        <div className="flex flex-1 items-center justify-center p-8 text-center">
          <div className="max-w-md rounded-xl border border-border bg-surface p-7">
            <SquareTerminal className="mx-auto mb-3 size-8 text-muted" />
            <h3 className="text-sm font-semibold text-foreground">
              {translate(lang, "tmux.notInstalledTitle")}
            </h3>
            <p className="mt-1 text-xs text-muted">
              {translate(lang, "tmux.notInstalledHint")}
            </p>
            <code className="mt-3 inline-block rounded-lg bg-background px-3 py-1.5 font-mono-code text-xs text-foreground">
              apt install tmux
            </code>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-5 lg:flex-row">
          {/* Session list */}
          <div className="flex max-h-64 w-full shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-surface lg:max-h-none lg:w-80">
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                {translate(lang, "tmux.sessions")} ({sessions.length})
              </span>
              {loading && <Loader2 className="size-3.5 animate-spin text-muted" />}
            </div>
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2">
              {sessions.length === 0 ? (
                <div className="px-3 py-10 text-center text-xs text-muted">
                  <p>{translate(lang, "tmux.noSessions")}</p>
                  <p className="mt-1 text-[11px]">{translate(lang, "tmux.noSessionsHint")}</p>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="np-btn-primary mt-4 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
                  >
                    <Plus className="size-3.5" />
                    <span>{translate(lang, "tmux.newSession")}</span>
                  </button>
                </div>
              ) : (
                sessions.map((session) => {
                  const isSelected = selectedSession?.id === session.id;
                  return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => {
                        setSelectedSessionId(session.id);
                        setSelectedPaneId(null);
                      }}
                      className={`w-full cursor-pointer rounded-lg border px-3 py-2.5 text-left transition-colors ${
                        isSelected
                          ? "border-primary/40 bg-primary-light"
                          : "border-transparent hover:bg-item-hover"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`size-1.5 shrink-0 rounded-full ${
                              session.attached > 0 ? "bg-success" : "bg-muted/40"
                            }`}
                          />
                          <span
                            className={`truncate font-mono-code text-xs font-semibold ${
                              isSelected ? "text-primary" : "text-foreground"
                            }`}
                          >
                            {session.name}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono-code text-[11px] text-muted">
                          {session.id}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2 pl-3.5">
                        <span className="text-[11px] text-muted">
                          {translate(lang, "tmux.windowCount", {
                            count: session.windows.length,
                          })}
                        </span>
                        <StatusBadge tone={session.attached > 0 ? "success" : "neutral"}>
                          {session.attached > 0
                            ? translate(lang, "tmux.attachedCount", {
                                count: session.attached,
                              })
                            : translate(lang, "tmux.detached")}
                        </StatusBadge>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
            <div className="border-t border-border px-4 py-2 text-[11px] text-muted">
              {translate(lang, "tmux.ownerHint", { username: server.username })}
            </div>
          </div>

          {/* Session details */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto">
            {!selectedSession ? (
              <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border bg-surface/50 p-8 text-xs text-muted">
                {translate(lang, "tmux.selectSession")}
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-border bg-surface p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-mono-code text-sm font-semibold text-foreground">
                          {selectedSession.name}
                        </h2>
                        <StatusBadge
                          tone={selectedSession.attached > 0 ? "success" : "neutral"}
                        >
                          {selectedSession.attached > 0
                            ? translate(lang, "tmux.attachedCount", {
                                count: selectedSession.attached,
                              })
                            : translate(lang, "tmux.detached")}
                        </StatusBadge>
                      </div>
                      <div className="mt-1 text-[11px] text-muted">
                        {selectedSession.id} ·{" "}
                        {translate(lang, "tmux.windowCount", {
                          count: selectedSession.windows.length,
                        })}{" "}
                        ·{" "}
                        {translate(lang, "tmux.createdAt", {
                          time: formatTimestamp(selectedSession.created, lang),
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleAttach(selectedSession)}
                        disabled={selectedSessionBusy}
                        className="np-btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
                      >
                        {busyKey === `attach:${selectedSession.id}` ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Terminal className="size-3.5" />
                        )}
                        <span>{translate(lang, "tmux.attach")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openRenameModal(selectedSession)}
                        disabled={selectedSessionBusy}
                        className="np-btn inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
                      >
                        <Pencil className="size-3.5" />
                        <span>{translate(lang, "tmux.rename")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleKill(selectedSession)}
                        disabled={selectedSessionBusy}
                        className="np-btn-danger inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
                      >
                        {busyKey === `kill:${selectedSession.id}` ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                        <span>{translate(lang, "tmux.kill")}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid min-h-0 gap-4 xl:grid-cols-[minmax(260px,340px)_1fr]">
                  {/* Windows and panes */}
                  <div className="overflow-hidden rounded-xl border border-border bg-surface">
                    <div className="border-b border-border px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted">
                      {translate(lang, "tmux.windowsAndPanes")}
                    </div>
                    <div className="max-h-[420px] overflow-y-auto p-2">
                      {selectedSession.windows.length === 0 ? (
                        <p className="px-3 py-8 text-center text-xs text-muted">
                          {translate(lang, "tmux.noWindows")}
                        </p>
                      ) : (
                        selectedSession.windows.map((window) => (
                          <div key={window.id} className="mb-2 last:mb-0">
                            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                              <div className="flex min-w-0 items-center gap-2 text-xs">
                                <span className="font-mono-code text-muted">
                                  #{window.index}
                                </span>
                                <span className="truncate font-medium text-foreground">
                                  {window.name}
                                </span>
                              </div>
                              {window.active && (
                                <StatusBadge tone="primary">
                                  {translate(lang, "tmux.activeWindow")}
                                </StatusBadge>
                              )}
                            </div>
                            <div className="space-y-1">
                              {window.panes.map((pane) => {
                                const isSelectedPane = selectedPane?.id === pane.id;
                                return (
                                  <button
                                    key={pane.id}
                                    type="button"
                                    onClick={() => setSelectedPaneId(pane.id)}
                                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                                      isSelectedPane
                                        ? "bg-primary-light text-primary"
                                        : "text-foreground/85 hover:bg-item-hover"
                                    }`}
                                  >
                                    <span className="flex min-w-0 items-center gap-2">
                                      <span className="font-mono-code text-[11px] text-muted">
                                        {pane.id}
                                      </span>
                                      <span className="truncate">
                                        {pane.title || pane.currentCommand}
                                      </span>
                                    </span>
                                    <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted">
                                      {pane.active && (
                                        <span className="size-1.5 rounded-full bg-success" />
                                      )}
                                      <span className="font-mono-code">
                                        {pane.currentCommand}
                                      </span>
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Pane preview and input */}
                  <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-surface">
                    <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                      <div className="flex min-w-0 items-center gap-2 text-xs">
                        <Eye className="size-3.5 shrink-0 text-muted" />
                        <span className="font-semibold text-foreground">
                          {translate(lang, "tmux.preview")}
                        </span>
                        {selectedPane && (
                          <span className="truncate font-mono-code text-[11px] text-muted">
                            {selectedPane.id} · {selectedPane.currentCommand} ·{" "}
                            {selectedPane.width}×{selectedPane.height}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setCaptureNonce((value) => value + 1)}
                        disabled={!selectedPane || previewLoading}
                        title={translate(lang, "tmux.capture")}
                        aria-label={translate(lang, "tmux.capture")}
                        className="cursor-pointer rounded-md p-1.5 text-muted transition-colors hover:bg-item-hover hover:text-foreground"
                      >
                        <RefreshCw
                          className={`size-3.5 ${previewLoading ? "animate-spin" : ""}`}
                        />
                      </button>
                    </div>

                    {selectedPane ? (
                      <>
                        <div className="term-panel min-h-[220px] flex-1 overflow-auto p-4">
                          {previewError ? (
                            <div className="text-xs text-danger">{previewError}</div>
                          ) : preview ? (
                            <pre className="whitespace-pre-wrap break-words font-mono-code text-xs leading-relaxed text-[#e6edf3]">
                              {preview}
                            </pre>
                          ) : (
                            <div className="flex h-full min-h-[180px] items-center justify-center text-xs text-[#8b949e]">
                              {previewLoading
                                ? translate(lang, "vault.loading")
                                : translate(lang, "tmux.previewEmpty")}
                            </div>
                          )}
                        </div>

                        <form
                          onSubmit={handleSend}
                          className="flex flex-wrap items-center gap-2 border-t border-border p-3"
                        >
                          <input
                            value={sendText}
                            onChange={(event) => setSendText(event.target.value)}
                            placeholder={translate(lang, "tmux.sendPlaceholder")}
                            className="np-input h-8 min-w-[160px] flex-1 rounded-lg px-2.5 font-mono-code text-xs"
                          />
                          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted">
                            <input
                              type="checkbox"
                              checked={sendEnter}
                              onChange={(event) => setSendEnter(event.target.checked)}
                              className="accent-primary"
                            />
                            <span>{translate(lang, "tmux.pressEnter")}</span>
                          </label>
                          <button
                            type="submit"
                            disabled={sending || (!sendText && !sendEnter)}
                            className="np-btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
                          >
                            {sending ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Send className="size-3.5" />
                            )}
                            <span>{translate(lang, "tmux.send")}</span>
                          </button>
                        </form>
                      </>
                    ) : (
                      <div className="flex min-h-[220px] flex-1 items-center justify-center p-6 text-xs text-muted">
                        {translate(lang, "tmux.noPaneSelected")}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* New session modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-surface-overlay shadow-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <span className="text-sm font-semibold text-foreground">
                {translate(lang, "tmux.newSessionTitle")}
              </span>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="cursor-pointer rounded p-1 text-muted hover:bg-item-hover hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 p-5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  {translate(lang, "tmux.sessionName")}
                </label>
                <input
                  autoFocus
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="web-app"
                  className="np-input h-9 w-full rounded-lg px-3 font-mono-code text-xs"
                />
                <p className="text-[11px] text-muted">
                  {translate(lang, "tmux.sessionNameHint")}
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  {translate(lang, "tmux.startDir")}
                </label>
                <input
                  value={newDir}
                  onChange={(event) => setNewDir(event.target.value)}
                  placeholder="/var/www/app"
                  className="np-input h-9 w-full rounded-lg px-3 font-mono-code text-xs"
                />
              </div>
              {createError && <p className="text-xs text-danger">{createError}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="np-btn inline-flex h-8 cursor-pointer items-center rounded-lg px-3 text-xs font-medium"
                >
                  {translate(lang, "common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={busyKey === "create"}
                  className="np-btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
                >
                  {busyKey === "create" && (
                    <Loader2 className="size-3.5 animate-spin" />
                  )}
                  <span>{translate(lang, "tmux.create")}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename session modal */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setRenameTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-surface-overlay shadow-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <span className="text-sm font-semibold text-foreground">
                {translate(lang, "tmux.renameTitle")}
              </span>
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="cursor-pointer rounded p-1 text-muted hover:bg-item-hover hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <form onSubmit={handleRename} className="space-y-3 p-5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  {translate(lang, "tmux.sessionName")}
                </label>
                <input
                  autoFocus
                  value={renameName}
                  onChange={(event) => setRenameName(event.target.value)}
                  className="np-input h-9 w-full rounded-lg px-3 font-mono-code text-xs"
                />
                <p className="text-[11px] text-muted">
                  {translate(lang, "tmux.sessionNameHint")}
                </p>
              </div>
              {renameError && <p className="text-xs text-danger">{renameError}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRenameTarget(null)}
                  className="np-btn inline-flex h-8 cursor-pointer items-center rounded-lg px-3 text-xs font-medium"
                >
                  {translate(lang, "common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={busyKey === `rename:${renameTarget.id}`}
                  className="np-btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
                >
                  {busyKey === `rename:${renameTarget.id}` && (
                    <Loader2 className="size-3.5 animate-spin" />
                  )}
                  <span>{translate(lang, "common.save")}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
