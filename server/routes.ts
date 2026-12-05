import type { Express } from "express";
import type { Server } from "node:http";
import path from "node:path";
import fs from "node:fs";
import { storage } from "./storage";
import { insertVenueSchema, type Pkg, type Audit } from "@shared/schema";
import { sweep, sweepState, processVenue, renderVoiceover, MEDIA_DIR, generatePackage } from "./engine";
import { locale, TIERS } from "@shared/pricing";

const SAMPLES = [
  { name: "Wynkoop Brewing Company", url: "https://wynkoop.com", city: "Denver", state: "CO", category: "Brewpub and bar" },
  { name: "Floyd's 99 Barbershop", url: "https://floydsbarbershop.com", city: "Denver", state: "CO", category: "Barbershop" },
  { name: "Sports Column", url: "https://sportscolumn.com", city: "Iowa City", state: "IA", category: "Sports bar" },
  { name: "Novo Coffee", url: "https://novobrew.com", city: "Denver", state: "CO", category: "Coffee shop" },
  { name: "Movement Climbing + Fitness", url: "https://movementgyms.com", city: "Denver", state: "CO", category: "Gym" },
  { name: "Breckenridge Brewery", url: "https://breckenridgebrewery.com", city: "Littleton", state: "CO", category: "Brewery and restaurant" },
  { name: "Snooze, an A.M. Eatery", url: "https://snoozeeatery.com", city: "Denver", state: "CO", category: "Casual dining" },
];

