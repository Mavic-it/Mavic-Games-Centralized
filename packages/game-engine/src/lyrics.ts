import type { Command, SessionState } from "../../shared/src";
import { isLyricsQuestion } from "../../shared/src/game-resources";
export function lyricsGame(s: SessionState) {
  return (
    s.gameId === "sing-it-guess-it" &&
    !!s.questions[s.index] &&
    isLyricsQuestion(s.questions[s.index])
  );
}
export function lyricsCutoff(s: SessionState) {
  const q = s.questions[s.index];
  const m = q?.media.find((m) => m.role === "question");
  return m && lyricsGame(s)
    ? Math.max(0, Number(q.metadata.stopTime) - m.start)
    : null;
}
export function answerTimerSeconds(s: SessionState) {
  return lyricsGame(s)
    ? (s.questions[s.index].metadata.answerTimeLimit ?? s.config.timer)
    : (s.questions[s.index]?.timer ?? s.config.timer);
}
export function applyLyricsCommand(
  s: SessionState,
  c: Command,
  now: number,
): number | undefined {
  if (!lyricsGame(s))
    throw Error("This song is not configured for lyrics completion.");
  const q = s.questions[s.index];
  const m = q.media.find((m) => m.role === "question");
  if (!m) throw Error("Choose a song audio file first.");
  s.performance ??= { stage: "listening" };
  if (c.type === "media-cutoff") {
    const stop = lyricsCutoff(s)!;
    if (
      s.performance.stage !== "listening" ||
      s.media.status !== "playing" ||
      s.media.position + (now - s.media.changedAt) / 1000 < stop
    )
      throw Error("The song has not reached its stop time.");
    s.media = { ...s.media, status: "paused", position: stop, changedAt: now };
    s.performance.stage = "answering";
    const seconds = q.metadata.answerTimeLimit ?? s.config.timer;
    s.timer = {
      remaining: seconds * 1000,
      deadline: seconds > 0 ? now + seconds * 1000 : null,
    };
  } else if (c.type === "song-continue") {
    if (s.performance.stage === "listening")
      throw Error("Wait for the missing lyrics first.");
    s.performance.stage = "continuation";
    s.media = {
      ...s.media,
      status: "playing",
      position: Math.max(
        0,
        (q.metadata.continuationTime ?? q.metadata.stopTime) - m.start,
      ),
      changedAt: now,
    };
  } else if (c.type === "reveal-lyrics") s.revealed = true;
  else {
    if (s.status !== "playing" || s.performance.stage === "listening")
      throw Error("Wait for the music to stop before judging the answer.");
    const title = c.type.startsWith("title-");
    if (title && s.config.mode !== "lyrics-and-title")
      throw Error("Song title guessing is disabled.");
    const key = title ? "titleOutcome" : "lyricsOutcome";
    if (s.performance[key]) throw Error("This answer has already been judged.");
    if (s.performance.targetId && s.performance.targetId !== s.active)
      throw Error(
        "Finish this participant's lyrics and title before changing players.",
      );
    s.performance.targetId = s.active;
    const correct = c.type.endsWith("-correct");
    s.performance[key] = correct ? "correct" : "incorrect";
    if (
      s.performance.lyricsOutcome &&
      (s.config.mode !== "lyrics-and-title" || s.performance.titleOutcome)
    ) {
      s.outcomes[q.id] = s.performance.lyricsOutcome;
      s.timer = {
        remaining:
          s.timer.deadline == null
            ? s.timer.remaining
            : Math.max(0, s.timer.deadline - now),
        deadline: null,
      };
    }
    return correct
      ? title
        ? (s.config.titlePoints ?? 5)
        : (s.config.lyricsPoints ?? 10)
      : -(s.config.penalty ?? 0);
  }
}
