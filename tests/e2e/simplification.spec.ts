import { test, expect, type APIRequestContext } from "@playwright/test";
import { readFileSync } from "node:fs";

const destinations = [
  "Home",
  "Games",
  "Players",
  "Events",
  "Event Audio & Playlist",
  "Game Resources",
  "Results",
  "Settings",
];
async function finish(request: APIRequestContext, id: string) {
  const s = await (await request.get(`/api/sessions/${id}`)).json();
  await request.post(`/api/sessions/${id}/commands`, {
    data: { id: crypto.randomUUID(), version: s.version, type: "end" },
  });
}

test("main destinations, contextual tools and legacy links remain accessible", async ({
  page,
}) => {
  await page.goto("/home");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav.getByRole("link")).toHaveText(destinations);
  for (const label of destinations) {
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page.locator("main h1")).toHaveText(
      label === "Home" ? "Ready to play?" : label,
    );
    await expect(
      nav.getByRole("link", { name: label, exact: true }),
    ).toHaveAttribute("aria-current", "page");
  }
  const legacy = [
    ["/dashboard", "/home"],
    ["/teams", "/players?tool=teams"],
    ["/player-picker", "/players?tool=picker"],
    ["/questions", "/resources"],
    ["/question-packs", "/resources?tab=packs"],
    ["/media", "/resources?tab=media"],
    ["/categories", "/resources?categories=1"],
    ["/history", "/results"],
    ["/leaderboard", "/results?tab=leaderboard"],
    ["/reports/participation", "/results?tab=participation"],
    ["/live", "/home"],
    ["/settings/sound", "/settings?tab=sound"],
  ];
  for (const [old, current] of legacy) {
    await page.goto(old);
    await expect(page).toHaveURL(
      (url) => url.pathname + url.search === current,
    );
  }
});

