import { expect, test, type APIRequestContext } from "@playwright/test";

function recording(seconds: number, frequency: number) {
  const rate = 16000;
  const samples = rate * seconds;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write("RIFF");
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++)
    buffer.writeInt16LE(
      Math.round(Math.sin((i / rate) * frequency * 2 * Math.PI) * 4200),
      44 + i * 2,
    );
  return { name: `Test ${frequency}.wav`, mimeType: "audio/wav", buffer };
}

async function upload(
  request: APIRequestContext,
  title: string,
  frequency: number,
  seconds = 12,
) {
  const response = await request.post("/api/event-audio/library", {
    multipart: {
      files: recording(seconds, frequency),
      name: title,
      category: "Background Music",
    },
  });
  expect(response.ok(), await response.text()).toBe(true);
  return (await response.json())[0];
}

async function event(request: APIRequestContext, name: string) {
  const response = await request.post("/api/event-audio/events", {
    data: { name, date: new Date().toISOString() },
  });
  expect(response.ok(), await response.text()).toBe(true);
  return response.json();
}

test("library uploads deduplicate and playlists retain order across event copies", async ({
  page,
  request,
}) => {
  const show = await event(request, "Audio Library QA");
  const first = await upload(request, "Arrival Cue", 321);
  const second = await upload(request, "Prize Cue", 456);
  expect(first.duration).toBeCloseTo(12, 0);
  const identical = await upload(request, "Duplicate Recording", 321);
  expect(identical).toMatchObject({ duplicate: true, id: first.id });

  await page.goto("/event-audio?tab=library");
  await expect(page.getByText("Arrival Cue", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Upload audio", exact: true }).click();
  await page
    .getByLabel("Audio files")
    .setInputFiles([recording(3, 643), recording(2, 723)]);
  await page
    .getByLabel("Audio title · Test 643.wav")
    .fill("Host Entrance Test");
  await page
    .getByRole("button", { name: "Preview Host Entrance Test" })
    .click();
  await expect
    .poll(() =>
      page
        .locator('audio[data-audio-channel="effect"]')
        .evaluate((audio: HTMLAudioElement) => audio.currentTime),
    )
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Save recordings" }).click();
  await expect(page.getByText("Saved", { exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(
    page.getByText("Host Entrance Test", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Edit Host Entrance Test", exact: true })
    .click();
  await page
    .getByLabel("Audio title", { exact: true })
    .fill("Updated Entrance");
  await page.getByLabel("Tags (comma separated)").fill("entrance, rehearsal");
  await page.getByRole("button", { name: "Save details", exact: true }).click();
  await expect(
    page.getByText("Updated Entrance", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Event Playlists", exact: true })
    .click();
  await page.getByLabel("Active event").selectOption(show.id);
  await page.getByRole("button", { name: "New playlist" }).click();
  await page.getByLabel("Playlist name").fill("Opening and prizes");
  for (const asset of [first, second]) {
    await page.getByLabel("Library audio").selectOption(asset.id);
    await page.getByRole("button", { name: "Add track" }).click();
  }
  await page.getByRole("button", { name: "Move Prize Cue up" }).click();
  await page.getByText("Cue settings").first().click();
  const cue = page.locator(".audio-cue-editor > li").first();
  await cue.getByLabel("Start (seconds)").fill("0.25");
  await cue.getByLabel("End (seconds)").fill("3");
  await cue.getByLabel("Wait for manual cue").check();
  await page
    .getByRole("button", { name: "Save playlist", exact: true })
    .click();
  await expect(
    page.getByText("Opening and prizes", { exact: true }),
  ).toBeVisible();
  const path = `/api/event-audio/events/${show.id}`;
  const saved = await (await request.get(path)).json();
  expect(
    saved.playlists[0].tracks.map(
      (track: { mediaId: string }) => track.mediaId,
    ),
  ).toEqual([second.id, first.id]);
  expect(saved.playlists[0].tracks[0]).toMatchObject({
    start: 0.25,
    end: 3,
    manualCue: true,
  });
  await page
    .getByRole("button", { name: "Edit Opening and prizes", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Move Prize Cue down", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save playlist", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const updated = await (await request.get(path)).json();
  expect(
    updated.playlists[0].tracks.map((track: { id: string }) => track.id),
  ).toEqual(
    saved.playlists[0].tracks
      .map((track: { id: string }) => track.id)
      .reverse(),
  );
  const duplicate = await request.post(`${path}/duplicate`, {
    data: { name: "Audio Library QA Copy" },
  });
  expect(duplicate.ok(), await duplicate.text()).toBe(true);
  const copy = await (
    await request.get(`/api/event-audio/events/${(await duplicate.json()).id}`)
  ).json();
  expect(
    copy.playlists[0].tracks.map((track: { mediaId: string }) => track.mediaId),
  ).toEqual([first.id, second.id]);
  expect(copy.playlists[0].id).not.toBe(saved.playlists[0].id);
  expect((await request.delete(`/api/media/${second.id}`)).ok()).toBe(false);
  await page.getByRole("link", { name: "Audio Library", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete Prize Cue", exact: true })
    .click();
  await expect(
    page.getByText(/2 playlist cue\(s\) will be removed/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Delete recording", exact: true })
    .click();
  await expect(page.getByText("Prize Cue", { exact: true })).toHaveCount(0);
  expect(
    (await (await request.get(path)).json()).playlists[0].tracks,
  ).toHaveLength(1);
});

test("live mixer preserves playback, restores ducking, resumes raffle music and stops every channel", async ({
  page,
  context,
  request,
}, testInfo) => {
  const show = await event(request, "Live Mixer QA");
  const first = await upload(request, "Guest Arrival Loop", 235, 30);
  const clip = await upload(request, "Question Channel Test", 369, 8);
  const effect = await upload(request, "Live Effect Test", 561, 2);
  const suspense = await upload(request, "Raffle Suspense Test", 175, 6);
  const root = `/api/event-audio/events/${show.id}`;
  const song = await request.post(`${root}/playlists`, {
    data: {
      name: "Guest Arrival",
      mode: "track",
      tracks: [{ mediaId: first.id, fadeIn: 0, fadeOut: 0 }],
    },
  });
  expect(song.ok(), await song.text()).toBe(true);
  const playlist = await song.json();
  expect(
    (
      await request.put(`${root}/soundboard`, {
        data: [
          {
            label: "QA Loop",
            mediaId: effect.id,
            icon: "drum",
            color: "#304080",
            loop: true,
          },
        ],
      })
    ).ok(),
  ).toBe(true);
  expect(
    (
      await request.put(`${root}/raffle`, {
        data: {
          tier: "grand",
          suspenseId: suspense.id,
          drumrollId: effect.id,
          fade: 0.15,
        },
      })
    ).ok(),
  ).toBe(true);
  await page.goto("/event-audio");
  await page.getByLabel("Active event").selectOption(show.id);
  await page.getByLabel("Active playlist").selectOption(playlist.id);
  await page.getByRole("button", { name: "Play music", exact: true }).click();
  const music = page.locator('audio[data-audio-channel="music"]');
  const fx = page.locator('audio[data-audio-channel="effect"]');
  const position = () =>
    music.evaluate((audio: HTMLAudioElement) => audio.currentTime);
  const level = () => music.evaluate((audio: HTMLAudioElement) => audio.volume);
  await expect.poll(position).toBeGreaterThan(0.15);
  const original = await level();
  await page.getByRole("button", { name: "QA Loop", exact: true }).click();
  await expect.poll(level).toBeLessThan(original);
  await expect
    .poll(() => fx.evaluate((audio: HTMLAudioElement) => audio.paused))
    .toBe(false);
  await page.getByRole("button", { name: "Stop QA Loop", exact: true }).click();
  await expect.poll(level).toBeCloseTo(original, 3);

  await page.getByRole("link", { name: "Players", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Open Live Audio Controller", exact: true }),
  ).toBeVisible();
  const before = await position();
  await expect.poll(position).toBeGreaterThan(before + 0.15);
  await page
    .getByRole("link", { name: "Open Live Audio Controller", exact: true })
    .click();
  await page.getByText("Raffle audio", { exact: true }).click();
  await page.getByLabel("Prize tier").selectOption("grand");
  const checkpoint = await position();
  await page.getByRole("button", { name: "Start suspense" }).click();
  await expect(music).toHaveAttribute("src", new RegExp(suspense.id));
  await page.getByRole("button", { name: "Start drumroll" }).click();
  await expect(fx).toHaveAttribute("src", new RegExp(effect.id));
  await page.getByRole("button", { name: "Announce winner" }).click();
  await expect
    .poll(() => music.evaluate((audio: HTMLAudioElement) => audio.paused))
    .toBe(true);
  await page.getByRole("button", { name: "Resume previous music" }).click();
  await expect(music).toHaveAttribute("src", new RegExp(first.id));
  await expect.poll(position).toBeGreaterThan(checkpoint);
  await page.screenshot({
    path: testInfo.outputPath("controller-desktop.png"),
    fullPage: true,
  });

  const otherHost = await context.newPage();
  await otherHost.goto("/event-audio");
  await otherHost.getByLabel("Active playlist").selectOption(playlist.id);
  await otherHost
    .getByRole("button", { name: "Play music", exact: true })
    .click();
  await expect(otherHost.getByRole("alert")).toContainText(
    "another GameHub host",
  );
  await expect
    .poll(() =>
      otherHost
        .locator('audio[data-audio-channel="music"]')
        .evaluate((audio: HTMLAudioElement) => audio.paused),
    )
    .toBe(true);
  await page.getByRole("button", { name: "QA Loop", exact: true }).click();

  const player = (await (await request.get("/api/players?limit=1")).json())
    .items[0];
  const question = await request.post("/api/questions", {
    data: {
      gameId: "guess-the-voice",
      text: "Audio QA",
      answers: [{ text: "Test", rank: 1 }],
      media: [{ mediaId: clip.id, role: "question" }],
    },
  });
  expect(question.ok(), await question.text()).toBe(true);
  const session = await request.post("/api/sessions", {
    data: {
      gameId: "guess-the-voice",
      playerIds: [player.id],
      questionIds: [(await question.json()).id],
      config: { mode: "original" },
    },
  });
  expect(session.ok(), await session.text()).toBe(true);
  const { id } = await session.json();
  const display = await context.newPage();
  await display.goto(`/display/${id}`);
  // Navigate through the same host router so the running player stays in the same document.
  await page.evaluate((gameId) => {
    history.pushState(null, "", `/play/${gameId}`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, id);
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await page.getByRole("button", { name: "Play", exact: true }).last().click();
  const questionChannel = page.locator('audio[data-audio-channel="question"]');
  await expect
    .poll(() =>
      questionChannel.evaluate((audio: HTMLAudioElement) => audio.currentTime),
    )
    .toBeGreaterThan(0);
  await expect
    .poll(() => music.evaluate((audio: HTMLAudioElement) => audio.paused))
    .toBe(true);
  await expect
    .poll(() =>
      display
        .locator("audio")
        .evaluateAll((audio) =>
          audio.every((element) => (element as HTMLAudioElement).paused),
        ),
    )
    .toBe(true);
  await page
    .getByRole("button", { name: "Pause", exact: true })
    .first()
    .click();
  await expect(questionChannel).toHaveCount(0);
  await expect
    .poll(() => music.evaluate((audio: HTMLAudioElement) => audio.paused))
    .toBe(false);
  await page.getByRole("button", { name: "Play", exact: true }).last().click();
  await expect(questionChannel).toHaveCount(1);
  await expect(
    page.locator(
      'audio[data-audio-channel="effect"][src*="' + effect.id + '"]',
    ),
  ).toHaveCount(1);
  await otherHost
    .getByRole("button", { name: "Stop All Audio", exact: true })
    .click();
  await expect(page.locator("[data-audio-channel]")).toHaveCount(0);
  await display.close();
  await otherHost.close();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: "Open Live Audio Controller" }).click();
  await expect(
    page.getByRole("heading", { name: "Live Audio Controller" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: testInfo.outputPath("controller-mobile.png"),
    fullPage: true,
  });
});
