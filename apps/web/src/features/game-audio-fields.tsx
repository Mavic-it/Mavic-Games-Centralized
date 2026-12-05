import {
  gameSoundKeys,
  gameSounds,
  type AudioAsset,
} from "../../../../packages/shared/src/event-audio";
import type { GameConfig } from "../../../../packages/shared/src";
import { Field } from "../components/common";
import { AudioSelect } from "./audio-fields";

export function GameAudioFields({
  config,
  assets,
  change,
}: {
  config: GameConfig;
  assets: AudioAsset[];
  change: <K extends keyof GameConfig>(key: K, value: GameConfig[K]) => void;
}) {
  return (
    <details className="setup-details">
      <summary>Game audio</summary>
      <div className="form-grid">
        <AudioSelect
          assets={assets}
          label="Background music"
          value={config.backgroundMusicId}
          onChange={(id) => change("backgroundMusicId", id)}
          placeholder="Keep event music"
        />
        {config.backgroundMusicId && (
          <Field label="Background music level">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={config.backgroundVolume}
              onChange={(event) =>
                change("backgroundVolume", +event.target.value)
              }
            />
          </Field>
        )}
        {gameSoundKeys.map((key) => (
          <AudioSelect
            key={key}
            assets={assets}
            label={`${gameSounds[key]} sound`}
            value={config[key]}
            onChange={(id) => change(key, id)}
            placeholder="Use global default"
          />
        ))}
      </div>
    </details>
  );
}
