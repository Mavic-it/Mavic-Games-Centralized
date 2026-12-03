import { describe, it, expect } from "vitest";
import {
  applyCommand,
  balancedTeams,
  initialState,
  publicState,
  recover,
  remaining,
} from "../packages/game-engine/src";
import {
  configSchema,
  gameIds,
  type Command,
  type GameId,
  type SessionState,
  type SnapshotQuestion,
} from "../packages/shared/src";
const q: SnapshotQuestion = {
  id: "q1",
  text: "Public prompt",
  clue: "A clue",
  category: "General",
  points: 10,
  timer: null,
  metadata: { artist: "SECRET ARTIST", filename: "SECRET.mp3" },
  answers: [
    {
      text: "SECRET ANSWER",
      rank: 1,
      points: 30,
      alternatives: ["SECRET ALT"],
    },
    { text: "SECOND SECRET", rank: 2, points: 20, alternatives: [] },
  ],
  media: [
    {
      id: "opaque-id",
      role: "question",
      mime: "audio/mpeg",
      start: 0,
      end: null,
      volume: 0.8,
    },
    {
      id: "private-reveal-id",
      role: "reveal",
      mime: "image/png",
      start: 0,
      end: null,
      volume: 1,
    },
  ],
};
const targets = [
  {
    id: "a",
    name: "Team A",
    color: "#ffffff",
    score: 0,
    members: [{ id: "p1", name: "Player 1" }],
  },
  {
    id: "b",
    name: "Team B",
    color: "#000000",
    score: 0,
    members: [{ id: "p2", name: "Player 2" }],
  },
];
const make = (gameId: GameId = "flip-card-challenge") =>
  initialState(
    gameId,
    configSchema.parse({ timer: 30 }),
    [structuredClone(q), { ...structuredClone(q), id: "q2" }],
    structuredClone(targets),
    [
      { id: "p1", name: "Player 1" },
      { id: "p2", name: "Player 2" },
    ],
  );
const cmd = (
  s: SessionState,
  type: Command["type"],
  value?: Command["value"],
  now = 1000,
) =>
  applyCommand(s, { id: crypto.randomUUID(), version: 0, type, value }, now)
    .state;
describe("projection privacy", () => {
  it("omits answers, alternatives, filenames, artist and reveal media", () => {
    const payload = JSON.stringify(publicState(make(), 0));
    for (const secret of [
      "SECRET ANSWER",
      "SECRET ALT",
      "SECRET ARTIST",
      "SECRET.mp3",
      "private-reveal-id",
      "SECOND SECRET",
    ])
      expect(payload).not.toContain(secret);
  });
  it("intentionally reveals only after a command", () => {
    const state = cmd(make(), "reveal");
    expect(publicState(state, 1).question?.answer).toContain("SECRET ANSWER");
  });
  it("keeps Henyo hidden on standby and shows during a turn", () => {
    const s = make("pinoy-henyo");
    expect(publicState(s, 0).question?.answer).toBeNull();
    expect(publicState(cmd(s, "start"), 1).question?.answer).toContain(
      "SECRET ANSWER",
    );
  });
  it("reveals one Feud tile without leaking other tiles", () => {
    const s = cmd(make("family-feud"), "reveal-tile", 0);
    expect(publicState(s, 1).question?.tiles[0].text).toBe("SECRET ANSWER");
    expect(JSON.stringify(publicState(s, 1))).not.toContain("SECOND SECRET");
  });
});
describe("timer", () => {
  it("uses server timestamps and pauses without drift", () => {
    let s = cmd(make(), "start");
    s = cmd(s, "timer-start", undefined, 1000);
    expect(remaining(s, 11000)).toBe(20000);
    s = cmd(s, "timer-pause", undefined, 11000);
    expect(remaining(s, 999999)).toBe(20000);
    s = cmd(s, "timer-adjust", 10);
    expect(s.timer.remaining).toBe(30000);
  });
  it("restores running games paused without silently expiring", () => {
    let s = cmd(make(), "start");
    s = cmd(s, "timer-start");
    const recovered = recover(s, 9999999);
    expect(recovered.status).toBe("paused");
    expect(recovered.timer.deadline).toBeNull();
    expect(recovered.timer.remaining).toBe(30000);
  });
});
describe("eligibility and teams", () => {
  it("excludes players and balances without duplicates", () => {
    const players = Array.from({ length: 21 }, (_, i) => ({ id: String(i) }));
    const teams = balancedTeams(players, 4, ["0"]);
    expect(teams.flat()).toHaveLength(20);
    expect(teams.flat().some((p) => p.id === "0")).toBe(false);
    expect(teams.map((t) => t.length)).toEqual([5, 5, 5, 5]);
    expect(new Set(teams.flat().map((p) => p.id)).size).toBe(20);
  });
  it("rejects duplicate assignments", () =>
    expect(() => balancedTeams([{ id: "1" }, { id: "1" }], 2)).toThrow());
  it("picker prevents accepted repeat winners", () => {
    let s = cmd(make(), "picker", 1);
    const id = s.picker.selected[0].id;
    s = cmd(s, "picker-accept");
    s = cmd(s, "picker", 1);
    expect(s.picker.selected[0].id).not.toBe(id);
  });
});
describe("Family Feud", () => {
  it("supports strikes, steal, survey points, one award and undo", () => {
    let s = make("family-feud");
    s = cmd(s, "start");
    s = cmd(s, "play");
    s = cmd(s, "reveal-tile", 0);
    expect(s.bank).toBe(30);
    expect(() => cmd(s, "reveal-tile", 0)).toThrow();
    for (let i = 0; i < 3; i++) s = cmd(s, "strike");
    expect(s.phase).toBe("steal");
    s = cmd(s, "steal");
    expect(s.active).toBe("b");
    s = cmd(s, "steal-success");
    s = cmd(s, "award-round");
    expect(s.targets[1].score).toBe(30);
    expect(() => cmd(s, "award-round")).toThrow();
    s = cmd(s, "undo");
    expect(s.targets[1].score).toBe(0);
    expect(s.roundAwarded).toBe(false);
  });
  it("reveal all does not award extra points", () => {
    const s = cmd(make("family-feud"), "reveal-all");
    expect(s.bank).toBe(0);
    expect(s.targets[0].score).toBe(0);
  });
});
describe.each(gameIds.filter((g) => g !== "family-feud"))(
  "%s gameplay",
  (gameId) => {
    it("validates verbal answers, scores once, reveals and completes", () => {
      let s = make(gameId);
      s = cmd(s, "start");
      if (gameId === "flip-card-challenge") s = cmd(s, "card", 0);
      s = cmd(s, "timer-start");
      s = cmd(s, "correct");
      expect(s.targets[0].score).toBe(10);
      expect(() => cmd(s, "correct")).toThrow();
      s = cmd(s, "next");
      s = cmd(s, "incorrect");
      s = cmd(s, "end");
      expect(s.status).toBe("completed");
      expect(s.outcomes.q1).toBe("correct");
      expect(s.outcomes.q2).toBe("incorrect");
    });
  },
);
describe("Flip cards", () => {
  it("rejects completed cards and supports undo and board reset", () => {
    let s = make();
    s = cmd(s, "card", 1);
    s = cmd(s, "correct");
    expect(() => cmd(s, "card", 1)).toThrow();
    s = cmd(s, "undo");
    expect(s.outcomes.q2).toBeUndefined();
    s = cmd(s, "reset-board");
    expect(s.screen).toBe("board");
  });
});

