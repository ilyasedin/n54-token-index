import { median } from "./aggregate.js";

const BASE = "https://openrouter.ai/api/v1";
const headers = (env) => ({ Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Token Index" });
export const MAX_OUTPUT = 12000;

export async function modelPrice(env, id) {
  const r = await fetch(`${BASE}/models/${id}/endpoints`, { headers: headers(env), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`price ${id}: HTTP ${r.status}`);
  const p = ((await r.json()).data?.endpoints ?? []).map((e) => [Number(e.pricing?.prompt), Number(e.pricing?.completion)]).filter(([a, b]) => a > 0 && b > 0);
  if (!p.length) throw new Error(`price ${id}: no paid endpoint`);
  const a = p.map((x) => x[0]), b = p.map((x) => x[1]);
  return { prompt_mid: median(a), completion_mid: median(b), prompt_max: Math.max(...a), completion_max: Math.max(...b) };
}

// maxPrice (USD per token) keeps the request away from providers above the price we reserved.
export async function ask(env, model, prompt, maxPrice) {
  const t0 = Date.now();
  const r = await fetch(`${BASE}/chat/completions`, {
    method: "POST", headers: headers(env), signal: AbortSignal.timeout(150000),
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], max_tokens: MAX_OUTPUT, provider: { max_price: { prompt: maxPrice.prompt * 1e6, completion: maxPrice.completion * 1e6 } } }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`); // never store the body: it may echo account details
  const j = await r.json();
  const ms = Date.now() - t0; // full wait: from the question to the last word
  const cost = j.usage?.cost;
  if (typeof cost !== "number" || !(cost > 0)) throw new Error("no cost in response");
  return { ms, text: String(j.choices?.[0]?.message?.content ?? ""), costUsd: cost, tokensIn: j.usage.prompt_tokens ?? null, tokensOut: j.usage.completion_tokens ?? null };
}

export async function usdPerEur() {
  const r = await fetch("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", { signal: AbortSignal.timeout(20000) });
  const m = r.ok && (await r.text()).match(/currency=['"]USD['"]\s+rate=['"]([\d.]+)['"]/);
  if (!m) throw new Error("no ECB rate");
  return Number(m[1]);
}
