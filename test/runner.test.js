// Runs the real runner against an in-memory SQLite database with a fake OpenRouter.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { daily, spend, startRun, tick } from "../src/runner.js";

function d1() {
  const db = new DatabaseSync(":memory:");
  db.exec(["0001_init", "0002_mid_prices", "0003_time_tokens", "0004_basket"].map((f) => readFileSync(new URL(`../migrations/${f}.sql`, import.meta.url), "utf8")).join("\n"));
  const prepare = (sql, args = []) => ({
    bind: (...a) => prepare(sql, a),
    async all() { return { results: db.prepare(sql).all(...args) }; },
    async first(col) { const r = db.prepare(sql).get(...args) ?? null; return r && col ? r[col] : r; },
    async run() { return db.prepare(sql).run(...args); },
  });
  return { raw: db, prepare, async batch(list) { const out = []; for (const s of list) out.push(await s.all()); return out; } };
}
let calls = 0, cost = 0.001, broken = false;
globalThis.fetch = async (url) => {
  if (String(url).includes("ecb.europa.eu")) return new Response("<Cube currency='USD' rate='1.25'/>");
  if (String(url).endsWith("/endpoints")) return Response.json({ data: { endpoints: [{ pricing: { prompt: "0.000002", completion: "0.00001" } }] } });
  calls++;
  if (broken) return new Response("no", { status: 500 });
  return Response.json({ choices: [{ message: { content: "/^(?:A(?!13(?!\\d))(?:[1-9]|[1-5]\\d|60)(?:\\/L[1-9])?|[B-G](?!13(?!\\d))(?:[1-9]\\d?|1[01]\\d|120)(?:\\/L[1-9])?|H(?!13(?!\\d))(?:[1-9]\\d?|1[01]\\d|120)\\/L[1-9])$/" } }], usage: { cost, prompt_tokens: 10, completion_tokens: 5 } });
};
const setup = (limit) => { calls = 0; cost = 0.001; broken = false; return { DB: d1(), OPENROUTER_API_KEY: "test", BUDGET_EUR_PER_DAY: limit }; };
const count = (env, s) => env.DB.raw.prepare("SELECT COUNT(*) n FROM jobs WHERE status = ?").get(s).n;

test("a whole run finishes once and stores results", async () => {
  const env = setup("2");
  await daily(env);
  assert.equal(await startRun(env, "second"), null);
  for (let i = 0; i < 20; i++) await tick(env);
  assert.equal(calls, 75); assert.equal(count(env, "done"), 75);
  const r = env.DB.raw.prepare("SELECT * FROM results WHERE task_id = 'code'").all();
  assert.equal(r.length, 5); assert.ok(r.every((x) => x.passed === 1 && x.tokens_out === 5 && x.ms >= 0 && Math.abs(x.cost_eur - 0.0008) < 1e-9));
  assert.equal(env.DB.raw.prepare("SELECT index_eur FROM runs").get().index_eur, null); // other tasks failed
  assert.ok(Math.abs((await spend(env)).today - 0.06) < 1e-9);
});
test("the day limit stops calls, also with parallel ticks", async () => {
  const env = setup("0.2"); cost = 0.05;
  await daily(env);
  for (let i = 0; i < 6; i++) await Promise.all([tick(env), tick(env), tick(env)]);
  assert.ok(calls > 0 && calls < 6, String(calls));
  assert.ok((await spend(env)).today <= 0.2); assert.ok(count(env, "pending") > 60);
});
test("no limit set means no calls", async () => { const env = setup(""); await daily(env); await tick(env); assert.equal(calls, 0); });
test("failing calls are tried twice, then the run closes", async () => {
  const env = setup("100"); broken = true;
  await daily(env);
  for (let i = 0; i < 40; i++) await tick(env);
  assert.equal(calls, 150); assert.equal(count(env, "error"), 75);
  assert.equal(env.DB.raw.prepare("SELECT status FROM runs").get().status, "failed");
});
test("first tick starts by itself; small price moves do not start a run", async () => {
  const env = setup("2");
  await tick(env);
  assert.equal(count(env, "pending"), 75);
  for (let i = 0; i < 20; i++) await tick(env);
  const monday = new Date("2027-01-11T05:07:00Z");
  env.DB.raw.exec("UPDATE prices SET prompt_mid = prompt_mid * 1.05");
  await daily(env, monday);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM runs").get().n, 1);
  env.DB.raw.exec("UPDATE prices SET prompt_mid = prompt_mid * 2");
  await daily(env, new Date("2027-01-12T05:07:00Z"));
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM runs").get().n, 2);
});
