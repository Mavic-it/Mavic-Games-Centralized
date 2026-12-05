import { Router } from "express";
import { access } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { db } from "../../../packages/database/src";
import type { Prisma } from "../../../packages/database/generated/client";
import {
  audioCategories,
  defaultButtons,
  gameSoundKeys,
  playlistSchema,
  raffleSchema,
  soundboardSchema,
  type GameSoundKey,
} from "../../../packages/shared/src/event-audio";
import { soundSettings } from "../../../packages/shared/src/sound-settings";
import { mediaDuration } from "./media-processing";

export const maxUploadMb = Math.min(
  2047,
  Math.max(1, Number(process.env.MAX_UPLOAD_MB) || 250),
);
export const mediaWrite = <T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
) =>
  db.$transaction(
    async (tx) => {
      // Serialize changes to audio references, including settings stored in JSON.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(74829410)`;
      return operation(tx);
    },
    { timeout: 30000, maxWait: 10000 },
  );

export async function validateAudio(
  tx: Prisma.TransactionClient,
  storage: string,
  ids: (string | null | undefined)[],
) {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  const files = await tx.mediaAsset.findMany({
    where: {
      id: { in: unique },
      archived: false,
      mime: { startsWith: "audio/" },
    },
  });
  if (files.length !== unique.length)
    throw Error("Choose available audio files from the library.");
  await Promise.all(
    files.map((file) => access(path.join(storage, "media", file.filename))),
  );
  return new Map(files.map((file) => [file.id, file]));
}

export function soundIds(
  config: Partial<Record<GameSoundKey | "backgroundMusicId", string | null>>,
) {
  return [config.backgroundMusicId, ...gameSoundKeys.map((key) => config[key])];
}

export async function audioUploadLimit(storage: string) {
  const record = await db.systemSetting.findUnique({ where: { key: "sound" } });
  return {
    storage: path.join(storage, "media"),
    maxUploadMb,
    effectiveUploadMb: Math.min(
      maxUploadMb,
      soundSettings(record?.value).audioUploadMb ?? maxUploadMb,
    ),
  };
}

export async function audioReferences(
  tx: Prisma.TransactionClient,
  id: string,
) {
  const tracks = await tx.audioPlaylistTrack.count({ where: { mediaId: id } });
  const buttons = await tx.soundboardButton.count({ where: { mediaId: id } });
  const raffle = await tx.raffleAudioPreset.count({
    where: {
      OR: [{ suspenseId: id }, { drumrollId: id }, { celebrationId: id }],
    },
  });
  const questions = await tx.questionMedia.count({ where: { mediaId: id } });
  const globals = await tx.systemSetting.findUnique({
    where: { key: "sound" },
  });
  const games = await tx.game.findMany({ select: { settings: true } });
  const sessions = await tx.$queryRaw<
    { count: number }[]
  >`SELECT COUNT(*)::int AS count FROM "GameSession" WHERE strpos("state"::text, to_jsonb(${id}::text)::text) > 0`;
  return {
    tracks,
    buttons,
    raffle,
    questions,
    settings: soundIds(soundSettings(globals?.value)).includes(id),
    games: games.filter((game) =>
      soundIds((game.settings ?? {}) as Record<string, string | null>).includes(
        id,
      ),
    ).length,
    sessions: sessions[0].count,
  };
}

export async function detachAudio(tx: Prisma.TransactionClient, id: string) {
  await tx.audioPlaylistTrack.deleteMany({ where: { mediaId: id } });
  await tx.soundboardButton.updateMany({
    where: { mediaId: id },
    data: { mediaId: null },
  });
  for (const key of ["suspenseId", "drumrollId", "celebrationId"] as const) {
    await tx.raffleAudioPreset.updateMany({
      where: { [key]: id },
      data: { [key]: null },
    });
  }
}

const playlistInclude = {
  tracks: { orderBy: { position: "asc" }, include: { media: true } },
} as const;
const eventSelect = { id: true, name: true, date: true } as const;
const eventName = z.string().trim().min(1).max(150);

