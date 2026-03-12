import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Captions, Zap, Check } from "lucide-react";

const features = [
  { icon: FileText, title: "TXT Transcript", desc: "Full text transcript of your media, ready to copy or download." },
  { icon: Captions, title: "VTT & SRT Captions", desc: "Industry-standard caption files for YouTube, Vimeo, and more." },
  { icon: Zap, title: "Fast Processing", desc: "Get your transcripts in minutes, not hours." },
];

const tiers = [
  { name: "Starter", price: "$5", credits: "60" },
  { name: "Creator", price: "$15", credits: "250", popular: true },
  { name: "Pro", price: "$35", credits: "750" },
];

const faqs = [
  { q: "What file formats are supported?", a: "MP4, MP3, WAV, and M4A files up to 10 minutes long." },
  { q: "How do credits work?", a: "1 credit = 1 minute of media. Credits never expire. New accounts get 30 free credits." },
  { q: "How accurate are the transcripts?", a: "We use state-of-the-art AI models that achieve over 95% accuracy for clear audio in English." },
  { q: "Can I use the captions on YouTube?", a: "Yes! Download the VTT or SRT file and upload it directly to YouTube, Vimeo, or any platform that supports captions." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="border-b border-border/50 backdrop-blur-sm sticky top-0 z-50 bg-background/80">
        <div className="container mx-auto flex items-center justify-between py-4 px-4">
          <h1 className="text-xl font-display font-bold tracking-tight">
            Clip<span className="text-primary">Scribe</span>
          </h1>
          <div className="flex gap-3">
            <Button variant="ghost" asChild><Link to="/auth">Log in</Link></Button>
            <Button asChild><Link to="/auth">Start Free</Link></Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="container mx-auto px-4 py-24 text-center max-w-3xl">
        <h2 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold tracking-tight leading-tight mb-6">
          Upload a video.{" "}
          <span className="text-primary">Get captions + transcript</span>{" "}
          in minutes.
        </h2>
        <p className="text-lg text-muted-foreground mb-10 max-w-xl mx-auto">
          ClipScribe turns your audio and video files into accurate transcripts and caption files — TXT, VTT, and SRT — in just a few clicks.
        </p>
        <div className="flex flex-col gap-4 items-center">
          <div className="flex gap-4 justify-center">
            <Button size="lg" asChild><Link to="/auth">Start Free</Link></Button>
            <Button size="lg" variant="outline" asChild><a href="#pricing">View Pricing</a></Button>
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="text-primary font-semibold">Free 30 credits</span> for new users
          </p>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 py-16">
        <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          {features.map((f) => (
            <Card key={f.title} className="bg-card border-border/50">
              <CardHeader>
                <f.icon className="h-8 w-8 text-primary mb-2" />
                <CardTitle className="font-display">{f.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm">{f.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="container mx-auto px-4 py-20">
        <h3 className="text-3xl font-display font-bold text-center mb-12">Simple, Credit-Based Pricing</h3>
        <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          {tiers.map((t) => (
            <Card key={t.name} className={`relative bg-card border-border/50 ${t.popular ? "ring-2 ring-primary" : ""}`}>
              {t.popular && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs font-semibold px-3 py-1 rounded-full">
                  Most Popular
                </span>
              )}
              <CardHeader className="text-center">
                <CardTitle className="font-display text-xl">{t.name}</CardTitle>
                <div className="text-3xl font-bold mt-2">{t.price}</div>
                <p className="text-muted-foreground text-sm">{t.credits} credits</p>
              </CardHeader>
              <CardContent className="text-center">
                <Button className="w-full" variant={t.popular ? "default" : "outline"} asChild>
                  <Link to="/auth">Get Started</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="container mx-auto px-4 py-20 max-w-2xl">
        <h3 className="text-3xl font-display font-bold text-center mb-12">FAQ</h3>
        <div className="space-y-6">
          {faqs.map((f) => (
            <div key={f.q} className="border-b border-border pb-4">
              <h4 className="font-semibold mb-1">{f.q}</h4>
              <p className="text-muted-foreground text-sm">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/50 py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} ClipScribe. All rights reserved.
      </footer>
    </div>
  );
}
