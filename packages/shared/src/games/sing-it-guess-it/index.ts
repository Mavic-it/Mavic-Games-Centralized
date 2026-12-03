import { z } from "zod";
import {
  configSchema,
  type SnapshotQuestion,
  type GameConfig,
} from "../../index";
export const definition = {
  id: "sing-it-guess-it",
  rules:
    "The host privately supplies the song to the singer. The guessing team answers verbally.",
  configSchema: configSchema.extend({
    mode: z.enum(["sing", "hum", "instrumental", "continue-singing"]),
  }),
  score: (question: SnapshotQuestion, config: GameConfig) =>
    (config.useQuestionPoints ? question.points : config.points) *
    config.multiplier,
};
