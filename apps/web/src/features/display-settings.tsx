import {
  Gamepad2,
  Monitor,
  MonitorUp,
  Moon,
  Palette,
  Sun,
  UsersRound,
} from "lucide-react";
import { useUI } from "../lib";
import { Button } from "../components/ui/button";
import {
  SettingsCard,
  SettingsSaveBar,
  SettingToggle,
  useSettingsDraft,
} from "./settings-ui";

export function DisplaySettings({ values }: { values: Record<string, any> }) {
  const draft = useSettingsDraft("display", {
    theme: "classic",
    reducedMotion: false,
    showTeamMembers: true,
    ...values,
  });
  const { value: v, update } = draft;
  const { dark, toggle } = useUI();
  return (
    <form className="settings-editor" onSubmit={draft.submit}>
      <fieldset disabled={draft.busy} className="settings-fields">
        <div className="settings-two-column">
          <div className="settings-card-stack">
            <SettingsCard
              icon={Palette}
              title="Audience screen"
              description="Choose the starting look for your next game."
            >
              <fieldset className="settings-theme-options">
                <legend className="sr-only">Projection theme</legend>
                {[
                  {
                    value: "classic",
                    name: "Game signature",
                    detail: "Purple accents and a dark stage",
                  },
                  {
                    value: "christmas",
                    name: "Christmas",
                    detail: "Festive red and green accents",
                  },
                ].map((theme) => (
                  <label
                    key={theme.value}
                    className={`settings-theme-option ${theme.value === v.theme ? "selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="projection-theme"
                      aria-label={theme.name}
                      value={theme.value}
                      checked={v.theme === theme.value}
                      onChange={() => update("theme", theme.value)}
                    />
                    <span
                      className={`settings-theme-swatch ${theme.value}`}
                      aria-hidden="true"
                    >
                      <Gamepad2 size={22} />
                    </span>
                    <span>
                      <strong>{theme.name}</strong>
                      <small>{theme.detail}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              <SettingToggle
                label="Reduce animations"
                description="Use calmer transitions on the audience screen."
                checked={v.reducedMotion}
                onChange={(next) => update("reducedMotion", next)}
              />
              <SettingToggle
                label="Show team members"
                description="Include player names beneath team names."
                checked={v.showTeamMembers}
                onChange={(next) => update("showTeamMembers", next)}
              />
            </SettingsCard>
            <SettingsCard
              icon={Monitor}
              title="Host screen"
              description="Change this workspace's appearance immediately."
            >
              <div className="settings-appearance">
                <Button
                  type="button"
                  variant={dark ? "default" : "outline"}
                  aria-pressed={dark}
                  onClick={() => {
                    if (!dark) toggle();
                  }}
                >
                  <Moon size={16} /> Dark
                </Button>
                <Button
                  type="button"
                  variant={!dark ? "default" : "outline"}
                  aria-pressed={!dark}
                  onClick={() => {
                    if (dark) toggle();
                  }}
                >
                  <Sun size={16} /> Light
                </Button>
              </div>
            </SettingsCard>
          </div>
          <div className="settings-card-stack">
            <section className="panel settings-display-preview">
              <div className="settings-preview-caption">
                <MonitorUp size={15} /> Audience preview
              </div>
              <div className={`settings-preview-stage ${v.theme}`}>
                <span className="settings-preview-brand">
                  <Gamepad2 size={24} /> GAMEHUB
                </span>
                <h3>Ready to play?</h3>
                <p>Your next great game starts here.</p>
                <div className="settings-preview-teams">
                  {["A", "B"].map((team) => (
                    <div key={team}>
                      <UsersRound size={18} />
                      <strong>Team {team}</strong>
                      {v.showTeamMembers && (
                        <small>
                          {team === "A" ? "Alex · Sam" : "Jamie · Taylor"}
                        </small>
                      )}
                    </div>
                  ))}
                </div>
                {v.reducedMotion && (
                  <span className="settings-preview-motion">
                    Reduced animations
                  </span>
                )}
              </div>
              <p className="settings-preview-note">
                A sample preview of your selected theme.
              </p>
            </section>
            <SettingsCard
              icon={MonitorUp}
              title="Connect a projector"
              description="Use a separate audience display."
            >
              <ol className="settings-setup-steps">
                <li>Connect your projector or second screen.</li>
                <li>
                  Press <kbd>Win + P</kbd> and choose <strong>Extend</strong>.
                </li>
                <li>
                  Open a game's projection window, move it to the second screen,
                  and enter fullscreen.
                </li>
              </ol>
            </SettingsCard>
          </div>
        </div>
      </fieldset>
      <SettingsSaveBar
        {...draft}
        onReset={draft.reset}
        description="Audience preferences apply to new games."
      />
    </form>
  );
}
