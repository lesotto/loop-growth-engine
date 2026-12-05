import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Play, Pause, Mic, Loader2, Globe, Newspaper, Instagram, Facebook, Music2, MapPin, Mail, Youtube, Linkedin } from "lucide-react";
import { TIERS, fmt, type TierId } from "@shared/pricing";
import type { Pkg } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";

const API_BASE = "__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__";

export function WebsiteMock({ pkg, name, city }: { pkg: Pkg; name: string; city: string }) {
  const w = pkg.website;
  return (
    <div className="rounded-lg border bg-background overflow-hidden" data-testid="mock-website">
      <div className="flex items-center gap-1.5 border-b px-3 py-2 bg-muted/60">
        <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" /><span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" /><span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" />
        <span className="ml-3 text-xs text-muted-foreground font-mono truncate">new site preview · {name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.com</span>
      </div>
      <div className="flex gap-4 px-5 py-3 text-xs text-muted-foreground border-b overflow-x-auto">
        <span className="font-semibold text-foreground whitespace-nowrap">{name}</span>{w.pages.slice(0, 6).map(p => <span key={p} className="whitespace-nowrap">{p}</span>)}
      </div>
      <div className="px-6 py-10 bg-gradient-to-br from-primary/20 via-background to-background">
        <p className="text-xs uppercase tracking-widest text-primary mb-2 flex items-center gap-1"><MapPin className="h-3 w-3" />{city}</p>
        <h3 className="text-xl font-bold max-w-lg leading-tight">{w.heroHeadline}</h3>
        <p className="text-sm text-muted-foreground mt-2 max-w-lg">{w.heroSub}</p>
        <div className="mt-4 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{w.cta}</div>
      </div>
      <div className="grid sm:grid-cols-2 gap-px bg-border">
        {w.sections.map(s => <div key={s.title} className="bg-background p-5"><p className="font-semibold text-sm">{s.title}</p><p className="text-sm text-muted-foreground mt-1">{s.body}</p></div>)}
      </div>
    </div>
  );
}

export function Sponsored({ pkg, name }: { pkg: Pkg; name: string }) {
  const s = pkg.sponsored;
  return (
    <div className="grid lg:grid-cols-[1.4fr_1fr] gap-4">
      <article className="rounded-lg border bg-card p-6" data-testid="article-sponsored">
        <div className="flex items-center gap-2 mb-3"><Globe className="h-4 w-4 text-primary" /><span className="text-xs uppercase tracking-wider text-muted-foreground">On {name}'s website</span><Badge variant="outline" className="ml-auto">Sponsored</Badge></div>
        <h3 className="text-lg font-bold leading-snug">{s.title}</h3>
        <p className="text-sm text-muted-foreground mt-1 mb-4">{s.dek}</p>
        <div className="space-y-3 text-sm leading-relaxed">{s.body.split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}</div>
      </article>
      <div className="rounded-lg border bg-card p-6 flex flex-col" data-testid="article-national">
        <div className="flex items-center gap-2 mb-3"><Newspaper className="h-4 w-4 text-primary" /><span className="text-xs uppercase tracking-wider text-muted-foreground">Loop TV national site</span></div>
        <div className="aspect-video rounded-md bg-gradient-to-br from-primary/40 to-secondary mb-4 flex items-end p-3"><span className="text-xs font-mono bg-background/80 rounded px-2 py-0.5">LOOP TV · VENUE SPOTLIGHT</span></div>
        <h4 className="font-bold leading-snug">{s.nationalTitle}</h4>
        <p className="text-sm text-muted-foreground mt-1">{s.nationalDek}</p>
        <p className="text-xs text-muted-foreground mt-auto pt-4">Also runs as a 15-second promo on Loop TV screens near the venue.</p>
      </div>
    </div>
  );
}

const chIcon = (c: string) => /insta/i.test(c) ? Instagram : /face/i.test(c) ? Facebook : /tik/i.test(c) ? Music2 : /google/i.test(c) ? MapPin : /you/i.test(c) ? Youtube : /linked/i.test(c) ? Linkedin : Globe;

export function SocialCalendar({ pkg }: { pkg: Pkg }) {
  const s = pkg.social; const posts = [...s.posts].sort((a, b) => a.day - b.day);
  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="rounded-lg border bg-card p-4 sm:col-span-2"><p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Strategy</p><p className="text-sm">{s.strategy}</p></div>
        <div className="rounded-lg border bg-card p-4"><p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Targeting</p><p className="text-sm">{s.audience}</p><p className="text-xs text-muted-foreground mt-1">{s.radiusMiles}-mile radius · {s.channels.join(", ")}</p></div>
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {posts.map((p, i) => { const I = chIcon(p.channel); return (
          <div key={i} className="rounded-lg border bg-card p-4 flex flex-col gap-2" data-testid={`card-post-${i}`}>
            <div className="flex items-center gap-2 text-xs"><span className="font-mono text-primary font-semibold">DAY {String(p.day).padStart(2, "0")}</span><I className="h-3.5 w-3.5 ml-auto text-muted-foreground" /><span className="text-muted-foreground">{p.channel}</span></div>
            <p className="text-sm leading-relaxed">{p.copy}</p>
            <p className="text-xs text-muted-foreground border-t pt-2 mt-auto">Visual: {p.visual}</p>
          </div>); })}
      </div>
    </div>
  );
}

