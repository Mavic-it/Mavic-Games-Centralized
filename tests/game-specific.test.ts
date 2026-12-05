import { describe, expect, it } from "vitest";
import {
  configSchema,
  gameIds,
  type Command,
  type GameId,
  type SessionState,
  type SnapshotQuestion,
} from "../packages/shared/src";
import { questionSchemas } from "../packages/shared/src/game-resources";
import {
  soundSettings,
  soundSettingsSchema,
} from "../packages/shared/src/sound-settings";
import {
  applyCommand,
  automaticCommand,
  initialState,
  publicState,
} from "../packages/game-engine/src";

const answer = {
  text: "PRIVATE MISSING LYRICS",
  alternatives: ["PRIVATE ALTERNATIVE"],
  rank: 1,
  points: 10,
};
const resource = (gameId: GameId) => ({
  gameId,
  text: "Public question",
  categoryId: "category",
  answers:
    gameId === "family-feud"
      ? [answer, { ...answer, rank: 2, text: "Second survey answer" }]
      : [answer],
  metadata:
    gameId === "sing-it-guess-it"
      ? {
          songTitle: "PRIVATE SONG",
          lyricsBefore: "Visible lyrics",
          stopTime: 4,
          start: 1,
          continuationTime: 8,
          fullLyrics: "PRIVATE FULL LYRICS",
        }
      : {},
  media: [{ mediaId: "audio", role: "question" }],
});
const snapshot: SnapshotQuestion = {
  id: "q1",
  text: "Public question",
  clue: "",
  category: "General",
  points: 10,
  timer: null,
  metadata: resource("sing-it-guess-it").metadata,
  answers: [answer],
  media: [
    {
      id: "audio",
      role: "question",
      mime: "audio/mpeg",
      start: 1,
      end: null,
      volume: 0.8,
    },
  ],
};
const make = (id: GameId = "sing-it-guess-it", mode = "lyrics-and-title") =>
  initialState(
    id,
    configSchema.parse({ mode, timer: 5, lyricsPoints: 20, titlePoints: 5 }),
    [structuredClone(snapshot), { ...structuredClone(snapshot), id: "q2" }],
    [
      {
        id: "a",
        name: "A",
        color: "#ffffff",
        score: 0,
        members: [{ id: "p1", name: "One" }],
      },
      {
        id: "b",
        name: "B",
        color: "#000000",
        score: 0,
        members: [{ id: "p2", name: "Two" }],
      },
    ],
    [
      { id: "p1", name: "One" },
      { id: "p2", name: "Two" },
    ],
  );
const command = (
  s: SessionState,
  type: Command["type"],
  now = 1000,
  value?: Command["value"],
) => applyCommand(s, { id: crypto.randomUUID(), type, version: 0, value }, now);
function answering() {
  let s = command(make(), "start").state;
  s = command(s, "media-play").state;
  return command(s, "media-cutoff", 4000).state;
}

