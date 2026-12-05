# Local API

Production origin: `http://localhost:4000`. Requests and responses use JSON except multipart media and streamed files. Validation failures return `{ "error": "message" }` with a non-success HTTP status. Unknown records return 404; stale state and unique conflicts return 409. No authentication is implemented.

| Method / path                                                 | Behavior                                                                                     |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| GET `/api/health`                                             | Database connectivity                                                                        |
| GET `/api/dashboard`                                          | Active player/game counts, latest unfinished game, nearest upcoming event and upcoming count |
| GET/POST `/api/players`                                       | Paginated list / create permanent player                                                     |
| PUT `/api/players/:id`                                        | Edit, archive or restore                                                                     |
| POST `/api/players/import`                                    | Validated batch of up to 1,000 players                                                       |
| GET `/api/players/:id/history`                                | Participation snapshots                                                                      |
| GET/POST `/api/departments`, `/api/categories`                | List/create named resources                                                                  |
| GET/POST `/api/teams`; PUT/DELETE `/api/teams/:id`            | Team template management                                                                     |
| POST `/api/teams/random`                                      | Generate and save balanced templates from active `playerIds` and a team `count`              |
| GET `/api/games`; PUT `/api/games/:id`                        | Registered games / validated default settings                                                |
| GET/POST `/api/questions`; PUT/PATCH `/api/questions/:id`     | Question management / archive                                                                |
| POST `/api/questions/import`                                  | Validated question array                                                                     |
| GET/POST `/api/question-packs`; PUT `/api/question-packs/:id` | Ordered reusable packs                                                                       |
| GET/POST `/api/events`; PUT `/api/events/:id`                 | Event, participants, exclusions and lineup                                                   |
| GET/POST `/api/media`; PUT/DELETE `/api/media/:id`            | Local uploads and metadata management                                                        |
| GET `/api/media/:id/file`                                     | Host preview; Express range-aware file serving                                               |
| GET/POST `/api/sessions`; GET `/api/sessions/:id`             | Historical/active sessions and creation                                                      |
| POST `/api/sessions/:id/commands`                             | Authoritative versioned gameplay command                                                     |
| GET `/api/display/:id`                                        | Public allowlisted state only                                                                |
| GET `/api/display/:id/media/:mediaId`                         | Only currently public question/reveal media                                                  |
| GET `/api/reports`                                            | Completed sessions, aggregate scores and participation                                       |
| GET `/api/settings`; PUT `/api/settings/:key`                 | Durable global preferences                                                                   |
| GET/POST `/api/backups`                                       | Backup history / create database+media backup                                                |
| POST `/api/backups/:name/validate`                            | Validate manifest, hashes and PostgreSQL archive                                             |
| POST `/api/backups/:name/restore`                             | Confirmed restore after recovery backup                                                      |

Player query parameters: `page`, `limit`, `search`, `archived`, `departmentId`. Questions support `gameId`, `search`, `archived`, `packId`, `categoryId`, `difficulty` and optional `page`/`limit`. With either pagination parameter, Questions returns `{items,total,page,limit}` with a stable creation-date/ID order; the limit is at most 1,000 per page. Omitting both retains the legacy question array capped at 1,000. Resource tables, the pack library and full filtered question export use the paginated response. Session listing remains capped at 500.

Question packs include the saved questions and their answer/media/category fields so a pack editor can display its ordered selection, including archived questions. Saving a pack only changes references and positions; it never copies question records.

Players additionally support `branchId`; list responses include related `department` and `branch` records and use stable display-name/ID ordering. `GET/POST /api/branches` lists or creates reusable branch names. Player create/update accepts optional nullable `branchId`; import also accepts department/branch names and resolves them in one transaction. Player archival remains a reversible update.

`GET /api/players/:id/history?page=1&limit=5` returns `{items,total,page,limit,summary}`. Optional `search` matches game/event/team names; `status` accepts `all`, `completed`, `active` or `excluded`. Summary counts span all game sessions independently of the filters. Items expose score/team/result summaries without question or answer snapshots; picker draws are excluded. Omitting pagination retains the legacy array response.

