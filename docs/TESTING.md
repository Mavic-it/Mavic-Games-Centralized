# Verification

## Commands

Run static checks, unit tests and the production build from the project root:

```powershell
bun run lint
bun run typecheck
bun run test
bun run build
bun run test:e2e:isolated
```

`test:e2e:isolated` creates a uniquely named temporary PostgreSQL database, applies the existing migrations there, seeds it, and serves the current frontend build on localhost:4100 with a separate directory under `storage/gamehub_test_*`. The configured PostgreSQL role needs database creation permission. Set `GAMEHUB_TEST_PORT` if 4100 is occupied. The script refuses an occupied port, stops its own server, and drops only the database it created after testing. Test media and backups remain in the isolated storage directory for inspection. Build the frontend before running it.

`bun run test:e2e` remains available for an explicitly selected development database. It creates test records and backups in the target instance; prefer the isolated command. Do not run the legacy cleanup script against an event database as a routine validation step.

The real-backup check retries only the API's explicit maintenance-busy response, which can occur during a timer scan. Other backup errors still fail immediately with the returned message.

## Verified on 5 December 2026

- ESLint and TypeScript pass.
- 59 Vitest tests pass across 14 files: all eight game modules, game-specific resource schemas, privacy, independent lyrics/title scoring, exact-once judgments, cutoff/timer transitions, Henyo roles/visibility, Feud multipliers/steal rules, sound preferences, balanced teams, player history summaries, media processing and backup integrity.
- Production frontend and API builds pass. Existing non-fatal warnings concern the large frontend bundle and upstream Zod annotations.
- The complete Playwright suite contains 60 cases against isolated PostgreSQL with Microsoft Edge and separate host/projection pages, including player management, modern editors/dialogs, resource/result pagination, Settings and all eight games.
- Results checks cover bounded 20-player rows, shared wins, complete CSV scores, full paginated/searchable standings, status/name/date filters, exclusions and desktop/mobile screenshots.
- Settings checks cover shortcut capture/duplicate validation, draft discard/save/reload, preservation of unknown preferences and sound references, display previews/appearance, persisted game defaults and backup history controls. Backup creation/checking in the UI test uses fixture responses; the API suite covers real archives. No restore is performed by these UI tests.
- Ten guided-game browser cases cover setup and host layouts for all eight games, question pagination/readiness and both saved-team dropdowns. They check persistent selections, event/manual team compatibility, slot names/colors, excluded members, shared-player reassignment, saved-template preservation, dialog frames, keyboard guards and round navigation staying below the question controls.
- The isolated runner restarts its server and verifies sound preferences and custom audio files still exist. This passed with custom recordings after the full suite.
- Desktop and mobile screenshots were regenerated and visually reviewed. Layout checks pass at 390, 768 and 1440px across primary pages, resource tabs and setup.
- All three migrations and the seed work in a fresh isolated database. The new Branch table and nullable Player.branchId migration also applied to the configured local database without changing existing player or game records.

Browser coverage includes:

