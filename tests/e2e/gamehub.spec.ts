import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { gameIds, configSchema, registry } from "../../packages/shared/src";
test("dashboard opens directly, resources load and no login appears", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/dashboard/);
  await expect(
    page.getByRole("heading", { name: "Good times start here." }),
  ).toBeVisible();
  await expect(page.getByText("Registered players")).toBeVisible();
  await page
    .getByRole("link", { name: "Player masterlist", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Player masterlist" }),
  ).toBeVisible();
  await expect(
    page.getByRole("strong").filter({ hasText: "Mika Santos" }),
  ).toBeVisible();
});
for (const gameId of gameIds)
  test(`${gameId}: host and projection complete a synchronized game`, async ({
    browser,
    request,
  }) => {
    const players = await (await request.get("/api/players?limit=1000")).json();
    const wave = readFileSync("apps/web/public/sounds/chime.wav");
    const uploaded = await request.post("/api/media", {
      multipart: {
        files: {
          name: "test-original-chime.wav",
          mimeType: "audio/wav",
          buffer: wave,
        },
        category: "sound-effects",
      },
    });
    expect(uploaded.ok()).toBeTruthy();
    const media = (await uploaded.json())[0];
    if (gameId === "guess-the-song") {
      const range = await request.get(`/api/media/${media.id}/file`, {
        headers: { Range: "bytes=0-15" },
      });
      expect(range.status()).toBe(206);
      expect((await range.body()).length).toBe(16);
      expect(range.headers()["content-range"]).toMatch(/^bytes 0-15\//);
    }

    const qResponse = await request.post("/api/questions", {
      data: {
        gameId,
        text: "E2E public mystery prompt",
        points: 10,
        answers: [
          {
            text: "E2E PRIVATE SECRET",
            rank: 1,
            points: 30,
            alternatives: ["DO NOT LEAK"],
          },
        ],
        media: [{ mediaId: media.id, role: "question" }],
      },
    });
    expect(qResponse.ok()).toBeTruthy();
    const q = await qResponse.json();
    let session = await (
      await request.post("/api/sessions", {
        data: {
          gameId,
          config: configSchema.parse({
            timer: registry[gameId].timer,
            rounds: 1,
            mode: registry[gameId].modes[0],
          }),
          playerIds: players.items.slice(0, 4).map((p: any) => p.id),
          excludedIds: [players.items[3].id],
          questionIds: [q.id],
          randomTeams: gameId === "family-feud" ? 2 : 0,
        },
      })
    ).json();
    expect(session.id).toBeTruthy();
    const context = await browser.newContext();
    const host = await context.newPage();
    let scoringCommand: any;
    host.on("request", (r) => {
      if (r.method() === "POST" && r.url().endsWith("/commands")) {
        const c = r.postDataJSON();
        if (["correct", "award-round"].includes(c.type)) scoringCommand = c;
      }
    });
    const projection = await context.newPage();
    const frames: string[] = [];
    projection.on("websocket", (ws) =>
      ws.on("framereceived", (e) => frames.push(String(e.payload))),
    );
    await host.goto(`/play/${session.id}`);
    await projection.goto(`/display/${session.id}`);
    await expect(
      host.getByText("Projection connected", { exact: true }),
    ).toBeVisible();
    const snapshot = await (
      await request.get(`/api/display/${session.id}`)
    ).json();
    expect(JSON.stringify(snapshot)).not.toContain("E2E PRIVATE SECRET");
    expect(JSON.stringify(snapshot)).not.toContain("DO NOT LEAK");
    expect(frames.join(" ")).not.toContain("E2E PRIVATE SECRET");
    expect(frames.join(" ")).not.toContain("DO NOT LEAK");
    await host.getByRole("button", { name: "Start game", exact: true }).click();
    if (gameId === "guess-the-song") {
      await projection
        .getByRole("button", { name: "Enable audio & test fullscreen" })
        .click();
      await host
        .getByRole("button", { name: "Play / replay", exact: true })
        .click();
      await expect
        .poll(() =>
          projection
            .locator("audio")
            .last()
            .evaluate((el: HTMLAudioElement) => el.currentTime),
        )
        .toBeGreaterThan(0);
    }
    if (gameId === "flip-card-challenge")
      await host.getByTestId("card-0").click();
    if (gameId === "family-feud") {
      await host.getByRole("button", { name: "Reveal", exact: true }).click();
      await expect(
        projection.getByText("E2E PRIVATE SECRET", { exact: true }),
      ).toBeVisible();
      await host
        .getByRole("button", { name: "Award round bank", exact: true })
        .click();
    } else {
      await host.getByRole("button", { name: "Correct", exact: true }).click();
      await expect(
        projection.getByRole("heading", { name: "E2E PRIVATE SECRET" }),
      ).toBeVisible();
    }
    await expect
      .poll(async () => {
        const v = await (
          await request.get(`/api/sessions/${session.id}`)
        ).json();
        return v.state.targets[0].score;
      })
      .toBe(gameId === "family-feud" ? 30 : 10);
    session = await (await request.get(`/api/sessions/${session.id}`)).json();
    expect(scoringCommand).toBeTruthy();
    const replay = await request.post(`/api/sessions/${session.id}/commands`, {
      data: scoringCommand,
    });
    expect(replay.ok()).toBeTruthy();
    expect((await replay.json()).state.targets[0].score).toBe(
      gameId === "family-feud" ? 30 : 10,
    );
    await projection.reload();
    await expect(
      projection.getByText("E2E PRIVATE SECRET", { exact: true }),
    ).toBeVisible();
    host.once("dialog", (dialog) => dialog.accept());
    await host.getByRole("button", { name: "End game", exact: true }).click();
    await expect(projection.getByText("A ROUND OF APPLAUSE FOR")).toBeVisible();
    const completed = await (
      await request.get(`/api/sessions/${session.id}`)
    ).json();
    expect(completed.status).toBe("completed");
    const command = {
      id: crypto.randomUUID(),
      version: completed.version,
      type: "scoreboard",
    };
    const a = await request.post(`/api/sessions/${session.id}/commands`, {
      data: command,
    });
    expect(a.ok()).toBeTruthy();
    const b = await request.post(`/api/sessions/${session.id}/commands`, {
      data: command,
    });
    expect(b.ok()).toBeTruthy();
    const final = await b.json();
    expect(final.version).toBe(completed.version + 1);
    await request.patch(`/api/questions/${q.id}`, { data: { archived: true } });
    await context.close();
  });
test("player CRUD, eligibility, media validation and backup validation", async ({
  request,
}) => {
  const p = await (
    await request.post("/api/players", {
      data: {
        firstName: "Test",
        lastName: "Participant",
        displayName: "E2E Participant",
      },
    })
  ).json();
  expect(p.id).toBeTruthy();
  const edit = await request.put(`/api/players/${p.id}`, {
    data: { displayName: "E2E Updated", archived: true },
  });
  expect(edit.ok()).toBeTruthy();
  const bad = await request.post("/api/media", {
    multipart: {
      files: {
        name: "fake.mp3",
        mimeType: "audio/mpeg",
        buffer: Buffer.from("this is not audio"),
      },
    },
  });
  expect(bad.status()).toBe(400);
  const backup = await (await request.post("/api/backups")).json();
  expect(backup.name).toBeTruthy();
  const valid = await request.post(`/api/backups/${backup.name}/validate`);
  expect(valid.ok()).toBeTruthy();
  const refused = await request.post(`/api/backups/${backup.name}/restore`, {
    data: { confirmation: "no" },
  });
  expect(refused.status()).toBe(400);
});

test("server timer expiration reveals only when configured and never scores automatically", async ({
  request,
}) => {
  const players = await (await request.get("/api/players?limit=5")).json();
  const q = await (
    await request.post("/api/questions", {
      data: {
        gameId: "guess-the-movie",
        text: "E2E public mystery prompt",
        answers: [{ text: "EXPIRED INTENTIONAL REVEAL", rank: 1, points: 10 }],
      },
    })
  ).json();
  let session = await (
    await request.post("/api/sessions", {
      data: {
        gameId: "guess-the-movie",
        config: { mode: "text", timer: 1, expirationAction: "reveal" },
        playerIds: [players.items[0].id],
        questionIds: [q.id],
      },
    })
  ).json();
  for (const type of ["start", "timer-start"])
    session = await (
      await request.post(`/api/sessions/${session.id}/commands`, {
        data: { id: crypto.randomUUID(), version: session.version, type },
      })
    ).json();
  await expect
    .poll(async () => {
      const state = await (
        await request.get(`/api/display/${session.id}`)
      ).json();
      return state.question?.answer;
    })
    .toBe("EXPIRED INTENTIONAL REVEAL");
  session = await (await request.get(`/api/sessions/${session.id}`)).json();
  expect(session.state.timer.deadline).toBeNull();
  expect(session.state.targets[0].score).toBe(0);
  await request.post(`/api/sessions/${session.id}/commands`, {
    data: { id: crypto.randomUUID(), version: session.version, type: "end" },
  });
  await request.patch(`/api/questions/${q.id}`, { data: { archived: true } });
});
