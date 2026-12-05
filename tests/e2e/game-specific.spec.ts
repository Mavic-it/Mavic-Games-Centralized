import { expect, test, type APIRequestContext } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import ffmpeg from "ffmpeg-static";
import { gameIds } from "../../packages/shared/src";

function wave(seconds = 3, frequency = 440) {
  const rate = 22050,
    count = Math.round(seconds * rate),
    data = Buffer.alloc(44 + count * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(data.length - 8, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++)
    data.writeInt16LE(
      Math.round(Math.sin((2 * Math.PI * frequency * i) / rate) * 5000),
      44 + i * 2,
    );
  return data;
}
async function upload(
  request: APIRequestContext,
  name: string,
  frequency = 440,
) {
  const response = await request.post("/api/media", {
    multipart: {
      files: { name, mimeType: "audio/wav", buffer: wave(3, frequency) },
      category: "sound-effects",
    },
  });
  expect(response.ok(), await response.text()).toBe(true);
  return (await response.json())[0];
}
async function resource(
  request: APIRequestContext,
  gameId: string,
  mediaId?: string,
  text = "E2E configured question",
) {
  const response = await request.post("/api/questions", {
    data: {
      gameId,
      text,
      answers: [{ text: "E2E PRIVATE CONTINUATION", rank: 1, points: 10 }],
      metadata:
        gameId === "sing-it-guess-it"
          ? {
              songTitle: "E2E PRIVATE TITLE",
              lyricsBefore: "A visible opening line",
              stopTime: 1.2,
              start: 0.2,
              continuationTime: 2,
              fullLyrics: "E2E PRIVATE FULL LYRICS",
            }
          : {},
      media: mediaId ? [{ mediaId, role: "question" }] : [],
    },
  });
  expect(response.ok(), await response.text()).toBe(true);
  return response.json();
}
async function session(
  request: APIRequestContext,
  gameId: string,
  questionIds: string[],
  config = {},
) {
  const players = (await (await request.get("/api/players?limit=3")).json())
    .items;
  const response = await request.post("/api/sessions", {
    data: {
      gameId,
      playerIds: players.map((p: any) => p.id),
      questionIds,
      config: {
        mode: gameId === "sing-it-guess-it" ? "lyrics-and-title" : "numbered",
        rounds: questionIds.length,
        timer: 5,
        ...config,
      },
    },
  });
  expect(response.ok(), await response.text()).toBe(true);
  return response.json();
}
async function command(
  request: APIRequestContext,
  id: string,
  type: string,
  value?: unknown,
) {
  const current = await (await request.get(`/api/sessions/${id}`)).json();
  const payload = {
    id: crypto.randomUUID(),
    version: current.version,
    type,
    value,
  };
  const response = await request.post(`/api/sessions/${id}/commands`, {
    data: payload,
  });
  expect(response.ok(), await response.text()).toBe(true);
  return { result: await response.json(), payload };
}
function generatedClue(video: boolean): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      ffmpeg!,
      [
        "-nostdin",
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=c=purple:s=160x90:d=2",
        ...(video
          ? [
              "-an",
              "-c:v",
              "libx264",
              "-pix_fmt",
              "yuv420p",
              "-movflags",
              "frag_keyframe+empty_moov",
              "-f",
              "mp4",
            ]
          : ["-frames:v", "1", "-c:v", "png", "-f", "image2pipe"]),
        "pipe:1",
      ],
      { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] },
    );
    const chunks: Buffer[] = [];
    let error = "";
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.stderr.on("data", (chunk) => {
      error += String(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? resolve(Buffer.concat(chunks)) : reject(Error(error)),
    );
  });
}