export function VideoExplainer({ id, pkg, audio, name, canRecord = true }: { id: number; pkg: Pkg; audio: string | null; name: string; canRecord?: boolean }) {
  const scenes = pkg.video.scenes; const ref = useRef<HTMLAudioElement>(null);
  const [idx, setIdx] = useState(0); const [playing, setPlaying] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const words = scenes.map(s => s.narration.split(/\s+/).length); const total = words.reduce((a, b) => a + b, 0);
  const bounds = words.reduce<number[]>((acc, w) => [...acc, (acc.at(-1) || 0) + w / total], []);
  useEffect(() => {
    const a = ref.current; if (!a) return;
    const t = () => { const f = a.currentTime / (a.duration || 1); setIdx(Math.max(0, bounds.findIndex(b => f < b))); };
    const e = () => { setPlaying(false); setIdx(scenes.length - 1); };
    a.addEventListener("timeupdate", t); a.addEventListener("ended", e); return () => { a.removeEventListener("timeupdate", t); a.removeEventListener("ended", e); };
  }, [audio]);
  useEffect(() => { if (audio || !playing) return; const h = setTimeout(() => idx < scenes.length - 1 ? setIdx(idx + 1) : setPlaying(false), 4500); return () => clearTimeout(h); }, [playing, idx, audio]);
  const toggle = () => { const a = ref.current; if (audio && a) { if (playing) a.pause(); else { if (a.ended) a.currentTime = 0; a.play(); } } else if (!playing && idx === scenes.length - 1) setIdx(0); setPlaying(!playing); };
  const record = async () => { setBusy(true); setErr(""); try { await apiRequest("POST", `/api/venues/${id}/video`); await queryClient.invalidateQueries({ queryKey: ["/api/venues", String(id)] }); } catch { setErr("Narration could not be recorded right now. The visual explainer still plays."); } setBusy(false); };
  const s = scenes[idx];
  return (
    <div className="space-y-3">
      <div className="relative aspect-video rounded-lg overflow-hidden border bg-[hsl(224_34%_6%)] text-white" data-testid="video-player">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,hsl(16_92%_56%/0.35),transparent_60%)]" />
        <div className="absolute top-4 left-5 right-5 flex items-center text-[11px] font-mono tracking-widest text-white/60"><span>LOOP TV GROWTH · {name.toUpperCase()}</span><span className="ml-auto">{idx + 1}/{scenes.length}</span></div>
        <div key={idx} className="absolute inset-0 flex flex-col justify-center px-8 sm:px-14 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <p className="text-[hsl(16_92%_62%)] font-mono text-xs mb-3">SCENE {idx + 1}</p>
          <h3 className="text-xl sm:text-3xl font-bold leading-tight max-w-2xl">{s.headline}</h3>
          <p className="mt-3 text-sm sm:text-base text-white/75 max-w-2xl">{s.narration}</p>
        </div>
        <div className="absolute bottom-0 left-0 right-0 flex gap-1 p-3">{scenes.map((_, i) => <div key={i} className={`h-1 flex-1 rounded ${i <= idx ? "bg-[hsl(16_92%_56%)]" : "bg-white/20"}`} />)}</div>
      </div>
      {audio && <audio ref={ref} src={`${API_BASE}/api/media/${audio}`} preload="auto" />}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={toggle} data-testid="button-play-video">{playing ? <Pause className="h-4 w-4 mr-1" /> : <Play className="h-4 w-4 mr-1" />}{playing ? "Pause" : audio ? "Play with narration" : "Play silent preview"}</Button>
        {!audio && canRecord && <Button variant="outline" onClick={record} disabled={busy} data-testid="button-record-narration">{busy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Mic className="h-4 w-4 mr-1" />}{busy ? "Recording narrator…" : "Record narrated version"}</Button>}
        <span className="text-xs text-muted-foreground">{audio ? "Narrated by an AI voice" : "About 70 seconds when narrated"}</span>
      </div>
      {err && <p className="text-sm text-destructive">{err}</p>}
    </div>
  );
}

export function Emails({ pkg }: { pkg: Pkg }) {
  return <div className="space-y-3">{pkg.emails.map((e, i) => (
    <div key={i} className="rounded-lg border bg-card" data-testid={`card-email-${i}`}>
      <div className="flex items-center gap-2 border-b px-4 py-2.5"><Mail className="h-4 w-4 text-primary" /><span className="text-xs font-mono text-muted-foreground">DAY {e.day}</span><span className="text-sm font-semibold truncate">{e.subject}</span></div>
      <pre className="px-4 py-3 text-sm whitespace-pre-wrap font-sans leading-relaxed">{e.body}</pre>
    </div>))}</div>;
}

export function TierCards({ recommended, onPick, picked }: { recommended?: TierId; onPick?: (t: TierId) => void; picked?: TierId | null }) {
  return (
    <div className="grid md:grid-cols-3 gap-4">
      {TIERS.map(t => { const rec = t.id === recommended; const sel = picked === t.id; return (
        <div key={t.id} className={`rounded-lg border bg-card p-5 flex flex-col ${rec ? "border-primary ring-1 ring-primary" : ""} ${sel ? "bg-primary/10" : ""}`} data-testid={`card-tier-${t.id}`}>
          <div className="flex items-center gap-2"><p className="font-semibold">{t.name}</p>{rec && <Badge className="ml-auto">Recommended</Badge>}</div>
          <p className="mt-2"><span className="text-xl font-bold font-mono">{fmt(t.price)}</span><span className="text-sm text-muted-foreground"> / month</span></p>
          <p className="text-sm text-muted-foreground mt-1">{t.tagline}</p>
          <ul className="mt-4 space-y-2 text-sm flex-1">{t.features.map(f => <li key={f} className="flex gap-2"><Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />{f}</li>)}</ul>
          {onPick && <Button className="mt-5" variant={rec || sel ? "default" : "outline"} onClick={() => onPick(t.id)} data-testid={`button-pick-${t.id}`}>{sel ? "Selected" : `Choose ${t.name}`}</Button>}
        </div>); })}
    </div>
  );
}
