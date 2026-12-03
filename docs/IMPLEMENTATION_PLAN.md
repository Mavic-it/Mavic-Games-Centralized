# GameHub implementation status

Updated 3 December 2026. The combined specification is [GAMEHUB_REQUIREMENTS.md](GAMEHUB_REQUIREMENTS.md); both supplied originals are preserved alongside it. The eight-game extension supersedes the original five-game list. No authentication, cloud storage or external gameplay API was added.

## Implemented

- [x] Local-only Bun/TypeScript monorepo with React/Vite frontend, Express/Socket.IO API, shared Zod contracts, game engine and Prisma database package.
- [x] Dedicated PostgreSQL database, two additive migrations and repeatable seed: 20 players, four teams, one event, eight games, categories, packs and 82 sample questions/words.
- [x] Dashboard using database records, searchable game library, bundled illustrations, responsive navigation, light/dark modes, loading/error/empty states and keyboard-accessible dialogs.
- [x] Permanent players, edit/archive/restore, profile images, department filtering, CSV/Excel import, CSV export, selection and participation history.
- [x] Team templates, names/colors/logos, accessible manual assignment, balanced random teams and duplicate/excluded-player validation.
- [x] Events, inclusion/exclusion, logos/themes, ordered game lineups and configurable event points saved into session snapshots.
- [x] Question bank, alternatives, rankings/survey values, clues, categories/difficulty, question/reveal media, per-question timers/segments, edit/duplicate/archive/restore, JSON import/export, preview and previous-use counts.
- [x] Ordered reusable packs; sequential/random selection without repeating questions in a session.
- [x] Disk-backed multi-file/drag-drop uploads, progress, magic-byte checks, streamed checksums/duplicates, unique filenames, metadata stripping and local FFmpeg codec normalization.
- [x] Audio/video/image preview, lazy thumbnails, categories/tags, edit/archive/delete-unused protection, storage counts, HTTP ranges, volume and timestamps.
- [x] Authoritative commands, optimistic versions, serializable score transactions, idempotency, undo, historical snapshots, Socket.IO rooms and reconnect snapshots.
- [x] Timestamp timers, pause/reset/adjust, question overrides, warnings, disabled timers, configurable expiration and paused restart recovery.
- [x] Separate projection window, fullscreen/audio preflight, connectivity/media readiness, gameplay/standby/scoreboard/winner/picker screens, signature/Christmas themes and reduced motion.
- [x] Public allowlist omits private answers, alternatives, filenames and identifying metadata. Henyo's audience-visible word is the intentional exception.
- [x] Projection audio, synchronized clips, live playback settings, upcoming-media preload, background music, original sound effects and emergency mute/pause.
- [x] Configurable shortcuts, separate title/artist/image reveals and server-side player/singer/team selection.
- [x] Random picker with shared countdown/wheel, individual/team draws, inclusion/exclusion, accept/redraw and optional repeat prevention.
- [x] History, leaderboards, snapshotted event points, participation, event/game/player/team/date filters and CSV export.
- [x] Database/media/settings backups, SHA-256 manifests, validation, explicit restore confirmation, recovery backup and maintenance locking.
- [x] Windows setup/startup instructions, optional Docker PostgreSQL configuration and requested technical/user guides.

## Game modules

Each game has its own schema/definition, host component, projection component and schema test, with shared engine services.

| Game                      | Implemented mechanics                                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Family Feud               | Face-off/play/pass, ranked reveals, strikes, steal approval/rejection, round bank, multiplier, one-time award, reveal-all without extra points and undo |
| Pinoy Henyo               | Host word, audience word during play, standby, categories, scoring/pass, timer carry across words and reset when switching teams                        |
| Name the Tune             | Local themes, clues, title/soundtrack/poster reveal, segments, timer and manual scoring                                                                 |
| Guess the Voice           | Original/impersonation labeling, mystery audio/video, clues, identity/picture reveal and scoring                                                        |
| Guess the Song Title      | Title/artist/both/introduction/instrumental modes, clips, separate reveals and scoring                                                                  |
| Sing It & Guess the Title | Singer selection, private title, sing/hum/instrumental/continue instructions, guessing target and manual validation                                     |
| Guess the Movie           | Text/emoji/image/audio/video questions, playback, clues, title/poster reveal and scoring                                                                |
| Flip Card Challenge       | Numbered/category/difficulty/random modes, ordered/shuffled cards, flips, completed-card guards, board/reset/undo and scoring                           |

## Verification

- [x] Prisma generate, migrations and seed ran against PostgreSQL 18.
- [x] TypeScript check and ESLint pass.
- [x] 37 Vitest tests pass: every game, privacy, scoring, exclusions/teams, timer expiration/recovery, separate reveals, media decoding/tag stripping, event points and backup tampering.
- [x] 13 Playwright tests pass with real PostgreSQL and separate host/projection pages: all eight game flows, public socket/API privacy, refresh, scores, duplicate scoring replay, actual audio playback, HTTP ranges, resource screens, picker synchronization, validation and real server timer expiration.
- [x] Production frontend/backend build passes. Non-fatal warnings concern frontend chunk size and upstream Zod annotations.
- [x] Recovery verification restored an unfinished session paused with time remaining. Duplicate-start verification confirms a second launch leaves the running game unchanged.
- [x] Desktop/narrow-screen screenshots reviewed; horizontal overflow check passes. See `docs/screenshots`.
- [x] Generated cache and `.env` excluded from Git. No credentials embedded in source.

## Remaining scope and verification limits

This is a working local implementation, not a blanket certification that every item in the broad original specification has been production-tested.

- [ ] Rehearse physical HDMI extended display, speakers, autoplay/fullscreen, room readability and operation with internet disconnected.
- [ ] Exercise full destructive restore in an isolated throwaway database and rehearse disk-failure recovery. Restore is implemented; automated checks validate archives/manifests and refuse unconfirmed restores without overwriting the event database.
- [ ] Exercise optional Docker setup. This installation uses the existing Windows PostgreSQL service.
- [ ] Expand non-player pagination and very large-library performance. Players have API pagination; questions and session lists have caps of 1,000 and 500. The UI targets local event-sized libraries.
- [ ] Extend visual analytics and administrative UI localization if desired. English/Filipino Unicode question content works; administrative UI is English.
- [ ] Stress-test maximum uploads, unusual codecs, large libraries, power loss and long events. Automated fixtures do not represent every recording or hardware failure.

Soundtrack/song/voice samples require licensed local uploads. Invented survey scores are labeled. Missing media is never presented as playable.

## Operating notes

The API is running at `http://localhost:4000` in the existing VS Code development terminal. Production artifacts are ready; stop the development API before `bun run start`. Startup acquires the port before recovering sessions, so a duplicate launch cannot pause an existing event.

Run `bunx tsx scripts/cleanup-test-data.ts` after tests to remove recognized E2E records while preserving seed/user records. Picker sessions are classified separately and excluded from game totals. Test-created backups remain available for inspection.
