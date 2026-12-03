import { z } from "zod";
import {
  configSchema,
  type SnapshotQuestion,
  type GameConfig,
} from "../../index";
export const definition = {
  id: "family-feud",
  rules:
    "Reveal ranked survey answers, track strikes, allow a steal and award the round bank once.",
  configSchema: configSchema.extend({ mode: z.enum(["standard"]) }),
  score: (question: SnapshotQuestion, config: GameConfig) =>
    question.answers.reduce((sum, a) => sum + a.points, 0) * config.multiplier,
};
