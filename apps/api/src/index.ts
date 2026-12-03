import { leaderboard } from "../../../packages/shared/src/reports";
import { buildManifest, validateManifest } from "./backup-manifest";
import { prepareMedia } from "./media-processing";
import { gameModules } from "../../../packages/shared/src/games";
import "dotenv/config";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import multer from "multer";
import path from "node:path";
import { promises as fs, createReadStream } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { z } from "zod";
import { db } from "../../../packages/database/src";
import {
  commandSchema,
  configSchema,
  gameIds,
  playerSchema,
  questionSchema,
  registry,
  type SessionState,
  type SnapshotQuestion,
  type Target,
} from "../../../packages/shared/src";
import {
  applyCommand,
  balancedTeams,
  initialState,
  publicState,
  recover,
  shuffle,
} from "../../../packages/game-engine/src";

let applicationReady = false;
const app = express();
const server = createServer(app);
const port = Number(process.env.PORT ?? 4000);
const storage = path.resolve(process.env.STORAGE_PATH ?? "storage");
const origins = new Set([
  `http://localhost:${port}`,
  `http://127.0.0.1:${port}`,
  process.env.WEB_ORIGIN ?? "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
app.use((req, res, next) => {
  const host = req.headers.host?.split(":")[0];
  if (
    !["localhost", "127.0.0.1"].includes(host ?? "") ||
    (req.headers.origin && !origins.has(req.headers.origin))
  ) {
    res
      .status(403)
      .json({ error: "Only local application origins are allowed" });
    return;
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
});
app.use((req, res, next) => {
  if (!applicationReady) {
    res
      .status(503)
      .json({ error: "GameHub is starting. Please retry in a moment." });
    return;
  }
  next();
});
app.use(express.json({ limit: "5mb" }));
let maintenance = false;
let activeWrites = 0;
app.use((req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    if (maintenance) {
      res.status(503).json({
        error:
          "A backup or restore is in progress. Please retry when it finishes.",
      });
      return;
    }
    activeWrites++;
    let released = false;
    const release = () => {
      if (!released) {
        released = true;
        activeWrites--;
      }
    };
    res.once("finish", release);
    res.once("close", release);
  }
  next();
});
async function exclusiveMaintenance<T>(operation: () => Promise<T>) {
  if (maintenance || activeWrites > 1 || checkingTimers)
    throw Error(
      "Wait for other uploads or updates to finish before backup or restore.",
    );
  maintenance = true;
  try {
    return await operation();
  } finally {
    maintenance = false;
  }
}

const io = new Server(server, {
  cors: { origin: (origin, cb) => cb(null, !origin || origins.has(origin)) },
  allowRequest: (req, cb) =>
    cb(
      null,
      applicationReady &&
        ["localhost", "127.0.0.1"].includes(
          req.headers.host?.split(":")[0] ?? "",
        ) &&
        (!req.headers.origin || origins.has(req.headers.origin)),
    ),
});
const json = (v: unknown) => JSON.parse(JSON.stringify(v));
const includeQuestion = {
  answers: { orderBy: { rank: "asc" as const } },
  category: true,
  media: { include: { media: true } },
  packs: true,
};
const route =
  (fn: (req: express.Request, res: express.Response) => Promise<unknown>) =>
  async (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    try {
      await fn(req, res);
    } catch (e) {
      next(e);
    }
  };
const id = (req: express.Request) => String(req.params.id);
const int = (value: unknown, fallback: number, max = 100) =>
  Math.max(1, Math.min(max, Number(value) || fallback));
app.get(
  "/api/health",
  route(async (_, res) => {
    await db.$queryRaw`SELECT 1`;
    res.json({ ok: true, database: "connected" });
  }),
);
app.get(
  "/api/dashboard",
  route(async (_, res) => {
    const [players, questions, media, sessions, events] = await Promise.all([
      db.player.findMany(),
      db.question.count({ where: { archived: false } }),
      db.mediaAsset.aggregate({ _count: true, _sum: { size: true } }),
      db.gameSession.findMany({
        where: { purpose: "game" },
        orderBy: { createdAt: "desc" },
        take: 30,
        include: { game: true, event: true, players: true },
      }),
      db.event.findMany({
        orderBy: { date: "desc" },
        take: 5,
        include: { _count: { select: { players: true, lineup: true } } },
      }),
    ]);
    res.json({
      players: players.filter((p) => !p.archived).length,
      archived: players.filter((p) => p.archived).length,
      games: await db.game.count(),
      questions,
      media: media._count,
      storageBytes: media._sum.size ?? 0,
      completed: await db.gameSession.count({
        where: { status: "completed", purpose: "game" },
      }),
      recent: sessions,
      events,
      participation: sessions.reduce(
        (n, s) => n + s.players.filter((p) => !p.excluded).length,
        0,
      ),
    });
  }),
);
app.get(
  "/api/games",
  route(async (_, res) => {
    const games = await db.game.findMany({
      include: {
        _count: { select: { questions: { where: { archived: false } } } },
      },
    });
    res.json(
      games.map((g) => ({
        ...registry[g.id as keyof typeof registry],
        settings: g.settings,
        questionCount: g._count.questions,
      })),
    );
  }),
);
app.put(
  "/api/games/:id",
  route(async (req, res) =>
    res.json(
      await db.game.update({
        where: { id: id(req) },
        data: { settings: json(configSchema.parse(req.body)) },
      }),
    ),
  ),
);
app.get(
  "/api/players",
  route(async (req, res) => {
    const page = int(req.query.page, 1, 100000),
      limit = int(req.query.limit, 50, 1000);
    const where = {
      ...(req.query.archived === "all"
        ? {}
        : { archived: req.query.archived === "true" }),
      ...(req.query.search
        ? {
            displayName: {
              contains: String(req.query.search),
              mode: "insensitive" as const,
            },
          }
        : {}),
      ...(req.query.departmentId
        ? { departmentId: String(req.query.departmentId) }
        : {}),
    };
    const [items, total] = await Promise.all([
      db.player.findMany({
        where,
        include: { department: true },
        orderBy: { displayName: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.player.count({ where }),
    ]);
    res.json({ items, total, page, limit });
  }),
);
app.post(
  "/api/players",
  route(async (req, res) =>
    res
      .status(201)
      .json(await db.player.create({ data: playerSchema.parse(req.body) })),
  ),
);
app.put(
  "/api/players/:id",
  route(async (req, res) =>
    res.json(
      await db.player.update({
        where: { id: id(req) },
        data: playerSchema.partial().parse(req.body),
      }),
    ),
  ),
);
app.post(
  "/api/players/import",
  route(async (req, res) => {
    const rows = z.array(playerSchema).min(1).max(1000).parse(req.body);
    res.json(
      await db.$transaction(rows.map((data) => db.player.create({ data }))),
    );
  }),
);
app.get(
  "/api/players/:id/history",
  route(async (req, res) =>
    res.json(
      await db.sessionPlayer.findMany({
        where: { playerId: id(req) },
        include: { session: { include: { game: true, event: true } } },
      }),
    ),
  ),
);
for (const [endpoint, model] of [
  ["departments", "department"],
  ["categories", "category"],
] as const) {
  app.get(
    `/api/${endpoint}`,
    route(async (_, res) =>
      res.json(
        await (model === "department"
          ? db.department.findMany({ orderBy: { name: "asc" } })
          : db.category.findMany({ orderBy: { name: "asc" } })),
      ),
    ),
  );
  app.post(
    `/api/${endpoint}`,
    route(async (req, res) =>
      res.status(201).json(
        await (model === "department"
          ? db.department.create({
              data: z
                .object({ name: z.string().trim().min(1).max(100) })
                .parse(req.body),
            })
          : db.category.create({
              data: z
                .object({ name: z.string().trim().min(1).max(100) })
                .parse(req.body),
            })),
      ),
    ),
  );
}
app.get(
  "/api/teams",
  route(async (_, res) =>
    res.json(
      await db.team.findMany({
        include: { members: { include: { player: true } } },
        orderBy: { createdAt: "asc" },
      }),
    ),
  ),
);
const teamSchema = z.object({
  logoId: z.string().nullable().optional(),
  name: z.string().min(1).max(100),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  playerIds: z.array(z.string()).max(1000).default([]),
});
app.post(
  "/api/teams",
  route(async (req, res) => {
    const { playerIds, ...data } = teamSchema.parse(req.body);
    if (new Set(playerIds).size !== playerIds.length)
      throw Error("Duplicate team members");
    res.status(201).json(
      await db.team.create({
        data: {
          ...data,
          members: { create: playerIds.map((playerId) => ({ playerId })) },
        },
      }),
    );
  }),
);
app.put(
  "/api/teams/:id",
  route(async (req, res) => {
    const { playerIds, ...data } = teamSchema.parse(req.body);
    res.json(
      await db.team.update({
        where: { id: id(req) },
        data: {
          ...data,
          members: {
            deleteMany: {},
            create: [...new Set(playerIds)].map((playerId) => ({ playerId })),
          },
        },
      }),
    );
  }),
);
app.delete(
  "/api/teams/:id",
  route(async (req, res) => {
    await db.team.delete({ where: { id: id(req) } });
    res.json({ ok: true });
  }),
);
app.get(
  "/api/questions",
  route(async (req, res) => {
    const where = {
      ...(req.query.archived === "all"
        ? {}
        : { archived: req.query.archived === "true" }),
      ...(req.query.gameId ? { gameId: String(req.query.gameId) } : {}),
      ...(req.query.search
        ? {
            text: {
              contains: String(req.query.search),
              mode: "insensitive" as const,
            },
          }
        : {}),
      ...(req.query.packId
        ? { packs: { some: { packId: String(req.query.packId) } } }
        : {}),
      ...(req.query.categoryId
        ? { categoryId: String(req.query.categoryId) }
        : {}),
      ...(req.query.difficulty
        ? { difficulty: String(req.query.difficulty) }
        : {}),
    };
    const items = await db.question.findMany({
      where,
      include: includeQuestion,
      orderBy: { createdAt: "desc" },
      take: 1000,
    });
    const usage = await db.$queryRaw<
      { id: string; count: bigint }[]
    >`SELECT question->>'id' AS id, COUNT(*) AS count FROM "GameSession" s CROSS JOIN LATERAL jsonb_array_elements(s."state"->'questions') AS items(question) WHERE s.status='completed' AND s.purpose='game' AND (s."state"->'outcomes') ? (question->>'id') GROUP BY question->>'id'`;
    const counts = new Map(usage.map((row) => [row.id, Number(row.count)]));
    res.json(items.map((q) => ({ ...q, usageCount: counts.get(q.id) ?? 0 })));
  }),
);
async function writeQuestion(body: unknown, questionId?: string) {
  const { answers, media, ...data } = questionSchema.parse(body);
  return db.question.upsert({
    where: { id: questionId ?? randomUUID() },
    create: {
      ...data,
      metadata: json(data.metadata),
      answers: { create: answers },
      media: { create: media },
    },
    update: {
      ...data,
      metadata: json(data.metadata),
      answers: { deleteMany: {}, create: answers },
      media: { deleteMany: {}, create: media },
    },
    include: includeQuestion,
  });
}
app.post(
  "/api/questions",
  route(async (req, res) =>
    res.status(201).json(await writeQuestion(req.body)),
  ),
);
app.put(
  "/api/questions/:id",
  route(async (req, res) => res.json(await writeQuestion(req.body, id(req)))),
);
app.patch(
  "/api/questions/:id",
  route(async (req, res) =>
    res.json(
      await db.question.update({
        where: { id: id(req) },
        data: z.object({ archived: z.boolean() }).parse(req.body),
      }),
    ),
  ),
);
app.post(
  "/api/questions/import",
  route(async (req, res) => {
    const rows = z.array(questionSchema).min(1).max(500).parse(req.body);
    res.json(await Promise.all(rows.map((r) => writeQuestion(r))));
  }),
);
app.get(
  "/api/question-packs",
  route(async (_, res) =>
    res.json(
      await db.questionPack.findMany({
        include: {
          items: { include: { question: true }, orderBy: { position: "asc" } },
        },
      }),
    ),
  ),
);
const packSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(1000).default(""),
  questionIds: z.array(z.string()).max(1000),
});
for (const method of ["post", "put"] as const)
  app[method](
    `/api/question-packs${method === "put" ? "/:id" : ""}`,
    route(async (req, res) => {
      const { questionIds, ...data } = packSchema.parse(req.body);
      const items = [...new Set(questionIds)].map((questionId, position) => ({
        questionId,
        position,
      }));
      res.json(
        method === "post"
          ? await db.questionPack.create({
              data: { ...data, items: { create: items } },
            })
          : await db.questionPack.update({
              where: { id: id(req) },
              data: { ...data, items: { deleteMany: {}, create: items } },
            }),
      );
    }),
  );
app.get(
  "/api/events",
  route(async (_, res) =>
    res.json(
      await db.event.findMany({
        include: {
          players: { include: { player: true } },
          lineup: { include: { game: true }, orderBy: { position: "asc" } },
          sessions: true,
        },
        orderBy: { date: "desc" },
      }),
    ),
  ),
);
const eventSchema = z.object({
  logoId: z.string().nullable().optional(),
  name: z.string().min(1).max(150),
  description: z.string().max(2000).default(""),
  date: z.iso.datetime(),
  venue: z.string().max(200).default(""),
  theme: z.enum(["classic", "christmas"]).default("classic"),
  status: z.enum(["planned", "active", "completed"]).default("planned"),
  players: z
    .array(z.object({ playerId: z.string(), excluded: z.boolean() }))
    .default([]),
  lineup: z
    .array(
      z.object({
        gameId: z.enum(gameIds),
        eventPoints: z.number().int().min(0).default(10),
      }),
    )
    .default([]),
});
for (const method of ["post", "put"] as const)
  app[method](
    `/api/events${method === "put" ? "/:id" : ""}`,
    route(async (req, res) => {
      const { players, lineup, ...data } = eventSchema.parse(req.body);
      const relations = {
        players: { create: players },
        lineup: { create: lineup.map((g, position) => ({ ...g, position })) },
      };
      res.json(
        method === "post"
          ? await db.event.create({ data: { ...data, ...relations } })
          : await db.event.update({
              where: { id: id(req) },
              data: {
                ...data,
                players: { deleteMany: {}, create: players },
                lineup: { deleteMany: {}, create: relations.lineup.create },
              },
            }),
      );
    }),
  );

// Disk-backed upload: checksums are streamed, filenames are generated, serving is range-aware.
const upload = multer({
  dest: path.join(storage, "imports"),
  limits: {
    files: 20,
    fileSize: Number(process.env.MAX_UPLOAD_MB ?? 250) * 1024 * 1024,
  },
});
const extensions: Record<string, string[]> = {
  "audio/mpeg": [".mp3"],
  "audio/wav": [".wav"],
  "audio/ogg": [".ogg"],
  "video/mp4": [".mp4"],
  "video/webm": [".webm"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};
async function detectFile(file: string, ext: string) {
  const h = await fs.open(file, "r");
  const bytes = Buffer.alloc(32);
  await h.read(bytes, 0, 32, 0);
  await h.close();
  const b = bytes;
  const matches: Record<string, boolean> = {
    ".mp3":
      b.subarray(0, 3).toString() === "ID3" ||
      (b[0] === 255 && (b[1] & 224) === 224),
    ".wav":
      b.subarray(0, 4).toString() === "RIFF" &&
      b.subarray(8, 12).toString() === "WAVE",
    ".ogg": b.subarray(0, 4).toString() === "OggS",
    ".mp4": b.subarray(4, 8).toString() === "ftyp",
    ".webm": b.readUInt32BE(0) === 0x1a45dfa3,
    ".jpg": b[0] === 255 && b[1] === 216 && b[2] === 255,
    ".jpeg": b[0] === 255 && b[1] === 216 && b[2] === 255,
    ".png": b
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    ".webp":
      b.subarray(0, 4).toString() === "RIFF" &&
      b.subarray(8, 12).toString() === "WEBP",
  };
  return !!matches[ext];
}
app.get(
  "/api/media",
  route(async (_, res) =>
    res.json(
      await db.mediaAsset.findMany({
        include: { _count: { select: { questions: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ),
  ),
);
app.post(
  "/api/media",
  upload.array("files", 20),
  route(async (req, res) => {
    const files = req.files as Express.Multer.File[];
    const result = [];
    try {
      for (const file of files) {
        const ext = path.extname(file.originalname).toLowerCase();
        const mime = Object.keys(extensions).find((m) =>
          extensions[m].includes(ext),
        );
        if (!mime || !(await detectFile(file.path, ext)))
          throw Error(
            `Unsupported or invalid media: ${path.basename(file.originalname)}`,
          );
        const hash = createHash("sha256");
        for await (const chunk of createReadStream(file.path))
          hash.update(chunk);
        const checksum = hash.digest("hex");
        const duplicate = await db.mediaAsset.findUnique({
          where: { checksum },
        });
        if (duplicate) {
          await fs.unlink(file.path);
          result.push({ ...duplicate, duplicate: true });
          continue;
        }
        const prepared = await prepareMedia(
          file.path,
          mime,
          path.join(storage, "media"),
        );
        const { filename } = prepared;
        if (
          prepared.size >
          Number(process.env.MAX_UPLOAD_MB ?? 250) * 1024 * 1024
        ) {
          await fs.unlink(path.join(storage, "media", prepared.filename));
          throw Error(
            "The processed media exceeds the configured size limit. Use a shorter or smaller source.",
          );
        }
        try {
          result.push(
            await db.mediaAsset.create({
              data: {
                filename,
                name: path.basename(file.originalname),
                mime: prepared.mime,
                size: prepared.size,
                checksum,
                category: String(req.body.category ?? "general").slice(0, 100),
                tags: [],
              },
            }),
          );
        } catch (e) {
          await fs.unlink(path.join(storage, "media", filename));
          throw e;
        }
      }
      res.status(201).json(result);
    } finally {
      await Promise.all(files.map((f) => fs.unlink(f.path).catch(() => {})));
    }
  }),
);
app.put(
  "/api/media/:id",
  route(async (req, res) =>
    res.json(
      await db.mediaAsset.update({
        where: { id: id(req) },
        data: z
          .object({
            name: z.string().min(1).max(200).optional(),
            category: z.string().max(100).optional(),
            tags: z.array(z.string().max(80)).max(30).optional(),
            archived: z.boolean().optional(),
            volume: z.number().min(0).max(1).optional(),
            start: z.number().min(0).optional(),
            end: z.number().min(0).nullable().optional(),
          })
          .parse(req.body),
      }),
    ),
  ),
);
app.delete(
  "/api/media/:id",
  route(async (req, res) => {
    const m = await db.mediaAsset.findUniqueOrThrow({
      where: { id: id(req) },
      include: { _count: { select: { questions: true } } },
    });
    const sessions = await db.gameSession.findMany({ select: { state: true } });
    if (
      (await db.player.count({ where: { pictureId: m.id } })) ||
      (await db.team.count({ where: { logoId: m.id } })) ||
      (await db.event.count({ where: { logoId: m.id } }))
    )
      throw Error("This image is used by a player, team or event");
    if (
      m._count.questions ||
      sessions.some((s) => JSON.stringify(s.state).includes(m.id))
    )
      throw Error("Media is referenced by a question or historical session");
    await fs.unlink(path.join(storage, "media", m.filename));
    await db.mediaAsset.delete({ where: { id: m.id } });
    res.json({ ok: true });
  }),
);
async function serveMedia(mediaId: string, res: express.Response) {
  const m = await db.mediaAsset.findUniqueOrThrow({ where: { id: mediaId } });
  res.setHeader(
    "Content-Disposition",
    'inline; filename="clip' + path.extname(m.filename) + '"',
  );
  res.sendFile(path.join(storage, "media", m.filename));
}
const thumbnailJobs = new Map<string, Promise<unknown>>();
app.get(
  "/api/media/:id/thumbnail",
  route(async (req, res) => {
    const media = await db.mediaAsset.findUniqueOrThrow({
      where: { id: id(req) },
    });
    if (!media.mime.startsWith("image/"))
      throw Error("This asset has no image thumbnail");
    const thumbnail = path.join(storage, "thumbnails", media.filename);
    try {
      await fs.access(thumbnail);
    } catch {
      let job = thumbnailJobs.get(media.id);
      if (!job) {
        job = prepareMedia(
          path.join(storage, "media", media.filename),
          media.mime,
          path.join(storage, "thumbnails"),
          256,
          media.filename,
        ).finally(() => thumbnailJobs.delete(media.id));
        thumbnailJobs.set(media.id, job);
      }
      await job;
    }
    res.sendFile(thumbnail);
  }),
);
app.get(
  "/api/media/:id/file",
  route(async (req, res) => serveMedia(id(req), res)),
);
// Audience endpoints never return original names, tags, answers or game configuration.
app.get(
  "/api/display/:id",
  route(async (req, res) => {
    const session = await db.gameSession.findUniqueOrThrow({
      where: { id: id(req) },
    });
    res.json(
      publicState(session.state as unknown as SessionState, session.version),
    );
  }),
);
app.get(
  "/api/display/:id/media/:mediaId",
  route(async (req, res) => {
    const session = await db.gameSession.findUniqueOrThrow({
      where: { id: id(req) },
    });
    const state = session.state as unknown as SessionState;
    const allowed =
      state.config.eventLogoId === String(req.params.mediaId) ||
      state.config.backgroundMusicId === String(req.params.mediaId) ||
      publicState(state, session.version).upcomingMedia.some(
        (m) => m.id === String(req.params.mediaId),
      ) ||
      publicState(state, session.version).question?.media.some(
        (m) => m.id === String(req.params.mediaId),
      );
    if (!allowed) {
      res.status(404).json({ error: "Media is not revealed" });
      return;
    }
    await serveMedia(String(req.params.mediaId), res);
  }),
);
app.get(
  "/api/sessions",
  route(async (_, res) =>
    res.json(
      await db.gameSession.findMany({
        where: { purpose: "game" },
        orderBy: { createdAt: "desc" },
        include: { game: true, event: true, players: true },
        take: 500,
      }),
    ),
  ),
);
app.get(
  "/api/sessions/:id",
  route(async (req, res) =>
    res.json(
      await db.gameSession.findUniqueOrThrow({
        where: { id: id(req) },
        include: { game: true, event: true, players: true },
      }),
    ),
  ),
);
const sessionSchema = z.object({
  purpose: z.enum(["game", "picker"]).default("game"),
  gameId: z.enum(gameIds),
  eventId: z.string().optional(),
  config: configSchema,
  playerIds: z.array(z.string()).min(1).max(1000),
  excludedIds: z.array(z.string()).default([]),
  questionIds: z.array(z.string()).max(100).default([]),
  teams: z
    .array(
      z.object({
        id: z.string(),
        name: z.string().min(1),
        color: z.string(),
        playerIds: z.array(z.string()),
      }),
    )
    .default([]),
  randomTeams: z.number().int().min(0).max(20).default(0),
});
app.post(
  "/api/sessions",
  route(async (req, res) => {
    const body = sessionSchema.parse(req.body);
    if (body.purpose === "game" && !body.questionIds.length)
      throw Error("Select at least one question");
    if (body.purpose === "picker" && body.gameId !== "flip-card-challenge")
      throw Error("Invalid picker configuration");
    body.config = gameModules[body.gameId].configSchema.parse(body.config);
    if (body.config.backgroundMusicId) {
      const asset = await db.mediaAsset.findUniqueOrThrow({
        where: { id: body.config.backgroundMusicId },
      });
      if (!asset.mime.startsWith("audio/") || asset.archived)
        throw Error("Background music must be an available audio asset");
      await fs.access(path.join(storage, "media", asset.filename));
    }
    const players = await db.player.findMany({
      where: { id: { in: body.playerIds }, archived: false },
    });
    const event = body.eventId
      ? await db.event.findUniqueOrThrow({
          where: { id: body.eventId },
          include: { players: true, lineup: true },
        })
      : null;
    if (event) {
      body.config.eventPoints =
        event.lineup.find((g) => g.gameId === body.gameId)?.eventPoints ?? 10;
      body.config.eventName = event.name;
      body.config.eventLogoId = event.logoId;
    }
    const excluded = new Set([
      ...body.excludedIds,
      ...(event?.players.filter((p) => p.excluded).map((p) => p.playerId) ??
        []),
    ]);
    const eligible = players.filter((p) => !excluded.has(p.id));
    if (!eligible.length)
      throw Error("Select at least one eligible participant");
    const questions = await db.question.findMany({
      where: {
        id: { in: body.questionIds },
        gameId: body.gameId,
        archived: false,
      },
      include: includeQuestion,
    });
    if (questions.length !== new Set(body.questionIds).size)
      throw Error("Some selected questions are unavailable");
    let selected = body.questionIds.map((id) =>
      questions.find((q) => q.id === id)!,
    );
    if (
      body.config.randomize ||
      (body.gameId === "flip-card-challenge" && body.config.mode === "random")
    )
      selected = shuffle(selected);
    if (
      body.gameId === "flip-card-challenge" &&
      body.config.mode === "category"
    )
      selected.sort((a, b) =>
        (a.category?.name ?? "").localeCompare(b.category?.name ?? ""),
      );
    if (
      body.gameId === "flip-card-challenge" &&
      body.config.mode === "difficulty"
    )
      selected.sort(
        (a, b) =>
          ["easy", "medium", "hard"].indexOf(a.difficulty) -
          ["easy", "medium", "hard"].indexOf(b.difficulty),
      );
    selected = selected.slice(0, body.config.rounds);
    const snapshots: SnapshotQuestion[] = selected.map((q) => ({
      id: q.id,
      text: q.text,
      clue: q.clue,
      category: q.category?.name ?? "General",
      difficulty: q.difficulty,
      points: q.points,
      timer: q.timer,
      metadata: q.metadata as Record<string, unknown>,
      answers: q.answers.map((a) => ({
        text: a.text,
        rank: a.rank,
        points: a.points,
        alternatives: a.alternatives,
      })),
      media: q.media.map((m) => ({
        id: m.mediaId,
        role: m.role,
        mime: m.media.mime,
        start:
          typeof (q.metadata as any)?.start === "number"
            ? (q.metadata as any).start
            : m.media.start,
        end:
          typeof (q.metadata as any)?.end === "number"
            ? (q.metadata as any).end
            : m.media.end,
        volume: m.media.volume,
      })),
    }));
    const needsMedia =
      registry[body.gameId].media ||
      ["audio", "video", "image", "instrumental", "continue-singing"].includes(
        body.config.mode,
      );
    for (const q of snapshots) {
      if (
        (needsMedia ||
          ["audio", "video", "image"].includes(
            String(q.metadata.mode ?? ""),
          )) &&
        !q.media.some((m) => m.role === "question")
      )
        throw Error(
          "Some selected questions require local media. Upload and assign media first.",
        );
      for (const m of q.media) {
        const asset = await db.mediaAsset.findUniqueOrThrow({
          where: { id: m.id },
        });
        await fs.access(path.join(storage, "media", asset.filename));
      }
    }
    let teams = body.teams;
    if (body.randomTeams) {
      teams = balancedTeams(eligible, body.randomTeams).map((members, i) => ({
        id: randomUUID(),
        name: body.teams[i]?.name ?? `Team ${String.fromCharCode(65 + i)}`,
        color:
          body.teams[i]?.color ??
          ["#a78bfa", "#4bc8af", "#f5b85c", "#ee7ea8"][i % 4],
        playerIds: members.map((p) => p.id),
      }));
    }
    if (body.gameId === "family-feud" && teams.length !== 2)
      throw Error("Family Feud needs exactly two teams");
    if (teams.some((t) => !t.playerIds.length))
      throw Error("Each team needs at least one participant");
    const assigned = teams.flatMap((t) => t.playerIds);
    if (teams.length && assigned.length !== eligible.length)
      throw Error("Assign every included player to a team");
    if (
      new Set(assigned).size !== assigned.length ||
      assigned.some((id) => !eligible.some((p) => p.id === id))
    )
      throw Error("Duplicate, excluded or unavailable team member");
    const targets: Target[] = teams.length
      ? teams.map((t) => ({
          id: t.id,
          name: t.name,
          color: t.color,
          score: 0,
          members: t.playerIds.map((id) => ({
            id,
            name: eligible.find((p) => p.id === id)!.displayName,
          })),
        }))
      : eligible.map((p) => ({
          id: p.id,
          name: p.displayName,
          color: "#a78bfa",
          score: 0,
          members: [{ id: p.id, name: p.displayName }],
        }));
    const state = initialState(
      body.gameId,
      body.config,
      snapshots,
      targets,
      eligible.map((p) => ({ id: p.id, name: p.displayName })),
    );
    const session = await db.gameSession.create({
      data: {
        gameId: body.gameId,
        purpose: body.purpose,
        eventId: body.eventId,
        config: json(body.config),
        state: json(state),
        players: {
          create: players.map((p) => ({
            playerId: p.id,
            displayName: p.displayName,
            excluded: excluded.has(p.id),
            teamId: teams.find((t) => t.playerIds.includes(p.id))?.id,
          })),
        },
      },
    });
    res.status(201).json(session);
  }),
);
async function publish(sessionId: string) {
  const session = await db.gameSession.findUniqueOrThrow({
    where: { id: sessionId },
  });
  io.to(`host:${sessionId}`).emit("state", session);
  io.to(`display:${sessionId}`).emit(
    "state",
    publicState(session.state as unknown as SessionState, session.version),
  );
}
app.post(
  "/api/sessions/:id/commands",
  route(async (req, res) => {
    const command = commandSchema.parse(req.body);
    const sessionId = id(req);
    await db.$transaction(
      async (tx) => {
        const duplicate = await tx.sessionCommand.findUnique({
          where: { id: command.id },
        });
        if (duplicate) {
          if (duplicate.sessionId !== sessionId)
            throw Error("Command belongs to another session");
          return;
        }
        const current = await tx.gameSession.findUniqueOrThrow({
          where: { id: sessionId },
        });
        if (current.version !== command.version) {
          res.status(409);
          throw Error("State changed. Refresh and retry.");
        }
        const result = applyCommand(
          current.state as unknown as SessionState,
          command,
        );
        const updated = await tx.gameSession.updateMany({
          where: { id: sessionId, version: command.version },
          data: {
            state: json(result.state),
            version: { increment: 1 },
            status: result.state.status,
            completedAt:
              result.state.status === "completed" ? new Date() : null,
          },
        });
        if (updated.count !== 1) {
          res.status(409);
          throw Error("Concurrent update. Please retry.");
        }
        await tx.sessionCommand.create({
          data: {
            id: command.id,
            sessionId,
            type: command.type,
            payload: json(command),
          },
        });
        if (result.score)
          await tx.scoreTransaction.create({
            data: {
              commandId: command.id,
              sessionId,
              ...result.score,
              reason: command.type,
            },
          });
      },
      { isolationLevel: "Serializable" },
    );
    await publish(sessionId);
    res.json(
      await db.gameSession.findUniqueOrThrow({ where: { id: sessionId } }),
    );
  }),
);
io.on("connection", (socket) => {
  socket.on(
    "subscribe",
    async (payload: { sessionId: string; role: string }) => {
      try {
        const { sessionId, role } = z
          .object({
            sessionId: z.string().max(100),
            role: z.enum(["host", "display"]),
          })
          .parse(payload);
        const session = await db.gameSession.findUniqueOrThrow({
          where: { id: sessionId },
        });
        await socket.join(`${role}:${sessionId}`);
        socket.emit(
          "state",
          role === "display"
            ? publicState(
                session.state as unknown as SessionState,
                session.version,
              )
            : session,
        );
        if (role === "display") {
          io.to(`host:${sessionId}`).emit("projection", { connected: true });
          socket.on("media-ready", (payload) => {
            const parsed = z
              .object({
                mediaId: z.string().max(100),
                status: z.enum(["ready", "error"]),
              })
              .safeParse(payload);
            if (parsed.success)
              io.to(`host:${sessionId}`).emit("media-readiness", parsed.data);
          });
          socket.on("disconnect", () => {
            const count =
              io.sockets.adapter.rooms.get(`display:${sessionId}`)?.size ?? 0;
            io.to(`host:${sessionId}`).emit("projection", {
              connected: count > 0,
            });
          });
        } else
          socket.emit("projection", {
            connected:
              (io.sockets.adapter.rooms.get(`display:${sessionId}`)?.size ??
                0) > 0,
          });
      } catch {
        socket.emit("session-error", "Session unavailable");
      }
    },
  );
});
app.get(
  "/api/reports",
  route(async (_, res) => {
    const sessions = await db.gameSession.findMany({
      where: { status: "completed", purpose: "game" },
      include: { game: true, event: true, players: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({
      sessions,
      leaderboard: leaderboard(sessions),
      participation: await db.sessionPlayer.groupBy({
        by: ["playerId", "displayName", "excluded"],
        _count: true,
      }),
    });
  }),
);
app.get(
  "/api/settings",
  route(async (_, res) =>
    res.json(
      Object.fromEntries(
        (await db.systemSetting.findMany()).map((s) => [s.key, s.value]),
      ),
    ),
  ),
);
app.put(
  "/api/settings/:id",
  route(async (req, res) => {
    const value = z
      .record(
        z.string(),
        z.union([z.string().max(2000), z.number(), z.boolean(), z.null()]),
      )
      .parse(req.body);
    if (id(req) === "system") {
      const shortcuts = [
        "timerShortcut",
        "revealShortcut",
        "correctShortcut",
        "nextShortcut",
        "pauseShortcut",
      ]
        .map((k) => value[k])
        .filter((v) => v != null);
      if (
        shortcuts.some(
          (v) =>
            typeof v !== "string" ||
            !/^(Space|Escape|Enter|[a-z0-9])$/i.test(v),
        ) ||
        new Set(shortcuts.map((v) => String(v).toLowerCase())).size !==
          shortcuts.length
      )
        throw Error(
          "Use distinct shortcut keys: a letter, number, Space, Escape or Enter.",
        );
    }
    res.json(
      await db.systemSetting.upsert({
        where: { key: id(req) },
        create: { key: id(req), value: json(value) },
        update: { value: json(value) },
      }),
    );
  }),
);

// pg_dump and pg_restore receive credentials via environment, never command arguments.
function pgTool(name: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = new URL(process.env.DATABASE_URL!);
    const exe = process.env.PG_BIN
      ? path.join(
          process.env.PG_BIN,
          `${name}${process.platform === "win32" ? ".exe" : ""}`,
        )
      : name;
    const child = spawn(exe, args, {
      env: {
        ...process.env,
        PGHOST: url.hostname,
        PGPORT: url.port || "5432",
        PGUSER: decodeURIComponent(url.username),
        PGPASSWORD: decodeURIComponent(url.password),
        PGDATABASE: url.pathname.slice(1),
      },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    child.stdout.resume();
    let error = "";
    child.stderr.on("data", (d) => {
      error += d.toString();
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(
            Error(
              `PostgreSQL utility failed (${code}): ${error.replaceAll(decodeURIComponent(url.password), "[redacted]")}`,
            ),
          ),
    );
  });
}
async function backup() {
  const name = `backup-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}`;
  const dir = path.join(storage, "backups", name);
  await fs.mkdir(dir, { recursive: true });
  await pgTool("pg_dump", ["-Fc", "-f", path.join(dir, "database.dump")]);
  await fs.cp(path.join(storage, "media"), path.join(dir, "media"), {
    recursive: true,
  });
  const settings = await db.systemSetting.findMany();
  await fs.writeFile(
    path.join(dir, "settings.json"),
    JSON.stringify(settings, null, 2),
  );
  const manifest = await buildManifest(dir, name);
  await fs.writeFile(
    path.join(dir, "manifest.json"),
    JSON.stringify(manifest, null, 2),
  );
  return manifest;
}
app.get(
  "/api/backups",
  route(async (_, res) => {
    const dirs = await fs.readdir(path.join(storage, "backups"));
    const manifests = await Promise.all(
      dirs.map((d) =>
        fs
          .readFile(path.join(storage, "backups", d, "manifest.json"), "utf8")
          .then(JSON.parse)
          .catch(() => null),
      ),
    );
    res.json(manifests.filter(Boolean));
  }),
);
app.post(
  "/api/backups",
  route(async (_, res) =>
    res.status(201).json(await exclusiveMaintenance(backup)),
  ),
);
const backupName = z.string().regex(/^backup-[a-zA-Z0-9-]+$/);
app.post(
  "/api/backups/:id/validate",
  route(async (req, res) => {
    const dir = path.join(storage, "backups", backupName.parse(id(req)));
    const manifest = await validateManifest(dir);
    await pgTool("pg_restore", ["--list", path.join(dir, "database.dump")]);
    res.json({ valid: true, manifest });
  }),
);
app.post(
  "/api/backups/:id/restore",
  route(async (req, res) =>
    exclusiveMaintenance(async () => {
      if (req.body.confirmation !== "RESTORE GAMEHUB")
        throw Error("Explicit restore confirmation required");
      const name = backupName.parse(id(req));
      const dir = path.join(storage, "backups", name);
      await validateManifest(dir);
      await pgTool("pg_restore", ["--list", path.join(dir, "database.dump")]);
      const safety = await backup();
      await pgTool("pg_restore", [
        "--clean",
        "--if-exists",
        "--no-owner",
        "--exit-on-error",
        "--single-transaction",
        "-d",
        new URL(process.env.DATABASE_URL!).pathname.slice(1),
        path.join(dir, "database.dump"),
      ]);
      await fs.cp(path.join(dir, "media"), path.join(storage, "media"), {
        recursive: true,
      });
      await recoverSessions();
      res.json({ ok: true, recoveryBackup: safety.name });
    }),
  ),
);
async function recoverSessions() {
  const sessions = await db.gameSession.findMany({
    where: { status: { in: ["playing", "paused", "ready"] } },
  });
  for (const s of sessions) {
    const state = recover(s.state as unknown as SessionState);
    await db.gameSession.update({
      where: { id: s.id },
      data: {
        state: json(state),
        status: state.status,
        version: { increment: 1 },
      },
    });
    await publish(s.id);
  }
}
app.use(express.static(path.resolve("apps/web/dist")));
app.get("/{*path}", (req, res) => {
  if (req.path.startsWith("/api/")) {
    res.status(404).json({ error: "Endpoint not found" });
    return;
  }
  res.sendFile(path.resolve("apps/web/dist/index.html"));
});
app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    const code =
      res.statusCode >= 400
        ? res.statusCode
        : err instanceof z.ZodError
          ? 400
          : err.code === "P2025"
            ? 404
            : err.code === "P2002" || err.code === "P2034"
              ? 409
              : err.code === "LIMIT_FILE_SIZE"
                ? 413
                : 400;
    const error =
      err instanceof z.ZodError
        ? err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")
        : err.code?.startsWith("P")
          ? "Database request failed. Check connection and referenced records."
          : (err.message ?? "Request failed");
    res.status(code).json({ error });
  },
);
await Promise.all(
  ["media", "imports", "backups", "exports", "thumbnails"].map((d) =>
    fs.mkdir(path.join(storage, d), { recursive: true }),
  ),
);
let checkingTimers = false;
setInterval(async () => {
  if (!applicationReady || checkingTimers || maintenance) return;
  checkingTimers = true;
  try {
    const sessions = await db.gameSession.findMany({
      where: { status: "playing", purpose: "game" },
    });
    for (const session of sessions) {
      const state = session.state as unknown as SessionState;
      if (state.timer.deadline === null || state.timer.deadline > Date.now())
        continue;
      await db.$transaction(
        async (tx) => {
          const current = await tx.gameSession.findUniqueOrThrow({
            where: { id: session.id },
          });
          if (current.version !== session.version) return;
          const result = applyCommand(
            current.state as unknown as SessionState,
            {
              id: randomUUID(),
              version: current.version,
              type: "timer-expired",
            },
          );
          const updated = await tx.gameSession.updateMany({
            where: { id: current.id, version: current.version },
            data: {
              state: json(result.state),
              status: result.state.status,
              version: { increment: 1 },
            },
          });
          if (updated.count)
            await tx.sessionCommand.create({
              data: {
                id: `expiry:${current.id}:${state.timer.deadline}`,
                sessionId: current.id,
                type: "timer-expired",
                payload: { deadline: state.timer.deadline },
              },
            });
        },
        { isolationLevel: "Serializable" },
      );
      await publish(session.id);
    }
  } catch {
    /* A disconnected database or a competing host command will be retried on the next tick. */
  } finally {
    checkingTimers = false;
  }
}, 500).unref();
const host = process.env.HOST ?? "127.0.0.1";
if (!["127.0.0.1", "localhost"].includes(host))
  throw Error("GameHub must bind to localhost");
server.on("error", (error: NodeJS.ErrnoException) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${port} is already in use. Use the running GameHub instance or stop it before starting another.`
      : error.message,
  );
  void db.$disconnect().finally(() => process.exit(1));
});
server.listen(port, host, async () => {
  try {
    await recoverSessions();
  } catch {
    console.warn(
      "Database not ready. Apply migrations and seed before using GameHub.",
    );
  } finally {
    applicationReady = true;
  }
  console.log(`GameHub API: http://localhost:${port}`);
});
