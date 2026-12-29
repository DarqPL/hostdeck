import { useState } from "react";
import { FolderOpen, Save } from "lucide-react";
import { useT } from "../../lib/i18n";
import type { FileAccess } from "../../lib/types";

const modes = [
  ["readOnly", "files.everythingReadOnly", "files.readOnlyHint"],
  ["contentReadOnly", "files.contentReadOnly", "files.contentReadOnlyHint"],
  ["full", "files.fullPermission", "files.editHint"],
] as const;

interface FilesPanelProps {
  access: FileAccess;
  saving: boolean;
  onSave: (value: FileAccess) => void;
}

export function FilesPanel({ access, saving, onSave }: FilesPanelProps) {
  const { t } = useT();
  const [selected, setSelected] = useState(access);

  return (
    <form
      className="space-y-3 rounded-xl border border-border bg-surface p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(selected);
      }}
    >
      <h2 id="files-settings" className="flex items-center gap-2 text-xs font-semibold text-foreground">
        <FolderOpen className="size-3.5 text-muted" />
        {t("settings.files")}
      </h2>
      <fieldset aria-labelledby="files-settings" disabled={saving} className="grid gap-2 lg:grid-cols-3">
        {modes.map(([mode, label, hint]) => (
          <label
            key={mode}
            className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-xs ${
              selected === mode ? "border-primary bg-primary-light" : "border-border hover:bg-item-hover"
            }`}
          >
            <input
              className="mt-0.5 shrink-0 accent-primary"
              type="radio"
              name="fileAccess"
              value={mode}
              checked={selected === mode}
              onChange={() => setSelected(mode)}
            />
            <span>
              <span className="block font-medium text-foreground">{t(label)}</span>
              <span className="mt-1 block leading-5 text-muted">{t(hint)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs text-muted">{t("files.scope")}</p>
        <button
          type="submit"
          disabled={saving || selected === access}
          className="np-btn-primary flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium disabled:opacity-50"
        >
          <Save className="size-3.5" />
          {t("common.save")}
        </button>
      </div>
    </form>
  );
}
