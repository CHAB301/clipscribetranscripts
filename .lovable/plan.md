

## Plan: Replace FFmpeg WASM with Web Audio API

### Checklist

1. **Rewrite `src/lib/audio-compress.ts`** — Replace FFmpeg with Web Audio API
   - Use `AudioContext.decodeAudioData()` to decode any media file
   - Downsample to 16kHz mono PCM
   - Encode as WAV (~19MB for 10 min, under Whisper's 25MB limit)
   - Keep the same `CompressProgress` type and `compressAudioForUpload` export signature so Dashboard needs minimal changes
   - No "loading" stage needed (no engine to download)

2. **Update `src/pages/Dashboard.tsx`** — Simplify progress UI
   - Remove the "Loading audio engine..." text (no engine to load)
   - Update progress text to "Extracting audio..."
   - Remove `@ffmpeg/ffmpeg` and `@ffmpeg/util` imports (already handled by the rewrite)

3. **Remove `@ffmpeg/ffmpeg` and `@ffmpeg/util` from `package.json`**

4. **Test end-to-end** — Upload a video file and verify compression + transcription works

### Technical Details

**Web Audio API approach:**
- `FileReader` reads the file as `ArrayBuffer`
- `AudioContext.decodeAudioData()` decodes it (hardware-accelerated, supports MP4/MP3/WAV/M4A natively)
- Downsample to 16kHz mono by creating an `OfflineAudioContext` at 16000Hz
- Encode the raw PCM samples into a WAV file (simple header + data)
- 10 min at 16kHz × 16-bit × mono = ~19.2MB (safely under 25MB)

**Key advantage:** Zero external downloads, instant start, works in all modern browsers without special headers.

