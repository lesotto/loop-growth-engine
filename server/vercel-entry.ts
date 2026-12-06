import { buildApp } from "./app";

const appPromise = buildApp();

export default async function handler(req: any, res: any) {
  const u = new URL(req.url || "/", "http://local");
  const p = u.searchParams.get("__path");
  if (p !== null) {
    u.searchParams.delete("__path");
    req.url = "/api/" + p + (u.search || "");
  }
  const app = await appPromise;
  return app(req, res);
}
