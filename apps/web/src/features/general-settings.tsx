import { Keyboard, RotateCcw, Settings2 } from "lucide-react";
import { Field } from "../components/common";
import { Button } from "../components/ui/button";
import { SettingsCard, SettingsSaveBar, useSettingsDraft } from "./settings-ui";

const shortcuts = [
  {
    key: "timerShortcut",
    label: "Timer",
    description: "Start or pause the countdown.",
    initial: "Space",
  },
  {
    key: "revealShortcut",
    label: "Reveal",
    description: "Show the answer to the audience.",
    initial: "r",
  },
  {
    key: "correctShortcut",
    label: "Correct",
    description: "Mark an answer correct.",
    initial: "c",
  },
  {
    key: "nextShortcut",
    label: "Next",
    description: "Move to the next question.",
    initial: "n",
  },
  {
    key: "pauseShortcut",
    label: "Pause",
    description: "Pause the game.",
    initial: "Escape",
  },
] as const;
const defaults = {
  applicationName: "GameHub",
  language: "English / Filipino",
  ...Object.fromEntries(shortcuts.map((s) => [s.key, s.initial])),
};
function validate(value: Record<string, any>) {
  if (!value.applicationName.trim()) return "Enter an application name.";
  const keys = shortcuts.map((s) => String(value[s.key] ?? "").toLowerCase());
  if (keys.some((key) => !/^(space|escape|enter|[a-z0-9])$/.test(key)))
    return "Use a letter, number, Space, Enter or Escape for each shortcut.";
  if (new Set(keys).size !== keys.length)
    return "Each action needs a different shortcut.";
  return "";
}
export function GeneralSettings({ values }: { values: Record<string, any> }) {
  const draft = useSettingsDraft<Record<string, any>>(
    "system",
    { ...defaults, ...values },
    validate,
  );
  const { value: v, update } = draft;
  return (
    <form className="settings-editor" onSubmit={draft.submit}>
      <fieldset disabled={draft.busy} className="settings-fields">
        <div className="settings-two-column">
          <SettingsCard
            icon={Settings2}
            title="Basic details"
            description="Give your host workspace a familiar name."
          >
            <Field
              label="Application name"
              hint="Shown in the navigation and browser title."
            >
              <input
                required
                maxLength={150}
                value={v.applicationName}
                onChange={(e) => update("applicationName", e.target.value)}
              />
            </Field>
            <Field
              label="Content language"
              hint="Label the languages used in your questions. Menus are in English."
            >
              <input
                maxLength={120}
                placeholder="English / Filipino"
                value={v.language}
                onChange={(e) => update("language", e.target.value)}
              />
            </Field>
            <div className="settings-inline-note">
              <strong>Saved on this computer</strong>
              <p>Your preferences stay available when you work offline.</p>
            </div>
          </SettingsCard>
          <SettingsCard
            icon={Keyboard}
            title="Keyboard shortcuts"
            description="Click a shortcut, then press its replacement key."
          >
            <div className="settings-shortcut-list">
              {shortcuts.map((s) => (
                <label className="settings-shortcut" key={s.key}>
                  <span>
                    <strong>{s.label}</strong>
                    <small>{s.description}</small>
                  </span>
                  <input
                    className="settings-key-input"
                    aria-label={`${s.label} shortcut`}
                    value={v[s.key]}
                    placeholder="Press key"
                    autoComplete="off"
                    spellCheck={false}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => {
                      const next = e.target.value;
                      update(
                        s.key,
                        (
                          {
                            space: "Space",
                            escape: "Escape",
                            esc: "Escape",
                            enter: "Enter",
                          } as Record<string, string>
                        )[next.toLowerCase()] ?? next.toLowerCase(),
                      );
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Tab" || e.ctrlKey || e.altKey || e.metaKey)
                        return;
                      const next =
                        e.key === " "
                          ? "Space"
                          : ["Escape", "Enter"].includes(e.key)
                            ? e.key
                            : /^[a-z0-9]$/i.test(e.key)
                              ? e.key.toLowerCase()
                              : null;
                      if (next) {
                        e.preventDefault();
                        update(s.key, next);
                      }
                    }}
                  />
                </label>
              ))}
            </div>
            <div className="settings-shortcut-footer">
              <span>Letters, numbers, Space, Enter or Escape.</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  draft.setValue((current) => ({
                    ...current,
                    ...Object.fromEntries(
                      shortcuts.map((s) => [s.key, s.initial]),
                    ),
                  }))
                }
              >
                <RotateCcw size={14} /> Reset shortcuts
              </Button>
            </div>
            {draft.invalid && (
              <p role="alert" className="settings-validation">
                {draft.invalid}
              </p>
            )}
          </SettingsCard>
        </div>
      </fieldset>
      <SettingsSaveBar
        {...draft}
        onReset={draft.reset}
        description="Your workspace name and shortcuts are saved locally."
      />
    </form>
  );
}