- All seven navigation destinations and redirects from old resource, reporting, picker and settings URLs.
- All eight games: host/projection subscription, private answer filtering, scoring/reveals, refresh, idempotent commands, ending and result persistence.
- Quick-start setup without an event, player exclusion, custom random-team names, manual teams, pause/resume and final standings.
- Numbered setup sections, per-game guides and controller flow, compact scoreboards/roster dialogs, grouped game-specific actions and responsive navigation. Each game's setup and host screen has a screenshot at 390 and 1440px (`game-setup-<game>-<width>.png` and `game-host-<game>-<width>.png`). Saved-team dropdown screenshots are `setup-saved-teams-1440.png` and `setup-saved-teams-390.png`.
- Event roster restrictions and server-side refusal of outside participants.
- Player creation, selection, balanced reusable team generation, and nested keyboard dialog recovery.
- Inline department/branch creation, persisted branch filtering/editing, table pagination, selection across pages and export of all matching rows.
- Styled archive/cancel/restore dialogs, preservation of player IDs, paged history with scores/winners/search, themed scrollbars and responsive team/picker dialogs. Screenshots are saved as `players.png`, `player-editor.png`, `archive-player.png`, `player-history.png`, `teams-*.png` and `picker-*.png` under `docs/screenshots`.
- Event creation/editing and launching from the lineup.
- Pointer drag and keyboard event ordering, saved event points, participant exclusions, optional details and preservation of archived participants. Event editor screenshots at 390, 768, 1280 and 1440px confirm the fixed footer and bounded lists; all eight games fit at 1280×720. See `docs/screenshots/event-editor-*.png`.
- Category creation/filtering, question creation, reference-only packs, local media upload/reuse, preview and rename.
- Server question pagination and complete filtered JSON export; styled archive/restore with pack reference preservation; paginated pack library, selection across pages, drag/keyboard order and archived-question retention without copies. See `questions-paginated.png`, `archive-question.png` and `pack-editor-*.png` in `docs/screenshots`.
- Fixed dialog headers/actions on narrow and short screens across all eight question editors, players, teams, categories, media and game defaults. Screenshots for each game are named `question-editor-<game>.png`. Results pagination retains ranking offsets, filter resets and complete filtered exports from the loaded history.
- Application game confirmations preserve scores and suspend host keyboard shortcuts while open. The backup restore UI requires the exact confirmation phrase; its UI-only test uses a fixture backup listing and cancels without sending a restore request. The existing API test separately validates real backup archives.
- Results screenshots cover all three sections at 390 and 1440px (`results-<section>-<width>.png`) and the complete standings dialog (`result-standings*.png`). Details pagination and actions remain within the modal frame; the main history preview never renders the entire roster in a row.
- Settings screenshots cover all five sections at 390 and 1440px (`settings-<section>-<width>.png`), including a generated local sound with a long filename. Save controls stay visible while editing, return to the document flow after saving/discarding, and no page overflows horizontally. Settings checks restore their original preferences/defaults in the isolated database.
- Saved random-draw recovery, accepting winners, preventing repeats and synchronization with projection.
- Valid and invalid uploads, range requests, actual projection audio playback, server timer expiration and backup validation.
- Blocking all non-loopback browser requests while loading primary screens; the app requests no internet resources.
- All eight dynamic question forms, contextual game selection, survey answer reordering/removal and shared frontend/backend validation.
- Preview seeking and Set Stop Time, recording-duration checks, actual lyrics cutoff, independent lyric/title scoring and reveals, continuation playback and duplicate-judgment refusal.
- Custom sound selection/test/reset, independent volumes, reference protection, synchronized correct/incorrect overlays, auto-dismissal, repeat suppression and host audio fallback.
- Generated local movie image/video clues, applicable host controls and actual video playback with external browser requests blocked.

A regression found during validation was corrected: playback setup now also runs when the projection's media element mounts after a screen transition, preserving an early play command. Shared dialogs hide their background from assistive technology, trap focus and restore focus; form controls have explicit labels.

Game-specific validation also corrected the playback start-position tolerance: each new media command now seeks to its configured server-relative position, so a nonzero start does not make a lyrics cutoff early. Missing lyrics remain private on incorrect answers and timer expiry. Additional reviewed screenshots show the two-field Flip Card editor, Sound & Feedback settings and correct-answer projection overlay.

## Limits

The interactive Browser connection was unavailable; the repository's Playwright suite and its screenshots provided browser verification. Physical HDMI projection, speakers, autoplay/fullscreen, room readability and operating-system startup with the internet disconnected still need an event rehearsal. Blocking external browser requests verifies local asset independence, not every network or hardware failure.

Full destructive restore, Docker deployment, maximum-size uploads, unusual codecs, long-event load and power-loss recovery were not retested in this refactor. Players, player history, the Questions table and the pack library use API pagination. Results tables paginate their loaded history of up to 500 sessions. Setup's question dialog paginates its loaded library of up to 1,000 questions, with a maximum of 100 selected per game. Team/picker/setup participant sources also request up to 1,000 entries; large-event history aggregation and these selectors need separate scaling work. Older records remain in PostgreSQL. No claim is made that every possible configuration or physical device has been tested.
