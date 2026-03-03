export type CompressProgress = {
  stage: "loading" | "compressing" | "done";
  /** 0-100 for compressing stage */
  percent: number;
};

/**
 * Extract audio from a media file and downsample to 16kHz mono WAV.
 * Uses the browser's native Web Audio API — no external dependencies.
 */
export async function compressAudioForUpload(
  file: File,
  onProgress?: (p: CompressProgress) => void
): Promise<File> {
  onProgress?.({ stage: "compressing", percent: 0 });

  // Read file into ArrayBuffer
  const arrayBuffer = await file.arrayBuffer();
  onProgress?.({ stage: "compressing", percent: 10 });

  // Decode audio using Web Audio API (hardware-accelerated)
  const audioCtx = new AudioContext();
  let audioBuffer: AudioBuffer;
  try {
    audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  } finally {
    await audioCtx.close();
  }
  onProgress?.({ stage: "compressing", percent: 40 });

  // Downsample to 16kHz mono using OfflineAudioContext
  const TARGET_SAMPLE_RATE = 16000;
  const duration = audioBuffer.duration;
  const offlineLength = Math.ceil(duration * TARGET_SAMPLE_RATE);
  const offlineCtx = new OfflineAudioContext(1, offlineLength, TARGET_SAMPLE_RATE);

  const source = offlineCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(offlineCtx.destination);
  source.start(0);

  const renderedBuffer = await offlineCtx.startRendering();
  onProgress?.({ stage: "compressing", percent: 70 });

  // Encode as WAV
  const wavBlob = encodeWAV(renderedBuffer);
  onProgress?.({ stage: "compressing", percent: 95 });

  const compressedName = file.name.replace(/\.[^.]+$/, "") + "_audio.wav";
  const result = new File([wavBlob], compressedName, { type: "audio/wav" });

  onProgress?.({ stage: "done", percent: 100 });
  return result;
}

/**
 * Encode an AudioBuffer as a 16-bit PCM WAV file.
 */
function encodeWAV(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const samples = buffer.getChannelData(0);
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = samples.length * blockAlign;
  const headerSize = 44;
  const totalSize = headerSize + dataSize;

  const arrayBuffer = new ArrayBuffer(totalSize);
  const view = new DataView(arrayBuffer);

  // RIFF header
  writeString(view, 0, "RIFF");
  view.setUint32(4, totalSize - 8, true);
  writeString(view, 8, "WAVE");

  // fmt sub-chunk
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true); // sub-chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true); // byte rate
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // data sub-chunk
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  // Write PCM samples (float32 → int16)
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    offset += 2;
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

function writeString(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}
