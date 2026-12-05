import { leaderboard } from "../../../packages/shared/src/reports";
import { buildManifest, checksum, validateManifest } from "./backup-manifest";
import { mediaDuration, prepareMedia } from "./media-processing";
import { gameModules } from "../../../packages/shared/src/games";
import {
  isLyricsQuestion,
  parseGameQuestion,
} from "../../../packages/shared/src/game-resources";
import { soundSettings } from "../../../packages/shared/src/sound-settings";
import {
  audioReferences,
  audioUploadLimit,
  detachAudio,
  eventAudioRoutes,
  maxUploadMb,
  mediaWrite,
  soundIds,
  validateAudio,
} from "./event-audio";
import { gameSoundKeys } from "../../../packages/shared/src/event-audio";
import { playerHistory } from "../../../packages/shared/src/player-history";
import "dotenv/config";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import multer from "multer";
import path from "node:path";
import { promises as fs, createReadStream } from "node:fs";
import { constants as fsConstants } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { z } from "zod";
import { db } from "../../../packages/database/src";
import {
  claimDatabase,
  deploymentConfig,
  shutdownAuthorized,
} from "./deployment";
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
  automaticCommand,
  balancedTeams,
  initialState,
  publicState,
  recover,
  shuffle,
} from "../../../packages/game-engine/src";

let applicationReady = false;
const app = express();
const server = createServer(app);
const { port, host, hostAllowed, originAllowed } = deploymentConfig(
  process.env,
);
const storage = path.resolve(process.env.STORAGE_PATH ?? "storage");
const frontend = path.resolve("apps/web/dist/index.html");
const validRequest = (headers: import("node:http").IncomingHttpHeaders) =>
  !!headers.host &&
  hostAllowed(headers.host) &&
  (!headers.origin || originAllowed(headers.origin, headers.host));
