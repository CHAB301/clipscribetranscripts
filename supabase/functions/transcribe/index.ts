import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.98.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function formatTimestamp(seconds: number, useSrt: boolean): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  const sep = useSrt ? "," : ".";
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}${sep}${String(ms).padStart(3, "0")}`;
}

interface Segment {
  start: number;
  end: number;
  text: string;
}

function toVtt(segments: Segment[]): string {
  let vtt = "WEBVTT\n\n";
  for (const seg of segments) {
    vtt += `${formatTimestamp(seg.start, false)} --> ${formatTimestamp(seg.end, false)}\n${seg.text.trim()}\n\n`;
  }
  return vtt;
}

function toSrt(segments: Segment[]): string {
  let srt = "";
  segments.forEach((seg, i) => {
    srt += `${i + 1}\n${formatTimestamp(seg.start, true)} --> ${formatTimestamp(seg.end, true)}\n${seg.text.trim()}\n\n`;
  });
  return srt;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { jobId } = await req.json();
    if (!jobId) throw new Error("jobId is required");

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get job details
    const { data: job, error: jobError } = await supabase
      .from("transcription_jobs")
      .select("*")
      .eq("id", jobId)
      .single();
    if (jobError || !job) throw new Error("Job not found");

    // Server-side credit validation: recalculate cost from duration
    if (job.duration_seconds != null) {
      const expectedCredits = Math.ceil(job.duration_seconds / 60);
      if (job.credits_used < expectedCredits) {
        console.error(`Credit mismatch: job ${jobId} charged ${job.credits_used} but should be ${expectedCredits}`);
        await supabase
          .from("transcription_jobs")
          .update({ status: "error", error_message: "Credit validation failed. Please try again." })
          .eq("id", jobId);
        return new Response(JSON.stringify({ error: "Credit validation failed" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Update status to processing
    await supabase
      .from("transcription_jobs")
      .update({ status: "processing" })
      .eq("id", jobId);

    // Download file from storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("media_uploads")
      .download(job.media_path);
    if (downloadError || !fileData) throw new Error("Failed to download media file: " + downloadError?.message);

    // Check file size (Whisper limit is 25MB)
    const fileBytes = await fileData.arrayBuffer();
    if (fileBytes.byteLength > 25 * 1024 * 1024) {
      await supabase
        .from("transcription_jobs")
        .update({
          status: "error",
          error_message: "File exceeds OpenAI Whisper's 25MB limit. Please upload a smaller file or compress the audio.",
        })
        .eq("id", jobId);

      // Refund credits
      await supabase
        .from("profiles")
        .update({ credits_balance: (await supabase.from("profiles").select("credits_balance").eq("id", job.user_id).single()).data!.credits_balance + job.credits_used })
        .eq("id", job.user_id);

      await supabase.from("credit_transactions").insert({
        user_id: job.user_id,
        type: "refund",
        amount: job.credits_used,
        job_id: jobId,
      });

      return new Response(JSON.stringify({ error: "File too large for Whisper API" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get original filename extension for content type
    const filename = job.original_filename || "audio.mp3";

    // Call OpenAI Whisper API with verbose_json for segments
    const formData = new FormData();
    formData.append("file", new Blob([fileBytes]), filename);
    formData.append("model", "whisper-1");
    formData.append("response_format", "verbose_json");

    const whisperResponse = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: formData,
    });

    if (!whisperResponse.ok) {
      const errText = await whisperResponse.text();
      console.error("Whisper API error details:", whisperResponse.status, errText);

      const userMessage = whisperResponse.status === 429
        ? "Transcription service is busy. Please try again in a few minutes."
        : "Transcription failed. Please try again later.";

      await supabase
        .from("transcription_jobs")
        .update({
          status: "error",
          error_message: userMessage,
        })
        .eq("id", jobId);

      return new Response(JSON.stringify({ error: "Whisper API error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = await whisperResponse.json();
    const transcriptText = result.text || "";
    const segments: Segment[] = (result.segments || []).map((s: any) => ({
      start: s.start,
      end: s.end,
      text: s.text,
    }));

    const vttText = segments.length > 0 ? toVtt(segments) : "";
    const srtText = segments.length > 0 ? toSrt(segments) : "";

    // Update job with results
    await supabase
      .from("transcription_jobs")
      .update({
        status: "complete",
        transcript_text: transcriptText,
        vtt_text: vttText,
        srt_text: srtText,
        completed_at: new Date().toISOString(),
      })
      .eq("id", jobId);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("transcribe error:", e);
    return new Response(JSON.stringify({ error: "An unexpected error occurred. Please try again." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
