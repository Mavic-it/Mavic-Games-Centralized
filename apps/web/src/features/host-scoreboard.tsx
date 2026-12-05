import { useState } from "react";
import { Check, Eye, Minus, Plus, UsersRound } from "lucide-react";
import { Badge, Field, Modal } from "../components/common";
import { Button } from "../components/ui/button";
import type { GameHostProps } from "../games/shared";

export function HostScoreboard({
  state: s,
  command,
  control,
  busy,
  ended,
}: GameHostProps) {
  const [adjust, setAdjust] = useState(10);
  const [roster, setRoster] = useState(false);
  const active = s.targets.find((t) => t.id === s.active);
  return (
    <section className="panel host-scoreboard" aria-label="Scoreboard">
      <div className="section-heading">
        <h2>Scoreboard</h2>
        <Badge>
          {s.targets.length}{" "}
          {s.targets.some((t) => t.members.length > 1) ? "teams" : "players"}
        </Badge>
      </div>
      <p className="host-panel-hint">
        Select who is answering before you score.
      </p>
      <div className="host-targets">
        {s.targets.map((t) => (
          <button
            key={t.id}
            style={{ "--team-color": t.color } as React.CSSProperties}
            className={s.active === t.id ? "selected" : ""}
            aria-pressed={s.active === t.id}
            aria-label={`${t.name}, ${t.score} points${s.active === t.id ? ", active" : ""}`}
            disabled={busy || ended}
            onClick={() => command("active", t.id)}
          >
            <span className="host-target-marker">
              {s.active === t.id && <Check size={13} />}
            </span>
            <span>
              {t.name}
              <small>
                {s.active === t.id
                  ? "Answering now"
                  : t.members.length > 1
                    ? `${t.members.length} members`
                    : "Select to answer"}
              </small>
            </span>
            <strong>{t.score}</strong>
          </button>
        ))}
      </div>
      <div className="host-score-tools">
        {control("Show standings", "scoreboard", Eye)}
        <Button
          variant="ghost"
          size="icon"
          aria-label="View players and teams"
          onClick={() => setRoster(true)}
        >
          <UsersRound size={17} />
        </Button>
      </div>
      <details className="host-secondary">
        <summary>Adjust score manually</summary>
        <p className="host-panel-hint">
          Apply to {active?.name ?? "the active player"}.
        </p>
        <Field label="Manual score adjustment">
          <input
            type="number"
            min="1"
            max="10000"
            value={adjust}
            onChange={(e) => setAdjust(+e.target.value)}
          />
        </Field>
        <div className="actions">
          {control(
            "Add",
            "score",
            Plus,
            adjust,
            "outline",
            !Number.isInteger(adjust) || adjust < 1 || adjust > 10000,
          )}
          {control(
            "Deduct",
            "score",
            Minus,
            -adjust,
            "outline",
            !Number.isInteger(adjust) || adjust < 1 || adjust > 10000,
          )}
        </div>
      </details>
      {roster && (
        <Modal
          title="Players & teams"
          wide
          onClose={() => setRoster(false)}
          className="host-roster-modal"
        >
          <p className="setup-dialog-hint">
            The participants in this game, grouped by their scoring team.
          </p>
          <div className="host-roster-grid">
            {s.targets.map((t) => (
              <section key={t.id}>
                <div className="section-heading">
                  <h3>{t.name}</h3>
                  <Badge>{t.score} pts</Badge>
                </div>
                <ul>
                  {t.members.map((m) => (
                    <li key={m.id}>{m.name}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Modal>
      )}
    </section>
  );
}
