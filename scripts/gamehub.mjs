import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { networkInterfaces } from "node:os";
import { constants, createWriteStream, promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, parseEnv } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";
import { createInterface } from "node:readline/promises";
import { inspectDatabase } from "./deployment-database.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const managed = path.resolve(root, process.env.GAMEHUB_STATE_DIR || ".gamehub");
const nativeEnv = path.resolve(root, process.env.GAMEHUB_NATIVE_ENV || ".env");
const dockerEnv = path.resolve(
  root,
  process.env.GAMEHUB_DOCKER_ENV || ".env.docker",
);
const stateFile = path.join(managed, "deployment.json");
const instanceFile = path.join(managed, "native-process.json");
const isWindows = process.platform === "win32";
const apiEntry = path.join(root, "apps/api/dist/index.js");
const frontend = path.join(root, "apps/web/dist/index.html");
const prisma = path.join(root, "node_modules/prisma/build/index.js");
const backupName = /^backup-[a-zA-Z0-9-]+$/;
const random = () => randomBytes(16).toString("hex");
const exists = (file) =>
  fs.access(file).then(
    () => true,
    () => false,
  );
const readConfig = async (file) => parseEnv(await fs.readFile(file, "utf8"));
const readJson = async (file) =>
  fs
    .readFile(file, "utf8")
    .then(JSON.parse)
    .catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });
