import React from "react";
import { useAppStore } from "../../stores/appStore";
import { useT } from "../../lib/i18n";

export const StatusBar: React.FC = () => {
  const { servers, selectedServerId } = useAppStore();
  const { t } = useT();
  const onlineCount = servers.filter((s) => s.connected).length;
  const active = servers.find((s) => s.id === selectedServerId) ?? null;

  return (
    <footer className="flex h-7 shrink-0 select-none items-center border-t border-border bg-surface px-4 text-[11px] tabular-nums text-muted lg:px-5">
      <div className="flex items-center gap-2 truncate">
        <span
          className={`size-1.5 rounded-full ${
            onlineCount > 0 ? "bg-success" : "bg-muted/40"
          }`}
        />
        <span>
          {onlineCount}/{servers.length} {t("status.connectedNodes")}
        </span>
        {active?.connected && active.latencyMs !== null && (
          <>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline">{active.latencyMs} ms</span>
          </>
        )}
      </div>
    </footer>
  );
};
