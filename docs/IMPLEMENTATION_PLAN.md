# GameHub implementation status

Updated 5 December 2026. The combined specification is [GAMEHUB_REQUIREMENTS.md](GAMEHUB_REQUIREMENTS.md); both supplied originals are preserved alongside it. The eight-game extension supersedes the original five-game list. The [simplification audit](SIMPLIFICATION.md) documents the seven-destination host interface and preserved data contracts. No authentication, cloud storage or external gameplay API was added.

## Implemented

- [x] Local-only Bun/TypeScript monorepo with React/Vite frontend, Express/Socket.IO API, shared Zod contracts, game engine and Prisma database package.
- [x] Dedicated PostgreSQL database, three additive migrations and repeatable seed: 20 players, four teams, one event, eight games, categories, packs and 82 sample questions/words.
- [x] Compact Home, searchable Games, seven-item navigation, consolidated Resources/Results/Settings, contextual player tools, light/dark modes, loading/error/empty states and keyboard-accessible dialogs.
- [x] Permanent players, inline department/branch creation and filtering, paginated roster, selection across pages, CSV/Excel import and complete filtered CSV export, styled archive/restore dialogs and paginated participation history with scores/wins.
- [x] Searchable paginated team templates with expandable rosters, names/colors/logos, searchable manual assignment, balanced random teams and duplicate/excluded-player validation.
- [x] Events, inclusion/exclusion, logos/themes, compact event editor with searchable participants, drag/keyboard game ordering, inline event points, fixed Save/Cancel controls and responsive tabs. Event points are saved into session snapshots.
- [x] Modern game-specific question sections with fixed actions and shared frontend/backend validation, alternatives, ranked surveys and answer points, categories, local question/reveal media, clip/lyrics timestamps, paginated table, archive/restore dialogs, complete filtered JSON export and preview.
- [x] Reusable packs with paginated searchable library, persistent draft selections, drag/keyboard ordering and preserved archived references; sequential/random selection without repeating questions in a session.
- [x] Disk-backed multi-file/drag-drop uploads, progress, magic-byte checks, streamed checksums/duplicates, unique filenames, metadata stripping and local FFmpeg codec normalization.
- [x] Audio/video/image preview, lazy thumbnails, categories/tags, edit/archive/delete-unused protection, storage counts, HTTP ranges, volume and timestamps.
- [x] Authoritative commands, optimistic versions, serializable score transactions, idempotency, undo, historical snapshots, Socket.IO rooms and reconnect snapshots.
- [x] Timestamp timers, pause/reset/adjust, question overrides, warnings, disabled timers, configurable expiration and paused restart recovery.
- [x] Separate projection window, fullscreen/audio preflight, connectivity/media readiness, gameplay/standby/scoreboard/winner/picker screens, signature/Christmas themes and reduced motion.
- [x] Public allowlist omits private answers, alternatives, filenames and identifying metadata. Henyo's audience-visible word is the intentional exception.
- [x] Projection audio, synchronized clips, live playback settings, upcoming-media preload, background music, original sound effects and emergency mute/pause.
- [x] Configurable shortcuts, separate title/artist/image reveals and server-side player/singer/team selection.
- [x] Random picker with shared countdown/wheel, individual/team draws, inclusion/exclusion, accept/redraw and optional repeat prevention.
- [x] Compact session history with two-score previews and full standings dialogs, overview cards, labeled filters/status/local date ranges, leaderboard and player win rates, shared-win summaries, correct ranking offsets and CSV export across all loaded matching rows.
- [x] Database/media/settings backups, SHA-256 manifests, validation, explicit restore confirmation, recovery backup and maintenance locking.
- [x] Windows setup/startup instructions, optional Docker PostgreSQL configuration and requested technical/user guides.

## Game modules

Each game has its own schema/definition, host component, projection component and schema test, with shared engine services.

