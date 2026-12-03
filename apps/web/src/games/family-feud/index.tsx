import {
  Check,
  Eye,
  Flag,
  Minus,
  Play,
  Shuffle,
  SkipForward,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { definition } from "../../../../../packages/shared/src/games/family-feud";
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

export function HostControls({ state: s, control, command }: GameHostProps) {
  return (
    <>
      <div className="note">{definition.rules}</div>
      <div className="feud-controls">
        <Field label="Round multiplier">
          <select
            value={s.config.multiplier}
            disabled={!!s.tiles.length || s.roundAwarded}
            onChange={(e) => command("multiplier", +e.target.value)}
          >
            {[1, 2, 3].map((v) => (
              <option key={v} value={v}>
                {v}x points
              </option>
            ))}
          </select>
        </Field>
        <div className="section-heading">
          <h3>Round bank: {s.bank} points</h3>
          <Badge>Phase: {s.phase}</Badge>
        </div>
        <div className="strike-display">
          {"✕ ".repeat(s.strikes) || "No strikes"}
        </div>
        <div className="actions wrap">
          {control("Play", "play", Play)}
          {control("Pass", "pass", SkipForward)}
          {control("Remove strike", "remove-strike", Minus)}
          {control("Start steal", "steal", Shuffle)}
          {control(
            "Steal correct",
            "steal-success",
            Check,
            undefined,
            "outline",
            s.phase !== "steal",
          )}
          {control(
            "Steal failed",
            "steal-fail",
            X,
            undefined,
            "outline",
            s.phase !== "steal",
          )}
          {control("Reveal all (no points)", "reveal-all", Eye)}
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
    </>
  );
}
