# Deploy GameHub

GameHub runs one React frontend, Express API and Socket.IO server on a single browser origin. Both deployment modes use the same PostgreSQL migrations and local media format. There are no cloud services, external CDN assets, or user accounts.

| Mode           | Requirements                                                                                                           | Database                         | Media and backups                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------- |
| Docker Desktop | Windows 10/11 or Linux with supported Docker Desktop in Linux container mode                                           | Project-scoped `postgres` volume | `storage/docker/media` and `storage/docker/backups` by default                |
| Docker Engine  | Linux or a WSL2 Linux distribution with a running local Engine and Compose v2+                                         | Same Compose volume layout       | Same directories, with Linux ownership set to the launcher user's UID and GID |
| Native         | Windows 10/11 or Linux, Node.js 24.11+, PostgreSQL, and FFmpeg. Bun 1.4+ is needed to prepare or update a source build | Database in `DATABASE_URL`       | `STORAGE_PATH/media` and `STORAGE_PATH/backups`, defaulting to `storage`      |

The one-click launcher uses Node.js in all modes. Install it once or supply the same-platform Node executable in `runtime/node.exe` on Windows or `runtime/node` on Linux. Docker-only operators can use the manual Compose commands below. The prepared native and container builds use the package lockfile. The container pins Node.js 24.22.3, Bun 1.4.5, and PostgreSQL 18.7. PostgreSQL 18 is recommended for native installations. Use PostgreSQL client tools at least as new as the database server for backups.

