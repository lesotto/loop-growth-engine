import { Link, useLocation } from "wouter";
import { Tv, Eye } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
export function useReadOnly() { const q = useQuery<{ readOnly: boolean }>({ queryKey: ["/api/config"] }); return !!q.data?.readOnly; }
export const safeHref = (u: string) => /^https?:\/\//i.test(u) ? u : undefined;
export function Shell({ children }: { children: React.ReactNode }) {
  const [loc] = useLocation(); const ro = useReadOnly();
  const tab = (href: string, label: string) => { const on = href === "/" ? loc === "/" || loc.startsWith("/venue") : loc.startsWith(href);
    return <Link href={href} className={`px-3 py-1.5 rounded-md text-sm ${on ? "bg-secondary text-foreground font-medium" : "text-muted-foreground hover:text-foreground"}`} data-testid={`link-nav-${label.toLowerCase()}`}>{label}</Link>; };
  return (
    <div className="min-h-screen">
      <header className="border-b sticky top-0 z-20 bg-background/90 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-3">
          <div className="flex items-center gap-2 font-semibold"><span className="grid place-items-center h-7 w-7 rounded-md bg-primary text-primary-foreground"><Tv className="h-4 w-4" /></span><span className="hidden sm:inline">Loop Growth Engine</span></div>
          <nav className="flex gap-1 ml-2">{tab("/", "Console")}{tab("/economics", "Economics")}</nav>
          <span className="ml-auto text-xs text-muted-foreground hidden md:inline">FuzeBox AI workforce for Loop TV venues</span>
        </div>
      </header>
      {ro && <div className="border-b bg-primary/10"><div className="max-w-7xl mx-auto px-4 py-2 text-xs flex items-center gap-2" data-testid="banner-readonly"><Eye className="h-3.5 w-3.5 text-primary" />Public demo, view only. Sweeps, imports, approvals and new narration run in the private FuzeBox workspace.</div></div>}
      <main className="max-w-7xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
export const STATUS: Record<string, { label: string; cls: string }> = {
  queued: { label: "Queued", cls: "bg-muted text-muted-foreground" },
  auditing: { label: "Auditing site", cls: "bg-amber-500/15 text-amber-500" },
  generating: { label: "AI drafting", cls: "bg-sky-500/15 text-sky-400" },
  ready: { label: "Offer ready", cls: "bg-emerald-500/15 text-emerald-500" },
  subscribed: { label: "Subscribed", cls: "bg-primary/20 text-primary" },
  error: { label: "Error", cls: "bg-destructive/20 text-destructive" },
};
export function StatusPill({ s }: { s: string }) { const x = STATUS[s] || STATUS.queued; return <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${x.cls}`} data-testid={`status-${s}`}>{x.label}</span>; }
export function ScoreChip({ n }: { n: number | null }) { if (n == null) return <span className="text-muted-foreground text-xs">—</span>;
  const c = n >= 75 ? "text-emerald-500" : n >= 50 ? "text-amber-500" : "text-destructive"; return <span className={`font-mono font-semibold ${c}`}>{n}</span>; }
export const timeAgo = (iso: string) => { const s = (Date.now() - new Date(iso).getTime()) / 1000; return s < 60 ? `${Math.max(1, Math.round(s))}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : `${Math.round(s / 3600)}h ago`; };
