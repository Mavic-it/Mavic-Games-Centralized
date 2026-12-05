# Event Audio & Playlist

## Update an existing installation

From the GameHub project directory, run:

```powershell
bun run db:generate
bun run db:migrate
bun run build
bun run start
```

Open `http://localhost:4000/event-audio`. For development, run `bun run dev` and open `http://localhost:5173/event-audio`. PostgreSQL and FFmpeg are required locally. Internet access is needed for the initial package installation.

Migration `202612050002_event_audio` adds metadata fields to the existing media table and creates tables for custom categories, playlists, ordered cues, event soundboard buttons, and raffle presets. Existing media, events, and game records keep their IDs. Existing recordings with unknown duration can be measured through **Read duration** in the library. New GameHub backups include audio database records and files.

To restore a backup created before this migration, use the GameHub version that created the backup and then run the update commands above.

## Set up an event

1. Open **Event Audio & Playlist → Audio Library**. Upload one or more MP3, WAV, OGG, or M4A recordings. Preview local files, enter a title for each, and optionally assign a category, description, or tags. FFmpeg converts accepted audio to playable MP3 and strips embedded tags. An exact duplicate reuses the existing asset identified by its source SHA-256 hash.
2. Open **Event Playlists** and select or create an event. Events created here also appear in **Events**, where you can add participants and games. Add a playlist, select recordings, and drag tracks or use the move buttons. Open **Cue settings** to set volume, trim positions, fades, or a manual cue. A manual cue waits for Play or a direct track selection. With automatic advance off, the controller queues the next cue and waits for the operator.
3. Use **Duplicate playlist** or **Duplicate event** to reuse a setup. An event copy includes its playlists, soundboard, and raffle presets. Its audio records refer to the same library files.
4. If a recording is used in a playlist, soundboard, or raffle preset, the library shows the dependencies before deleting it. If a question, game default, global cue, or game session uses it, you can replace the file under the same asset ID or reassign eligible references. A shorter replacement can be refused when it would invalidate existing cues.

Audio files are stored under `STORAGE_PATH/media`. Adjust the per-file library limit in **Settings → Sound & Feedback → Local audio storage**. The server limit in `MAX_UPLOAD_MB` also applies. Changing the storage directory is a server configuration change. Stop GameHub, copy the existing storage directory to its new location, update `STORAGE_PATH` in `.env`, then restart.

## Run audio live

- Select the active event and playlist in **Live Audio Controller**, then press Play or cue a track directly. **Fade out** pauses at the current position. **Fade in** brings the music back. Loop and shuffle options are in the transport. The mini player appears throughout the host app while audio is active or queued.
- The mixer has independent music, question audio, and effects volumes and a master mute. The soundboard can play separate effects over music. A playing pad becomes a stop button for its effect. **Customize** manages the event's labels, recordings, colors, icons, order, volume, and looping.
- Set **Raffle presets** for minor, major, and grand prizes. Open **Raffle audio** in the live controller and select a tier. Fade the current music, start suspense and the drumroll, then select **Announce winner** to stop the drumroll, fade the suspense, and trigger the celebration. **Resume previous music** returns to the saved playback point. You can also cue any raffle playlist and use the soundboard manually.
- Use **Stop All Audio** in the live controller, mini player, or Settings to stop all three channels immediately. A subsequent play or cue command re-arms playback. You can assign an emergency stop shortcut in **Settings → Sound & Feedback**. Play and Next shortcuts apply while the Live Audio Controller is open.
- The host browser sends the audio to the selected Windows output device. The projection displays the game, feedback overlays, and muted video. GameHub's local server assigns the output to one host window at a time. Stop playback in the current window before operating from another one. The owner releases the output when it disconnects.

## Game audio

Each game can assign background music and individual start, right and wrong answer, countdown, time's up, round, and winner cues under **Settings → Game defaults → Edit defaults → Game audio**. Change them for a single session in **Advanced Settings → Game audio** during setup. Missing cues use global settings and built-in sounds.

Question audio plays on its own channel. Configure whether a question pauses or reduces music, and how much sound effects reduce it, in **Settings → Sound & Feedback → Transitions & ducking**. Game audio controls run while the host session is open. Opening another host module leaves the event playlist running. The browser may ask the operator to enable sound after a fresh load.

## Verify

```powershell
bun run lint
bun run typecheck
bun run test
bun run build
bun run test:e2e:isolated event-audio.spec.ts
```

The isolated runner uses a temporary PostgreSQL database and media folder. It restarts the local server and checks that the saved configurations and audio bytes remain available.
