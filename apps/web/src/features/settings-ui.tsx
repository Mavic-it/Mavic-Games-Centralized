import { Check, Circle, type LucideIcon } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "../components/ui/button";
import { act, send } from "../lib";

export function SettingsCard({
  title,
  description,
  icon: Icon,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel settings-card ${className}`}>
      <header className="settings-card-heading">
        <span className="settings-card-icon">
          <Icon size={20} />
        </span>
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </header>
      <div className="settings-card-body">{children}</div>
    </section>
  );
}
export function SettingToggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="settings-toggle">
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <span className="settings-switch">
        <input
          type="checkbox"
          aria-label={label}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="settings-switch-track" aria-hidden="true" />
      </span>
    </label>
  );
}
export function useSettingsDraft<T extends object>(
  section: string,
  initial: T,
  validate?: (value: T) => string,
  message = "Settings saved",
) {
  const [value, setValue] = useState(initial),
    [saved, setSaved] = useState(initial),
    [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(value) !== JSON.stringify(saved);
  const invalid = validate?.(value) ?? "";
  const update = <K extends keyof T>(key: K, next: T[K]) =>
    setValue((v) => ({ ...v, [key]: next }));
  const reset = () => setValue(saved);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !dirty || invalid) return;
    setBusy(true);
    if (await act(() => send(`/settings/${section}`, value, "PUT"), message))
      setSaved(value);
    setBusy(false);
  };
  return { value, update, setValue, dirty, busy, invalid, reset, submit };
}
export function SettingsSaveBar({
  dirty,
  busy,
  invalid,
  onReset,
  description = "Changes apply to new games.",
}: {
  dirty: boolean;
  busy: boolean;
  invalid?: string;
  onReset: () => void;
  description?: string;
}) {
  return (
    <div className={`settings-save-bar ${dirty || busy ? "has-changes" : ""}`}>
      <div className="settings-save-status">
        {dirty ? <Circle size={15} /> : <Check size={16} />}
        <div>
          <strong>
            {busy
              ? "Saving your changes…"
              : dirty
                ? invalid
                  ? "Check your settings"
                  : "Unsaved changes"
                : "All changes saved"}
          </strong>
          <small>{invalid || description}</small>
        </div>
      </div>
      <div className="actions">
        <Button
          type="button"
          variant="ghost"
          onClick={onReset}
          disabled={!dirty || busy}
        >
          Discard changes
        </Button>
        <Button type="submit" disabled={!dirty || busy || !!invalid}>
          {busy ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </div>
  );
}
