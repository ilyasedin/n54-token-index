// The basket. Inputs are fixed: changing one breaks comparison with older runs, so bump BASKET.
// Every check is plain code. No AI model judges another. All companies and people are invented.
export const BASKET = "2027-1";

const parseJson = (text) => {
  const m = text.match(/\{[\s\S]*\}/);
  try { return m ? JSON.parse(m[0]) : null; } catch { return null; }
};
const same = (a, b) => String(a ?? "").trim().toLowerCase() === String(b).toLowerCase();
const words = (t) => t.trim().split(/\s+/).filter(Boolean).length;

const DUTCH = `Onderwerp: Levering bestelling 48213 uitgesteld

Beste mevrouw Verhoeven,

Helaas moet ik u laten weten dat uw bestelling 48213 niet op dinsdag 9 maart geleverd kan worden. Onze leverancier heeft een probleem met de verpakking van twaalf van de veertig bureaustoelen. De nieuwe leverdatum is vrijdag 19 maart, tussen 8 en 12 uur.

De overige achtentwintig stoelen kunnen we wel op 9 maart leveren als u dat wenst. Laat het ons dan uiterlijk donderdag 4 maart weten. Voor het ongemak trekken we 150 euro af van de factuur.

Met vriendelijke groeten,
Pieter Claes
Klantendienst, Noordlicht Kantoor`;

const REPORT = `Quarterly facilities report, Harbour Street office

The office was open on 63 working days this quarter. Average attendance was 41 people a day, up from 34 in the previous quarter. Tuesday was the busiest day and Friday the quietest. On nine days all meeting rooms were booked by 10:00, and staff asked for more small rooms for calls.

Energy use fell by 12 percent compared with the same quarter last year. Most of the drop came from the new heating schedule, which turns the system down at 18:30 instead of 21:00. The solar panels were offline for eleven days because of a failed inverter. The installer replaced it under warranty at no cost.

There were three safety incidents. Two were minor trips on the back stairs, where the lighting was weak. New lamps were fitted in week seven and nothing has happened there since. The third was a small water leak in the server room. A sensor gave the alarm within four minutes and no equipment was damaged. The pipe above the room is old and the building owner has been asked to move it.

Spending was 84,000 euros against a budget of 90,000 euros. Cleaning cost more than planned because of the higher attendance, but the lower energy bill covered the difference. The coffee machine lease ends in June and two offers have been received.

For next quarter the team asks for one decision: approve 15,000 euros to turn the archive room into three small call rooms. The work would take two weeks and could start as soon as the paper archive has moved to the external store. If approval comes after the end of the month, the contractor's next free slot is in September.`;

const CONTRACT = `SERVICE AGREEMENT between Brightwater Cleaning BV ("Supplier") and Oakfield Design NV ("Client")

1. Term. This Agreement starts on 1 February 2027 and runs for an initial term of 24 months. It then renews automatically for successive periods of 12 months unless either party gives written notice at least 90 days before the end of the current term.
2. Fees. The Client pays 1,850 euros per month, excluding VAT. Invoices are payable within 30 days. The Supplier may raise the fee once per calendar year by no more than 4 percent, with 60 days' written notice.
3. Late payment. Late amounts bear interest at 8 percent per year. After 45 days of non-payment the Supplier may suspend the services.
4. Service. The Supplier cleans the premises on every working day before 08:00. If a visit is missed, the Client receives a credit of 5 percent of the monthly fee per missed visit, up to 20 percent per month.
5. Liability. Each party's total liability in a contract year is limited to 10,000 euros. This limit does not apply to wilful misconduct or personal injury.
6. Termination for cause. Either party may end this Agreement if the other commits a material breach and does not repair it within 21 days of written notice.
7. Keys. The Supplier reports a lost key on the same day and pays for replacing the locks.
8. Law. This Agreement is governed by Belgian law. The courts of Leuven have jurisdiction.`;

const INVOICE = `NOORDLICHT KANTOOR                    INVOICE
Kade 14, 2000 Antwerpen               No. NK-2027-0318
                                      Date 05/02/2027 (dd/mm/yyyy)
Bill to: Oakfield Design NV           Payment term: 30 days
Your ref: PO 7741

Description               Qty   Unit price     Amount
Desk chair Fjord           12       189.00   2,268.00
Desk lamp Lumi             20        34.50     690.00
Delivery                    1        75.00      75.00
Discount, late delivery                       -150.00

Subtotal                                     2,883.00
VAT 21%                                        605.43
TOTAL EUR                                    3,488.43`;

