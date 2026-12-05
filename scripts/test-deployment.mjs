import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import { createServer } from "node:net";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { parseEnv } from "node:util";
import pg from "pg";
import { io } from "socket.io-client";

const root = process.cwd();
const unique = Date.now() + "_" + randomBytes(4).toString("hex");
const work = path.resolve(
  process.env.GAMEHUB_SMOKE_ARTIFACTS || ".gamehub",
  "deployment smoke " + unique,
);
const docker = process.argv.includes("--docker");
const databaseUrl = new URL(
  process.env.GAMEHUB_SMOKE_DATABASE_URL ||
    process.env.DATABASE_URL ||
    parseEnv(await fs.readFile(".env", "utf8")).DATABASE_URL,
);
const admin = new pg.Client({ connectionString: databaseUrl.href });
const databases = [];
const profiles = [];
const dockerProject = "gamehub-smoke-" + unique.replace("_", "-");

async function testDatabase(suffix, create = true) {
  const name = "gamehub_smoke_" + unique + "_" + suffix;
  if (create) await admin.query(`CREATE DATABASE "${name}"`);
  databases.push(name);
  const url = new URL(databaseUrl);
  url.pathname = "/" + name;
  return url.href;
}
async function serverOnFreePort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return server;
}
async function profile(name, db, assignedPort) {
  const folder = path.join(work, name);
  await fs.mkdir(folder, { recursive: true });
  const storage = path.join(folder, "media storage");
  let port = assignedPort;
  if (!port) {
    const probe = await serverOnFreePort();
    port = probe.address().port;
    await new Promise((resolve) => probe.close(resolve));
  }
  const env = {
    ...process.env,
    GAMEHUB_STATE_DIR: folder,
    GAMEHUB_NATIVE_ENV: path.join(folder, "native.env"),
    GAMEHUB_DOCKER_ENV: path.join(folder, "docker.env"),
  };
  const nativeConfig = (lan) =>
    [
      `DATABASE_URL=${JSON.stringify(db)}`,
      `STORAGE_PATH=${JSON.stringify(storage.replaceAll("\\", "/"))}`,
      `PORT=${port}`,
      `HOST=${lan ? "0.0.0.0" : "127.0.0.1"}`,
      `GAMEHUB_LAN=${lan ? 1 : 0}`,
      "",
    ].join("\n");
  if (db) await fs.writeFile(env.GAMEHUB_NATIVE_ENV, nativeConfig(false));
  else
    await fs.writeFile(
      env.GAMEHUB_DOCKER_ENV,
      [
        `GAMEHUB_PROJECT=${dockerProject}`,
        `GAMEHUB_DB_PASSWORD=${randomBytes(16).toString("hex")}`,
        `GAMEHUB_STORAGE=${JSON.stringify(storage.replaceAll("\\", "/"))}`,
        `GAMEHUB_PORT=${port}`,
        "",
      ].join("\n"),
    );
  const result = {
    folder,
    storage,
    env,
    docker: !db,
    nativeConfig,
    origin: `http://127.0.0.1:${port}`,
    port,
  };
  profiles.push(result);
  return result;
}

