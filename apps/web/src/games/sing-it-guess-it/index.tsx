import { definition } from "../../../../../packages/shared/src/games/sing-it-guess-it";
import { Field } from "../../components/common";
import { Button } from "../../components/ui/button";
import type { GameHostProps } from "../shared";
import { MysteryStage, type GameProjectionProps } from "../shared";
export function Projection({ state, sessionId }: GameProjectionProps) {
  return <MysteryStage state={state} sessionId={sessionId} performance />;
}

export function HostControls({ state: s, command }: GameHostProps) {
  return (
    <>
      <div className="note">{definition.rules}</div>
      <div className="form-grid">
        <Field label="Singer (private title is provided verbally)">
          <select
            value={s.singer}
            onChange={(e) => command("singer", e.target.value)}
          >
            <option value="">Choose singer</option>
            {s.picker.pool.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Button
          variant="outline"
          onClick={() => {
            command("singer-random");
          }}
        >
          Choose random singer
        </Button>
      </div>
    </>
  );
}
