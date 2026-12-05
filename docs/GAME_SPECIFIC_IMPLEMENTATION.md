# Game-specific resources, gameplay and sound

Implemented against the existing React/Express/Socket.IO/PostgreSQL stack. The seven navigation destinations, light/dark themes and local-only operation remain in place.

## Audit

The previous build already had eight module registries, independent audience boards and a versioned command engine. Resources used one generic editor and base question schema. Sing It shared the same answer/scoring flow as song guessing. Effects were hard-coded on projection; no configurable feedback overlay existed. Question metadata and system settings already used JSON, so the requested fields fit the current database without a schema migration.

## Resource forms and validation

`packages/shared/src/game-resources.ts` defines each game's resource labels and schema; the module registry associates these with game rules, setup fields, host controls and projection components. `QuestionEditor` selects the appropriate small form from `games/resource-forms.tsx`. Both editor and API use the same schemas. The API additionally validates local media availability, MIME type and playback timestamps against the decoded recording duration.

| Game                      | Required authoring fields                                        | Optional details                                                               |
| ------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Family Feud               | Survey question, two or more answers and answer points           | Category, round multiplier; answers can be added, removed and reordered        |
| Pinoy Henyo               | Secret word, category                                            | Existing categories remain reusable                                            |
| Name the Tune             | Soundtrack audio, source title                                   | Source type, alternatives, segment, reveal image                               |
| Guess the Voice           | Voice audio, personality name                                    | Alternatives, recording type, segment, reveal image                            |
| Guess the Song Title      | Song audio, song title                                           | Artist, alternatives, segment, reveal image                                    |
| Sing It & Guess the Title | Song audio/title, visible lyrics, missing lyrics, stop timestamp | Artist, full lyrics, start/continuation time, answer limit, alternative lyrics |
| Guess the Movie           | Text clue or image/video/audio, movie title                      | Hint, alternatives, release year, segment, reveal image                        |
| Flip Card Challenge       | Question, correct answer                                         | No extra resource fields                                                       |

The shared `MediaAssetPicker` uploads, selects, previews, replaces or removes a media association. Repeated uploads reuse the existing checksum record. Its Set Stop Time button reads the preview's current position. Audio sources can be MP3, WAV or OGG and are normalized locally. Searches include correct answers and song titles, so resources with a generic public prompt remain easy to find. Game-filtered/contextual creation preselects that game.

## Gameplay

- Family Feud retains hidden tiles, strikes, survey bank, undo, stealing and one-time round awards. Question/round multipliers and an optional steal rule are supported. Repeated strikes beyond the configured limit are rejected.
- Henyo supports two different included players as guesser/responder, Oo/Hindi/Pwede responses, next-player turns and explicit word visibility. The audience receives no hidden word when it is concealed. The host must arrange the physical screen appropriately.
- Soundtrack, voice and song games share playback controls but retain their individual modes and manual judgment. Public prompts and media URLs omit identifying filenames, private titles and metadata.
- Sing It now supports Lyrics completion and Lyrics + song title modes. The server moves a song through listening, answering and continuation. Projection pauses at the stop timestamp, and the server persists that transition and starts the answer timer. Lyrics/title judgments score independently once; undo reverses the applicable score. Incorrect answers and timer expiry do not reveal lyrics. Lyrics and title have separate reveal actions; title controls appear only in title-guessing mode. Continuation resumes from the configured position.
- Movie playback controls appear for playable audio/video, while images and text use their own clues. Flip Card keeps its numbered board and simple verbal-answer workflow.

`packages/game-engine/src/lyrics.ts` keeps lyrics-specific transitions separate from the shared engine. The existing transaction, UUID replay protection, optimistic version checks, score ledger and Socket.IO public allowlist remain authoritative.

## Sound & Feedback

Settings → Sound & Feedback provides correct/incorrect custom local recordings, current filenames, testing, reset, separate effects/media volume, overlay enablement and duration. Defaults use the existing original bundled chime and buzzer. Saved settings apply to new sessions; active and historical sessions retain their snapshots.

The server assigns one audio owner per session: the first connected projection, otherwise the first host. Each output requires an explicit browser audio gesture. `GameFeedbackOverlay` and its shared feedback hook consume persisted cue IDs and timestamps, prevent overlapping effects and suppress replay after refresh, duplicate commands or undo. Feedback dismisses automatically, includes awarded points and respects reduced motion. Playing game media is paused by scoring or lowered during feedback. Host feedback is used when no projection is connected. No external audio services are involved.

Custom sound files cannot be deleted while referenced by global settings or saved sessions. Replace/reset a setting before removing its unused file. This protects saved local references without making extra copies.

## Compatibility and cleanup

No database migration, reset, seed rerun or destructive update to existing event data is needed. Metadata, settings and session JSON carry the new optional fields. Legacy snapshots retain fallback behavior. Older singing resources remain readable; editing one preserves its old title and asks for the visible/missing lyrics and stop timestamp before saving it for the new modes. Already-saved legacy singing sessions retain their earlier presentation.

The oversized generic question editor was removed from `features/questions.tsx`. Reusable playback buttons replace the old combined Play/replay controls; hard-coded effect playback on projection was replaced by the shared feedback hook. Redundant Feud reveal-all actions were removed. No game module or media file was removed.

Verification, screenshots and remaining hardware limits are recorded in [TESTING.md](TESTING.md).
