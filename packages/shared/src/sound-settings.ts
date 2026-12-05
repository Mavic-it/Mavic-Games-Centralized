import { z } from "zod";
import { gameSoundFields } from "./event-audio";
const shortcut = z.string().regex(/^(|Space|Escape|Enter|[a-z0-9])$/i);
export const soundSettingsSchema = z.object({
  soundEffects: z.boolean().default(true),
  effectsVolume: z.number().min(0).max(1).default(0.8),
  mediaVolume: z.number().min(0).max(1).default(0.7),
  ...gameSoundFields,
  musicVolume: z.number().min(0).max(1).default(0.7),
  masterVolume: z.number().min(0).max(1).default(1),
  fadeDuration: z.number().min(0).max(30).default(1),
  effectDuck: z.number().min(0).max(1).default(0.4),
  questionDuck: z.enum(["off", "reduce", "pause"]).default("pause"),
  questionDuckLevel: z.number().min(0).max(1).default(0.2),
  audioPlayShortcut: shortcut.default(""),
  audioNextShortcut: shortcut.default(""),
  audioStopShortcut: shortcut.default(""),
  audioUploadMb: z.number().int().min(1).max(2047).nullable().default(null),
  feedbackOverlays: z.boolean().default(true),
  feedbackDuration: z.number().min(0.5).max(5).default(1.5),
});
export type SoundSettings = z.infer<typeof soundSettingsSchema>;
export function soundSettings(value: unknown): SoundSettings {
  const v = (value ?? {}) as Record<string, unknown>;
  return soundSettingsSchema.parse({
    ...v,
    mediaVolume: v.mediaVolume ?? v.volume ?? 0.7,
  });
}
