import { z } from "zod";
import {
  configSchema,
  type SnapshotQuestion,
  type GameConfig,
} from "../../index";
export const definition = {
  id: "guess-the-song",
  rules:
    "Identify a song title, artist or both. The host manually accepts alternate answers.",
  configSchema: configSchema.extend({
    mode: z.enum([
      "title",
      "artist",
      "title-and-artist",
      "introduction",
      "instrumental",
    ]),
  }),
  score: (question: SnapshotQuestion, config: GameConfig) =>
    (config.useQuestionPoints ? question.points : config.points) *
    config.multiplier,
};
