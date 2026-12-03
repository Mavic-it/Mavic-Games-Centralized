# GameHub - Combined development specification

This document combines both supplied prompts. The additional module requirements below are incorporated as authoritative extensions: eight games, updated editable timers, expanded media categories and per-game mechanics. Shared requirements from the master prompt remain in force. No login, no cloud dependency, localhost-only host service, permanent PostgreSQL records and a single separate public projection are mandatory. References to original song/voice mechanics are reused under the updated names; they do not create duplicate games. The original texts remain unchanged in the adjacent source files.

1. Family Feud
2. Pinoy Henyo
3. Name the Tune - Movie and TV Soundtracks
4. Guess the Voice - Celebrity and Personality Edition
5. Guess the Song Title
6. Sing It and Guess the Title
7. Guess the Movie
8. Question and Answer - Flip Card Challenge

---

# MASTER DEVELOPMENT PROMPT — GAMEHUB

## 1. Role and Project Objective

Act as a senior full-stack software engineer, software architect, database designer, UI/UX designer, and game application developer.

Build a complete, functional, production-quality web application from scratch called:

**GameHub — Centralized Interactive Event Game System**

The application is a centralized library of interactive games intended for company Christmas parties, team-building activities, birthdays, and other physical events.

The system must be reusable, modular, scalable, maintainable, and capable of supporting additional game modules in the future.

This is not an online multiplayer gaming platform. All games are physically played by participants and controlled by a single administrator using a computer or laptop.

## 2. Non-Negotiable System Requirements

- No login or registration.
- No authentication or authorization module.
- No user account management.
- No player accounts.
- No mobile player application.
- No QR code joining.
- No online multiplayer.
- No external API dependency during gameplay.
- No cloud storage dependency.
- All players participate physically or verbally.
- The administrator manually validates player answers.
- All game resources must be stored permanently and locally.
- The application must work without internet access after installation.
- Only one public game projection screen is required.
- The administrator must have a separate private control panel.
- The administrator and projection interfaces must synchronize in real time.
- Bind the application to localhost by default because the system has no authentication.
- Do not expose the unauthenticated application publicly.

When opening the application, directly redirect to the main dashboard.

## 3. Technology Stack

Use the following technology stack:

### Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- Lucide React icons
- Motion for animations
- Zustand for client-side state management
- TanStack Query for server-state management
- React Router
- React Hook Form and Zod

### Backend

- Node.js
- Express.js
- TypeScript
- Socket.IO
- Multer for local file uploads
- Zod for request validation

### Database

- PostgreSQL
- Prisma ORM
- Database migrations
- Database seeding

### Development and Tools

- Bun as the package manager and script runner
- Howler.js for audio and sound effects
- HTML5 video playback
- ESLint
- Prettier
- Vitest
- Playwright for end-to-end testing
- Docker and Docker Compose as an optional deployment method
- Git

Use compatible stable dependency versions. Verify compatibility before installation.

Do not introduce unnecessary libraries or infrastructure.

## 4. Software Architecture

Use a modular monolith architecture with a monorepo structure.

Separate the application into:

- Frontend application
- Backend application
- Shared TypeScript types and schemas
- Database package
- Reusable game engine
- Independent game modules
- Local media storage

Each game must have its own:

- Game rules
- Configuration schema
- Host control panel
- Projection interface
- Scoring logic
- Round management
- Game-specific state
- Animations
- Sound effects

All games must share common services for:

- Player management
- Team management
- Timer management
- Media playback
- Question management
- Session management
- Score management
- Event management
- Real-time communication

Implement a game registry that maps game identifiers to their corresponding configurations, controllers, projection components, and game logic.

Adding a new game must not require major modifications to existing game modules.

## 5. Recommended Folder Structure

Use a clean and maintainable folder structure similar to:

