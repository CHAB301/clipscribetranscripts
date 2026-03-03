

## The Challenge

A 10-minute video can be 50-500MB depending on quality, but OpenAI Whisper only accepts files up to **25MB**. The key insight: **we only need the audio track** for transcription. A 10-minute mono MP3 at 64kbps is only ~4.8MB — well within Whisper's limit.

## Solution: Client-Side Audio Extraction with FFmpeg WASM

We'll use `@ffmpeg/ffmpeg` (runs entirely in the browser via WebAssembly) to extract and compress the audio before uploading. This way, even a 500MB video gets reduced to a small MP3 that Whisper can handle.

### Math
- 10 min × 64kbps mono MP3 ≈ **4.8MB** (well under 25MB)
- We can safely support files up to ~50 min of audio at this bitrate

### Changes

**1. Install `@ffmpeg/ffmpeg` and `@ffmpeg/util`**

**2. Create `src/lib/audio-compress.ts`**
- New utility that loads FFmpeg WASM in the browser
- Takes a `File`, converts it to a mono 64kbps MP3
- Returns the compressed `File` ready for upload
- Shows progress feedback

**3. Update `src/pages/Dashboard.tsx`**
- Raise `MAX_SIZE` to ~200MB (raw input limit)
- Add a "Compressing audio..." state between file selection and upload
- After file is selected, run the compression step, then upload the compressed MP3 (not the original file)
- Update UI copy to "Max 10 minutes" instead of "Max 25MB" (since duration is the real constraint now)

**4. Update `src/pages/Landing.tsx`**
- Update FAQ to reflect "up to 10 minutes" instead of "25MB"

**5. Add duration validation**
- After reading media duration, reject files longer than 10 minutes with a clear toast message
- This replaces the file-size check as the primary constraint

### Flow After Changes

```text
User selects file (up to ~200MB)
  → Read duration (reject if >10 min)
  → Check credits (1 per minute)
  → Compress to mono 64kbps MP3 via FFmpeg WASM (~5MB for 10 min)
  → Upload compressed MP3 to Supabase storage
  → Trigger transcription edge function
  → Whisper processes the small MP3 file
```

No edge function changes needed — the compressed file will always be under 25MB.

