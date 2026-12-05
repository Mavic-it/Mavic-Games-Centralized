import "dotenv/config";
import pg from "pg";
import { spawn } from "node:child_process";
import path from "node:path";
import { createServer } from "node:net";

// Never run migrations, seeds or destructive test fixtures against the event database.
const source = new URL(process.env.DATABASE_URL);
const database = `gamehub_test_${Date.now()}`;
const admin = new pg.Client({ connectionString: source.href });
await admin.connect();
let created = false;
let server;
const run = (args, env) =>
  new Promise((resolve, reject) => {
    const child = spawn("bun", args, {
      env,
      stdio: "inherit",
      windowsHide: true,
    });
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? resolve() : reject(Error(`Test command failed (${code})`)),
    );
  });
try {
  await admin.query(`CREATE DATABASE "${database}"`);
  created = true;
  source.pathname = `/${database}`;
  const port = process.env.GAMEHUB_TEST_PORT ?? "4100";
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", () =>
      reject(
        Error(
          "Test port is already in use. Set GAMEHUB_TEST_PORT to a free local port.",
        ),
      ),
    );
    probe.listen(Number(port), "127.0.0.1", () => probe.close(resolve));
  });
  const env = {
    ...process.env,
    DATABASE_URL: source.href,
    PORT: port,
    STORAGE_PATH: path.resolve("storage", database),
    GAMEHUB_TEST_URL: `http://localhost:${port}`,
  };
  await run(["run", "db:migrate"], env);
  await run(["run", "db:seed"], env);
  server = spawn("bun", ["apps/api/src/index.ts"], {
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  server.on("error", (e) => console.error(e.message));
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null)
      throw Error("Isolated test server exited during startup");
    try {
      if ((await fetch(`${env.GAMEHUB_TEST_URL}/api/health`)).ok) {
        ready = true;
        break;
      }
    } catch {
      /* Await local startup. */
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (!ready) throw Error("Isolated test server did not start");
  await run(["run", "test:e2e", ...process.argv.slice(2)], env);
  const beforeRestart = await (
    await fetch(`${env.GAMEHUB_TEST_URL}/api/settings`)
  ).json();
  const audioSnapshot = async () => {
    const get = async (route) => {
      const response = await fetch(
        `${env.GAMEHUB_TEST_URL}/api/event-audio${route}`,
      );
      if (!response.ok)
        throw Error(`Audio verification request failed: ${route}`);
      return response.json();
    };
    const [library, events] = await Promise.all([
      get("/library"),
      get("/events"),
    ]);
    return {
      library,
      events: await Promise.all(
        events.map((event) => get(`/events/${event.id}`)),
      ),
    };
  };
  const audioBeforeRestart = await audioSnapshot();
  const stoppedForRestart = new Promise((resolve) =>
    server.once("close", resolve),
  );
  server.kill();
  await stoppedForRestart;
  server = spawn("bun", ["apps/api/src/index.ts"], {
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  let restarted = false;
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null)
      throw Error("Restart verification server exited.");
    try {
      if ((await fetch(`${env.GAMEHUB_TEST_URL}/api/health`)).ok) {
        restarted = true;
        break;
      }
    } catch {
      /* Await local restart. */
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (!restarted) throw Error("Restart verification server did not start.");
  const afterRestart = await (
    await fetch(`${env.GAMEHUB_TEST_URL}/api/settings`)
  ).json();
  if (
    JSON.stringify(beforeRestart.sound) !== JSON.stringify(afterRestart.sound)
  )
    throw Error("Sound settings changed after restarting.");
  for (const mediaId of [
    afterRestart.sound?.correctSoundId,
    afterRestart.sound?.incorrectSoundId,
  ].filter(Boolean)) {
    const recording = await fetch(
      `${env.GAMEHUB_TEST_URL}/api/media/${mediaId}/file`,
    );
    if (!recording.ok || !(await recording.arrayBuffer()).byteLength)
      throw Error("Custom sound unavailable after restarting.");
  }
  const audioAfterRestart = await audioSnapshot();
  if (JSON.stringify(audioBeforeRestart) !== JSON.stringify(audioAfterRestart))
    throw Error(
      "Audio library, playlist, or soundboard data changed after restart.",
    );
  for (const asset of audioAfterRestart.library.assets) {
    const file = await fetch(
      `${env.GAMEHUB_TEST_URL}/api/media/${asset.id}/file`,
      {
        headers: { Range: "bytes=0-31" },
      },
    );
    if (file.status !== 206 || (await file.arrayBuffer()).byteLength !== 32)
      throw Error("An Audio Library file could not be streamed after restart.");
  }
  console.log(
    "Restart verification passed: audio preferences, event playlists, and local recordings persisted.",
  );
} finally {
  if (server && server.exitCode === null) {
    const stopped = new Promise((resolve) => server.once("close", resolve));
    server.kill();
    await stopped;
  }
  if (created) {
    await admin.query(
      "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1",
      [database],
    );
    await admin.query(`DROP DATABASE "${database}"`);
  }
  await admin.end();
}
