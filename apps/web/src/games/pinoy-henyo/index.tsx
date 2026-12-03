import { definition } from "../../../../../packages/shared/src/games/pinoy-henyo";
import type { GameHostProps, GameProjectionProps } from "../shared";
export function Projection({ state }: GameProjectionProps) {
  return (
    <div className="projection-center henyo-word">
      <span className="projection-eyebrow">OO. HINDI. PWEDE.</span>
      <h1>{state.question?.answer ?? "Get ready…"}</h1>
      <p>Guessing player: face away from this screen.</p>
      {state.question?.clue && (
        <div className="projection-clue">{state.question.clue}</div>
      )}
    </div>
  );
}

export function HostControls(_props: GameHostProps) {
  return (
    <>
      <div className="note">{definition.rules}</div>
    </>
  );
}
