import { z } from "zod";
import {
  configSchema,
  type SnapshotQuestion,
  type GameConfig,
} from "../../index";
export const definition = {
  id: "guess-the-movie",
  rules:
    "Identify a film from text, emoji, an image, dialogue or a locally uploaded clip.",
  configSchema: configSchema.extend({
    mode: z.enum(["text", "emoji", "image", "video", "audio"]),
  }),
  score: (question: SnapshotQuestion, config: GameConfig) =>
    (config.useQuestionPoints ? question.points : config.points) *
    config.multiplier,
};
