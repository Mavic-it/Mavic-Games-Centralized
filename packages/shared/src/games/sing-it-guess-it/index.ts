import { z } from "zod";
import {
  configSchema,
  type SnapshotQuestion,
  type GameConfig,
} from "../../index";
export const definition = {
  id: "sing-it-guess-it",
  rules:
    "Listen to the song, then sing the missing lyrics when it stops. The host judges lyrics and optional title separately.",
  configSchema: configSchema.extend({
    mode: z.enum([
      "lyrics",
      "lyrics-and-title",
      "sing",
      "hum",
      "instrumental",
      "continue-singing",
    ]),
  }),
  score: (question: SnapshotQuestion, config: GameConfig) =>
    (config.useQuestionPoints ? question.points : config.points) *
    config.multiplier,
};
