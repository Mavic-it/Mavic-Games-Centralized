import {
  expect,
  test,
  type APIRequestContext,
  type Locator,
} from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { gameIds } from "../../packages/shared/src";

async function question(
  request: APIRequestContext,
  text: string,
  archived = false,
) {
  const result = await request.post("/api/questions", {
    data: {
      gameId: "flip-card-challenge",
      text,
      archived,
      answers: [{ text: "Answer", rank: 1 }],
    },
  });
  expect(result.ok()).toBe(true);
  return result.json();
}
async function footerInFrame(dialog: Locator) {
  await expect(dialog.locator(":scope > header")).toBeInViewport({ ratio: 1 });
  await expect(dialog.locator(":scope > .modal-fixed-footer")).toBeInViewport({
    ratio: 1,
  });
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
}

test("questions paginate on the server, reset on filters and export the entire matching library", async ({
  page,
  request,
}) => {
  const first = await (
    await request.get("/api/questions?page=1&limit=10")
  ).json();
  const second = await (
    await request.get("/api/questions?page=2&limit=10")
  ).json();
  expect(first.total).toBeGreaterThan(20);
  expect(first.items).toHaveLength(10);
  expect(second.items).toHaveLength(10);
  expect(
    new Set([...first.items, ...second.items].map((q: any) => q.id)).size,
  ).toBe(20);
  await page.goto("/resources");
  await expect(page.locator("tbody tr")).toHaveCount(10);
  const pager = page.getByRole("navigation", {
    name: "Questions pagination",
    exact: true,
  });
  await pager.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(pager).toContainText("Page 2 of");
  await page
    .getByRole("combobox", { name: "Game filter", exact: true })
    .selectOption("flip-card-challenge");
  await expect(pager).toContainText("Page 1 of");
  const filtered = await (
    await request.get(
      "/api/questions?gameId=flip-card-challenge&page=1&limit=10",
    )
  ).json();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const stream = await (await download).createReadStream(),
    buffers: Buffer[] = [];
  for await (const chunk of stream) buffers.push(Buffer.from(chunk));
  const exported = JSON.parse(Buffer.concat(buffers).toString("utf8"));
  expect(exported).toHaveLength(filtered.total);
  expect(exported.every((q: any) => q.gameId === "flip-card-challenge")).toBe(
    true,
  );
  await page
    .getByRole("combobox", { name: "Game filter", exact: true })
    .selectOption("");
  await page
    .getByRole("combobox", { name: "Rows per page", exact: true })
    .selectOption("25");
  await expect(page.locator("tbody tr")).toHaveCount(25);
  await page
    .getByRole("textbox", { name: "Search questions…", exact: true })
    .fill("no such resource 827194");
  await expect(
    page.getByText("No matching questions", { exact: true }),
  ).toBeVisible();
  await expect(pager).toContainText("0 results");
  await page
    .getByRole("textbox", { name: "Search questions…", exact: true })
    .fill("");
  await page
    .getByRole("combobox", { name: "Rows per page", exact: true })
    .selectOption("10");
  await expect(page.locator("tbody tr")).toHaveCount(10);
  mkdirSync("docs/screenshots", { recursive: true });
  await page.screenshot({
    path: "docs/screenshots/questions-paginated.png",
    fullPage: true,
  });
});