test("Play combines setup, preserves custom random team names, and starts immediately", async ({
  page,
  request,
}) => {
  await page.goto("/home");
  await expect(page.locator(".game-card")).toHaveCount(8);
  await expect(
    page.getByRole("link", { name: "Configure", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("link", { name: "Play Family Feud", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Family Feud setup" }),
  ).toBeVisible();
  await expect(
    page.getByText("Advanced Settings", { exact: true }),
  ).toHaveJSProperty("tagName", "SUMMARY");
  await page
    .getByRole("button", { name: "Edit participants", exact: true })
    .click();
  const firstExclude = page.getByRole("button", { name: /^Exclude / }).first();
  const name = (await firstExclude.getAttribute("aria-label"))!.slice(
    "Exclude ".length,
  );
  await firstExclude.click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByLabel("Team 1 name", { exact: true }).fill("Purple team");
  await page.getByLabel("Team 2 name", { exact: true }).fill("Green team");
  await page.getByLabel("Rounds", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page).toHaveURL(/\/play\//);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  const s = await (await request.get(`/api/sessions/${id}`)).json();
  expect(s.status).toBe("playing");
  expect(s.eventId).toBeNull();
  expect(s.state.targets.map((t: any) => t.name)).toEqual([
    "Purple team",
    "Green team",
  ]);
  expect(s.players.find((p: any) => p.displayName === name).excluded).toBe(
    true,
  );
  expect(
    s.state.targets
      .flatMap((t: any) => t.members)
      .some((m: any) => m.name === name),
  ).toBe(false);
  await page.getByRole("button", { name: "Pause game", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Resume game", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pause game", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "End game", exact: true }).click();
  await page
    .getByRole("dialog", { name: "End game?", exact: true })
    .getByRole("button", { name: "End game", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Game complete" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "View Results", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: /Purple team: 0/ }),
  ).toBeVisible();
});

test("event setup honors the roster and exclusions, and rejects outsiders", async ({
  page,
  request,
}) => {
  const players = (
    await (await request.get("/api/players?limit=1000")).json()
  ).items.slice(0, 4);
  const event = await (
    await request.post("/api/events", {
      data: {
        name: "E2E roster event",
        date: new Date(Date.now() + 86400000).toISOString(),
        players: players
          .slice(0, 3)
          .map((p: any, i: number) => ({ playerId: p.id, excluded: i === 2 })),
        lineup: [{ gameId: "pinoy-henyo", eventPoints: 10 }],
      },
    })
  ).json();
  await page.goto(`/games/pinoy-henyo/setup?event=${event.id}`);
  await page
    .getByRole("button", { name: "Edit participants", exact: true })
    .click();
  await expect(page.locator(".participant-grid > div")).toHaveCount(3);
  await expect(
    page.getByText("Excluded by event", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: `Include ${players[2].displayName}`,
      exact: true,
    }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page).toHaveURL(/\/play\//);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  const s = await (await request.get(`/api/sessions/${id}`)).json();
  expect(s.players).toHaveLength(3);
  expect(s.state.targets).toHaveLength(2);
  const q = (
    await (await request.get("/api/questions?gameId=pinoy-henyo")).json()
  )[0];
  const refused = await request.post("/api/sessions", {
    data: {
      gameId: "pinoy-henyo",
      eventId: event.id,
      config: { mode: "pairs" },
      playerIds: [players[3].id],
      questionIds: [q.id],
    },
  });
  expect(refused.status()).toBe(400);
  await finish(request, id);
});

test("Players creates records and generates balanced reusable teams from the selection", async ({
  page,
  request,
}) => {
  await page.goto("/players");
  await page.getByRole("button", { name: "Add player", exact: true }).click();
  const editor = page.getByRole("dialog");
  await editor.getByLabel("First name", { exact: true }).fill("E2E");
  await editor.getByLabel("Last name", { exact: true }).fill("Refactor");
  await editor
    .getByLabel("Display name", { exact: true })
    .fill("E2E Refactor Player");
  await editor
    .getByRole("button", { name: "Save player", exact: true })
    .click();
  await expect(editor).toHaveCount(0);
  await page
    .getByRole("checkbox", { name: "Select all players", exact: true })
    .check();
  await page.getByRole("button", { name: "Teams", exact: true }).click();
  const teamModal = page.getByRole("dialog", { name: "Teams", exact: true });
  await teamModal.getByLabel("Number of random teams").fill("3");
  const created = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/teams/random") && r.request().method() === "POST",
  );
  await teamModal
    .getByRole("button", { name: "Generate random teams", exact: true })
    .click();
  const teams = await (await created).json();
  expect(teams).toHaveLength(3);
  const saved = await (await request.get("/api/teams")).json();
  const groups = saved.filter((t: any) =>
    teams.some((v: any) => v.id === t.id),
  );
  const members = groups.flatMap((t: any) =>
    t.members.map((m: any) => m.playerId),
  );
  expect(new Set(members).size).toBe(members.length);
  expect(
    Math.max(...groups.map((t: any) => t.members.length)) -
      Math.min(...groups.map((t: any) => t.members.length)),
  ).toBeLessThanOrEqual(1);
  await teamModal
    .getByRole("textbox", { name: "Search teams or members", exact: true })
    .fill(teams[0].name);
  await expect(
    teamModal.getByRole("heading", { name: teams[0].name, exact: true }),
  ).toBeVisible();
});

test("manual team assignment and keyboard dialog recovery stay usable", async ({
  page,
  request,
}) => {
  const players = (await (await request.get("/api/players?limit=2")).json())
    .items;
  await page.goto("/games/family-feud/setup");
  await page
    .getByRole("button", { name: "Edit participants", exact: true })
    .click();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  for (const p of players)
    await page
      .getByRole("checkbox", { name: p.displayName, exact: true })
      .check();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Team assignment", exact: true })
    .selectOption("manual");
  await page
    .getByRole("button", { name: "Assign players", exact: true })
    .click();
  for (const [i, p] of players.entries())
    await page
      .getByRole("combobox", { name: p.displayName, exact: true })
      .selectOption({ label: i ? "Team B" : "Team A" });
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page).toHaveURL(/\/play\//);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  const s = await (await request.get(`/api/sessions/${id}`)).json();
  expect(s.state.targets.map((t: any) => t.members.length)).toEqual([1, 1]);
  await finish(request, id);
  await page.goto("/players");
  await page.getByRole("button", { name: "Teams", exact: true }).click();
  const teams = page.getByRole("dialog", { name: "Teams", exact: true });
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toHaveCount(0);
  await teams.getByRole("button", { name: "Create team", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Create team", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Create team", exact: true }),
  ).toHaveCount(0);
  await expect(teams).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(teams).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Teams", exact: true }),
  ).toBeFocused();
});

test("Events creates and edits an optional event from one dialog", async ({
  page,
}) => {
  await page.goto("/events");
  await page.getByRole("button", { name: "Create event", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Create event", exact: true });
  await form
    .getByRole("textbox", { name: "Event name", exact: true })
    .fill("E2E simple event");
  await form.getByRole("button", { name: "Save event", exact: true }).click();
  await expect(form).toHaveCount(0);
  const card = page.locator(".event-card").filter({
    has: page.getByRole("heading", { name: "E2E simple event", exact: true }),
  });
  await expect(
    card.getByRole("link", { name: "Play", exact: true }),
  ).toHaveCount(8);
  await card.getByRole("button", { name: "Edit event", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Edit event", exact: true });
  await editor
    .getByRole("textbox", { name: "Event name", exact: true })
    .fill("E2E edited event");
  await editor.getByRole("button", { name: "Save event", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "E2E edited event", exact: true }),
  ).toBeVisible();
});

test("Resources manages categories, questions, reference-only packs, and local media", async ({
  page,
  request,
}) => {
  await page.goto("/resources");
  await page
    .getByRole("button", { name: "Manage categories", exact: true })
    .click();
  const categories = page.getByRole("dialog", {
    name: "Manage categories",
    exact: true,
  });
  await categories
    .getByRole("textbox", { name: "Category name", exact: true })
    .fill("E2E refactor category");
  await categories
    .getByRole("button", { name: "Add category", exact: true })
    .click();
  await expect(
    categories.getByText("E2E refactor category", { exact: true }),
  ).toBeVisible();
  await categories.getByRole("button", { name: "Close dialog" }).click();
  await page
    .getByRole("button", { name: "Create question", exact: true })
    .click();
  const editor = page.getByRole("dialog", {
    name: "Create question",
    exact: true,
  });
  await editor
    .getByLabel("Game type", { exact: true })
    .selectOption("pinoy-henyo");
  await editor
    .getByLabel("Category", { exact: true })
    .selectOption({ label: "E2E refactor category" });
  await editor
    .getByLabel("Secret word", { exact: true })
    .fill("E2E refactor question");
  await editor
    .getByRole("button", { name: "Save question", exact: true })
    .click();
  await expect(editor).toHaveCount(0);
  await page
    .getByLabel("Question category", { exact: true })
    .selectOption({ label: "E2E refactor category" });
  await expect(
    page.getByRole("cell", { name: /E2E refactor question/ }),
  ).toBeVisible();
  const questions = await (
    await request.get("/api/questions?search=E2E%20refactor%20question")
  ).json();
  await page.getByRole("link", { name: "Question Packs", exact: true }).click();
  await page.getByRole("button", { name: "Create pack", exact: true }).click();
  const pack = page.getByRole("dialog");
  await pack.getByLabel("Pack name", { exact: true }).fill("E2E refactor pack");
  await pack
    .getByRole("checkbox", { name: "E2E refactor question", exact: true })
    .check();
  await pack.getByRole("button", { name: "Save pack", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "E2E refactor pack", exact: true }),
  ).toBeVisible();
  const packs = await (await request.get("/api/question-packs")).json();
  expect(
    packs.find((p: any) => p.name === "E2E refactor pack").items[0].questionId,
  ).toBe(questions[0].id);
  expect(
    await (
      await request.get("/api/questions?search=E2E%20refactor%20question")
    ).json(),
  ).toHaveLength(1);
  await page.getByRole("link", { name: "Media", exact: true }).click();
  const upload = page.waitForResponse(
    (r) => r.url().endsWith("/api/media") && r.request().method() === "POST",
  );
  await page.locator('input[type="file"]').setInputFiles({
    name: "E2E local audio.wav",
    mimeType: "audio/wav",
    buffer: readFileSync("apps/web/public/sounds/chime.wav"),
  });
  const response = await upload;
  expect(response.ok()).toBe(true);
  const [asset] = await response.json();
  await page
    .getByRole("button", { name: `Preview ${asset.name}`, exact: true })
    .click();
  await expect
    .poll(() =>
      page.locator("audio").evaluate((el: HTMLAudioElement) => el.readyState),
    )
    .toBeGreaterThan(0);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close dialog" })
    .click();
  const mediaCard = page.locator(".media-card").filter({ hasText: asset.name });
  await mediaCard
    .getByRole("button", { name: "Edit media", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("name", { exact: true })
    .fill("E2E renamed local audio");
  await page
    .getByRole("button", { name: "Save media settings", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "E2E renamed local audio", exact: true }),
  ).toBeVisible();
});

test("all primary screens fit mobile, tablet and laptop without internet resources", async ({
  page,
  context,
}) => {
  const external: string[] = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
      external.push(url.href);
      return route.abort();
    }
    return route.continue();
  });
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const url of [
      "/home",
      "/games",
      "/players",
      "/events",
      "/resources",
      "/resources?tab=packs",
      "/resources?tab=media",
      "/results",
      "/settings",
      "/games/pinoy-henyo/setup",
    ]) {
      await page.goto(url);
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator(".loading")).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        `${url} at ${width}`,
      ).toBe(true);
    }
  }
  expect(external).toEqual([]);
});