```text
gamehub/
├── apps/
│   ├── web/
│   │   ├── public/
│   │   └── src/
│   │       ├── assets/
│   │       ├── components/
│   │       ├── layouts/
│   │       ├── pages/
│   │       ├── features/
│   │       │   ├── dashboard/
│   │       │   ├── players/
│   │       │   ├── teams/
│   │       │   ├── events/
│   │       │   ├── questions/
│   │       │   ├── media/
│   │       │   ├── settings/
│   │       │   └── history/
│   │       ├── games/
│   │       │   ├── family-feud/
│   │       │   ├── pinoy-henyo/
│   │       │   ├── guess-the-song/
│   │       │   ├── guess-the-voice-actor/
│   │       │   └── guess-the-movie/
│   │       ├── projection/
│   │       ├── hooks/
│   │       ├── stores/
│   │       ├── services/
│   │       ├── routes/
│   │       └── utils/
│   └── api/
│       └── src/
│           ├── config/
│           ├── modules/
│           │   ├── players/
│           │   ├── teams/
│           │   ├── events/
│           │   ├── games/
│           │   ├── questions/
│           │   ├── media/
│           │   ├── sessions/
│           │   ├── scores/
│           │   └── settings/
│           ├── sockets/
│           ├── middleware/
│           └── utils/
├── packages/
│   ├── database/
│   ├── shared/
│   └── game-engine/
├── storage/
│   ├── media/
│   │   ├── songs/
│   │   ├── movies/
│   │   ├── voices/
│   │   ├── pictures/
│   │   ├── sound-effects/
│   │   └── backgrounds/
│   ├── thumbnails/
│   ├── imports/
│   ├── exports/
│   └── backups/
├── tests/
├── docs/
├── docker-compose.yml
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

Adjust the structure when technically necessary, but maintain clear separation of responsibilities.

## 6. Main Application Navigation

Create a professional sidebar navigation with the following sections:

### Main Menu

- Dashboard
- Game Library
- Events
- Live Game Controller

### Resource Management

- Player Masterlist
- Team Management
- Random Player Picker
- Question Bank
- Question Packs
- Media Library
- Categories

### Reports

- Game History
- Leaderboard
- Player Participation

### Settings

- Game Settings
- Display Settings
- Sound Settings
- Backup and Restore
- System Settings

Do not create login, registration, profile, or user management pages.

## 7. Dashboard

Create a modern administrative dashboard containing:

- Total registered players
- Total available games
- Total questions
- Total media files
- Total completed game sessions
- Available and excluded participants
- Local storage usage
- Recently played games
- Recent events
- Quick launch game cards
- Quick actions
- Recent winners
- Game participation statistics

All dashboard statistics must come from real database records.

Do not use hardcoded dashboard statistics.

## 8. Centralized Game Library

Create a visually attractive game library containing the following initial game modules:

1. Family Feud
2. Pinoy Henyo
3. Name the Tune - Movie and TV Soundtracks
4. Guess the Voice - Celebrity and Personality Edition
5. Guess the Song Title
6. Sing It and Guess the Title
7. Guess the Movie
8. Question and Answer - Flip Card Challenge

Each game card must display:

- Game cover artwork or locally bundled illustration
- Game title
- Description
- Game category
- Supported player modes
- Default timer
- Available question count
- Configure button
- Play button

Include search and category filtering.

The system must support adding new game modules through the game registry in the future.

Do not imply that a completely new game mechanic can be created through the UI unless that functionality is actually implemented.

## 9. Player Masterlist

Create a permanent centralized database of players.

The administrator must register players only once and reuse them for all future games and events.

### Player Information

- Unique player ID
- First name
- Last name
- Display name
- Department or group, optional
- Profile picture, optional
- Active or archived status
- Notes, optional
- Date created
- Date updated

### Features

- Add player
- Edit player
- Archive player
- Restore archived player
- Search players
- Filter by department
- Sort players alphabetically
- Bulk import using CSV or Excel
- Export player list
- Select multiple players
- Select all or deselect all
- Randomly select players
- View participation history

### Participation Rules

Players must be allowed to decline participation.

Support exclusion at both the event and individual game-session levels.

Excluding a player must not permanently delete or archive their master record.

An excluded player must not appear in random player selection or random team generation for that session.

A player can be included again in another game or event.

Prevent duplicate player assignments within the same game session.

## 10. Team Management

Allow the administrator to create and configure teams before starting a game.

Support:

- Default Team A and Team B
- Custom team names
- Custom team colors
- Optional team logo
- Variable number of teams where supported by the game
- Manual player assignment
- Random balanced team generation
- Transfer players between teams
- Remove players from teams
- Reusable team templates
- Individual player mode
- Team-based game mode
- Display team members on the projection screen when requested

Use drag-and-drop or accessible assignment controls for team configuration.

Team assignments must be saved as session-specific snapshots to preserve historical game results.

## 11. Random Player Picker

Create a standalone random player selection module.

Features:

- Select from the permanent player masterlist.
- Include or exclude selected players.
- Pick one or multiple players.
- Randomly select teams.
- Option to prevent repeated winners.
- Reset selection history.
- Animated spinning wheel.
- Animated name shuffle.
- Countdown before selection.
- Sound effects.
- Winner announcement.
- Confetti animation.
- Projection display integration.

Use unbiased random selection from the eligible player pool.

The selected result must be consistent between the administrator and projection screens.

The administrator must control when the selection begins and whether the result is accepted or redrawn.

## 12. Local Media Library

Build a complete local media management module.

All media files must be uploaded to and stored on the local filesystem of the host computer.

Do not store large binary files directly in PostgreSQL.

Store media metadata and relative file references in PostgreSQL.

### Supported Media Categories

- Songs
- Movie clips
- Voice clips
- Pictures
- Sound effects
- Background images
- Game cover artwork

### Supported File Formats

- Audio: MP3, WAV, OGG
- Video: MP4, WebM
- Images: JPG, JPEG, PNG, WebP

Validate actual playback compatibility and provide clear errors for unsupported encodings.

### Media Features

- Single file upload
- Multiple file upload
- Drag-and-drop upload
- Upload progress indicator
- File validation
- Media preview
- Image thumbnails
- Audio preview
- Video preview
- Search and filtering
- Categories and tags
- Rename media
- Edit metadata
- Archive media
- Delete unused media
- File size display
- Storage usage monitoring
- Duplicate file detection using checksums
- Volume configuration
- Media start timestamp
- Media end timestamp
- Playback duration
- Question-to-media assignment

Prevent accidental deletion of media files referenced by questions or active game sessions.

Use unique generated filenames internally.

Protect against path traversal, invalid file types, unsafe filenames, and excessively large uploads.

Support HTTP range requests for efficient audio and video playback.

Do not load entire large video files into application memory unnecessarily.

## 13. Media Performance Requirements

Optimize local media playback for live events.

Implement:

- Preloading of upcoming media clips
- Lazy loading of media thumbnails
- Browser-compatible media formats
- Efficient local file serving
- Audio and video playback buffering
- Media readiness indicators
- Pre-game media availability checks
- Configurable playback start and end positions
- Graceful handling of missing or corrupted media

Gameplay must not depend on YouTube, Spotify, external CDNs, or remote streaming services.

Bundle essential icons, fonts, sound effects, and visual assets locally.

Only include original, public-domain, or appropriately licensed demonstration assets.

## 14. Question and Answer Bank

Create a centralized question management module.

All games must use the reusable question bank while supporting their individual question structures.

### Question Information

- Question ID
- Game type
- Question title or text
- Category
- Difficulty
- Question pack
- Correct answers
- Alternative accepted answers
- Answer rankings
- Answer points
- Optional clues
- Optional explanation
- Associated media
- Optional reveal media
- Optional timer override
- Active or archived status
- Date created
- Date updated

### Features

- Create questions
- Edit questions
- Duplicate questions
- Archive questions
- Restore questions
- Search questions
- Filter by game
- Filter by category
- Filter by difficulty
- Bulk import questions
- Export questions
- Create question packs
- Assign questions to multiple packs
- Reorder questions
- Randomize question selection
- Preview questions
- Preview associated media
- Track previous question usage
- Prevent repeated questions within the same game session

Correct answers must remain private in the host interface until intentionally revealed on the projection screen.

Pinoy Henyo is an intentional exception because its secret word is normally shown to the audience while the guessing player faces away from the display.

Do not send unrevealed answers to the public projection client.

## 15. Event Management

Create an event management module for organizing multiple games under one event.

### Event Information

- Event name
- Description
- Event date
- Venue, optional
- Event theme
- Company or organization logo
- Event participants
- Included and excluded players
- Event teams
- Game lineup
- Event status

Example:

Company Christmas Party 2026

Game lineup:

1. Family Feud
2. Pinoy Henyo
3. Name the Tune - Movie and TV Soundtracks
4. Guess the Voice - Celebrity and Personality Edition
5. Guess the Song Title
6. Sing It and Guess the Title
7. Guess the Movie
8. Question and Answer - Flip Card Challenge

Allow the administrator to reorder the games and launch them individually.

Support quick play without creating an event.

Store event results, game winners, and an optional overall leaderboard.

Use configurable event points if comparing games with different scoring systems.

## 16. Custom Game Configuration

Each game must have independent default settings.

Allow the administrator to override default settings before starting a session.

### Common Settings

- Game title
- Number of players
- Number of teams
- Custom team names
- Number of rounds
- Number of questions
- Timer duration
- Points per correct answer
- Incorrect answer penalty
- Score multiplier
- Question order
- Sound effects
- Background music
- Countdown sound
- Warning duration
- Answer reveal behavior
- Media playback duration
- Media volume
- Game theme
- Winner announcement animation

Only display settings relevant to the selected game.

### Timer Requirements

Create a reusable countdown timer engine.

Support:

- Custom minutes and seconds
- Start
- Pause
- Resume
- Reset
- Add time
- Subtract time
- Unlimited or disabled timer
- Timer expiration
- Visual warning
- Audio warning
- Automatic or manual action after expiration
- Per-question timer overrides

Example default timers:

- Family Feud: 30 seconds
- Pinoy Henyo: 120 seconds
- Guess the Song Title: 15 seconds
- Guess the Voice: 20 seconds
- Guess the Movie: 30 seconds

These are editable defaults, not fixed limits.

The timer must remain consistent between the host and projection screens.

Use server-authoritative timer state and timestamps instead of independent countdown timers in each browser.

## 17. Game Module — Family Feud

Create a complete host-controlled Family Feud-style game.

### Game Mechanics

- Two competing teams
- Custom team names
- Face-off round
- Configurable survey questions
- Multiple ranked answers
- Individual answer points
- Hidden answer tiles
- Correct answer reveal
- Wrong answer strike
- Configurable maximum strikes
- Pass or play decision
- Active team indicator
- Steal opportunity
- Round point accumulation
- Double or triple point rounds
- Team scoreboards
- Winner announcement

### Host Control Panel

The administrator must be able to:

- View all correct answers.
- View answer points.
- Reveal individual answers.
- Hide an accidentally revealed answer through an undo operation.
- Reveal all remaining answers without automatically awarding points.
- Add or remove strikes.
- Switch active teams.
- Start the steal opportunity.
- Approve or reject the steal answer.
- Award round points.
- Adjust team scores.
- Undo the previous scoring action.
- Control the timer.
- Proceed to the next question.
- End the game.

Implement explicit round states to prevent awarding the same round points multiple times.

### Projection Interface

Display:

- Game title
- Current question
- Hidden answer board
- Animated answer reveals
- Answer rankings
- Answer points
- Team names
- Team scores
- Round points
- Active team
- Strike indicators
- Countdown timer
- Round multiplier
- Winner announcement

Use professional game-show-style animations and sound effects.

## 18. Game Module — Pinoy Henyo

Create a complete Pinoy Henyo game.

### Game Mechanics

- Individual pairs or teams
- Secret words
- Word categories
- Configurable countdown timer
- Correct answer
- Pass or skip
- Incorrect answer penalty, optional
- Multiple words per turn
- Configurable scoring
- Winner announcement

### Categories

- Tao
- Bagay
- Hayop
- Lugar
- Pagkain
- Pangyayari
- Custom categories

### Host Controls

- Select participating players.
- Select guessing player and teammate.
- Select word category.
- Randomly select a word.
- Start, pause, and reset the timer.
- Mark correct.
- Mark incorrect.
- Pass to the next word.
- Adjust points.
- End the turn.
- Switch players or teams.

### Projection Interface

Display:

- Large secret word
- Category
- Current player or team
- Large countdown timer
- Current score
- Correct or pass animation
- Time-up animation
- Winner display

The guessing player must physically face away from the projection display.

Provide an optional standby screen that hides the secret word before the turn starts.

## 19. Game Module — Guess the Song Title

Create an audio-based guessing game using the local media library.

### Question Configuration

- Song title
- Artist
- Album, optional
- Genre
- Difficulty
- Audio file
- Start timestamp
- End timestamp
- Alternative accepted answers
- Points
- Optional reveal image

### Host Controls

- Play audio
- Pause audio
- Stop audio
- Replay audio
- Change playback volume
- Control timer
- Mark correct
- Mark incorrect
- Award points
- Reveal song title
- Reveal artist
- Proceed to the next song

### Projection Interface

Display:

- Game title
- Question number
- Audio waveform or visualizer
- Countdown timer
- Current team or player
- Scoreboard
- Animated answer reveal
- Optional album artwork

Do not expose filenames, song titles, artist information, or embedded media metadata before the answer is revealed.

## 20. Game Module — Guess the Voice

Create a voice-based guessing game.

Support guessing:

- Voice actor
- Celebrity voice
- Character voice
- Cartoon character
- Anime character
- Other configured voice categories

### Question Configuration

- Voice audio or video clip
- Correct answer
- Character name, optional
- Actor name, optional
- Alternative accepted answers
- Optional clue
- Optional reveal image
- Playback timestamps
- Timer
- Points

### Host Controls

- Play, pause, stop, and replay voice clips.
- Show clues.
- Validate verbal answers.
- Award points.
- Reveal the correct answer.
- Display the character or actor image.
- Proceed to the next question.

### Projection Interface

Display:

- Animated audio visualization
- Question number
- Timer
- Optional clues
- Current score
- Correct answer reveal
- Associated reveal image

## 21. Game Module — Guess the Movie

Create a movie-based guessing game.

### Supported Question Modes

- Guess from a movie clip
- Guess from an image
- Guess from movie dialogue
- Guess from an audio clip
- Guess from an emoji clue
- Guess from a text description

### Question Configuration

- Movie title
- Release year, optional
- Genre
- Difficulty
- Video, audio, or image file
- Start timestamp
- End timestamp
- Alternative accepted answers
- Optional clue
- Optional reveal poster
- Points

### Host Controls

- Play, pause, stop, and replay media.
- Control playback volume.
- Start or pause the timer.
- Show clues.
- Validate answers.
- Award points.
- Reveal the movie title.
- Show the movie poster.
- Proceed to the next question.

### Projection Interface

Display:

- Movie clip or image
- Countdown timer
- Question number
- Current team or player
- Scoreboard
- Movie title reveal
- Optional movie poster
- Correct and incorrect answer animations

## 22. Administrator Live Game Controller

Create a private game controller for every game.

The administrator must be able to control all gameplay without interacting directly with the projected display.

Include common controls:

- Start game
- Pause game
- Resume game
- Restart round
- Next question
- Previous question
- Reveal answer
- Correct answer
- Wrong answer
- Skip question
- Add points
- Deduct points
- Undo last action
- Change active player
- Change active team
- Timer controls
- Play sound
- Stop sound
- Mute audio
- Media playback controls
- Show standings
- End game
- Emergency pause
- Open projection window

The host interface must show:

- Private answers
- Current question
- Upcoming question preview
- Game status
- Player and team information
- Score information
- Media readiness
- Projection connection status
- Recent game actions

Add configurable keyboard shortcuts for frequently used controls.

Disable conflicting actions when the current game state does not permit them.

Require confirmation for destructive actions such as restarting or ending a game.

## 23. Dedicated Projection Display

Create a separate public-facing projection interface.

The system will use one laptop or desktop computer and one external projector or TV.

The computer will use Windows extended display mode, not duplicate display mode.

The host panel remains on the laptop screen.

The public game interface runs in a separate browser window on the projector.

### Projection Requirements

- Full-screen display
- 16:9 widescreen layout
- Optimized for 1920 × 1080
- Responsive scaling for other display resolutions
- Large readable typography
- High contrast
- No sidebar
- No admin buttons
- No browser-dependent external assets
- No unrevealed answers
- No private configuration information
- Real-time score updates
- Real-time timer updates
- Real-time answer reveals
- Smooth animations
- Game-specific visual themes
- Automatic state restoration after refresh

Create an Open Projection button that opens the display in a separate browser window.

Allow the administrator to manually move the window to the external display and enable fullscreen.

Do not assume that browser permissions allow automatic placement on the second monitor.

### Projection Screen Modes

- Standby screen
- Event welcome screen
- Game introduction
- Player selection
- Team presentation
- Gameplay
- Pause screen
- Answer reveal
- Scoreboard
- Leaderboard
- Winner announcement
- Event completion

The projection screen must be read-only with respect to gameplay controls.

Provide a preflight button to test projection audio and fullscreen behavior before the event.

## 24. Real-Time Communication

Use Socket.IO to synchronize the administrator and projection interfaces.

Implement a server-authoritative game session state.

Support real-time events for:

- Session creation
- Game start
- Game pause
- Game resume
- Game completion
- Question changes
- Answer reveals
- Strike updates
- Score updates
- Timer updates
- Team changes
- Player selection
- Media playback
- Projection status
- Winner announcement

Use Socket.IO rooms scoped to game sessions.

Separate host state from public projection state.

Projection state must contain only information intended for the audience.

Implement:

- State snapshots
- Reconnection handling
- Session recovery
- State versioning
- Idempotent gameplay commands
- Validation of game actions
- Protection against duplicate score transactions

The projection display must recover the latest authoritative state when refreshed or reconnected.

Media playback commands must be synchronized with the active session and avoid duplicate audio playing from both windows.

The projection should be the primary gameplay audio output. Host preview audio must be explicitly controlled.

## 25. Database Design

Design a normalized PostgreSQL database using Prisma.

Include appropriate primary keys, foreign keys, unique constraints, indexes, timestamps, and relationships.

Recommended database entities:

- players
- departments
- events
- event_players
- teams
- team_members
- games
- game_settings
- categories
- question_packs
- question_pack_items
- questions
- answers
- media_assets
- question_media
- event_games
- game_sessions
- session_players
- session_teams
- session_team_members
- game_rounds
- game_responses
- game_scores
- game_results
- system_settings
- activity_logs

Do not create a users table or authentication-related tables.

Use JSONB for validated game-specific configuration and state when appropriate.

Keep shared relational information normalized.

Maintain historical snapshots of:

- Player display names
- Team names
- Team members
- Questions
- Answers
- Media references
- Game rules
- Timer settings
- Scores

Editing a master record must not invalidate previous game results.

Use transactions for critical score and session updates.

## 26. API Design

Implement clean REST API endpoints for:

- Dashboard statistics
- Players
- Teams
- Departments
- Events
- Games
- Game settings
- Categories
- Questions
- Question packs
- Media uploads
- Game sessions
- Game results
- Leaderboards
- Backup and restore
- System settings
- Application health checks

Use consistent response formats.

Implement:

- Input validation
- Pagination
- Searching
- Filtering
- Sorting
- Error handling
- Database error handling
- File upload validation
- Meaningful error messages

Do not implement authentication middleware.

Restrict network exposure through local-only server configuration and appropriate origin validation.

## 27. Application Routes

Create routes similar to:

```text
/
 /dashboard
 /games
 /players
 /teams
 /player-picker
 /questions
 /question-packs
 /media
 /categories
 /events
 /history
 /leaderboard
 /reports/participation
 /settings/games
 /settings/display
 /settings/sound
 /settings/backup
 /settings/system
 /games/:gameId/configure
 /play/:sessionId
 /display/:sessionId
