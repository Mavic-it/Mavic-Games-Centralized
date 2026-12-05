import { z } from "zod";
import { gameSoundFields } from "./event-audio";
export const gameIds = [
  "family-feud",
  "pinoy-henyo",
  "name-the-tune",
  "guess-the-voice",
  "guess-the-song",
  "sing-it-guess-it",
  "guess-the-movie",
  "flip-card-challenge",
] as const;
export type GameId = (typeof gameIds)[number];
export const configSchema = z.object({
  title: z.string().max(150).optional(),
  timer: z.number().int().min(0).max(7200).default(30),
  rounds: z.number().int().min(1).max(100).default(10),
  points: z.number().int().min(0).max(10000).default(10),
  penalty: z.number().int().min(0).max(10000).default(0),
  multiplier: z.number().int().min(1).max(10).default(1),
  maxStrikes: z.number().int().min(1).max(10).default(3),
  randomize: z.boolean().default(false),
  mode: z.string().max(80).default("standard"),
  volume: z.number().min(0).max(1).default(0.8),
  clipDuration: z.number().min(1).max(600).default(15),
  columns: z.number().int().min(2).max(5).default(4),
  theme: z.enum(["classic", "christmas"]).default("classic"),
  sound: z.boolean().default(true),
  reducedMotion: z.boolean().default(false),
  showTeamMembers: z.boolean().default(false),
  warningSeconds: z.number().int().min(0).max(120).default(10),
  useQuestionPoints: z.boolean().default(true),
  eventPoints: z.number().int().min(0).max(10000).default(10),
  backgroundMusicId: z.string().nullable().default(null),
  backgroundVolume: z.number().min(0).max(1).default(0.15),
  eventName: z.string().max(150).optional(),
  eventLogoId: z.string().nullable().default(null),
  expirationAction: z.enum(["manual", "pause", "reveal"]).default("manual"),
  preventRepeat: z.boolean().default(true),
  effectsVolume: z.number().min(0).max(1).default(0.8),
  ...gameSoundFields,
  feedbackOverlays: z.boolean().default(true),
  feedbackDuration: z.number().min(0.5).max(5).default(1.5),
  lyricsPoints: z.number().int().min(0).max(10000).default(10),
  titlePoints: z.number().int().min(0).max(10000).default(5),
  allowSteal: z.boolean().default(true),
  roundMultipliers: z
    .array(z.number().int().min(1).max(10))
    .max(100)
    .default([]),
  henyoShowWord: z.boolean().default(true),
});
export type GameConfig = z.infer<typeof configSchema>;
export const registry: Record<
  GameId,
  {
    id: GameId;
    title: string;
    short: string;
    description: string;
    category: string;
    icon: string;
    color: string;
    timer: number;
    rounds: number;
    media: boolean;
    modes: string[];
  }
