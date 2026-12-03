import { z } from "zod";
import {
  configSchema,
  type SnapshotQuestion,
  type GameConfig,
} from "../../index";
export const definition = {
  id: "flip-card-challenge",
  rules:
    "Choose an unused numbered card, answer verbally, then reveal and validate the answer.",
  configSchema: configSchema.extend({
    mode: z.enum(["numbered", "category", "difficulty", "random"]),
  }),
  score: (question: SnapshotQuestion, config: GameConfig) =>
    (config.useQuestionPoints ? question.points : config.points) *
    config.multiplier,
};
