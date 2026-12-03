# Verification

Run from the project root with the configured local PostgreSQL database:

```powershell
bun run lint
bun run typecheck
bun run test
bun run build
bun run test:e2e
```

Vitest covers public answer filtering, Henyo’s intentional exception, Feud tile privacy/strikes/steals/one-time award/undo, every game’s score flow, completed-card guards, timer pause/recovery, excluded players, balanced teams, unbiased selection structure, repeat winner prevention, per-game configuration validation and backup tamper detection.

Playwright uses installed Microsoft Edge and separate host/projection pages. It checks the actual PostgreSQL-backed application: direct dashboard opening, player listing, a full score/reveal/end flow for every game, socket connection, private answer omission, projection refresh, persisted scores, command replay idempotency, valid/invalid local uploads, player edits/archive, backup creation/validation, and refusal of an unconfirmed restore. Source recordings in tests are generated original chimes.

If Edge is unavailable, change `channel` in `playwright.config.ts` to an installed compatible browser or install Playwright Chromium and remove `channel`. The in-app browser connector was unavailable during implementation; Playwright tests are independent repository test automation.

Tests create clearly named E2E questions and sessions. Run `bunx tsx scripts/cleanup-test-data.ts` after tests to remove only recognized automated-test sessions/questions/players. It preserves demonstration/user records. Test backups are real local backups and are not silently deleted.

`GAMEHUB_TEST_URL` can point tests at a separately running local instance, e.g. `http://localhost:4100`. Test against an isolated development database for normal ongoing work. Verify real hardware projection/audio, codecs, large-file performance, browser autoplay and offline launch in a rehearsal. Destructive restore is intentionally not tested against the event database.
