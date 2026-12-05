import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
test("player creation supports inline department and branch creation and filtering", async ({
  page,
  request,
}) => {
  await page.goto("/players");
  await page.getByRole("button", { name: "Add player", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Add player", exact: true });
  await form.getByLabel("First name", { exact: true }).fill("E2E");
  await form.getByLabel("Last name", { exact: true }).fill("Branch");
  await form
    .getByLabel("Display name", { exact: true })
    .fill("E2E Branch Player");
  await form
    .getByRole("button", { name: "New department", exact: true })
    .click();
  await form
    .getByRole("textbox", { name: "New department name", exact: true })
    .fill("E2E Support");
  await form.getByRole("button", { name: "Add", exact: true }).click();
  await expect(
    form.getByLabel("Department", { exact: true }).locator("option:checked"),
  ).toHaveText("E2E Support");
  await form.getByRole("button", { name: "New branch", exact: true }).click();
  await form
    .getByRole("textbox", { name: "New branch name", exact: true })
    .fill("E2E Manila");
  await form.getByRole("button", { name: "Add", exact: true }).click();
  await expect(
    form.getByLabel("Branch", { exact: true }).locator("option:checked"),
  ).toHaveText("E2E Manila");
  mkdirSync("docs/screenshots", { recursive: true });
  await page.screenshot({
    path: "docs/screenshots/player-editor.png",
    animations: "disabled",
  });
  await form.getByRole("button", { name: "Save player", exact: true }).click();
  await expect(form).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "Branch", exact: true })
    .selectOption({ label: "E2E Manila" });
  const row = page.getByRole("row").filter({ hasText: "E2E Branch Player" });
  await expect(row).toContainText("E2E Support");
  const saved = (
    await (
      await request.get("/api/players?search=E2E%20Branch%20Player")
    ).json()
  ).items[0];
  expect(saved.branch.name).toBe("E2E Manila");
  expect(saved.department.name).toBe("E2E Support");
  await row
    .getByRole("button", { name: "Edit E2E Branch Player", exact: true })
    .click();
  await expect(
    page.getByRole("dialog").getByLabel("Branch", { exact: true }),
  ).toHaveValue(saved.branchId);
});

test("Players paginates, keeps cross-page selection, resets filters and exports all matching rows", async ({
  page,
}) => {
  await page.goto("/players");
  await expect(page.locator(".player-roster tbody tr")).toHaveCount(10);
  await page
    .getByRole("checkbox", { name: "Select all players", exact: true })
    .check();
  await expect(page.getByText("10 selected", { exact: true })).toBeVisible();
  const pager = page.getByRole("navigation", {
    name: "Players pagination",
    exact: true,
  });
  await pager.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(pager).toContainText("Page 2 of");
  const box = page.locator("tbody input[type=checkbox]").first();
  const name = await box.getAttribute("aria-label");
  await box.check();
  await pager
    .getByRole("button", { name: "Previous page", exact: true })
    .click();
  await expect(
    page.getByRole("checkbox", { name: "Select all players", exact: true }),
  ).toBeChecked();
  await pager.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: name!, exact: true }),
  ).toBeChecked();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const file = await downloadPromise;
  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const lines = Buffer.concat(chunks).toString("utf8").trim().split("\r\n");
  expect(lines.length).toBeGreaterThan(11);
  expect(lines[0]).toContain('"branch"');
  await page
    .getByRole("textbox", { name: "Search players…", exact: true })
    .fill("Mika Santos");
  await expect(pager).toContainText("Page 1 of 1");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page
    .getByRole("textbox", { name: "Search players…", exact: true })
    .fill("");
  await page
    .getByRole("combobox", { name: "Rows per page", exact: true })
    .selectOption("25");
  await expect(page.locator("tbody tr")).toHaveCount(21);
  await page.reload();
  await expect(page.locator("tbody tr")).toHaveCount(10);
  await page.screenshot({
    path: "docs/screenshots/players.png",
    fullPage: true,
    animations: "disabled",
  });
});