test("question archive and restore use application dialogs and preserve pack references", async ({
  page,
  request,
}) => {
  const q = await question(request, "E2E resource archive");
  const pack = await (
    await request.post("/api/question-packs", {
      data: { name: "E2E archive reference", questionIds: [q.id] },
    })
  ).json();
  const native: string[] = [];
  page.on("dialog", async (d) => {
    native.push(d.message());
    await d.dismiss();
  });
  await page.goto("/resources");
  await page
    .getByRole("textbox", { name: "Search questions…", exact: true })
    .fill(q.text);
  const archive = page.getByRole("button", {
    name: "Archive or restore question",
    exact: true,
  });
  await archive.click();
  let confirm = page.getByRole("dialog", {
    name: "Archive question?",
    exact: true,
  });
  await confirm.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: new RegExp(q.text) }),
  ).toBeVisible();
  await archive.click();
  confirm = page.getByRole("dialog", {
    name: "Archive question?",
    exact: true,
  });
  await footerInFrame(confirm);
  await page.screenshot({ path: "docs/screenshots/archive-question.png" });
  await confirm
    .getByRole("button", { name: "Archive question", exact: true })
    .click();
  await expect(
    page.getByText("No matching questions", { exact: true }),
  ).toBeVisible();
  const saved = (await (await request.get("/api/question-packs")).json()).find(
    (p: any) => p.id === pack.id,
  );
  expect(saved.items[0].questionId).toBe(q.id);
  expect(saved.items[0].question.archived).toBe(true);
  await page.getByRole("checkbox", { name: "Archived", exact: true }).check();
  await archive.click();
  await page
    .getByRole("dialog", { name: "Restore question?", exact: true })
    .getByRole("button", { name: "Restore question", exact: true })
    .click();
  await expect(
    page.getByText("No matching questions", { exact: true }),
  ).toBeVisible();
  expect(
    (
      await (
        await request.get(`/api/questions?search=${encodeURIComponent(q.text)}`)
      ).json()
    )[0].id,
  ).toBe(q.id);
  expect(native).toEqual([]);
});

test("pack library paginates, keeps selections, reorders with drag and keyboard, and retains archived questions", async ({
  page,
  request,
}) => {
  const qs = [];
  for (let i = 0; i < 4; i++)
    qs.push(await question(request, `E2E pack order ${i + 1}`, i === 3));
  const pack = await (
    await request.post("/api/question-packs", {
      data: {
        name: "E2E sortable pack",
        description: "Keep this description",
        questionIds: qs.map((q) => q.id),
      },
    })
  ).json();
  const count = (
    await (
      await request.get("/api/questions?archived=all&page=1&limit=1")
    ).json()
  ).total;
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/resources?tab=packs");
  const card = page.locator(".panel").filter({
    has: page.getByRole("heading", { name: pack.name, exact: true }),
  });
  await card.getByRole("button", { name: "Edit pack", exact: true }).click();
  const editor = page.getByRole("dialog", {
    name: "Build a question pack",
    exact: true,
  });
  await footerInFrame(editor);
  await expect(editor.locator(".pack-order-item")).toHaveCount(4);
  await expect(editor.locator(".pack-order-item").last()).toContainText(
    "Archived",
  );
  const firstExtra = editor
    .locator(".pack-question-list input:not(:checked)")
    .first();
  await firstExtra.check();
  const pager = editor.getByRole("navigation", {
    name: "Pack question library pagination",
    exact: true,
  });
  await pager.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(pager).toContainText("Page 2 of");
  await editor
    .locator(".pack-question-list input:not(:checked)")
    .first()
    .check();
  await expect(editor.locator(".pack-order-item")).toHaveCount(6);
  const handle = editor.getByRole("button", {
    name: `Reorder ${qs[0].text}`,
    exact: true,
  });
  const from = (await handle.boundingBox())!,
    to = (await editor.locator(".pack-order-item").nth(2).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, to.y + to.height / 2 + 5, {
    steps: 20,
  });
  await page.mouse.up();
  await expect(editor.locator(".pack-order-item").nth(2)).toContainText(
    qs[0].text,
  );
  await handle.focus();
  await page.keyboard.press("ArrowUp");
  await expect(editor.locator(".pack-order-item").nth(1)).toContainText(
    qs[0].text,
  );
  await expect
    .poll(() =>
      editor.locator(".pack-order-item").evaluateAll((items) =>
        items.every((el) => {
          const transform = getComputedStyle(el).transform;
          return (
            transform === "none" ||
            Math.abs(new DOMMatrixReadOnly(transform).m42) < 1
          );
        }),
      ),
    )
    .toBe(true);
  await page.screenshot({ path: "docs/screenshots/pack-editor-desktop.png" });
  await editor.getByRole("button", { name: "Save pack", exact: true }).click();
  await expect(editor).toHaveCount(0);
  const saved = (await (await request.get("/api/question-packs")).json()).find(
    (p: any) => p.id === pack.id,
  );
  expect(saved.items).toHaveLength(6);
  expect(saved.items.slice(0, 4).map((i: any) => i.questionId)).toEqual([
    qs[1].id,
    qs[0].id,
    qs[2].id,
    qs[3].id,
  ]);
  expect(saved.description).toBe("Keep this description");
  expect(
    (
      await (
        await request.get("/api/questions?archived=all&page=1&limit=1")
      ).json()
    ).total,
  ).toBe(count);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/resources?tab=packs");
  await card.getByRole("button", { name: "Edit pack", exact: true }).click();
  await footerInFrame(editor);
  await editor.getByRole("button", { name: /^Question order \(/ }).click();
  await expect(editor.locator(".pack-order-item").nth(1)).toContainText(
    qs[0].text,
  );
  await page.screenshot({ path: "docs/screenshots/pack-editor-mobile.png" });
});

test("game confirmations preserve scores and block host shortcuts while open", async ({
  page,
  request,
}) => {
  const q = await question(request, "E2E styled game confirmations");
  const player = (await (await request.get("/api/players?limit=1")).json())
    .items[0];
  let session = await (
    await request.post("/api/sessions", {
      data: {
        gameId: "flip-card-challenge",
        playerIds: [player.id],
        questionIds: [q.id],
        config: { mode: "numbered" },
      },
    })
  ).json();
  for (const [type, value] of [["start"], ["card", 0], ["correct"]])
    session = await (
      await request.post(`/api/sessions/${session.id}/commands`, {
        data: {
          id: crypto.randomUUID(),
          version: session.version,
          type,
          value,
        },
      })
    ).json();
  expect(session.state.targets[0].score).toBe(10);
  await page.goto(`/play/${session.id}`);
  await page
    .getByRole("button", { name: "Reset card board", exact: true })
    .click();
  const reset = page.getByRole("dialog", {
    name: "Reset card board?",
    exact: true,
  });
  await footerInFrame(reset);
  await reset.getByRole("button", { name: "Reset board", exact: true }).click();
  await expect(reset).toHaveCount(0);
  const after = await (await request.get(`/api/sessions/${session.id}`)).json();
  expect(after.state.outcomes).toEqual({});
  expect(after.state.targets[0].score).toBe(10);
  const commands: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/commands")) commands.push(r.postDataJSON().type);
  });
  await page.getByRole("button", { name: "End game", exact: true }).click();
  const end = page.getByRole("dialog", { name: "End game?", exact: true });
  await page.keyboard.press("c");
  await end.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(commands).toEqual([]);
  await page.getByRole("button", { name: "End game", exact: true }).click();
  await end.getByRole("button", { name: "End game", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Game complete", exact: true }),
  ).toBeVisible();
  expect(
    (await (await request.get(`/api/sessions/${session.id}`)).json()).state
      .targets[0].score,
  ).toBe(10);
});

