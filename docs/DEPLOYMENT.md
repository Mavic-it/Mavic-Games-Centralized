# Windows deployment

Use the existing PostgreSQL installation when available. Create a separate `gamehub` database and configure `.env`. The application defaults to `HOST=127.0.0.1`, `PORT=4000`; non-loopback binding is rejected. Do not configure a public reverse proxy or router port forwarding.

Install Node 24.11+, Bun and dependencies before disconnecting from the internet. `bun install --frozen-lockfile` also installs the local FFmpeg binary. Run `db:generate`, `db:migrate`, optionally `db:seed`, then `build`. Production runs with `bun run start` from the project root and serves frontend, API, sockets and media from one origin. No cloud service is needed.

The `.env` file contains local credentials and is ignored by Git. `PG_BIN` points to the matching PostgreSQL utilities (e.g. `C:/Program Files/PostgreSQL/18/bin`). `STORAGE_PATH` is relative to the project root unless absolute. `MAX_UPLOAD_MB` defaults to 250. Configure `WEB_ORIGIN` for Vite development. Optional `FFMPEG_PATH` overrides the package binary.

Use `scripts/start-gamehub.ps1` to start a hidden server and open the local browser, subject to your organization’s PowerShell policy. It builds if output is missing. Stop that server through its printed process ID when the event is finished. Running the production command in a terminal is the simplest supervised alternative.

## Optional Docker database

Docker is not required. `docker-compose.yml` supplies only a local PostgreSQL 18 service for machines that lack PostgreSQL. Set `GAMEHUB_DB_PASSWORD`, then run `docker compose up -d db`; its port is bound to `127.0.0.1:5433`. Use `localhost:5433/gamehub` in `DATABASE_URL`. Run the Windows application normally. Do not start a second server on an existing PostgreSQL port. Docker deployment has not been exercised on this host.

## Backup and restore

Use the Backup & Restore page. Backups include a custom-format `pg_dump`, local media, application settings, and a versioned SHA-256 manifest. Validation checks each file and `pg_restore --list`. Keep copies on a separate local/external disk. A backup on the same physical disk does not protect against disk failure.

Restore validates the selected backup, makes a recovery backup, then restores PostgreSQL in one transaction and copies backed-up media. Existing extra media files are retained to avoid deleting unrelated files. Credentials and machine-specific `.env` paths are not exported. An interrupted restore can be recovered using the safety backup. Rehearse restore against a separate test database before the event; destructive production restore is not run during automated tests.
