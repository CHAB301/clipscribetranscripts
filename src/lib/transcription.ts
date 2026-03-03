import { supabase } from "@/integrations/supabase/client";

/**
 * Calls the transcribe edge function to process a job with OpenAI Whisper.
 */
export async function requestTranscription(jobId: string): Promise<void> {
  console.log(`[ClipScribe] requestTranscription called for job: ${jobId}`);
  const { error } = await supabase.functions.invoke("transcribe", {
    body: { jobId },
  });
  if (error) {
    console.error("[ClipScribe] transcription request failed:", error);
  }
}

/**
 * Stub for starting a Stripe checkout session.
 */
export async function startCheckout(packId: string): Promise<void> {
  console.log(`[ClipScribe] startCheckout called for pack: ${packId}`);
  // TODO: Call edge function to create Stripe checkout session
}

/**
 * Get media duration from a File object using the browser's media API.
 */
export function getMediaDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const el = file.type.startsWith("video/")
      ? document.createElement("video")
      : document.createElement("audio");
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Math.ceil(el.duration));
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read media duration"));
    };
    el.src = url;
  });
}

export function downloadTextFile(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