const VALID = ["AB-1234-X", "ZZ-0000-A", "QW-9071-K"];
const INVALID = ["ab-1234-X", "AB-123-X", "AB-12345-X", "ABC-1234-X", "AB1234X", "AB-1234-", " AB-1234-X", "AB-1234-XY", "AB-1234-I", "AB-1234-O"];

export const TASKS = [
  {
    id: "translate", name: "Translate an email",
    prompt: `Translate this Dutch email into natural English. Keep every name, number and date. Reply with the translation only.\n\n${DUTCH}`,
    check(t) {
      return [/48213/, /Verhoeven/, /Pieter Claes/, /Noordlicht/, /\b9(th)?\b.{0,8}March|March.{0,5}\b9/i, /\b19(th)?\b.{0,8}March|March.{0,5}\b19/i,
        /\b4(th)?\b.{0,8}March|March.{0,5}\b4\b/i, /150/, /twelve|\b12\b/i, /twenty-eight|\b28\b/i, /forty|\b40\b/i, /chairs/i, /supplier/i]
        .every((r) => r.test(t)) && !/\b(uw|niet|onze|leverdatum|stoelen|groeten|vrijdag|donderdag)\b/i.test(t);
    },
  },
  {
    id: "summarise", name: "Summarise a document",
    prompt: `Summarise this report for a busy manager in at most 90 words of plain text. Include: the change in energy use, spending against budget, the number of safety incidents, and the decision that is needed with its cost.\n\n${REPORT}`,
    check(t) {
      return words(t) <= 90 && words(t) >= 25 && [/12\s?(%|percent|per cent)/i, /84[,. ]?(000|k)/i, /90[,. ]?(000|k)/i, /15[,. ]?(000|k)/i, /three|\b3\b/i, /call rooms|small rooms|meeting rooms/i]
        .every((r) => r.test(t));
    },
  },
  {
    id: "contract", name: "Review a contract",
    prompt: `Read this contract from the Client's side and answer in JSON only, with exactly these keys:
last_day_to_give_notice (YYYY-MM-DD; the initial term ends on 31 January 2029, and notice must be given at least 90 days before that date),
max_monthly_fee_after_first_increase (number, euros excluding VAT),
max_service_credit_per_month (number, euros, at the starting fee),
days_to_repair_material_breach (number),
liability_cap_applies_to_personal_injury (true or false),
client_can_end_early_without_cause (true or false).\n\n${CONTRACT}`,
    check(t) {
      const j = parseJson(t);
      return !!j && same(j.last_day_to_give_notice, "2028-11-02") && Number(j.max_monthly_fee_after_first_increase) === 1924 &&
        Number(j.max_service_credit_per_month) === 370 && Number(j.days_to_repair_material_breach) === 21 &&
        same(j.liability_cap_applies_to_personal_injury, false) && same(j.client_can_end_early_without_cause, false);
    },
  },
  {
    // Workers cannot safely execute code written by a model. A pattern can be tested without executing code.
    id: "code", name: "Write a code pattern",
    prompt: `Write one JavaScript regular expression that matches a whole product code and nothing else. A code is: two capital letters A-Z, a hyphen, four digits, a hyphen, one capital letter A-Z that is not I or O. Example: AB-1234-X. Reply with the pattern only, in the form /pattern/ without flags.`,
    check(t) {
      const s = t.replace(/```\w*/g, "").trim();
      const m = s.match(/^\/(.{1,200})\/$/);
      if (!m) return false;
      try {
        const r = new RegExp(m[1]);
        return VALID.every((v) => r.test(v)) && !INVALID.some((v) => r.test(v));
      } catch { return false; }
    },
  },
  {
    id: "invoice", name: "Extract data from an invoice",
    prompt: `Extract data from this invoice. Answer in JSON only, with exactly these keys: invoice_number, invoice_date (YYYY-MM-DD), due_date (YYYY-MM-DD, invoice date plus the payment term), purchase_order (digits only), subtotal (number), vat (number), total (number), chairs_ordered (number).\n\n${INVOICE}`,
    check(t) {
      const j = parseJson(t);
      return !!j && same(j.invoice_number, "NK-2027-0318") && same(j.invoice_date, "2027-02-05") && same(j.due_date, "2027-03-07") &&
        same(j.purchase_order, "7741") && Number(j.subtotal) === 2883 && Number(j.vat) === 605.43 && Number(j.total) === 3488.43 && Number(j.chairs_ordered) === 12;
    },
  },
];