test("archive and restore use styled dialogs and retain player records", async ({
  page,
  request,
}) => {
  const player = await (
    await request.post("/api/players", {
      data: {
        firstName: "E2E",
        lastName: "Archive",
        displayName: "E2E Archive Player",
      },
    })
  ).json();
  const nativeDialogs: string[] = [];
  page.on("dialog", async (dialog) => {
    nativeDialogs.push(dialog.message());
    await dialog.dismiss();
  });
  await page.goto("/players");
  await page
    .getByRole("textbox", { name: "Search players…", exact: true })
    .fill(player.displayName);
  await page
    .getByRole("button", { name: "Archive player", exact: true })
    .click();
  const confirmation = page.getByRole("dialog", {
    name: "Archive player?",
    exact: true,
  });
  await expect(confirmation).toContainText(
    "past games, scores and team records",
  );
  await page.screenshot({
    path: "docs/screenshots/archive-player.png",
    animations: "disabled",
  });
  await confirmation
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  expect(
    (
      await (
        await request.get(
          `/api/players?search=${encodeURIComponent(player.displayName)}`,
        )
      ).json()
    ).total,
  ).toBe(1);
  await page
    .getByRole("button", { name: "Archive player", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Archive player?", exact: true })
    .getByRole("button", { name: "Archive player", exact: true })
    .click();
  await expect(
    page.getByText("No matching players", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Archived players", exact: true })
    .click();
  const archived = page.getByRole("dialog", {
    name: "Archived players",
    exact: true,
  });
  await archived
    .getByRole("textbox", { name: "Search archived players", exact: true })
    .fill(player.displayName);
  await archived
    .getByRole("button", { name: "Restore player", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Restore player?", exact: true })
    .getByRole("button", { name: "Restore player", exact: true })
    .click();
  await expect(
    archived.getByText("No archived players", { exact: true }),
  ).toBeVisible();
  expect(
    (
      await (
        await request.get(
          `/api/players?search=${encodeURIComponent(player.displayName)}`,
        )
      ).json()
    ).items[0].id,
  ).toBe(player.id);
  expect(nativeDialogs).toEqual([]);
});

test("player history shows scores and winners with pagination, filtering and themed scrolling", async ({
  page,
  request,
}) => {
  const player = (await (await request.get("/api/players?limit=1")).json())
    .items[0];
  const q = await (
    await request.post("/api/questions", {
      data: {
        gameId: "flip-card-challenge",
        text: "E2E history question",
        answers: [{ text: "Answer", rank: 1 }],
      },
    })
  ).json();
  for (let i = 0; i < 7; i++) {
    let s = await (
      await request.post("/api/sessions", {
        data: {
          gameId: "flip-card-challenge",
          playerIds: [player.id],
          questionIds: [q.id],
          config: { mode: "numbered" },
        },
      })
    ).json();
    for (const type of ["start", "end"])
      s = await (
        await request.post(`/api/sessions/${s.id}/commands`, {
          data: { id: crypto.randomUUID(), version: s.version, type },
        })
      ).json();
  }
  await page.goto("/players");
  await page
    .getByRole("textbox", { name: "Search players…", exact: true })
    .fill(player.displayName);
  await page.getByRole("button", { name: "History", exact: true }).click();
  const history = page.getByRole("dialog", {
    name: "Player history",
    exact: true,
  });
  await expect(history.locator(".history-entry")).toHaveCount(5);
  await expect(
    history.getByRole("navigation", { name: "Player history pagination" }),
  ).toBeInViewport();
  await expect(history.locator(".history-stats")).toContainText("Wins");
  await expect(history.locator(".history-entry").first()).toContainText(
    "Winner",
  );
  await history.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(
    history.getByRole("navigation", { name: "Player history pagination" }),
  ).toContainText("Page 2 of");
  await history
    .getByRole("textbox", { name: "Search games or events", exact: true })
    .fill("no matching event");
  await expect(
    history.getByText("No matching games", { exact: true }),
  ).toBeVisible();
  await history
    .getByRole("textbox", { name: "Search games or events", exact: true })
    .fill("");
  await expect(history.locator(".history-entry")).toHaveCount(5);
  await page.screenshot({
    path: "docs/screenshots/player-history.png",
    animations: "disabled",
  });
  expect(
    await history
      .locator(".modal-content")
      .evaluate((el) => getComputedStyle(el).scrollbarWidth),
  ).toBe("thin");
});

test("team and picker dialogs stay organized at laptop and mobile sizes", async ({
  page,
}) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/players?tool=teams");
    const teams = page.getByRole("dialog", { name: "Teams", exact: true });
    await expect(teams.locator(".team-row").first()).toBeVisible();
    await teams
      .locator(".team-roster")
      .first()
      .getByText("View members", { exact: true })
      .click();
    await expect(teams.locator(".team-roster").first()).toContainText(
      "Mika Santos",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `docs/screenshots/teams-${width}.png`,
      animations: "disabled",
    });
    await page.goto("/players?tool=picker");
    const picker = page.getByRole("dialog", {
      name: "Pick players",
      exact: true,
    });
    await expect(picker.locator(".check-list")).toBeVisible();
    expect(
      await picker
        .locator(".modal-content")
        .evaluate((el) => getComputedStyle(el).scrollbarWidth),
    ).toBe("thin");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `docs/screenshots/picker-${width}.png`,
      animations: "disabled",
    });
  }
});
