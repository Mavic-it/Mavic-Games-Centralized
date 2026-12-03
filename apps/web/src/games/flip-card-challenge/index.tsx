import { Eye } from "lucide-react";
import { definition } from "../../../../../packages/shared/src/games/flip-card-challenge";
import { Button } from "../../components/ui/button";
import type { GameHostProps } from "../shared";
import { MysteryStage, type GameProjectionProps } from "../shared";
export function Projection({ state, sessionId }: GameProjectionProps) {
  return <MysteryStage state={state} sessionId={sessionId} />;
}

export function HostControls({
  state: s,
  command,
  control,
  busy,
  ended,
}: GameHostProps) {
  return (
    <>
      <div className="note">{definition.rules}</div>
      <>
        <div className="section-heading">
          <h3>Card board</h3>
          {control("Show board", "board", Eye)}
        </div>
        <div
          className="host-card-grid"
          style={{
            gridTemplateColumns: `repeat(${s.config.columns},1fr)`,
          }}
        >
          {s.questions.map((q, i) => (
            <button
              data-testid={`card-${i}`}
              key={q.id}
              disabled={!!s.outcomes[q.id] || ended || busy}
              className={s.outcomes[q.id] ? "completed" : ""}
              onClick={() => command("card", i)}
            >
              {i + 1}
              <small>{s.outcomes[q.id] ?? q.category}</small>
            </button>
          ))}
        </div>
        <Button
          variant="ghost"
          disabled={ended}
          onClick={() => {
            if (
              confirm("Reset all card completion states? Scores are preserved.")
            )
              command("reset-board");
          }}
        >
          Reset card board
        </Button>
      </>
    </>
  );
}
