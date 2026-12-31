import { admin } from "./admin.js";
import { api } from "./api.js";
import { alertIfNeeded, daily, measuring, tick } from "./runner.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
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
