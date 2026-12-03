import { it, expect } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import ffmpeg from "ffmpeg-static";
import { prepareMedia } from "../apps/api/src/media-processing";
const run = (args: string[]) =>
  new Promise<void>((resolve, reject) => {
    const child = spawn(
      ffmpeg!,
      ["-hide_banner", "-loglevel", "error", ...args],
      { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] },
    );
    let details = "";
    child.stderr.on("data", (d) => (details += d.toString()));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve()
        : reject(Error("Fixture generation failed: " + details)),
    );
  });
it("removes identifying tags and validates decoded audio before storage", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "gamehub-media-test-"));
  try {
    const source = path.join(dir, "source.mp3");
    await run([
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=0.2",
      "-metadata",
      "title=PRIVATE_TITLE_5298",
      "-metadata",
      "artist=PRIVATE_ARTIST_5298",
      source,
    ]);
    expect(
      (await fs.readFile(source)).includes(Buffer.from("PRIVATE_TITLE_5298")),
    ).toBe(true);
    const out = await prepareMedia(source, "audio/mpeg", dir);
    const data = await fs.readFile(path.join(dir, out.filename));
    expect(out.mime).toBe("audio/mpeg");
    expect(data.length).toBeGreaterThan(100);
    expect(data.includes(Buffer.from("PRIVATE_TITLE_5298"))).toBe(false);
    expect(data.includes(Buffer.from("PRIVATE_ARTIST_5298"))).toBe(false);
    await fs.writeFile(path.join(dir, "corrupt.mp3"), "not an audio file");
    await expect(
      prepareMedia(path.join(dir, "corrupt.mp3"), "audio/mpeg", dir),
    ).rejects.toThrow("cannot be decoded");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}, 30000);