app.use((req, res, next) => {
  if (!validRequest(req.headers)) {
    res
      .status(403)
      .json({ error: "This GameHub host or origin is not allowed." });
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
  cors: { origin: (origin, cb) => cb(null, !origin || originAllowed(origin)) },
  allowRequest: (req, cb) =>
    cb(null, applicationReady && validRequest(req.headers)),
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
app.use("/api/event-audio", eventAudioRoutes(storage));
app.get(
  "/api/health",
  route(async (_, res) => {
    await db.$queryRaw`SELECT 1`;
    await fs.access(path.join(storage, "media"), fsConstants.W_OK);
    const frontendReady = await fs.access(frontend, fsConstants.R_OK).then(
      () => true,
      () => false,
    );
    res.json({
      ok: true,
      database: "connected",
      storage: "writable",
      frontend: frontendReady,
      deployment: process.env.GAMEHUB_DATA_ID ?? null,
    });
  }),
);
app.post("/api/deployment/shutdown", (req, res) => {
  if (
    !shutdownAuthorized(
      process.env.GAMEHUB_SHUTDOWN_TOKEN,
      req.get("x-gamehub-shutdown"),
      req.socket.remoteAddress,
      req.socket.localAddress,
    )
  ) {
    res.sendStatus(404);
    return;
  }
  res.once("finish", () => void shutdown());
  res.json({ ok: true });
});
app.get(
  "/api/dashboard",
  route(async (_, res) => {
    const upcomingWhere = {
      date: { gte: new Date() },
      status: { in: ["planned", "active"] },
    };
    const [players, games, activeSession, upcomingEvent, upcomingCount] =
      await Promise.all([
        db.player.count({ where: { archived: false } }),
        db.game.count(),
        db.gameSession.findFirst({
          where: {
            purpose: "game",
            status: { in: ["ready", "playing", "paused"] },
          },
          orderBy: { updatedAt: "desc" },
          select: {
            id: true,
            game: { select: { title: true } },
            event: { select: { name: true } },
          },
        }),
        db.event.findFirst({
          where: upcomingWhere,
          orderBy: { date: "asc" },
          include: { _count: { select: { players: true, lineup: true } } },
        }),
        db.event.count({ where: upcomingWhere }),
      ]);
    res.json({ players, games, activeSession, upcomingEvent, upcomingCount });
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
  route(async (req, res) => {
    const settings =
      gameModules[id(req) as keyof typeof gameModules]?.configSchema.parse(
        req.body,
      ) ?? configSchema.parse(req.body);
    res.json(
      await mediaWrite(async (tx) => {
        await validateAudio(tx, storage, soundIds(settings));
        return tx.game.update({ where: { id: id(req) }, data: { settings } });
      }),
    );
  }),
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
      ...(req.query.branchId ? { branchId: String(req.query.branchId) } : {}),
    };
    const [items, total] = await Promise.all([
      db.player.findMany({
        where,
        include: { department: true, branch: true },
        orderBy: [{ displayName: "asc" }, { id: "asc" }],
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
    const rows = z
      .array(
        playerSchema.extend({
          department: z.string().trim().max(100).optional(),
          branch: z.string().trim().max(100).optional(),
        }),
      )
      .min(1)
      .max(1000)
      .parse(req.body);
    res.json(
      await db.$transaction(
        async (tx) => {
          const results = [];
          for (const { department, branch, ...data } of rows) {
            const departmentId = department
              ? (
                  await tx.department.upsert({
                    where: { name: department },
                    create: { name: department },
                    update: {},
                  })
                ).id
              : data.departmentId;
            const branchId = branch
              ? (
                  await tx.branch.upsert({
                    where: { name: branch },
                    create: { name: branch },
                    update: {},
                  })
                ).id
              : data.branchId;
            results.push(
              await tx.player.create({
                data: { ...data, departmentId, branchId },
              }),
            );
          }
          return results;
        },
        { timeout: 30000 },
      ),
    );
  }),
);
app.get(
  "/api/players/:id/history",
  route(async (req, res) => {
    const records = await db.sessionPlayer.findMany({
      where: { playerId: id(req) },
      include: { session: { include: { game: true, event: true } } },
      orderBy: [{ session: { createdAt: "desc" } }, { sessionId: "desc" }],
    });
    if (!req.query.page && !req.query.limit) {
      res.json(records);
      return;
    }
    const history = playerHistory(records, id(req));
    const search = String(req.query.search ?? "")
      .trim()
      .toLowerCase();
    const filtered = history.items.filter(
      (r) =>
        (!search ||
          `${r.gameName} ${r.eventName ?? ""} ${r.teamName ?? ""}`
            .toLowerCase()
            .includes(search)) &&
        (!req.query.status ||
          req.query.status === "all" ||
          (req.query.status === "excluded"
            ? r.excluded
            : req.query.status === "active"
              ? !r.excluded && r.status !== "completed"
              : r.status === "completed" && !r.excluded)),
    );
    const limit = int(req.query.limit, 5, 50),
      page = Math.min(
        int(req.query.page, 1, 100000),
        Math.max(1, Math.ceil(filtered.length / limit)),
      );
    res.json({
      items: filtered.slice((page - 1) * limit, page * limit),
      total: filtered.length,
      page,
      limit,
      summary: history.summary,
    });
  }),
);
for (const [endpoint, model] of [
  ["departments", "department"],
  ["categories", "category"],
  ["branches", "branch"],
] as const) {
  app.get(
    `/api/${endpoint}`,
    route(async (_, res) =>
      res.json(
        await (model === "department"
          ? db.department.findMany({ orderBy: { name: "asc" } })
          : model === "branch"
            ? db.branch.findMany({ orderBy: { name: "asc" } })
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
          : model === "branch"
            ? db.branch.upsert({
                where: {
                  name: z.string().trim().min(1).max(100).parse(req.body.name),
                },
                create: { name: req.body.name.trim() },
                update: {},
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
  "/api/teams/random",
  route(async (req, res) => {
    const body = z
      .object({
        playerIds: z.array(z.string()).min(2).max(1000),
        count: z.number().int().min(2).max(20),
      })
      .parse(req.body);
    const players = await db.player.findMany({
      where: { id: { in: body.playerIds }, archived: false },
    });
    if (players.length !== new Set(body.playerIds).size)
      throw Error("Some selected players are unavailable");
    if (players.length < body.count)
      throw Error("Select at least one player per team");
    const groups = balancedTeams(players, body.count);
    const teams = await db.$transaction(
      groups.map((members, i) =>
        db.team.create({
          data: {
            name: `Team ${String.fromCharCode(65 + i)}`,
            color: ["#a78bfa", "#52c7a9", "#f0b85b", "#f38bb4"][i % 4],
            members: { create: members.map((p) => ({ playerId: p.id })) },
          },
        }),
      ),
    );
    res.status(201).json(teams);
  }),
);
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
            OR: [
              {
                text: {
                  contains: String(req.query.search),
                  mode: "insensitive" as const,
                },
              },
              {
                answers: {
                  some: {
                    text: {
                      contains: String(req.query.search),
                      mode: "insensitive" as const,
                    },
                  },
                },
              },
              {
                metadata: {
                  path: ["songTitle"],
                  string_contains: String(req.query.search),
                },
              },
            ],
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
    const paged = !!(req.query.page || req.query.limit);
    const page = int(req.query.page, 1, 100000),
      limit = int(req.query.limit, 10, 1000);
    const items = await db.question.findMany({
      where,
      include: includeQuestion,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: paged ? (page - 1) * limit : 0,
      take: paged ? limit : 1000,
    });
    const usage = await db.$queryRaw<
      { id: string; count: bigint }[]
    >`SELECT question->>'id' AS id, COUNT(*) AS count FROM "GameSession" s CROSS JOIN LATERAL jsonb_array_elements(s."state"->'questions') AS items(question) WHERE s.status='completed' AND s.purpose='game' AND (s."state"->'outcomes') ? (question->>'id') GROUP BY question->>'id'`;
    const counts = new Map(usage.map((row) => [row.id, Number(row.count)]));
    const rows = items.map((q) => ({
      ...q,
      usageCount: counts.get(q.id) ?? 0,
    }));
    res.json(
      paged
        ? {
            items: rows,
            total: await db.question.count({ where }),
            page,
            limit,
          }
        : rows,
    );
  }),
);
async function writeQuestion(body: unknown, questionId?: string) {
  const parsed = parseGameQuestion(body);
  await validateQuestionMedia(parsed);
  const { answers, media, ...data } = parsed;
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
async function validateQuestionMedia(q: ReturnType<typeof parseGameQuestion>) {
  const assets = await db.mediaAsset.findMany({
    where: { id: { in: q.media.map((m) => m.mediaId) } },
  });
  for (const association of q.media) {
    const asset = assets.find((a) => a.id === association.mediaId);
    if (!asset || asset.archived)
      throw Error("A selected media file is missing or archived.");
    const kind =
      association.role === "reveal"
        ? "image"
        : [
              "name-the-tune",
              "guess-the-voice",
              "guess-the-song",
              "sing-it-guess-it",
            ].includes(q.gameId)
          ? "audio"
          : q.gameId === "guess-the-movie"
            ? ["audio", "video", "image"].includes(String(q.metadata.mode))
              ? String(q.metadata.mode)
              : null
            : null;
    if (kind && !asset.mime.startsWith(kind + "/"))
      throw Error(`Choose ${kind} media for this field.`);
    await fs.access(path.join(storage, "media", asset.filename));
    if (
      association.role === "question" &&
      /^(audio|video)\//.test(asset.mime) &&
      [
        q.metadata.start,
        q.metadata.end,
        q.metadata.stopTime,
        q.metadata.continuationTime,
      ].some((v) => v != null)
    ) {
      const duration = await mediaDuration(
        path.join(storage, "media", asset.filename),
      );
      if (
        [
          q.metadata.start,
          q.metadata.end,
          q.metadata.stopTime,
          q.metadata.continuationTime,
        ].some((v) => typeof v === "number" && v > duration + 0.05)
      )
        throw Error("A playback timestamp is past the end of the recording.");
    }
  }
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
    for (const row of rows) {
      parseGameQuestion(row);
      await validateQuestionMedia(row);
    }
    res.json(await Promise.all(rows.map((r) => writeQuestion(r))));
  }),
);
app.get(
  "/api/question-packs",
  route(async (_, res) =>
    res.json(
      await db.questionPack.findMany({
        include: {
          items: {
            include: { question: { include: includeQuestion } },
            orderBy: { position: "asc" },
          },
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
    fileSize: maxUploadMb * 1024 * 1024,
  },
});
const extensions: Record<string, string[]> = {
  "audio/mpeg": [".mp3"],
  "audio/wav": [".wav"],
  "audio/ogg": [".ogg"],
  "audio/mp4": [".m4a"],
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
    ".m4a": b.subarray(4, 8).toString() === "ftyp",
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
const mediaMetadata = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  tags: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
});
const mediaDirectory = path.join(storage, "media");
const discardMedia = (filename: string) =>
  fs.unlink(path.join(mediaDirectory, filename)).catch((error) => {
    if (error.code !== "ENOENT")
      console.warn("Could not remove unused media", filename, error.code);
  });
async function identifyUpload(
  file: Express.Multer.File,
  audioOnly: boolean,
  limit: number,
) {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = Object.keys(extensions).find((m) => extensions[m].includes(ext));
  if (
    !mime ||
    (audioOnly && !mime.startsWith("audio/")) ||
    !(await detectFile(file.path, ext))
  )
    throw Error(
      `Unsupported or invalid media: ${path.basename(file.originalname)}`,
    );
  if (file.size > limit)
    throw Error(`The file exceeds the ${limit / 1024 ** 2} MB upload limit.`);
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file.path)) hash.update(chunk);
  return { mime, checksum: hash.digest("hex") };
}
async function prepareUpload(
  file: Express.Multer.File,
  mime: string,
  limit: number,
) {
  const prepared = await prepareMedia(file.path, mime, mediaDirectory);
  try {
    if (prepared.size > limit)
      throw Error(
        "The processed file exceeds the upload limit. Choose a smaller recording.",
      );
    return {
      ...prepared,
      duration: mime.startsWith("audio/")
        ? await mediaDuration(path.join(mediaDirectory, prepared.filename))
        : null,
    };
  } catch (error) {
    await discardMedia(prepared.filename);
    throw error;
  }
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
  ["/api/media", "/api/event-audio/library"],
  upload.array("files", 20),
  route(async (req, res) => {
    const files = req.files as Express.Multer.File[];
    const result = [];
    try {
      if (!files.length) throw Error("Select at least one media file.");
      const audioOnly = req.path.startsWith("/api/event-audio");
      const limit =
        (audioOnly
          ? (await audioUploadLimit(storage)).effectiveUploadMb
          : maxUploadMb) *
        1024 ** 2;
      const metadata = mediaMetadata.parse({
        name: req.body.name,
        description: req.body.description,
        category: req.body.category,
        tags: req.body.tags
          ? String(req.body.tags)
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean)
          : [],
      });
      for (const file of files) {
        const { mime, checksum } = await identifyUpload(file, audioOnly, limit);
        const duplicate = await db.mediaAsset.findUnique({
          where: { checksum },
        });
        if (duplicate) {
          result.push({ ...duplicate, duplicate: true });
          continue;
        }
        const prepared = await prepareUpload(file, mime, limit);
        try {
          const saved = await mediaWrite(async (tx) => {
            const existing = await tx.mediaAsset.findUnique({
              where: { checksum },
            });
            if (existing) return { ...existing, duplicate: true };
            return tx.mediaAsset.create({
              data: {
                ...prepared,
                checksum,
                name:
                  metadata.name ??
                  path.basename(file.originalname).slice(0, 200),
                description: metadata.description,
                category: metadata.category ?? "general",
                tags: metadata.tags ?? [],
              },
            });
          });
          if ("duplicate" in saved) await discardMedia(prepared.filename);
          result.push(saved);
        } catch (e) {
          await discardMedia(prepared.filename);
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
  "/api/event-audio/library/:id/file",
  upload.single("file"),
  route(async (req, res) => {
    const file = req.file;
    if (!file) throw Error("Choose an audio file to replace this recording.");
    try {
      const limit =
        (await audioUploadLimit(storage)).effectiveUploadMb * 1024 ** 2;
      const { mime, checksum } = await identifyUpload(file, true, limit);
      const prepared = await prepareUpload(file, mime, limit);
      try {
        const { previous, saved } = await mediaWrite(async (tx) => {
          const previous = await tx.mediaAsset.findUniqueOrThrow({
            where: { id: id(req) },
          });
          if (!previous.mime.startsWith("audio/"))
            throw Error("Choose an audio recording to replace.");
          const duplicate = await tx.mediaAsset.findUnique({
            where: { checksum },
          });
          if (duplicate?.id === previous.id)
            return { previous, saved: previous };
          if (duplicate)
            throw Error(
              `This recording already exists as "${duplicate.name}". Choose it from the library.`,
            );
          const refs = await audioReferences(tx, previous.id);
          const duration = prepared.duration!;
          const trimmedTracks = await tx.audioPlaylistTrack.count({
            where: {
              mediaId: previous.id,
              OR: [
                { start: { gte: duration } },
                { end: { gt: duration + 0.05 } },
              ],
            },
          });
          if (
            trimmedTracks ||
            previous.start >= duration ||
            (previous.end ?? 0) > duration + 0.05
          )
            throw Error(
              "The replacement is too short for an existing cue. Adjust the cue before replacing it.",
            );
          if (refs.questions || refs.sessions) {
            const previousDuration =
              previous.duration ??
              (await mediaDuration(
                path.join(mediaDirectory, previous.filename),
              ));
            if (duration + 0.05 < previousDuration)
              throw Error(
                "This recording is in use by a question or session. Choose a replacement of equal or greater length.",
              );
          }
          const saved = await tx.mediaAsset.update({
            where: { id: previous.id },
            data: { ...prepared, checksum },
          });
          return { previous, saved };
        });
        await discardMedia(
          saved.filename === previous.filename
            ? prepared.filename
            : previous.filename,
        );
        if (saved.filename !== previous.filename)
          io.emit("audio-asset-changed", saved.id);
        res.json(saved);
      } catch (error) {
        await discardMedia(prepared.filename);
        throw error;
      }
    } finally {
      await fs.unlink(file.path).catch(() => {});
    }
  }),
);
app.put(
  "/api/media/:id",
  route(async (req, res) => {
    const data = mediaMetadata
      .extend({
        archived: z.boolean().optional(),
        volume: z.number().min(0).max(1).optional(),
        start: z.number().min(0).optional(),
        end: z.number().min(0).nullable().optional(),
      })
      .parse(req.body);
    res.json(
      await mediaWrite(async (tx) => {
        if (data.archived) {
          const refs = await audioReferences(tx, id(req));
          if (
            refs.tracks ||
            refs.buttons ||
            refs.raffle ||
            refs.settings ||
            refs.games
          )
            throw Error(
              "Remove references from Event Audio & Playlist or Settings before archiving this recording.",
            );
        }
        return tx.mediaAsset.update({ where: { id: id(req) }, data });
      }),
    );
  }),
);
app.delete(
  "/api/media/:id",
  route(async (req, res) => {
    const m = await mediaWrite(async (tx) => {
      const asset = await tx.mediaAsset.findUniqueOrThrow({
        where: { id: id(req) },
      });
      const refs = await audioReferences(tx, asset.id);
      if (refs.settings || refs.games)
        throw Error(
          "This file is used by Sound & Feedback settings or Game defaults. Replace or reset that sound first.",
        );
      if (refs.questions || refs.sessions)
        throw Error(
          "Media is referenced by a question or game session. Reassign it in the question editor or replace the recording in place.",
        );
      if (
        (await tx.player.count({ where: { pictureId: asset.id } })) ||
        (await tx.team.count({ where: { logoId: asset.id } })) ||
        (await tx.event.count({ where: { logoId: asset.id } }))
      )
        throw Error("This image is used by a player, team or event");
      if (refs.tracks || refs.buttons || refs.raffle) {
        if (req.query.detach !== "true")
          throw Error(
            "This recording is used by event audio. Review its references in Audio Library to remove them.",
          );
        await detachAudio(tx, asset.id);
      }
      return tx.mediaAsset.delete({ where: { id: asset.id } });
    });
    await discardMedia(m.filename);
    if (m.mime.startsWith("audio/")) io.emit("audio-asset-changed", m.id);
    res.json({ ok: true });
  }),
);
async function serveMedia(mediaId: string, res: express.Response) {
  const m = await db.mediaAsset.findUniqueOrThrow({ where: { id: mediaId } });
  res.setHeader(
    "Content-Disposition",
    'inline; filename="clip' + path.extname(m.filename) + '"',
  );
  res.sendFile(m.filename, {
    root: path.join(storage, "media"),
    cacheControl: false,
    headers: { "Cache-Control": "no-cache" },
  });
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
    res.sendFile(media.filename, { root: path.join(storage, "thumbnails") });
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
      state.config.correctSoundId === String(req.params.mediaId) ||
      state.config.incorrectSoundId === String(req.params.mediaId) ||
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
    const soundRecord = await db.systemSetting.findUnique({
      where: { key: "sound" },
    });
    const feedback = soundSettings(soundRecord?.value);
    if (req.body.config?.volume == null)
      body.config.volume = feedback.mediaVolume;
    body.config = {
      ...body.config,
      ...Object.fromEntries(
        gameSoundKeys.map((key) => [key, body.config[key] ?? feedback[key]]),
      ),
      effectsVolume: feedback.effectsVolume,
      feedbackOverlays: feedback.feedbackOverlays,
      feedbackDuration: feedback.feedbackDuration,
      sound: body.config.sound && feedback.soundEffects,
    };
    if (body.purpose === "game" && !body.questionIds.length)
      throw Error("Select at least one question");
    if (body.purpose === "picker" && body.gameId !== "flip-card-challenge")
      throw Error("Invalid picker configuration");
    body.config = gameModules[body.gameId].configSchema.parse(body.config);
    await validateAudio(db, storage, soundIds(body.config));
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
      if (
        players.some((p) => !event.players.some((ep) => ep.playerId === p.id))
      )
        throw Error("Select participants from this event's player list");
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
        body.gameId === "sing-it-guess-it" &&
        ["lyrics", "lyrics-and-title"].includes(body.config.mode) &&
        !isLyricsQuestion(q)
      )
        throw Error(
          "This song needs visible lyrics, missing lyrics and a stop timestamp. Edit it in Game Resources first.",
        );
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
    const session = await mediaWrite(async (tx) => {
      await validateAudio(tx, storage, soundIds(body.config));
      const mediaIds = [
        ...new Set(snapshots.flatMap((q) => q.media.map((m) => m.id))),
      ];
      if (
        (await tx.mediaAsset.count({
          where: { id: { in: mediaIds }, archived: false },
        })) !== mediaIds.length
      )
        throw Error(
          "A selected question recording changed during setup. Review question media and try again.",
        );
      return tx.gameSession.create({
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
let audioOwner: string | null = null;
io.on("connection", (socket) => {
  socket.on("audio-claim", (reply: unknown) => {
    if (typeof reply !== "function") return;
    if (audioOwner !== null && audioOwner !== socket.id) {
      reply(false);
      return;
    }
    audioOwner = socket.id;
    reply(true);
  });
  const releaseAudio = () => {
    if (audioOwner === socket.id) audioOwner = null;
  };
  socket.on("audio-release", releaseAudio);
  socket.on("disconnect", releaseAudio);
  socket.on("audio-emergency-stop", () =>
    socket.broadcast.emit("audio-emergency-stop"),
  );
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
    const value: Record<string, string | number | boolean | null> = z
      .record(
        z.string(),
        z.union([z.string().max(2000), z.number(), z.boolean(), z.null()]),
      )
      .parse(req.body);
    if (id(req) === "sound") {
      const sound = soundSettings(value);
      const keys = [
        sound.audioPlayShortcut,
        sound.audioNextShortcut,
        sound.audioStopShortcut,
      ].filter(Boolean);
      if (new Set(keys.map((key) => key.toLowerCase())).size !== keys.length)
        throw Error("Choose distinct audio shortcuts.");
      res.json(
        await mediaWrite(async (tx) => {
          await validateAudio(tx, storage, soundIds(sound));
          return tx.systemSetting.upsert({
            where: { key: "sound" },
            create: { key: "sound", value: sound },
            update: { value: sound },
          });
        }),
      );
      return;
    }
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
        PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
        ...(url.searchParams.has("sslmode") && {
          PGSSLMODE: url.searchParams.get("sslmode")!,
        }),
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
    child.on("close", (code) =>
      code === 0
        ? resolve()
        : reject(
            Error(
              `PostgreSQL utility failed (${code}): ${url.password ? error.replaceAll(decodeURIComponent(url.password), "[redacted]") : error}`,
            ),
          ),
    );
  });
}
async function backup() {
  const name = `backup-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}`;
  const complete = path.join(storage, "backups", name);
  const dir = complete + ".incomplete";
  await fs.mkdir(dir, { recursive: true });
  await pgTool("pg_dump", [
    "-Fc",
    "--no-privileges",
    "--exclude-table=public._gamehub_installation",
    "-f",
    path.join(dir, "database.dump"),
  ]);
  await fs.cp(path.join(storage, "media"), path.join(dir, "media"), {
    recursive: true,
  });
  const settings = await db.systemSetting.findMany();
  await fs.writeFile(
    path.join(dir, "settings.json"),
    JSON.stringify(settings, null, 2),
  );
  const manifest = await buildManifest(dir, name, await backupCompatibility());
  await fs.writeFile(
    path.join(dir, "manifest.json"),
    JSON.stringify(manifest, null, 2),
  );
  await fs.rename(dir, complete);
  return manifest;
}
async function backupCompatibility() {
  const [[version], migrations] = await Promise.all([
    db.$queryRaw<
      { version: number }[]
    >`SELECT current_setting('server_version_num')::integer AS version`,
    db.$queryRaw<
      { migration_name: string }[]
    >`SELECT migration_name FROM "_prisma_migrations"
      WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name`,
  ]);
  return {
    application: process.env.GAMEHUB_BUILD ?? "0.1.0",
    postgresMajor: Math.floor(version.version / 10000),
    migrations: migrations.map(({ migration_name }) => migration_name),
  };
}
async function restoreMedia(
  directory: string,
  files: { path: string; sha256: string }[],
) {
  const additions = [];
  for (const file of files) {
    if (!file.path.startsWith("media/")) continue;
    const target = path.join(storage, file.path);
    const existing = await fs.lstat(target).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
    if (!existing) {
      additions.push({ source: path.join(directory, file.path), target });
    } else if (!existing.isFile() || (await checksum(target)) !== file.sha256) {
      throw Error(
        `Media conflict in ${file.path}. Restore into a separate GameHub installation.`,
      );
    }
  }
  for (const { source, target } of additions)
    await fs.copyFile(source, target, fsConstants.COPYFILE_EXCL);
}
app.get(
  "/api/backups",
  route(async (_, res) => {
    const dirs = await fs.readdir(path.join(storage, "backups"));
    const manifests = await Promise.all(
      dirs
        .filter((d) => backupName.safeParse(d).success)
        .map((d) =>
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
    const manifest = await validateManifest(dir, await backupCompatibility());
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
      const manifest = await validateManifest(dir, await backupCompatibility());
      await pgTool("pg_restore", ["--list", path.join(dir, "database.dump")]);
      const safety = await backup();
      await restoreMedia(dir, manifest.files);
      await pgTool("pg_restore", [
        "--clean",
        "--if-exists",
        "--no-owner",
        "--no-privileges",
        "--exit-on-error",
        "--single-transaction",
        "-d",
        decodeURIComponent(
          new URL(process.env.DATABASE_URL!).pathname.slice(1),
        ),
        path.join(dir, "database.dump"),
      ]);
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
  res.sendFile("index.html", { root: path.dirname(frontend) });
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
      const automatic = automaticCommand(state);
      if (!automatic) continue;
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
              type: automatic,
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
                id: `${automatic}:${current.id}:${current.version}`,
                sessionId: current.id,
                type: automatic,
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
}, 100).unref();
let databaseLock: Awaited<ReturnType<typeof claimDatabase>> | undefined;
let stopping = false;
async function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  applicationReady = false;
  while (maintenance || checkingTimers || activeWrites > 0)
    await new Promise((resolve) => setTimeout(resolve, 100));
  await new Promise<void>((resolve) => {
    void io.close(() => resolve());
    server.closeIdleConnections();
  });
  await Promise.allSettled([db.$disconnect(), databaseLock?.end()]);
  process.exit(code);
}
process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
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
    await Promise.all(
      ["media", "imports", "backups", "exports", "thumbnails"].map((dir) =>
        fs.mkdir(path.join(storage, dir), { recursive: true }),
      ),
    );
    const probe = path.join(storage, "media", `.write-check-${randomUUID()}`);
    await fs.writeFile(probe, "", { flag: "wx" });
    await fs.unlink(probe);
    databaseLock = await claimDatabase(() => {
      console.error(
        "Lost the database connection. Restart after PostgreSQL is available.",
      );
      void shutdown(1);
    });
    await recoverSessions();
    applicationReady = true;
    console.log(`GameHub API: http://${host}:${port}`);
  } catch (error) {
    const detail =
      error instanceof Error &&
      /^(Another GameHub|The database does not match)/.test(error.message)
        ? error.message
        : "Startup failed. Check PostgreSQL credentials, migrations, and storage permissions.";
    console.error(detail);
    await shutdown(1);
  }
});
