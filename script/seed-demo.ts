// Builds seed/demo.json so a fresh Vercel instance can show ready offers
// without running a sweep. Audits live venues, then uses the package
// generator (AI when keys are present, otherwise the built-in template).
import fs from "node:fs";
import path from "node:path";
import { storage, resetForSeed } from "../server/storage";
import { processVenue } from "../server/engine";

const SAMPLES = [
  { name: "Wynkoop Brewing Company", url: "https://wynkoop.com", city: "Denver", state: "CO", category: "Brewpub and bar" },
  { name: "Floyd's 99 Barbershop", url: "https://floydsbarbershop.com", city: "Denver", state: "CO", category: "Barbershop" },
  { name: "Sports Column", url: "https://sportscolumn.com", city: "Iowa City", state: "IA", category: "Sports bar" },
  { name: "Novo Coffee", url: "https://novobrew.com", city: "Denver", state: "CO", category: "Coffee shop" },
  { name: "Movement Climbing + Fitness", url: "https://movementgyms.com", city: "Denver", state: "CO", category: "Gym" },
  { name: "Breckenridge Brewery", url: "https://breckenridgebrewery.com", city: "Littleton", state: "CO", category: "Brewery and restaurant" },
  { name: "Snooze, an A.M. Eatery", url: "https://snoozeeatery.com", city: "Denver", state: "CO", category: "Casual dining" },
];

const AUDIO: Record<number, string> = {
  1: "venue-1-1796514728375.mp3",
  2: "venue-2-1796514728366.mp3",
  3: "venue-3-1796513959876.mp3",
  4: "venue-4-1796514728358.mp3",
  5: "venue-5-1796514728396.mp3",
  6: "venue-6-1796514725397.mp3",
  7: "venue-7-1796514728403.mp3",
};

async function main() {
  resetForSeed();
  for (const s of SAMPLES) {
    storage.create({ ...s, contactName: "", contactEmail: "", sample: 1 });
  }
  for (const v of storage.list()) {
    try {
      await processVenue(v.id);
    } catch (e: any) {
      console.error("process failed", v.name, e?.message || e);
    }
    const file = AUDIO[v.id];
    if (file && fs.existsSync(path.resolve("media", file))) {
      storage.update(v.id, { audio: file });
      storage.log(v.id, "Video Producer", "Video explainer narration recorded");
    }
  }
  const out = {
    venues: storage.list(),
    activity: storage.activity(500),
  };
  fs.mkdirSync("seed", { recursive: true });
  fs.writeFileSync("seed/demo.json", JSON.stringify(out, null, 2));
  console.log("Wrote seed/demo.json", out.venues.length, "venues,", out.activity.length, "activity rows");
  for (const v of out.venues) {
    console.log(`- ${v.id} ${v.name} status=${v.status} score=${v.score} audio=${v.audio || "-"} pkg=${v.pkgSource || "-"}`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
