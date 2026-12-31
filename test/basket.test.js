import test from "node:test";
import assert from "node:assert/strict";
import { CASES, shelfCode, TASKS } from "../src/tasks.js";
import { aggregate, indexOf, median } from "../src/aggregate.js";
import { views } from "../src/api.js";
import { sample } from "../src/sample.js";

const check = (id, t) => TASKS.find((x) => x.id === id).check(t);
const contract = { client_last_notice_date: "2029-10-03", max_monthly_fee_january_2028: 2846, total_fees_2027: 28500, credit_october_2027: 412.5, liability_flood_october_2027: 33000, liability_lost_key_october_2027: 50000 };
const invoice = { wrong_line: 3, correct_line_amount: 936, correct_discount: 194.7, correct_vat_21: 792.6, correct_total_including_vat: 5043.9, correct_amount_due: 4043.9, overcharged: 31.04, pay_by: "2027-03-31" };
const cents = (x) => Math.round(x * 100 + 1e-7) / 100;

test("contract answers follow from the clauses", () => {
  assert.equal(new Date(Date.UTC(2030, 0, 31) - 120 * 864e5).toISOString().slice(0, 10), contract.client_last_notice_date);
  const oct = 2400 + 350;
  assert.equal(2400 * 104 / 100 + 350, contract.max_monthly_fee_january_2028);
  assert.equal(5 * 2400 + 6 * oct, contract.total_fees_2027);
  assert.equal(oct * Math.min((5 - 1) * 5, 15) / 100, contract.credit_october_2027);
  assert.equal(Math.min(50000, 12 * oct), contract.liability_flood_october_2027);
});
test("invoice: printed figures carry exactly one mistake", () => {
  const calc = (line3) => { const goods = 2268 + 690 + line3, disc = cents(goods * 0.05), net = cents(goods - disc + 75), vat = cents(net * 0.21), total = cents(net + vat + 450 + 27); return { disc, net, vat, total }; };
  assert.equal(12 * 189, 2268); assert.equal(20 * 34.5, 690); assert.equal(25 * 18, 450); assert.equal(cents(15 * 62.4), 936);
  assert.deepEqual(calc(963), { disc: 196.05, net: 3799.95, vat: 797.99, total: 5074.94 });
  const r = calc(936);
  assert.deepEqual([r.disc, r.vat, r.total, cents(r.total - 1000), cents(5074.94 - r.total)], [194.7, 792.6, 5043.9, 4043.9, 31.04]);
});
test("json tasks", () => {
  for (const [id, good] of [["contract", contract], ["invoice", invoice]]) {
    assert.ok(check(id, "```json\n" + JSON.stringify(good) + "\n```"));
    for (const k in good) assert.ok(!check(id, JSON.stringify({ ...good, [k]: 7 })), k);
    assert.ok(!check(id, "sorry"));
  }
});
test("code pattern", () => {
  const n = "(?!13(?!\\d))", s120 = "(?:[1-9]\\d?|1[01]\\d|120)";
  assert.ok(check("code", `/^(?:A${n}(?:[1-9]|[1-5]\\d|60)(?:\\/L[1-9])?|[B-G]${n}${s120}(?:\\/L[1-9])?|H${n}${s120}\\/L[1-9])$/`));
  assert.ok(!check("code", `/^[A-H]${s120}(?:\\/L[1-9])?$/`)); assert.ok(!check("code", "/(/"));
  const prompt = TASKS.find((x) => x.id === "code").prompt; assert.ok(prompt.includes("B7, A60/L2, H120/L9"));
  assert.ok(shelfCode("B", "7", "") && shelfCode("A", "60", "/L2") && shelfCode("H", "120", "/L9"));
  assert.ok(!shelfCode("A", "61", "") && !shelfCode("H", "5", "") && !shelfCode("C", "013", "") && !shelfCode("B", "13", "/L1"));
  assert.ok(CASES.length > 1000 && CASES.some((c) => c[1]));
});
test("translation and summary", () => {
  const ok = "Subject: Delivery of order 48213 delayed\n\nDear Ms Verhoeven,\nUnfortunately your order 48213 cannot be delivered on Tuesday 9 March. Our supplier has a packaging problem with twelve of the forty desk chairs. The new date is Friday, March 19th, between 8 and 12. We can deliver the other twenty-eight on 9 March; let us know by Thursday 4 March. We will take 150 euros off the invoice.\nKind regards,\nPieter Claes\nCustomer Service, Noordlicht Kantoor";
  assert.ok(check("translate", ok)); assert.ok(!check("translate", ok.replace("19th", "18th"))); assert.ok(!check("translate", ok + " Met vriendelijke groeten"));
  const s = "Energy use fell 12% year on year. Spending was €84,000 against a €90,000 budget. There were three safety incidents, none serious. Decision needed: approve €15,000 to turn the archive room into three small call rooms before month end.";
  assert.ok(check("summarise", s)); assert.ok(!check("summarise", s + " word".repeat(80)));
});
test("aggregation", () => {
  assert.equal(median([3, 1, 2]), 2);
  const j = (model_id, cost_eur, passed, status = "done") => ({ model_id, task_id: "t", cost_eur, passed, status });
  const r = aggregate([j("a", 1, 0), j("a", 1, 0), j("a", 1, 1), j("b", 5, 1), j("b", 7, 1), j("b", 6, 0), j("c", 0.1, 1), j("c", null, null, "error"), j("c", null, null, "error")]);
  assert.deepEqual(r.map((x) => [x.cost_eur, x.passed]), [[1, 0], [6, 1], [null, null]]);
  assert.equal(indexOf(r, ["t"]), 6); assert.equal(indexOf(r, ["t", "missing"]), null);
});
test("sample index matches its own table", () => {
  const d = sample(); assert.equal(views(d)["/v1/index"].index, 16.2);
  assert.ok(Math.abs(indexOf(d.results, TASKS.map((t) => t.id)) - d.history.at(-1).index_eur) < 1e-9);
});
test("a new basket does not compare with the old one", () => {
  const d = sample(); d.history.at(-1).basket = "new"; assert.equal(views(d)["/v1/index"].previous, null);
});
