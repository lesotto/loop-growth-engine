import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const venues = sqliteTable("venues", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  url: text("url").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  category: text("category").notNull(),
  contactName: text("contact_name").default(""),
  contactEmail: text("contact_email").default(""),
  sample: integer("sample").default(0),
  status: text("status").notNull().default("queued"),
  score: integer("score"),
  audit: text("audit"),
  pkg: text("pkg"),
  pkgSource: text("pkg_source"),
  audio: text("audio"),
  outreach: text("outreach").notNull().default("draft"),
  publish: text("publish").notNull().default("draft"),
  plan: text("plan"),
  onboarding: text("onboarding"),
  monthVersion: integer("month_version").default(0),
  updatedAt: text("updated_at"),
});

export const insertVenueSchema = createInsertSchema(venues, {
  name: z.string().min(1),
  url: z.string().min(4).max(300).transform(u => /^https?:\/\//i.test(u.trim()) ? u.trim() : "https://" + u.trim()).refine(u => /^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?(\/[^\s]*)?$/i.test(u), "Must be a website address"),
  city: z.string().min(1),
  state: z.string().min(2),
  category: z.string().min(1),
}).pick({ name: true, url: true, city: true, state: true, category: true, contactName: true, contactEmail: true });

export type InsertVenue = z.infer<typeof insertVenueSchema>;
export type Venue = typeof venues.$inferSelect;

export const activity = sqliteTable("activity", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  venueId: integer("venue_id"),
  agent: text("agent").notNull(),
  message: text("message").notNull(),
  ts: text("ts").notNull(),
});
export type Activity = typeof activity.$inferSelect;

export type Audit = {
  fetchedAt: string; ok: boolean; httpStatus: number; finalUrl: string; https: boolean; responseMs: number;
  pageKb: number; title: string; description: string; viewport: boolean; openGraph: boolean; schemaOrg: boolean;
  platform: string; socials: Record<string, string>; phone: boolean; booking: boolean; copyrightYear: number | null;
  h1Count: number; imgCount: number; imgNoAlt: number; issues: { severity: "high" | "med" | "low"; text: string }[];
  strengths: string[]; error?: string;
};

export type Pkg = {
  recommendedTier: "spotlight" | "leader" | "national";
  tierReason: string;
  headline: string;
  website: { heroHeadline: string; heroSub: string; cta: string; sections: { title: string; body: string }[]; pages: string[] };
  sponsored: { title: string; dek: string; body: string; nationalTitle: string; nationalDek: string };
  social: { strategy: string; audience: string; radiusMiles: number; channels: string[]; posts: { day: number; channel: string; copy: string; visual: string }[] };
  video: { title: string; scenes: { headline: string; narration: string }[] };
  emails: { day: number; subject: string; body: string }[];
};