async function saveJson(file, data) {
  const temporary = file + "." + random() + ".tmp";
  await fs.writeFile(temporary, JSON.stringify(data, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
  await fs.rename(temporary, file);
}

const [action = "start", ...args] = process.argv.slice(2);
const { values: options } = parseArgs({
  args,
  options: {
    mode: { type: "string" },
    from: { type: "string" },
    to: { type: "string" },
    confirm: { type: "string" },
    "no-browser": { type: "boolean" },
    "create-database": { type: "boolean" },
    offline: { type: "boolean" },
    seed: { type: "boolean" },
    noninteractive: { type: "boolean" },
  },
});
const actions = [
  "setup",
  "start",
  "stop",
  "restart",
  "backup",
  "restore",
  "update",
  "diagnose",
];
const supportedModes = ["automatic", "docker", "native"];
const interactive = process.stdin.isTTY && !options.noninteractive;
let log;

function probe(command, args, env = process.env) {
  return spawnSync(command, args, {
    cwd: root,
    env,
    encoding: "utf8",
    timeout: 8000,
    windowsHide: true,
  });
}
function record(text) {
  if (log) fs.appendFile(log, text).catch(() => {});
}
async function run(command, args, env, description) {
  console.log(description);
  const secrets = [
    env.DATABASE_URL,
    env.GAMEHUB_DB_PASSWORD,
    env.GAMEHUB_SHUTDOWN_TOKEN,
  ];
  try {
    const url = new URL(env.DATABASE_URL);
    secrets.push(url.password, decodeURIComponent(url.password));
  } catch {
    /* No database URL for some commands. */
  }
  await fs.appendFile(log, `\n${description}\n`);
  return new Promise((resolve, reject) => {
    const output = createWriteStream(log, { flags: "a" });
    // Redact complete lines so a secret split across output chunks is also covered.
    const capture = (stream) => {
      let pending = "";
      const write = (line) => {
        for (const secret of secrets.filter(Boolean))
          line = line.replaceAll(secret, "[redacted]");
        output.write(line + "\n");
      };
      stream.setEncoding("utf8");
      stream.on("data", (chunk) => {
        const lines = (pending + chunk).split(/\r?\n/);
        pending = lines.pop();
        for (const line of lines) write(line);
      });
      stream.on("end", () => {
        if (pending) write(pending);
      });
    };
    const child = spawn(command, args, {
      cwd: root,
      env,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    capture(child.stdout);
    capture(child.stderr);
    child.on("error", () =>
      reject(Error(`${description} Could not run ${command}. See ${log}`)),
    );
    child.on("close", (code) => {
      output.end(() =>
        code === 0
          ? resolve()
          : reject(Error(`${description} Failed (exit ${code}). See ${log}`)),
      );
    });
  });
}

function dockerStatus(required = false) {
  const fail = (reason) => {
    if (required) throw Error(reason);
    return reason;
  };
  if (probe("docker", ["--version"]).status !== 0)
    return fail(
      "Docker CLI is missing. Install Docker Desktop or Docker Engine, or set up Native mode.",
    );
  if (probe("docker", ["compose", "version"]).status !== 0)
    return fail(
      "Docker Compose is missing. Install Docker Compose v2 or newer.",
    );
  const context = probe("docker", [
    "context",
    "inspect",
    "--format",
    "{{.Endpoints.docker.Host}}",
  ]);
  const endpoint = process.env.DOCKER_HOST || context.stdout?.trim();
  if (!endpoint || !/^(unix|npipe):\/\//.test(endpoint))
    return fail(
      "Select a local Docker context. GameHub needs access to local media folders.",
    );
  const info = probe("docker", [
    "info",
    "--format",
    "{{.OSType}}|{{.OperatingSystem}}",
  ]);
  if (info.status !== 0)
    return fail(
      "Docker daemon is unavailable. Start Docker Desktop or the Docker Engine service, then try again.",
    );
  if (!info.stdout.startsWith("linux|"))
    return fail("Docker must be configured to run Linux containers.");
  const label = /docker desktop/i.test(info.stdout)
    ? "Docker Desktop"
    : "Docker Engine";
  return { label };
}

function isPrivate(address) {
  const [a, b] = address.split(".").map(Number);
  return (
    a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
  );
}
function portNumber(value) {
  const port = Number(value ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("The application port must be between 1 and 65535.");
  return port;
}
function fingerprint(parts) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}
function validateBinding(bind, lan) {
  if (
    ["127.0.0.1", "localhost"].includes(bind) ||
    (lan &&
      (bind === "0.0.0.0" ||
        (/^\d+\.\d+\.\d+\.\d+$/.test(bind) && isPrivate(bind))))
  )
    return;
  throw Error(
    "Select a loopback address or explicitly enable LAN access for a private IPv4 bind.",
  );
}
async function configuration(mode, { allowCreate = false } = {}) {
  if (mode === "docker") {
    if (!(await exists(dockerEnv)) && allowCreate) {
      const project = `gamehub-${random().slice(0, 12)}`;
      await fs.writeFile(
        dockerEnv,
        [
          `GAMEHUB_PROJECT=${project}`,
          `GAMEHUB_DB_PASSWORD=${random()}`,
          "GAMEHUB_PORT=4000",
          "GAMEHUB_BIND=127.0.0.1",
          "GAMEHUB_LAN=0",
          "GAMEHUB_STORAGE=./storage/docker",
          `GAMEHUB_IMAGE=gamehub:${options.offline ? "local" : project}`,
          "",
        ].join("\n"),
        { flag: "wx", mode: 0o600 },
      );
    }
    if (!(await exists(dockerEnv)))
      throw Error("Docker configuration is missing. Run Setup-GameHub first.");
    const values = await readConfig(dockerEnv);
    if (
      !/^[a-z0-9][a-z0-9_-]*$/.test(values.GAMEHUB_PROJECT ?? "") ||
      !/^[a-fA-F0-9]{24,128}$/.test(values.GAMEHUB_DB_PASSWORD ?? "")
    )
      throw Error(
        "Set a valid GAMEHUB_PROJECT and a random hexadecimal GAMEHUB_DB_PASSWORD in the Docker configuration.",
      );
    const storage = path.resolve(
      root,
      values.GAMEHUB_STORAGE || "storage/docker",
    );
    const port = portNumber(values.GAMEHUB_PORT);
    const bind = values.GAMEHUB_BIND || "127.0.0.1";
    const lan = values.GAMEHUB_LAN === "1";
    validateBinding(bind, lan);
    if (bind === "localhost")
      throw Error("Use 127.0.0.1 for Docker's local bind address.");
    return {
      mode,
      storage,
      port,
      bind,
      lan,
      identity: fingerprint([values.GAMEHUB_PROJECT, storage]),
      env: {
        ...process.env,
        ...values,
        GAMEHUB_STORAGE: storage,
        GAMEHUB_PORT: String(port),
        GAMEHUB_BIND: bind,
        GAMEHUB_LAN: lan ? "1" : "0",
        GAMEHUB_UID: values.GAMEHUB_UID ?? String(process.getuid?.() ?? 999),
        GAMEHUB_GID: values.GAMEHUB_GID ?? String(process.getgid?.() ?? 999),
        GAMEHUB_IMAGE: values.GAMEHUB_IMAGE || "gamehub:local",
      },
    };
  }
  if (!(await exists(nativeEnv)) && allowCreate)
    await fs.copyFile(
      path.join(root, ".env.example"),
      nativeEnv,
      constants.COPYFILE_EXCL,
    );
  if (!(await exists(nativeEnv)))
    throw Error(
      "Native configuration is missing. Run Setup-GameHub and configure PostgreSQL in .env.",
    );
  const values = await readConfig(nativeEnv);
  let url;
  try {
    url = new URL(values.DATABASE_URL);
  } catch {
    /* Report configuration below. */
  }
  if (
    !url ||
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    url.password === "CHANGE_ME" ||
    !url.hostname ||
    !url.username ||
    !url.pathname.slice(1) ||
    ![null, "public"].includes(url.searchParams.get("schema"))
  )
    throw Error(
      `Edit ${nativeEnv} and set DATABASE_URL for a dedicated PostgreSQL database using the public schema.`,
    );
  const storage = path.resolve(root, values.STORAGE_PATH || "storage");
  const port = portNumber(values.PORT);
  const lan = values.GAMEHUB_LAN === "1";
  const bind =
    values.HOST && values.HOST !== "localhost" ? values.HOST : "127.0.0.1";
  validateBinding(bind, lan);
  return {
    mode,
    storage,
    port,
    bind,
    lan,
    identity: fingerprint([
      url.hostname,
      url.port || "5432",
      decodeURIComponent(url.pathname),
      storage,
    ]),
    env: {
      ...process.env,
      ...values,
      GAMEHUB_LAN: lan ? "1" : "0",
      HOST: bind,
      PORT: String(port),
      STORAGE_PATH: storage,
      NODE_ENV: "production",
    },
  };
}

async function chooseMode() {
  let mode = options.mode;
  if (!mode && interactive) {
    const input = await ask(
      "Choose deployment [Automatic / Docker / Native] (Automatic): ",
    );
    mode = input.trim().toLowerCase() || "automatic";
  }
  if (mode && !supportedModes.includes(mode))
    throw Error("Choose --mode automatic, docker, or native.");
  if (mode && mode !== "automatic") return mode;
  if (await exists(nativeEnv)) return "native";
  if (await exists(dockerEnv)) return "docker";
  return typeof dockerStatus() === "object" ? "docker" : "native";
}

function compose(args) {
  return [
    "compose",
    "--project-directory",
    root,
    "--env-file",
    dockerEnv,
    "-f",
    path.join(root, "compose.yaml"),
    ...args,
  ];
}
function composeRun(config, args, description) {
  return run("docker", compose(args), config.env, description);
}
async function prepareStorage(config, state) {
  const marker = path.join(config.storage, ".gamehub-storage-id");
  if (!(await exists(marker))) {
    if (state.initialized)
      throw Error(
        "The original media storage is missing. Mount or restore it before starting GameHub.",
      );
    await fs.mkdir(config.storage, { recursive: true });
    await fs.writeFile(marker, state.id + "\n", { flag: "wx", mode: 0o600 });
  }
  if ((await fs.readFile(marker, "utf8")).trim() !== state.id)
    throw Error(
      "This media directory belongs to a different GameHub installation.",
    );
  if (
    state.initialized &&
    !(
      await fs.stat(path.join(config.storage, "media")).catch(() => null)
    )?.isDirectory()
  )
    throw Error(
      "The GameHub media folder is missing. Restore the original storage before starting.",
    );
  await fs.access(config.storage, constants.R_OK | constants.W_OK);
  const disk = await fs
    .statfs(config.storage, { bigint: true })
    .catch(() => null);
  if (disk && disk.bavail * disk.bsize < 16n * 1024n * 1024n)
    throw Error(
      "Media storage has less than 16 MB of free disk space. Free up space before starting.",
    );
}

async function ensureBuild() {
  if (
    !(await exists(apiEntry)) ||
    !(await exists(frontend)) ||
    !(await exists(prisma))
  )
    throw Error(
      "Native application files or dependencies are missing. Run Setup-GameHub, or copy a prepared native release.",
    );
}
async function prepareNative(config) {
  if (options.offline) return ensureBuild();
  if (probe("bun", ["--version"]).status !== 0)
    throw Error("Install Bun 1.4+ to prepare a native build.");
  const buildEnv = { ...config.env, NODE_ENV: "development" };
  await run(
    "bun",
    ["install", "--frozen-lockfile"],
    buildEnv,
    "Installing locked application dependencies.",
  );
  await run(
    "bun",
    ["run", "db:generate"],
    buildEnv,
    "Generating the PostgreSQL client.",
  );
  await run(
    "bun",
    ["run", "build"],
    buildEnv,
    "Building the frontend and backend.",
  );
}
function pgTools(config, major) {
  const binary = (name, dir) =>
    dir ? path.join(dir, name + (isWindows ? ".exe" : "")) : name;
  const defaults = isWindows
    ? [18, major].map((version) =>
        path.join(
          process.env.ProgramFiles || "C:/Program Files",
          "PostgreSQL",
          String(version),
          "bin",
        ),
      )
    : [`/usr/lib/postgresql/${major}/bin`];
  const candidates = config.env.PG_BIN
    ? [config.env.PG_BIN]
    : [...defaults, ""];
  for (const dir of candidates) {
    const dump = probe(binary("pg_dump", dir), ["--version"], config.env);
    const restore = probe(binary("pg_restore", dir), ["--version"], config.env);
    const version = Number(/PostgreSQL\) (\d+)/.exec(dump.stdout ?? "")?.[1]);
    if (dump.status === 0 && restore.status === 0 && version >= major) {
      if (dir) config.env.PG_BIN = dir;
      return;
    }
  }
  throw Error(
    `Install PostgreSQL client tools version ${major} or newer and set PG_BIN to their bin directory.`,
  );
}
async function mediaTools(config) {
  const bundled = config.env.FFMPEG_PATH
    ? null
    : (await import("ffmpeg-static")).default;
  if (
    probe(
      config.env.FFMPEG_PATH || bundled || "ffmpeg",
      ["-version"],
      config.env,
    ).status !== 0
  )
    throw Error(
      "FFmpeg is unavailable. Prepare the bundled executable or set FFMPEG_PATH to a local executable.",
    );
}

function httpOrigin(config) {
  const address = ["0.0.0.0", "localhost"].includes(config.bind)
    ? "127.0.0.1"
    : config.bind;
  return `http://${address}:${config.port}`;
}
async function health(config) {
  try {
    const response = await fetch(httpOrigin(config) + "/api/health", {
      signal: AbortSignal.timeout(3000),
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
function ready(value, state) {
  return (
    value?.ok === true &&
    value.deployment === state.id &&
    value.frontend === true &&
    value.storage === "writable"
  );
}
async function waitReady(config, state, child) {
  for (let attempt = 0; attempt < 90; attempt++) {
    const status = await health(config);
    if (ready(status, state)) {
      const response = await fetch(httpOrigin(config), {
        signal: AbortSignal.timeout(3000),
      });
      if (
        response.ok &&
        response.headers.get("content-type")?.startsWith("text/html")
      )
        return;
    }
    if (child && (child.exitCode !== null || child.signalCode !== null)) break;
    await sleep(700);
  }
  throw Error(
    `GameHub did not become healthy. Check PostgreSQL, migrations, and storage. See ${log}`,
  );
}
function assertPort(config) {
  return new Promise((resolve, reject) => {
    const socket = createServer();
    socket.once("error", (error) =>
      reject(
        Error(
          error.code === "EADDRINUSE"
            ? `Port ${config.port} is already in use. Stop that application or choose a different port.`
            : `Cannot listen on ${config.bind}:${config.port}. Check the configured address and port.`,
        ),
      ),
    );
    socket.listen(config.port, config.bind, () => socket.close(resolve));
  });
}
function urls(config) {
  const origin = httpOrigin(config);
  console.log(`GameHub is ready at ${origin}`);
  if (config.lan) {
    const addresses = Object.values(networkInterfaces())
      .flat()
      .filter(
        (item) =>
          item?.family === "IPv4" &&
          !item.internal &&
          isPrivate(item.address) &&
          (config.bind === "0.0.0.0" || config.bind === item.address),
      );
    for (const address of new Set(addresses.map((item) => item.address)))
      console.log(`LAN: http://${address}:${config.port}`);
  }
  if (!options["no-browser"]) {
    const child = isWindows
      ? spawn("rundll32.exe", ["url.dll,FileProtocolHandler", origin], {
          windowsHide: true,
          detached: true,
          stdio: "ignore",
        })
      : spawn("xdg-open", [origin], { detached: true, stdio: "ignore" });
    child.on("error", () =>
      console.log("Open the address above in your browser."),
    );
    child.unref();
  }
}
async function start(config, state, { prepare = false } = {}) {
  const healthy = ready(await health(config), state);
  if (healthy && !prepare) {
    await prepareStorage(config, state);
    if (!state.initialized) {
      state.initialized = true;
      await saveJson(stateFile, state);
    }
    return;
  }
  if (healthy && prepare)
    throw Error(
      "Stop the existing GameHub server before preparing or updating it.",
    );
  await assertPort(config);
  await prepareStorage(config, state);
  config.env.GAMEHUB_DATA_ID = state.id;
  config.env.GAMEHUB_INITIALIZE_DATA = state.initialized ? "0" : "1";
  if (config.mode === "docker") {
    console.log(`Using ${dockerStatus(true).label}.`);
    config.env.GAMEHUB_SEED = options.seed ? "1" : "0";
    if (prepare && !options.offline) {
      await composeRun(
        config,
        ["pull", "db"],
        "Preparing the PostgreSQL image.",
      );
      await composeRun(config, ["build", "app"], "Building the GameHub image.");
    }
    await composeRun(
      config,
      [
        "up",
        "-d",
        "--wait",
        "--wait-timeout",
        "180",
        "--no-build",
        "--pull",
        "never",
      ],
      "Starting GameHub, applying migrations, and checking container health.",
    );
    await waitReady(config, state);
  } else {
    if (prepare) await prepareNative(config);
    await ensureBuild();
    const major = await inspectDatabase(config.env, {
      create: prepare && !state.initialized && options["create-database"],
      expected: state.initialized,
    });
    pgTools(config, major);
    await mediaTools(config);
    await run(
      process.execPath,
      [prisma, "migrate", "deploy"],
      config.env,
      "Applying pending PostgreSQL migrations.",
    );
    if (options.seed)
      await run(
        process.execPath,
        ["--import", "tsx", "packages/database/seed.ts"],
        config.env,
        "Adding demonstration data.",
      );
    const token = random();
    const fd = await fs.open(log, "a");
    try {
      const child = spawn(process.execPath, [apiEntry], {
        cwd: root,
        detached: true,
        windowsHide: true,
        env: { ...config.env, GAMEHUB_SHUTDOWN_TOKEN: token },
        stdio: ["ignore", fd.fd, fd.fd],
      });
      child.on("error", () =>
        record("Could not execute the native GameHub server.\n"),
      );
      child.unref();
      await saveJson(instanceFile, {
        id: state.id,
        pid: child.pid,
        token,
        bind: config.bind,
        port: config.port,
      });
      await waitReady(config, state, child);
    } finally {
      await fd.close();
    }
  }
  state.initialized = true;
  await saveJson(stateFile, state);
}

function pidExists(pid) {
  if (!Number.isInteger(pid) || pid < 1) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code !== "ESRCH";
  }
}
async function stop(config, state) {
  if (config.mode === "docker") {
    dockerStatus(true);
    await composeRun(
      config,
      ["stop"],
      "Stopping GameHub containers. Database and media are retained.",
    );
    return;
  }
  const running = await readJson(instanceFile);
  if (!running || running.id !== state.id || !pidExists(running.pid)) {
    console.log("No native server started by this launcher is running.");
    return;
  }
  if ((await health(running))?.deployment !== state.id)
    throw Error(
      "A recorded server process is still present but cannot be verified. Check the diagnostic logs before stopping it manually.",
    );
  const response = await fetch(
    httpOrigin(running) + "/api/deployment/shutdown",
    {
      method: "POST",
      headers: { "x-gamehub-shutdown": running.token },
      signal: AbortSignal.timeout(5000),
    },
  );
  if (!response.ok)
    throw Error(
      "The running instance did not authorize shutdown. Check its startup log.",
    );
  for (let i = 0; i < 240 && pidExists(running.pid); i++) await sleep(500);
  if (pidExists(running.pid))
    throw Error(
      "The server is still draining an operation. Wait for it to finish before restarting.",
    );
  await fs.unlink(instanceFile);
  console.log("GameHub stopped. PostgreSQL is still running.");
}

async function api(config, route, body, timeout = 600_000) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(httpOrigin(config) + "/api" + route, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    const result = await response.json();
    if (response.ok) return result;
    if (
      attempt >= 5 ||
      !result.error?.startsWith("Wait for other uploads or updates")
    )
      throw Error(result.error || "GameHub maintenance request failed.");
    await sleep(140);
  }
}
async function copyBackup(source, destination, name) {
  const directory = path.join(destination, name);
  const stage = await fs.mkdtemp(path.join(destination, ".gamehub-copy-"));
  try {
    if (await exists(directory))
      throw Error(
        `A backup already exists at ${directory}. Choose another folder.`,
      );
    const entries = await fs.readdir(source, { withFileTypes: true });
    for (const filename of [
      "manifest.json",
      "database.dump",
      "settings.json",
    ]) {
      if (!entries.find((entry) => entry.name === filename)?.isFile())
        throw Error(`Backup is missing a regular ${filename} file.`);
      await fs.copyFile(
        path.join(source, filename),
        path.join(stage, filename),
      );
    }
    const manifestFile = path.join(stage, "manifest.json");
    const manifest = await readJson(manifestFile);
    if (manifest.name !== name)
      await saveJson(manifestFile, { ...manifest, name });
    if (!entries.find((entry) => entry.name === "media")?.isDirectory())
      throw Error("Backup is missing its media directory.");
    await fs.mkdir(path.join(stage, "media"));
    for (const entry of await fs.readdir(path.join(source, "media"), {
      withFileTypes: true,
    })) {
      if (!entry.isFile())
        throw Error("Backup media must contain only regular files.");
      await fs.copyFile(
        path.join(source, "media", entry.name),
        path.join(stage, "media", entry.name),
      );
    }
    await fs.rename(stage, directory);
    return directory;
  } catch (error) {
    record(`Incomplete copy retained at ${stage}\n`);
    throw error;
  }
}
async function ask(question) {
  const input = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    return await input.question(question);
  } finally {
    input.close();
  }
}
async function transfer(config, state) {
  if (!ready(await health(config), state))
    throw Error(
      "Start the configured GameHub installation before using backup or restore.",
    );
  const backups = path.join(config.storage, "backups");
  if (action === "backup") {
    const { name } = await api(config, "/backups", {});
    await api(config, `/backups/${name}/validate`, {});
    let destination = path.join(backups, name);
    if (options.to) {
      const folder = path.resolve(options.to);
      await fs.mkdir(folder, { recursive: true });
      destination = await copyBackup(destination, folder, name);
    }
    console.log(`Verified backup: ${destination}`);
    return;
  }
  const from =
    options.from ||
    (interactive ? await ask("Path to the backup folder: ") : "");
  if (!from) throw Error("Specify the backup folder with --from.");
  const source = path.resolve(from.trim().replace(/^"(.*)"$/, "$1"));
  const manifest = await readJson(path.join(source, "manifest.json"));
  if (!backupName.test(manifest?.name ?? ""))
    throw Error("This folder does not contain a GameHub backup manifest.");
  const confirmation =
    options.confirm ||
    (interactive
      ? await ask(
          "This replaces the target database. Type RESTORE GAMEHUB to continue: ",
        )
      : "");
  if (confirmation !== "RESTORE GAMEHUB")
    throw Error("Restore canceled. Explicit confirmation is required.");
  const name =
    path.basename(source) === manifest.name && path.dirname(source) === backups
      ? manifest.name
      : `backup-import-${random()}`;
  const imported = name !== manifest.name;
  if (imported) await copyBackup(source, backups, name);
  try {
    await api(config, `/backups/${name}/validate`, {});
  } catch (error) {
    if (imported)
      await fs.rename(
        path.join(backups, name),
        path.join(backups, name + ".invalid"),
      );
    throw error;
  }
  const result = await api(config, `/backups/${name}/restore`, {
    confirmation,
  });
  console.log(
    `Restore complete. Your pre-restore backup is at ${path.join(backups, result.recoveryBackup)}`,
  );
}

async function diagnose(state) {
  const summary = [];
  const print = (line) => {
    console.log(line);
    summary.push(line);
  };
  print(`OS: ${process.platform} ${process.arch} | Node ${process.version}`);
  const docker = dockerStatus();
  print(
    typeof docker === "object" ? `Docker: ${docker.label} is ready` : docker,
  );
  const bun = probe("bun", ["--version"]);
  print(bun.status === 0 ? `Bun: ${bun.stdout.trim()}` : "Bun: unavailable");
  print(
    `Native configuration: ${(await exists(nativeEnv)) ? "present" : "missing"}`,
  );
  print(
    `Docker configuration: ${(await exists(dockerEnv)) ? "present" : "missing"}`,
  );
  await fs.appendFile(log, summary.splice(0).join("\n") + "\n");
  console.log(`Diagnostic log: ${log}`);
  if (!state) return;
  const config = await configuration(state.mode);
  print(
    `Selected mode: ${state.mode}\nStorage: ${config.storage}\nApplication URL: ${httpOrigin(config)}`,
  );
  print(
    `Matching server ready: ${ready(await health(config), state) ? "yes" : "no"}`,
  );
  if (state.mode === "native") {
    config.env.GAMEHUB_DATA_ID = state.id;
    const major = await inspectDatabase(config.env, {
      expected: state.initialized,
    });
    pgTools(config, major);
    print(`PostgreSQL ${major} and backup tools are available.`);
  }
  await fs.appendFile(log, summary.join("\n") + "\n");
}

async function main() {
  if (!actions.includes(action))
    throw Error(`Choose an action: ${actions.join(", ")}.`);
  if (options.mode && !supportedModes.includes(options.mode))
    throw Error("Choose --mode automatic, docker, or native.");
  await fs.mkdir(managed, { recursive: true, mode: 0o700 });
  log = path.join(managed, `${action}-${Date.now()}.log`);
  const lock = path.join(managed, "launcher.lock");
  let handle;
  try {
    handle = await fs.open(lock, "wx", 0o600);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const owner = await readJson(lock).catch(() => null);
    const age = Date.now() - (await fs.stat(lock)).mtimeMs;
    if (pidExists(owner?.pid) || (!owner && age < 30000))
      throw Error(
        "Another GameHub launcher operation is running. Wait for it to finish.",
      );
    await fs.unlink(lock);
    handle = await fs.open(lock, "wx", 0o600);
  }
  try {
    await handle.writeFile(JSON.stringify({ pid: process.pid }));
    let state = await readJson(stateFile);
    if (action === "diagnose") return await diagnose(state);
    const firstSetup =
      !state && (action === "setup" || (action === "start" && interactive));
    if (!state && !firstSetup)
      throw Error(
        "GameHub has not been configured here. Run Setup-GameHub first.",
      );
    if (
      state &&
      options.mode &&
      options.mode !== "automatic" &&
      options.mode !== state.mode
    )
      throw Error(
        `This folder is set to ${state.mode}. Back up and restore into a separately configured folder to change modes.`,
      );
    const mode = state?.mode || (await chooseMode());
    const config = await configuration(mode, {
      allowCreate: firstSetup,
    });
    if (!state) {
      state = {
        id: random(),
        mode,
        identity: config.identity,
        initialized: false,
      };
      await saveJson(stateFile, state);
    }
    if (config.identity !== state.identity)
      throw Error(
        "The configured database or media location changed. Restore the original configuration or set up a separate installation.",
      );
    if (action === "update" && ready(await health(config), state)) {
      const { name } = await api(config, "/backups", {});
      await api(config, `/backups/${name}/validate`, {});
      console.log(
        `Pre-update backup: ${path.join(config.storage, "backups", name)}`,
      );
    }
    if (action === "stop" || action === "restart" || action === "update") {
      await stop(config, state);
      if (action === "stop") return;
    }
    if (action === "backup" || action === "restore")
      return await transfer(config, state);
    await start(config, state, {
      prepare: firstSetup || action === "setup" || action === "update",
    });
    urls(config);
  } finally {
    await handle.close();
    await fs.unlink(lock);
  }
}

try {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 24 || (major === 24 && minor < 11))
    throw Error("Use Node.js 24.11 or later.");
  await main();
} catch (error) {
  if (log)
    await fs
      .appendFile(log, (error.message || "Launcher error") + "\n")
      .catch(() => {});
  console.error(error.message || "Launcher error");
  process.exitCode = 1;
}
