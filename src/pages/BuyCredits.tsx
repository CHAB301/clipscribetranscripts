import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useProfile } from "@/hooks/useProfile";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Coins, Sparkles, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const packs = [
  { id: "starter", name: "Starter", price: "$5", credits: 60, perCredit: "$0.083" },
  { id: "creator", name: "Creator", price: "$15", credits: 250, perCredit: "$0.060", popular: true },
  { id: "pro", name: "Pro", price: "$35", credits: 750, perCredit: "$0.047" },
];

export default function BuyCredits() {
  const { profile, refreshProfile } = useProfile();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const [loadingPack, setLoadingPack] = useState<string | null>(null);

  const success = searchParams.get("success");
  const purchasedCredits = searchParams.get("credits");

  useEffect(() => {
    if (success === "true") {
      refreshProfile();
      toast({ title: "Payment successful!", description: `${purchasedCredits} credits added to your account.` });
    }
  }, [success]);

  const handleCheckout = async (packId: string) => {
    setLoadingPack(packId);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { packId },
      });
      if (error) throw error;
      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch (err: any) {
      toast({ title: "Checkout failed", description: err.message, variant: "destructive" });
    } finally {
      setLoadingPack(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto flex items-center gap-4 py-4 px-4">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/app"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Link>
          </Button>
          <h1 className="text-lg font-display font-bold">Buy Credits</h1>
          <div className="ml-auto flex items-center gap-1.5 text-sm">
            <Coins className="h-4 w-4 text-primary" />
            <span>{profile?.credits_balance ?? "..."} credits</span>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-16 max-w-4xl">
        {success === "true" && (
          <div className="mb-8 p-4 rounded-lg bg-accent border border-border flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-primary" />
            <p className="text-sm text-foreground font-medium">
              Payment successful! {purchasedCredits} credits have been added to your account.
            </p>
          </div>
        )}

        <div className="text-center mb-12">
          <h2 className="text-3xl font-display font-bold mb-2">Choose a Credit Pack</h2>
          <p className="text-muted-foreground">1 credit = 1 minute of media. Credits never expire.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {packs.map((p) => (
            <Card key={p.id} className={`relative ${p.popular ? "ring-2 ring-primary" : ""}`}>
              {p.popular && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs font-semibold px-3 py-1 rounded-full flex items-center gap-1">
                  <Sparkles className="h-3 w-3" /> Best Value
                </span>
              )}
              <CardHeader className="text-center pt-8">
                <CardTitle className="font-display text-xl">{p.name}</CardTitle>
                <div className="text-4xl font-bold mt-3">{p.price}</div>
                <p className="text-muted-foreground mt-1">{p.credits} credits</p>
              </CardHeader>
              <CardContent className="text-center pb-8">
                <p className="text-sm text-muted-foreground mb-6">{p.perCredit} per credit</p>
                <Button
                  className="w-full"
                  variant={p.popular ? "default" : "outline"}
                  disabled={loadingPack !== null}
                  onClick={() => handleCheckout(p.id)}
                >
                  {loadingPack === p.id ? "Redirecting..." : "Checkout"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