test("all game editors and shared dialogs keep headers and actions within their frame", async ({
  page,
  request,
}) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: width === 1280 ? 720 : 844 });
    await page.goto("/resources");
    await page
      .getByRole("button", { name: "Create question", exact: true })
      .click();
    const editor = page.getByRole("dialog", {
      name: "Create question",
      exact: true,
    });
    for (const game of gameIds) {
      await editor.getByLabel("Game type", { exact: true }).selectOption(game);
      await footerInFrame(editor);
      await expect(
        editor.getByRole("button", { name: "Save question", exact: true }),
      ).toBeInViewport({ ratio: 1 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (width === 1280)
        await page.screenshot({
          path: `docs/screenshots/question-editor-${game}.png`,
        });
    }
    await editor.getByRole("button", { name: "Cancel", exact: true }).click();
    await page
      .getByRole("button", { name: "Manage categories", exact: true })
      .click();
    await footerInFrame(
      page.getByRole("dialog", { name: "Manage categories", exact: true }),
    );
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Close", exact: true })
      .click();
    await page.goto("/players");
    await page.getByRole("button", { name: "Add player", exact: true }).click();
    await footerInFrame(
      page.getByRole("dialog", { name: "Add player", exact: true }),
    );
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await page.getByRole("button", { name: "Teams", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Teams", exact: true })
      .getByRole("button", { name: "Create team", exact: true })
      .click();
    await footerInFrame(
      page.getByRole("dialog", { name: "Create team", exact: true }),
    );
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.goto("/settings?tab=games");
    await page
      .getByRole("button", { name: "Edit defaults", exact: true })
      .first()
      .click();
    await footerInFrame(page.getByRole("dialog"));
    await page.keyboard.press("Escape");
  }
  const upload = await request.post("/api/media", {
    multipart: {
      files: {
        name: "E2E dialog audio.wav",
        mimeType: "audio/wav",
        buffer: readFileSync("apps/web/public/sounds/chime.wav"),
      },
    },
  });
  expect(upload.ok()).toBe(true);
  const [asset] = await upload.json();
  await page.goto("/resources?tab=media");
  const card = page.locator(".media-card").filter({ hasText: asset.name });
  await card.getByRole("button", { name: "Edit media", exact: true }).click();
  await footerInFrame(
    page.getByRole("dialog", { name: "Media settings", exact: true }),
  );
});

test("backup restoration uses a typed application confirmation without restoring during the test", async ({
  page,
}) => {
  // This checks the UI gate; the existing API suite validates actual backup archives.
  await page.route("**/api/backups", (route) =>
    route.fulfill({
      json: [
        {
          name: "backup-e2e-confirmation",
          createdAt: new Date().toISOString(),
          mediaCount: 0,
        },
      ],
    }),
  );
  const restores: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/restore")) restores.push(r.url());
  });
  await page.goto("/settings?tab=backup");
  await page
    .getByRole("button", { name: "Restore", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Restore backup?",
    exact: true,
  });
  await footerInFrame(dialog);
  const submit = dialog.getByRole("button", {
    name: "Restore backup",
    exact: true,
  });
  await expect(submit).toBeDisabled();
  await dialog
    .getByLabel("Type RESTORE GAMEHUB to confirm", { exact: true })
    .fill("wrong phrase");
  await expect(submit).toBeDisabled();
  await dialog
    .getByLabel("Type RESTORE GAMEHUB to confirm", { exact: true })
    .fill("RESTORE GAMEHUB");
  await expect(submit).toBeEnabled();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(restores).toEqual([]);
});

