# Local API

Production origin: `http://localhost:4000`. Requests and responses use JSON except multipart media and streamed files. Validation failures return `{ "error": "message" }` with a non-success HTTP status. Unknown records return 404; stale state and unique conflicts return 409. No authentication is implemented.

| Method / path                                                 | Behavior                                                 |
| ------------------------------------------------------------- | -------------------------------------------------------- |
| GET `/api/health`                                             | Database connectivity                                    |
| GET `/api/dashboard`                                          | Database-derived counts, storage, recent sessions/events |
| GET/POST `/api/players`                                       | Paginated list / create permanent player                 |
| PUT `/api/players/:id`                                        | Edit, archive or restore                                 |
| POST `/api/players/import`                                    | Validated batch of up to 1,000 players                   |
| GET `/api/players/:id/history`                                | Participation snapshots                                  |
| GET/POST `/api/departments`, `/api/categories`                | List/create named resources                              |
| GET/POST `/api/teams`; PUT/DELETE `/api/teams/:id`            | Team template management                                 |
| GET `/api/games`; PUT `/api/games/:id`                        | Registered games / validated default settings            |
| GET/POST `/api/questions`; PUT/PATCH `/api/questions/:id`     | Question management / archive                            |
| POST `/api/questions/import`                                  | Validated question array                                 |
| GET/POST `/api/question-packs`; PUT `/api/question-packs/:id` | Ordered reusable packs                                   |
| GET/POST `/api/events`; PUT `/api/events/:id`                 | Event, participants, exclusions and lineup               |
| GET/POST `/api/media`; PUT/DELETE `/api/media/:id`            | Local uploads and metadata management                    |
| GET `/api/media/:id/file`                                     | Host preview; Express range-aware file serving           |
| GET/POST `/api/sessions`; GET `/api/sessions/:id`             | Historical/active sessions and creation                  |
| POST `/api/sessions/:id/commands`                             | Authoritative versioned gameplay command                 |
| GET `/api/display/:id`                                        | Public allowlisted state only                            |
| GET `/api/display/:id/media/:mediaId`                         | Only currently public question/reveal media              |
| GET `/api/reports`                                            | Completed sessions, aggregate scores and participation   |
| GET `/api/settings`; PUT `/api/settings/:key`                 | Durable global preferences                               |
| GET/POST `/api/backups`                                       | Backup history / create database+media backup            |
| POST `/api/backups/:name/validate`                            | Validate manifest, hashes and PostgreSQL archive         |
| POST `/api/backups/:name/restore`                             | Confirmed restore after recovery backup                  |

Player query parameters: `page`, `limit`, `search`, `archived`, `departmentId`. Questions support `gameId`, `search`, `archived`, `packId`, `categoryId`, `difficulty`. Question and session lists currently have bounded maximum sizes; see status for remaining pagination work.

Uploads use `multipart/form-data`, repeated `files` fields and optional `category`. The server generates filenames, checks magic bytes and original-file SHA-256, rejects duplicates, decodes locally, removes identifying metadata and normalizes browser playback formats. Maximum 20 files/request and `MAX_UPLOAD_MB` per file.

Command shape: `{ "id": "UUID", "version": 3, "type": "correct", "value": null }` (omit `value` when unused). Consult `commandSchema` for the exact allowed actions. `active` expects a target ID; `card` and `reveal-tile` use zero-based indices; `score` and `timer-adjust` take numeric deltas.

Socket client: emit `subscribe` with `{sessionId, role: "host" | "display"}`. Listen for `state`, `projection` on the host, and `session-error`. Commands go through REST and persist before broadcast. Correct answers, alternate answers, private artists, original filenames and undo data are excluded from unrevealed public snapshots.
