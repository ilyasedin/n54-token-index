import { MODELS } from "./models.js";
import { BASKET, TASKS } from "./tasks.js";
import { aggregate, indexOf } from "./aggregate.js";
import { ask, modelPrice, usdPerEur, MAX_OUTPUT } from "./openrouter.js";

const REPS = 3, MAX_ATTEMPTS = 2, JOBS_PER_TICK = 5;
const day = (d = new Date()) => d.toISOString().slice(0, 10);
export const measuring = (env) => env.MEASURE === "on" && !!env.OPENROUTER_API_KEY;
export const budget = (env) => { const n = Number(env.BUDGET_EUR_PER_DAY); return n > 0 ? n : 0; };

export async function startRun(env, reason) {
  // The unique index allows one open run at a time; OR IGNORE makes a second start harmless.
  const run = await env.DB.prepare("INSERT OR IGNORE INTO runs (started_at, reason, basket) VALUES (?, ?, ?) RETURNING id").bind(new Date().toISOString(), reason, BASKET).first();
  if (!run) return null;
  const jobs = [];
  for (let rep = 1; rep <= REPS; rep++) for (const t of TASKS) for (const m of MODELS) jobs.push([m.id, t.id, rep]);
  await env.DB.prepare("INSERT INTO jobs (run_id, model_id, task_id, rep) SELECT ?, json_extract(value,'$[0]'), json_extract(value,'$[1]'), json_extract(value,'$[2]') FROM json_each(?)")
    .bind(run.id, JSON.stringify(jobs)).run();
  return run.id;
}

const moved = (a, b) => Math.abs(b - a) > a * 0.1;

export async function daily(env, now = new Date()) {
  const today = day(now);
  try { await env.DB.prepare("INSERT OR REPLACE INTO fx VALUES (?, ?)").bind(today, await usdPerEur()).run(); }
  catch (e) { console.warn(e.message); } // the last known rate stays in use
  const old = (await env.DB.prepare("SELECT model_id, prompt_mid, completion_mid FROM prices p WHERE day = (SELECT MAX(day) FROM prices WHERE model_id = p.model_id AND day < ?)").bind(today).all()).results;
  let changed = false;
  for (const m of MODELS) {
    try {
      const p = await modelPrice(env, m.id);
      await env.DB.prepare("INSERT OR REPLACE INTO prices VALUES (?,?,?,?,?,?)").bind(m.id, today, p.prompt_mid, p.completion_mid, p.prompt_max, p.completion_max).run();
      const o = old.find((x) => x.model_id === m.id);
      if (!o || moved(o.prompt_mid, p.prompt_mid) || moved(o.completion_mid, p.completion_mid)) changed = true;
    } catch (e) { console.warn(e.message); }
  }
  if (now.getUTCDay() === 4) return startRun(env, "weekly");
  // Small moves between providers are noise. At most one extra run every 3 days, to protect the budget.
  const recent = await env.DB.prepare("SELECT 1 AS x FROM runs WHERE started_at > ?").bind(new Date(now - 3 * 864e5).toISOString()).first();
  if (changed && !recent) await startRun(env, "price change or new model");
}

export async function tick(env, now = new Date()) {
  // First start after MEASURE is switched on: do not wait for the next morning.
  if (!(await env.DB.prepare("SELECT 1 AS x FROM runs LIMIT 1").first())) return daily(env, now);
  const run = await env.DB.prepare("SELECT id, started_at FROM runs WHERE status = 'open'").first();
  if (!run) return;
  // A job left 'running' for 20 minutes was cut off. A run older than 3 days is closed with what it has.
  await env.DB.batch([
    env.DB.prepare("UPDATE jobs SET status = CASE WHEN attempts >= ? THEN 'error' ELSE 'pending' END, error = 'cut off' WHERE run_id = ? AND status = 'running' AND claimed_at < ?")
      .bind(MAX_ATTEMPTS, run.id, new Date(now - 20 * 60e3).toISOString()),
    env.DB.prepare("UPDATE jobs SET status = 'error', error = 'run expired' WHERE run_id = ? AND status = 'pending' AND ? > ?")
      .bind(run.id, new Date(now - 3 * 864e5).toISOString(), run.started_at),
  ]);
  const fx = await env.DB.prepare("SELECT usd_per_eur FROM fx ORDER BY day DESC LIMIT 1").first("usd_per_eur");
  const prices = (await env.DB.prepare("SELECT model_id, prompt_mid, completion_mid FROM prices p WHERE day = (SELECT MAX(day) FROM prices WHERE model_id = p.model_id)").all()).results;
  if (!fx) return;
  for (let i = 0; i < JOBS_PER_TICK; i++) if (!(await oneJob(env, run.id, fx, prices, day(now)))) break;
  await finish(env, run.id);
}