describe("configurable reveals and playback", () => {
  it("can reveal artist and image independently without leaking the title", () => {
    let s = make("guess-the-song");
    s = cmd(s, "reveal-artist");
    let publicView = publicState(s, 1);
    expect(publicView.question?.artist).toBe("SECRET ARTIST");
    expect(publicView.question?.answer).toBeNull();
    expect(publicView.question?.media.some((m) => m.role === "reveal")).toBe(
      false,
    );
    s = cmd(s, "reveal-image");
    publicView = publicState(s, 2);
    expect(publicView.question?.media.some((m) => m.role === "reveal")).toBe(
      true,
    );
    expect(publicView.question?.answer).toBeNull();
  });
  it("honors artist mode and supports an explicit title-only reveal", () => {
    const s = make("guess-the-song");
    s.config.mode = "artist";
    expect(publicState(cmd(s, "reveal"), 1).question?.answer).toBe(
      "SECRET ARTIST",
    );
    expect(publicState(cmd(s, "reveal-title"), 1).question?.answer).toContain(
      "SECRET ANSWER",
    );
  });
  it("validates live media segments and saves them in the session snapshot", () => {
    const s = cmd(make(), "media-options", {
      volume: 0.5,
      clipDuration: 12,
      start: 3,
      end: 15,
    });
    expect(s.config.volume).toBe(0.5);
    expect(s.questions[0].media[0].start).toBe(3);
    expect(() =>
      cmd(s, "media-options", {
        volume: 0.5,
        clipDuration: 12,
        start: 15,
        end: 3,
      }),
    ).toThrow();
  });
  it("uses game points when per-question points are disabled", () => {
    const s = make("guess-the-movie");
    s.config.useQuestionPoints = false;
    s.config.points = 25;
    expect(cmd(s, "correct").targets[0].score).toBe(25);
  });
});
describe.each(["manual", "pause", "reveal"] as const)(
  "timer expiration %s",
  (action) => {
    it("expires once and performs only the configured action", () => {
      let s = make("guess-the-movie");
      s.config.expirationAction = action;
      s = cmd(s, "start");
      s = cmd(s, "timer-start", undefined, 1000);
      expect(() => cmd(s, "timer-expired", undefined, 2000)).toThrow();
      s = cmd(s, "timer-expired", undefined, 31000);
      expect(s.timer).toEqual({ remaining: 0, deadline: null });
      expect(s.status).toBe(action === "pause" ? "paused" : "playing");
      expect(s.revealed).toBe(action === "reveal");
      expect(s.targets[0].score).toBe(0);
      expect(() => cmd(s, "timer-expired", undefined, 32000)).toThrow();
    });
  },
);
