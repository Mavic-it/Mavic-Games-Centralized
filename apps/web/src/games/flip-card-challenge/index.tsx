import { Eye } from "lucide-react";
import { useState } from "react";
import { ConfirmationDialog } from "../../components/confirmation-dialog";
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
  const [reset, setReset] = useState(false);
  return (
    <>
      <section className="host-game-controls">
        <div className="section-heading">
          <h3>Card board</h3>
          {control("Show board", "board", Eye)}
        </div>
        <div
          className="host-card-grid"
          style={{
            gridTemplateColumns: `repeat(${s.config.columns}, minmax(0, 1fr))`,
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
        <Button variant="ghost" disabled={ended} onClick={() => setReset(true)}>
          Reset card board
        </Button>
      </section>
      {reset && (
        <ConfirmationDialog
          title="Reset card board?"
          description="Reset all card completion states? Scores are preserved."
          confirmLabel="Reset board"
          onClose={() => setReset(false)}
          onConfirm={async () => {
            await command("reset-board");
            return true;
          }}
        />
      )}
    </>
  );
}
