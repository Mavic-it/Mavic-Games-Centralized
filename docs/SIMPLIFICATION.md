# GameHub simplification

## Audit and boundaries

The existing application is a TypeScript monorepo with React/Vite, Express, Socket.IO, Prisma/PostgreSQL, eight independent game modules, a shared command engine, and local media storage. The original sidebar exposed 19 links in four groups. Game cards duplicated Configure and Play; the dashboard repeated resource shortcuts, historical tables, storage metrics and a promotional banner. Players, team templates and random draws were separate destinations, as were resources, reports and five settings sections.

Dependency tracing identified `main.tsx` as the sole consumer of the two page export barrels and the standalone Live Sessions page. Those three files were removed after switching routing to direct feature imports. No game module, database table, migration, media file or package dependency was removed. Existing dependencies still have consumers; none were removed speculatively.

The server remains the authority for eligibility, random selection, timers, scores, session snapshots, history and projection filtering. The new random-team action reuses the existing balanced-team function. No cloud services, authentication or external assets were added.

## Navigation

| Destination    | Contents                                                                                        |
| -------------- | ----------------------------------------------------------------------------------------------- |
| Home           | Start a Game, player/game counts, nearest future event, latest unfinished game, all eight games |
| Games          | Searchable game cards, each with one Play action                                                |
| Players        | Masterlist, selection, team and random-picker dialogs                                           |
| Events         | Optional participants and ordered game lineup with Play actions                                 |
| Game Resources | Questions, Question Packs and Media tabs; category dialog                                       |
| Results        | Game History, Leaderboard and Player Statistics tabs                                            |
| Settings       | General, Game defaults, Display, Sound and Backup & restore tabs                                |

Legacy bookmarks redirect into these destinations. `/play/:sessionId` and `/display/:sessionId` remain contextual session routes. Old `/games/:gameId/configure` links remain supported; new links use `/games/:gameId/setup`.

## Workflow changes

- Play opens one setup screen with searchable participants, explicit exclusion, individual/team competition, manual/random assignment, custom names, rounds, timer and question packs. Advanced options and individual question selection are collapsed.
- Start game creates and starts the session, then opens its controller. If the start command fails after creation, the saved ready session opens for recovery.
- Setup initializes defaults once, so resource refreshes do not overwrite edits. Event setup uses only its roster, and event exclusions remain enforced by the API.
- Random teams retain custom names and colors. Players can also generate reusable balanced team templates from their current selection.
- Questions default to usable media assignments. Missing-media selections show a clear explanation. No copied questions or media are created by pack selection.
- The controller hides irrelevant playback, timer, clue and artist controls. Duplicate reveal, standby and standings controls were removed. Completion shows final standings and a Results link.
- Player/question archival asks for confirmation. Existing historical snapshots remain unchanged. Editing events preserves archived participants who are absent from the active masterlist.

## Shared code and UI

Existing Button, PageTitle, Modal, Field, SearchBox, CheckList, Badge, Empty, Timer, MediaOptions, game controls and host/projection registries were retained. PageTitle supports section headings for embedded tools. A small SectionTabs component serves resources/results/settings; PlayerSelector handles setup search, selection and exclusions. GameCard and GameArt are shared by Home and Games. Retired banner, sidebar decoration, card artwork and dashboard CSS selectors were removed. Host typography, focus visibility and responsive forms were improved.

## Data and compatibility

No database schema changes or migrations are needed. The dashboard response now returns `players`, `games`, `activeSession`, `upcomingEvent` and `upcomingCount`; the built-in UI is updated accordingly. Other resource and session endpoints remain available, with an additive `POST /api/teams/random` endpoint. Event sessions now reject participants outside their event roster.

Validation and remaining limits are recorded in [TESTING.md](TESTING.md). Physical projector/audio output and operating-system offline startup still need an event rehearsal.
