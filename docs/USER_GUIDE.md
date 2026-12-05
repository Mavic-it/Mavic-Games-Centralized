# Host guide

Open `/` to reach Home. There are no accounts or sign-in screens. The sidebar has seven destinations: Home, Games, Players, Events, Game Resources, Results and Settings.

## Start a game

1. Click Play on a game card in Home or Games.
2. Follow the numbered Players & teams, Questions and Game options sections. All active players are selected for quick play. Edit participants opens a searchable dialog with Select all, Clear, checkboxes and Exclude. Event games use their own roster; event exclusions cannot be overridden in setup.
3. Choose individual players or teams. Random assignment balances teams and retains custom names. For manual assignment, click Assign players. Each team slot has its own saved-team dropdown, including Team 1 and Team 2. Loading a team copies its name, color and included members into that slot. Shared players move to the team loaded last; excluded players stay out. Adjust individual assignments below. Saved templates remain unchanged. Family Feud requires two teams.
4. Choose a question pack or click Choose questions for a searchable, paginated selection. Ready questions are selected by default, with up to 100 selected questions. Selection stays checked across pages. Set rounds/cards, timer and any game-specific options. Scoring, sound, display and extra rules are under Advanced Settings. The readiness summary explains missing players, assignments or media before Start game becomes available.
5. Click Start game. Open projection, move that window to the projector, and enter fullscreen. Set the host machine's audio output to the room speakers. Start the timer when the room is ready. How to play opens a short guide from setup or the controller.

Players answer verbally. Correct/Incorrect updates scores once per question; Reveal controls the public answer. Next question advances. Completed Flip cards cannot be selected again unless the host explicitly resets the board. End game requires confirmation, saves standings, and displays the winners and a Results link.

The controller shows a four-step round guide above the current question. Playback and judging controls stay with the question; the scoreboard and timer sit alongside it on larger screens. Select the answering player/team before scoring. View players and teams opens the full roster. Manual score adjustment, playback settings, projection/sound tools, shortcuts, recent actions and the next question preview expand when needed. Round navigation sits directly below the question controls.

For Family Feud, reveal individual tiles to accumulate survey points, use strikes and play/pass, select the stealing team with Start steal, approve/reject the steal, then Award round bank once. Reveal all does not add unearned points. Seed survey values are invented.

For Henyo, select a guessing player and a responding player. The guesser faces away from the projection; Hide secret word supports other screen arrangements. Oo/Hindi/Pwede displays a response, and Next player starts another turn. Original/impersonation voice mode should match the recording. Hosts validate answers; there is no microphone recognition or pitch scoring.

For Sing It, choose Lyrics completion or Lyrics + song title. Play the song and let it stop at its configured timestamp. The display shows the visible lyrics and blanks, prompts Continue Singing, and starts the answer timer. Judge lyrics and the optional song title separately. Reveal lyrics and Reveal song title are independent actions. Resume song plays the continuation. Incorrect answers never reveal the missing lyrics. The host's full-lyrics notes remain private.

Default shortcuts: Space timer, R reveal, C correct, N next, Esc pause. Change them in Settings → General. Shortcuts are ignored while editing inputs. Playback controls appear for questions with media; timer controls appear when a timer is enabled. Undo reverses the previous action.

## Players and teams

Add players once in Players. Choose a department and branch, or click New beside either field to create one without leaving the form. Both are optional. Search and filter the table, choose 10/25/50 rows per page, and use Previous/Next. The header checkbox selects the current page; selections stay checked across pages. Export includes every row matching the filters, with department/branch names.

Archive opens a confirmation dialog and keeps game, score and team records. Archived players opens a separate searchable, paginated dialog with restore actions. Each player's History action shows session/completion/win totals and paginated game cards with events, teams, scores and status. Search or filter history to find a game quickly; click a card to open it.

Teams opens a searchable list of reusable templates with expandable rosters. Create or edit names and members; use the member search to find participants. Random team assignment can use masterlist selections or a participant selection inside the dialog. Choose a count and click Generate random teams. Custom names can be edited afterward. Changes to templates never rewrite past sessions. Team deletion also uses an application confirmation dialog.

Pick players opens a random-selection dialog. Selected masterlist players enter the initial pool; Select all includes the full active masterlist. Choose a count, optional team draw and repeat prevention, then Pick players. Accept a result, Redraw or Reset history. Open projection shows the same saved draw. New draw lets you change the saved pool.

## Resources

Game Resources has Questions, Question Packs and Media tabs. Choose the game type when creating or editing a question; only that game's fields appear. Flip Card requires just Question and Correct answer; Henyo requires a word and category; Feud supports ranked answers with points. Audio games select/upload a recording and its private answer. Movie supports text, image, video and audio clues. Optional details remain collapsed.

