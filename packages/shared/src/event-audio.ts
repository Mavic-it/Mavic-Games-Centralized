import { z } from "zod";

export const audioCategories = [
  "Background Music",
  "Opening Ceremony",
  "Host Entrance",
  "Dinner Music",
  "Intermission",
  "Game Background Music",
  "Intense Music",
  "Suspense Music",
  "Raffle Music",
  "Drumroll",
  "Countdown",
  "Correct Answer",
  "Wrong Answer",
  "Applause",
  "Cheering",
  "Victory Music",
  "Awarding",
  "Closing Ceremony",
  "Party Music",
  "Custom Sound Effects",
] as const;

export const playlistModes = {
  once: "Play once",
  track: "Repeat track",
  playlist: "Repeat playlist",
  shuffle: "Shuffle",
} as const;
export const levels = ["minor", "major", "grand"] as const;
export const effectIcons = [
  "check",
  "cross",
  "drum",
  "hand",
  "party",
  "timer",
  "alarm",
  "flame",
  "trophy",
  "star",
  "play",
  "stop",
  "music",
] as const;
export const defaultButtons = [
  {
    label: "Correct Answer",
    icon: "check",
    color: "#175935",
    builtin: "correct",
  },
  {
    label: "Wrong Answer",
    icon: "cross",
    color: "#85282f",
    builtin: "incorrect",
  },
  { label: "Drumroll", icon: "drum", color: "#804321", builtin: "drumroll" },
  { label: "Applause", icon: "hand", color: "#274694", builtin: "applause" },
  { label: "Countdown", icon: "timer", color: "#573181", builtin: "countdown" },
  { label: "Victory", icon: "trophy", color: "#81551b", builtin: "victory" },
  { label: "Suspense", icon: "flame", color: "#913b27", builtin: "suspense" },
  { label: "Cheering", icon: "party", color: "#176064", builtin: "cheering" },
  { label: "Time’s Up", icon: "alarm", color: "#414c60", builtin: "time-up" },
  {
    label: "Grand Prize",
    icon: "star",
    color: "#795618",
    builtin: "grand-prize",
  },
  {
    label: "Game Start",
    icon: "play",
    color: "#27585c",
    builtin: "game-start",
  },
  { label: "Game End", icon: "stop", color: "#583d69", builtin: "game-end" },
] as const;
export const gameSounds = {
  startSoundId: "Game start",
  correctSoundId: "Correct answer",
  incorrectSoundId: "Wrong answer",
  countdownSoundId: "Countdown",
  timeUpSoundId: "Time’s up",
  roundSoundId: "Round completion",
  winnerSoundId: "Winner celebration",
} as const;
export type GameSoundKey = keyof typeof gameSounds;
export const gameSoundKeys = Object.keys(gameSounds) as GameSoundKey[];
const optionalSound = z.string().min(1).max(100).nullable().default(null);
export const gameSoundFields = {
  startSoundId: optionalSound,
  correctSoundId: optionalSound,
  incorrectSoundId: optionalSound,
  countdownSoundId: optionalSound,
  timeUpSoundId: optionalSound,
  roundSoundId: optionalSound,
  winnerSoundId: optionalSound,
};
const volume = z.number().min(0).max(1);
const fade = z.number().min(0).max(30);
export const trackSchema = z
  .object({
    id: z.uuid().optional(),
    mediaId: z.string().min(1),
    volume: volume.default(1),
    start: z.number().nonnegative().default(0),
    end: z.number().positive().nullable().default(null),
    fadeIn: fade.nullable().default(null),
    fadeOut: fade.nullable().default(null),
    manualCue: z.boolean().default(false),
  })
  .refine((t) => t.end === null || t.end > t.start, "End must follow start.");
export const playlistSchema = z.object({
  name: z.string().trim().min(1).max(150),
  mode: z.enum(["once", "track", "playlist", "shuffle"]).default("once"),
  autoNext: z.boolean().default(true),
  tracks: z.array(trackSchema).max(500).default([]),
});
export const soundboardSchema = z
  .array(
    z.object({
      label: z.string().trim().min(1).max(60),
      color: z.string().regex(/^#[0-9a-f]{6}$/i),
      icon: z.enum(effectIcons),
      builtin: z
        .enum(defaultButtons.map((button) => button.builtin))
        .nullable()
        .default(null),
      mediaId: optionalSound,
      volume: volume.default(1),
      loop: z.boolean().default(false),
    }),
  )
  .max(40);
export const raffleSchema = z.object({
  tier: z.enum(levels),
  suspenseId: optionalSound,
  drumrollId: optionalSound,
  celebrationId: optionalSound,
  fade: fade.default(1),
});
export type AudioTrackDraft = z.infer<typeof trackSchema>;
export type PlaylistDraft = z.infer<typeof playlistSchema>;
export type SoundButtonDraft = z.infer<typeof soundboardSchema>[number];
export type RafflePreset = z.infer<typeof raffleSchema>;
export type AudioAsset = {
  id: string;
  name: string;
  category: string;
  description: string;
  duration: number | null;
  size: number;
  tags: string[];
  mime: string;
  checksum: string;
  archived: boolean;
};
export type Playlist = Omit<PlaylistDraft, "tracks"> & {
  id: string;
  eventId: string;
  tracks: (AudioTrackDraft & { id: string; media: AudioAsset })[];
};
export type SoundButton = SoundButtonDraft & { id: string };
export type AudioEvent = { id: string; name: string; date: string };
export const audioUrl = (id: string, checksum?: string) =>
  `/api/media/${encodeURIComponent(id)}/file${checksum ? `?v=${checksum}` : ""}`;
