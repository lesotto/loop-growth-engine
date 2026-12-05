export type TierId = "spotlight" | "leader" | "national";
export const TIERS: {
  id: TierId; name: string; price: number; tagline: string; features: string[];
  cost: { ai: number; editorHours: number; editorRate: number; tools: number };
}[] = [
  { id: "spotlight", name: "Local Spotlight", price: 2495, tagline: "A modern site and a steady local social presence.",
    features: ["New mobile-first website, hosted and maintained", "1 sponsored story a month on your site and the Loop TV national site", "20 social posts a month on 2 networks", "1 video explainer a month", "Your promo on your own Loop TV screens", "Monthly results email"],
    cost: { ai: 160, editorHours: 6, editorRate: 45, tools: 110 } },
  { id: "leader", name: "Market Leader", price: 4995, tagline: "Own your neighborhood across social, search and screens.",
    features: ["Everything in Local Spotlight", "3 sponsored stories a month, syndicated nationally", "45 posts a month on 4 networks, plus stories", "4 video explainers a month", "Geo-targeted paid social set up and tuned (ad spend billed separately)", "Promo spots on nearby Loop TV screens", "Review replies drafted daily"],
    cost: { ai: 390, editorHours: 14, editorRate: 45, tools: 240 } },
  { id: "national", name: "National Feature", price: 7995, tagline: "Multi-location reach with national Loop TV placement.",
    features: ["Everything in Market Leader", "6 sponsored stories a month, with a Loop TV national homepage feature", "90 posts a month on 5 networks, daily stories", "8 video explainers a month", "Up to 5 locations, each with local targeting", "Quarterly strategy session with a FuzeBox lead"],
    cost: { ai: 760, editorHours: 26, editorRate: 45, tools: 420 } },
];
export const tierCost = (t: (typeof TIERS)[number]) => t.cost.ai + t.cost.editorHours * t.cost.editorRate + t.cost.tools;
export const fmt = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
export const LOOP_SCREENS = 4000;

const TZ: Record<string, string> = {};
"CT DE DC FL GA IN KY ME MD MA MI NH NJ NY NC OH PA RI SC VT VA WV".split(" ").forEach(s => TZ[s] = "Eastern");
"AL AR IL IA KS LA MN MS MO NE ND OK SD TN TX WI".split(" ").forEach(s => TZ[s] = "Central");
"AZ CO ID MT NM UT WY".split(" ").forEach(s => TZ[s] = "Mountain");
"CA NV OR WA".split(" ").forEach(s => TZ[s] = "Pacific");
TZ.AK = "Alaska"; TZ.HI = "Hawaii";
const REGION: Record<string, string> = { Eastern: "East", Central: "Central", Mountain: "Mountain West", Pacific: "West", Alaska: "West", Hawaii: "West" };
export function locale(state: string) {
  const tz = TZ[(state || "").toUpperCase()] || "Central";
  return { timezone: tz, region: REGION[tz], team: `${REGION[tz]} venue team`, sendTime: "9:30 AM " + tz };
}
