import { useParams, Link } from "react-router-dom";
import { useJob } from "@/hooks/useJobs";
import { downloadTextFile, requestTranscription } from "@/lib/transcription";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Copy, Download, RefreshCw, FileText, Captions, Loader2 } from "lucide-react";

function statusColor(status: string) {
  switch (status) {
    case "complete": return "bg-success text-success-foreground";
    case "processing": return "bg-warning text-warning-foreground";
    case "error": return "bg-destructive text-destructive-foreground";
    default: return "bg-muted text-muted-foreground";
  }
}

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: job, isLoading } = useJob(id!);
  const { toast } = useToast();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Job not found.</p>
      </div>
    );
  }

  const copyTranscript = () => {
    if (job.transcript_text) {
      navigator.clipboard.writeText(job.transcript_text);
      toast({ title: "Copied to clipboard" });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto flex items-center gap-4 py-4 px-4">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/app"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Link>
          </Button>
          <h1 className="text-lg font-display font-bold truncate">{job.original_filename}</h1>
          <Badge className={`ml-auto ${statusColor(job.status)}`}>{job.status}</Badge>
        </div>
      </header>

      <main className="container mx-auto px-4 py-10 max-w-3xl space-y-6">
        {/* Status info */}
        <Card>
          <CardContent className="py-6 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div><span className="text-muted-foreground block">Status</span><span className="font-medium capitalize">{job.status}</span></div>
            <div><span className="text-muted-foreground block">Duration</span><span className="font-medium">{job.duration_seconds ? `${Math.ceil(job.duration_seconds / 60)} min` : "—"}</span></div>
            <div><span className="text-muted-foreground block">Credits Used</span><span className="font-medium">{job.credits_used}</span></div>
            <div><span className="text-muted-foreground block">Created</span><span className="font-medium">{new Date(job.created_at).toLocaleDateString()}</span></div>
          </CardContent>
        </Card>

        {/* Processing state */}
        {(job.status === "uploaded" || job.status === "processing") && (
          <Card>
            <CardContent className="py-12 text-center">
              <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-4" />
              <p className="font-medium">
                {job.status === "uploaded" ? "Queued for processing..." : "Transcribing your media..."}
              </p>
              <p className="text-sm text-muted-foreground mt-1">This page auto-refreshes every 2 seconds.</p>
            </CardContent>
          </Card>
        )}

        {/* Error state */}
        {job.status === "error" && (
          <Card className="border-destructive/50">
            <CardContent className="py-8 text-center">
              <p className="text-destructive font-medium mb-2">Transcription failed</p>
              <p className="text-sm text-muted-foreground mb-4">{job.error_message || "An unknown error occurred."}</p>
              <Button variant="outline" onClick={() => requestTranscription(job.id)}>
                <RefreshCw className="h-4 w-4 mr-1" /> Retry
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Transcript */}
        {job.status === "complete" && (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="font-display text-lg">Transcript</CardTitle>
                <Button variant="ghost" size="sm" onClick={copyTranscript}>
                  <Copy className="h-4 w-4 mr-1" /> Copy
                </Button>
              </CardHeader>
              <CardContent>
                <div className="bg-muted rounded-lg p-4 max-h-96 overflow-y-auto text-sm leading-relaxed whitespace-pre-wrap font-body">
                  {job.transcript_text || "No transcript available."}
                </div>
              </CardContent>
            </Card>

            {/* Downloads */}
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                onClick={() => job.transcript_text && downloadTextFile(job.transcript_text, "transcript.txt")}
                disabled={!job.transcript_text}
              >
                <FileText className="h-4 w-4 mr-1" /> Download TXT
              </Button>
              <Button
                variant="outline"
                onClick={() => job.vtt_text && downloadTextFile(job.vtt_text, "captions.vtt")}
                disabled={!job.vtt_text}
              >
                <Captions className="h-4 w-4 mr-1" /> Download VTT
              </Button>
              <Button
                variant="outline"
                onClick={() => job.srt_text && downloadTextFile(job.srt_text, "captions.srt")}
                disabled={!job.srt_text}
              >
                <Download className="h-4 w-4 mr-1" /> Download SRT
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