test("Results paginates every table, keeps rank offsets and exports all matching rows", async ({
  page,
  request,
}) => {
  const q = await question(request, "E2E result pagination");
  const players = (await (await request.get("/api/players?limit=12")).json())
    .items;
  const event = await (
    await request.post("/api/events", {
      data: {
        name: "E2E paged results",
        date: new Date().toISOString(),
        players: players.map((p: any) => ({ playerId: p.id, excluded: false })),
      },
    })
  ).json();
  for (const player of players) {
    let s = await (
      await request.post("/api/sessions", {
        data: {
          gameId: "flip-card-challenge",
          eventId: event.id,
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
    expect(s.status).toBe("completed");
  }
  await page.goto("/results");
  await page
    .getByRole("combobox", { name: "Filter by event", exact: true })
    .selectOption(event.id);
  await expect(page.locator("tbody tr")).toHaveCount(10);
  let pager = page.getByRole("navigation", {
    name: "Game history pagination",
    exact: true,
  });
  await pager.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  const stream = await (await download).createReadStream(),
    chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(
    Buffer.concat(chunks).toString("utf8").trim().split("\r\n"),
  ).toHaveLength(13);
  await page.getByRole("link", { name: "Leaderboard", exact: true }).click();
  pager = page.getByRole("navigation", {
    name: "Leaderboard pagination",
    exact: true,
  });
  await expect(pager).toContainText("Page 1 of 2");
  await pager.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(
    page.locator("tbody tr").first().locator("td").first(),
  ).toHaveText("11");
  await page
    .getByRole("link", { name: "Player Statistics", exact: true })
    .click();
  pager = page.getByRole("navigation", {
    name: "Player statistics pagination",
    exact: true,
  });
  await expect(page.locator("tbody tr")).toHaveCount(10);
  await pager.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page
    .getByRole("textbox", { name: "Player or team filter", exact: true })
    .fill(players[0].displayName);
  await expect(pager).toContainText("Page 1 of 1");
});