test("movie image and video clues play locally with relevant controls", async ({
  page,
  context,
  request,
}) => {
  await context.route("**/*", (route) =>
    ["localhost", "127.0.0.1"].includes(new URL(route.request().url()).hostname)
      ? route.continue()
      : route.abort(),
  );
  for (const video of [false, true]) {
    const mode = video ? "video" : "image";
    const uploaded = await request.post("/api/media", {
      multipart: {
        files: {
          name: `E2E original clue.${video ? "mp4" : "png"}`,
          mimeType: video ? "video/mp4" : "image/png",
          buffer: await generatedClue(video),
        },
        category: "movie-clips",
      },
    });
    expect(uploaded.ok(), await uploaded.text()).toBe(true);
    const [asset] = await uploaded.json();
    const questionResponse = await request.post("/api/questions", {
      data: {
        gameId: "guess-the-movie",
        text: "Name this movie",
        metadata: { mode },
        answers: [{ text: "E2E PRIVATE MOVIE", rank: 1 }],
        media: [{ mediaId: asset.id, role: "question" }],
      },
    });
    expect(questionResponse.ok(), await questionResponse.text()).toBe(true);
    const q = await questionResponse.json();
    if (!video)
      expect(
        (
          await request.post("/api/questions", {
            data: {
              gameId: "guess-the-voice",
              text: "Voice",
              answers: [{ text: "Person", rank: 1 }],
              media: [{ mediaId: asset.id, role: "question" }],
            },
          })
        ).status(),
      ).toBe(400);
    const game = await session(request, "guess-the-movie", [q.id], { mode });
    await page.goto(`/play/${game.id}`);
    const display = await context.newPage();
    await display.goto(`/display/${game.id}`);
    await page.getByRole("button", { name: "Start game", exact: true }).click();
    if (video) {
      await expect(display.locator("video.projection-video")).toBeVisible();
      await expect(display.locator("video.projection-video")).toHaveJSProperty(
        "muted",
        true,
      );
      await page
        .getByRole("button", { name: "Play", exact: true })
        .last()
        .click();
      await expect
        .poll(() =>
          display
            .locator("video.projection-video")
            .evaluate((el: HTMLVideoElement) => el.currentTime),
        )
        .toBeGreaterThan(0);
    } else {
      await expect(
        display.locator("img.projection-question-image"),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Play", exact: true }),
      ).toHaveCount(0);
    }
    expect(
      JSON.stringify(
        await (await request.get(`/api/display/${game.id}`)).json(),
      ),
    ).not.toContain("E2E PRIVATE MOVIE");
    await command(request, game.id, "end");
    await display.close();
  }
});

test("all eight resource forms expose their own fields and preserve a contextual game", async ({
  page,
}) => {
  await page.goto("/resources?game=guess-the-voice");
  await page
    .getByRole("button", { name: "Create question", exact: true })
    .click();
  const editor = page.getByRole("dialog", {
    name: "Create question",
    exact: true,
  });
  await expect(editor.getByLabel("Game type", { exact: true })).toHaveValue(
    "guess-the-voice",
  );
  const required = {
    "family-feud": [
      "Survey question",
      "Answer 1",
      "Points 1",
      "Answer 2",
      "Points 2",
    ],
    "pinoy-henyo": ["Secret word", "Category"],
    "name-the-tune": ["Soundtrack audio", "Source title"],
    "guess-the-voice": ["Voice recording", "Personality name"],
    "guess-the-song": ["Song audio", "Song title"],
    "sing-it-guess-it": [
      "Song audio",
      "Song title",
      "Lyrics before the missing section",
      "Missing lyrics",
      "Audio stop timestamp",
    ],
    "guess-the-movie": ["Clue type", "Text clue", "Movie title"],
    "flip-card-challenge": ["Question", "Correct answer"],
  };
  for (const id of gameIds) {
    await editor.getByLabel("Game type", { exact: true }).selectOption(id);
    for (const label of required[id])
      await expect(editor.getByLabel(label, { exact: true })).toBeVisible();
    await expect(editor.getByLabel("Difficulty", { exact: true })).toHaveCount(
      0,
    );
  }
  await expect(
    editor.locator("input[required],textarea[required]"),
  ).toHaveCount(2);
  await expect(editor.getByLabel("Category", { exact: true })).toHaveCount(0);
  mkdirSync("docs/screenshots", { recursive: true });
  await page.screenshot({ path: "docs/screenshots/question-flip-card.png" });
});

