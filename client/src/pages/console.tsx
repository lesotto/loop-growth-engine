import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { useState } from "react";
import { Shell, StatusPill, ScoreChip, timeAgo, useReadOnly } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Radar, Plus, Upload, Download, Bot, ArrowRight, Loader2 } from "lucide-react";
import { TIERS, fmt } from "@shared/pricing";
import type { Activity } from "@shared/schema";

const API_BASE = "__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__";
const AGENTS = [["Site Auditor", "Reads each venue's live website and scores it"], ["Offer Architect", "Picks the plan and writes the offer"], ["Web Builder", "Designs the new mobile-first site"], ["Content Editor", "Writes sponsored stories for the venue and Loop TV national"], ["Social Strategist", "Plans and refreshes the monthly social calendar"], ["Video Producer", "Scripts and narrates the video explainer"], ["Outreach Agent", "Drafts the HubSpot email sequence by region"]];

export default function Console() {
  const { toast } = useToast(); const ro = useReadOnly();
  const sweep = useQuery<{ running: boolean; done: number; total: number }>({ queryKey: ["/api/sweep"], refetchInterval: 2000 });
  const live = !!sweep.data?.running;
  const venues = useQuery<any[]>({ queryKey: ["/api/venues"], refetchInterval: live ? 2000 : false });
  const act = useQuery<Activity[]>({ queryKey: ["/api/activity"], refetchInterval: live ? 1500 : 8000 });
  const [addOpen, setAddOpen] = useState(false); const [impOpen, setImpOpen] = useState(false);
  const [f, setF] = useState({ name: "", url: "", city: "", state: "", category: "", contactName: "", contactEmail: "" });
  const [csv, setCsv] = useState("name,url,city,state,category,contact name,contact email\n");
  const refresh = () => ["/api/venues", "/api/activity", "/api/sweep"].forEach(k => queryClient.invalidateQueries({ queryKey: [k] }));
  const run = useMutation({ mutationFn: async () => (await apiRequest("POST", "/api/sweep", {})).json(), onSuccess: (d: any) => { toast({ title: d.started ? `Sweep started on ${d.total} venues` : "Nothing queued", description: d.started ? "Watch the AI workforce feed on the right." : "Add or import venues first." }); refresh(); } });
  const add = useMutation({ mutationFn: async () => (await apiRequest("POST", "/api/venues", f)).json(), onSuccess: () => { setAddOpen(false); setF({ name: "", url: "", city: "", state: "", category: "", contactName: "", contactEmail: "" }); refresh(); toast({ title: "Venue added to the queue" }); }, onError: () => toast({ title: "Name, website, city and state are required", variant: "destructive" }) });
  const imp = useMutation({ mutationFn: async () => (await apiRequest("POST", "/api/venues/import", { csv })).json(), onSuccess: (d: any) => { setImpOpen(false); refresh(); toast({ title: `Imported ${d.added} venues`, description: d.errors?.length ? d.errors.slice(0, 2).join("; ") : undefined }); } });

  const vs = venues.data || [];
  const ready = vs.filter(v => v.pkg); const open = ready.filter(v => v.status !== "subscribed"); const subs = vs.filter(v => v.status === "subscribed");
  const pipeline = open.reduce((s, v) => s + (TIERS.find(t => t.id === v.pkg.recommendedTier)?.price || 0), 0);
  const mrr = subs.reduce((s, v) => s + (TIERS.find(t => t.id === v.plan)?.price || 0), 0);
  const scored = vs.filter(v => v.score != null); const avg = scored.length ? Math.round(scored.reduce((s, v) => s + v.score, 0) / scored.length) : null;
  const kpis = [["Venues in list", vs.length], ["Sites audited", scored.length], ["Avg site score", avg ?? "—"], ["Offers ready", ready.length], ["Offer pipeline / mo", fmt(pipeline)], ["Subscribed MRR", fmt(mrr)]];

  return (
    <Shell>
      <div className="flex flex-wrap items-end gap-3 mb-5">
        <div className="min-w-0"><h1 className="text-xl font-bold">Venue sweep console</h1><p className="text-sm text-muted-foreground">The bot reads every Loop TV customer website, scores it, then the AI workforce builds a personalized growth offer.</p></div>
        <div className="flex flex-wrap gap-2 ml-auto">
          <Button variant="outline" onClick={() => setAddOpen(true)} disabled={ro} data-testid="button-add-venue"><Plus className="h-4 w-4 mr-1" />Add venue</Button>
          <Button variant="outline" onClick={() => setImpOpen(true)} disabled={ro} data-testid="button-import"><Upload className="h-4 w-4 mr-1" />Import customer CSV</Button>
          <Button variant="outline" asChild data-testid="link-export-hubspot"><a href={`${API_BASE}/api/export/hubspot.csv`} target="_blank" rel="noopener noreferrer"><Download className="h-4 w-4 mr-1" />HubSpot CSV</a></Button>
          <Button onClick={() => run.mutate()} disabled={ro || live || run.isPending} data-testid="button-run-sweep">{live ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Radar className="h-4 w-4 mr-1" />}{live ? `Sweeping ${sweep.data!.done}/${sweep.data!.total}` : "Run sweep"}</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-5">
        {kpis.map(([k, v]) => <div key={k as string} className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">{k}</p><p className="text-lg font-bold font-mono mt-0.5" data-testid={`kpi-${String(k).toLowerCase().replace(/[^a-z]+/g, "-")}`}>{v}</p></div>)}
      </div>

      <div className="grid lg:grid-cols-[1fr_340px] gap-5">
        <div className="min-w-0 space-y-3">
          <div className="rounded-lg border bg-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground border-b"><th className="p-3 font-medium">Venue</th><th className="p-3 font-medium hidden md:table-cell">Location</th><th className="p-3 font-medium">Status</th><th className="p-3 font-medium">Score</th><th className="p-3 font-medium hidden sm:table-cell">Offer</th><th className="p-3 font-medium hidden md:table-cell">Outreach</th><th className="p-3" /></tr></thead>
              <tbody>
                {venues.isLoading && <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Loading venues…</td></tr>}
                {vs.map(v => (
                  <tr key={v.id} className="border-b last:border-0 hover:bg-muted/40" data-testid={`row-venue-${v.id}`}>
                    <td className="p-3 min-w-0"><p className="font-medium">{v.name}</p><p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{v.url.replace(/^https?:\/\//, "")}</p><p className="text-xs text-muted-foreground">{v.category}</p></td>
                    <td className="p-3 hidden md:table-cell whitespace-nowrap">{v.city}, {v.state}<p className="text-xs text-muted-foreground">{v.locale.team}</p></td>
                    <td className="p-3"><StatusPill s={v.status} /></td>
                    <td className="p-3"><ScoreChip n={v.score} /></td>
                    <td className="p-3 hidden sm:table-cell whitespace-nowrap">{v.pkg ? <span className="text-xs">{TIERS.find(t => t.id === (v.plan || v.pkg.recommendedTier))?.name}<br /><span className="font-mono text-muted-foreground">{fmt(TIERS.find(t => t.id === (v.plan || v.pkg.recommendedTier))!.price)}/mo</span></span> : <span className="text-muted-foreground text-xs">—</span>}</td>
                    <td className="p-3 hidden md:table-cell text-xs">{v.pkg ? (v.outreach === "approved" ? <span className="text-emerald-500">Approved</span> : <span className="text-amber-500">Needs your OK</span>) : "—"}</td>
                    <td className="p-3 text-right"><Button size="sm" variant="ghost" asChild data-testid={`button-open-${v.id}`}><Link href={`/venue/${v.id}`}>Open<ArrowRight className="h-3.5 w-3.5 ml-1" /></Link></Button></td>
                  </tr>))}
              </tbody>
            </table>
          </div>
          {vs.some(v => v.sample) && <p className="text-xs text-muted-foreground">Sample venues are public business websites used to show the bot working. They are not confirmed Loop TV customers. Import your Loop TV customer list to run the sweep for real.</p>}
          <div className="rounded-lg border bg-card p-4">
            <p className="text-sm font-semibold mb-3 flex items-center gap-2"><Bot className="h-4 w-4 text-primary" />AI workforce</p>
            <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-2">{AGENTS.map(([n, d]) => <div key={n} className="rounded-md bg-muted/50 p-2.5"><p className="text-xs font-semibold">{n}</p><p className="text-xs text-muted-foreground">{d}</p></div>)}</div>
          </div>
        </div>

        <aside className="rounded-lg border bg-card flex flex-col max-h-[720px] min-w-0">
          <div className="p-3 border-b flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${live ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground/50"}`} /><p className="text-sm font-semibold">Agent activity</p><span className="ml-auto text-xs text-muted-foreground">{live ? "live" : "idle"}</span></div>
          <div className="overflow-y-auto p-3 space-y-3" data-testid="feed-activity">
            {(act.data || []).length === 0 && <p className="text-sm text-muted-foreground">No activity yet. Press Run sweep to start.</p>}
            {(act.data || []).map(a => { const v = vs.find(x => x.id === a.venueId); return (
              <div key={a.id} className="text-sm border-l-2 border-primary/50 pl-3">
                <div className="flex gap-2 text-xs"><span className="font-semibold text-primary">{a.agent}</span><span className="text-muted-foreground ml-auto whitespace-nowrap">{timeAgo(a.ts)}</span></div>
                {v && <p className="text-xs text-muted-foreground">{v.name}</p>}
                <p className="text-sm break-words">{a.message}</p>
              </div>); })}
          </div>
        </aside>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}><DialogContent>
        <DialogHeader><DialogTitle>Add a Loop TV venue</DialogTitle><DialogDescription>The bot audits the website on the next sweep.</DialogDescription></DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          {([["name", "Venue name", 2], ["url", "Website", 2], ["city", "City", 1], ["state", "State (e.g. CO)", 1], ["category", "Category (bar, salon…)", 2], ["contactName", "Contact name", 1], ["contactEmail", "Contact email", 1]] as const).map(([k, p, span]) =>
            <Input key={k} placeholder={p} className={span === 2 ? "col-span-2" : ""} value={(f as any)[k]} onChange={e => setF({ ...f, [k]: e.target.value })} data-testid={`input-${k}`} />)}
        </div>
        <Button onClick={() => add.mutate()} disabled={add.isPending} data-testid="button-save-venue">Add to queue</Button>
      </DialogContent></Dialog>

      <Dialog open={impOpen} onOpenChange={setImpOpen}><DialogContent>
        <DialogHeader><DialogTitle>Import Loop TV customers</DialogTitle><DialogDescription>Paste CSV rows: name, website, city, state, category, contact name, contact email. A HubSpot or MyLoop export works once columns are in this order.</DialogDescription></DialogHeader>
        <Textarea rows={8} className="font-mono text-xs" value={csv} onChange={e => setCsv(e.target.value)} data-testid="input-csv" />
        <Button onClick={() => imp.mutate()} disabled={imp.isPending} data-testid="button-run-import">Import</Button>
      </DialogContent></Dialog>
    </Shell>
  );
}
