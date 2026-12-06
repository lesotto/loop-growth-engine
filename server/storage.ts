import { venues, activity } from "@shared/schema";
import type { Venue, InsertVenue, Activity } from "@shared/schema";
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { eq, desc } from "drizzle-orm";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/loop-growth" : ".");
fs.mkdirSync(DATA_DIR, { recursive: true });
const sqlite = new Database(path.join(DATA_DIR, "data.db"));
sqlite.pragma("journal_mode = WAL");
sqlite.exec(`CREATE TABLE IF NOT EXISTS venues (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, url TEXT NOT NULL, city TEXT NOT NULL, state TEXT NOT NULL, category TEXT NOT NULL, contact_name TEXT DEFAULT '', contact_email TEXT DEFAULT '', sample INTEGER DEFAULT 0, status TEXT NOT NULL DEFAULT 'queued', score INTEGER, audit TEXT, pkg TEXT, pkg_source TEXT, audio TEXT, outreach TEXT NOT NULL DEFAULT 'draft', publish TEXT NOT NULL DEFAULT 'draft', plan TEXT, onboarding TEXT, month_version INTEGER DEFAULT 0, updated_at TEXT);
CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, venue_id INTEGER, agent TEXT NOT NULL, message TEXT NOT NULL, ts TEXT NOT NULL);`);
export const db = drizzle(sqlite);

export function resetForSeed() {
  sqlite.exec("DELETE FROM activity; DELETE FROM venues; DELETE FROM sqlite_sequence;");
}


function seedPath() {
  const names = [
    path.join(process.cwd(), "seed", "demo.json"),
    path.join(__dirname, "seed", "demo.json"),
    path.resolve("seed/demo.json"),
  ];
  return names.find(p => fs.existsSync(p));
}

export function loadSeed(): boolean {
  if (db.select().from(venues).all().length > 0) return true;
  const file = seedPath();
  if (!file) return false;
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as { venues?: Venue[]; activity?: Activity[] };
  for (const v of data.venues || []) {
    db.insert(venues).values(v).run();
  }
  for (const a of data.activity || []) {
    db.insert(activity).values(a).run();
  }
  return (data.venues || []).length > 0;
}

export const storage = {
  list(): Venue[] { return db.select().from(venues).all(); },
  get(id: number): Venue | undefined { return db.select().from(venues).where(eq(venues.id, id)).get(); },
  create(v: InsertVenue & { sample?: number }): Venue { return db.insert(venues).values({ ...v, updatedAt: new Date().toISOString() }).returning().get(); },
  update(id: number, patch: Partial<Venue>): Venue | undefined { return db.update(venues).set({ ...patch, updatedAt: new Date().toISOString() }).where(eq(venues.id, id)).returning().get(); },
  remove(id: number) { db.delete(venues).where(eq(venues.id, id)).run(); },
  log(venueId: number | null, agent: string, message: string) { db.insert(activity).values({ venueId, agent, message, ts: new Date().toISOString() }).run(); },
  activity(limit = 80, venueId?: number): Activity[] {
    const q = db.select().from(activity);
    return (venueId ? q.where(eq(activity.venueId, venueId)) : q).orderBy(desc(activity.id)).limit(limit).all();
  },
};
