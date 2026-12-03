import ffmpegPath from "ffmpeg-static";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { promises as fs } from "node:fs";

/** Decode locally, remove identifying tags and normalize to browser-compatible codecs. */
export async function prepareMedia(
  input: string,
  mime: string,
  directory: string,
  maxDimension = 2560,
  outputName?: string,
) {
  const audio = mime.startsWith("audio");
  const video = mime.startsWith("video");
  const extension = audio ? ".mp3" : video ? ".mp4" : ".png";
  const filename = outputName ?? randomUUID() + extension;
  const output = path.join(directory, filename);
  const args = [
    "-nostdin",
    "-max_alloc",
    "536870912",
    "-hide_banner",
    "-loglevel",
    "error",
    "-xerror",
    "-y",
    "-i",
    input,
    "-map_metadata",
    "-1",
    "-map_chapters",
    "-1",
    ...(audio
      ? [
          "-map",
          "0:a:0",
          "-vn",
          "-c:a",
          "libmp3lame",
          "-q:a",
          "3",
          "-id3v2_version",
          "0",
          "-write_id3v1",
          "0",
        ]
      : video
        ? [
            "-map",
            "0:v:0",
            "-map",
            "0:a:0?",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "22",
            "-pix_fmt",
            "yuv420p",
            "-vf",
            "scale=trunc(iw/2)*2:trunc(ih/2)*2",
            "-c:a",
            "aac",
            "-movflags",
            "+faststart",
          ]
        : [
            "-map",
            "0:v:0",
            "-frames:v",
            "1",
            "-vf",
            `scale='min(${maxDimension},iw)':'min(${maxDimension},ih)':force_original_aspect_ratio=decrease`,
            "-c:v",
            "png",
          ]),
    output,
  ];
  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(process.env.FFMPEG_PATH ?? ffmpegPath!, args, {
        windowsHide: true,
        stdio: ["ignore", "ignore", "pipe"],
      });
      let details = "";
      const timeout = setTimeout(() => {
        child.kill();
        reject(
          Error("Media conversion exceeded 10 minutes. Try a shorter clip."),
        );
      }, 600000);
      child.stderr.on("data", (d) => {
        details = (details + d.toString()).slice(-2000);
      });
      child.once("error", (e) => {
        clearTimeout(timeout);
        reject(e);
      });
      child.once("close", (code) => {
        clearTimeout(timeout);
        if (code === 0) resolve();
        else
          reject(
            Error(
              `Media cannot be decoded. Upload valid MP3/WAV/OGG, H.264 MP4/WebM, or an image. ${details.slice(-300)}`,
            ),
          );
      });
    });
    return {
      filename,
      mime: audio ? "audio/mpeg" : video ? "video/mp4" : "image/png",
      size: (await fs.stat(output)).size,
    };
  } catch (e) {
    await fs.unlink(output).catch(() => {});
    throw e;
  }
}
