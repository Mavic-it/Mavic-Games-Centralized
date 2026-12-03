import { useState } from "react";
import type { SessionState, Command } from "../../../../packages/shared/src";
import { Field } from "./common";
import { Button } from "./ui/button";
export function MediaOptions({
  state,
  command,
  disabled,
}: {
  state: SessionState;
  command: (type: Command["type"], value?: Command["value"]) => Promise<void>;
  disabled: boolean;
}) {
  const media = state.questions[state.index]?.media.find(
    (m) => m.role === "question",
  );
  const [value, setValue] = useState({
    volume: state.config.volume,
    clipDuration: state.config.clipDuration,
    start: media?.start ?? 0,
    end: media?.end ?? null,
  });
  if (!media) return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void command("media-options", value);
      }}
    >
      <div className="form-grid">
        <Field label="Volume">
          <input
            aria-label="Playback volume"
            type="number"
            min="0"
            max="1"
            step=".1"
            value={value.volume}
            onChange={(e) => setValue({ ...value, volume: +e.target.value })}
          />
        </Field>
        <Field label="Clip seconds">
          <input
            type="number"
            min="1"
            max="600"
            value={value.clipDuration}
            onChange={(e) =>
              setValue({ ...value, clipDuration: +e.target.value })
            }
          />
        </Field>
        <Field label="Start (seconds)">
          <input
            type="number"
            min="0"
            step=".1"
            value={value.start}
            onChange={(e) => setValue({ ...value, start: +e.target.value })}
          />
        </Field>
        <Field label="End (optional)">
          <input
            type="number"
            min="0"
            step=".1"
            value={value.end ?? ""}
            onChange={(e) =>
              setValue({
                ...value,
                end: e.target.value === "" ? null : +e.target.value,
              })
            }
          />
        </Field>
      </div>
      <Button variant="outline" size="sm" disabled={disabled}>
        Apply playback settings
      </Button>
    </form>
  );
}
