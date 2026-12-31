export function median(list) {
  const a = [...list].sort((x, y) => x - y);
  if (!a.length) return null;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

const mid = (list, key) => { const m = median(list.map((j) => j[key]).filter((v) => v != null)); return m == null ? null : Math.round(m); };

// jobs -> one row per model and task: median cost, pass by majority. Fewer than 2 good samples = no result.
export function aggregate(jobs) {
  const groups = new Map();
  for (const j of jobs) {
    const k = `${j.model_id}|${j.task_id}`;
    if (!groups.has(k)) groups.set(k, { model_id: j.model_id, task_id: j.task_id, ok: [] });
    if (j.status === "done") groups.get(k).ok.push(j);
  }
  return [...groups.values()].map(({ model_id, task_id, ok }) => {
    const enough = ok.length >= 2;
    return {
      model_id, task_id, samples: ok.length,
      cost_eur: enough ? median(ok.map((j) => j.cost_eur)) : null,
      ms: enough ? mid(ok, "ms") : null,
      tokens_out: enough ? mid(ok, "tokens_out") : null,
      passed: enough ? (ok.filter((j) => j.passed).length * 2 > ok.length ? 1 : 0) : null,
    };
  });
}

// Sum of the lowest passing price per task. Null when any task has no passing model.
export function indexOf(results, taskIds) {
  let sum = 0;
  for (const t of taskIds) {
    const c = results.filter((r) => r.task_id === t && r.passed === 1 && r.cost_eur != null).map((r) => r.cost_eur);
    if (!c.length) return null;
    sum += Math.min(...c);
  }
  return sum;
}