test("survey answers add, reorder, remove and validate on the server", async ({
  page,
  request,
}) => {
  await page.goto("/resources?game=family-feud");
  await page
    .getByRole("button", { name: "Create question", exact: true })
    .click();
  const form = page.getByRole("dialog", {
    name: "Create question",
    exact: true,
  });
  await form
    .getByLabel("Survey question", { exact: true })
    .fill("E2E Christmas survey");
  await form.getByLabel("Answer 1", { exact: true }).fill("Gifts");
  await form.getByLabel("Answer 2", { exact: true }).fill("Dinner");
  await form.getByRole("button", { name: "Add answer", exact: true }).click();
  await form.getByLabel("Answer 3", { exact: true }).fill("Music");
  await form
    .getByRole("button", { name: "Move answer 3 up", exact: true })
    .click();
  await expect(form.getByLabel("Answer 2", { exact: true })).toHaveValue(
    "Music",
  );
  await form
    .getByRole("button", { name: "Remove answer 3", exact: true })
    .click();
  await form
    .getByRole("button", { name: "Save question", exact: true })
    .click();
  await expect(form).toHaveCount(0);
  const saved = await (
    await request.get("/api/questions?search=E2E%20Christmas%20survey")
  ).json();
  expect(saved[0].answers.map((a: any) => a.text)).toEqual(["Gifts", "Music"]);
  const invalid = await request.post("/api/questions", {
    data: {
      gameId: "family-feud",
      text: "Invalid survey",
      answers: [{ text: "Only one", rank: 1 }],
    },
  });
  expect(invalid.status()).toBe(400);
});

test("lyrics authoring captures the preview stop time and rejects out-of-range timestamps", async ({
  page,
  request,
}) => {
  const audio = await upload(request, "E2E lyrics preview.wav", 490);
  await page.goto("/resources?game=sing-it-guess-it");
  await page
    .getByRole("button", { name: "Create question", exact: true })
    .click();
  const form = page.getByRole("dialog", {
    name: "Create question",
    exact: true,
  });
  await form.getByLabel("Song audio", { exact: true }).selectOption(audio.id);
  await expect
    .poll(() =>
      form.locator("audio").evaluate((el: HTMLAudioElement) => el.readyState),
    )
    .toBeGreaterThan(0);
  await form.locator("audio").evaluate((el: HTMLAudioElement) => {
    el.currentTime = 0.75;
  });
  await form
    .getByRole("button", { name: "Set Stop Time", exact: true })
    .click();
  await expect(
    form.getByLabel("Audio stop timestamp", { exact: true }),
  ).toHaveValue("0.75");
  await form
    .getByLabel("Song title", { exact: true })
    .fill("E2E authored song");
  await form
    .getByLabel("Lyrics before the missing section", { exact: true })
    .fill("A visible opening");
  await form
    .getByLabel("Missing lyrics", { exact: true })
    .fill("Private continuation");
  await form
    .getByRole("button", { name: "Save question", exact: true })
    .click();
  await expect(form).toHaveCount(0);
  const saved = await (
    await request.get("/api/questions?search=E2E%20authored%20song")
  ).json();
  expect(saved).toHaveLength(1);
  expect(saved[0].metadata.stopTime).toBe(0.75);
  const bad = await request.post("/api/questions", {
    data: {
      gameId: "sing-it-guess-it",
      text: "Public",
      answers: [{ text: "Private", rank: 1 }],
      metadata: { songTitle: "Title", lyricsBefore: "Opening", stopTime: 50 },
      media: [{ mediaId: audio.id, role: "question" }],
    },
  });
  expect(bad.status()).toBe(400);
});

