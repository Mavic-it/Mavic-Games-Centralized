import {
  Check,
  Flag,
  Minus,
  Play,
  Shuffle,
  SkipForward,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { Badge, Field } from "../../components/common";
import type { GameHostProps, GameProjectionProps } from "../shared";
export function Projection({ state: s }: GameProjectionProps) {
  const q = s.question;
  return (
    <>
      <h1 className="feud-question">{q?.text}</h1>
      {q?.clue && <div className="projection-clue">Clue: {q.clue}</div>}
      <div className="projection-answer-board">
        {q?.tiles.map((a, i) => (
          <motion.div
            className={a.text ? "revealed" : ""}
            key={`${s.index}-${i}-${!!a.text}`}
            initial={{ rotateX: a.text ? 90 : 0 }}
            animate={{ rotateX: 0 }}
          >
            <span>{a.rank}</span>
            <strong>{a.text ?? "••••••••"}</strong>
            <b>{a.points ?? "?"}</b>
          </motion.div>
        ))}
      </div>
      <div className="projection-feud-footer">
        <span>
          ROUND BANK <b>{s.bank}</b>
        </span>
        <strong className="projection-strikes">{"✕ ".repeat(s.strikes)}</strong>
        <span>
          {s.multiplier}× POINTS · {s.phase}
        </span>
      </div>
    </>
  );
}

export function HostControls({
  state: s,
  control,
  command,
  busy,
}: GameHostProps) {
  return (
    <>
      <div className="feud-controls">
        <div className="feud-round-stats">
          <div>
            <small>Round bank</small>
            <strong>
              {s.bank}
              <span> points</span>
            </strong>
          </div>
          <div>
            <small>
              Strikes · {s.strikes} / {s.config.maxStrikes}
            </small>
            <strong className="strike-display">
              {"✕ ".repeat(s.strikes) || "No strikes"}
            </strong>
          </div>
          <Field label="Round multiplier">
            <select
              value={s.config.multiplier}
              disabled={busy || !!s.tiles.length || s.roundAwarded}
              onChange={(e) => command("multiplier", +e.target.value)}
            >
              {[1, 2, 3].map((v) => (
                <option key={v} value={v}>
                  {v}x points
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="section-heading">
          <h3>Round controls</h3>
          <Badge>{s.phase.replaceAll("-", " ")}</Badge>
        </div>
        <div
          className={`feud-phase-group ${s.phase === "face-off" ? "current" : ""}`}
        >
          <div>
            <span>1</span>
            <h3>Face-off</h3>
          </div>
          <div className="actions wrap">
            {control(
              "Play",
              "play",
              Play,
              undefined,
              "outline",
              s.roundAwarded,
            )}
            {control(
              "Pass",
              "pass",
              SkipForward,
              undefined,
              "outline",
              s.roundAwarded,
            )}
            {control(
              "Remove strike",
              "remove-strike",
              Minus,
              undefined,
              "ghost",
              !s.strikes || s.roundAwarded,
            )}
          </div>
        </div>
        {s.config.allowSteal !== false && (
          <div
            className={`feud-phase-group ${s.phase === "steal" ? "current" : ""}`}
          >
            <div>
              <span>2</span>
              <h3>Steal opportunity</h3>
            </div>
            <div className="actions wrap">
              {control(
                "Start steal",
                "steal",
                Shuffle,
                undefined,
                "outline",
                s.roundAwarded,
              )}
              {control(
                "Steal correct",
                "steal-success",
                Check,
                undefined,
                "outline",
                s.phase !== "steal" || s.roundAwarded,
              )}
              {control(
                "Steal failed",
                "steal-fail",
                X,
                undefined,
                "outline",
                s.phase !== "steal" || s.roundAwarded,
              )}
            </div>
          </div>
        )}
        <div
          className={`feud-phase-group ${s.phase === "award" ? "current" : ""}`}
        >
          <div>
            <span>3</span>
            <h3>{s.roundAwarded ? "Round awarded" : "Award & continue"}</h3>
          </div>
          <div className="actions wrap">
            {control(
              "Award round bank",
              "award-round",
              Flag,
              undefined,
              "default",
              s.roundAwarded,
            )}
          </div>
        </div>
      </div>
    </>
  );
}
