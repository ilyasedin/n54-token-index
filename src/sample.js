// Shown until the first real run is finished. Always marked "sample": true.
const names = ["A", "B", "C", "D", "E"].map((x) => ({ id: `sample/${x.toLowerCase()}`, name: `Model ${x}` }));
const cost = { translate: [18, 11, 14, 22, 9], summarise: [41, 27, 34, 52, 22], contract: [96, 74, 81, 118, 60], code: [39, 29, 33, 56, 25], invoice: [24, 15, 19, 30, 12] };
const fails = { translate: [4], summarise: [], contract: [1, 4], code: [1, 4], invoice: [4] };
export function sample() {
  const results = Object.entries(cost).flatMap(([task_id, row]) => row.map((c, i) => ({ model_id: names[i].id, task_id, cost_eur: c / 1e4, passed: fails[task_id].includes(i) ? 0 : 1, samples: 3, ms: [2100, 3400, 5200, 1600, 8100][i], tokens_out: [180, 420, 900, 150, 1600][i] })));
  const history = [249, 236, 241, 222, 215, 221, 202, 198, 181, 189, 174, 162].map((v, i) => ({ finished_at: new Date(Date.UTC(2026, 9, 15 + 7 * i)).toISOString(), index_eur: v / 1e4, basket: "sample" }));
  return { sample: true, models: names, results, history };
}
