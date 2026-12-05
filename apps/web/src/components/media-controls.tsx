import { Pause, Play, RotateCcw, Square } from "lucide-react";
import type { Command } from "../../../../packages/shared/src";
import { Button } from "./ui/button";
export function MediaControls({
  command,
  disabled,
  song = false,
}: {
  command: (type: Command["type"]) => Promise<void>;
  disabled: boolean;
  song?: boolean;
}) {
  return (
    <div className="actions wrap">
      <Button disabled={disabled} onClick={() => command("media-play")}>
        <Play size={16} />
        {song ? "Play song" : "Play"}
      </Button>
      <Button
        variant="outline"
        disabled={disabled}
        onClick={() => command("media-pause")}
      >
        <Pause size={16} />
        Pause
      </Button>
      <Button
        variant="outline"
        disabled={disabled}
        onClick={() => command("media-replay")}
      >
        <RotateCcw size={16} />
        Replay
      </Button>
      <Button
        variant="outline"
        disabled={disabled}
        onClick={() => command("media-stop")}
      >
        <Square size={16} />
        Stop
      </Button>
    </div>
  );
}
