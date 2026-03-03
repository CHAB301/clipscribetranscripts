import { useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { useJobs } from "@/hooks/useJobs";
import { supabase } from "@/integrations/supabase/client";
import { getMediaDuration, requestTranscription } from "@/lib/transcription";
import { compressAudioForUpload, type CompressProgress } from "@/lib/audio-compress";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Upload, CreditCard, History, LogOut, FileAudio, Coins, Settings, User } from "lucide-react";
import { useQueryClient, useQuery } from "@tanstack/react-query";

const ACCEPTED_TYPES = ["video/mp4", "audio/mpeg", "audio/wav", "audio/x-m4a", "audio/mp4"];
const MAX_SIZE = 200 * 1024 * 1024;
const MAX_DURATION_SECONDS = 10 * 60;

function statusColor(status: string) {
  switch (status) {
    case "complete": return "bg-success text-success-foreground";
    case "processing": return "bg-warning text-warning-foreground";
    case "error": return "bg-destructive text-destructive-foreground";
    default: return "bg-muted text-muted-foreground";
  }
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const { profile, refreshProfile } = useProfile();
  const { data: jobs } = useJobs();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [compressProgress, setCompressProgress] = useState<CompressProgress | null>(null);
  const [showCreditsModal, setShowCreditsModal] = useState(false);

  const { data: transactions } = useQuery({
    queryKey: ["credit_transactions", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("credit_transactions")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast({ title: "Invalid file type", description: "Supported: MP4, MP3, WAV, M4A", variant: "destructive" });
      return;
    }
    if (file.size > MAX_SIZE) {
      toast({ title: "File too large", description: "Max raw file size is 200MB", variant: "destructive" });
      return;
    }

    setUploading(true);
    try {
      const durationSeconds = await getMediaDuration(file);

      if (durationSeconds > MAX_DURATION_SECONDS) {
        toast({ title: "File too long", description: "Maximum duration is 10 minutes.", variant: "destructive" });
        setUploading(false);
        return;
      }

      const creditsRequired = Math.ceil(durationSeconds / 60);

      if (!profile || profile.credits_balance < creditsRequired) {
        setShowCreditsModal(true);
        setUploading(false);
        return;
      }

      const compressedFile = await compressAudioForUpload(file, (p) => setCompressProgress(p));

      const jobId = crypto.randomUUID();
      const mediaPath = `${user!.id}/${jobId}/${compressedFile.name}`;

      setCompressProgress(null);

      const { error: uploadError } = await supabase.storage
        .from("media_uploads")
        .upload(mediaPath, compressedFile);
      if (uploadError) throw uploadError;

      const { error: jobError } = await supabase.from("transcription_jobs").insert({
        id: jobId,
        user_id: user!.id,
        original_filename: file.name,
        media_path: mediaPath,
        status: "uploaded" as const,
        duration_seconds: durationSeconds,
        credits_used: creditsRequired,
      });
      if (jobError) throw jobError;

      const { error: creditError } = await supabase
        .from("profiles")
        .update({ credits_balance: profile.credits_balance - creditsRequired })
        .eq("id", user!.id);
      if (creditError) throw creditError;

      await supabase.from("credit_transactions").insert({
        user_id: user!.id,
        type: "usage" as const,
        amount: -creditsRequired,
        job_id: jobId,
      });

      refreshProfile();
      queryClient.invalidateQueries({ queryKey: ["jobs"] });

      requestTranscription(jobId);

      navigate(`/app/jobs/${jobId}`);
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between py-4 px-4">
          <Link to="/app" className="text-xl font-display font-bold tracking-tight">
            Clip<span className="text-primary">Scribe</span>
          </Link>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-sm font-medium">
              <Coins className="h-4 w-4 text-primary" />
              <span>{profile?.credits_balance ?? "..."} credits</span>
            </div>
            <Button variant="outline" size="sm" asChild><Link to="/app/buy-credits"><CreditCard className="h-4 w-4 mr-1" /> Buy Credits</Link></Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-10 max-w-4xl">
        <Tabs defaultValue="transcribe" className="space-y-8">
          <TabsList className="grid w-full grid-cols-2 max-w-xs">
            <TabsTrigger value="transcribe" className="gap-1.5"><Upload className="h-4 w-4" /> Transcribe</TabsTrigger>
            <TabsTrigger value="settings" className="gap-1.5"><Settings className="h-4 w-4" /> Settings</TabsTrigger>
          </TabsList>

          {/* Transcribe Tab */}
          <TabsContent value="transcribe" className="space-y-8">
            {/* Upload Card */}
            <Card className="border-dashed border-2 border-border hover:border-primary/50 transition-colors">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Upload className="h-10 w-10 text-muted-foreground mb-4" />
                <h3 className="font-display font-semibold text-lg mb-1">Upload media file</h3>
                <p className="text-sm text-muted-foreground mb-4">MP4, MP3, WAV, M4A — Max 10 minutes</p>
                {compressProgress && compressProgress.stage !== "done" && (
                  <div className="w-full max-w-xs mb-4 space-y-1">
                    <p className="text-xs text-muted-foreground text-center">
                      Extracting audio... {compressProgress.percent}%
                    </p>
                    <Progress value={compressProgress.percent} />
                  </div>
                )}
                <Button disabled={uploading} onClick={() => fileRef.current?.click()}>
                  {compressProgress && compressProgress.stage !== "done"
                    ? "Compressing..."
                    : uploading
                      ? "Uploading..."
                      : "Choose File"}
                </Button>
                <input ref={fileRef} type="file" accept=".mp4,.mp3,.wav,.m4a" className="hidden" onChange={handleUpload} />
              </CardContent>
            </Card>

            {/* Recent Jobs */}
            <div>
              <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
                <History className="h-5 w-5" /> Recent Jobs
              </h3>
              {!jobs || jobs.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center text-muted-foreground">
                    <FileAudio className="h-10 w-10 mx-auto mb-3 opacity-50" />
                    <p>No transcription jobs yet. Upload a file to get started!</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  {jobs.map((job) => (
                    <Link key={job.id} to={`/app/jobs/${job.id}`}>
                      <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
                        <CardContent className="flex items-center justify-between py-4">
                          <div className="flex items-center gap-3">
                            <FileAudio className="h-5 w-5 text-muted-foreground" />
                            <div>
                              <p className="font-medium text-sm">{job.original_filename}</p>
                              <p className="text-xs text-muted-foreground">
                                {new Date(job.created_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-muted-foreground">{job.credits_used} credits</span>
                            <Badge className={statusColor(job.status)}>{job.status}</Badge>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-6">
            {/* Account Info */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-display flex items-center gap-2">
                  <User className="h-5 w-5" /> Account
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Email</span>
                  <span className="text-sm font-medium">{user?.email}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Credits Balance</span>
                  <span className="text-sm font-medium flex items-center gap-1.5">
                    <Coins className="h-4 w-4 text-primary" />
                    {profile?.credits_balance ?? "..."}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Plan</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">Pay-as-you-go</span>
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/app/buy-credits">Buy More Credits</Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Transaction History */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-display flex items-center gap-2">
                  <History className="h-5 w-5" /> Credit History
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!transactions || transactions.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No transactions yet.</p>
                ) : (
                  <div className="space-y-2">
                    {transactions.map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                        <div>
                          <p className="text-sm font-medium capitalize">{tx.type}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(tx.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <span className={`text-sm font-semibold ${tx.amount > 0 ? "text-green-600" : "text-muted-foreground"}`}>
                          {tx.amount > 0 ? "+" : ""}{tx.amount}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Sign Out */}
            <Button variant="outline" className="w-full" onClick={signOut}>
              <LogOut className="h-4 w-4 mr-2" /> Sign Out
            </Button>
          </TabsContent>
        </Tabs>
      </main>

      {/* Not enough credits modal */}
      <Dialog open={showCreditsModal} onOpenChange={setShowCreditsModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Not enough credits</DialogTitle>
            <DialogDescription>You need more credits to transcribe this file. Purchase a credit pack to continue.</DialogDescription>
          </DialogHeader>
          <Button className="w-full" onClick={() => { setShowCreditsModal(false); navigate("/app/buy-credits"); }}>
            Buy Credits
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
