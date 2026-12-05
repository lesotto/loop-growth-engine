import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { Shell, StatusPill, ScoreChip, timeAgo, useReadOnly, safeHref } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { WebsiteMock, Sponsored, SocialCalendar, VideoExplainer, Emails, TierCards } from "@/components/pkg";
import { ArrowLeft, ExternalLink, RefreshCw, ShieldCheck, Loader2, AlertTriangle, CheckCircle2, Send, Lock } from "lucide-react";
import { TIERS, fmt } from "@shared/pricing";
import type { Activity, Audit } from "@shared/schema";

export function AuditView({ a, score }: { a: Audit; score: number | null }) {
  const sev = { high: "text-destructive", med: "text-amber-500", low: "text-muted-foreground" };
  return (
    <div className="grid lg:grid-cols-[260px_1fr] gap-4">
      <div className="rounded-lg border bg-card p-5 space-y-3 text-sm">
        <div><p className="text-xs text-muted-foreground">Site score</p><p className="text-xl"><ScoreChip n={score} /><span className="text-muted-foreground text-sm"> / 100</span></p></div>
        {([["Platform", a.platform], ["Response", `${a.responseMs} ms`], ["HTTP", a.httpStatus || "no response"], ["Page size", `${a.pageKb} KB`], ["Social links", Object.keys(a.socials).join(", ") || "none"], ["Copyright year", a.copyrightYear ?? "not found"]] as const).map(([k, v]) => <div key={k}><p className="text-xs text-muted-foreground">{k}</p><p className="break-words">{String(v)}</p></div>)}
        <p className="text-xs text-muted-foreground border-t pt-3">Live fetch of <a className="underline break-all" href={safeHref(a.finalUrl)} target="_blank" rel="noopener noreferrer">{a.finalUrl}</a> · {new Date(a.fetchedAt).toLocaleString()}</p>
      </div>
      <div className="space-y-3">
        <div className="rounded-lg border bg-card p-5"><p className="text-sm font-semibold mb-3">What is holding the site back ({a.issues.length})</p>
          <ul className="space-y-2">{a.issues.map((i, n) => <li key={n} className="flex gap-2 text-sm"><AlertTriangle className={`h-4 w-4 shrink-0 mt-0.5 ${sev[i.severity]}`} /><span>{i.text}</span><span className={`ml-auto text-xs uppercase ${sev[i.severity]}`}>{i.severity}</span></li>)}</ul></div>
        {a.strengths.length > 0 && <div className="rounded-lg border bg-card p-5"><p className="text-sm font-semibold mb-3">Already working</p><ul className="space-y-2">{a.strengths.map(s => <li key={s} className="flex gap-2 text-sm"><CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />{s}</li>)}</ul></div>}
        {a.title && <div className="rounded-lg border bg-card p-5 text-sm"><p className="text-xs text-muted-foreground">Current page title</p><p>{a.title}</p>{a.description && <><p className="text-xs text-muted-foreground mt-2">Current description</p><p>{a.description}</p></>}</div>}
      </div>
    </div>
  );
}

