import { expect, test, type APIRequestContext } from "@playwright/test";
import { mkdirSync } from "node:fs";

async function fixture(request: APIRequestContext, name: string) {
  const players = (await (await request.get("/api/players?limit=20")).json())
    .items;
  const event = await (
    await request.post("/api/events", {
      data: {
        name,
        date: new Date().toISOString(),
        players: players.map((p: any) => ({ playerId: p.id, excluded: false })),
      },
    })
  ).json();
  const q = await (
    await request.post("/api/questions", {
      data: {
        gameId: "flip-card-challenge",
        text: `${name} question`,
        answers: [{ text: "Answer", rank: 1 }],
      },
    })
  ).json();
  async function create(excludedIds: string[] = []) {
    const response = await request.post("/api/sessions", {
      data: {
        gameId: "flip-card-challenge",
        eventId: event.id,
        playerIds: players.map((p: any) => p.id),
        excludedIds,
        questionIds: [q.id],
        config: { mode: "numbered" },
      },
    });
    expect(response.ok()).toBe(true);
    return response.json();
  }
  async function command(s: any, type: string, value?: string | number) {
    const response = await request.post(`/api/sessions/${s.id}/commands`, {
      data: { id: crypto.randomUUID(), version: s.version, type, value },
    });
    expect(response.ok()).toBe(true);
    return response.json();
  }
  let completed = await command(await create(), "start");
  const targetIds = completed.state.targets.slice(0, 2).map((t: any) => t.id);
  for (const id of targetIds) {
    completed = await command(completed, "active", id);
    completed = await command(completed, "score", 20);
  }
  completed = await command(completed, "end");
  const excluded = players[players.length - 1];
  let paused = await command(await create([excluded.id]), "start");
  paused = await command(paused, "pause");
  return { event, players, completed, paused, excluded };
}

test("large rosters use compact rows and full standings remain searchable and paginated", async ({
  page,
  request,
}) => {
  const { event, completed } = await fixture(request, "E2E compact results");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/results");
  await page
    .getByRole("combobox", { name: "Filter by event", exact: true })
    .selectOption(event.id);
  const rows = page.locator(".results-history-table tbody tr");
  await expect(rows).toHaveCount(2);
  for (const row of await rows.all()) {
    expect((await row.boundingBox())!.height).toBeLessThan(120);
    await expect(row.locator(".result-score-preview > div")).toHaveCount(2);
  }
  const done = rows.filter({ hasText: "Completed" });
  await expect(done).toContainText("Shared win");
  await expect(done).toContainText("2 joint winners");
  await expect(rows.filter({ hasText: "Paused" })).toContainText(
    "Awaiting result",
  );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  const stream = await (await download).createReadStream(),
    chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const exported = Buffer.concat(chunks).toString("utf8");
  for (const target of completed.state.targets)
    expect(exported).toContain(`${target.name}: ${target.score}`);
  await done
    .getByRole("button", {
      name: "View results for Flip Card Challenge",
      exact: true,
    })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Session results",
    exact: true,
  });
  await expect(dialog.locator(".session-standings-table tbody tr")).toHaveCount(
    10,
  );
  await expect(
    dialog.getByRole("navigation", {
      name: "Session standings pagination",
      exact: true,
    }),
  ).toBeInViewport({ ratio: 1 });
  await expect(
    dialog.locator(".session-standings-table tbody tr").first(),
  ).toContainText("Joint winner");
  await dialog
    .getByRole("navigation", {
      name: "Session standings pagination",
      exact: true,
    })
    .getByRole("button", { name: "Next page", exact: true })
    .click();
  await expect(
    dialog.getByRole("navigation", { name: "Session standings pagination" }),
  ).toContainText("Page 2 of 2");
  const last = completed.state.targets[19];
  await dialog
    .getByRole("textbox", { name: "Search standings", exact: true })
    .fill(last.name);
  await expect(dialog.locator(".session-standings-table tbody tr")).toHaveCount(
    1,
  );
  await expect(dialog.locator(".session-standings-table")).toContainText(
    String(last.score),
  );
  await expect(
    dialog.getByRole("button", { name: "Close", exact: true }),
  ).toBeInViewport();
  await expect(
    dialog.getByRole("link", { name: "View session", exact: true }),
  ).toHaveAttribute("href", `/play/${completed.id}`);
  await dialog
    .getByRole("textbox", { name: "Search standings", exact: true })
    .fill("");
  mkdirSync("docs/screenshots", { recursive: true });
  await page.screenshot({
    path: "docs/screenshots/result-standings.png",
    animations: "disabled",
  });
});

test("result status, date and name filters work across all three result sections", async ({
  page,
  request,
}) => {
  const { event, excluded } = await fixture(request, "E2E filtered results");
  await page.goto("/results");
  await page
    .getByRole("combobox", { name: "Filter by event", exact: true })
    .selectOption(event.id);
  await page
    .getByRole("combobox", { name: "Result status", exact: true })
    .selectOption("paused");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("Paused");
  await page
    .getByRole("combobox", { name: "Result status", exact: true })
    .selectOption("");
  await page
    .getByRole("link", { name: "Player Statistics", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Player or team filter", exact: true })
    .fill(excluded.displayName);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  const cells = page.locator("tbody tr").locator("td");
  await expect(cells.nth(1)).toHaveText("1");
  await expect(cells.last()).toHaveText("1");
  await page.getByRole("link", { name: "Leaderboard", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText(excluded.displayName);
  await page
    .getByRole("textbox", { name: "Player or team filter", exact: true })
    .fill("");
  await page.getByLabel("From date", { exact: true }).fill("2099-12-31");
  await page.getByLabel("To date", { exact: true }).fill("2099-01-01");
  await expect(page.getByRole("alert")).toContainText("end date");
  await expect(
    page.getByRole("button", { name: "Export CSV", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await expect(page.getByLabel("From date", { exact: true })).toHaveValue("");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("Results is organized on desktop and mobile without overflowing the page", async ({
  page,
  request,
}) => {
  const { event } = await fixture(request, "E2E responsive results");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const mode of ["history", "leaderboard", "participation"]) {
      await page.goto(`/results?tab=${mode}`);
      await page
        .getByRole("combobox", { name: "Filter by event", exact: true })
        .selectOption(event.id);
      await expect(page.locator("tbody tr").first()).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Results overview", exact: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `docs/screenshots/results-${mode}-${width}.png`,
        fullPage: true,
        animations: "disabled",
      });
      if (width === 390 && mode === "history") {
        await page
          .getByRole("button", {
            name: "View results for Flip Card Challenge",
            exact: true,
          })
          .first()
          .click();
        const dialog = page.getByRole("dialog", {
          name: "Session results",
          exact: true,
        });
        await expect(
          dialog.locator(":scope > .modal-fixed-footer"),
        ).toBeInViewport({ ratio: 1 });
        expect(
          await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
        ).toBe(true);
        await page.screenshot({
          path: "docs/screenshots/result-standings-mobile.png",
          animations: "disabled",
        });
      }
    }
  }
});
