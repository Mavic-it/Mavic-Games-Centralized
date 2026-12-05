import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [mode, output] = process.argv.slice(2);
if (!["native", "docker"].includes(mode) || !output)
  throw Error(
    "Usage: node scripts/package-gamehub.mjs native|docker <new release directory>",
  );
const destination = path.resolve(output);
await fs.mkdir(path.dirname(destination), { recursive: true });
await fs.mkdir(destination); // Refuse to replace a release or installation.
const copy = async (name, filter) => {
  const target = path.join(destination, name);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.cp(path.join(root, name), target, { recursive: true, filter });
};
const run = (command, args, cwd = root) =>
  execFileSync(command, args, { cwd, stdio: "inherit", windowsHide: true });

for (const entry of await fs.readdir(root))
  if (/^[a-z]+-gamehub\.bat$/i.test(entry)) await copy(entry);
for (const file of [
  "README.md",
  "docs/DEPLOYMENT.md",
  ".env.example",
  ".env.docker.example",
  "compose.yaml",
  "scripts/gamehub.mjs",
  "scripts/deployment-database.mjs",
  "scripts/gamehub.sh",
  "scripts/gamehub.cmd",
  "scripts/start-gamehub.ps1",
])
  await copy(file);

if (mode === "docker") {
  run("docker", [
    "image",
    "save",
    "-o",
    path.join(destination, "gamehub-images.tar"),
    "gamehub:local",
    "postgres:18.7-bookworm",
  ]);
} else {
  for (const file of [
    "package.json",
    "bun.lock",
    "tsconfig.json",
    "prisma.config.ts",
    "apps",
    "packages",
    "tests",
  ])
    await copy(
      file,
      (source) =>
        !["node_modules", "dist", "generated"].includes(path.basename(source)),
    );
  // Hoist dependencies so the finished folder has no machine-specific dependency junctions.
  // Reuse the already prepared native executables instead of running download hooks again.
  run(
    "bun",
    ["install", "--frozen-lockfile", "--linker", "hoisted", "--ignore-scripts"],
    destination,
  );
  const modulesIn = async (folder) =>
    createRequire(
      await fs.realpath(
        path.join(folder, "node_modules", "prisma", "package.json"),
      ),
    );
  async function copyBinaries(dependency, match) {
    const source = path.dirname(
      (await modulesIn(root)).resolve(dependency + "/package.json"),
    );
    const target = path.dirname(
      (await modulesIn(destination)).resolve(dependency + "/package.json"),
    );
    const files = (await fs.readdir(source)).filter((file) => match.test(file));
    if (!files.length)
      throw Error(
        `Prepare ${dependency}'s executables on this platform before packaging.`,
      );
    for (const file of files)
      await fs.copyFile(path.join(source, file), path.join(target, file));
  }
  await copyBinaries(
    "ffmpeg-static",
    /^ffmpeg(?:\.exe)?(?:\.(?:LICENSE|README))?$/,
  );
  await copyBinaries(
    "@prisma/engines",
    /^(schema-engine-|query-engine-|libquery_engine-)/,
  );
  for (const file of [
    "apps/api/dist",
    "apps/web/dist",
    "packages/database/generated",
  ])
    await copy(file);
}
console.log(`Prepared ${mode} release: ${destination}`);