> = Object.fromEntries(
  [
    [
      "family-feud",
      "Family Feud",
      "Survey says…",
      "Two teams. One board. Find the most popular answers.",
      "Game show",
      "list",
      "#edb552",
      30,
      5,
      false,
      ["standard"],
    ],
    [
      "pinoy-henyo",
      "Pinoy Henyo",
      "Think fast, guess right",
      "The classic word guessing game. Oo, hindi, pwede!",
      "Word game",
      "brain",
      "#49c8aa",
      120,
      5,
      false,
      ["pairs", "teams"],
    ],
    [
      "name-the-tune",
      "Name the Tune",
      "A soundtrack to remember",
      "Recognize iconic movie, TV and commercial themes.",
      "Music",
      "headphones",
      "#6b9cfb",
      20,
      10,
      true,
      ["soundtrack"],
    ],
    [
      "guess-the-voice",
      "Guess the Voice",
      "Who’s behind the mic?",
      "Unmask the celebrity, personality or character.",
      "Audio",
      "mic",
      "#b28af6",
      20,
      10,
      true,
      ["original", "impersonation"],
    ],
    [
      "guess-the-song",
      "Guess the Song Title",
      "Know it in a few notes?",
      "From OPM favorites to anthems everyone knows.",
      "Music",
      "music",
      "#f582b0",
      15,
      10,
      true,
      ["title", "artist", "title-and-artist", "introduction", "instrumental"],
    ],
    [
      "sing-it-guess-it",
      "Sing It & Guess the Title",
      "Your team takes the stage",
      "Continue the missing lyrics when the music stops.",
      "Performance",
      "radio",
      "#f6a674",
      60,
      10,
      false,
      ["lyrics", "lyrics-and-title"],
    ],
    [
      "guess-the-movie",
      "Guess the Movie",
      "Lights, camera, guess",
      "Identify films from clips, images, dialogue and clues.",
      "Cinema",
      "film",
      "#e1c566",
      30,
      10,
      false,
      ["text", "emoji", "image", "video", "audio"],
    ],
    [
      "flip-card-challenge",
      "Flip Card Challenge",
      "Pick a card. Make your move.",
      "A mystery board of trivia, riddles and surprises.",
      "Trivia",
      "layers",
      "#8c9aff",
      30,
      12,
      false,
      ["numbered", "category", "difficulty", "random"],
    ],
  ].map(
    ([
      id,
      title,
      short,
      description,
      category,
      icon,
      color,
      timer,
      rounds,
      media,
      modes,
    ]) => [
      id,
      {
        id,
        title,
        short,
        description,
        category,
        icon,
        color,
        timer,
        rounds,
        media,
        modes,
      },
    ],
  ),
) as typeof registry;
export const playerSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  displayName: z.string().trim().min(1).max(150),
  departmentId: z.string().nullable().optional(),
  branchId: z.string().nullable().optional(),
  notes: z.string().max(2000).default(""),
  pictureId: z.string().nullable().optional(),
  archived: z.boolean().default(false),
});
export const questionSchema = z.object({
  gameId: z.enum(gameIds),
  text: z.string().trim().min(1).max(2000),
  categoryId: z.string().nullable().optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  clue: z.string().max(1000).default(""),
  explanation: z.string().max(2000).default(""),
  points: z.number().int().min(0).max(10000).default(10),
  timer: z.number().int().min(0).max(7200).nullable().optional(),
  metadata: z
    .object({
      artist: z.string().max(200).optional(),
      album: z.string().max(200).optional(),
      year: z.number().int().min(1800).max(2200).optional(),
      soundtrackName: z.string().max(200).optional(),
      instructions: z.string().max(1000).optional(),
      recordingType: z.enum(["original", "impersonation"]).optional(),
      mode: z.string().max(80).optional(),
      start: z.number().min(0).max(86400).optional(),
      end: z.number().min(0).max(86400).optional(),
      songTitle: z.string().trim().max(1000).optional(),
      lyricsBefore: z.string().trim().max(5000).optional(),
      fullLyrics: z.string().max(20000).optional(),
      stopTime: z.number().min(0).max(86400).optional(),
      continuationTime: z.number().min(0).max(86400).optional(),
      answerTimeLimit: z.number().int().min(0).max(7200).optional(),
      sourceType: z.enum(["movie", "tv", "commercial", "other"]).optional(),
      roundMultiplier: z.number().int().min(1).max(10).optional(),
    })
    .catchall(z.unknown())
    .refine((v) => v.end === undefined || v.end > (v.start ?? 0), {
      message: "Clip end must be after start",
    })
    .default({}),
  archived: z.boolean().default(false),
  answers: z
    .array(
      z.object({
        text: z.string().min(1).max(1000),
        alternatives: z.array(z.string().max(200)).default([]),
        rank: z.number().int().min(1),
        points: z.number().int().min(0).max(10000).default(10),
      }),
    )
    .min(1)
    .max(12),
  media: z
    .array(
      z.object({
        mediaId: z.string(),
        role: z.enum(["question", "reveal"]).default("question"),
      }),
    )
    .default([]),
});
export const mediaOptionsSchema = z
  .object({
    volume: z.number().min(0).max(1),
    clipDuration: z.number().min(1).max(600),
    start: z.number().min(0).max(86400),
    end: z.number().min(0).max(86400).nullable(),
  })
  .refine((v) => v.end === null || v.end > v.start, {
    message: "End timestamp must be after start",
  });
