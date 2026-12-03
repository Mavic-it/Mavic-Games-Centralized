import { z } from "zod";
import {
  configSchema,
  type SnapshotQuestion,
  type GameConfig,
} from "../../index";
export const definition = {
  id: "pinoy-henyo",
  rules:
    "Guessing player faces away. Teammates answer oo, hindi or pwede. The host validates each word.",
  configSchema: configSchema.extend({ mode: z.enum(["pairs", "teams"]) }),
  score: (question: SnapshotQuestion, config: GameConfig) =>
    (config.useQuestionPoints ? question.points : config.points) *
    config.multiplier,
};