Sing It requires song title/audio, visible lyrics, missing lyrics and a stop timestamp. Seek in its audio preview and click Set Stop Time. Optional details include start/continuation positions, an answer limit, alternatives and full lyrics for the host. Older singing resources can be updated in this editor; their existing session snapshots stay unchanged.

Questions supports create/edit, application archive/restore dialogs and JSON import/export. The table offers 10/25/50 rows per page and resets to page one when filters change. Export includes every matching question across pages. Search includes answer names and song titles. The editor groups prompts, host answers and local media into game-specific sections with fixed Cancel/Save controls. Manage categories opens a contextual dialog. Game setup's Manage questions action preselects its game. Private answers never appear on projection until revealed.

Question Packs references existing questions and does not create copies. Its builder has a searchable, game-filtered, paginated question library beside an ordered selection. Selections stay saved in the draft when changing library pages or filters. Drag a handle or focus it and press Up/Down to reorder. Archived questions already in a pack stay linked unless removed. On narrow screens, switch between Question library and Question order; Cancel/Save remain visible.

Media supports local uploads, filters, previews, and metadata editing. The API protects media referenced by resources or saved sessions. For event audio management, see the [Audio Library and playlists](EVENT_AUDIO.md).

## Events and results

Events is optional. Create or edit an event with a name, date and status. The editor shows searchable participants beside the game lineup; only the lists scroll, and Cancel/Save stay visible. Use Select all, Clear or individual checkboxes to choose participants. On narrow screens, switch between Participants and Game lineup.

Drag a game's handle to reorder the lineup. With the handle focused, Up/Down arrow keys also move it. Edit event points directly on each row; remove a game with its X button or restore it with Add game. Event details opens venue, description, logo and theme in a separate panel; Done returns to the draft, and Save event persists everything. Cancel discards the draft. Each saved lineup game has Play. Historical event participants remain linked even if archived later.

Results combines Game History, Leaderboard and Player Statistics, each with pagination and 10/25/50 rows per page. Summary cards show matching sessions, completions, unfinished sessions and participants. Filter by game, event, name, status and local date range; Clear filters resets the view. Invalid date ranges show an explanation.

History keeps each session compact with its two leading scores, status and winner/shared-win summary. Details opens the complete saved standings with search, pagination, team rosters and tied ranks. The dialog's pager and Close/View session controls stay visible. View session opens a completed game; Resume session continues an unfinished game. CSV export retains all scores and winners, including those omitted from the compact preview.

Leaderboard uses completed sessions, keeps the correct rank across pages and shows wins and win rate; use normalized event points to compare across games. Player Statistics shows each player’s completed games, wins, win rate and exclusions. A name search narrows statistics to that player and matches team membership in the leaderboard. Exports include all matching rows in the loaded history, not just the current page. The history API currently loads up to 500 sessions.

## Recovery and settings

Home shows the latest unfinished game when one exists; older sessions remain in Results. Refresh restores saved state. Server restart recovers unfinished games paused; resume explicitly. If disconnected, wait for reconnection before issuing another action.

Settings has five labeled section cards: General, Game defaults, Display, Sound & Feedback and Backup & restore. General separates basic details from keyboard shortcuts. Click a shortcut and press its replacement key; each action needs a different letter, number, Space, Enter or Escape. Reset shortcuts edits the draft. Content language is a reference note; menus remain in English.

General, Display and Sound show whether you have unsaved changes. The save bar stays within reach while editing and returns below the controls once saved. Save settings commits changes, and Discard changes restores the last saved values. Switching sections closes the current draft. Game defaults is searchable; edit a game's timer, rounds/cards and scoring in its dialog. These defaults are used when setting up new games.

Display shows a live sample of the selected audience theme and team-name visibility. Choose reduced animations for calmer transitions. Audience preferences apply to new games; the Host screen's Dark/Light buttons change this workspace immediately and persist in this browser. Projector setup instructions are included alongside the preview.

Sound & Feedback configures global cues, default mixer levels, transitions, shortcuts, upload limits, and feedback overlays. The host window outputs audio. The audience projection displays game visuals and feedback. See the [event audio guide](EVENT_AUDIO.md).

Backup & restore shows the latest saved copy and a searchable, paginated history sorted newest first. Create backup saves the current local records and media; Check backup validates the selected copy and marks it Verified for this visit. Restore identifies the selected date/time, requires typing `RESTORE GAMEHUB` and creates a recovery backup first. Back up and rehearse the physical projector, speakers and fullscreen before guests arrive.
