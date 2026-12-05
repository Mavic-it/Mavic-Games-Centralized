# GameHub

A local event game system for one host and one projector. Additional displays can join over an explicitly enabled private LAN. React, TypeScript and Vite provide the host and projection interfaces. Express, Socket.IO, Prisma and PostgreSQL provide durable resources and authoritative gameplay. The application runs without accounts, streaming services or cloud storage.

## Launch for an event

On Windows, double-click **Setup-GameHub.bat**, select Automatic, Docker, or Native, then use **Start-GameHub.bat** on subsequent runs. On Linux, run `bash scripts/gamehub.sh setup` and then `bash scripts/gamehub.sh start`. The launcher waits for database, application, and storage health before opening your browser.

Docker Desktop and standalone Docker Engine use the same Compose stack. Native mode uses your PostgreSQL server and runs without Docker or WSL. The selected mode stays with the installation. Use a verified backup and restore into a separate installation when moving data to another computer or switching modes. See the [deployment guide](docs/DEPLOYMENT.md) for prerequisites, LAN access, offline preparation, updates, and recovery.

## Combined scope

The eight-game library supersedes the five-game list in the original prompt:

1. Family Feud
2. Pinoy Henyo
3. Name the Tune — movie and TV soundtracks
4. Guess the Voice — celebrities, characters and personalities
5. Guess the Song Title
6. Sing It & Guess the Title — complete missing lyrics, with optional title guessing
7. Guess the Movie
8. Flip Card Challenge

The host interface has eight destinations: **Home, Games, Players, Events, Event Audio & Playlist, Game Resources, Results, and Settings**. Event Audio & Playlist brings together the local audio library, event playlists, and the live mixer. See the [event audio guide](docs/EVENT_AUDIO.md), [game-specific implementation](docs/GAME_SPECIFIC_IMPLEMENTATION.md), and [verification guide](docs/TESTING.md).

## Native development requirements

- Windows 10/11 or Linux, Node.js 24.11+ and Bun 1.4+.
- An existing PostgreSQL server; PostgreSQL 18 is used for this installation.
- PostgreSQL `pg_dump` and `pg_restore` for backups. Configure `PG_BIN` if they are not on PATH.
- A recent Edge or Chrome browser. Use Windows extended display mode for a projector.
- Internet is needed to install packages. Gameplay, media conversion, fonts, icons, sounds, persistence and projection use local resources after installation.

## Native development setup

Run from the project root:

```powershell
bun install --frozen-lockfile
Copy-Item .env.example .env
```

Edit `.env` to use your PostgreSQL connection. URL-encode special characters in the password (`@` becomes `%40`, for example). Do not commit `.env`. Create a dedicated empty database named `gamehub` using pgAdmin or `createdb`; never point migrations at an unrelated application database. A dedicated database role is recommended for normal use.

```powershell
bun run db:generate
bun run db:migrate
bun run db:seed
bun run dev
```

Development: open **http://localhost:5173**. Production:

```powershell
bun run build
bun run start
```

Open **http://localhost:4000**. Both interfaces and the API use this same local origin. Run commands from the project root so relative storage and frontend paths resolve consistently. An optional startup helper is `scripts/start-gamehub.ps1`.

The seed is optional and repeatable. It preserves edited demonstration records.

## Commands

| Command                               | Purpose                                                         |
| ------------------------------------- | --------------------------------------------------------------- |
| `bun run dev`                         | Start Vite and API together                                     |
| `bun run dev:web` / `bun run dev:api` | Start one development service                                   |
| `bun run build` / `bun run start`     | Build / serve production locally                                |
| `bun run lint` / `bun run typecheck`  | Static checks                                                   |
| `bun run test`                        | Engine, module schema and backup integrity tests                |
| `bun run test:e2e`                    | Real PostgreSQL and separate host/projection browser pages      |
| `bun run test:e2e:isolated`           | Browser tests in a temporary database and separate media folder |
| `bun run db:generate`                 | Generate Prisma client                                          |
| `bun run db:migrate`                  | Apply checked-in migrations                                     |
| `bun run db:seed`                     | Add demonstration resources without replacing edits             |
| `bun run db:studio`                   | Inspect database using Prisma Studio                            |
| `bun run format`                      | Format source and documentation                                 |

## Media and seed content

Files live in `storage/media`; PostgreSQL stores metadata and opaque references. Uploads are decoded and normalized locally using the installed FFmpeg binary, which also strips embedded identifying tags. Original copyrighted songs and clips are not bundled. Upload or reuse a local file directly in the game-specific question editor. Missing required media prevents launching a session. Lyrics questions also require manually entered visible/missing lyrics and a stop timestamp; the preview's Set Stop Time button captures the selected position. Settings → Sound & Feedback saves custom correct/incorrect recordings locally and controls effects volume, media volume and feedback overlays.

Seed data includes 20 clearly identified sample players, four team templates, one Christmas event, eight game defaults, question packs, 10 invented Family Feud surveys, 20 Henyo words and sample entries for all other games. Survey scores are invented demonstration values. The bundled chime is generated original audio; illustrations are CSS and local icons.

## Quick event workflow

1. Register or import players. CSV/Excel columns: `firstName`, `lastName`, `displayName`, optional `notes`, `department` and `branch`. Add new departments and branches directly in the player form. The Players table supports pagination, filters and selection across pages.
2. Upload licensed local media. Create questions and reusable packs.
3. Optionally create an event and exclude participants who decline.
4. Click Play in Home or Games. Review participants, teams, rounds, timer and questions on one setup screen; Advanced Settings is optional.
5. Click Start game to open the active controller. Open projection, move its window to the projector, and select Fullscreen. Route the host browser's Windows audio output to the event speakers.
6. Players answer aloud; the host validates, reveals, scores and advances. Start the timer when ready.
7. End the game to save standings and announce winners. Open Results for history, leaderboard and player statistics.

See [user guide](docs/USER_GUIDE.md), [projector setup](docs/PROJECTION_SETUP.md), [architecture](docs/ARCHITECTURE.md) and [deployment](docs/DEPLOYMENT.md).

## Troubleshooting

- **Database unavailable:** check PostgreSQL service, `.env`, URL encoding and that migrations ran. There is no temporary in-memory fallback.
- **Port in use:** close the existing GameHub server or change `PORT`; adjust Vite proxy and `WEB_ORIGIN` if changing development ports.
- **No room audio:** select the event speakers or HDMI output in Windows, then test a cue from the host. If playback is blocked, use **Enable sound** on the host. The projection supplies the audience visuals.
- **Unsupported file:** re-export a valid source recording; uploads reject invalid headers or media FFmpeg cannot decode. The browser reports playback errors instead of pretending to play.
- **Bun cache permission error:** set `BUN_INSTALL_CACHE_DIR` to a writable local directory before installing.
- **Backup error:** configure `PG_BIN` for your installed PostgreSQL version; the utility major version must support the server.
- **Blocked script execution:** use `bun.exe` / `npm.cmd`; organization PowerShell policy may require running startup commands manually.

Keep GameHub local or on a trusted private network. Loopback is the default and LAN access requires explicit configuration. Anyone who can reach the unauthenticated application can operate it. See [LAN and projector access](docs/DEPLOYMENT.md#lan-and-projector-access).
