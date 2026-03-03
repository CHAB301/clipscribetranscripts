import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";

let ffmpeg: FFmpeg | null = null;

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpeg && ffmpeg.loaded) return ffmpeg;

  ffmpeg = new FFmpeg();
  // Load FFmpeg WASM from CDN
  await ffmpeg.load({
    coreURL: "https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.js",
    wasmURL: "https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.wasm",
  });
  return ffmpeg;
}

export type CompressProgress = {
  stage: "loading" | "compressing" | "done";
  /** 0-100 for compressing stage */
  percent: number;
};

/**
 * Extract audio from a media file and compress it to a mono 64kbps MP3.
 * Runs entirely in the browser via FFmpeg WASM.
 */
export async function compressAudioForUpload(
  file: File,
  onProgress?: (p: CompressProgress) => void
): Promise<File> {
  onProgress?.({ stage: "loading", percent: 0 });

  const ff = await getFFmpeg();

  onProgress?.({ stage: "compressing", percent: 0 });

  // Track progress
  ff.on("progress", ({ progress }) => {
    onProgress?.({ stage: "compressing", percent: Math.round(progress * 100) });
  });

  const inputName = "input" + getExtension(file.name);
  const outputName = "output.mp3";

  await ff.writeFile(inputName, await fetchFile(file));

  // Extract audio → mono, 64kbps MP3
  await ff.exec([
    "-i", inputName,
    "-vn",              // strip video
    "-ac", "1",         // mono
    "-ab", "64k",       // 64kbps bitrate
    "-f", "mp3",
    outputName,
  ]);

  const data = await ff.readFile(outputName) as Uint8Array;

  // Cleanup
  await ff.deleteFile(inputName);
  await ff.deleteFile(outputName);

  onProgress?.({ stage: "done", percent: 100 });

  const arrayBuffer = new ArrayBuffer(data.byteLength);
  new Uint8Array(arrayBuffer).set(data);
  const blob = new Blob([arrayBuffer], { type: "audio/mpeg" });
  const compressedName = file.name.replace(/\.[^.]+$/, "") + "_audio.mp3";
  return new File([blob], compressedName, { type: "audio/mpeg" });
}

function getExtension(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot >= 0 ? filename.substring(dot) : "";
}