describe("game-specific resources", () => {
  for (const id of gameIds)
    it(`${id} validates its resource shape`, () =>
      expect(questionSchemas[id].safeParse(resource(id)).success).toBe(true));
  it("keeps Flip Card limited to a question and an answer", () =>
    expect(
      questionSchemas["flip-card-challenge"].safeParse({
        gameId: "flip-card-challenge",
        text: "Capital?",
        answers: [{ text: "Manila", rank: 1 }],
      }).success,
    ).toBe(true));
  it("requires survey answers, a Henyo category, audio and lyric timing", () => {
    expect(
      questionSchemas["family-feud"].safeParse({
        ...resource("family-feud"),
        answers: [answer],
      }).success,
    ).toBe(false);
    expect(
      questionSchemas["pinoy-henyo"].safeParse({
        ...resource("pinoy-henyo"),
        categoryId: null,
      }).success,
    ).toBe(false);
    expect(
      questionSchemas["guess-the-voice"].safeParse({
        ...resource("guess-the-voice"),
        media: [],
      }).success,
    ).toBe(false);
    expect(
      questionSchemas["sing-it-guess-it"].safeParse({
        ...resource("sing-it-guess-it"),
        metadata: {
          songTitle: "Title",
          lyricsBefore: "Lyrics",
          start: 4,
          stopTime: 3,
        },
      }).success,
    ).toBe(false);
  });
  it("validates separate sound volumes and reads old volume preferences", () => {
    expect(soundSettings({ volume: 0.3 }).mediaVolume).toBe(0.3);
    expect(soundSettings({}).feedbackDuration).toBe(1.5);
    expect(soundSettingsSchema.safeParse({ effectsVolume: 2 }).success).toBe(
      false,
    );
  });
});
describe("lyrics completion", () => {
  it("starts an overridden answer timer only after the song and never reveals on expiry", () => {
    let s = make();
    s.config.timer = 0;
    s.config.expirationAction = "reveal";
    s.questions[0].metadata.answerTimeLimit = 2;
    s = command(s, "start").state;
    expect(() => command(s, "timer-start")).toThrow();
    s = command(s, "media-play").state;
    s = command(s, "media-cutoff", 4000).state;
    expect(s.timer.deadline).toBe(6000);
    s = command(s, "timer-expired", 6000).state;
    expect(publicState(s, 1).performance?.missing).toBeNull();
    s = command(s, "timer-reset").state;
    expect(s.timer.remaining).toBe(2000);
  });
  it("cuts audio at the configured position, then starts the answer timer once", () => {
    let s = command(make(), "start").state;
    s = command(s, "media-play").state;
    expect(automaticCommand(s, 3999)).toBeNull();
    expect(automaticCommand(s, 4000)).toBe("media-cutoff");
    s = command(s, "media-cutoff", 4000).state;
    expect(s.media).toMatchObject({ status: "paused", position: 3 });
    expect(s.timer).toEqual({ remaining: 5000, deadline: 9000 });
    expect(() => command(s, "media-cutoff", 4100)).toThrow();
  });
  it("keeps lyrics, title, alternatives and full lyrics private until separate reveals", () => {
    let s = answering();
    for (const secret of [
      answer.text,
      answer.alternatives[0],
      "PRIVATE SONG",
      "PRIVATE FULL LYRICS",
    ])
      expect(JSON.stringify(publicState(s, 1))).not.toContain(secret);
    s = command(s, "reveal-title").state;
    expect(publicState(s, 2).performance?.songTitle).toBe("PRIVATE SONG");
    expect(publicState(s, 2).performance?.missing).toBeNull();
    s = command(s, "reveal-lyrics").state;
    expect(publicState(s, 3).performance?.missing).toBe(answer.text);
    expect(JSON.stringify(publicState(s, 3))).not.toContain(
      "PRIVATE FULL LYRICS",
    );
  });
  it("scores lyrics and title independently without duplicate awards or automatic reveal", () => {
    let s = answering();
    const result = command(s, "lyrics-correct");
    s = result.state;
    expect(result.score?.delta).toBe(20);
    expect(s.cue).toMatchObject({
      kind: "correct",
      feedback: true,
      points: 20,
    });
    expect(s.cue?.id).toBeTruthy();
    expect(() => command(s, "lyrics-correct")).toThrow();
    expect(() => command(s, "active", 1000, "b")).toThrow();
    expect(publicState(s, 1).performance?.missing).toBeNull();
    s = command(s, "title-correct").state;
    expect(s.targets[0].score).toBe(25);
    expect(() => command(s, "title-correct")).toThrow();
    s = command(s, "undo").state;
    expect(s.targets[0].score).toBe(20);
  });
  it("incorrect answers keep lyrics and titles hidden and title-only controls are guarded", () => {
    let s = answering();
    s.config.mode = "lyrics";
    s = command(s, "lyrics-incorrect").state;
    expect(s.targets[0].score).toBe(0);
    expect(publicState(s, 1).performance?.missing).toBeNull();
    expect(publicState(s, 1).performance?.songTitle).toBeNull();
    expect(() => command(s, "title-correct")).toThrow();
  });
  it("supports continuation, pause/recovery and replay without resetting judgments", () => {
    let s = answering();
    s = command(s, "lyrics-correct").state;
    s = command(s, "song-continue").state;
    expect(s.media.position).toBe(7);
    expect(s.performance?.stage).toBe("continuation");
    s = command(s, "media-replay").state;
    expect(s.performance?.lyricsOutcome).toBe("correct");
    expect(s.media.position).toBe(0);
    s = command(s, "pause", 2000).state;
    expect(automaticCommand(s, 100000)).toBeNull();
  });
});
describe("other game mechanics and feedback", () => {
  it("applies survey multipliers and a disabled steal rule", () => {
    let s = make("family-feud", "standard");
    s.questions[0].metadata.roundMultiplier = 3;
    s.config.allowSteal = false;
    s = command(s, "start").state;
    s = command(s, "reveal-tile", 1000, 0).state;
    expect(s.bank).toBe(30);
    for (let i = 0; i < 3; i++) s = command(s, "incorrect").state;
    expect(s.phase).toBe("award");
    expect(() => command(s, "steal")).toThrow();
    expect(() => command(s, "incorrect")).toThrow();
  });
  it("assigns Henyo roles and hides words after a prior reveal", () => {
    let s = command(make("pinoy-henyo", "pairs"), "start").state;
    s = command(s, "henyo-roles", 1000, ["p2", "p1"]).state;
    expect(s.active).toBe("b");
    s = command(s, "reveal").state;
    s = command(s, "henyo-word", 1000, false).state;
    expect(publicState(s, 1).question?.answer).toBeNull();
    expect(() => command(s, "henyo-roles", 1000, ["p1", "outside"])).toThrow();
    s = command(s, "henyo-response", 1000, "Oo").state;
    expect(publicState(s, 2).henyo?.response).toBe("Oo");
  });
  it("does not reveal an incorrect movie or voice answer", () => {
    for (const id of ["guess-the-movie", "guess-the-voice"] as const) {
      const s = command(command(make(id), "start").state, "incorrect").state;
      expect(publicState(s, 1).question?.answer).toBeNull();
      expect(s.cue).toMatchObject({ kind: "incorrect", feedback: true });
    }
  });
});
