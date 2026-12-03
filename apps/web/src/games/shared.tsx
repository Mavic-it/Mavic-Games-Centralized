import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Command, SessionState } from "../../../../packages/shared/src";
import type { PublicState } from "../../../../packages/game-engine/src";
export type GameProjectionProps = { state: PublicState; sessionId: string };
export interface GameHostProps {
  state: SessionState;
  command: (type: Command["type"], value?: Command["value"]) => Promise<void>;
  control: (
    label: string,
    type: Command["type"],
    icon: LucideIcon,
    value?: Command["value"],
    variant?: "default" | "outline" | "destructive" | "ghost",
    disabled?: boolean,
  ) => ReactNode;
  busy: boolean;
  ended: boolean;
}
export function MysteryStage({
  state: s,
  sessionId,
  audio = false,
  performance = false,
}: {
  state: PublicState;
  sessionId: string;
  audio?: boolean;
  performance?: boolean;
}) {
  const q = s.question;
  const image = q?.media.find(
    (m) => m.role === "reveal" && m.mime.startsWith("image"),
  );
  return (
    <div className="projection-center question-stage">
      {audio && !q?.answer && (
        <div
          className={`waveform ${s.media.status === "playing" ? "playing" : ""}`}
        >
          {Array.from({ length: 25 }, (_, i) => (
            <i
              key={i}
              style={{
                height: `${20 + ((i * 37) % 80)}%`,
                animationDelay: `${i * 0.07}s`,
              }}
            />
          ))}
        </div>
      )}
      <motion.h1
        className={q?.answer ? "answer-reveal" : ""}
        key={q?.answer ?? q?.text}
        initial={{ rotateY: 70, opacity: 0 }}
        animate={{ rotateY: 0, opacity: 1 }}
      >
        {q?.answer ??
          (performance
            ? s.singer
              ? `${s.singer}, take the stage!`
              : "The stage is yours!"
            : q?.text)}
      </motion.h1>
      {q?.artist && <p className="projection-artist">{q.artist}</p>}
      {q?.soundtrack && <p className="projection-artist">{q.soundtrack}</p>}
      {q?.recordingType === "impersonation" && <p>Impersonation recording</p>}
      {performance && !q?.answer && <p>{q?.instructions}</p>}
      {q?.clue && <div className="projection-clue">Clue: {q.clue}</div>}
      {image && (
        <img
          className="projection-reveal-image"
          alt="Answer reveal"
          src={`/api/display/${sessionId}/media/${image.id}`}
        />
      )}
    </div>
  );
}
