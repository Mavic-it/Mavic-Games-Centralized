import { z } from "zod";
import {
  configSchema,
  type SnapshotQuestion,
  type GameConfig,
} from "../../index";
export const definition = {
  id: "guess-the-voice",
  rules:
    "Identify the person or character from an original or clearly labeled impersonation recording.",
  configSchema: configSchema.extend({
    mode: z.enum(["original", "impersonation"]),
  }),
  score: (question: SnapshotQuestion, config: GameConfig) =>
    (config.useQuestionPoints ? question.points : config.points) *
    config.multiplier,
};
