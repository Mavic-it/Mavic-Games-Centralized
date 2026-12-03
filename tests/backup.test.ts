import { it, expect } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  buildManifest,
  validateManifest,
} from "../apps/api/src/backup-manifest";
it("validates a complete backup and rejects tampering before restore", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "gamehub-test-"));
  try {
    await fs.mkdir(path.join(dir, "media"));
    await fs.writeFile(path.join(dir, "media", "safe.mp3"), "original-media");
    await fs.writeFile(path.join(dir, "database.dump"), "test-dump");
    await fs.writeFile(path.join(dir, "settings.json"), "{}");
    const manifest = await buildManifest(dir, "test");
    await fs.writeFile(
      path.join(dir, "manifest.json"),
      JSON.stringify(manifest),
    );
    expect((await validateManifest(dir)).files).toHaveLength(3);
    await fs.writeFile(path.join(dir, "media", "safe.mp3"), "tampered-media");
    await expect(validateManifest(dir)).rejects.toThrow("checksum mismatch");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
