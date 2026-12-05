import type { ReactNode } from "react";
import {
  registry,
  type GameConfig,
  type GameId,
} from "../../../../packages/shared/src";
import { Field } from "../components/common";
import { GameAudioFields } from "./game-audio-fields";
export function SetupAdvanced({
  gameId,
  config,
  update,
  numberField,
  media,
}: {
  gameId: GameId;
  config: GameConfig;
  update: (key: keyof GameConfig, value: unknown) => void;
  numberField: (
    key: keyof GameConfig,
    label: string,
    min?: number,
    max?: number,
  ) => ReactNode;
  media: any[];
}) {
  const g = registry[gameId];
  return (
    <details className="setup-details">
      <summary>Advanced Settings</summary>
      {gameId === "family-feud" && (
        <>
          {numberField("maxStrikes", "Maximum strikes", 1, 10)}
          <label className="toggle-row">
            <span>Allow a steal opportunity</span>
            <input
              type="checkbox"
              checked={config.allowSteal}
              onChange={(e) => update("allowSteal", e.target.checked)}
            />
          </label>
        </>
      )}
      <Field label="Game title">
        <input
          value={config.title ?? g.title}
          onChange={(e) => update("title", e.target.value)}
        />
      </Field>
      <div className="form-grid">
        {!["sing-it-guess-it", "family-feud", "flip-card-challenge"].includes(
          gameId,
        ) && numberField("points", "Points per correct answer")}
        {gameId !== "family-feud" &&
          numberField("penalty", "Wrong answer penalty")}
        {gameId === "family-feud" &&
          numberField("multiplier", "Default round multiplier", 1, 10)}
        {gameId === "flip-card-challenge" &&
          numberField("columns", "Grid columns", 2, 5)}
      </div>
      {gameId === "family-feud" && (
        <Field label="Round multipliers (comma separated)">
          <input
            value={config.roundMultipliers.join(", ")}
            onChange={(e) =>
              update(
                "roundMultipliers",
                e.target.value.split(",").map((v) => Number(v.trim()) || 1),
              )
            }
            placeholder="1, 1, 2, 3"
          />
        </Field>
      )}
      {(g.media || gameId === "guess-the-movie") && (
        <div className="form-grid">
          {numberField("clipDuration", "Playback seconds", 1, 600)}
          {numberField("volume", "Volume (0–1)", 0, 1)}
        </div>
      )}
      <Field label="Projection theme">
        <select
          value={config.theme}
          onChange={(e) => update("theme", e.target.value)}
        >
          <option value="classic">Game signature</option>
          <option value="christmas">Christmas</option>
        </select>
      </Field>
      <Field label="When the timer expires">
        <select
          value={config.expirationAction}
          onChange={(e) => update("expirationAction", e.target.value)}
        >
          <option value="manual">Wait for the host</option>
          <option value="pause">Pause the game</option>
          {gameId !== "sing-it-guess-it" && (
            <option value="reveal">Reveal the answer</option>
          )}
        </select>
      </Field>
      <GameAudioFields config={config} assets={media ?? []} change={update} />
      {(
        [
          ["randomize", "Shuffle questions"],
          ["sound", "Sound effects"],
        ] as const
      ).map(([key, label]) => (
        <label className="toggle-row" key={key}>
          <span>{label}</span>
          <input
            type="checkbox"
            checked={config[key]}
            onChange={(e) => update(key, e.target.checked)}
          />
        </label>
      ))}
    </details>
  );
}
