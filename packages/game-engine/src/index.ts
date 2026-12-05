import { gameModules } from "../../shared/src/games";
import { randomInt } from "node:crypto";
import { mediaOptionsSchema } from "../../shared/src";
import {
  answerTimerSeconds,
  applyLyricsCommand,
  lyricsCutoff,
  lyricsGame,
} from "./lyrics";
import { publicPrompts } from "../../shared/src/game-resources";
import type {
  Command,
  GameConfig,
  GameId,
  SessionState,
  SnapshotQuestion,
  Target,
} from "../../shared/src";
export function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function balancedTeams<T extends { id: string }>(
  players: T[],
  count: number,
  excluded: string[] = [],
): T[][] {
  if (count < 1) throw Error("At least one team is required");
  const eligible = players.filter((p) => !excluded.includes(p.id));
  if (new Set(eligible.map((p) => p.id)).size !== eligible.length)
    throw Error("Duplicate players");
  const teams: T[][] = Array.from({ length: count }, () => []);
  shuffle(eligible).forEach((p, i) => teams[i % count].push(p));
  return teams;
}
export function remaining(s: SessionState, now = Date.now()) {
  return s.timer.deadline === null
    ? s.timer.remaining
    : Math.max(0, s.timer.deadline - now);
}
export function initialState(
  gameId: GameId,
  config: GameConfig,
  questions: SnapshotQuestion[],
  targets: Target[],
  pool: { id: string; name: string }[] = [],
): SessionState {
  return {
    gameId,
    config,
    questions,
    targets,
    index: 0,
    active: targets[0]?.id ?? "",
    status: "ready",
    screen: "standby",
    revealed: false,
    tiles: [],
    strikes: 0,
    bank: 0,
    roundAwarded: false,
    phase: "face-off",
    outcomes: {},
    timer: {
      remaining: (questions[0]?.timer ?? config.timer) * 1000,
      deadline: null,
    },
    media: {
      status: "stopped",
      position: 0,
      changedAt: Date.now(),
      muted: false,
    },
    clue: false,
    singer: "",
    henyo:
      gameId === "pinoy-henyo"
        ? {
            guesserId: pool[0]?.id ?? "",
            responderId: pool[1]?.id ?? "",
            wordVisible: config.henyoShowWord ?? true,
          }
        : undefined,
    picker: { pool, selected: [], accepted: [] },
    log: [],
    undo: [],
  };
}
function resetQuestion(s: SessionState) {
  const q = s.questions[s.index];
  s.revealed = false;
  s.revealedTitle = false;
  s.revealedArtist = false;
  s.revealedImage = false;
  s.clue = false;
  s.tiles = [];
  s.strikes = 0;
  s.bank = 0;
  s.roundAwarded = false;
  s.phase = "face-off";
  s.performance = lyricsGame(s) ? { stage: "listening" } : undefined;
  if (s.henyo) s.henyo.response = undefined;
  if (s.gameId === "family-feud")
    s.config.multiplier =
      q?.metadata.roundMultiplier ??
      s.config.roundMultipliers?.[s.index] ??
      s.config.multiplier;
  s.timer = { remaining: answerTimerSeconds(s) * 1000, deadline: null };
  s.media = {
    ...s.media,
    status: "stopped",
    position: 0,
    changedAt: Date.now(),
  };
}
export function applyCommand(
  input: SessionState,
  c: Command,
  now = Date.now(),
): { state: SessionState; score?: { targetId: string; delta: number } } {
  if (c.type === "undo") {
    if (!input.undo.length) throw Error("Nothing to undo");
    const undo = [...input.undo];
    const previous = undo.pop()!;
    const before =
      input.targets.find((t) => t.id === previous.active)?.score ?? 0;
    const after =
      previous.targets.find((t) => t.id === previous.active)?.score ?? 0;
    return {
      state: { ...previous, undo },
      score:
        after !== before
          ? { targetId: previous.active, delta: after - before }
          : undefined,
    };
  }
  if (
    input.status === "completed" &&
    !["scoreboard", "standby"].includes(c.type)
  )
    throw Error("This game has ended");
  const s = structuredClone(input);
  const { undo: _, ...snapshot } = structuredClone(input);
  s.undo = [...s.undo.slice(-29), snapshot];
  let score: { targetId: string; delta: number } | undefined;
  const q = s.questions[s.index];
  const target = () => {
    const t = s.targets.find((t) => t.id === s.active);
    if (!t) throw Error("Select a player or team");
    return t;
  };
  const award = (delta: number) => {
    const t = target();
    t.score += delta;
    score = { targetId: t.id, delta };
  };
  const pause = () => {
    s.timer = { remaining: remaining(s, now), deadline: null };
    if (s.media.status === "playing") {
      s.media.position += (now - s.media.changedAt) / 1000;
      s.media.status = "paused";
      s.media.changedAt = now;
    }
  };
  const settle = (outcome: string) => {
    if (!q) throw Error("No question selected");
    if (s.outcomes[q.id]) throw Error("Question already scored or skipped");
    s.outcomes[q.id] = outcome;
    pause();
  };
  switch (c.type) {
    case "start":
    case "resume":
      if (c.type === "start" && s.gameId === "family-feud")
        s.config.multiplier =
          q?.metadata.roundMultiplier ??
          s.config.roundMultipliers?.[s.index] ??
          s.config.multiplier;
      if (lyricsGame(s)) s.performance ??= { stage: "listening" };
      s.status = "playing";
      s.screen =
        c.type === "start" &&
        s.gameId === "flip-card-challenge" &&
        s.config.mode !== "random"
          ? "board"
          : "gameplay";
      break;
    case "pause":
      pause();
      s.status = "paused";
      break;
    case "standby":
      pause();
      s.screen = "standby";
      break;
    case "scoreboard":
      s.screen = "scoreboard";
      break;
    case "gameplay":
      s.screen = "gameplay";
      break;
    case "timer-start":
      if (
        lyricsGame(s) &&
        (s.performance?.stage ?? "listening") === "listening"
      )
        throw Error("The answer timer starts when the song stops.");
      if (s.status !== "playing") throw Error("Start or resume the game first");
      if (s.timer.deadline !== null) throw Error("Timer already running");
      if (answerTimerSeconds(s) === 0) throw Error("Timer disabled");
      s.timer.deadline = now + s.timer.remaining;
      break;
    case "timer-pause":
      s.timer = { remaining: remaining(s, now), deadline: null };
      break;
    case "timer-reset":
      s.timer = {
        remaining: answerTimerSeconds(s) * 1000,
        deadline: null,
      };
      break;
    case "timer-expired":
      if (s.timer.deadline === null || s.timer.deadline > now)
        throw Error("Timer has not expired");
      s.timer = { remaining: 0, deadline: null };
      if (s.config.expirationAction === "pause") {
        pause();
        s.status = "paused";
      }
      if (s.config.expirationAction === "reveal" && !lyricsGame(s))
        s.revealed = true;
      s.cue = { kind: "time-up", at: now, id: c.id };
      break;
    case "timer-adjust": {
      const amount = Number(c.value);
      if (!Number.isFinite(amount) || Math.abs(amount) > 7200)
        throw Error("Invalid time adjustment");
      s.timer.remaining = Math.max(0, remaining(s, now) + amount * 1000);
      if (s.timer.deadline !== null) s.timer.deadline = now + s.timer.remaining;
      break;
    }
    case "active":
      if (lyricsGame(s) && s.performance?.targetId && !s.outcomes[q.id])
        throw Error("Finish both answers before changing players.");
      if (!s.targets.some((t) => t.id === c.value))
        throw Error("Unknown player or team");
      if (s.gameId === "pinoy-henyo" && s.active !== c.value)
        s.timer = {
          remaining: (q?.timer ?? s.config.timer) * 1000,
          deadline: null,
        };
      s.active = String(c.value);
      break;
    case "singer-random":
      if (!s.picker.pool.length) throw Error("No eligible singers");
      s.singer = shuffle(s.picker.pool)[0].id;
      break;
    case "singer":
      if (!s.picker.pool.some((p) => p.id === c.value))
        throw Error("Singer is not eligible");
      s.singer = String(c.value);
      break;
    case "henyo-roles": {
      if (
        s.gameId !== "pinoy-henyo" ||
        !Array.isArray(c.value) ||
        c.value.length !== 2 ||
        c.value[0] === c.value[1] ||
        c.value.some((id) => !s.picker.pool.some((p) => p.id === id))
      )
        throw Error("Choose two different included players.");
      s.henyo = {
        ...s.henyo,
        guesserId: c.value[0],
        responderId: c.value[1],
        wordVisible: s.henyo?.wordVisible ?? true,
      };
      const guesserId = c.value[0];
      const guesserTarget = s.targets.find((t) =>
        t.members.some((m) => m.id === guesserId),
      );
      if (guesserTarget) s.active = guesserTarget.id;
      break;
    }
    case "henyo-word":
      if (s.gameId !== "pinoy-henyo" || typeof c.value !== "boolean")
        throw Error("Word visibility is only available in Pinoy Henyo.");
      s.henyo = {
        guesserId: s.picker.pool[0]?.id ?? "",
        responderId: s.picker.pool[1]?.id ?? "",
        ...s.henyo,
        wordVisible: c.value,
      };
      if (!c.value) {
        s.revealed = false;
        s.revealedTitle = false;
      }
      break;
    case "henyo-response":
      if (
        s.gameId !== "pinoy-henyo" ||
        !["Oo", "Hindi", "Pwede"].includes(String(c.value))
      )
        throw Error("Choose Oo, Hindi or Pwede.");
      s.henyo = {
        guesserId: "",
        responderId: "",
        wordVisible: true,
        ...s.henyo,
        response: String(c.value),
      };
      break;
    case "henyo-next-player": {
      if (s.gameId !== "pinoy-henyo" || s.picker.pool.length < 2)
        throw Error("Pinoy Henyo needs two included players.");
      const i = s.picker.pool.findIndex((p) => p.id === s.henyo?.guesserId);
      const guesser = s.picker.pool[(i + 1) % s.picker.pool.length];
      const responder = s.picker.pool[(i + 2) % s.picker.pool.length];
      s.henyo = {
        guesserId: guesser.id,
        responderId: responder.id,
        wordVisible: s.henyo?.wordVisible ?? true,
      };
      s.active =
        s.targets.find((t) => t.members.some((p) => p.id === guesser.id))?.id ??
        s.active;
      if (s.outcomes[q.id]) {
        const next = s.questions.findIndex((v) => !s.outcomes[v.id]);
        if (next < 0) throw Error("No unused words remain.");
        s.index = next;
        resetQuestion(s);
      }
      s.revealed = false;
      s.timer = {
        remaining: (q?.timer ?? s.config.timer) * 1000,
        deadline: null,
      };
      break;
    }
    case "next":
    case "skip":
      if (c.type === "skip" && q && !s.outcomes[q.id])
        s.outcomes[q.id] = "skipped";
      {
        const next = s.questions.findIndex(
          (v, i) => i > s.index && !s.outcomes[v.id],
        );
        if (next < 0) {
          if (c.type === "skip") {
            pause();
            s.screen =
              s.gameId === "flip-card-challenge" ? "board" : "scoreboard";
            break;
          }
          throw Error("No unused questions remain");
        }
        const turnRemaining = remaining(s, now);
        s.index = next;
        resetQuestion(s);
        if (s.gameId === "pinoy-henyo" && s.questions[s.index].timer === null)
          s.timer.remaining = turnRemaining;
      }
      break;
    case "previous":
      if (s.index === 0) throw Error("Already at first question");
      s.index--;
      resetQuestion(s);
      break;
    case "reveal":
      s.revealed = true;
      if (s.gameId === "family-feud") s.tiles = q.answers.map((_, i) => i);
      break;
    case "reveal-title":
      s.revealedTitle = true;
      break;
    case "media-cutoff":
    case "song-continue":
    case "reveal-lyrics":
    case "lyrics-correct":
    case "lyrics-incorrect":
    case "title-correct":
    case "title-incorrect": {
      const points = applyLyricsCommand(s, c, now);
      if (points !== undefined) award(points);
      break;
    }
    case "reveal-artist":
      s.revealedArtist = true;
      break;
    case "reveal-image":
      s.revealedImage = true;
      break;
    case "clue":
      s.clue = true;
      break;
    case "correct":
      if (lyricsGame(s))
        throw Error("Use Correct lyrics or Correct song title for this song.");
      if (s.gameId === "flip-card-challenge" && s.screen !== "gameplay")
        throw Error("Select a card before scoring");
      if (s.gameId === "family-feud")
        throw Error("Reveal answers and award the round");
      settle("correct");
      award(gameModules[s.gameId].score(q, s.config));
      s.revealed = true;
      break;
    case "incorrect":
      if (lyricsGame(s))
        throw Error("Use the lyrics or song title controls for this song.");
      if (s.gameId === "family-feud") {
        if (s.roundAwarded || s.strikes >= s.config.maxStrikes)
          throw Error("The strike limit has been reached.");
        s.strikes = Math.min(s.config.maxStrikes, s.strikes + 1);
        if (s.strikes === s.config.maxStrikes)
          s.phase = s.config.allowSteal === false ? "award" : "steal";
      } else {
        settle("incorrect");
        award(-s.config.penalty);
      }
      break;
    case "multiplier": {
      const value = Number(c.value);
      if (
        !Number.isInteger(value) ||
        value < 1 ||
        value > 10 ||
        s.tiles.length ||
        s.bank ||
        s.outcomes[q.id]
      )
        throw Error(
          "Set the multiplier before revealing or scoring this round",
        );
      s.config.multiplier = value;
      break;
    }
    case "score": {
      const delta = Number(c.value);
      if (!Number.isInteger(delta) || Math.abs(delta) > 10000)
        throw Error("Invalid score");
      award(delta);
      break;
    }
    case "reveal-tile": {
      if (s.gameId !== "family-feud")
        throw Error("Only Family Feud supports answer tiles");
      const n = Number(c.value);
      if (!q.answers[n] || s.tiles.includes(n) || s.roundAwarded)
        throw Error("Answer already revealed or round awarded");
      s.tiles.push(n);
      s.bank += q.answers[n].points * s.config.multiplier;
      break;
    }
    case "reveal-all":
      s.tiles = q.answers.map((_, i) => i);
      break;
    case "strike":
      if (
        s.gameId !== "family-feud" ||
        s.roundAwarded ||
        s.strikes >= s.config.maxStrikes
      )
        throw Error("No more strikes can be added.");
      s.strikes = Math.min(s.config.maxStrikes, s.strikes + 1);
      if (s.strikes === s.config.maxStrikes)
        s.phase = s.config.allowSteal === false ? "award" : "steal";
      break;
    case "remove-strike":
      s.strikes = Math.max(0, s.strikes - 1);
      break;
    case "play":
      s.phase = "play";
      break;
    case "pass":
      s.active = s.targets.find((t) => t.id !== s.active)?.id ?? s.active;
      s.phase = "play";
      break;
    case "steal":
      if (s.config.allowSteal === false)
        throw Error("Stealing is disabled for this game.");
      s.phase = "steal";
      s.active = s.targets.find((t) => t.id !== s.active)?.id ?? s.active;
      break;
    case "steal-fail":
      if (s.phase !== "steal") throw Error("No steal in progress");
      s.active = s.targets.find((t) => t.id !== s.active)?.id ?? s.active;
      s.phase = "award";
      break;
    case "steal-success":
      if (s.phase !== "steal") throw Error("No steal in progress");
      s.phase = "award";
      break;
    case "award-round":
      if (s.gameId !== "family-feud" || s.roundAwarded)
        throw Error("Round cannot be awarded again");
      settle("completed");
      award(s.bank);
      s.roundAwarded = true;
      s.phase = "completed";
      break;
    case "card": {
      if (s.gameId !== "flip-card-challenge")
        throw Error("Card action requires Flip Card Challenge");
      const index = Number(c.value);
      if (!s.questions[index] || s.outcomes[s.questions[index].id])
        throw Error("Card is unavailable");
      s.index = index;
      resetQuestion(s);
      s.screen = "gameplay";
      break;
    }
    case "board":
      s.screen = "board";
      pause();
      break;
    case "reset-board":
      if (s.gameId !== "flip-card-challenge") throw Error("Not a card game");
      s.outcomes = {};
      resetQuestion(s);
      s.screen = "board";
      break;
    case "restart":
      if (q && s.outcomes[q.id])
        throw Error(
          "Undo the scoring action before restarting a completed question",
        );
      resetQuestion(s);
      break;
    case "media-options": {
      const options = mediaOptionsSchema.parse(c.value);
      s.config.volume = options.volume;
      s.config.clipDuration = options.clipDuration;
      q.media = q.media.map((m) =>
        m.role === "question"
          ? { ...m, start: options.start, end: options.end }
          : m,
      );
      s.media = { ...s.media, status: "stopped", position: 0, changedAt: now };
      break;
    }
    case "media-replay":
    case "media-play":
      if (s.status !== "playing")
        throw Error("Start or resume the game before playing media.");
      if (!q.media.some((m) => m.role === "question"))
        throw Error("This question needs a local media upload");
      if (lyricsGame(s) && s.media.status === "stopped")
        s.performance = { ...s.performance, stage: "listening" };
      s.media = {
        ...s.media,
        status: "playing",
        position:
          c.type !== "media-replay" && s.media.status === "paused"
            ? s.media.position
            : 0,
        changedAt: now,
      };
      if (lyricsGame(s) && (c.type === "media-replay" || !s.performance)) {
        s.performance = { ...s.performance, stage: "listening" };
        s.timer = { ...s.timer, deadline: null };
      }
      break;
    case "media-pause":
      if (s.media.status === "playing")
        s.media.position += (now - s.media.changedAt) / 1000;
      s.media.status = "paused";
      s.media.changedAt = now;
      break;
    case "media-stop":
      s.media = { ...s.media, status: "stopped", position: 0, changedAt: now };
      break;
    case "sound":
    case "sound-stop":
      break;
    case "mute":
      s.media.muted = !s.media.muted;
      break;
    case "picker":
    case "picker-team": {
      const count = Number(c.value ?? 1);
      if (!Number.isInteger(count) || count < 1 || count > 100)
        throw Error("Invalid selection count");
      const pool = (
        c.type === "picker-team"
          ? s.targets
              .filter((t) => t.members.length)
              .map((t) => ({ id: t.id, name: t.name }))
          : s.picker.pool
      ).filter(
        (p) =>
          s.config.preventRepeat === false || !s.picker.accepted.includes(p.id),
      );
      if (pool.length < count) throw Error("Not enough eligible participants");
      s.picker.selected = shuffle(pool).slice(0, count);
      s.picker.revealAt = now + 3000;
      s.screen = "picker";
      break;
    }
    case "picker-accept":
      s.picker.accepted = [
        ...new Set([
          ...s.picker.accepted,
          ...s.picker.selected.map((p) => p.id),
        ]),
      ];
      break;
    case "picker-reset":
      s.picker.accepted = [];
      s.picker.selected = [];
      break;
    case "end":
      pause();
      s.status = "completed";
      s.screen = "winner";
      break;
    default:
      throw Error("Unsupported action");
  }
  if (c.type === "sound-stop") s.cue = { kind: "stop", at: now };
  else if (c.type === "sound") {
    if (!["correct", "incorrect", "applause"].includes(String(c.value)))
      throw Error("Unknown sound");
    s.cue = { kind: String(c.value), at: now };
  } else if (
    [
      "correct",
      "reveal-tile",
      "lyrics-correct",
      "title-correct",
      "steal-success",
    ].includes(c.type)
  )
    s.cue = {
      kind: "correct",
      at: now,
      id: c.id,
      feedback: true,
      points: score?.delta,
    };
  else if (
    [
      "incorrect",
      "strike",
      "lyrics-incorrect",
      "title-incorrect",
      "steal-fail",
    ].includes(c.type)
  )
    s.cue = {
      kind: "incorrect",
      at: now,
      id: c.id,
      feedback: true,
      points: score?.delta,
    };
  else if (c.type === "end") s.cue = { kind: "victory", at: now, id: c.id };
  else if (c.type === "start")
    s.cue = { kind: "game-start", at: now, id: c.id };
  else if (
    c.type === "award-round" ||
    c.type === "next" ||
    c.type === "henyo-next-player"
  )
    s.cue = { kind: "round", at: now, id: c.id };
  s.log = [`${new Date(now).toISOString()} · ${c.type}`, ...s.log].slice(
    0,
    100,
  );
  return { state: s, score };
}
// This is an explicit allowlist. Never spread host state into a public payload.
export function publicState(
  s: SessionState,
  version: number,
  now = Date.now(),
) {
  const q = s.questions[s.index];
  const henyo =
    s.gameId === "pinoy-henyo" &&
    s.status === "playing" &&
    s.screen === "gameplay";
  const lyrics = lyricsGame(s);
  const show =
    s.revealed ||
    (!lyrics && s.revealedTitle) ||
    (henyo && (s.henyo?.wordVisible ?? true));
  const answer =
    s.revealedTitle && !s.revealed
      ? q?.answers.map((a) => a.text).join(" / ")
      : s.gameId === "guess-the-song" && s.config.mode === "artist"
        ? String(q?.metadata.artist ?? "Artist not configured")
        : s.gameId === "guess-the-song" && s.config.mode === "title-and-artist"
          ? `${q?.answers.map((a) => a.text).join(" / ")} — ${q?.metadata.artist ?? "Artist not configured"}`
          : q?.answers.map((a) => a.text).join(" / ");
  return {
    gameId: s.gameId,
    title: s.config.title,
    eventName: s.config.eventName,
    eventLogoId: s.config.eventLogoId ?? null,
    theme: s.config.theme,
    version,
    serverNow: now,
    status: s.status,
    screen: s.screen,
    index: s.index,
    total: s.questions.length,
    targets: s.targets,
    active: s.active,
    singer: s.picker.pool.find((p) => p.id === s.singer)?.name ?? "",
    henyo:
      s.gameId === "pinoy-henyo"
        ? {
            guesser:
              s.picker.pool.find((p) => p.id === s.henyo?.guesserId)?.name ??
              "",
            responder:
              s.picker.pool.find((p) => p.id === s.henyo?.responderId)?.name ??
              "",
            wordVisible: s.henyo?.wordVisible ?? true,
            response: s.henyo?.response ?? null,
          }
        : null,
    performance: lyrics
      ? {
          stage: s.performance?.stage ?? "listening",
          stopPosition: lyricsCutoff(s),
          before: q.metadata.lyricsBefore as string,
          missing: s.revealed ? q.answers[0]?.text : null,
          songTitle: s.revealedTitle ? (q.metadata.songTitle as string) : null,
          titleGuessing: s.config.mode === "lyrics-and-title",
        }
      : null,
    strikes: s.strikes,
    bank: s.bank,
    phase: s.phase,
    multiplier: s.config.multiplier,
    timer: s.timer,
    media: s.media,
    volume: s.config.volume,
    clipDuration: s.config.clipDuration,
    sound: s.config.sound,
    effectsVolume: s.config.effectsVolume ?? 0.8,
    correctSoundId: s.config.correctSoundId ?? null,
    incorrectSoundId: s.config.incorrectSoundId ?? null,
    feedbackOverlays: s.config.feedbackOverlays ?? true,
    feedbackDuration: s.config.feedbackDuration ?? 1.5,
    backgroundMusicId: s.config.backgroundMusicId ?? null,
    backgroundVolume: s.config.backgroundVolume ?? 0.15,
    cue: s.cue ?? null,
    warningSeconds: s.config.warningSeconds ?? 10,
    columns: s.config.columns,
    mode: s.config.mode,
    upcomingMedia:
      s.questions
        .find((q, i) => i > s.index && !s.outcomes[q.id])
        ?.media.filter((m) => m.role === "question")
        .map((m) => ({ id: m.id, mime: m.mime })) ?? [],
    reducedMotion: s.config.reducedMotion,
    showTeamMembers: s.config.showTeamMembers,
    question:
      q && !(s.gameId === "flip-card-challenge" && s.screen === "board")
        ? {
            text:
              publicPrompts[s.gameId] &&
              !(
                s.gameId === "guess-the-movie" &&
                ["text", "emoji"].includes(String(q.metadata.mode ?? "text"))
              )
                ? publicPrompts[s.gameId]!
                : q.text,
            category: [
              "name-the-tune",
              "guess-the-voice",
              "guess-the-song",
              "sing-it-guess-it",
            ].includes(s.gameId)
              ? ""
              : q.category,
            clue: s.clue ? q.clue : null,
            answer: show ? answer : null,
            artist: s.revealed || s.revealedArtist ? q.metadata.artist : null,
            soundtrack:
              s.revealed || s.revealedTitle ? q.metadata.soundtrackName : null,
            recordingType:
              s.gameId === "guess-the-voice" ? q.metadata.recordingType : null,
            instructions:
              s.gameId === "sing-it-guess-it"
                ? q.metadata.instructions ||
                  ((
                    {
                      sing: "Sing without saying the song title.",
                      hum: "Hum the melody. No lyrics or song title.",
                      instrumental:
                        "Sing along to the instrumental. Let your team name the song.",
                      "continue-singing":
                        "Listen, then continue singing when the music stops.",
                    } as Record<string, string>
                  )[s.config.mode] ??
                    "Sing or hum without saying the title.")
                : null,
            tiles:
              s.gameId === "family-feud"
                ? q.answers.map((a, i) => ({
                    rank: a.rank,
                    text: s.tiles.includes(i) ? a.text : null,
                    points: s.tiles.includes(i) ? a.points : null,
                  }))
                : [],
            media: q.media
              .filter(
                (m) => m.role === "question" || s.revealed || s.revealedImage,
              )
              .map((m) => ({
                id: m.id,
                role: m.role,
                mime: m.mime,
                start: m.start,
                end: m.end,
                volume: m.volume,
              })),
          }
        : null,
    cards:
      s.gameId === "flip-card-challenge"
        ? s.questions.map((q, i) => ({
            number: i + 1,
            category: q.category,
            difficulty: q.difficulty ?? "medium",
            points: q.points,
            state:
              s.outcomes[q.id] ??
              (i === s.index && s.screen === "gameplay"
                ? "selected"
                : "unopened"),
          }))
        : [],
    picker: s.screen === "picker" ? s.picker.selected : [],
    pickerRevealAt: s.picker.revealAt ?? 0,
  };
}
export function recover(s: SessionState, now = Date.now()): SessionState {
  const result = structuredClone(s);
  result.timer = { remaining: s.timer.remaining, deadline: null };
  result.media = { ...s.media, status: "paused", changedAt: now };
  if (s.status === "playing") result.status = "paused";
  return result;
}
export type PublicState = ReturnType<typeof publicState>;
export function automaticCommand(
  s: SessionState,
  now = Date.now(),
): "media-cutoff" | "timer-expired" | null {
  if (s.status !== "playing") return null;
  const cutoff = lyricsCutoff(s);
  if (
    cutoff != null &&
    (s.performance?.stage ?? "listening") === "listening" &&
    s.media.status === "playing" &&
    s.media.position + (now - s.media.changedAt) / 1000 >= cutoff
  )
    return "media-cutoff";
  return s.timer.deadline != null && s.timer.deadline <= now
    ? "timer-expired"
    : null;
}
