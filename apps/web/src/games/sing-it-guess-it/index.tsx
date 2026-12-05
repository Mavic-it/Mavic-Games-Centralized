import { Field } from "../../components/common";
import { Button } from "../../components/ui/button";
import type { GameHostProps } from "../shared";
import { MysteryStage, type GameProjectionProps } from "../shared";
import { isLyricsQuestion } from "../../../../../packages/shared/src/game-resources";
import { MediaControls } from "../../components/media-controls";
import { Check, Eye, Play, X } from "lucide-react";
export function Projection({ state, sessionId }: GameProjectionProps) {
  if (state.performance)
    return (
      <div className="projection-center lyrics-stage">
        <span className="projection-eyebrow">
          {state.performance.stage === "listening"
            ? "LISTEN TO THE SONG"
            : state.performance.stage === "answering"
              ? "CONTINUE SINGING!"
              : "SING ALONG"}
        </span>
        <h1>{state.performance.before}</h1>
        <div className="missing-lyrics">
          {state.performance.missing ?? "________   ________   ________"}
        </div>
        {state.performance.songTitle && (
          <h2 className="answer-reveal">{state.performance.songTitle}</h2>
        )}
      </div>
    );
  return <MysteryStage state={state} sessionId={sessionId} performance />;
}

export function HostControls({
  state: s,
  command,
  control,
  busy,
  ended,
}: GameHostProps) {
  const q = s.questions[s.index];
  const listening = (s.performance?.stage ?? "listening") === "listening";
  if (isLyricsQuestion(q))
    return (
      <section className="host-game-controls lyrics-controls">
        <div className="host-lyrics-clue">
          <h3>1. Play to the cutoff</h3>
          <p>
            <strong>Song:</strong> {q.metadata.songTitle}
          </p>
          <blockquote>{q.metadata.lyricsBefore}</blockquote>
          <p className="host-panel-hint">
            Stops at {q.metadata.stopTime}s ·{" "}
            {listening
              ? "Listening"
              : s.performance?.stage === "answering"
                ? "Waiting for the singer"
                : "Sing along"}
          </p>
          <MediaControls command={command} disabled={busy || ended} song />
        </div>
        <div className="host-lyrics-judge">
          <h3>2. Judge the missing lyrics</h3>
          <div className="host-main-actions">
            {control(
              "Correct lyrics",
              "lyrics-correct",
              Check,
              undefined,
              "default",
              !!s.performance?.lyricsOutcome || listening,
            )}
            {control(
              "Incorrect lyrics",
              "lyrics-incorrect",
              X,
              undefined,
              "destructive",
              !!s.performance?.lyricsOutcome || listening,
            )}
            {control("Reveal lyrics", "reveal-lyrics", Eye)}
          </div>
        </div>
        {s.config.mode === "lyrics-and-title" && (
          <div className="host-lyrics-judge">
            <h3>3. Judge the song title</h3>
            <div className="host-main-actions">
              {control(
                "Correct song title",
                "title-correct",
                Check,
                undefined,
                "default",
                !!s.performance?.titleOutcome || listening,
              )}
              {control(
                "Incorrect song title",
                "title-incorrect",
                X,
                undefined,
                "destructive",
                !!s.performance?.titleOutcome || listening,
              )}
              {control("Reveal song title", "reveal-title", Eye)}
            </div>
          </div>
        )}
        <div className="host-lyrics-resume">
          {control(
            "Resume song",
            "song-continue",
            Play,
            undefined,
            "outline",
            listening,
          )}
          <p>Continue playback when judging is finished.</p>
        </div>
        {q.metadata.fullLyrics && (
          <details className="host-secondary">
            <summary>Full lyrics (host only)</summary>
            <p>{q.metadata.fullLyrics}</p>
          </details>
        )}
      </section>
    );
  return (
    <section className="host-game-controls">
      <h3>Choose the singer</h3>
      <div className="form-grid">
        <Field label="Singer (private title is provided verbally)">
          <select
            value={s.singer}
            disabled={busy || ended}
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
          disabled={busy || ended}
          onClick={() => command("singer-random")}
        >
          Choose random singer
        </Button>
      </div>
    </section>
  );
}
