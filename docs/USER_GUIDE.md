# Host guide

Opening `/` redirects directly to the dashboard. There are no accounts or sign-in screens.

## Resources

Register players once; archive/restore instead of deleting them. Search by display name, filter department, select players and import CSV/Excel using the headers in README. Each player’s History action shows participation. Team templates can be edited without altering saved sessions.

Question Bank supports create/edit, duplicate, archive/restore, JSON import/export, private answers and alternatives, survey values, timer overrides, clue, category and local question/reveal media. Question packs reuse and reorder existing questions. Upload media before assigning it to a question. Readiness badges identify missing media.

## Setup and gameplay

From Game Library choose Configure or Play. Choose eligible players; Exclude records a session-level decline and removes the player from random teams/draws. Event-level exclusions also apply on the server. Select individual competition or teams, balanced random assignment or manual assignment, questions/pack, timer, rounds, scoring and mode. Family Feud requires exactly two teams. Saved defaults are editable under Game Settings.

Create the session, open projection and complete its audio/fullscreen preflight. Keep the host screen on the laptop. Start the game and then the timer when ready. Players answer verbally. Correct/Incorrect updates scores once per question; Reveal controls the public answer. Next selects the next unused question. Completed Flip cards cannot be selected again unless the host explicitly resets the board.

For Family Feud, reveal individual tiles to accumulate survey points, use strikes and play/pass, select the stealing team with Start steal, approve/reject the steal, then Award round bank once. Reveal all does not add unearned points. Survey seed values are invented.

For Henyo, the guesser must face away from the projection. For Sing It, privately tell the singer the title shown on the host screen. Select a singer and guessing target. Original/impersonation voice mode should match the recording you uploaded. Hosts manually validate every answer and performance; there is no microphone recognition or pitch scoring.

Default keyboard shortcuts: Space timer, R reveal, C correct, N next, Esc emergency pause. Change them under System Settings. Shortcuts are ignored while editing an input. Emergency mute controls projection media. Undo reverses the previous action. End Game requires confirmation and saves final standings. Manual score adjustments should include the host’s event rules.

## Random selection

Check eligible participants, choose a count, then Pick. The server selects without modulo bias and shows a shared countdown and spinning wheel. You can draw players or balanced teams, and choose whether accepted winners can repeat. Review the result, accept it to prevent repeats, or redraw. Reset history re-enables past winners. The same saved result is shown on projection. A new draw is required to change its saved participant pool.

## Recovery and backups

Refreshing a window restores saved state. A server restart restores unfinished games paused; resume explicitly. If disconnected, wait for reconnection and a fresh state version before issuing another action. Create a backup under Backup & Restore before a major event. Validate it before use. Restore requires typing `RESTORE GAMEHUB` and creates a recovery backup first.
