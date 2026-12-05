import { expect, test, type APIRequestContext } from "@playwright/test";
import { mkdirSync } from "node:fs";

const systemDefaults = {
  applicationName: "GameHub",
  language: "English / Filipino",
  timerShortcut: "Space",
  revealShortcut: "r",
  correctShortcut: "c",
  nextShortcut: "n",
  pauseShortcut: "Escape",
};
const settings = async (request: APIRequestContext) =>
  (await request.get("/api/settings")).json();

test("General captures shortcuts, validates duplicates, discards drafts and preserves saved preferences", async ({
  page,
  request,
}) => {
  const before = await settings(request),
    original = before.system ?? systemDefaults;
  await request.put("/api/settings/system", {
    data: { ...original, organizerNote: "Keep this value" },
  });
  try {
    await page.goto("/settings");
    const save = page.getByRole("button", {
      name: "Save settings",
      exact: true,
    });
    await expect(save).toBeDisabled();
    await page
      .getByLabel("Application name", { exact: true })
      .fill("E2E Host Room");
    await page
      .getByRole("textbox", { name: "Timer shortcut", exact: true })
      .press("t");
    await page
      .getByRole("textbox", { name: "Reveal shortcut", exact: true })
      .press("t");
    await expect(page.getByRole("alert")).toContainText("different shortcut");
    await expect(save).toBeDisabled();
    await page
      .getByRole("textbox", { name: "Reveal shortcut", exact: true })
      .press("r");
    await expect(page.getByRole("alert")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Discard changes", exact: true })
      .click();
    await expect(
      page.getByLabel("Application name", { exact: true }),
    ).toHaveValue(original.applicationName);
    await page
      .getByLabel("Application name", { exact: true })
      .fill("E2E Host Room");
    await page
      .getByRole("textbox", { name: "Timer shortcut", exact: true })
      .press("t");
    await expect(save).toBeInViewport({ ratio: 1 });
    await save.click();
    await expect(page.getByRole("status")).toContainText("Settings saved");
    expect((await settings(request)).system).toMatchObject({
      applicationName: "E2E Host Room",
      timerShortcut: "t",
      organizerNote: "Keep this value",
    });
    await page.reload();
    await expect(
      page.getByLabel("Application name", { exact: true }),
    ).toHaveValue("E2E Host Room");
    await expect(
      page.getByRole("textbox", { name: "Timer shortcut", exact: true }),
    ).toHaveValue("t");
    await expect(page).toHaveTitle(/E2E Host Room/);
    await expect(save).toBeDisabled();
  } finally {
    await request.put("/api/settings/system", { data: original });
  }
});

test("Display previews themes and team names, saves preferences and changes host appearance", async ({
  page,
  request,
}) => {
  const before = await settings(request);
  try {
    await page.goto("/settings?tab=display");
    await page.getByRole("radio", { name: "Christmas", exact: true }).check();
    await page
      .getByRole("checkbox", { name: "Reduce animations", exact: true })
      .check();
    await page
      .getByRole("checkbox", { name: "Show team members", exact: true })
      .uncheck();
    await expect(page.locator(".settings-preview-stage")).toHaveClass(
      /christmas/,
    );
    await expect(page.locator(".settings-preview-teams small")).toHaveCount(0);
    await expect(page.locator(".settings-preview-motion")).toContainText(
      "Reduced animations",
    );
    await page.getByRole("button", { name: "Light", exact: true }).click();
    await expect(page.locator(".app")).toHaveClass(/light/);
    await page
      .getByRole("button", { name: "Save settings", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText("Settings saved");
    expect((await settings(request)).display).toMatchObject({
      theme: "christmas",
      reducedMotion: true,
      showTeamMembers: false,
    });
    await page.reload();
    await expect(
      page.getByRole("radio", { name: "Christmas", exact: true }),
    ).toBeChecked();
    await expect(page.locator(".app")).toHaveClass(/light/);
    mkdirSync("docs/screenshots", { recursive: true });
    await page.screenshot({
      path: "docs/screenshots/settings-display-light.png",
      fullPage: true,
      animations: "disabled",
    });
  } finally {
    await request.put("/api/settings/display", { data: before.display ?? {} });
  }
});

test("game defaults are searchable and edited values persist", async ({
  page,
  request,
}) => {
  const original = (await (await request.get("/api/games")).json()).find(
    (g: any) => g.id === "flip-card-challenge",
  );
  try {
    await page.goto("/settings?tab=games");
    await expect(page.locator(".settings-game-card")).toHaveCount(8);
    await page
      .getByRole("textbox", { name: "Search game defaults", exact: true })
      .fill("Flip Card");
    await expect(page.locator(".settings-game-card")).toHaveCount(1);
    await page
      .getByRole("button", { name: "Edit defaults", exact: true })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Flip Card Challenge · Defaults",
      exact: true,
    });
    await expect(dialog.locator(":scope > .modal-fixed-footer")).toBeInViewport(
      { ratio: 1 },
    );
    await dialog
      .getByLabel("Timer (seconds, 0 = off)", { exact: true })
      .fill("45");
    await dialog.getByLabel("Cards", { exact: true }).fill("6");
    await dialog
      .getByLabel("Points per correct answer", { exact: true })
      .fill("15");
    await dialog
      .getByRole("button", { name: "Save defaults", exact: true })
      .click();
    await expect(dialog).toHaveCount(0);
    const saved = (await (await request.get("/api/games")).json()).find(
      (g: any) => g.id === original.id,
    );
    expect(saved.settings).toMatchObject({ timer: 45, rounds: 6, points: 15 });
    await page.reload();
    const card = page.locator(".settings-game-card").filter({
      has: page.getByRole("heading", {
        name: "Flip Card Challenge",
        exact: true,
      }),
    });
    await expect(card).toContainText("45s");
    await card
      .getByRole("button", { name: "Edit defaults", exact: true })
      .click();
    await expect(dialog.getByLabel("Cards", { exact: true })).toHaveValue("6");
  } finally {
    await request.put(`/api/games/${original.id}`, { data: original.settings });
  }
});

test("backup history paginates and its create, check and restore controls remain clear", async ({
  page,
}) => {
  let copies = Array.from({ length: 23 }, (_, i) => ({
    name: `backup-settings-test-${i}`,
    createdAt: new Date(Date.now() - i * 60000).toISOString(),
    mediaCount: i,
  }));
  let creates = 0,
    checks = 0,
    restores = 0;
  await page.route("**/api/backups", (route) => {
    if (route.request().method() === "POST") {
      creates++;
      copies = [
        {
          name: "backup-settings-new-copy",
          createdAt: new Date(Date.now() + 60000).toISOString(),
          mediaCount: 5,
        },
        ...copies,
      ];
      return route.fulfill({ status: 201, json: copies[0] });
    }
    return route.fulfill({ json: copies });
  });
  await page.route("**/api/backups/*/validate", (route) => {
    checks++;
    return route.fulfill({ json: { valid: true } });
  });
  page.on("request", (r) => {
    if (r.url().endsWith("/restore")) restores++;
  });
  await page.goto("/settings?tab=backup");
  await expect(page.locator(".settings-backup-entry")).toHaveCount(10);
  await page
    .getByRole("button", { name: "Check backup", exact: true })
    .first()
    .click();
  await expect(page.locator(".settings-backup-entry").first()).toContainText(
    "Verified",
  );
  const pager = page.getByRole("navigation", {
    name: "Backup history pagination",
    exact: true,
  });
  await pager.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(pager).toContainText("Page 2 of 3");
  await page
    .getByRole("button", { name: "Create backup", exact: true })
    .click();
  await expect(pager).toContainText("Page 1 of 3");
  await expect(
    page.locator(".settings-backup-entry").first().locator("code"),
  ).toHaveText("backup-settings-new-copy");
  await page
    .getByRole("button", { name: "Restore", exact: true })
    .first()
    .click();
  const restore = page.getByRole("dialog", {
    name: "Restore backup?",
    exact: true,
  });
  await expect(
    restore.getByRole("button", { name: "Restore backup", exact: true }),
  ).toBeDisabled();
  await restore
    .getByLabel("Type RESTORE GAMEHUB to confirm", { exact: true })
    .fill("RESTORE GAMEHUB");
  await expect(
    restore.getByRole("button", { name: "Restore backup", exact: true }),
  ).toBeEnabled();
  await restore.getByRole("button", { name: "Cancel", exact: true }).click();
  expect({ creates, checks, restores }).toEqual({
    creates: 1,
    checks: 1,
    restores: 0,
  });
  await page
    .getByRole("textbox", { name: "Search backups", exact: true })
    .fill("backup-settings-test-9");
  await expect(page.locator(".settings-backup-entry")).toHaveCount(1);
});

test("all Settings sections fit desktop and mobile with visible save controls", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const before = await settings(request);
  // A generated local recording exercises long custom filenames without external assets.
  const samples = 4410,
    audio = Buffer.alloc(44 + samples * 2);
  audio.write("RIFF");
  audio.writeUInt32LE(audio.length - 8, 4);
  audio.write("WAVEfmt ", 8);
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(44100, 24);
  audio.writeUInt32LE(88200, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write("data", 36);
  audio.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++)
    audio.writeInt16LE(
      Math.round(Math.sin((i * 2 * Math.PI * 1046) / 44100) * 1000),
      44 + i * 2,
    );
  const upload = await request.post("/api/media", {
    multipart: {
      files: {
        name: "E2E custom correct answer sound with a long descriptive local filename.wav",
        mimeType: "audio/wav",
        buffer: audio,
      },
    },
  });
  expect(upload.ok()).toBe(true);
  const [asset] = await upload.json();
  await request.put("/api/settings/sound", {
    data: { ...before.sound, correctSoundId: asset.id },
  });
  await page.route("**/api/backups", (route) =>
    route.fulfill({
      json: [
        {
          name: "backup-settings-visual-copy",
          createdAt: new Date().toISOString(),
          mediaCount: 12,
        },
      ],
    }),
  );
  mkdirSync("docs/screenshots", { recursive: true });
  try {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const section of ["system", "games", "display", "sound", "backup"]) {
        await page.goto(`/settings?tab=${section}`);
        await expect(
          page.getByRole("heading", { name: "Settings", exact: true }),
        ).toBeVisible();
        await expect(page.locator(".loading")).toHaveCount(0);
        if (["system", "display", "sound"].includes(section))
          await expect(
            page.getByRole("button", { name: "Save settings", exact: true }),
          ).toBeDisabled();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: `docs/screenshots/settings-${section}-${width}.png`,
          fullPage: true,
          animations: "disabled",
        });
        if (["system", "display", "sound"].includes(section)) {
          if (section === "system")
            await page
              .getByLabel("Application name", { exact: true })
              .fill("Preview settings draft");
          else if (section === "display") {
            const toggle = page.getByRole("checkbox", {
              name: "Reduce animations",
              exact: true,
            });
            await toggle.setChecked(!(await toggle.isChecked()));
          } else {
            const volume = page.getByLabel("Sound effects volume", {
              exact: true,
            });
            await volume.fill(
              (await volume.inputValue()) === "0.41" ? "0.42" : "0.41",
            );
          }
          await expect(
            page.getByRole("button", { name: "Save settings", exact: true }),
          ).toBeInViewport({ ratio: 1 });
          await page
            .getByRole("button", { name: "Discard changes", exact: true })
            .click();
        }
      }
    }
    expect(errors).toEqual([]);
  } finally {
    await request.put("/api/settings/sound", { data: before.sound ?? {} });
  }
});