The Docker configuration uses Compose's service health and completion conditions and PostgreSQL 18's versioned volume layout. [Compose startup order](https://docs.docker.com/compose/how-tos/startup-order) · [PostgreSQL official image](https://hub.docker.com/_/postgres)

## First run

1. Extract the project or a prepared release to a writable folder. Spaces in the folder name are supported.
2. Install the system prerequisites for the mode you want. The launcher installs application packages during online setup. It leaves system installers, Docker services, firewall rules, and PostgreSQL service administration to you.
3. Run `Setup-GameHub.bat` on Windows or `bash scripts/gamehub.sh setup` on Linux. Choose **Automatic**, **Docker**, or **Native**.
4. After setup, double-click `Start-GameHub.bat` or run `bash scripts/gamehub.sh start`. The launcher opens the browser once PostgreSQL, the API, the production frontend, and media storage are ready. Add `--no-browser` for a headless host.

Automatic selection uses an existing native `.env` first to protect an existing installation. It then checks for a Docker configuration or available local Docker daemon. After initial selection, the launcher records the mode and verifies the database identity and media directory on every startup. An unavailable daemon or PostgreSQL service stops startup. Use the backup-and-restore transfer procedure below to change modes.

### Docker Desktop

Install Docker Desktop with Linux containers, open it, and wait for the Engine to start. Windows Subsystem for Linux requirements come from Docker Desktop, and they apply only to that mode. Select **Docker** in Setup or run the following command.

```powershell
.\Setup-GameHub.bat --mode docker
.\Start-GameHub.bat
.\Stop-GameHub.bat
```

Setup writes `.env.docker` with a unique project name and random database password. It pulls PostgreSQL and builds GameHub. Compose waits for PostgreSQL, runs the migration service, and starts the non-root GameHub service. The default URL is `http://127.0.0.1:4000`. The database has no published host port. Stop retains the containers, volumes, and media.

### Docker Engine without Desktop

Install Docker Engine and its Compose plugin in Linux. For WSL2, run setup and the launcher **inside** the Linux distribution that owns the daemon. Check that `docker info` and `docker compose version` work as your normal Docker operator. Use a local Unix socket or Windows named-pipe context. Remote daemons are outside the launcher's scope because the server needs access to local media files.

```bash
bash scripts/gamehub.sh setup --mode docker
bash scripts/gamehub.sh start
bash scripts/gamehub.sh stop
```

For a manual Docker-only installation, copy `.env.docker.example` to `.env.docker`, choose a unique project, create a random hex password of at least 24 characters, and set `GAMEHUB_UID` and `GAMEHUB_GID` on Linux to the owner of the media folder. Create `storage/docker` or your chosen bind-mount directory before starting. Use this workflow in a fresh folder. For an installation initialized by the launcher, continue using the launcher so its recorded data identity accompanies the commands.

```text
docker compose --env-file .env.docker -f compose.yaml pull db
docker compose --env-file .env.docker -f compose.yaml build app
docker compose --env-file .env.docker -f compose.yaml up -d --wait --no-build --pull never
docker compose --env-file .env.docker -f compose.yaml logs app migrate db
docker compose --env-file .env.docker -f compose.yaml stop
```

The previous database-only recipe remains available with `-f docker-compose.yml`. It is a separate configuration and still publishes PostgreSQL on `127.0.0.1:5433`. Keep using the same legacy Compose project name when accessing its existing data. To move from that recipe to the managed full stack, back up from the existing GameHub application and restore into a separately configured folder.

### Native, without Docker or WSL

Install Node.js, Bun for source builds, and PostgreSQL with its client utilities. You can also use an existing PostgreSQL server. Create a dedicated GameHub database and give its PostgreSQL role ownership of it. PostgreSQL tools must be on PATH, in the standard install location, or under `PG_BIN`. FFmpeg comes from the application dependencies or an existing executable selected with `FFMPEG_PATH`.

Copy `.env.example` to `.env` if you do not already have one. Set `DATABASE_URL` to the dedicated database and URL-encode special characters in the password. The default database schema is `public`. Leave an existing configuration in place when adopting the launcher. If you have a pre-existing service started outside the launcher, stop it before setup.

```powershell
Copy-Item .env.example .env  # Fresh installation only
notepad .env
.\Setup-GameHub.bat --mode native
.\Start-GameHub.bat
```

```bash
cp .env.example .env  # Fresh installation only
${EDITOR:-nano} .env
bash scripts/gamehub.sh setup --mode native
bash scripts/gamehub.sh start
```

Use `--create-database` on first setup if the database is missing and its configured role has PostgreSQL's `CREATEDB` privilege. Using a database created by your PostgreSQL administrator avoids giving the event role that privilege. Setup applies pending migrations automatically. Add `--seed` for optional demonstration records.

## Start, stop, diagnose, and update

| Action   | Windows                | Linux equivalent                   |
| -------- | ---------------------- | ---------------------------------- |
| Setup    | `Setup-GameHub.bat`    | `bash scripts/gamehub.sh setup`    |
| Start    | `Start-GameHub.bat`    | `bash scripts/gamehub.sh start`    |
| Stop     | `Stop-GameHub.bat`     | `bash scripts/gamehub.sh stop`     |
| Restart  | `Restart-GameHub.bat`  | `bash scripts/gamehub.sh restart`  |
| Backup   | `Backup-GameHub.bat`   | `bash scripts/gamehub.sh backup`   |
| Restore  | `Restore-GameHub.bat`  | `bash scripts/gamehub.sh restore`  |
| Update   | `Update-GameHub.bat`   | `bash scripts/gamehub.sh update`   |
| Diagnose | `Diagnose-GameHub.bat` | `bash scripts/gamehub.sh diagnose` |

Stop waits for active maintenance and writes. The standalone PostgreSQL service stays running. After an unexpected shutdown, run Start again. A session that was playing is recovered paused. Do not run database upgrades during an event.

Create and verify a backup first, then obtain the new release from your approved source. Put the new application files in the existing project while keeping `.env`, `.env.docker`, `.gamehub`, the Docker project name, and the media directory. Run Update to prepare the new build, migrate, restart, and check readiness. If the old server is still healthy when Update starts, it creates an additional safety backup before stopping it. Update uses the local source or preloaded images. It performs no Git operations and does not deploy to a remote server. With prepared build files or preloaded images, use `update --offline`. For a major PostgreSQL upgrade, use a fresh compatible database and the transfer procedure.

## LAN and projector access

The default setup listens only on the host computer. For an event on a trusted private network, stop GameHub and adjust the applicable file.

| Mode   | Configuration                                                                                                     |
| ------ | ----------------------------------------------------------------------------------------------------------------- |
| Native | Set `GAMEHUB_LAN=1` and `HOST=0.0.0.0` in `.env`. Use `PORT` to choose the application port.                      |
| Docker | Set `GAMEHUB_LAN=1` and `GAMEHUB_BIND=0.0.0.0` in `.env.docker`. Use `GAMEHUB_PORT` to choose the published port. |

Start GameHub and copy one of the private IPv4 URLs shown by the launcher, for example `http://192.168.1.20:4000`. Open that exact address on the tablet, phone, or projector-connected device. HTTP, uploaded media, and WebSockets use the same address. For a temporary Windows Firewall rule, allow inbound TCP on the configured application port on the **Private** profile only, ideally limited to the event subnet. Follow your organization's policy on a managed workstation. Wi-Fi client isolation and WSL2 network mode can prevent forwarding to other devices, so verify connectivity from a second device before the event.

Since GameHub has no login, any client that can reach the LAN endpoint can operate games and change data. Keep it on a trusted network and return to loopback after the event. For a future private server deployment, use a VPN or a trusted access-controlled HTTPS reverse proxy, preserve the incoming Host header, and forward WebSocket upgrades. `GAMEHUB_PUBLIC_ORIGIN` allows an explicitly named HTTPS origin with LAN mode enabled. There is no support for direct public exposure.

## Backup, restore, and change computers or modes

Each complete backup is a portable **folder** containing `database.dump`, `media/`, `settings.json`, and a SHA-256 manifest. Playlists, game libraries and scores are in PostgreSQL. Uploaded audio, images, and videos are in `media/`. Neither database passwords nor local paths are required to restore on another computer. GameHub verifies every listed file and checks the dump using PostgreSQL utilities. New backups record the application build label, PostgreSQL major version, and applied migration list.

1. While the source application is running, use Backup or run one of the commands below. Copy the **whole verified folder** to a second disk. You can zip the complete folder for transport and extract it before restoring.
2. For a new computer or deployment mode, set up a **separate destination installation** with its own media directory and database. Use a GameHub build with the same migrations, plus the same or newer PostgreSQL major version. On one computer pick a different startup port, or stop the source first.
3. Start the destination application. Run Restore and point it at the extracted folder. The command requires the exact phrase `RESTORE GAMEHUB`. It creates a backup of the target before applying the restore.
4. Open the destination and check players, scores, playlists, and media playback. Archive the source until the destination passes your event checks.

```powershell
.\Backup-GameHub.bat --to "E:\Event backups"
.\Restore-GameHub.bat --from "E:\Event backups\backup-actual-folder-name"
```

```bash
bash scripts/gamehub.sh backup --to "/media/event disk"
bash scripts/gamehub.sh restore --from "/media/event disk/backup-actual-folder-name"
```

PostgreSQL data restores in a single transaction. GameHub preserves other media files and adds validated missing media before the database transaction. A filename with different bytes is reported as a conflict. Restore to a fresh destination in that case. If restoration fails, the original database transaction rolls back and any newly copied files are retained. Review the logs and use the pre-restore backup for recovery if needed. Older version-2 folders remain readable, with file validation and a PostgreSQL dump check. They do not contain the newer schema and version metadata.

## Prepare an offline release

Prepare on a connected machine of the same OS and CPU architecture for Native, or the same Linux image architecture for Docker. Include the official offline installers for Node and PostgreSQL as applicable. If you include a Node executable for the launcher, also include its accompanying license and notices. Prepare the supported Docker or PostgreSQL service before disconnecting.

**Docker**

```text
docker build -t gamehub:local .
docker pull postgres:18.7-bookworm
node scripts/package-gamehub.mjs docker release/gamehub-docker
```

Copy the release folder to the destination, load its images with `docker load -i gamehub-images.tar`, then use `Setup-GameHub.bat --mode docker --offline` or `bash scripts/gamehub.sh setup --mode docker --offline`. Offline startup uses local images and disables builds and pulls.

**Native**

```text
bun install --frozen-lockfile
bun run db:generate
bun run build
node scripts/package-gamehub.mjs native release/gamehub-native
```

Copy the resulting folder as a unit. It contains the built application and an OS-specific dependency installation. Prepare PostgreSQL, configure `.env`, then use `Setup-GameHub.bat --mode native --offline` or `bash scripts/gamehub.sh setup --mode native --offline`. Offline native setup and startup use the prepared Prisma client, migration tools, bundles, and FFmpeg binary. Rehearse the complete destination workflow with internet access disabled before relying on it for an event.

## Troubleshooting

| Symptom                                       | What to check                                                                                                                                                                                                                                                         |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Docker daemon is unavailable                  | Start Docker Desktop or your Engine service and check `docker info`. The selected mode stays pinned.                                                                                                                                                                  |
| Compose fails during startup                  | Check `logs app migrate db` using the installation's Compose project and environment file. Verify Linux containers, storage write access, and the database password used at volume initialization. Editing that password in a file does not rotate the database role. |
| PostgreSQL rejects access                     | Confirm the service is running, the role and password are correct, the database exists, and the role owns the GameHub schema. Check the PostgreSQL client version.                                                                                                    |
| Port already in use                           | Stop the other process or update the application port. Keep the database and storage configuration intact.                                                                                                                                                            |
| Missing storage, wrong database, or disk full | Reconnect the original storage and database. Recovery onto a replacement disk or computer should use a verified backup.                                                                                                                                               |
| Startup fails after an update                 | Inspect the newest `.gamehub` log. Back up the last working data before trying another release. If schema versions differ, restore the pre-update backup into a separate installation of the matching earlier release.                                                |
| Windows blocks script execution               | Launch the `.bat` files from File Explorer or use `node scripts/gamehub.mjs` with the desired action.                                                                                                                                                                 |
| The audio output is wrong                     | Route the host browser to the event speakers, check FFmpeg availability, and test a local upload before the event.                                                                                                                                                    |

Private configuration and logs live beside the application. Share diagnostic logs only after reviewing them. Keep a second copy of backups away from the event machine.

Run `node scripts/test-deployment.mjs` to validate Windows or Linux Native setup against automatically named disposable databases, or add `--docker` to test transfers through a locally prepared image. Building and testing the Docker stack on Linux is also part of the GitHub Actions workflow. These checks do not replace a second-device LAN, speaker, and projector rehearsal.
