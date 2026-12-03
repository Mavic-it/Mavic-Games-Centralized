# GameHub

A local event game system for one host and one projector. No accounts, sign-in, player devices, streaming services or cloud storage. React, TypeScript and Vite provide the host and projection interfaces; Express, Socket.IO, Prisma and PostgreSQL provide durable resources and authoritative gameplay.

## Combined scope

The eight-game library supersedes the five-game list in the original prompt:

1. Family Feud
2. Pinoy Henyo
3. Name the Tune — movie and TV soundtracks
4. Guess the Voice — celebrities, characters and personalities
5. Guess the Song Title
6. Sing It & Guess the Title
7. Guess the Movie
8. Flip Card Challenge

The original specifications are retained in `docs/MASTER_REQUIREMENTS.txt` and `docs/ADDITIONAL_REQUIREMENTS.txt`. See [implementation status](docs/IMPLEMENTATION_PLAN.md) for verification and remaining scope. This build is a working implementation, with further production hardening explicitly tracked there.

## Requirements

- Windows 10/11, Node.js 24.11+ and Bun 1.4+.
- An existing PostgreSQL server; PostgreSQL 18 is used for this installation.
- PostgreSQL `pg_dump` and `pg_restore` for backups. Configure `PG_BIN` if they are not on PATH.
- A recent Edge or Chrome browser. Use Windows extended display mode for a projector.
- Internet is needed to install packages. Gameplay, media conversion, fonts, icons, sounds, persistence and projection use local resources after installation.

## Installation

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

The setup performed in this workspace has already generated Prisma, applied the initial migration and loaded the seed using the supplied connection. The seed is repeatable and does not overwrite edited demonstration records.

## Commands

| Command                               | Purpose                                                    |
| ------------------------------------- | ---------------------------------------------------------- |
| `bun run dev`                         | Start Vite and API together                                |
| `bun run dev:web` / `bun run dev:api` | Start one development service                              |
| `bun run build` / `bun run start`     | Build / serve production locally                           |
| `bun run lint` / `bun run typecheck`  | Static checks                                              |
| `bun run test`                        | Engine, module schema and backup integrity tests           |
| `bun run test:e2e`                    | Real PostgreSQL and separate host/projection browser pages |
| `bun run db:generate`                 | Generate Prisma client                                     |
| `bun run db:migrate`                  | Apply checked-in migrations                                |
| `bun run db:seed`                     | Add demonstration resources without replacing edits        |
| `bun run db:studio`                   | Inspect database using Prisma Studio                       |
| `bun run format`                      | Format source and documentation                            |

## Media and seed content

Files live in `storage/media`; PostgreSQL stores metadata and opaque references. Uploads are decoded and normalized locally using the installed FFmpeg binary, which also strips embedded identifying tags. Original copyrighted songs and clips are not bundled. Upload files you have permission to use, then assign them in the question editor. Missing required media prevents launching a session.

Seed data includes 20 clearly identified sample players, four team templates, one Christmas event, eight game defaults, question packs, 10 invented Family Feud surveys, 20 Henyo words and sample entries for all other games. Survey scores are invented demonstration values. The bundled chime is generated original audio; illustrations are CSS and local icons.

## Quick event workflow

1. Register or import players. CSV/Excel columns: `firstName`, `lastName`, `displayName`, optional `notes`.
2. Upload licensed local media. Create questions and reusable packs.
3. Optionally create an event and exclude participants who decline.
4. Configure a game, included players, individual or team competition, questions, timer and scoring.
5. Create the session and open projection. Move its window to the projector; enable audio and fullscreen there.
6. Start the game. Players answer aloud; the host validates, reveals, scores and advances.
7. End the game to save results and announce winners. Use history to review scores.

See [user guide](docs/USER_GUIDE.md), [projector setup](docs/PROJECTION_SETUP.md), [architecture](docs/ARCHITECTURE.md) and [deployment](docs/DEPLOYMENT.md).

## Troubleshooting

- **Database unavailable:** check PostgreSQL service, `.env`, URL encoding and that migrations ran. There is no temporary in-memory fallback.
- **Port in use:** close the existing GameHub server or change `PORT`; adjust Vite proxy and `WEB_ORIGIN` if changing development ports.
- **No projection audio:** click Enable audio on the projection and select the HDMI speaker in Windows. Host previews are explicitly separate.
- **Unsupported file:** re-export a valid source recording; uploads reject invalid headers or media FFmpeg cannot decode. The browser reports playback errors instead of pretending to play.
- **Bun cache permission error:** set `BUN_INSTALL_CACHE_DIR` to a writable local directory before installing.
- **Backup error:** configure `PG_BIN` for your installed PostgreSQL version; the utility major version must support the server.
- **Blocked script execution:** use `bun.exe` / `npm.cmd`; organization PowerShell policy may require running startup commands manually.

Never expose this unauthenticated host application publicly. The server enforces loopback binding and validates local Host/Origin headers. A projection is an audience interface, not an authorization boundary against someone with access to the host machine.
