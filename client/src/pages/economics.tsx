import { useState } from "react";
import { Shell } from "@/components/shell";
import { Slider } from "@/components/ui/slider";
import { TIERS, tierCost, fmt, LOOP_SCREENS } from "@shared/pricing";

const UPSELLS = [["Extra location", "$995 / mo each"], ["Paid social management", "15% of ad spend (spend billed at cost)"], ["Extra video explainer", "$395 each"], ["Loop TV screen promo package, 25 nearby screens", "$750 / mo"], ["Private edition: own brand, own stack, data stays in your cloud", "$25,000 setup + $9,500 / mo"]];

export default function Economics() {
  const [attach, setAttach] = useState(4); const [mix, setMix] = useState([60, 30]); // spotlight%, leader%
  const nat = Math.max(0, 100 - mix[0] - mix[1]); const shares = [mix[0], mix[1], nat];
  const customers = Math.round(LOOP_SCREENS * attach / 100);
  const rows = TIERS.map((t, i) => { const n = Math.round(customers * shares[i] / 100); return { t, n, rev: n * t.price, cost: n * tierCost(t) }; });
  const mrr = rows.reduce((s, r) => s + r.rev, 0); const cost = rows.reduce((s, r) => s + r.cost, 0);
  const base = LOOP_SCREENS * 1000;
  return (
    <Shell>
      <h1 className="text-xl font-bold">Plan economics</h1>
      <p className="text-sm text-muted-foreground mb-5">Unit costs are FuzeBox planning estimates (AI model usage, human editor review, posting and hosting tools), not measured actuals. Adjust the network model to test attach rates.</p>
      <div className="rounded-lg border bg-card overflow-x-auto mb-6">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-muted-foreground border-b">{["Plan", "Price / mo", "AI workforce", "Editor review", "Tools + hosting", "Delivery cost", "Gross profit", "Margin"].map(h => <th key={h} className="p-3 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
          <tbody>{TIERS.map(t => { const c = tierCost(t); return (
            <tr key={t.id} className="border-b last:border-0" data-testid={`row-econ-${t.id}`}>
              <td className="p-3 font-medium whitespace-nowrap">{t.name}</td><td className="p-3 font-mono">{fmt(t.price)}</td><td className="p-3 font-mono">{fmt(t.cost.ai)}</td>
              <td className="p-3 font-mono whitespace-nowrap">{fmt(t.cost.editorHours * t.cost.editorRate)} <span className="text-xs text-muted-foreground">({t.cost.editorHours} h)</span></td>
              <td className="p-3 font-mono">{fmt(t.cost.tools)}</td><td className="p-3 font-mono">{fmt(c)}</td><td className="p-3 font-mono text-emerald-500">{fmt(t.price - c)}</td><td className="p-3 font-mono">{Math.round((1 - c / t.price) * 100)}%</td>
            </tr>); })}</tbody>
        </table>
      </div>

      <div className="grid lg:grid-cols-[1fr_1fr] gap-5">
        <div className="rounded-lg border bg-card p-5 space-y-5">
          <p className="font-semibold">Network model</p>
          <div><div className="flex text-sm mb-2"><span>Venues that buy</span><span className="ml-auto font-mono">{attach}% · {customers} of {LOOP_SCREENS.toLocaleString()}</span></div><Slider min={1} max={15} step={0.5} value={[attach]} onValueChange={v => setAttach(v[0])} data-testid="slider-attach" /></div>
          <div><div className="flex text-sm mb-2"><span>Local Spotlight share</span><span className="ml-auto font-mono">{mix[0]}%</span></div><Slider min={0} max={100} step={5} value={[mix[0]]} onValueChange={v => setMix([v[0], Math.min(mix[1], 100 - v[0])])} data-testid="slider-mix-spotlight" /></div>
          <div><div className="flex text-sm mb-2"><span>Market Leader share</span><span className="ml-auto font-mono">{mix[1]}%</span></div><Slider min={0} max={100 - mix[0]} step={5} value={[mix[1]]} onValueChange={v => setMix([mix[0], v[0]])} data-testid="slider-mix-leader" /></div>
          <p className="text-sm text-muted-foreground">National Feature share: <span className="font-mono">{nat}%</span></p>
          <p className="text-xs text-muted-foreground border-t pt-3">Network size uses the 4,000-screen Loop TV base. Attach rate is an assumption to test, not a forecast.</p>
        </div>
        <div className="rounded-lg border bg-card p-5">
          <div className="grid grid-cols-2 gap-3">
            {([["Monthly recurring revenue", fmt(mrr)], ["Annual run rate", fmt(mrr * 12)], ["Annual gross profit", fmt((mrr - cost) * 12)], ["Blended margin", mrr ? Math.round((1 - cost / mrr) * 100) + "%" : "—"]] as const).map(([k, v]) => <div key={k} className="rounded-md bg-muted/50 p-3"><p className="text-xs text-muted-foreground">{k}</p><p className="text-lg font-bold font-mono" data-testid={`kpi-econ-${k.split(" ")[0].toLowerCase()}`}>{v}</p></div>)}
          </div>
          <div className="mt-4 space-y-2 text-sm">{rows.map(r => <div key={r.t.id} className="flex"><span>{r.t.name}</span><span className="ml-auto font-mono text-muted-foreground">{r.n} × {fmt(r.t.price)} = {fmt(r.rev)}/mo</span></div>)}</div>
          <div className="mt-4 rounded-md border p-3 text-sm"><p className="text-xs text-muted-foreground">Compared with today's Loop TV screen revenue baseline</p>
            <p className="mt-1"><span className="font-mono">{fmt(base)}</span>/yr (4,000 screens × $1,000) → this program adds <span className="font-mono text-emerald-500">{fmt(mrr * 12)}</span>/yr, or <b>{(mrr * 12 / base).toFixed(1)}×</b> the baseline.</p></div>
        </div>
      </div>

      <div className="rounded-lg border bg-card p-5 mt-5">
        <p className="font-semibold mb-3">Upsells and private edition (proposed pricing)</p>
        <div className="grid sm:grid-cols-2 gap-2">{UPSELLS.map(([k, v]) => <div key={k} className="flex gap-3 rounded-md bg-muted/50 p-3 text-sm"><span className="min-w-0">{k}</span><span className="ml-auto font-mono text-right whitespace-nowrap">{v}</span></div>)}</div>
      </div>
    </Shell>
  );
}
