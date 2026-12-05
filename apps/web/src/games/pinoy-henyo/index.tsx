import type { GameHostProps, GameProjectionProps } from "../shared";
import { Field } from "../../components/common";
import { Eye, EyeOff, SkipForward } from "lucide-react";
import { Button } from "../../components/ui/button";
export function Projection({ state }: GameProjectionProps) {
  return (
    <div className="projection-center henyo-word">
      <span className="projection-eyebrow">OO. HINDI. PWEDE.</span>
      <h1>{state.question?.answer ?? "Word hidden"}</h1>
      <p>
        {state.henyo?.guesser
          ? `${state.henyo.guesser}, face away from this screen.`
          : "Guessing player: face away from this screen."}
      </p>
      {state.henyo?.responder && (
        <p>Responding player: {state.henyo.responder}</p>
      )}
      {state.henyo?.response && (
        <strong className="henyo-response">
          {state.henyo.response.toUpperCase()}
        </strong>
      )}
      {state.question?.clue && (
        <div className="projection-clue">{state.question.clue}</div>
      )}
    </div>
  );
}

export function HostControls({
  state: s,
  command,
  control,
  busy,
  ended,
}: GameHostProps) {
  const roles = s.henyo ?? {
    guesserId: s.picker.pool[0]?.id ?? "",
    responderId: s.picker.pool[1]?.id ?? "",
    wordVisible: true,
  };
  return (
    <section className="host-game-controls">
      <h3>Roles & responses</h3>
      <div className="form-grid">
        {(["guesserId", "responderId"] as const).map((role) => (
          <Field
            key={role}
            label={
              role === "guesserId" ? "Guessing player" : "Responding player"
            }
          >
            <select
              value={roles[role]}
              disabled={busy || ended}
              onChange={(e) =>
                command(
                  "henyo-roles",
                  role === "guesserId"
                    ? [e.target.value, roles.responderId]
                    : [roles.guesserId, e.target.value],
                )
              }
            >
              {s.picker.pool.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
        ))}
      </div>
      <div className="actions wrap">
        {control(
          roles.wordVisible ? "Hide secret word" : "Show secret word",
          "henyo-word",
          roles.wordVisible ? EyeOff : Eye,
          !roles.wordVisible,
        )}
        {control("Next player", "henyo-next-player", SkipForward)}
      </div>
      <div
        className="henyo-response-controls"
        aria-label="Respond to the guesser"
      >
        <span>Respond to the guesser</span>
        <div className="actions wrap">
          {["Oo", "Hindi", "Pwede"].map((response) => (
            <Button
              key={response}
              disabled={busy || ended}
              variant="outline"
              onClick={() => command("henyo-response", response)}
            >
              {response}
            </Button>
          ))}
        </div>
      </div>
    </section>
  );
}
