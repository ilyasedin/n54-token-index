import test from "node:test";
import assert from "node:assert/strict";
import { TASKS } from "../src/tasks.js";
import { aggregate, indexOf, median } from "../src/aggregate.js";
import { views } from "../src/api.js";
import { sample } from "../src/sample.js";

const check = (id, t) => TASKS.find((x) => x.id === id).check(t);
const contract = { last_day_to_give_notice: "2028-11-02", max_monthly_fee_after_first_increase: 1924, max_service_credit_per_month: 370, days_to_repair_material_breach: 21, liability_cap_applies_to_personal_injury: false, client_can_end_early_without_cause: false };
const invoice = { invoice_number: "NK-2027-0318", invoice_date: "2027-02-05", due_date: "2027-03-07", purchase_order: "7741", subtotal: 2883, vat: 605.43, total: 3488.43, chairs_ordered: 12 };

test("expected answers follow from the inputs", () => {
  const plus = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
  assert.equal(plus("2029-01-31", -90), "2028-11-02");
  assert.equal(plus("2027-02-05", 30), "2027-03-07");
  assert.equal(1850 * 104 / 100, 1924); assert.equal(1850 * 20 / 100, 370);
  assert.equal(12 * 189 + 20 * 34.5 + 75 - 150, 2883); assert.equal(Math.round(2883 * 21) / 100, 605.43);
});
test("json tasks", () => {
  assert.ok(check("contract", "```json\n" + JSON.stringify(contract) + "\n```"));
  assert.ok(!check("contract", JSON.stringify({ ...contract, days_to_repair_material_breach: 30 })));
  assert.ok(check("invoice", JSON.stringify(invoice)));
  assert.ok(!check("invoice", JSON.stringify({ ...invoice, invoice_date: "2027-05-02" })));
  assert.ok(!check("invoice", "sorry"));
});
test("code pattern", () => {
  assert.ok(check("code", "/^[A-Z]{2}-\\d{4}-[A-HJ-NP-Z]$/"));
  assert.ok(check("code", "```js\n/^[A-Z]{2}-[0-9]{4}-(?![IO])[A-Z]$/\n```"));
  assert.ok(!check("code", "/[A-Z]{2}-\\d{4}-[A-Z]/")); assert.ok(!check("code", "/(/"));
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
