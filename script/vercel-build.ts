// Builds a Vercel Build Output API (v3) bundle in .vercel/output:
//   static/       -> the React client plus bundled demo audio
//   functions/api/index.func -> the Express API as one Node function
import { build as esbuild } from "esbuild";
import { build as viteBuild } from "vite";
import fs from "node:fs";
import path from "node:path";

const OUT = ".vercel/output";
const FUNC = path.join(OUT, "functions/api/index.func");
const NATIVE = ["better-sqlite3", "bindings", "file-uri-to-path"];

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  await viteBuild();
  fs.mkdirSync(FUNC, { recursive: true });
  fs.cpSync("dist/public", path.join(OUT, "static"), { recursive: true });
  if (fs.existsSync("media")) {
    fs.cpSync("media", path.join(OUT, "static", "media"), { recursive: true });
  }

  await esbuild({
    entryPoints: ["server/vercel-entry.ts"],
    outfile: path.join(FUNC, "index.cjs"),
    platform: "node",
    target: "node22",
    format: "cjs",
    bundle: true,
    external: NATIVE,
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "info",
  });
  for (const m of NATIVE) {
    const src = path.join("node_modules", m);
    if (fs.existsSync(src)) fs.cpSync(src, path.join(FUNC, "node_modules", m), { recursive: true, dereference: true });
  }
  if (fs.existsSync("seed")) fs.cpSync("seed", path.join(FUNC, "seed"), { recursive: true });

  fs.writeFileSync(path.join(FUNC, ".vc-config.json"), JSON.stringify({
    runtime: "nodejs22.x",
    handler: "index.cjs",
    launcherType: "Nodejs",
    shouldAddHelpers: true,
    maxDuration: 300,
    memory: 1769,
  }, null, 2));

  fs.writeFileSync(path.join(OUT, "config.json"), JSON.stringify({
    version: 3,
    routes: [
      { src: "^/api/media/(.*)$", dest: "/media/$1" },
      { src: "^/api/(.*)$", dest: "/api/index?__path=$1" },
      { handle: "filesystem" },
      { src: "/(.*)", dest: "/index.html" },
    ],
  }, null, 2));
  console.log("Vercel output ready in", OUT);
}
main().catch(e => { console.error(e); process.exit(1); });
