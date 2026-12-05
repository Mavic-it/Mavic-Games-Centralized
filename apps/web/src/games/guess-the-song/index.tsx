import type { GameHostProps } from "../shared";
import { MysteryStage, type GameProjectionProps } from "../shared";
export function Projection({ state, sessionId }: GameProjectionProps) {
  return <MysteryStage state={state} sessionId={sessionId} audio />;
}

export function HostControls(_props: GameHostProps) {
  return null;
}
