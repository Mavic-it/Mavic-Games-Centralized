# Architecture

GameHub is a modular monolith in a TypeScript monorepo. All services run on the event computer.

| Location               | Responsibility                                                                           |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| `apps/web`             | React/Vite host application and read-only audience route                                 |
| `apps/web/src/games`   | Independent per-game host/projection components and shared reveal presentation           |
| `apps/api/src`         | Express resources, streaming media, transactional commands, Socket.IO and backups        |
| `packages/shared/src`  | Request schemas, contracts, library registry and independent game definitions            |
| `packages/game-engine` | Pure state transitions, random selection, timer arithmetic, scoring and public filtering |
| `packages/database`    | Prisma PostgreSQL schema, migration, generated client and repeatable seed                |
| `storage`              | Local media, temporary uploads, backups and exports; excluded from Git                   |

REST handles mutations. Every session command has a UUID and expected version. A serializable transaction checks idempotency, runs the engine, updates the version, records the command and writes a score transaction. Stale concurrent commands receive a conflict instead of overwriting newer state.

Socket.IO subscriptions use `host:<sessionId>` and `display:<sessionId>` rooms. Host subscribers receive saved state. Display subscribers receive only an explicit public allowlist. Reconnecting clients request a new snapshot. Projection sockets have no command handler.

The browser never decides scores or eligible draw results. The server uses cryptographic rejection-sampled random integers for Fisher–Yates shuffling. Timers store milliseconds and an authoritative deadline. On process restart, non-completed games recover paused and media playback stops.

All artwork, styles, icons and essential sound are local. Vite bundles dependencies; there are no CDN fonts, remote media or runtime API integrations. PostgreSQL remains required for gameplay.

The host has seven primary routes. Resources, Results and Settings use shared URL-backed section navigation. Teams and random selection are dialogs in Players; category management is a dialog in Resources. Game setup and the host controller are contextual routes; projection remains outside the administrative layout. Old bookmarks redirect to the consolidated destinations. See [the audit](SIMPLIFICATION.md) for component reuse, removed files and compatibility changes.

The shared game registry links resource schemas and setup options to individual gameplay modules. System and session JSON hold game sound assignments and feedback cues. Event playlists, soundboard assignments, and raffle presets reference the existing Event and MediaAsset records in PostgreSQL. One browser mixer handles background music, question audio, and effects. Socket.IO assigns audio output to one host window at a time and carries emergency stop commands to other windows. The playlist persists across host routes. The audience screen renders feedback and muted video. See the [event audio guide](EVENT_AUDIO.md) and [game-specific implementation](GAME_SPECIFIC_IMPLEMENTATION.md).