async function oneJob(env, runId, fx, prices, today) {
  const job = await env.DB.prepare("UPDATE jobs SET status = 'running', attempts = attempts + 1, claimed_at = ? WHERE id = (SELECT id FROM jobs WHERE run_id = ? AND status = 'pending' ORDER BY id LIMIT 1) AND status = 'pending' RETURNING *")
    .bind(new Date().toISOString(), runId).first();
  if (!job) return false;
  const task = TASKS.find((t) => t.id === job.task_id), price = prices.find((p) => p.model_id === job.model_id);
  if (!task || !price) { await fail(env, job, "no price or task", true); return true; }

  // Reserve the worst case first, in one statement, so parallel ticks cannot pass the limit together.
  // One token per character is far more than any model uses for this text.
  // The request itself refuses providers above maxPrice, so the reservation is a real ceiling.
  const maxPrice = { prompt: price.prompt_mid * 1.3, completion: price.completion_mid * 1.3 };
  const worst = (task.prompt.length * maxPrice.prompt + MAX_OUTPUT * maxPrice.completion) * 1.1 / fx;
  const call = await env.DB.prepare("INSERT INTO calls (job_id, day, reserved_eur) SELECT ?1, ?2, ?3 WHERE (SELECT COALESCE(SUM(COALESCE(cost_eur, reserved_eur)), 0) FROM calls WHERE day = ?2) + ?3 <= ?4 RETURNING id")
    .bind(job.id, today, worst, budget(env)).first();
  if (!call) {
    await env.DB.prepare("UPDATE jobs SET status = 'pending', attempts = attempts - 1 WHERE id = ?").bind(job.id).run();
    return false; // day limit reached, go on tomorrow
  }
  try {
    const a = await ask(env, job.model_id, task.prompt, maxPrice);
    const eur = a.costUsd / fx;
    await env.DB.batch([
      env.DB.prepare("UPDATE calls SET cost_eur = ? WHERE id = ?").bind(eur, call.id),
      env.DB.prepare("UPDATE jobs SET status = 'done', cost_eur = ?, passed = ?, tokens_in = ?, tokens_out = ?, ms = ?, answer = ?, error = NULL WHERE id = ?")
        .bind(eur, task.check(a.text) ? 1 : 0, a.tokensIn, a.tokensOut, a.ms, a.text.slice(0, 4000), job.id),
    ]);
  } catch (e) { await fail(env, job, e.message); } // the reservation stays counted as spent
  return true;
}

const fail = (env, job, msg, final = false) => env.DB.prepare("UPDATE jobs SET status = ?, error = ? WHERE id = ?")
  .bind(final || job.attempts >= MAX_ATTEMPTS ? "error" : "pending", String(msg).slice(0, 200), job.id).run();

async function finish(env, runId) {
  const jobs = (await env.DB.prepare("SELECT model_id, task_id, status, cost_eur, passed, ms, tokens_out FROM jobs WHERE run_id = ?").bind(runId).all()).results;
  if (!jobs.length || jobs.some((j) => j.status === "pending" || j.status === "running")) return;
  const res = aggregate(jobs);
  // Never publish a run that mostly broke (wrong key, empty balance, outage).
  if (jobs.filter((j) => j.status === "done").length < jobs.length * 0.7) {
    await env.DB.prepare("UPDATE runs SET status = 'failed', finished_at = ? WHERE id = ?").bind(new Date().toISOString(), runId).run();
    return;
  }
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO results (run_id, model_id, task_id, cost_eur, passed, samples, ms, tokens_out) SELECT ?, json_extract(value,'$.model_id'), json_extract(value,'$.task_id'), json_extract(value,'$.cost_eur'), json_extract(value,'$.passed'), json_extract(value,'$.samples'), json_extract(value,'$.ms'), json_extract(value,'$.tokens_out') FROM json_each(?)").bind(runId, JSON.stringify(res)),
    env.DB.prepare("UPDATE runs SET status = 'done', finished_at = ?, index_eur = ? WHERE id = ?").bind(new Date().toISOString(), indexOf(res, TASKS.map((t) => t.id)), runId),
  ]);
}

export async function spend(env, now = new Date()) {
  const today = day(now);
  return env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN day = ?1 THEN COALESCE(cost_eur, reserved_eur) END), 0) AS today, COALESCE(SUM(COALESCE(cost_eur, reserved_eur)), 0) AS month FROM calls WHERE day >= ?2")
    .bind(today, today.slice(0, 8) + "01").first();
}

// One Telegram message a day at 80% of the limit, only if both Telegram secrets are set.
export async function alertIfNeeded(env) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const s = await spend(env);
  if (s.today < 0.8 * budget(env)) return;
  const first = await env.DB.prepare("INSERT OR IGNORE INTO alerts VALUES (?) RETURNING day").bind(day()).first();
  if (first) await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: `Token Index: €${s.today.toFixed(2)} of €${budget(env)} used today.` }),
  });
}