test("lyrics playback stops, hides private text, scores both parts once and resumes the song", async ({
  page,
  context,
  request,
}) => {
  const audio = await upload(request, "E2E lyric song.wav", 520);
  const q = await resource(request, "sing-it-guess-it", audio.id);
  const game = await session(request, "sing-it-guess-it", [q.id], {
    lyricsPoints: 20,
    titlePoints: 5,
  });
  await page.goto(`/play/${game.id}`);
  const display = await context.newPage();
  await display.goto(`/display/${game.id}`);
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await page.getByRole("button", { name: "Play song", exact: true }).click();
  const media = page.locator('audio[data-audio-channel="question"]');
  await expect
    .poll(() => media.evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThan(0);
  await expect(
    display.getByText("CONTINUE SINGING!", { exact: true }),
  ).toBeVisible();
  await expect(media).toHaveCount(0);
  const position = (
    await (await request.get(`/api/sessions/${game.id}`)).json()
  ).state.media.position;
  expect(position + q.metadata.start).toBeCloseTo(q.metadata.stopTime, 2);
  const publicView = await (
    await request.get(`/api/display/${game.id}`)
  ).json();
  for (const secret of [
    "E2E PRIVATE CONTINUATION",
    "E2E PRIVATE TITLE",
    "E2E PRIVATE FULL LYRICS",
    "E2E lyric song.wav",
  ])
    expect(JSON.stringify(publicView)).not.toContain(secret);
  expect(publicView.timer.deadline).toBeGreaterThan(0);
  await page
    .getByRole("button", { name: "Correct lyrics", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Correct song title", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await (await request.get(`/api/sessions/${game.id}`)).json()).state
          .targets[0].score,
    )
    .toBe(25);
  const scored = await (await request.get(`/api/sessions/${game.id}`)).json();
  expect(scored.state.targets[0].score).toBe(25);
  await expect(
    page.getByRole("button", { name: "Correct lyrics", exact: true }),
  ).toBeDisabled();
  const refused = await request.post(`/api/sessions/${game.id}/commands`, {
    data: {
      id: crypto.randomUUID(),
      version: scored.version,
      type: "title-correct",
    },
  });
  expect(refused.status()).toBe(400);
  await page
    .getByRole("button", { name: "Reveal lyrics", exact: true })
    .click();
  await expect(
    display.getByText("E2E PRIVATE CONTINUATION", { exact: true }),
  ).toBeVisible();
  await expect(
    display.getByText("E2E PRIVATE TITLE", { exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Reveal song title", exact: true })
    .click();
  await expect(
    display.getByText("E2E PRIVATE TITLE", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume song", exact: true }).click();
  await expect
    .poll(() => media.evaluate((el: HTMLAudioElement) => el.currentTime))
    .toBeGreaterThan(1.9);
  await command(request, game.id, "end");
  await display.close();
});

test("custom sound settings save, protect files, preview and reset", async ({
  page,
  request,
}) => {
  const correct = await upload(request, "E2E custom correct.wav", 880);
  const incorrect = await upload(request, "E2E custom incorrect.wav", 180);
  await page.goto("/settings?tab=sound");
  for (const title of ["Correct answer sound", "Incorrect answer sound"])
    await page
      .locator(".sound-card")
      .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
      .getByText("Upload custom or choose existing", { exact: true })
      .click();
  await page
    .getByLabel("Correct sound file", { exact: true })
    .selectOption(correct.id);
  await page
    .getByLabel("Incorrect sound file", { exact: true })
    .selectOption(incorrect.id);
  await page.getByLabel("Sound effects volume", { exact: true }).fill("0.5");
  await page.getByRole("radio", { name: "2 sec", exact: true }).check();
  await page
    .getByRole("button", { name: "Save settings", exact: true })
    .click();
  await expect(
    page.getByText("Sound settings saved", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator(".sound-card").first().locator("p")).toHaveText(
    correct.name,
  );
  const saved = await (await request.get("/api/settings")).json();
  expect(saved.sound).toMatchObject({
    correctSoundId: correct.id,
    incorrectSoundId: incorrect.id,
    effectsVolume: 0.5,
    feedbackDuration: 2,
  });
  expect((await request.delete(`/api/media/${correct.id}`)).status()).toBe(400);
  await page
    .locator(".sound-card")
    .first()
    .getByRole("button", { name: "Test sound", exact: true })
    .click();
  await page.screenshot({
    path: "docs/screenshots/sound-feedback.png",
    fullPage: true,
  });
  await page
    .locator(".sound-card")
    .first()
    .getByRole("button", { name: "Reset to default", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save settings", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await (await request.get("/api/settings")).json()).sound
          .correctSoundId,
    )
    .toBeNull();
  // Keep a custom reference for the isolated runner's actual restart check.
  await request.put("/api/settings/sound", {
    data: { ...saved.sound, feedbackDuration: 1.5 },
  });
});

test("feedback synchronizes once and audio plays only on the host", async ({
  page,
  context,
  request,
}) => {
  await context.addInitScript(() => {
    (window as any).__audioCalls = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      (window as any).__audioCalls.push(this.src);
      return play.call(this);
    };
  });
  const audio = await upload(request, "E2E feedback song.wav", 650);
  const questions = await Promise.all(
    [0, 1, 2].map((i) =>
      resource(
        request,
        "flip-card-challenge",
        audio.id,
        `E2E feedback question ${i}`,
      ),
    ),
  );
  const game = await session(
    request,
    "flip-card-challenge",
    questions.map((q) => q.id),
  );
  await page.goto(`/play/${game.id}`);
  const display = await context.newPage();
  await display.goto(`/display/${game.id}`);
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await page.getByTestId("card-0").click();
  await page.getByRole("button", { name: "Play", exact: true }).last().click();
  await page.getByRole("button", { name: "Incorrect", exact: true }).click();
  await expect(
    display.getByRole("status", { name: "Incorrect feedback" }),
  ).toBeVisible();
  await expect(
    page.locator('audio[data-audio-channel="question"]'),
  ).toHaveCount(0);
  await expect(
    display.getByText("E2E PRIVATE CONTINUATION", { exact: true }),
  ).toHaveCount(0);
  await expect(
    display.getByRole("status", { name: "Incorrect feedback" }),
  ).toHaveCount(0, { timeout: 4000 });
  await page.getByTestId("card-1").click();
  const response = page.waitForResponse(
    (r) =>
      r.url().endsWith("/commands") &&
      r.request().postDataJSON()?.type === "correct",
  );
  await page.getByRole("button", { name: "Correct", exact: true }).click();
  const scoring = await response;
  await expect(
    display.getByRole("status", { name: "Correct feedback" }),
  ).toBeVisible();
  await display.screenshot({
    path: "docs/screenshots/correct-feedback.png",
    animations: "disabled",
  });
  const replay = await request.post(`/api/sessions/${game.id}/commands`, {
    data: scoring.request().postDataJSON(),
  });
  expect((await replay.json()).state.targets[0].score).toBe(10);
  const soundId = (await (await request.get("/api/settings")).json()).sound
    .correctSoundId;
  await expect
    .poll(async () =>
      page.evaluate(
        (id) =>
          (window as any).__audioCalls.filter((url: string) =>
            url.endsWith(`/media/${id}/file`),
          ).length,
        soundId,
      ),
    )
    .toBe(1);
  await expect
    .poll(async () =>
      display.evaluate(
        () =>
          (window as any).__audioCalls.filter((url: string) => url.length > 0)
            .length,
      ),
    )
    .toBe(0);
  await display.reload();
  await expect(
    display.getByRole("status", { name: "Correct feedback" }),
  ).toHaveCount(0);
  await display.close();
  await expect(
    page.getByText("Projection not connected", { exact: true }),
  ).toBeVisible();
  await page.getByTestId("card-2").click();
  await page.getByRole("button", { name: "Correct", exact: true }).click();
  await expect(
    page.getByRole("status", { name: "Correct feedback" }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      page.evaluate(
        (id) =>
          (window as any).__audioCalls.filter((url: string) =>
            url.endsWith(`/media/${id}/file`),
          ).length,
        soundId,
      ),
    )
    .toBe(2);
  await command(request, game.id, "end");
});
