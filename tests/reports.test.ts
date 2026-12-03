import { it, expect } from "vitest";
import { leaderboard } from "../packages/shared/src/reports";
import { initialState } from "../packages/game-engine/src";
import { configSchema } from "../packages/shared/src";
it("compares unlike games using snapshotted event points and stable team membership", () => {
  const target = {
    id: "random-team-id-1",
    name: "Team A",
    color: "#ffffff",
    members: [
      { id: "p1", name: "Player 1" },
      { id: "p2", name: "Player 2" },
    ],
    score: 300,
  };
  const a = initialState(
    "family-feud",
    configSchema.parse({ eventPoints: 15 }),
    [],
    [target],
  );
  const b = initialState(
    "guess-the-song",
    configSchema.parse({ eventPoints: 20 }),
    [],
    [
      {
        ...target,
        id: "different-random-id",
        members: [...target.members].reverse(),
        score: 10,
      },
    ],
  );
  const result = leaderboard([
    { eventId: "e", state: a },
    { eventId: "e", state: b },
  ]);
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({
    score: 310,
    eventPoints: 35,
    games: 2,
    wins: 2,
  });
});
