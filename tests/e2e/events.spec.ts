import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { mkdirSync } from "node:fs";
import { gameIds, registry } from "../../packages/shared/src";

async function fixture(request: APIRequestContext, name: string) {
  const players = (await (await request.get("/api/players?limit=3")).json())
    .items;
  const archived = await (
    await request.post("/api/players", {
      data: {
        firstName: "E2E",
        lastName: "Archived",
        displayName: `${name} archived player`,
        archived: true,
      },
    })
  ).json();
  const response = await request.post("/api/events", {
    data: {
      name,
      date: "2026-12-12T09:00:00.000Z",
      venue: "Original hall",
      description: "Keep these event details",
      theme: "christmas",
      status: "active",
      players: [
        ...players.map((p: any, i: number) => ({
          playerId: p.id,
          excluded: i === 2,
        })),
        { playerId: archived.id, excluded: false },
      ],
      lineup: gameIds.map((gameId, i) => ({
        gameId,
        eventPoints: (i + 1) * 10,
      })),
    },
  });
  expect(response.ok()).toBe(true);
  return { event: await response.json(), players, archived };
}
async function edit(page: Page, name: string) {
  await page.goto("/events");
  await page
    .locator(".event-card")
    .filter({
      has: page.getByRole("heading", { name, exact: true }),
    })
    .getByRole("button", { name: "Edit event", exact: true })
    .click();
  return page.getByRole("dialog", { name: "Edit event", exact: true });
}

test("event drag ordering, points, exclusions and optional details persist without losing archived participants", async ({
  page,
  request,
}) => {
  const { event, players, archived } = await fixture(
    request,
    "E2E sortable event",
  );
  const editor = await edit(page, event.name);
  await expect(
    editor.getByRole("button", { name: "Move up", exact: true }),
  ).toHaveCount(0);
  const items = editor.locator(".event-lineup-item");
  const handle = editor.getByRole("button", {
    name: "Reorder Family Feud",
    exact: true,
  });
  const start = (await handle.boundingBox())!,
    target = (await items.nth(2).boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    start.x + start.width / 2,
    target.y + target.height / 2 + 5,
    { steps: 20 },
  );
  await page.mouse.up();
  await expect(items.nth(2)).toHaveAttribute("data-game-id", "family-feud");
  await handle.focus();
  await page.keyboard.press("ArrowUp");
  await expect(items.nth(1)).toHaveAttribute("data-game-id", "family-feud");
  await expect(editor.getByRole("status")).toContainText("position 2 of 8");
  await editor
    .getByRole("spinbutton", { name: "Family Feud event points", exact: true })
    .fill("42");
  await editor
    .getByRole("button", { name: "Remove Flip Card Challenge", exact: true })
    .click();
  await editor
    .getByRole("combobox", { name: "Add a game", exact: true })
    .selectOption("flip-card-challenge");
  await expect(
    editor.getByRole("spinbutton", {
      name: "Flip Card Challenge event points",
      exact: true,
    }),
  ).toHaveValue("80");
  await editor
    .getByRole("textbox", { name: "Search participants", exact: true })
    .fill(players[2].displayName);
  await editor
    .getByRole("checkbox", { name: new RegExp(players[2].displayName) })
    .check();
  await editor
    .getByRole("button", { name: "Event details", exact: true })
    .click();
  const details = page.getByRole("dialog", {
    name: "Event details",
    exact: true,
  });
  await expect(details.getByLabel("Description", { exact: true })).toHaveValue(
    "Keep these event details",
  );
  await details.getByLabel("Venue", { exact: true }).fill("Updated hall");
  await details.getByRole("button", { name: "Done", exact: true }).click();
  await expect(
    editor.getByRole("button", { name: "Event details", exact: true }),
  ).toBeFocused();
  await editor.getByRole("button", { name: "Save event", exact: true }).click();
  await expect(editor).toHaveCount(0);
  const saved = (await (await request.get("/api/events")).json()).find(
    (e: any) => e.id === event.id,
  );
  expect(saved.lineup.map((g: any) => g.gameId)).toEqual([
    gameIds[1],
    gameIds[0],
    ...gameIds.slice(2),
  ]);
  expect(
    saved.lineup.find((g: any) => g.gameId === "family-feud").eventPoints,
  ).toBe(42);
  expect(
    saved.players.find((p: any) => p.playerId === players[2].id).excluded,
  ).toBe(false);
  expect(
    saved.players.find((p: any) => p.playerId === archived.id).excluded,
  ).toBe(false);
  expect(saved.venue).toBe("Updated hall");
  expect(saved.theme).toBe("christmas");
  expect(saved.date).toBe(event.date);
  const reopened = await edit(page, event.name);
  await expect(reopened.locator(".event-lineup-item").nth(1)).toHaveAttribute(
    "data-game-id",
    "family-feud",
  );
});

test("event editor keeps its controls inside the frame on short desktop and mobile screens", async ({
  page,
  request,
}) => {
  const { event } = await fixture(request, "E2E event frame");
  mkdirSync("docs/screenshots", { recursive: true });
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [768, 900],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    const editor = await edit(page, event.name);
    await expect(
      editor.getByLabel("Event name", { exact: true }),
    ).toBeInViewport();
    await expect(
      editor.getByRole("button", { name: "Save event", exact: true }),
    ).toBeInViewport();
    if (width <= 760) {
      await expect(
        editor.getByRole("textbox", {
          name: "Search participants",
          exact: true,
        }),
      ).toBeInViewport();
      await editor.getByRole("tab", { name: /^Game lineup/ }).click();
    } else {
      await expect(editor.locator(".event-participants")).toBeInViewport();
      await expect(editor.locator(".event-games")).toBeInViewport();
      if (width >= 1280) {
        for (const gameId of gameIds)
          await expect(
            editor.getByRole("button", {
              name: `Reorder ${registry[gameId].title}`,
              exact: true,
            }),
          ).toBeInViewport({ ratio: 1 });
      }
    }
    expect(
      await editor
        .locator(".modal-content")
        .evaluate((el) => el.scrollHeight <= el.clientHeight),
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `docs/screenshots/event-editor-${width}.png`,
      animations: "disabled",
    });
    // Cancel discards the draft, including edits made in Event details.
    await editor
      .getByLabel("Event name", { exact: true })
      .fill("Unsaved draft");
    await editor.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(editor).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: event.name, exact: true }),
    ).toBeVisible();
  }
});
