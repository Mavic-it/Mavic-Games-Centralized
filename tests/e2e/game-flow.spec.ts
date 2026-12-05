import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { gameIds, registry } from "../../packages/shared/src";
import { resourceTitle } from "../../packages/shared/src/game-resources";

async function fits(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}

async function capture(page: Page, path: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path, fullPage: true });
}

for (const gameId of gameIds) {
  test(`${gameId}: guided setup and controller work on desktop and mobile`, async ({
    page,
    request,
  }) => {
    test.slow();
    const categories = await (await request.get("/api/categories")).json();
    const upload = await request.post("/api/media", {
      multipart: {
        files: {
          name: `flow-${gameId}.wav`,
          mimeType: "audio/wav",
          buffer: readFileSync("apps/web/public/sounds/chime.wav"),
        },
        category: "sound-effects",
      },
    });
    expect(upload.ok()).toBe(true);
    const media = (await upload.json())[0];
    const questions: any[] = [];
    for (const n of [1, 2]) {
      const result = await request.post("/api/questions", {
        data: {
          gameId,
          text: `Flow ${gameId} question ${n}`,
          categoryId: categories[0].id,
          points: 10,
          answers: [
            {
              text: `Flow private answer ${n}`,
              rank: 1,
              points: 30,
              alternatives: [],
            },
            ...(gameId === "family-feud"
              ? [
                  {
                    text: "Another survey answer",
                    rank: 2,
                    points: 20,
                    alternatives: [],
                  },
                ]
              : []),
          ],
          metadata:
            gameId === "sing-it-guess-it"
              ? {
                  songTitle: `Flow song ${n}`,
                  lyricsBefore: "A local song for this game",
                  stopTime: 0.15,
                  answerTimeLimit: 20,
                }
              : {},
          media: [{ mediaId: media.id, role: "question" }],
        },
      });
      expect(result.ok(), await result.text()).toBe(true);
      questions.push(await result.json());
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/games/${gameId}/setup`);
    await expect(
      page.getByRole("heading", {
        name: `${registry[gameId].title} setup`,
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Game setup steps" })
        .getByRole("link"),
    ).toHaveCount(3);
    await expect(page.locator(".participant-grid")).toHaveCount(0);
    await page
      .getByRole("button", { name: "How to play", exact: true })
      .click();
    const guide = page.getByRole("dialog", {
      name: `How to play ${registry[gameId].title}`,
      exact: true,
    });
    await expect(guide.locator(".game-guide-steps > li")).toHaveCount(4);
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "How to play", exact: true }),
    ).toBeFocused();

    if (gameId === "family-feud") {
      await page
        .getByRole("button", { name: "Edit participants", exact: true })
        .click();
      await page.getByRole("button", { name: "Clear", exact: true }).click();
      await page.getByRole("button", { name: "Done", exact: true }).click();
      await expect(
        page.getByRole("button", { name: "Start game", exact: true }),
      ).toBeDisabled();
      await page
        .getByRole("button", { name: "Edit participants", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Select all", exact: true })
        .click();
      await page.getByRole("button", { name: "Done", exact: true }).click();
    }
    await page
      .getByRole("button", { name: "Choose questions", exact: true })
      .click();
    const picker = page.getByRole("dialog", {
      name: "Choose questions",
      exact: true,
    });
    await picker.getByRole("button", { name: "Clear", exact: true }).click();
    await picker
      .getByRole("textbox", { name: "Search setup questions", exact: true })
      .fill("Flow");
    for (const question of questions)
      await picker
        .getByRole("checkbox", { name: resourceTitle(question), exact: true })
        .check();
    await picker.getByRole("button", { name: "Done", exact: true }).click();
    await page
      .getByLabel(gameId === "flip-card-challenge" ? "Cards" : "Rounds", {
        exact: true,
      })
      .fill("2");
    await expect(
      page.getByRole("button", { name: "Start game", exact: true }),
    ).toBeEnabled();
    await expect(page.locator(".setup-ready-checks .ready")).toHaveCount(3);
    await fits(page);
    await capture(page, `docs/screenshots/game-setup-${gameId}-1440.png`);
    await page.setViewportSize({ width: 390, height: 844 });
    await fits(page);
    await page
      .getByRole("button", { name: "Edit participants", exact: true })
      .click();
    const participants = page.getByRole("dialog", {
      name: "Choose participants",
      exact: true,
    });
    const bounds = await participants.boundingBox();
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(844);
    await expect(
      participants.getByRole("button", { name: "Done", exact: true }),
    ).toBeInViewport();
    await page.keyboard.press("Escape");
    await capture(page, `docs/screenshots/game-setup-${gameId}-390.png`);
    await page.getByRole("button", { name: "Start game", exact: true }).click();
    await expect(page).toHaveURL(/\/play\//);
    await expect(
      page.getByRole("button", { name: "Pause game", exact: true }),
    ).toBeVisible();
    const id = new URL(page.url()).pathname.split("/").pop()!;
    const saved = await (await request.get(`/api/sessions/${id}`)).json();
    expect(saved.status).toBe("playing");
    expect(saved.state.questions.map((q: any) => q.id)).toEqual(
      questions.map((q) => q.id),
    );
    await expect(
      page.getByRole("region", { name: "Round flow", exact: true }),
    ).toBeVisible();
    await expect(page.locator('.round-flow [aria-current="step"]')).toHaveCount(
      1,
    );
    await expect(
      page.getByRole("region", { name: "Scoreboard", exact: true }),
    ).toBeVisible();
    await fits(page);
    await capture(page, `docs/screenshots/game-host-${gameId}-390.png`);
    await page
      .getByRole("button", { name: "View players and teams", exact: true })
      .click();
    const roster = page.getByRole("dialog", {
      name: "Players & teams",
      exact: true,
    });
    await expect(roster.locator(".host-roster-grid li")).toHaveCount(
      saved.state.picker.pool.length,
    );
    await expect(
      roster.getByRole("button", { name: "Close", exact: true }),
    ).toBeInViewport();
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 1440, height: 1000 });
    await fits(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    const questionBox = await page.locator(".question-control").boundingBox();
    const navigationBox = await page
      .getByRole("region", { name: "Round navigation", exact: true })
      .boundingBox();
    expect(navigationBox!.y).toBeGreaterThanOrEqual(
      questionBox!.y + questionBox!.height,
    );
    await capture(page, `docs/screenshots/game-host-${gameId}-1440.png`);
    await page
      .getByRole("button", { name: "How to play", exact: true })
      .click();
    await page.keyboard.press("n");
    expect(
      (await (await request.get(`/api/sessions/${id}`)).json()).state.index,
    ).toBe(0);
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", { name: "Next question", exact: true })
      .click();
    await expect(page.locator(".page-heading p")).toContainText(
      "Question 2 of 2",
    );
    await page.getByRole("button", { name: "End game", exact: true }).click();
    await page
      .getByRole("dialog", { name: "End game?", exact: true })
      .getByRole("button", { name: "End game", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Game complete", exact: true }),
    ).toBeVisible();
    for (const question of questions)
      await request.patch(`/api/questions/${question.id}`, {
        data: { archived: true },
      });
  });
}

test("saved-team dropdowns load both slots, exclude ineligible members and prevent duplicate assignments", async ({
  page,
  request,
}) => {
  const players = (
    await (await request.get("/api/players?limit=1000")).json()
  ).items.slice(0, 4);
  const saved: any[] = [];
  for (const [i, members] of [
    [players[0], players[1], players[3]],
    [players[1], players[2]],
  ].entries()) {
    const response = await request.post("/api/teams", {
      data: {
        name: `Flow saved team ${i + 1}`,
        color: i ? "#52c7a9" : "#a78bfa",
        playerIds: members.map((p) => p.id),
      },
    });
    expect(response.ok()).toBe(true);
    saved.push(await response.json());
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/games/family-feud/setup");
  await page
    .getByRole("button", { name: "Edit participants", exact: true })
    .click();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  for (const player of players)
    await page
      .getByRole("checkbox", { name: player.displayName, exact: true })
      .check();
  await page
    .getByRole("button", {
      name: `Exclude ${players[3].displayName}`,
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page
    .getByLabel("Team assignment", { exact: true })
    .selectOption("manual");
  await expect(
    page.getByRole("button", { name: "Start game", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Assign players", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Assign players to teams",
    exact: true,
  });
  await dialog
    .getByLabel("Saved team for Team 1", { exact: true })
    .selectOption(saved[0].id);
  await dialog
    .getByLabel("Saved team for Team 2", { exact: true })
    .selectOption(saved[1].id);
  await expect(
    dialog
      .getByLabel(players[0].displayName, { exact: true })
      .locator("option:checked"),
  ).toHaveText(saved[0].name);
  for (const player of players.slice(1, 3))
    await expect(
      dialog
        .getByLabel(player.displayName, { exact: true })
        .locator("option:checked"),
    ).toHaveText(saved[1].name);
  await expect(
    dialog.getByLabel(players[3].displayName, { exact: true }),
  ).toHaveCount(0);
  await expect(
    dialog.getByText("3 / 3 assigned", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "docs/screenshots/setup-saved-teams-1440.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await fits(page);
  await expect(
    dialog.getByLabel("Saved team for Team 1", { exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByLabel("Saved team for Team 2", { exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Done", exact: true }),
  ).toBeInViewport();
  await page.screenshot({
    path: "docs/screenshots/setup-saved-teams-390.png",
    fullPage: true,
  });
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  for (const i of [0, 1])
    await expect(
      page.getByLabel(`Team ${i + 1} name`, { exact: true }),
    ).toHaveValue(saved[i].name);
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page).toHaveURL(/\/play\//);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  const session = await (await request.get(`/api/sessions/${id}`)).json();
  expect(session.state.targets.map((t: any) => t.name)).toEqual(
    saved.map((t) => t.name),
  );
  expect(session.state.targets.map((t: any) => t.color)).toEqual([
    "#a78bfa",
    "#52c7a9",
  ]);
  expect(session.state.targets.map((t: any) => t.members.length)).toEqual([
    1, 2,
  ]);
  const assigned = session.state.targets.flatMap((t: any) =>
    t.members.map((m: any) => m.id),
  );
  expect(new Set(assigned).size).toBe(3);
  expect(assigned).not.toContain(players[3].id);
  const templates = await (await request.get("/api/teams")).json();
  expect(templates.find((t: any) => t.id === saved[0].id).members).toHaveLength(
    3,
  );
  await page.getByRole("button", { name: "End game", exact: true }).click();
  await page
    .getByRole("dialog", { name: "End game?", exact: true })
    .getByRole("button", { name: "End game", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Game complete", exact: true }),
  ).toBeVisible();
});

test("setup question pagination preserves selections and readiness explains unavailable recordings", async ({
  page,
}) => {
  await page.goto("/games/flip-card-challenge/setup");
  await page
    .getByRole("button", { name: "Choose questions", exact: true })
    .click();
  const picker = page.getByRole("dialog", {
    name: "Choose questions",
    exact: true,
  });
  await picker.getByRole("button", { name: "Clear", exact: true }).click();
  const choice = picker.getByRole("checkbox").first();
  const title = (await choice.getAttribute("aria-label"))!;
  await choice.check();
  await picker.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(picker.getByText("Page 2 of", { exact: false })).toBeVisible();
  await picker.getByRole("checkbox").first().check();
  await picker
    .getByRole("button", { name: "Previous page", exact: true })
    .click();
  await expect(
    picker.getByRole("checkbox", { name: title, exact: true }),
  ).toBeChecked();
  await picker.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("#setup-questions")).toContainText("2 selected");
  await page.goto("/games/name-the-tune/setup");
  await expect(
    page.getByText("Add playable questions to continue", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start game", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", {
      name: "Manage questions for Name the Tune",
      exact: true,
    }),
  ).toHaveAttribute("href", "/resources?game=name-the-tune");
  await page
    .getByRole("button", { name: "Choose questions", exact: true })
    .click();
  await picker.getByRole("checkbox").first().check();
  await picker.getByRole("button", { name: "Done", exact: true }).click();
  await expect(
    page.getByText("Some selected questions are not ready", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start game", exact: true }),
  ).toBeDisabled();
});
