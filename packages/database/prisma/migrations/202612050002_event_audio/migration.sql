ALTER TABLE "MediaAsset"
    ADD COLUMN "description" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "duration" DOUBLE PRECISION;

ALTER TABLE "Event" ADD COLUMN "customSoundboard" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "AudioCategory" (
    "name" TEXT PRIMARY KEY
);

CREATE TABLE "AudioPlaylist" (
    "id" TEXT PRIMARY KEY,
    "eventId" TEXT NOT NULL REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "name" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'once' CHECK ("mode" IN ('once', 'track', 'playlist', 'shuffle')),
    "autoNext" BOOLEAN NOT NULL DEFAULT true
);
CREATE INDEX "AudioPlaylist_eventId_idx" ON "AudioPlaylist"("eventId");

CREATE TABLE "AudioPlaylistTrack" (
    "id" TEXT PRIMARY KEY,
    "playlistId" TEXT NOT NULL REFERENCES "AudioPlaylist"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "mediaId" TEXT NOT NULL REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "position" INTEGER NOT NULL CHECK ("position" >= 0),
    "volume" DOUBLE PRECISION NOT NULL DEFAULT 1 CHECK ("volume" BETWEEN 0 AND 1),
    "start" DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK ("start" >= 0),
    "end" DOUBLE PRECISION CHECK ("end" > "start"),
    "fadeIn" DOUBLE PRECISION CHECK ("fadeIn" BETWEEN 0 AND 30),
    "fadeOut" DOUBLE PRECISION CHECK ("fadeOut" BETWEEN 0 AND 30),
    "manualCue" BOOLEAN NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX "AudioPlaylistTrack_playlistId_position_key" ON "AudioPlaylistTrack"("playlistId", "position");
CREATE INDEX "AudioPlaylistTrack_mediaId_idx" ON "AudioPlaylistTrack"("mediaId");

CREATE TABLE "SoundboardButton" (
    "id" TEXT PRIMARY KEY,
    "eventId" TEXT NOT NULL REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "mediaId" TEXT REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "position" INTEGER NOT NULL CHECK ("position" >= 0),
    "label" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "builtin" TEXT,
    "volume" DOUBLE PRECISION NOT NULL DEFAULT 1 CHECK ("volume" BETWEEN 0 AND 1),
    "loop" BOOLEAN NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX "SoundboardButton_eventId_position_key" ON "SoundboardButton"("eventId", "position");
CREATE INDEX "SoundboardButton_mediaId_idx" ON "SoundboardButton"("mediaId");

CREATE TABLE "RaffleAudioPreset" (
    "eventId" TEXT NOT NULL REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "tier" TEXT NOT NULL CHECK ("tier" IN ('minor', 'major', 'grand')),
    "suspenseId" TEXT REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "drumrollId" TEXT REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "celebrationId" TEXT REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "fade" DOUBLE PRECISION NOT NULL DEFAULT 1 CHECK ("fade" BETWEEN 0 AND 30),
    PRIMARY KEY ("eventId", "tier")
);
CREATE INDEX "RaffleAudioPreset_suspenseId_idx" ON "RaffleAudioPreset"("suspenseId");
CREATE INDEX "RaffleAudioPreset_drumrollId_idx" ON "RaffleAudioPreset"("drumrollId");
CREATE INDEX "RaffleAudioPreset_celebrationId_idx" ON "RaffleAudioPreset"("celebrationId");
