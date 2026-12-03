import { z } from "zod";
import {
  configSchema,
  type SnapshotQuestion,
  type GameConfig,
} from "../../index";
export const definition = {
  id: "name-the-tune",
  rules:
    "Identify the movie, television show or commercial from locally uploaded theme music.",
  configSchema: configSchema.extend({ mode: z.enum(["soundtrack"]) }),
  score: (question: SnapshotQuestion, config: GameConfig) =>
    (config.useQuestionPoints ? question.points : config.points) *
    config.multiplier,
};
