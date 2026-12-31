import { budget, measuring, spend, startRun } from "./runner.js";

const enc = new TextEncoder();
async function equal(a, b) {
  const [x, y] = (await Promise.all([a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))))).map((d) => new Uint8Array(d));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const HEAD = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin", "Content-Security-Policy": "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" };

export async function admin(request, env, url) {
  if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 16) return new Response("Not found", { status: 404 });
  const { success } = await env.ADMIN_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "local" });
  if (!success) return new Response("Too many requests", { status: 429, headers: HEAD });
  let given = "";
  try { given = atob((request.headers.get("Authorization") ?? "").replace(/^Basic /, "")).split(":").slice(1).join(":"); } catch { /* wrong header */ }
  if (!(await equal(given, env.ADMIN_PASSWORD))) return new Response("Login needed", { status: 401, headers: { ...HEAD, "WWW-Authenticate": 'Basic realm="Token Index"' } });

  if (request.method === "POST" && url.pathname === "/admin/run") {
    if (request.headers.get("Origin") !== url.origin) return new Response("Forbidden", { status: 403, headers: HEAD });
    if (measuring(env)) await startRun(env, "manual");
    return new Response(null, { status: 303, headers: { ...HEAD, Location: "/admin" } });
  }
  if (request.method !== "GET" || url.pathname !== "/admin") return new Response("Not found", { status: 404, headers: HEAD });

  const s = await spend(env);
  const runs = (await env.DB.prepare("SELECT r.id, r.started_at, r.reason, r.status, r.index_eur, SUM(j.status='done') AS done, SUM(j.status='error') AS errors, COUNT(j.id) AS total FROM (SELECT * FROM runs ORDER BY id DESC LIMIT 10) r LEFT JOIN jobs j ON j.run_id = r.id GROUP BY r.id ORDER BY r.id DESC").all()).results;
  const errors = (await env.DB.prepare("SELECT model_id, task_id, error FROM jobs WHERE error IS NOT NULL ORDER BY id DESC LIMIT 10").all()).results;
  const row = (c) => `<tr>${c.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`;
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Token Index admin</title><link rel="stylesheet" href="/style.css">
<main class="wrap"><h1>Token Index admin</h1><p>Measuring is <strong>${measuring(env) ? "on" : "off"}</strong>.</p>
<p>Today: <strong>€${s.today.toFixed(3)}</strong> of €${budget(env)}. This month: <strong>€${s.month.toFixed(2)}</strong>.</p>
<form method="post" action="/admin/run"><button>Start a run now</button></form>
<h2>Runs</h2><div class="scroll"><table><tr><th>Started</th><th>Why</th><th>Status</th><th>Done</th><th>Errors</th></tr>${runs.map((r) => row([r.started_at.slice(0, 16), r.reason, r.status, `${r.done ?? 0}/${r.total}`, r.errors ?? 0])).join("")}</table></div>
<h2>Last errors</h2><div class="scroll"><table>${errors.map((e) => row([e.model_id, e.task_id, e.error])).join("")}</table></div></main></html>`, { headers: { ...HEAD, "Content-Type": "text/html; charset=utf-8" } });
}