function launcher(profile, ...args) {
  return execFileSync(
    process.execPath,
    ["scripts/gamehub.mjs", ...args, "--no-browser", "--noninteractive"],
    {
      cwd: root,
      env: profile.env,
      windowsHide: true,
      encoding: "utf8",
      timeout: 300_000,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
}
function expectFailure(profile, args, pattern) {
  assert.throws(
    () => launcher(profile, ...args),
    (error) => error.status === 1 && pattern.test(error.stderr),
  );
}
async function request(profile, endpoint, data) {
  for (let i = 0; i < 8; i++) {
    const response = await fetch(
      profile.origin + "/api" + endpoint,
      data === undefined
        ? { headers: { Connection: "close" } }
        : {
            method: "POST",
            headers:
              data instanceof FormData
                ? { Connection: "close" }
                : { Connection: "close", "Content-Type": "application/json" },
            body: data instanceof FormData ? data : JSON.stringify(data),
          },
    );
    const result = await response.json();
    if (response.ok) return result;
    if (/wait for other/i.test(result.error ?? "")) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      continue;
    }
    assert.fail(`${endpoint} failed (${response.status}): ${result.error}`);
  }
  assert.fail(`${endpoint} stayed busy`);
}
async function socketConnect(origin) {
  const socket = io(origin, {
    transports: ["websocket"],
    timeout: 4000,
    reconnection: false,
    extraHeaders: { Origin: origin },
  });
  try {
    await new Promise((resolve, reject) =>
      socket.once("connect", resolve).once("connect_error", reject),
    );
  } finally {
    socket.close();
  }
}

async function reportDockerFailure(profile) {
  const files = await fs.readdir(profile.folder);
  for (const name of files.filter((file) => file.endsWith(".log")).sort()) {
    const log = await fs.readFile(path.join(profile.folder, name), "utf8");
    console.error(
      `\n${name}\n${log.trimEnd().split("\n").slice(-80).join("\n")}`,
    );
  }

  spawnSync(
    "docker",
    [
      "compose",
      "--env-file",
      profile.env.GAMEHUB_DOCKER_ENV,
      "-f",
      "compose.yaml",
      "logs",
      "--no-color",
      "--tail",
      "80",
      "db",
      "migrate",
      "app",
    ],
    {
      cwd: root,
      env: profile.env,
      stdio: "inherit",
      timeout: 15_000,
      windowsHide: true,
    },
  );
}

await admin.connect();
try {
  const native = await profile("source", await testDatabase("source", false));
  console.log(
    launcher(
      native,
      "setup",
      "--offline",
      "--mode",
      "native",
      "--create-database",
    ).trim(),
  );
  const first = await request(native, "/health");
  assert.equal(first.frontend, true);
  assert.equal(first.storage, "writable");
  const instance = JSON.parse(
    await fs.readFile(path.join(native.folder, "native-process.json"), "utf8"),
  );
  launcher(native, "start");
  assert.equal(
    JSON.parse(
      await fs.readFile(
        path.join(native.folder, "native-process.json"),
        "utf8",
      ),
    ).pid,
    instance.pid,
  );
  expectFailure(native, ["start", "--mode", "docker"], /separately configured/);
  const originCheck = await fetch(native.origin + "/api/health", {
    headers: { Origin: "https://unrelated.invalid", Connection: "close" },
  });
  assert.equal(originCheck.status, 403);
  await socketConnect(native.origin);

  const player = await request(native, "/players", {
    firstName: "Deployment",
    lastName: "Smoke",
    displayName: "Deployment Smoke",
  });
  const form = new FormData();
  form.append(
    "files",
    new Blob([await fs.readFile("apps/web/public/sounds/chime.wav")], {
      type: "audio/wav",
    }),
    "deployment-chime.wav",
  );
  form.append("category", "sound-effects");
  const [media] = await request(native, "/media", form);
  const backupParent = path.join(work, "transfer copies");
  console.log(launcher(native, "backup", "--to", backupParent).trim());
  const [name] = await fs.readdir(backupParent);
  const backup = path.join(backupParent, name);
  const manifest = JSON.parse(
    await fs.readFile(path.join(backup, "manifest.json"), "utf8"),
  );
  assert.equal(manifest.version, 3);
  assert.equal(manifest.mediaCount, 1);
  const extra = await request(native, "/players", {
    firstName: "After",
    lastName: "Backup",
    displayName: "After Backup",
  });
  expectFailure(native, ["restore", "--from", backup], /Explicit confirmation/);
  const tampered = path.join(work, "tampered backup");
  await fs.cp(backup, tampered, { recursive: true });
  await fs.appendFile(
    path.join(tampered, "database.dump"),
    "invalid test bytes",
  );
  expectFailure(
    native,
    ["restore", "--from", tampered, "--confirm", "RESTORE GAMEHUB"],
    /checksum mismatch/i,
  );
  assert.equal(
    (await request(native, "/players?limit=100")).items.some(
      (item) => item.id === extra.id,
    ),
    true,
  );
  console.log(
    launcher(
      native,
      "restore",
      "--from",
      backup,
      "--confirm",
      "RESTORE GAMEHUB",
    ).trim(),
  );
  assert.equal(
    (await request(native, "/players?limit=100")).items.some(
      (item) => item.id === extra.id,
    ),
    false,
  );

  console.log(launcher(native, "restart").trim());
  assert.equal((await request(native, "/health")).deployment, first.deployment);
  assert.equal(
    (await fetch(native.origin + "/api/media/" + media.id + "/file")).status,
    200,
  );
  const locked = await serverOnFreePort();
  try {
    const conflict = await profile(
      "conflict",
      await testDatabase("conflict"),
      locked.address().port,
    );
    expectFailure(
      conflict,
      ["setup", "--offline", "--mode", "native"],
      /port .*already in use/i,
    );
  } finally {
    await new Promise((resolve) => locked.close(resolve));
  }

  const privateInterface = Object.values(networkInterfaces())
    .flat()
    .find(
      (address) =>
        address?.family === "IPv4" &&
        !address.internal &&
        /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(address.address),
    );
  if (privateInterface) {
    launcher(native, "stop");
    await fs.writeFile(
      native.env.GAMEHUB_NATIVE_ENV,
      native.nativeConfig(true),
    );
    launcher(native, "start");
    const lanOrigin = `http://${privateInterface.address}:${native.port}`;
    assert.equal((await fetch(lanOrigin)).status, 200);
    await socketConnect(lanOrigin);
    console.log(
      "PASS: opted-in LAN HTTP and WebSocket through this host's private IPv4 address.",
    );
  } else console.log("SKIP: no private IPv4 interface for the LAN check.");

  const target = await profile(
    "target",
    docker ? null : await testDatabase("target"),
  );
  console.log(
    launcher(
      target,
      "setup",
      "--offline",
      "--mode",
      docker ? "docker" : "native",
    ).trim(),
  );
  console.log(
    launcher(
      target,
      "restore",
      "--from",
      backup,
      "--confirm",
      "RESTORE GAMEHUB",
    ).trim(),
  );
  assert.equal(
    (await request(target, "/players?limit=100")).items.some(
      (item) => item.id === player.id,
    ),
    true,
  );
  assert.equal(
    (await fetch(target.origin + "/api/media/" + media.id + "/file")).status,
    200,
  );
  console.log(launcher(target, "restart").trim());
  assert.equal(
    (await request(target, "/players?limit=100")).items.some(
      (item) => item.id === player.id,
    ),
    true,
  );
  if (docker) {
    const dockerPlayer = await request(target, "/players", {
      firstName: "Docker",
      lastName: "Transfer",
      displayName: "Docker Transfer",
    });
    const state = JSON.parse(
      await fs.readFile(path.join(target.folder, "deployment.json"), "utf8"),
    );
    execFileSync(
      "docker",
      [
        "compose",
        "--env-file",
        target.env.GAMEHUB_DOCKER_ENV,
        "-f",
        "compose.yaml",
        "up",
        "-d",
        "--no-deps",
        "--force-recreate",
        "--no-build",
        "--pull",
        "never",
        "--wait",
        "app",
      ],
      {
        cwd: root,
        env: {
          ...target.env,
          GAMEHUB_DATA_ID: state.id,
          GAMEHUB_UID: String(process.getuid?.() ?? 999),
          GAMEHUB_GID: String(process.getgid?.() ?? 999),
        },
        windowsHide: true,
        timeout: 180_000,
        stdio: "inherit",
      },
    );
    const restarted = await request(target, "/health");
    assert.equal(restarted.deployment, state.id);
    assert.equal(restarted.database, "connected");
    assert.equal(restarted.frontend, true);
    assert.equal(restarted.storage, "writable");
    assert.equal(
      (await request(target, "/players?limit=100")).items.some(
        (item) => item.id === dockerPlayer.id,
      ),
      true,
    );
    const exported = path.join(work, "docker export");
    launcher(target, "backup", "--to", exported);
    const [dockerBackup] = await fs.readdir(exported);
    launcher(
      native,
      "restore",
      "--from",
      path.join(exported, dockerBackup),
      "--confirm",
      "RESTORE GAMEHUB",
    );
    assert.equal(
      (await request(native, "/players?limit=100")).items.some(
        (item) => item.id === dockerPlayer.id,
      ),
      true,
    );
    assert.equal(
      (await fetch(native.origin + "/api/media/" + media.id + "/file")).status,
      200,
    );
  }
  console.log(
    "PASS: setup, persistence, health, port conflicts, duplicate startup, backup, restore, and transfer.",
  );
} catch (error) {
  const target = profiles.find((profile) => profile.docker);
  if (target)
    await reportDockerFailure(target).catch((diagnosticError) =>
      console.error(
        "Could not collect Docker smoke test logs:",
        diagnosticError.message,
      ),
    );
  throw error;
} finally {
  for (const item of profiles.reverse()) {
    try {
      launcher(item, "stop");
    } catch (error) {
      console.error(error.stderr || error.message);
    }
  }
  for (const name of databases)
    await admin
      .query(`DROP DATABASE IF EXISTS "${name}"`)
      .catch(() => console.error(`Test database still exists: ${name}`));
  await admin.end();
  console.log(`Diagnostic logs: ${work}`);
}