const hydrate = (v: any) => ({ ...v, audit: v.audit ? JSON.parse(v.audit) : null, pkg: v.pkg ? JSON.parse(v.pkg) : null, onboarding: v.onboarding ? JSON.parse(v.onboarding) : null, locale: locale(v.state) });
const csv = (s: any) => { let v = String(s ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
const READONLY = process.env.DEMO_READONLY === "1";

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  if (storage.list().length === 0) SAMPLES.forEach(s => storage.create({ ...s, contactName: "", contactEmail: "", sample: 1 }));

  app.get("/api/config", (_req, res) => res.json({ readOnly: READONLY }));
  app.use((req, res, next) => {
    if (!READONLY || req.method === "GET") return next();
    if (req.method === "POST" && /^\/api\/venues\/\d+\/subscribe$/.test(req.path)) return next();
    res.status(403).json({ message: "This public demo is read-only. Sweeps, imports and approvals run in the private workspace." });
  });
  app.get("/api/venues", (_req, res) => res.json(storage.list().map(hydrate)));
  app.get("/api/venues/:id", (req, res) => { const v = storage.get(+req.params.id); v ? res.json(hydrate(v)) : res.status(404).json({ message: "Not found" }); });
  app.post("/api/venues", (req, res) => {
    const p = insertVenueSchema.safeParse(req.body); if (!p.success) return res.status(400).json({ message: p.error.message });
    const v = storage.create(p.data); storage.log(v.id, "Intake", `Added ${v.name} (${v.city}, ${v.state})`); res.json(hydrate(v));
  });
  app.post("/api/venues/import", (req, res) => {
    const rows: string[] = String(req.body?.csv || "").split(/\r?\n/).map(r => r.trim()).filter(Boolean);
    let added = 0; const errors: string[] = [];
    rows.forEach((r, i) => {
      const c = r.split(",").map(x => x.trim()); if (i === 0 && /name/i.test(c[0])) return;
      const p = insertVenueSchema.safeParse({ name: c[0], url: c[1], city: c[2], state: c[3], category: c[4] || "Venue", contactName: c[5] || "", contactEmail: c[6] || "" });
      if (p.success) { storage.create(p.data); added++; } else errors.push(`Row ${i + 1}: needs name, url, city, state`);
    });
    storage.log(null, "Intake", `Imported ${added} venues from CSV`); res.json({ added, errors });
  });
  app.delete("/api/venues/:id", (req, res) => { storage.remove(+req.params.id); res.json({ ok: true }); });

  app.post("/api/sweep", (req, res) => {
    const all = storage.list(); const ids = (req.body?.ids as number[]) || all.filter(v => v.status === "queued" || v.status === "error").map(v => v.id);
    if (!ids.length) return res.json({ started: false, message: "Nothing queued" });
    sweep(ids); res.json({ started: true, total: ids.length });
  });
  app.get("/api/sweep", (_req, res) => res.json(sweepState));
  app.post("/api/venues/:id/rerun", (req, res) => { const id = +req.params.id; storage.update(id, { status: "queued" }); sweep([id]); res.json({ ok: true }); });
  app.get("/api/activity", (req, res) => res.json(storage.activity(req.query.venue ? 200 : 60, req.query.venue ? +req.query.venue : undefined)));

  app.post("/api/venues/:id/approve", (req, res) => {
    const id = +req.params.id; const what = req.body?.what as "outreach" | "publish"; const v = storage.get(id); if (!v) return res.sendStatus(404);
    if (what === "outreach") { storage.update(id, { outreach: "approved" }); storage.log(id, "Outreach Agent", `Sequence approved. Queued for HubSpot at ${locale(v.state).sendTime} (connect HubSpot to send)`); }
    if (what === "publish") { storage.update(id, { publish: "approved" }); storage.log(id, "Content Editor", "Sponsored story approved for the venue site and Loop TV national site (publishing connector not yet linked)"); }
    res.json(hydrate(storage.get(id)!));
  });

  app.post("/api/venues/:id/video", async (req, res) => {
    const id = +req.params.id; const v = storage.get(id); if (!v?.pkg) return res.status(400).json({ message: "Package not ready" });
    const pkg: Pkg = JSON.parse(v.pkg);
    storage.log(id, "Video Producer", "Recording narrated video explainer");
    try {
      const text = pkg.video.scenes.map(s => s.narration).join(" ");
      const file = await renderVoiceover(id, text); storage.update(id, { audio: file });
      storage.log(id, "Video Producer", "Video explainer narration recorded"); res.json({ audio: file });
    } catch (e: any) { storage.log(id, "Video Producer", "Narration failed: " + String(e.message).slice(0, 120)); res.status(500).json({ message: "Narration failed" }); }
  });
  app.get("/api/media/:file", (req, res) => {
    const f = path.join(MEDIA_DIR, path.basename(req.params.file)); if (!fs.existsSync(f)) return res.sendStatus(404);
    res.setHeader("Content-Type", "audio/mpeg"); fs.createReadStream(f).pipe(res);
  });

  app.post("/api/venues/:id/subscribe", (req, res) => {
    const id = +req.params.id; const tier = TIERS.find(t => t.id === req.body?.tier); const v = storage.get(id); if (!v || !tier) return res.sendStatus(400);
    const o = req.body?.onboarding || {}; const clip = (x: any, n: number) => String(x ?? "").slice(0, n);
    const onboarding = { contact: clip(o.contact, 80), email: clip(o.email, 120), goals: clip(o.goals, 600), voice: clip(o.voice, 200), approveEachPost: o.approveEachPost !== false };
    if (READONLY) return res.json({ ...hydrate(v), plan: tier.id, status: "subscribed", onboarding, demo: true });
    storage.update(id, { plan: tier.id, status: "subscribed", onboarding: JSON.stringify(onboarding) });
    storage.log(id, "Account Manager", `${v.name} started ${tier.name} at $${tier.price.toLocaleString()}/mo (test checkout, payments not connected)`);
    storage.log(id, "Social Strategist", "Month 1 calendar locked. Posts go to the owner for one-tap approval before scheduling");
    res.json(hydrate(storage.get(id)!));
  });
  app.post("/api/venues/:id/refresh-month", async (req, res) => {
    const id = +req.params.id; const v = storage.get(id); if (!v?.pkg || !v.audit) return res.sendStatus(400);
    const n = (v.monthVersion || 0) + 1; const old: Pkg = JSON.parse(v.pkg);
    storage.log(id, "Social Strategist", `Refreshing social calendar (update ${n}) with new angles and timely hooks`);
    const { pkg } = await generatePackage(v, JSON.parse(v.audit) as Audit, `This is content refresh number ${n}. Write 12 completely new social posts with fresh angles (seasonal, local events in ${v.city}, behind the scenes, customer moments). Avoid repeating these earlier captions: ${old.social.posts.map(p => p.copy.slice(0, 60)).join(" | ")}`);
    const merged = { ...old, social: pkg.social };
    storage.update(id, { pkg: JSON.stringify(merged), monthVersion: n });
    storage.log(id, "Social Strategist", `${pkg.social.posts.length} new posts drafted for approval`);
    res.json(hydrate(storage.get(id)!));
  });

  app.get("/api/export/hubspot.csv", (req, res) => {
    const only = req.query.approved === "1";
    const rows = storage.list().filter(v => v.pkg && (!only || v.outreach === "approved"));
    const head = ["Company name", "Website URL", "City", "State/Region", "Industry", "First name", "Email", "Loop region", "Send time zone", "Recommended plan", "Site score", "Email 1 subject", "Email 1 body", "Email 2 subject", "Email 2 body", "Email 3 subject", "Email 3 body", "Approval status"];
    const lines = [head.map(csv).join(",")];
    for (const v of rows) {
      const p: Pkg = JSON.parse(v.pkg!); const l = locale(v.state); const t = TIERS.find(t => t.id === p.recommendedTier);
      const e = p.emails || [];
      lines.push([v.name, v.url, v.city, v.state, v.category, v.contactName, v.contactEmail, l.team, l.timezone, t?.name, v.score, e[0]?.subject, e[0]?.body, e[1]?.subject, e[1]?.body, e[2]?.subject, e[2]?.body, v.outreach].map(csv).join(","));
    }
    res.setHeader("Content-Type", "text/csv"); res.setHeader("Content-Disposition", 'attachment; filename="loop-growth-hubspot-import.csv"');
    res.send(lines.join("\n"));
  });

  return httpServer;
}
