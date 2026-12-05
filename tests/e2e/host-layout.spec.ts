import { expect, test } from "@playwright/test";
import { registry } from "../../packages/shared/src";

test("Family Feud's live controls fit tablet and short laptop screens", async ({
  page,
  request,
}, testInfo) => {
  const [players, firstSurvey, secondSurvey] = await Promise.all([
    request.get("/api/players?limit=4"),
    request.get("/api/questions", {
      params: {
        gameId: "family-feud",
        search: "Name something people forget.",
        limit: 1,
      },
    }),
    request.get("/api/questions", {
      params: {
        gameId: "family-feud",
        search: "Name something you pack for a trip.",
        limit: 1,
      },
    }),
  ]);
  const response = await request.post("/api/sessions", {
    data: {
      gameId: "family-feud",
      playerIds: (await players.json()).items.map(
        (player: { id: string }) => player.id,
      ),
      questionIds: [
        (await firstSurvey.json()).items[0].id,
        (await secondSurvey.json()).items[0].id,
      ],
      randomTeams: 2,
      config: { mode: registry["family-feud"].modes[0], rounds: 2, timer: 30 },
    },
  });
  expect(response.ok(), await response.text()).toBe(true);
  const session = await response.json();
  await page.goto(`/play/${session.id}`);
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pause game", exact: true }),
  ).toBeVisible();

  const controls = {
    reveal: page.getByRole("button", { name: "Reveal", exact: true }).first(),
    strike: page.getByRole("button", { name: "Wrong / strike", exact: true }),
    play: page.getByRole("button", { name: "Play", exact: true }),
    timer: page.getByRole("button", { name: "Start", exact: true }),
    next: page.getByRole("button", { name: "Next question", exact: true }),
    activeTeam: page
      .getByRole("region", { name: "Scoreboard" })
      .getByRole("button", { pressed: true }),
    otherTeam: page
      .getByRole("region", { name: "Scoreboard" })
      .getByRole("button", { name: /^Team B,/, pressed: false }),
  };
  const measurements = [];
  for (const viewport of [
    { width: 768, height: 1024 },
    { width: 1024, height: 600 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => window.scrollTo(0, 0));
    const bottoms = await Promise.all(
      Object.entries(controls).map(async ([name, control]) => {
        const bounds = await control.boundingBox();
        return [name, Math.round(bounds!.y + bounds!.height)] as const;
      }),
    );
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const audioDock = await page.getByLabel("Mini audio player").boundingBox();
    const visibleBottom = Math.floor(
      Math.min(audioDock?.y ?? viewport.height, viewport.height),
    );
    measurements.push({ viewport, width, bottoms, visibleBottom });
    await page.screenshot({
      path: testInfo.outputPath(`host-${viewport.width}.png`),
    });
  }
  console.log(JSON.stringify(measurements));
  for (const { viewport, width, bottoms, visibleBottom } of measurements) {
    expect(width).toBeLessThanOrEqual(viewport.width);
    for (const [name, bottom] of bottoms)
      expect(
        bottom,
        `${name} at ${viewport.width}×${viewport.height}`,
      ).toBeLessThanOrEqual(visibleBottom);
  }

  await page.setViewportSize({ width: 1024, height: 600 });
  const sidebar = page.getByRole("button", { name: "Toggle sidebar" });
  await expect(sidebar).toHaveAttribute("aria-expanded", "false");
  await sidebar.press("Space");
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(sidebar).toHaveAttribute("aria-expanded", "false");
  await expect(sidebar).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Pause game", exact: true }),
  ).toBeVisible();

  await controls.otherTeam.click();
  await expect(controls.activeTeam).toHaveAccessibleName(/Team B/);
  await controls.next.click();
  await expect(page.getByText(/Question 2 of 2/)).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(sidebar).toHaveAttribute("aria-expanded", "true");
  const question = await page.locator(".question-control").boundingBox();
  const navigation = await page
    .getByRole("region", { name: "Round navigation" })
    .boundingBox();
  expect(navigation!.y).toBeGreaterThanOrEqual(question!.y + question!.height);
});