```

Use a single dynamic projection route that selects the correct game display component based on the game registry.

## 28. Gameplay Session Workflow

The complete workflow must be:

1. Open the application directly to the dashboard.
2. Register or import players.
3. Upload local media files.
4. Create questions and answers.
5. Organize question packs.
6. Optionally create an event.
7. Select a game from the game library.
8. Select included and excluded players.
9. Create teams or select individual participants.
10. Configure timer, rounds, scoring, and game rules.
11. Select questions or a question pack.
12. Validate required resources.
13. Open the projection window.
14. Test projection and audio.
15. Display players or teams.
16. Start gameplay.
17. Validate answers manually.
18. Update scores and reveal answers.
19. Complete rounds.
20. Announce winners.
21. Save results.
22. Return to the game library or launch the next game.

## 29. Game History and Reports

Store completed game sessions permanently.

Display:

- Game name
- Event name
- Date played
- Participating players
- Participating teams
- Final scores
- Winner
- Number of rounds
- Questions used
- Game duration
- Correct answers
- Incorrect answers
- Game status

Support filtering by:

- Event
- Game
- Player
- Team
- Date range

Include:

- Overall leaderboard
- Event leaderboard
- Player participation statistics
- Game usage statistics
- Export results to CSV or Excel

Use actual database records for all reports.

## 30. UI/UX Design Requirements

Create a premium, professional, modern administrative dashboard and visually exciting game presentation interfaces.

Avoid a generic, unfinished CRUD appearance.

### Administrative Interface

Use:

- Clean sidebar
- Consistent spacing
- Professional typography
- Clear visual hierarchy
- Modern cards
- Responsive data tables
- Search and filter controls
- Dialogs and confirmation modals
- Toast notifications
- Loading skeletons
- Empty states
- Meaningful error states
- Light and dark modes
- Accessible keyboard navigation

The host controller should be efficient, organized, and easy to operate during live events.

### Projection Interface

Use:

- Large typography
- Bold game titles
- High-contrast colors
- Cinematic transitions
- Animated countdowns
- Game-show-style answer reveals
- Score animations
- Confetti effects
- Animated strikes
- Winner celebrations
- Locally bundled sound effects

Every game should have its own distinct visual identity.

Suggested themes:

- Family Feud: blue and gold game-show theme
- Pinoy Henyo: vibrant red, yellow, and blue
- Guess the Song Title: neon purple and blue
- Guess the Voice: cinematic purple and dark tones
- Guess the Movie: dark cinematic black and gold

Also provide a reusable Christmas theme using red, green, gold, Christmas lights, and festive animations.

Do not permanently restrict the application to Christmas branding.

## 31. System Settings

Provide global settings for:

- Application name
- Company logo
- Default theme
- Default language
- Default sound volume
- Default projection theme
- Animation intensity
- Reduced motion
- Local media storage path
- Upload file size limits
- Default timer settings
- Backup location

Support English and Filipino question content.

Ensure Unicode text is handled correctly.

## 32. Reliability and Recovery

Live events require stable gameplay.

Implement:

- Automatic saving of active game sessions
- Recovery after accidental page refresh
- Recovery after application restart
- Undo scoring actions
- Undo accidental answer reveals
- Protection against duplicate actions
- Database transaction handling
- Media availability validation
- Global error boundaries
- Reconnection indicators
- Emergency pause
- Emergency mute
- Projection standby mode

After an unexpected application restart, restore the previous game in a paused state so the administrator can safely resume.

Do not silently continue gameplay or expire a timer while the host is recovering the application.

## 33. Backup and Restore

Provide a backup solution covering both PostgreSQL records and local media files.

Support:

- Manual backup
- Backup history
- Backup manifest
- Database backup
- Media backup
- Configuration backup
- Restore validation
- Restore confirmation

Include the necessary PostgreSQL backup and restore utilities in the setup documentation.

Never overwrite existing data during restoration without explicit confirmation.

Create a recovery backup before applying a destructive restore.

## 34. Development Standards

Follow these engineering principles:

- Clean architecture
- Separation of concerns
- Modular design
- Reusable components
- DRY
- SOLID where appropriate
- Strong TypeScript typing
- Consistent naming conventions
- Centralized error handling
- Secure local file handling
- Maintainable database design
- Accessible UI
- Performance optimization

Avoid:

- Oversized components
- Duplicate game logic
- Unnecessary abstractions
- Hardcoded production data
- Hardcoded absolute machine-specific paths
- Placeholder functionality
- Fake API responses
- Unnecessary microservices
- Authentication features
- External runtime dependencies
- Buttons that have no implemented functionality

Use environment variables for database credentials, ports, storage paths, and environment-specific configurations.

Include a complete `.env.example` without real credentials.

## 35. Seed Data

Create database seed data for development and demonstration.

Include:

- 20 sample players
- Sample departments
- Four sample teams
- One sample Christmas party event
- Eight registered game modules
- Sample game settings
- At least 10 Family Feud questions
- At least 20 Pinoy Henyo words
- Sample song questions
- Sample voice questions
- Sample movie questions
- Sample question packs
- Sample categories

Clearly identify invented survey scores as demonstration data.

Use original or appropriately licensed local demonstration media when available.

If media cannot be included, provide clearly identified sample questions awaiting uploads, and make their readiness status visible.

Never create broken file references or pretend missing media can be played.

## 36. Testing Requirements

Create meaningful automated tests for:

- Player CRUD
- Player exclusion
- Team assignment
- Balanced random team generation
- Question management
- Media upload
- Media validation
- Timer engine
- Score calculations
- Family Feud answer reveals
- Family Feud strike and steal mechanics
- Pinoy Henyo scoring
- Media-based game scoring
- Session recovery
- Real-time synchronization
- Projection refresh recovery
- Duplicate score prevention
- Private answer visibility
- Backup and restore validation

Test at least one complete gameplay flow for every initial game module.

Use Playwright with separate browser pages to test the host and projection interfaces together.

Verify that unrevealed answers and private metadata are absent from projection API responses and socket payloads.

Run linting, type checking, tests, and production builds before declaring the system complete.

## 37. Development Scripts

Configure root-level Bun scripts so the project can be operated easily.

Provide equivalent commands for:

```bash
bun install
bun run dev
bun run dev:web
bun run dev:api
bun run build
bun run start
bun run lint
bun run typecheck
bun run test
bun run test:e2e
bun run db:generate
bun run db:migrate
bun run db:seed
bun run db:studio
```

All documented scripts must actually exist and work.

Configure the frontend and backend to start together using the main development command.

## 38. Local Deployment

The primary deployment environment is Windows 10 or Windows 11.

Support:

- Existing local PostgreSQL installation
- Bun installation
- Node.js installation
- VS Code development
- Local media storage
- Localhost application hosting
- HDMI-connected projector
- Windows extended display mode
- Offline gameplay

Do not assume PostgreSQL must be installed again if it already exists.

Provide database configuration instructions using the existing local PostgreSQL server.

Docker must remain optional, not mandatory.

Provide an optional Windows startup script that starts the application and opens the dashboard.

For production use, serve the built frontend and backend through a unified local application origin where practical.

## 39. Development Implementation Phases

Create a development checklist in `docs/IMPLEMENTATION_PLAN.md`.

Update the checklist as features are completed and verified.

### Phase 1 — Project Foundation

- Initialize the repository.
- Configure the monorepo.
- Install dependencies.
- Configure TypeScript.
- Configure frontend and backend.
- Configure PostgreSQL and Prisma.
- Configure shared packages.
- Create application layout.
- Create navigation.
- Create database migrations.

### Phase 2 — Resource Management

- Player masterlist
- Team management
- Categories
- Question bank
- Question packs
- Local media library
- Game settings

### Phase 3 — Core Game Engine

- Game registry
- Game session management
- Timer engine
- Score engine
- Player selection
- Socket.IO communication
- Projection interface
- Session persistence

### Phase 4 — Family Feud

Implement and test the complete Family Feud module first.

Use it to validate the architecture, game engine, host controls, and projection synchronization.

### Phase 5 — Additional Games

Implement:

- Pinoy Henyo
- Guess the Song Title
- Guess the Voice
- Guess the Movie

Reuse the shared engine and resources.

### Phase 6 — Event Features

- Event management
- Random player picker
- Event game lineup
- Leaderboard
- Game history
- Reports

### Phase 7 — Reliability and Deployment

- Backup and restore
- Error handling
- Session recovery
- Performance optimization
- Automated testing
- Production build
- Windows setup instructions
- Offline verification

## 40. Documentation Requirements

Create the following documentation:

- README.md
- docs/ARCHITECTURE.md
- docs/DATABASE_DESIGN.md
- docs/API_DOCUMENTATION.md
- docs/GAME_ENGINE.md
- docs/IMPLEMENTATION_PLAN.md
- docs/USER_GUIDE.md
- docs/PROJECTION_SETUP.md
- docs/MEDIA_MANAGEMENT.md
- docs/ADD_NEW_GAME.md
- docs/DEPLOYMENT.md
- docs/TESTING.md

The README must include:

- Project overview
- System requirements
- Installation steps
- Environment configuration
- PostgreSQL configuration
- Database migration
- Database seeding
- Development commands
- Production commands
- Media storage information
- Projector setup
- Troubleshooting

## 41. Codex Execution Instructions

You are responsible for implementing the actual application, not merely generating a proposal, architecture explanation, wireframe, or sample code.

Before implementation:

1. Inspect the current workspace.
2. Check installed development tools.
3. Identify existing files and configurations.
4. Preserve unrelated existing work.
5. Create the implementation plan.
6. Establish the database schema and architecture.
7. Begin implementation immediately.

During implementation:

- Work through the development phases in order.
- Create actual project files.
- Install required dependencies.
- Implement functional frontend and backend integrations.
- Run database migrations when a configured development database is available.
- Test each module before proceeding.
- Fix compilation and runtime errors.
- Update implementation documentation.
- Do not leave misleading placeholder functionality.
- Do not implement login or authentication.
- Do not replace PostgreSQL with temporary in-memory data.
- Do not use paid services or require cloud infrastructure.
- Do not perform destructive database operations without permission.

If database credentials or another essential prerequisite are unavailable, continue implementing everything that can be completed independently and document the exact remaining setup requirement.

If context or execution limits are reached, save the current implementation status in `docs/IMPLEMENTATION_PLAN.md` so the next Codex session can continue without repeating completed work.

Do not claim that unimplemented or untested features are complete.

## 42. Final Acceptance Criteria

The system is complete when:

- The application opens directly to the dashboard without login.
- Players can be permanently registered and reused.
- Players can be excluded without deleting their records.
- Teams can be created manually or randomly.
- Local media can be uploaded, stored, previewed, and played.
- Questions and answers can be created and reused.
- Each game has customizable timers and settings.
- All eight initial game modules are playable.
- The administrator can manually control all gameplay.
- A separate full-screen projection window works correctly.
- Projection and host interfaces synchronize in real time.
- Hidden answers remain private until intentional reveal.
- Scores and winners are saved.
- Historical records remain consistent.
- Active sessions can recover after refresh.
- Essential gameplay works without internet access.
- The application supports future game modules.
- Database migrations and seed scripts are available.
- Installation and deployment documentation is complete.
- Automated tests and production builds pass.

Start building GameHub now. Prioritize functionality, maintainability, gameplay reliability, and professional visual design.

---

# GAMEHUB — ADDITIONAL GAME MODULES AND REQUIREMENTS

Extend the GameHub centralized game system with the following game modules.

Retain all existing architecture, system requirements, database design, player management, local media storage, and projection functionality.

The system must remain:

- No login or authentication.
- Administrator-controlled.
- Single public projection screen.
- Local-first and offline-capable.
- Reusable for future events.
- Fully configurable questions, answers, players, teams, timers, and scoring.

## 1. Updated Centralized Game Library

The complete game library must include:

1. Family Feud
2. Pinoy Henyo
3. Name the Tune — Movie and TV Soundtracks
4. Guess the Voice — Celebrity and Personality Edition
5. Guess the Song Title
6. Sing It and Guess the Title
7. Guess the Movie
8. Question and Answer — Flip Card Challenge

Each game must have its own configuration, gameplay mechanics, host controller, projection interface, animations, and sound effects while sharing the centralized game engine.

---

## 2. Name the Tune — Movie and TV Soundtracks

### Game Description

Players must identify a movie, television series, superhero theme, or television commercial by listening to its main soundtrack, theme music, or instrumental audio.

### Sample Content

- Star Wars
- Harry Potter
- Superman
- Game of Thrones
- Mission: Impossible
- Jurassic Park
- The Avengers
- Titanic
- Disney movie themes
- Filipino television commercial jingles
- International television commercial jingles

These are editable sample question entries. The administrator will upload the corresponding audio files locally.

### Question Configuration

- Soundtrack name
- Movie, television series, or commercial title
- Category
- Audio file
- Start and end timestamps
- Playback duration
- Correct answer
- Alternative accepted answers
- Optional clue
- Reveal image or movie poster
- Difficulty
- Points
- Custom timer

### Game Flow

1. Select a player or team.
2. Display the question number.
3. Play the selected soundtrack.
4. Start the countdown timer.
5. Allow the player to answer verbally.
6. Administrator validates the answer.
7. Reveal the correct title and associated image.
8. Award points.
9. Proceed to the next soundtrack.

### Administrator Controls

- Play, pause, stop, and replay soundtrack.
- Adjust playback volume.
- Select playback duration.
- Start, pause, reset, or extend timer.
- Show clue.
- Mark correct or incorrect.
- Reveal soundtrack title.
- Reveal movie or television title.
- Award or deduct points.
- Skip question.
- Select next player or team.

### Projection Display

- Cinematic game title
- Animated audio waveform
- Large countdown timer
- Current player or team
- Team scores
- Hidden answer
- Animated correct answer reveal
- Movie poster or reveal image
- Correct and incorrect sound effects

Use a cinematic black, gold, and blue visual theme.

---

## 3. Guess the Voice — Celebrity and Personality Edition

### Game Description

Players must identify a celebrity, actor, comedian, news anchor, political personality, or fictional character by listening to a voice recording or impersonation.

Support both original recordings and clearly labeled impersonation recordings uploaded by the administrator.

### Sample Personalities

- Erap — Joseph Estrada
- FPJ — Fernando Poe Jr.
- Mike Enriquez — GMA news anchor
- Babalu
- Donald Trump
- Ferdinand Marcos Sr.
- Fidel V. Ramos
- Dolphy

### Additional Categories

- Filipino celebrities
- Filipino comedians
- News anchors
- Political personalities
- International celebrities
- Cartoon characters
- Anime characters
- Movie characters
- Voice actors
- Celebrity impersonations

### Question Configuration

- Personality name
- Display name
- Alternative accepted names
- Category
- Voice recording
- Optional video recording
- Reveal picture
- Optional clue
- Difficulty
- Playback duration
- Timer
- Points

### Game Flow

1. Display the active player or team.
2. Play a voice clip without revealing the person's identity.
3. Start the timer.
4. Player verbally guesses the personality.
5. Administrator validates the answer.
6. Reveal the personality's name and picture.
7. Award points.
8. Proceed to the next personality.

### Administrator Controls

- Play, pause, stop, and replay voice recording.
- Select audio segment.
- Show clues.
- Control timer.
- Mark correct or incorrect.
- Reveal personality name.
- Reveal personality picture.
- Award or deduct points.
- Select next question.

### Projection Display

- Large mystery silhouette
- Animated microphone or audio waveform
- Question number
- Timer
- Team or player score
- Mystery personality reveal animation
- Personality name and picture

Do not display original media filenames or answer-related metadata before the reveal.

Use a mysterious dark purple, blue, and neon visual theme.

---

## 4. Guess the Song Title

### Game Description

Players must identify a song by listening to a short portion of its original recording, instrumental, introduction, or chorus.

### Sample Songs

- Spaghetti Pababa
- Beer
- If I Ain't Got You
- So Sick
- Pantropiko
- Bang Bang

Allow the administrator to specify the correct artist and recording version because some song titles may have multiple versions.

### Song Categories

- OPM
- Filipino novelty songs
- Pop
- Rock
- R&B
- 1980s
- 1990s
- 2000s
- 2010s
- 2020s
- Christmas songs
- International songs
- Trending songs

### Question Configuration

- Song title
- Artist
- Album, optional
- Release year, optional
- Category
- Audio file
- Start timestamp
- End timestamp
- Playback duration
- Alternative accepted titles
- Reveal image
- Timer
- Points

### Game Flow

1. Select a participating player or team.
2. Play a short song clip.
3. Start the countdown.
4. Player guesses the song title verbally.
5. Administrator validates the answer.
6. Reveal the song title and artist.
7. Award points.
8. Proceed to the next song.

### Configurable Game Modes

- Guess the song title.
- Guess the artist.
- Guess both the title and artist.
- Guess the song introduction.
- Guess the instrumental.
- Guess the song from a short audio clip.

### Administrator Controls

- Play song.
- Pause song.
- Replay song.
- Stop playback.
- Configure playback timestamps.
- Adjust volume.
- Show clue.
- Reveal title.
- Reveal artist.
- Mark correct or incorrect.
- Award points.
- Control timer.

### Projection Display

- Animated music visualizer
- Vinyl record or music-themed animation
- Countdown timer
- Question number
- Team scores
- Mystery song card
- Song title reveal
- Artist reveal
- Optional album artwork

Use an energetic neon pink, purple, and blue music theme.

---

## 5. Sing It and Guess the Title

### Game Description

A player must sing or hum a selected song while their teammate or another participating team attempts to guess the song title.

The administrator controls player selection, song selection, answer validation, timer, and scoring.

### Sample Songs

- Dancing Queen
- Breathless
- Thinking Out Loud
- You

### Supported Game Modes

#### Mode A — Sing and Guess

The administrator privately provides the song title to the singer. The singer performs the song without explicitly saying its title, while the other players attempt to identify it.

#### Mode B — Hum and Guess

The selected player must hum the melody without using lyrics or saying the song title.

#### Mode C — Instrumental Challenge

The system plays a locally stored instrumental track while the selected player sings along. Other players must guess the song title.

#### Mode D — Continue Singing

The system plays a short audio clip and stops at a configured timestamp. The player must continue singing. The administrator manually validates the performance and song title according to the selected rules.

### Question Configuration

- Song title
- Artist
- Category
- Optional instrumental file
- Optional reference audio
- Playback timestamps
- Singing instructions
- Difficulty
- Timer
- Points
- Reveal image

### Game Flow

1. Select a singer.
2. Select the guessing player or team.
3. Randomly select a song.
4. Privately show the song title to the singer through the administrator.
5. Display the singer's name on the projector.
6. Start the countdown timer.
7. Singer performs the song.
8. Other players guess the title.
9. Administrator validates the answer.
10. Reveal the song title publicly.
11. Award points.
12. Select the next singer.

### Administrator Controls

- Randomly select singer.
- Manually select singer.
- Randomly select song.
- Show private song title.
- Select guessing team.
- Choose game mode.
- Play instrumental.
- Pause or stop instrumental.
- Start, pause, reset, or extend timer.
- Mark correct or incorrect.
- Pass to another song.
- Reveal song title.
- Award points.

### Projection Display

- Game title
- Selected singer's name
- Guessing player or team
- Animated microphone
- Singing instructions
- Countdown timer
- Music-themed animation
- Hidden song title
- Correct answer reveal
- Scoreboard
- Celebration animation

Do not show the song title on the projection screen before the administrator reveals it.

Use a colorful karaoke-stage theme with neon lights, spotlights, and microphone animations.

Microphone recording, automatic singing recognition, and automatic pitch scoring are not required.

---

## 6. Question and Answer — Flip Card Challenge

### Game Description

An interactive question-and-answer game using animated cards. The administrator selects a numbered card to reveal a question. Players answer verbally, and the administrator flips the card again to reveal the correct answer.

Support individual and team-based competition.

### Question Categories

- General knowledge
- Filipino culture
- Christmas trivia
- Company trivia
- Movies
- Music
- Celebrities
- History
- Science
- Technology
- Food
- Sports
- Riddles
- Funny questions
- Custom categories

### Question Configuration

- Question text
- Correct answer
- Alternative accepted answers
- Category
- Difficulty
- Points
- Timer
- Optional clue
- Optional question image
- Optional answer image
- Optional audio
- Optional video
- Card number

### Card States

Each card must support:

- Unopened
- Selected
- Question revealed
- Timer running
- Answer revealed
- Correct
- Incorrect
- Skipped
- Completed

### Game Modes

#### Mode A — Numbered Mystery Cards

Display a grid of numbered cards. Players choose a number, and the administrator opens the corresponding card.

#### Mode B — Category Challenge

Display cards grouped by question category.

#### Mode C — Difficulty Challenge

Display cards with different difficulty levels and point values.

#### Mode D — Random Question

Automatically select an unused question from the configured question pack.

### Game Flow

1. Display available mystery cards.
2. Select a player or team.
3. Player verbally chooses a card number.
4. Administrator selects the card.
5. Animate the card flipping to reveal the question.
6. Start the timer.
7. Player answers verbally.
8. Administrator validates the answer.
9. Flip or transition the card to reveal the correct answer.
10. Award points.
11. Mark the card as completed.
12. Return to the card selection board.

### Administrator Controls

- Configure number of cards.
- Select grid layout.
- Select question pack.
- Randomize cards.
- Open selected card.
- Reveal question.
- Reveal answer.
- Show clue.
- Start, pause, reset, or extend timer.
- Mark correct or incorrect.
- Award or deduct points.
- Return to card board.
- Skip question.
- Undo last action.
- Reset card board.

### Projection Display

- Game title
- Animated grid of numbered cards
- Configurable card layout
- Category indicators
- Point values, optional
- Large question card
- 3D card-flip animation
- Countdown timer
- Correct answer reveal
- Completed card indicators
- Team scores
- Winner announcement

Support configurable card layouts such as:

- 2 × 3
- 3 × 3
- 3 × 4
- 4 × 4
- 4 × 5
- Custom grid

Ensure cards remain readable on a widescreen projection display.

Prevent completed cards from being selected again unless the administrator explicitly resets them.

Use smooth CSS or Motion-based 3D card-flip animations.

---

## 7. Shared Game Configuration

All additional games must integrate with the existing centralized configuration system.

Support:

- Individual and team mode
- Permanent player masterlist
- Manual player selection
- Random player selection
- Player exclusion
- Custom team names and colors
- Random team generation
- Custom timers
- Per-question timer overrides
- Custom number of rounds
- Custom points
- Incorrect answer penalties
- Question packs
- Random question selection
- Sequential question selection
- Prevent repeated questions
- Manual answer validation
- Manual answer reveal
- Sound effects
- Background music
- Projection themes
- Winner animations
- Game history
- Session recovery

## 8. Updated Default Game Settings

Use the following editable initial settings:

| Game                        | Default Timer | Questions/Rounds | Default Scoring       |
| --------------------------- | ------------: | ---------------: | --------------------- |
| Family Feud                 |    30 seconds |         5 rounds | Survey points         |
| Pinoy Henyo                 |   120 seconds |         5 rounds | 10 points             |
| Name the Tune               |    20 seconds |     10 questions | 10 points             |
| Guess the Voice             |    20 seconds |     10 questions | 10 points             |
| Guess the Song Title        |    15 seconds |     10 questions | 10 points             |
| Sing It and Guess the Title |    60 seconds |        10 rounds | 10 points             |
| Guess the Movie             |    30 seconds |     10 questions | 10 points             |
| Flip Card Challenge         |    30 seconds |         12 cards | Configurable per card |

All settings must be editable and saved permanently in the database.

## 9. Updated Game Module Structure

Update the game registry, frontend, backend, database seed data, routes, and tests to include:

```text
games/
├── family-feud/
├── pinoy-henyo/
├── name-the-tune/
├── guess-the-voice/
├── guess-the-song/
├── sing-it-guess-it/
├── guess-the-movie/
└── flip-card-challenge/
```

Each module must contain its own game logic, configuration schema, controller interface, projection interface, and tests.

Reuse the existing Guess the Song and Voice Actor implementations where applicable rather than creating duplicate modules.

Reuse the centralized timer, score engine, local media library, question bank, player management, and Socket.IO services.

## 10. Media Library Integration

Update the media library categories to include:

- Movie soundtracks
- Television series soundtracks
- Commercial jingles
- Original songs
- Instrumental songs
- Karaoke tracks
- Celebrity voice recordings
- Voice impersonations
- Movie clips
- Celebrity pictures
- Movie posters
- Question images
- Answer images
- Game sound effects
- Background music

All uploaded files must be stored locally.

Support using the same media asset across multiple questions and game modules.

Do not automatically download copyrighted recordings, movies, songs, or images. Create editable sample question entries and allow the administrator to upload media they have permission to use.

Clearly indicate when a question is missing its required media.

## 11. Implementation Instructions

Update the existing GameHub implementation plan and documentation to include all eight game modules.

Implement these as actual playable games, not static UI demonstrations.

Ensure that:

- Every administrator control works.
- Questions and answers are stored in PostgreSQL.
- Local media playback functions correctly.
- Every game supports customizable timers.
- Players can be reused across games.
- Excluded players cannot be randomly selected.
- Scores are saved correctly.
- The projection display synchronizes in real time.
- Hidden answers remain private until intentionally revealed.
- Every game can operate without internet access.
- The system remains expandable for future games.

Test every game individually and test the administrator and projection interfaces together.

Update the game library, dashboard statistics, question management, database seed data, implementation checklist, and final acceptance criteria.

Continue implementing the complete GameHub system without adding authentication or login functionality.
