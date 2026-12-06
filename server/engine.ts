import Anthropic from "@anthropic-ai/sdk";
import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import dns from "node:dns/promises";
import net from "node:net";
import { storage } from "./storage";
import type { Audit, Pkg, Venue } from "@shared/schema";
import { locale } from "@shared/pricing";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36 LoopGrowthAuditBot/1.0";

function privateIp(ip: string) {
  if (net.isIPv6(ip)) { const l = ip.toLowerCase(); if (l.startsWith("::ffff:")) return privateIp(l.slice(7)); return l === "::1" || l === "::" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80"); }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}
async function assertPublic(u: string) {
  const url = new URL(u);
  if (!/^https?:$/.test(url.protocol)) throw new Error("Only http and https websites can be audited");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (/^localhost$/i.test(host) || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Private addresses cannot be audited");
  const addrs = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true })).map(a => a.address);
  if (!addrs.length || addrs.some(privateIp)) throw new Error("Private addresses cannot be audited");
}
async function safeFetch(start: string, signal: AbortSignal) {
  let u = start;
  for (let i = 0; i < 5; i++) {
    await assertPublic(u);
    const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "text/html" }, redirect: "manual", signal });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { u = new URL(r.headers.get("location")!, u).toString(); continue; }
    return { r, finalUrl: u };
  }
  throw new Error("Too many redirects");
}
async function readCapped(r: Response, max = 3_000_000) {
  const reader = r.body?.getReader(); if (!reader) return "";
  const chunks: Uint8Array[] = []; let n = 0;
  while (true) { const { done, value } = await reader.read(); if (done) break; n += value.length; chunks.push(value); if (n > max) { reader.cancel(); break; } }
  return Buffer.concat(chunks).toString("utf8");
}