export const commandSchema = z.object({
  id: z.uuid(),
  version: z.number().int().min(0),
  type: z.enum([
    "start",
    "pause",
    "resume",
    "standby",
    "scoreboard",
    "gameplay",
    "next",
    "previous",
    "reveal",
    "reveal-title",
    "reveal-artist",
    "reveal-image",
    "reveal-tile",
    "reveal-all",
    "correct",
    "incorrect",
    "skip",
    "strike",
    "remove-strike",
    "active",
    "steal",
    "steal-success",
    "steal-fail",
    "award-round",
    "play",
    "pass",
    "timer-start",
    "timer-pause",
    "timer-reset",
    "timer-adjust",
    "timer-expired",
    "media-play",
    "media-pause",
    "media-stop",
    "media-options",
    "sound",
    "sound-stop",
    "mute",
    "clue",
    "score",
    "multiplier",
    "undo",
    "end",
    "restart",
    "card",
    "board",
    "reset-board",
    "singer",
    "singer-random",
    "picker",
    "picker-team",
    "picker-accept",
    "picker-reset",
    "media-replay",
    "media-cutoff",
    "song-continue",
    "lyrics-correct",
    "lyrics-incorrect",
    "title-correct",
    "title-incorrect",
    "reveal-lyrics",
    "henyo-roles",
    "henyo-word",
    "henyo-response",
    "henyo-next-player",
  ]),
  value: z
    .union([
      z.string(),
      z.number(),
      z.boolean(),
      z.array(z.string()),
      mediaOptionsSchema,
    ])
    .optional(),
});
export type Command = z.infer<typeof commandSchema>;
export interface SnapshotQuestion {
  id: string;
  text: string;
  clue: string;
  category: string;
  difficulty?: string;
  points: number;
  timer: number | null;
  metadata: Record<string, any>;
  answers: {
    text: string;
    rank: number;
    points: number;
    alternatives: string[];
  }[];
  media: {
    id: string;
    role: string;
    mime: string;
    start: number;
    end: number | null;
    volume: number;
  }[];
}
export interface Target {
  id: string;
  name: string;
  color: string;
  members: { id: string; name: string }[];
  score: number;
}
export interface SessionState {
  gameId: GameId;
  config: GameConfig;
  questions: SnapshotQuestion[];
  targets: Target[];
  index: number;
  active: string;
  status: "ready" | "playing" | "paused" | "completed";
  screen: string;
  revealed: boolean;
  revealedTitle?: boolean;
  revealedArtist?: boolean;
  revealedImage?: boolean;
  tiles: number[];
  strikes: number;
  bank: number;
  roundAwarded: boolean;
  phase: string;
  outcomes: Record<string, string>;
  timer: { remaining: number; deadline: number | null };
  media: {
    status: string;
    position: number;
    changedAt: number;
    muted: boolean;
  };
  clue: boolean;
  singer: string;
  cue?: {
    kind: string;
    at: number;
    id?: string;
    feedback?: boolean;
    points?: number;
  };
  performance?: {
    stage: "listening" | "answering" | "continuation";
    lyricsOutcome?: string;
    titleOutcome?: string;
    targetId?: string;
  };
  henyo?: {
    guesserId: string;
    responderId: string;
    wordVisible: boolean;
    response?: string;
  };
  picker: {
    revealAt?: number;
    pool: { id: string; name: string }[];
    selected: { id: string; name: string }[];
    accepted: string[];
  };
  log: string[];
  undo: Omit<SessionState, "undo">[];
}
