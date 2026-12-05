import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
test("host resource screens render without runtime errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1080 });
  const routes = [
    "/home",
    "/resources",
    "/resources?tab=packs",
    "/resources?tab=media",
    "/results",
    "/results?tab=leaderboard",
    "/results?tab=participation",
    "/settings",
    "/dashboard",
    "/games",
    "/players",
    "/teams",
    "/questions",
    "/question-packs",
    "/media",
    "/categories",
    "/events",
    "/history",
    "/leaderboard",
    "/reports/participation",
    "/settings/games",
    "/settings/display",
    "/settings/sound",
    "/settings/backup",
    "/settings/system",
    "/games/family-feud/configure",
    "/player-picker",
  ];
  for (const route of routes) {
    await page.goto(route);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.getByText("We couldn’t load this data.")).toHaveCount(0);
  }
  expect(errors).toEqual([]);
  mkdirSync("docs/screenshots", { recursive: true });
  await page.goto("/dashboard");
  await expect(page.getByText("Total players")).toBeVisible();
  await expect(page.locator(".game-card").last()).toHaveCSS("opacity", "1");
  await page.screenshot({
    path: "docs/screenshots/dashboard.png",
    fullPage: true,
  });
  await page.goto("/games");
  await expect(
    page.getByRole("heading", { name: "Games", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".game-card").last()).toHaveCSS("opacity", "1");
  await page.screenshot({
    path: "docs/screenshots/game-library.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Ready to play?" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(page.locator(".game-card").last()).toHaveCSS("opacity", "1");
  await page.screenshot({
    path: "docs/screenshots/dashboard-mobile.png",
    fullPage: true,
  });
});
test("random picker shares a saved result with projection", async ({
  page,
  context,
}) => {
  await page.goto("/player-picker");
  const picker = page.getByRole("dialog", {
    name: "Pick players",
    exact: true,
  });
  await picker.getByRole("button", { name: "Select all", exact: true }).click();
  await picker
    .getByRole("button", { name: "Pick players", exact: true })
    .click();
  await expect(page.locator(".picked-name")).toHaveCount(1);
  const name = await page.locator(".picked-name").textContent();
  const href = await page
    .getByRole("link", { name: "Open projection" })
    .getAttribute("href");
  const display = await context.newPage();
  await display.goto(href!);
  await expect(
    display.getByRole("heading", { name: name!, exact: true }),
  ).toBeVisible();
  await Promise.all([
    page.waitForResponse(
      (r) =>
        r.url().endsWith("/commands") &&
        r.request().postDataJSON()?.type === "picker-accept",
    ),
    page.getByRole("button", { name: "Accept", exact: true }).click(),
  ]);
  await page.reload();
  await expect(page.locator(".picked-name")).toHaveText(name!);
  await page.getByRole("button", { name: "Redraw", exact: true }).click();
  await expect(page.locator(".picked-name")).not.toHaveText(name!);
  await display.close();
});