Question create/update/import uses game-specific schemas from `packages/shared/src/game-resources.ts`. Surveys require multiple ranked answers, Henyo requires a category, audio games require audio references, and lyrics questions require `metadata.songTitle`, `metadata.lyricsBefore` and `metadata.stopTime`; `answers[0].text` contains the private missing lyrics. Optional metadata includes `start`, `end`, `continuationTime`, `answerTimeLimit`, `fullLyrics`, `sourceType` and `roundMultiplier`. Media types and timestamp bounds are validated locally. Search includes answers and song titles.

`PUT /api/settings/sound` accepts mixer defaults, ducking, fade duration, shortcuts, the library upload limit, overlay preferences, and the global cue assignments defined in `packages/shared/src/sound-settings.ts`. Custom cue IDs must reference available local recordings. New sessions snapshot their game cue assignments and feedback options.

Uploads use `multipart/form-data` with repeated `files` fields and optional `name`, `category`, `description`, and comma-separated `tags`. The server checks magic bytes and original-file SHA-256. A duplicate returns the original asset with `duplicate: true`. Uploads accept at most 20 files per request and use the server limit from `MAX_UPLOAD_MB`.

## Event audio routes

| Method and path beneath `/api/event-audio` | Behavior |
| --- | --- |
| GET / POST `/library` | List library assets and categories or upload MP3, WAV, OGG, and M4A files |
| GET `/library/:id/references` | Count playlist, soundboard, raffle, question, game, and session dependencies |
| GET `/library/:id/duration` | Measure duration for an existing recording |
| PUT `/library/:id/file` | Replace a recording in place using a multipart `file` field |
| POST `/categories` | Create a category with `name` |
| GET `/limits` | Get the server and effective library limits and the media directory |
| GET / POST `/events` | List or create GameHub events |
| GET `/events/:eventId` | Get an event's playlists, soundboard, and raffle presets |
| POST `/events/:eventId/duplicate` | Copy an event's audio configuration and reference the same media |
| POST `/events/:eventId/playlists` | Create a playlist with a name, mode, automatic advance, and ordered cues |
| PUT / DELETE `/events/:eventId/playlists/:id` | Edit or remove an event playlist |
| PUT `/events/:eventId/soundboard` | Save the event's ordered array of soundboard buttons |
| PUT `/events/:eventId/raffle` | Save the preset for one prize tier |

The shared `DELETE /api/media/:id?detach=true` endpoint removes playlist cues and clears soundboard or raffle assignments when the operator confirms. References from questions, games, settings, and sessions protect the recording. Host audio clients use Socket.IO `audio-claim` and `audio-release` to manage the single output and `audio-emergency-stop` to stop playback across windows.

Command shape: `{ "id": "UUID", "version": 3, "type": "correct", "value": null }` (omit `value` when unused). Consult `commandSchema` for the exact allowed actions. `active` expects a target ID; `card` and `reveal-tile` use zero-based indices; `score` and `timer-adjust` take numeric deltas.

Socket client: emit `subscribe` with `{sessionId, role: "host" | "display"}`. Listen for `state`, `projection` on the host, and `session-error`. Commands go through REST and persist before broadcast. Correct answers, alternate answers, private artists, original filenames and undo data are excluded from unrevealed public snapshots.

Lyrics commands include `lyrics-correct`, `lyrics-incorrect`, `title-correct`, `title-incorrect`, `reveal-lyrics`, `reveal-title`, `song-continue`, and `media-replay`. The server issues the time-guarded `media-cutoff` transition automatically. Henyo adds `henyo-roles` (two eligible player IDs), `henyo-word` (boolean), `henyo-response` (Oo/Hindi/Pwede), and `henyo-next-player`. Feedback cues include a unique command ID and optional points.
