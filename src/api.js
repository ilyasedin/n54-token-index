import { MODELS } from "./models.js";
import { TASKS, BASKET } from "./tasks.js";
import { sample } from "./sample.js";

const tasks = TASKS.map(({ id, name }) => ({ id, name }));
const per1000 = (x) => (x == null ? null : Number((x * 1000).toPrecision(6)));

async function load(env) {
  const history = (await env.DB.prepare("SELECT id, finished_at, index_eur FROM runs WHERE status = 'done' ORDER BY id DESC LIMIT 104").all()).results.reverse();
  if (!history.length) return sample();
  const results = (await env.DB.prepare("SELECT model_id, task_id, cost_eur, passed, samples FROM results WHERE run_id = ?").bind(history.at(-1).id).all()).results;
  const ids = [...new Set(results.map((r) => r.model_id))];
  return { sample: false, history, results, models: ids.map((id) => MODELS.find((m) => m.id === id) ?? { id, name: id }) };
}

export function views(d) {
  const base = { sample: d.sample, basket: BASKET, currency: "EUR", unit: "euros per 1,000 runs", updated: d.history.at(-1).finished_at };
  return {
    "/v1/index": { ...base, index: per1000(d.history.at(-1).index_eur), previous: per1000(d.history.at(-2)?.index_eur) },
    "/v1/history": { ...base, history: d.history.map((h) => ({ date: h.finished_at.slice(0, 10), index: per1000(h.index_eur) })) },
    "/v1/results": { ...base, models: d.models, tasks, results: d.results.map((r) => ({ model: r.model_id, task: r.task_id, price: per1000(r.cost_eur), passed: r.passed == null ? null : !!r.passed, samples: r.samples })) },
  };
}

const csv = (rows) => {
  const q = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s) && isNaN(s)) s = "'" + s; return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return rows.map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";
};
const HEAD = { "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" };
const error = (status, message, extra = {}) => Response.json({ error: message }, { status, headers: { ...HEAD, "Cache-Control": "no-store", ...extra } });
const PATHS = ["/v1/index", "/v1/history", "/v1/results", "/v1/history.csv", "/v1/results.csv"];

export async function api(request, env, ctx, url) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...HEAD, "Access-Control-Allow-Methods": "GET", "Access-Control-Max-Age": "86400" } });
  if (request.method !== "GET") return error(405, "Read only. Use GET.", { Allow: "GET" });
  if (!PATHS.includes(url.pathname)) return error(404, "Not found. Try /v1/index, /v1/history or /v1/results.");
  const { success } = await env.API_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "local" });
  if (!success) return error(429, "Too many requests. The limit is 60 a minute.", { "Retry-After": "60" });

  // The key ignores the query string, so ?x=1, ?x=2... cannot get past the cache.
  const key = new Request(url.origin + url.pathname), cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;
  const v = views(await load(env));
  const headers = { ...HEAD, "Cache-Control": "public, max-age=300" };
  let res;
  if (url.pathname.endsWith(".csv")) {
    const d = v[url.pathname.slice(0, -4)];
    const rows = d.history ? [["date", "index_eur_per_1000", "sample"], ...d.history.map((h) => [h.date, h.index, d.sample])]
      : [["model", "task", "price_eur_per_1000", "passed", "sample"], ...d.results.map((r) => [r.model, r.task, r.price, r.passed, d.sample])];
    res = new Response(csv(rows), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  } else res = Response.json(v[url.pathname], { headers });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