export async function auditSite(rawUrl: string): Promise<Audit> {
  const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : "https://" + rawUrl;
  const t0 = Date.now();
  const base: Audit = { fetchedAt: new Date().toISOString(), ok: false, httpStatus: 0, finalUrl: url, https: url.startsWith("https"), responseMs: 0, pageKb: 0, title: "", description: "", viewport: false, openGraph: false, schemaOrg: false, platform: "Unknown", socials: {}, phone: false, booking: false, copyrightYear: null, h1Count: 0, imgCount: 0, imgNoAlt: 0, issues: [], strengths: [] };
  let html = "";
  try {
    const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 15000);
    const { r, finalUrl } = await safeFetch(url, ctrl.signal);
    base.httpStatus = r.status; base.finalUrl = finalUrl; base.https = finalUrl.startsWith("https");
    html = await readCapped(r); clearTimeout(to); base.responseMs = Date.now() - t0; base.pageKb = Math.round(Buffer.byteLength(html) / 1024);
    base.ok = r.ok;
    if ([401, 403, 429].includes(r.status)) {
      base.error = "blocked";
      base.issues.push({ severity: "med", text: `Site blocks automated visitors (HTTP ${r.status}). AI assistants and some search tools may be blocked too, which can hide the venue from AI answers` });
      base.issues.push({ severity: "low", text: "Full audit queued for a human reviewer" });
      return base;
    }
  } catch (e: any) {
    base.error = e?.name === "AbortError" ? "Site did not respond within 15 seconds" : String(e?.message || e);
    base.responseMs = Date.now() - t0;
    base.issues.push({ severity: "high", text: "Website could not be reached by our audit bot: " + base.error });
    return base;
  }
  const m = (re: RegExp) => (html.match(re)?.[1] || "").replace(/\s+/g, " ").trim();
  base.title = m(/<title[^>]*>([\s\S]*?)<\/title>/i).slice(0, 140);
  base.description = m(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || m(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  base.viewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  base.openGraph = /property=["']og:/i.test(html);
  base.schemaOrg = /application\/ld\+json/i.test(html);
  const plat: [RegExp, string][] = [[/wix\.com|wixstatic/i, "Wix"], [/squarespace/i, "Squarespace"], [/wp-content|wordpress/i, "WordPress"], [/shopify/i, "Shopify"], [/godaddy|img1\.wsimg/i, "GoDaddy Builder"], [/weebly/i, "Weebly"], [/webflow/i, "Webflow"], [/bentobox/i, "BentoBox"], [/popmenu/i, "Popmenu"], [/toasttab/i, "Toast"]];
  base.platform = plat.find(([re]) => re.test(html))?.[1] || "Custom / unknown";
  const soc: [string, RegExp][] = [["Facebook", /https?:\/\/(?:www\.)?facebook\.com\/[^"'\s>]+/i], ["Instagram", /https?:\/\/(?:www\.)?instagram\.com\/[^"'\s>]+/i], ["TikTok", /https?:\/\/(?:www\.)?tiktok\.com\/[^"'\s>]+/i], ["X", /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[^"'\s>]+/i], ["YouTube", /https?:\/\/(?:www\.)?youtube\.com\/[^"'\s>]+/i], ["Yelp", /https?:\/\/(?:www\.)?yelp\.com\/[^"'\s>]+/i], ["LinkedIn", /https?:\/\/(?:www\.)?linkedin\.com\/[^"'\s>]+/i]];
  for (const [n, re] of soc) { const f = html.match(re); if (f) base.socials[n] = f[0]; }
  base.phone = /href=["']tel:/i.test(html) || /\(\d{3}\)\s?\d{3}-\d{4}|\d{3}[-.]\d{3}[-.]\d{4}/.test(html);
  base.booking = /(book now|reserve|reservation|order online|order now|schedule|appointment|opentable|resy|toasttab|square\.site|vagaro|booksy|doordash|ubereats)/i.test(html);
  const yrs = Array.from(html.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/gi)).map(x => +x[1]).filter(y => y > 1995 && y < 2100);
  base.copyrightYear = yrs.length ? Math.max(...yrs) : null;
  base.h1Count = (html.match(/<h1[\s>]/gi) || []).length;
  const imgs = html.match(/<img\b[^>]*>/gi) || []; base.imgCount = imgs.length; base.imgNoAlt = imgs.filter(i => !/\balt=["'][^"']+["']/i.test(i)).length;

  const I = base.issues, S = base.strengths, yr = new Date().getFullYear();
  if (!base.ok) I.push({ severity: "high", text: `Homepage returned HTTP ${base.httpStatus}` });
  if (!base.https) I.push({ severity: "high", text: "No secure HTTPS connection, so browsers flag the site as not secure" }); else S.push("Secure HTTPS connection");
  if (!base.viewport) I.push({ severity: "high", text: "No mobile viewport tag, so the site likely renders poorly on phones" }); else S.push("Mobile viewport set");
  if (base.responseMs > 3000) I.push({ severity: "med", text: `Slow first response (${(base.responseMs / 1000).toFixed(1)}s)` });
  if (base.pageKb > 1500) I.push({ severity: "med", text: `Heavy homepage HTML (${base.pageKb} KB)` });
  if (!base.description) I.push({ severity: "med", text: "Missing meta description, so Google writes its own snippet" });
  if (!base.schemaOrg) I.push({ severity: "med", text: "No local-business structured data for Google and AI search answers" }); else S.push("Structured data present");
  if (!base.openGraph) I.push({ severity: "low", text: "No social share preview tags (Open Graph)" });
  const nSoc = Object.keys(base.socials).length;
  if (nSoc === 0) I.push({ severity: "high", text: "No social profiles linked from the website" });
  else if (nSoc < 3) I.push({ severity: "med", text: `Only ${nSoc} social profile${nSoc > 1 ? "s" : ""} linked (${Object.keys(base.socials).join(", ")})` });
  else S.push(`${nSoc} social profiles linked`);
  if (!base.socials.TikTok && !base.socials.Instagram) I.push({ severity: "med", text: "No short-form video presence (Instagram or TikTok) linked" });
  if (!base.booking) I.push({ severity: "med", text: "No clear book, reserve or order-online call to action" }); else S.push("Booking or ordering call to action");
  if (!base.phone) I.push({ severity: "low", text: "No tap-to-call phone number found" });
  if (base.copyrightYear && base.copyrightYear < yr - 1) I.push({ severity: "med", text: `Footer copyright reads ${base.copyrightYear}, a sign the site is not maintained` });
  if (base.h1Count === 0) I.push({ severity: "low", text: "No main H1 heading for search engines" });
  if (base.imgCount > 0 && base.imgNoAlt / base.imgCount > 0.5) I.push({ severity: "low", text: `${base.imgNoAlt} of ${base.imgCount} images lack alt text (accessibility and search)` });
  return base;
}

export function scoreAudit(a: Audit) {
  if (!a.ok && a.httpStatus === 0) return 10;
  if (a.error === "blocked") return 50;
  const pen = a.issues.reduce((s, i) => s + (i.severity === "high" ? 16 : i.severity === "med" ? 8 : 3), 0);
  return Math.max(5, Math.min(100, 100 - pen));
}

const client = new Anthropic();
async function llm(prompt: string): Promise<string> {
  try {
    const r = await fetch(`${process.env.OPENAI_BASE_URL}/responses`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: JSON.stringify({ model: "gpt_5_4", input: prompt }) });
    if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 120)}`);
    const j: any = await r.json();
    const t = j.output_text || (j.output || []).flatMap((o: any) => o.content || []).map((c: any) => c.text || "").join("");
    if (!t) throw new Error("empty response");
    return t;
  } catch (e: any) {
    console.error("primary LLM failed, trying backup:", e?.message);
    const msg = await client.messages.create({ model: "claude_haiku_4_5", max_tokens: 6000, messages: [{ role: "user", content: prompt }] });
    return msg.content.map((c: any) => c.text || "").join("");
  }
}

function fallbackPkg(v: Venue, a: Audit): Pkg {
  const cat = v.category.toLowerCase();
  const tier = a.issues.filter(i => i.severity === "high").length >= 2 ? "spotlight" : "leader";
  return {
    recommendedTier: tier as any, tierReason: "Based on the number of high-severity gaps found on the current site.",
    headline: `${v.name}: a modern site and a full month of local social, handled for you`,
    website: { heroHeadline: `${v.city}'s favorite ${cat}`, heroSub: `Fast, mobile-first and built to turn searches into visits.`, cta: "Plan your visit", sections: [{ title: "What we're known for", body: "Signature offerings, written in your voice." }, { title: "This week", body: "Specials and events pulled from your Loop TV promos." }, { title: "Find us", body: "Map, hours and tap-to-call." }], pages: ["Home", "Menu / Services", "Events", "About", "Contact"] },
    sponsored: { title: `Inside ${v.name}: why ${v.city} keeps coming back`, dek: "A neighborhood profile.", body: `${v.name} has become a fixture in ${v.city}. This sponsored profile introduces the team, the experience and what to try first.`, nationalTitle: `Local spotlight: ${v.name} in ${v.city}, ${v.state}`, nationalDek: "Part of the Loop TV venue series." },
    social: { strategy: "Three posts a week anchored to your busiest days, with short video every week.", audience: `Adults 21-54 within 8 miles of ${v.city}`, radiusMiles: 8, channels: ["Instagram", "Facebook", "TikTok", "Google Business Profile"], posts: Array.from({ length: 8 }, (_, i) => ({ day: 1 + i * 4, channel: ["Instagram", "Facebook", "TikTok", "Google Business Profile"][i % 4], copy: `Week ${Math.floor(i / 2) + 1} at ${v.name}: come see what's new.`, visual: "Short vertical clip of the venue" })) },
    video: { title: `${v.name} x Loop TV Growth`, scenes: [{ headline: "Your site today", narration: `We reviewed ${v.name}'s website and found ${a.issues.length} things holding it back.` }, { headline: "A new website", narration: "We rebuild it mobile-first, with booking and tap-to-call up front." }, { headline: "Sponsored stories", narration: "Each month we publish a story about you on your site and on the Loop TV national site." }, { headline: "Social, every week", narration: "An AI workforce plans, writes and schedules your posts, and you approve with one tap." }, { headline: "Start this week", narration: "Plans start at 2,495 dollars a month. Pick a plan and we go live within days." }] },
    emails: [{ day: 0, subject: `${v.name}: we reviewed your website`, body: `Hi,\n\nAs a Loop TV venue partner, we ran a free review of ${a.finalUrl}. We found ${a.issues.length} fixable issues and built you a new site mockup and a month of social posts.\n\nYour personalized plan is ready to view.` }, { day: 3, subject: "Your month of posts is drafted", body: "Hi,\n\nWe drafted your social calendar. Take a look and approve what you like." }, { day: 7, subject: "Last call on your free site mockup", body: "Hi,\n\nYour mockup stays reserved for one more week." }],
  };
}

function extractJson(s: string) { const i = s.indexOf("{"), j = s.lastIndexOf("}"); return JSON.parse(s.slice(i, j + 1)); }

export async function generatePackage(v: Venue, a: Audit, refreshNote = ""): Promise<{ pkg: Pkg; source: string }> {
  const loc = locale(v.state);
  const prompt = `You are the FuzeBox AI workforce for Loop TV, a venue TV network on about 4,000 screens in bars, restaurants, gyms, salons, barbershops, auto shops and waiting rooms. Loop TV is offering its existing venue customer a self-serve growth plan: a new website, sponsored content published on the venue's site and on the Loop TV national site, and a fully managed targeted social media program run by an AI workforce. Plans: Local Spotlight $2,495/mo, Market Leader $4,995/mo, National Feature $7,995/mo (multi-location, national homepage feature).

Venue: ${v.name}
Category: ${v.category}
Location: ${v.city}, ${v.state} (${loc.timezone} time)
Website: ${a.finalUrl}
Live audit of the website (fetched ${a.fetchedAt}): ${JSON.stringify({ title: a.title, description: a.description, platform: a.platform, socials: Object.keys(a.socials), booking: a.booking, phone: a.phone, copyrightYear: a.copyrightYear, issues: a.issues.map(i => i.text), strengths: a.strengths })}
${refreshNote}

Write the personalized offer package. Rules: be specific to this venue's category and city; do not invent facts about the venue such as owner names, awards, menu items, prices or history; when you need a specific, use a bracketed placeholder like [signature item]. Plain, warm, confident language. No exclamation points. No emojis.

Return ONLY JSON with this exact shape:
{"recommendedTier":"spotlight|leader|national","tierReason":"one sentence","headline":"offer headline addressed to the venue",
"website":{"heroHeadline":"","heroSub":"","cta":"","sections":[{"title":"","body":""}] (4 sections),"pages":["..."]},
"sponsored":{"title":"","dek":"","body":"about 220 words, 3 short paragraphs separated by \\n\\n, labeled sponsored-friendly feature","nationalTitle":"headline for the Loop TV national site version","nationalDek":""},
"social":{"strategy":"2 sentences","audience":"targeting description with age range and interests","radiusMiles":number,"channels":["..."],"posts":[{"day":1-30,"channel":"","copy":"ready-to-post caption","visual":"what the image or clip shows"}] (12 posts spread across the month)},
"video":{"title":"","scenes":[{"headline":"max 6 words","narration":"1-2 sentences spoken to the owner"}] (5 scenes, about 70 seconds total, scene 1 names a real finding from the audit, last scene states the price and the next step)},
"emails":[{"day":0,"subject":"","body":"plain text email from the Loop TV ${loc.region} venue team, references 1-2 real audit findings, links to 'your personalized plan'"}] (3 emails on days 0, 3 and 8)}`;
  try {
    const txt = await llm(prompt);
    const pkg = extractJson(txt) as Pkg;
    if (!pkg?.website || !pkg?.social?.posts?.length) throw new Error("incomplete package");
    return { pkg, source: "ai" };
  } catch (e: any) {
    storage.log(v.id, "Offer Architect", "AI generation unavailable, used template package: " + String(e?.message || e).slice(0, 120));
    return { pkg: fallbackPkg(v, a), source: "template" };
  }
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export async function processVenue(id: number) {
  const v = storage.get(id); if (!v) return;
  storage.update(id, { status: "auditing" });
  storage.log(id, "Site Auditor", `Visiting ${v.url}`);
  const a = await auditSite(v.url);
  const score = scoreAudit(a);
  storage.update(id, { audit: JSON.stringify(a), score, status: "generating" });
  storage.log(id, "Site Auditor", a.ok ? `Read ${a.pageKb} KB in ${a.responseMs} ms on ${a.platform}. Score ${score}/100, ${a.issues.length} issues` : `Could not fully load site (${a.error || "HTTP " + a.httpStatus}). Score ${score}/100`);
  storage.log(id, "Offer Architect", "Drafting website, sponsored story, 30-day social plan, video script and outreach");
  const { pkg, source } = await generatePackage(storage.get(id)!, a);
  storage.update(id, { pkg: JSON.stringify(pkg), pkgSource: source, status: "ready", outreach: "draft", publish: "draft" });
  storage.log(id, "Web Builder", `Website mockup ready: "${pkg.website.heroHeadline}"`);
  storage.log(id, "Content Editor", `Sponsored story drafted for venue site and Loop TV national: "${pkg.sponsored.nationalTitle}"`);
  storage.log(id, "Social Strategist", `${pkg.social.posts.length} posts planned across ${pkg.social.channels.join(", ")}, ${pkg.social.radiusMiles}-mile targeting`);
  storage.log(id, "Outreach Agent", `3-email HubSpot sequence drafted for the ${locale(v.state).team}. Waiting for your approval`);
}

let sweeping = false;
export const sweepState = { running: false, done: 0, total: 0 };
export async function sweep(ids: number[]) {
  if (sweeping) return; sweeping = true;
  Object.assign(sweepState, { running: true, done: 0, total: ids.length });
  storage.log(null, "Sweep Orchestrator", `Starting sweep of ${ids.length} venue website${ids.length > 1 ? "s" : ""}`);
  for (const id of ids) {
    try { await processVenue(id); } catch (e: any) { storage.update(id, { status: "error" }); storage.log(id, "Sweep Orchestrator", "Failed: " + String(e?.message || e).slice(0, 140)); }
    sweepState.done++; await sleep(200);
  }
  storage.log(null, "Sweep Orchestrator", `Sweep complete: ${sweepState.done} of ${ids.length} venues in this run processed`);
  sweepState.running = false; sweeping = false;
}

const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/loop-growth" : ".");
export const MEDIA_DIR = process.env.VERCEL ? path.join(DATA_DIR, "media") : path.resolve("media");
export function mediaFile(file: string) {
  const name = path.basename(file);
  const candidates = [path.join(MEDIA_DIR, name), path.resolve("media", name), path.join(process.cwd(), "media", name)];
  return candidates.find(p => fs.existsSync(p)) || candidates[0];
}
export function renderVoiceover(id: number, text: string): Promise<string> {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  const file = `venue-${id}-${Date.now()}.mp3`;
  const out = path.join(MEDIA_DIR, file);
  return new Promise((resolve, reject) => {
    const p = spawn("python3", [path.resolve("server/tts.py"), out], { stdio: ["pipe", "pipe", "pipe"] });
    let err = ""; p.stderr.on("data", d => err += d);
    p.on("close", code => code === 0 && fs.existsSync(out) ? resolve(file) : reject(new Error(err.slice(-300) || "tts failed")));
    p.stdin.write(text); p.stdin.end();
  });
}
