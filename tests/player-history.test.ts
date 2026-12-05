import { expect, it } from "vitest";
import { playerHistory } from "../packages/shared/src/player-history";
const record = (status = "completed", excluded = false, purpose = "game") => ({
  sessionId: crypto.randomUUID(),
  teamId: "team",
  excluded,
  session: {
    purpose,
    status,
    game: { id: "family-feud", title: "Family Feud" },
    createdAt: "2026-12-01T00:00:00Z",
    event: { name: "Party" },
    state: {
      targets: [
        {
          id: "team",
          name: "Purple",
          score: 30,
          members: [
            { id: "p1", name: "One" },
            { id: "p2", name: "Two" },
          ],
        },
        { id: "other", name: "Green", score: 10, members: [] },
      ],
      questions: [{ text: "PRIVATE QUESTION" }],
    },
  },
});
it("shows snapshotted team scores and meaningful wins without exposing private state", () => {
  const data = playerHistory([record()], "p1");
  expect(data.items[0]).toMatchObject({
    teamName: "Purple",
    score: 30,
    winner: true,
    eventName: "Party",
  });
  expect(data.summary).toEqual({
    sessions: 1,
    completed: 1,
    wins: 1,
    excluded: 0,
  });
  expect(JSON.stringify(data)).not.toContain("PRIVATE QUESTION");
});
it("does not count excluded, unfinished or picker sessions as completed wins", () => {
  const data = playerHistory(
    [
      record("completed", true),
      record("paused"),
      record("ready", false, "picker"),
    ],
    "p1",
  );
  expect(data.items).toHaveLength(2);
  expect(data.items[0]).toMatchObject({ score: null, winner: false });
  expect(data.summary).toEqual({
    sessions: 2,
    completed: 0,
    wins: 0,
    excluded: 1,
  });
});