export default function VenuePage() {
  const { id } = useParams<{ id: string }>();
  const q = useQuery<any>({ queryKey: ["/api/venues", id], refetchInterval: (qq: any) => ["auditing", "generating", "queued"].includes(qq.state.data?.status) ? 2000 : false });
  const act = useQuery<Activity[]>({ queryKey: ["/api/activity?venue=" + id], refetchInterval: 4000 });
  const inv = () => { queryClient.invalidateQueries({ queryKey: ["/api/venues", id] }); queryClient.invalidateQueries({ queryKey: ["/api/venues"] }); queryClient.invalidateQueries({ queryKey: ["/api/activity?venue=" + id] }); };
  const approve = useMutation({ mutationFn: async (what: string) => (await apiRequest("POST", `/api/venues/${id}/approve`, { what })).json(), onSuccess: inv });
  const rerun = useMutation({ mutationFn: async () => apiRequest("POST", `/api/venues/${id}/rerun`), onSuccess: inv });
  const refresh = useMutation({ mutationFn: async () => apiRequest("POST", `/api/venues/${id}/refresh-month`), onSuccess: inv });
  const v = q.data; const ro = useReadOnly();
  if (!v) return <Shell><p className="text-muted-foreground">Loading…</p></Shell>;
  const busy = ["auditing", "generating", "queued"].includes(v.status);
  const tier = v.pkg && TIERS.find(t => t.id === (v.plan || v.pkg.recommendedTier));
  return (
    <Shell>
      <Link href="/" className="text-sm text-muted-foreground inline-flex items-center gap-1 mb-3" data-testid="link-back"><ArrowLeft className="h-4 w-4" />All venues</Link>
      <div className="flex flex-wrap items-start gap-3 mb-5">
        <div className="min-w-0"><div className="flex items-center gap-2 flex-wrap"><h1 className="text-xl font-bold">{v.name}</h1><StatusPill s={v.status} /></div>
          <p className="text-sm text-muted-foreground">{v.category} · {v.city}, {v.state} · {v.locale.team} · <a href={safeHref(v.url)} target="_blank" rel="noopener noreferrer" className="underline break-all">{v.url.replace(/^https?:\/\//, "")}</a></p>
          {tier && <p className="text-sm mt-1">{v.plan ? "Plan" : "Recommended"}: <b>{tier.name}</b> <span className="font-mono">{fmt(tier.price)}/mo</span>{!v.plan && <span className="text-muted-foreground"> · {v.pkg.tierReason}</span>}</p>}
        </div>
        <div className="flex flex-wrap gap-2 ml-auto">
          <Button variant="outline" onClick={() => rerun.mutate()} disabled={ro || busy} data-testid="button-rerun"><RefreshCw className={`h-4 w-4 mr-1 ${busy ? "animate-spin" : ""}`} />{busy ? "Working…" : "Re-run audit"}</Button>
          {v.pkg && <Button asChild data-testid="link-offer-page"><Link href={`/offer/${v.id}`}><ExternalLink className="h-4 w-4 mr-1" />Customer offer page</Link></Button>}
        </div>
      </div>

      {busy && !v.pkg && <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />The AI workforce is auditing the site and drafting the offer. This takes about a minute.</div>}

      {v.audit && <Tabs defaultValue={v.pkg ? "website" : "audit"}>
        <TabsList className="flex-wrap h-auto">
          {["audit", ...(v.pkg ? ["website", "sponsored", "social", "video", "outreach", "pricing"] : []), "activity"].map(t => <TabsTrigger key={t} value={t} className="capitalize" data-testid={`tab-${t}`}>{t === "audit" ? "Site audit" : t === "sponsored" ? "Sponsored content" : t === "outreach" ? "HubSpot outreach" : t}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="audit" className="mt-4"><AuditView a={v.audit} score={v.score} /></TabsContent>
        {v.pkg && <>
          <TabsContent value="website" className="mt-4"><WebsiteMock pkg={v.pkg} name={v.name} city={v.city} /></TabsContent>
          <TabsContent value="sponsored" className="mt-4 space-y-3">
            <Gate on={v.publish === "approved"} label="Publishing to the venue site and the Loop TV national site" onApprove={() => approve.mutate("publish")} pending={ro || approve.isPending} note="Approval marks the story ready. Live publishing starts once the Loop TV site and venue site connectors are linked." />
            <Sponsored pkg={v.pkg} name={v.name} />
          </TabsContent>
          <TabsContent value="social" className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2"><p className="text-sm text-muted-foreground">Calendar version {v.monthVersion + 1}. The Social Strategist refreshes posts through the month; each post waits for owner approval before it is scheduled.</p>
              <Button variant="outline" size="sm" className="ml-auto" onClick={() => refresh.mutate()} disabled={ro || refresh.isPending} data-testid="button-refresh-month">{refresh.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-1" />}Refresh posts now</Button></div>
            <SocialCalendar pkg={v.pkg} />
          </TabsContent>
          <TabsContent value="video" className="mt-4 max-w-3xl"><VideoExplainer id={v.id} pkg={v.pkg} audio={v.audio} name={v.name} canRecord={!ro} /></TabsContent>
          <TabsContent value="outreach" className="mt-4 space-y-3">
            <Gate on={v.outreach === "approved"} label="Sending this 3-email sequence" onApprove={() => approve.mutate("outreach")} pending={ro || approve.isPending} note={`Routed to the ${v.locale.team}, sent at ${v.locale.sendTime}. HubSpot is not connected yet, so approved sequences go out through the HubSpot CSV import or once you connect HubSpot.`} />
            <div className="rounded-lg border bg-card p-4 grid sm:grid-cols-4 gap-3 text-sm">
              {([["Owner team", v.locale.team], ["Time zone", v.locale.timezone], ["Send window", v.locale.sendTime], ["Contact", v.contactEmail || "add from HubSpot"]] as const).map(([k, x]) => <div key={k}><p className="text-xs text-muted-foreground">{k}</p><p className="break-words">{x}</p></div>)}
            </div>
            <Emails pkg={v.pkg} />
          </TabsContent>
          <TabsContent value="pricing" className="mt-4"><TierCards recommended={v.pkg.recommendedTier} /></TabsContent>
        </>}
        <TabsContent value="activity" className="mt-4"><div className="rounded-lg border bg-card p-4 space-y-3">{(act.data || []).map(a => <div key={a.id} className="text-sm border-l-2 border-primary/50 pl-3"><div className="flex text-xs"><span className="font-semibold text-primary">{a.agent}</span><span className="ml-auto text-muted-foreground">{timeAgo(a.ts)}</span></div><p>{a.message}</p></div>)}</div></TabsContent>
      </Tabs>}
      {v.pkgSource === "template" && <p className="text-xs text-amber-500 mt-3">This package used the backup template because AI generation was unavailable. Re-run to regenerate.</p>}
    </Shell>
  );
}

function Gate({ on, label, onApprove, pending, note }: { on: boolean; label: string; onApprove: () => void; pending: boolean; note: string }) {
  return (
    <div className={`rounded-lg border p-4 flex flex-wrap items-center gap-3 ${on ? "border-emerald-500/40 bg-emerald-500/5" : "border-amber-500/40 bg-amber-500/5"}`} data-testid="gate-approval">
      {on ? <ShieldCheck className="h-5 w-5 text-emerald-500" /> : <Lock className="h-5 w-5 text-amber-500" />}
      <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{on ? `Approved: ${label}` : `Needs your approval: ${label}`}</p><p className="text-xs text-muted-foreground">{note}</p></div>
      {!on && <Button onClick={onApprove} disabled={pending} data-testid="button-approve"><Send className="h-4 w-4 mr-1" />Approve</Button>}
    </div>
  );
}
