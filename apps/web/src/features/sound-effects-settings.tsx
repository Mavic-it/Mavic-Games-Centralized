import {
  CheckCircle2,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Keyboard,
  HardDrive,
  Volume2,
  XCircle,
} from "lucide-react";
import { useEffect } from "react";
import {
  soundSettings,
  soundSettingsSchema,
} from "../../../../packages/shared/src/sound-settings";
import {
  audioUrl,
  gameSoundKeys,
  gameSounds,
  type AudioAsset,
} from "../../../../packages/shared/src/event-audio";
import { MediaAssetPicker } from "../components/media-asset-picker";
import { Field } from "../components/common";
import { Button } from "../components/ui/button";
import { useData } from "../lib";
import { AudioSelect, VolumeSlider } from "./audio-fields";
import { audioMixer } from "./audio-mixer";
import { effectUrl } from "./audio-effects";
import type { AudioLimits } from "./audio-library";
import {
  SettingsCard,
  SettingsSaveBar,
  SettingToggle,
  useSettingsDraft,
} from "./settings-ui";

export function SoundEffectsSettings({ values }: { values: unknown }) {
  const draft = useSettingsDraft(
    "sound",
    soundSettings(values),
    (settings) => {
      if (!soundSettingsSchema.safeParse(settings).success)
        return "Check the audio settings and shortcut keys.";
      const shortcuts = [
        settings.audioPlayShortcut,
        settings.audioNextShortcut,
        settings.audioStopShortcut,
      ]
        .map((key) => key.toLowerCase())
        .filter(Boolean);
      return new Set(shortcuts).size !== shortcuts.length
        ? "Choose different keys for each audio shortcut."
        : "";
    },
    "Sound settings saved",
  );
  const { value: v, update } = draft;
  useEffect(() => () => audioMixer.stopEffects("settings:"), []);
  const { data: media } = useData<AudioAsset[]>("/media");
  const { data: limits } = useData<AudioLimits>("/event-audio/limits");
  return (
    <form
      className="settings-editor settings-sound-form"
      onSubmit={draft.submit}
    >
      <fieldset className="settings-fields" disabled={draft.busy}>
        <SettingsCard
          icon={Volume2}
          title="Answer sounds"
          description="Give the room a clear cue when you mark an answer."
        >
          <SettingToggle
            label="Enable sound effects"
            description="Play automatic game cues, including answer and timer sounds."
            checked={v.soundEffects}
            onChange={(next) => update("soundEffects", next)}
          />
          <div className="settings-answer-sounds">
            {(["correct", "incorrect"] as const).map((kind) => {
              const key =
                kind === "correct" ? "correctSoundId" : "incorrectSoundId";
              const file = v[key];
              const name =
                media?.find((m) => m.id === file)?.name ??
                (file
                  ? "Custom local sound"
                  : kind === "correct"
                    ? "Built-in chime"
                    : "Built-in buzzer");
              const Icon = kind === "correct" ? CheckCircle2 : XCircle;
              return (
                <section className="sound-card" key={kind}>
                  <h3>
                    <Icon
                      size={21}
                      className={
                        kind === "correct" ? "feedback-green" : "feedback-red"
                      }
                    />
                    {kind === "correct"
                      ? "Correct answer sound"
                      : "Incorrect answer sound"}
                  </h3>
                  <p title={name}>{name}</p>
                  <div className="actions wrap">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        audioMixer.stopEffects("settings:");
                        audioMixer.effect(`settings:${kind}`, {
                          name,
                          url: file ? audioUrl(file) : effectUrl(kind),
                          channelLevel: v.effectsVolume,
                        });
                      }}
                    >
                      <Play size={15} />
                      Test sound
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        audioMixer.stopEffects("settings:");
                        update(key, null);
                      }}
                    >
                      <RotateCcw size={15} />
                      Reset to default
                    </Button>
                  </div>
                  <details className="setup-details">
                    <summary>Upload custom or choose existing</summary>
                    <MediaAssetPicker
                      label={
                        kind === "correct"
                          ? "Correct sound file"
                          : "Incorrect sound file"
                      }
                      value={file}
                      onChange={(id) => update(key, id)}
                      volume={v.effectsVolume}
                    />
                  </details>
                </section>
              );
            })}
          </div>
          <details className="setup-details">
            <summary>Other default game cues</summary>
            <div className="form-grid">
              {gameSoundKeys
                .filter(
                  (key) =>
                    key !== "correctSoundId" && key !== "incorrectSoundId",
                )
                .map((key) => (
                  <AudioSelect
                    key={key}
                    label={gameSounds[key]}
                    assets={media ?? []}
                    value={v[key]}
                    onChange={(id) => update(key, id)}
                    placeholder="Use built-in cue"
                  />
                ))}
            </div>
          </details>
        </SettingsCard>
        <div className="settings-two-column settings-sound-options">
          <SettingsCard
            icon={SlidersHorizontal}
            title="Volume levels"
            description="Set starting levels for the shared host mixer."
          >
            <Field
              label={`Sound effects volume — ${Math.round(v.effectsVolume * 100)}%`}
            >
              <input
                aria-label="Sound effects volume"
                type="range"
                min="0"
                max="1"
                step=".01"
                value={v.effectsVolume}
                style={{
                  background: `linear-gradient(to right, var(--purple) ${v.effectsVolume * 100}%, var(--border) ${v.effectsVolume * 100}%)`,
                }}
                onChange={(e) => update("effectsVolume", +e.target.value)}
              />
            </Field>
            <Field
              label={`Question audio volume — ${Math.round(v.mediaVolume * 100)}%`}
            >
              <input
                aria-label="Game media volume"
                type="range"
                min="0"
                max="1"
                step=".01"
                value={v.mediaVolume}
                style={{
                  background: `linear-gradient(to right, var(--purple) ${v.mediaVolume * 100}%, var(--border) ${v.mediaVolume * 100}%)`,
                }}
                onChange={(e) => update("mediaVolume", +e.target.value)}
              />
            </Field>
            <VolumeSlider
              label="Default music volume"
              value={v.musicVolume}
              onChange={(value) => update("musicVolume", value)}
            />
            <VolumeSlider
              label="Default master volume"
              value={v.masterVolume}
              onChange={(value) => update("masterVolume", value)}
            />
          </SettingsCard>
          <SettingsCard
            icon={Sparkles}
            title="Answer feedback"
            description="Make correct and incorrect answers easy to see."
          >
            <SettingToggle
              label="Show answer feedback overlay"
              description="Display a large green check or red X."
              checked={v.feedbackOverlays}
              onChange={(next) => update("feedbackOverlays", next)}
            />
            <div
              className={`settings-feedback-preview ${v.feedbackOverlays ? "" : "disabled"}`}
              aria-hidden="true"
            >
              <span>
                <CheckCircle2 size={34} />
                <small>Correct</small>
              </span>
              <span>
                <XCircle size={34} />
                <small>Incorrect</small>
              </span>
            </div>
            <fieldset
              className="duration-options settings-duration-options"
              disabled={!v.feedbackOverlays}
            >
              <legend>Overlay duration</legend>
              {[...new Set([1, 1.5, 2, 3, v.feedbackDuration])]
                .sort((a, b) => a - b)
                .map((seconds) => (
                  <label
                    key={seconds}
                    className={v.feedbackDuration === seconds ? "selected" : ""}
                  >
                    <input
                      type="radio"
                      name="feedbackDuration"
                      value={seconds}
                      checked={v.feedbackDuration === seconds}
                      onChange={() => update("feedbackDuration", seconds)}
                    />
                    {seconds} sec
                  </label>
                ))}
            </fieldset>
          </SettingsCard>
        </div>
        <div className="settings-two-column settings-sound-options">
          <SettingsCard icon={SlidersHorizontal} title="Transitions & ducking">
            <Field label="Default fade (seconds)">
              <input
                type="number"
                min={0}
                max={30}
                step="any"
                value={v.fadeDuration}
                onChange={(event) =>
                  update("fadeDuration", +event.target.value)
                }
              />
            </Field>
            <VolumeSlider
              label="Music level during effects"
              value={v.effectDuck}
              onChange={(value) => update("effectDuck", value)}
            />
            <Field label="Music during question audio">
              <select
                value={v.questionDuck}
                onChange={(event) =>
                  update(
                    "questionDuck",
                    event.target.value as typeof v.questionDuck,
                  )
                }
              >
                <option value="pause">Pause music</option>
                <option value="reduce">Reduce music</option>
                <option value="off">Keep current level</option>
              </select>
            </Field>
            {v.questionDuck === "reduce" && (
              <VolumeSlider
                label="Music level during questions"
                value={v.questionDuckLevel}
                onChange={(value) => update("questionDuckLevel", value)}
              />
            )}
          </SettingsCard>
          <SettingsCard
            icon={Keyboard}
            title="Audio keyboard shortcuts"
            description="Play and Next apply in the Live Audio Controller. Emergency Stop works across the host app."
          >
            {(
              [
                ["audioPlayShortcut", "Play or pause"],
                ["audioNextShortcut", "Next track"],
                ["audioStopShortcut", "Emergency stop"],
              ] as const
            ).map(([key, label]) => (
              <Field
                key={key}
                label={label}
                hint="Letter, number, Space, Enter, or Escape"
              >
                <input
                  maxLength={6}
                  placeholder="Disabled"
                  value={v[key]}
                  onChange={(event) => update(key, event.target.value.trim())}
                />
              </Field>
            ))}
          </SettingsCard>
          <SettingsCard icon={HardDrive} title="Local audio storage">
            {limits && (
              <small className="audio-settings-location">
                {limits.storage}
              </small>
            )}
            <Field
              label="Audio Library limit per upload (MB)"
              hint={
                limits
                  ? `Server limit: ${limits.maxUploadMb} MB`
                  : "Leave blank to use the server limit."
              }
            >
              <input
                type="number"
                min={1}
                max={limits?.maxUploadMb ?? 2047}
                step={1}
                value={v.audioUploadMb ?? ""}
                placeholder="Use server limit"
                onChange={(event) =>
                  update(
                    "audioUploadMb",
                    event.target.value === "" ? null : +event.target.value,
                  )
                }
              />
            </Field>
          </SettingsCard>
          <SettingsCard icon={Volume2} title="Live audio controls">
            <div className="audio-settings-actions">
              <Button
                type="button"
                variant="destructive"
                onClick={() => audioMixer.stopAll()}
              >
                <Square size={16} /> Stop All Audio
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => audioMixer.resetLevels()}
              >
                Reset live levels
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => draft.setValue(soundSettings(null))}
              >
                Restore sound defaults
              </Button>
            </div>
          </SettingsCard>
        </div>
      </fieldset>
      <SettingsSaveBar
        {...draft}
        onReset={() => {
          audioMixer.stopEffects("settings:");
          draft.reset();
        }}
      />
    </form>
  );
}
