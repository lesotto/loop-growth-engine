import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { WebsiteMock, Sponsored, SocialCalendar, VideoExplainer, TierCards } from "@/components/pkg";
import { useReadOnly } from "@/components/shell";
import { Tv, AlertTriangle, CheckCircle2, ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import { TIERS, fmt, type TierId } from "@shared/pricing";

function Section({ n, title, sub, children }: { n: string; title: string; sub?: string; children: React.ReactNode }) {
  return <section className="py-8 border-t"><p className="font-mono text-xs text-primary mb-1">{n}</p><h2 className="text-xl font-bold">{title}</h2>{sub && <p className="text-sm text-muted-foreground mt-1 mb-4 max-w-2xl">{sub}</p>}<div className="mt-4">{children}</div></section>;
}

export default function Offer() {
  const { id } = useParams<{ id: string }>();
  const q = useQuery<any>({ queryKey: ["/api/venues", id] });
  const [tier, setTier] = useState<TierId | null>(null);
  const [ob, setOb] = useState({ contact: "", email: "", goals: "", voice: "", approveEachPost: true });
  const inv = () => { queryClient.invalidateQueries({ queryKey: ["/api/venues", id] }); queryClient.invalidateQueries({ queryKey: ["/api/venues"] }); };
  const sub = useMutation({ mutationFn: async () => (await apiRequest("POST", `/api/venues/${id}/subscribe`, { tier, onboarding: ob })).json(), onSuccess: inv });
  const refresh = useMutation({ mutationFn: async () => apiRequest("POST", `/api/venues/${id}/refresh-month`), onSuccess: inv });
  const v = q.data; const ro = useReadOnly();
  if (!v?.pkg) return <div className="p-10 text-muted-foreground">{q.isLoading ? "Loading your plan…" : "This plan is still being prepared."}</div>;
  const p = v.pkg; const top = v.audit.issues.filter((i: any) => i.severity !== "low").slice(0, 4);
  const plan = TIERS.find(t => t.id === ((sub.data as any)?.plan || v.plan)); const onb = (sub.data as any)?.onboarding || v.onboarding;
  return (
    <div className="min-h-screen">
      <header className="border-b"><div className="max-w-5xl mx-auto px-4 h-14 flex items-center gap-2">
        <span className="grid place-items-center h-7 w-7 rounded-md bg-primary text-primary-foreground"><Tv className="h-4 w-4" /></span><span className="font-semibold">Loop TV Growth</span>
        <Link href={`/venue/${v.id}`} className="ml-auto text-xs text-muted-foreground inline-flex items-center gap-1" data-testid="link-back-internal"><ArrowLeft className="h-3 w-3" />Internal view</Link>
      </div></header>
      <main className="max-w-5xl mx-auto px-4">
        <div className="py-10">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Prepared for {v.name} · {v.city}, {v.state}</p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-2 max-w-3xl leading-tight" data-testid="text-offer-headline">{p.headline}</h1>
          <p className="text-muted-foreground mt-3 max-w-2xl">As a Loop TV venue, you already reach guests on your screens. This plan extends that reach to your website, your social channels and the Loop TV national site, run every day by an AI workforce with a human editor checking the work.</p>
          {!plan && <Button className="mt-5" onClick={() => document.getElementById("plans")?.scrollIntoView({ behavior: "smooth" })} data-testid="button-see-plans">See plans from {fmt(2495)}/mo</Button>}
        </div>

        {plan && <div className="rounded-lg border border-primary bg-primary/10 p-5 mb-6" data-testid="panel-subscribed">
          <p className="font-semibold flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-primary" />You're on {plan.name} at {fmt(plan.price)}/month</p>
          <p className="text-sm text-muted-foreground mt-1">Your month 1 calendar is below. {onb?.approveEachPost !== false ? "Every post comes to you for a one-tap yes before it goes live." : "Posts publish on schedule; you can pause any of them."} {ro ? "Demo checkout: nothing is charged or saved on this public demo." : "Test checkout: payments are not connected in this preview."}</p>
        </div>}

        <Section n="01" title="What we found on your website" sub={`Our audit bot visited ${v.audit.finalUrl.replace(/^https?:\/\//, "")} on ${new Date(v.audit.fetchedAt).toLocaleDateString()}.`}>
          <div className="grid sm:grid-cols-[160px_1fr] gap-4">
            <div className="rounded-lg border bg-card p-5 text-center"><p className="text-xs text-muted-foreground">Site score</p><p className="text-3xl font-bold font-mono mt-1">{v.score}</p><p className="text-xs text-muted-foreground">out of 100</p></div>
            <ul className="rounded-lg border bg-card p-5 space-y-2">{top.map((i: any, n: number) => <li key={n} className="flex gap-2 text-sm"><AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />{i.text}</li>)}{top.length === 0 && <li className="text-sm">Your site is in good shape. The plan focuses on reach and fresh content.</li>}</ul>
          </div>
        </Section>
        <Section n="02" title="Your 70-second explainer"><div className="max-w-3xl"><VideoExplainer id={v.id} pkg={p} audio={v.audio} name={v.name} /></div></Section>
        <Section n="03" title="Your new website" sub="Mobile-first, fast, and built so a search turns into a visit. We host and maintain it."><WebsiteMock pkg={p} name={v.name} city={v.city} /></Section>
        <Section n="04" title="Your sponsored story" sub="Published on your site and on the Loop TV national site, with a matching promo on nearby Loop TV screens."><Sponsored pkg={p} name={v.name} /></Section>
        <Section n="05" title="Your first month of social" sub="Planned, written and refreshed through the month. You approve; we post.">
          {plan && !ro && <Button variant="outline" size="sm" className="mb-3" onClick={() => refresh.mutate()} disabled={refresh.isPending} data-testid="button-refresh-ideas">{refresh.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-1" />}Get fresh post ideas</Button>}
          <SocialCalendar pkg={p} />
        </Section>

        {!plan && <section id="plans" className="py-8 border-t">
          <p className="font-mono text-xs text-primary mb-1">06</p><h2 className="text-xl font-bold">Pick a plan and start today</h2><p className="text-sm text-muted-foreground mt-1 mb-4">Month to month. No setup fee. Cancel any time.</p>
          <TierCards recommended={p.recommendedTier} picked={tier} onPick={setTier} />
          {tier && <div className="rounded-lg border bg-card p-5 mt-5 max-w-2xl" data-testid="form-onboarding">
            <p className="font-semibold mb-3">Two minutes of setup</p>
            <div className="grid sm:grid-cols-2 gap-2">
              <Input placeholder="Your name" value={ob.contact} onChange={e => setOb({ ...ob, contact: e.target.value })} data-testid="input-ob-contact" />
              <Input placeholder="Email for approvals" value={ob.email} onChange={e => setOb({ ...ob, email: e.target.value })} data-testid="input-ob-email" />
              <Textarea className="sm:col-span-2" placeholder="What should more of? (e.g. weeknight traffic, bookings, catering)" value={ob.goals} onChange={e => setOb({ ...ob, goals: e.target.value })} data-testid="input-ob-goals" />
              <Input className="sm:col-span-2" placeholder="Describe your voice in a few words (optional)" value={ob.voice} onChange={e => setOb({ ...ob, voice: e.target.value })} data-testid="input-ob-voice" />
            </div>
            <label className="flex items-center gap-2 text-sm mt-3"><Switch checked={ob.approveEachPost} onCheckedChange={c => setOb({ ...ob, approveEachPost: c })} data-testid="switch-approve-posts" />Send me each post for approval before it goes live</label>
            <Button className="mt-4 w-full sm:w-auto" onClick={() => sub.mutate()} disabled={sub.isPending} data-testid="button-start-plan">{sub.isPending ? "Starting…" : `Start ${TIERS.find(t => t.id === tier)!.name} · ${fmt(TIERS.find(t => t.id === tier)!.price)}/mo`}</Button>
            <p className="text-xs text-muted-foreground mt-2">Preview checkout. Card payments connect at launch.</p>
          </div>}
        </section>}
        <footer className="py-8 border-t text-xs text-muted-foreground">Loop TV Growth is delivered by the FuzeBox AI workforce with human editorial review. Sponsored stories are labeled as sponsored.</footer>
      </main>
    </div>
  );
}