export function eventAudioRoutes(storage: string) {
  const router = Router();
  router.get("/limits", async (_, res) => {
    res.json(await audioUploadLimit(storage));
  });
  router.get("/library/:id/references", async (req, res) => {
    res.json(await audioReferences(db, req.params.id));
  });
  router.get("/library/:id/duration", async (req, res) => {
    const file = await db.mediaAsset.findUniqueOrThrow({
      where: { id: req.params.id },
    });
    if (!file.mime.startsWith("audio/"))
      throw Error("Choose an audio recording.");
    const duration =
      file.duration ??
      (await mediaDuration(path.join(storage, "media", file.filename)));
    if (file.duration === null)
      await db.mediaAsset.updateMany({
        where: { id: file.id, filename: file.filename },
        data: { duration },
      });
    res.json({ duration });
  });
  router.get("/library", async (_, res) => {
    const [assets, categories] = await Promise.all([
      db.mediaAsset.findMany({
        where: { mime: { startsWith: "audio/" }, archived: false },
        orderBy: { createdAt: "desc" },
      }),
      db.audioCategory.findMany({ orderBy: { name: "asc" } }),
    ]);
    res.json({
      assets,
      categories: [
        ...new Set([
          ...audioCategories,
          ...categories.map((c) => c.name),
          ...assets.map((a) => a.category),
        ]),
      ],
    });
  });
  router.post("/categories", async (req, res) => {
    const name = z.string().trim().min(1).max(100).parse(req.body.name);
    if (
      audioCategories.some(
        (category) => category.toLowerCase() === name.toLowerCase(),
      )
    ) {
      res.json({ name });
      return;
    }
    res.json(
      await db.audioCategory.upsert({
        where: { name },
        create: { name },
        update: {},
      }),
    );
  });
  router.get("/events", async (_, res) => {
    res.json(
      await db.event.findMany({
        orderBy: { date: "desc" },
        select: eventSelect,
      }),
    );
  });
  router.post("/events", async (req, res) => {
    const data = z
      .object({ name: eventName, date: z.iso.datetime() })
      .parse(req.body);
    res.status(201).json(await db.event.create({ data, select: eventSelect }));
  });
  router.post("/events/:eventId/duplicate", async (req, res) => {
    const { name, date } = z
      .object({ name: eventName, date: z.iso.datetime().optional() })
      .parse(req.body);
    const event = await mediaWrite(async (tx) => {
      const source = await tx.event.findUniqueOrThrow({
        where: { id: req.params.eventId },
        include: {
          playlists: { include: playlistInclude },
          soundboard: { orderBy: { position: "asc" } },
          raffleAudio: true,
        },
      });
      return tx.event.create({
        data: {
          name,
          date: date ?? source.date,
          theme: source.theme,
          venue: source.venue,
          description: source.description,
          logoId: source.logoId,
          customSoundboard: source.customSoundboard,
          playlists: {
            create: source.playlists.map(
              ({ name, mode, autoNext, tracks }) => ({
                name,
                mode,
                autoNext,
                tracks: {
                  create: tracks.map(
                    ({
                      id: _id,
                      playlistId: _playlistId,
                      media: _media,
                      ...track
                    }) => track,
                  ),
                },
              }),
            ),
          },
          soundboard: {
            create: source.soundboard.map(
              ({ id: _id, eventId: _eventId, ...button }) => button,
            ),
          },
          raffleAudio: {
            create: source.raffleAudio.map(
              ({ eventId: _eventId, ...preset }) => preset,
            ),
          },
        },
        select: eventSelect,
      });
    });
    res.status(201).json(event);
  });
  router.get("/events/:eventId", async (req, res) => {
    const event = await db.event.findUniqueOrThrow({
      where: { id: req.params.eventId },
      include: {
        playlists: {
          orderBy: [{ name: "asc" }, { id: "asc" }],
          include: playlistInclude,
        },
        soundboard: { orderBy: { position: "asc" } },
        raffleAudio: true,
      },
    });
    res.json({
      playlists: event.playlists,
      soundboard: event.customSoundboard
        ? event.soundboard
        : defaultButtons.map((button) => ({
            ...button,
            id: button.builtin,
            mediaId: null,
            volume: 1,
            loop: false,
          })),
      raffle: event.raffleAudio,
    });
  });
  const savePlaylist = async (eventId: string, body: unknown, id?: string) => {
    const { tracks, ...data } = playlistSchema.parse(body);
    return mediaWrite(async (tx) => {
      const assets = await validateAudio(
        tx,
        storage,
        tracks.map((track) => track.mediaId),
      );
      const durations = new Map<string, number>();
      for (const track of tracks) {
        if (!track.start && !track.end) continue;
        const file = assets.get(track.mediaId)!;
        const duration =
          file.duration ??
          durations.get(file.id) ??
          (await mediaDuration(path.join(storage, "media", file.filename)));
        durations.set(file.id, duration);
        if (
          track.start >= duration ||
          (track.end !== null && track.end > duration + 0.05)
        )
          throw Error(
            `Cue points for "${file.name}" must fit within ${duration.toFixed(2)} seconds.`,
          );
      }
      const retained = tracks.flatMap((track) => (track.id ? [track.id] : []));
      if (retained.length > 0) {
        const count = id
          ? await tx.audioPlaylistTrack.count({
              where: { id: { in: retained }, playlist: { id, eventId } },
            })
          : 0;
        if (count !== retained.length)
          throw Error(
            "A playlist cue changed while editing. Reopen the playlist and try again.",
          );
      }
      const create = tracks.map((track, position) => ({ ...track, position }));
      return id
        ? tx.audioPlaylist.update({
            where: { id, eventId },
            data: { ...data, tracks: { deleteMany: {}, create } },
            include: playlistInclude,
          })
        : tx.audioPlaylist.create({
            data: { ...data, eventId, tracks: { create } },
            include: playlistInclude,
          });
    });
  };
  router.post("/events/:eventId/playlists", async (req, res) => {
    res.status(201).json(await savePlaylist(req.params.eventId, req.body));
  });
  router.put("/events/:eventId/playlists/:id", async (req, res) => {
    res.json(await savePlaylist(req.params.eventId, req.body, req.params.id));
  });
  router.delete("/events/:eventId/playlists/:id", async (req, res) => {
    await mediaWrite((tx) =>
      tx.audioPlaylist.delete({
        where: { id: req.params.id, eventId: req.params.eventId },
      }),
    );
    res.json({ ok: true });
  });
  router.put("/events/:eventId/soundboard", async (req, res) => {
    const buttons = soundboardSchema.parse(req.body);
    const eventId = req.params.eventId;
    await mediaWrite(async (tx) => {
      await validateAudio(
        tx,
        storage,
        buttons.map((button) => button.mediaId),
      );
      await tx.event.update({
        where: { id: eventId },
        data: { customSoundboard: true },
      });
      await tx.soundboardButton.deleteMany({ where: { eventId } });
      if (buttons.length)
        await tx.soundboardButton.createMany({
          data: buttons.map((button, position) => ({
            ...button,
            position,
            eventId,
          })),
        });
    });
    res.json({ ok: true });
  });
  router.put("/events/:eventId/raffle", async (req, res) => {
    const preset = raffleSchema.parse(req.body);
    const eventId = req.params.eventId;
    await mediaWrite(async (tx) => {
      await validateAudio(tx, storage, [
        preset.suspenseId,
        preset.drumrollId,
        preset.celebrationId,
      ]);
      await tx.raffleAudioPreset.upsert({
        where: { eventId_tier: { eventId, tier: preset.tier } },
        create: { eventId, ...preset },
        update: preset,
      });
    });
    res.json({ ok: true });
  });
  return router;
}
