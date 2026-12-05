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
const manifestFields = {
  name: z.string(),
  createdAt: z.iso.datetime(),
  mediaCount: z.number().int().min(0),
  database: z.literal("database.dump"),
  files: z.array(entry),
};
const compatibility = z.object({
  application: z.string(),
  postgresMajor: z.number().int().positive(),
  migrations: z.array(z.string()),
});
type Compatibility = z.infer<typeof compatibility>;
const schema = z.discriminatedUnion("version", [
  z.object({ version: z.literal(2), ...manifestFields }),
  z.object({ version: z.literal(3), ...manifestFields, compatibility }),
]);
export async function checksum(file: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
export async function buildManifest(
  directory: string,
  name: string,
  versions?: Compatibility,
) {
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
    ...(versions ? { version: 3, compatibility: versions } : { version: 2 }),
    name,
    createdAt: new Date().toISOString(),
    mediaCount: media.length,
    database: "database.dump",
    files,
  });
}
export async function validateManifest(
  directory: string,
  target?: Compatibility,
) {
  const manifest = schema.parse(
    JSON.parse(
      await fs.readFile(path.join(directory, "manifest.json"), "utf8"),
    ),
  );
  const paths = new Set(manifest.files.map((f) => f.path));
  if (
    paths.size !== manifest.files.length ||
    !paths.has("database.dump") ||
    !paths.has("settings.json")
  )
    throw Error("Incomplete backup manifest");
  if (!(await fs.lstat(path.join(directory, "media"))).isDirectory())
    throw Error("Invalid backup media directory");
  const media = await fs.readdir(path.join(directory, "media"));
  if (
    media.length !== manifest.mediaCount ||
    paths.size !== media.length + 2 ||
    media.some((file) => !paths.has(`media/${file}`))
  )
    throw Error("Backup media count mismatch");
  if (target && manifest.version === 3) {
    if (manifest.compatibility.postgresMajor > target.postgresMajor)
      throw Error(
        "This backup requires the same or a newer PostgreSQL major version.",
      );
    if (
      JSON.stringify(manifest.compatibility.migrations) !==
      JSON.stringify(target.migrations)
    )
      throw Error(
        "This backup uses a different database schema. Use the matching GameHub release to restore it.",
      );
  }
  for (const file of manifest.files) {
    const resolved = path.resolve(directory, file.path);
    if (!resolved.startsWith(path.resolve(directory) + path.sep))
      throw Error("Unsafe backup path");
    const stats = await fs.lstat(resolved);
    if (
      !stats.isFile() ||
      stats.size !== file.size ||
      (await checksum(resolved)) !== file.sha256
    )
      throw Error(`Backup checksum mismatch: ${file.path}`);
  }
  return manifest;
}
