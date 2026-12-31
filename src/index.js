import { admin } from "./admin.js";
import { api } from "./api.js";
import { alertIfNeeded, daily, measuring, tick } from "./runner.js";

// AI tokens used so far, read once an hour by the project dashboard on n54.be.
async function usage(env) {
  const hit = await caches.default.match("https://index.n54.be/api/usage");
  if (hit) return hit;
  const week = new Date(Date.now() - 7 * 864e5).toISOString();
  const r = await env.DB.prepare("SELECT COALESCE(SUM(tokens_in),0) i, COALESCE(SUM(tokens_out),0) o, COALESCE(SUM(CASE WHEN claimed_at > ?1 THEN tokens_in END),0) wi, COALESCE(SUM(CASE WHEN claimed_at > ?1 THEN tokens_out END),0) wo, substr(MIN(claimed_at),1,10) since FROM jobs").bind(week).first();
  const res = Response.json({ total: { input: r.i, output: r.o }, week: { input: r.wi, output: r.wo }, since: r.since }, { headers: { "Cache-Control": "public, max-age=1800" } });
  await caches.default.put("https://index.n54.be/api/usage", res.clone());
  return res;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/usage" && request.method === "GET") return await usage(env);
      if (url.pathname.startsWith("/v1/")) return await api(request, env, ctx, url);
      if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return await admin(request, env, url);
    } catch (e) {
      console.error(e.message);
      return Response.json({ error: "Something went wrong." }, { status: 500, headers: { "Cache-Control": "no-store" } });
    }
    return new Response("Not found", { status: 404 });
  },
  async scheduled(event, env) {
    if (!measuring(env)) return;
    if (event.cron === "7 5 * * *") await daily(env, new Date(event.scheduledTime));
    else { await tick(env); await alertIfNeeded(env); }
  },
};
