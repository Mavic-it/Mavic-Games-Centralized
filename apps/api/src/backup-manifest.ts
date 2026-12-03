import { createHash } from "node:crypto";
import { createReadStream, promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";
const entry = z.object({
  path: z
    .string()
    .regex(/^(database\.dump|settings\.json|media\/[a-zA-Z0-9._-]+)$/),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  size: z.number().int().min(0),
});
const schema = z.object({
  version: z.literal(2),
  name: z.string(),
  createdAt: z.iso.datetime(),
  mediaCount: z.number().int().min(0),
  database: z.literal("database.dump"),
  files: z.array(entry),
});
export async function checksum(file: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
export async function buildManifest(directory: string, name: string) {
  const media = await fs.readdir(path.join(directory, "media"));
  const files = await Promise.all(
    ["database.dump", "settings.json", ...media.map((f) => "media/" + f)].map(
      async (file) => ({
        path: file,
        sha256: await checksum(path.join(directory, file)),
        size: (await fs.stat(path.join(directory, file))).size,
      }),
    ),
  );
  return schema.parse({
    version: 2,
    name,
    createdAt: new Date().toISOString(),
    mediaCount: media.length,
    database: "database.dump",
    files,
  });
}
export async function validateManifest(directory: string) {
  const manifest = schema.parse(
    JSON.parse(
      await fs.readFile(path.join(directory, "manifest.json"), "utf8"),
    ),
  );
  if (
    !manifest.files.some((f) => f.path === "database.dump") ||
    !manifest.files.some((f) => f.path === "settings.json")
  )
    throw Error("Incomplete backup manifest");
  if (
    (await fs.readdir(path.join(directory, "media"))).length !==
    manifest.mediaCount
  )
    throw Error("Backup media count mismatch");
  for (const file of manifest.files) {
    const resolved = path.resolve(directory, file.path);
    if (!resolved.startsWith(path.resolve(directory) + path.sep))
      throw Error("Unsafe backup path");
    if (
      (await fs.stat(resolved)).size !== file.size ||
      (await checksum(resolved)) !== file.sha256
    )
      throw Error(`Backup checksum mismatch: ${file.path}`);
  }
  return manifest;
}