| Game                      | Implemented mechanics                                                                                                                                       |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Family Feud               | Face-off/play/pass, ranked reveals, strikes, steal approval/rejection, round bank, multiplier, one-time award, reveal-all without extra points and undo     |
| Pinoy Henyo               | Host word, audience word during play, standby, categories, scoring/pass, timer carry across words and reset when switching teams                            |
| Name the Tune             | Local themes, clues, title/soundtrack/poster reveal, segments, timer and manual scoring                                                                     |
| Guess the Voice           | Original/impersonation labeling, mystery audio/video, clues, identity/picture reveal and scoring                                                            |
| Guess the Song Title      | Title/artist/both/introduction/instrumental modes, clips, separate reveals and scoring                                                                      |
| Sing It & Guess the Title | Lyrics completion, automatic song cutoff, answer timer, independent lyric/title scoring and reveals, continuation playback; legacy sessions remain readable |
| Guess the Movie           | Text/emoji/image/audio/video questions, playback, clues, title/poster reveal and scoring                                                                    |
| Flip Card Challenge       | Numbered/category/difficulty/random modes, ordered/shuffled cards, flips, completed-card guards, board/reset/undo and scoring                               |

## Verification

- [x] Prisma generate, migrations and seed ran against PostgreSQL 18.
- [x] TypeScript check and ESLint pass.
- [x] 59 Vitest tests pass: every game, game-specific schemas, lyrics/title scoring and privacy, cutoff/answer timers, Henyo roles, Feud rules, sound preferences, exclusions/teams, player history, media processing, reports and backups.
- [x] 42 Playwright cases pass: all eight game flows, dynamic forms, preview/stop capture, actual cutoff/continuation playback, feedback/sounds, duplicate suppression, navigation, quick setup, resource pagination and complete exports, pack ordering, events, player management, fixed dialog frames, styled confirmations/shortcut guards, picker and responsive layouts. A real isolated-server restart preserves custom sound settings and recordings.
- [x] Production frontend/backend build passes. Non-fatal warnings concern frontend chunk size and upstream Zod annotations.
- [x] Results has bounded large-roster rows, complete searchable/paginated standings and full exports. Desktop/mobile screenshots cover all three sections.
- [x] General/Display/Sound have saved/draft state and discard actions; shortcuts capture keys and validate duplicates, Display previews themes, game defaults are searchable, and backups have searchable paginated history. Existing preference keys/media references are retained. Desktop/mobile screenshots cover all five sections.
- [x] All eight games use numbered setup sections, readiness checks, focused selection dialogs and per-game guides. Host screens group questions, playback and judging, with compact scoreboards/rosters, timer and expandable tools. Manual assignment has separate saved-team dropdowns for every slot, preserving exclusions and preventing duplicate member assignment. Ten added browser cases cover these flows and 390/1440px layouts.
- [x] Recovery verification restored an unfinished session paused with time remaining. Duplicate-start verification confirms a second launch leaves the running game unchanged.
- [x] Desktop/narrow-screen screenshots reviewed; horizontal overflow check passes. See `docs/screenshots`.
- [x] Generated cache and `.env` excluded from Git. No credentials embedded in source.

## Remaining scope and verification limits

This is a working local implementation, not a blanket certification that every item in the broad original specification has been production-tested.

- [ ] Rehearse physical HDMI extended display, speakers, autoplay/fullscreen, room readability and operation with internet disconnected.
- [ ] Exercise full destructive restore in an isolated throwaway database and rehearse disk-failure recovery. Restore is implemented; automated checks validate archives/manifests and refuse unconfirmed restores without overwriting the event database.
- [ ] Exercise optional Docker setup. This installation uses the existing Windows PostgreSQL service.
- [ ] Expand very large-library performance beyond the paginated Players, Questions, pack library, history and team views. Setup questions now paginate the loaded library, which still has a cap of 1,000; participant sources have the same cap. Results paginates up to 500 loaded sessions. The UI targets local event-sized libraries.
- [ ] Administrative UI translation if needed. English/Filipino Unicode question content works; administrative UI is English. Analytics were intentionally kept simple.
- [ ] Stress-test maximum uploads, unusual codecs, large libraries, power loss and long events. Automated fixtures do not represent every recording or hardware failure.

Soundtrack/song/voice samples require licensed local uploads. Invented survey scores are labeled. Missing media is never presented as playable.

## Operating notes

The API is running at `http://localhost:4000` in the existing VS Code development terminal. Production artifacts are ready; stop the development API before `bun run start`. Startup acquires the port before recovering sessions, so a duplicate launch cannot pause an existing event.

Use `bun run test:e2e:isolated` after building to keep test records separate from event data. It removes only its own temporary database; isolated media and backups remain available for inspection. Picker sessions remain classified separately and excluded from game totals.
