// The basket. Inputs are fixed: changing one breaks comparison with older runs, so bump BASKET.
// Every check is plain code. No AI model judges another. All companies and people are invented.
export const BASKET = "2027-2";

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

const CONTRACT = `CLEANING SERVICES between Brightwater Cleaning BV ("Supplier") and Oakfield Design NV ("Client")

PART A. GENERAL CONDITIONS
A1. If the parts of this contract conflict, Part C (Amendment) prevails over Part B (Special Conditions), and Part B prevails over Part A. A clause that is not changed stays in force.
A2. The contract starts on 1 February 2027 and has an initial term of 24 months. It then renews for periods of 12 months, unless a party gives written notice no later than 90 days before the last day of the current term.
A3. The fee is due per calendar month. All amounts exclude VAT.
A4. The Supplier may raise the fee once per calendar year, on 1 January, by no more than 5 percent. The first increase is possible on 1 January 2028.
A5. For each missed visit the Client receives a credit of 5 percent of the monthly fee that applies in that month, up to 20 percent of that fee per month.
A6. The Supplier's liability is limited to 10,000 euros per event. No limit applies to wilful misconduct or personal injury.
A7. A party may end the contract if the other party commits a material breach and does not repair it within 21 days of written notice.
A8. The Supplier reports a lost key on the same day.
A9. Belgian law applies. The courts of Leuven have jurisdiction.

PART B. SPECIAL CONDITIONS
B1. The initial term is 36 months.
B2. The notice period in A2 is 120 days for both parties.
B3. The fee is 2,400 euros per month for floors 1 and 2.
B4. The yearly increase in A4 is limited to 4 percent.
B5. The monthly maximum of the credits in A5 is 15 percent.
B6. The limit in A6 is replaced by twelve times the monthly fee that applies on the day of the event.

PART C. AMENDMENT No. 1, signed 14 May 2027
C1. From 1 July 2027 the Supplier also cleans floor 3 for an extra 350 euros per month. This extra amount is part of the monthly fee.
C2. The extra amount for floor 3 may not be raised before 1 January 2029.
C3. For notice given by the Supplier, the period is 100 days. Nothing changes for the Client.
C4. The first missed visit in a calendar month gives no credit.
C5. The limit in B6 does not apply to loss caused by a lost key.`;

const INVOICE = `NOORDLICHT KANTOOR                        INVOICE
Kade 14, 2000 Antwerpen                   No. NK-2027-0318
Bill to: Oakfield Design NV               Date 05/02/2027 (dd/mm/yyyy)
Your ref: PO 7741

Line  Description                 Qty   Unit price     Amount   VAT
1     Desk chair Fjord             12       189.00   2,268.00   21%
2     Desk lamp Lumi               20        34.50     690.00   21%
3     Monitor arm Flex             15        62.40     963.00   21%
4     Book "Healthy at your desk"  25        18.00     450.00    6%
5     Delivery                      1        75.00      75.00   21%
      Discount 5% on lines 1 to 3                    -196.05   21%

Net at 21%                                           3,799.95
Net at 6%                                              450.00
VAT 21%                                                797.99
VAT 6%                                                  27.00
Total including VAT                                  5,074.94
Deposit already paid                                -1,000.00
AMOUNT DUE EUR                                       4,074.94

Payment: no later than the last day of the month that follows the month of the invoice date.`;

// The rules of the code task, written once in plain code. The model's pattern must agree on every case.
export function shelfCode(aisle, shelf, level) {
  if (!/^[A-H]$/.test(aisle) || !/^[1-9]\d{0,2}$/.test(shelf) || !(level === "" || /^\/L[1-9]$/.test(level))) return false;
  const n = Number(shelf);
  return n <= (aisle === "A" ? 60 : 120) && n !== 13 && !(aisle === "H" && level === "");
}
export const CASES = ["A", "B", "G", "H", "I", "a", ""].flatMap((a) =>
  ["", "0", "1", "01", "9", "10", "12", "13", "14", "59", "60", "61", "70", "99", "100", "109", "113", "119", "120", "121", "130", "200", "1000"].flatMap((n) =>
    ["", "/L1", "/L9", "/L0", "/L10", "/1", "/L", " "].map((l) => [a + n + l, shelfCode(a, n, l)])));

const near = (a, b) => typeof a === "number" && Math.abs(a - b) < 0.005;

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
    prompt: `Read this contract and answer in JSON only, with exactly these keys. Dates are YYYY-MM-DD, amounts are numbers in euros without VAT.
client_last_notice_date: the last day on which the Client can give notice to stop the contract at the end of the initial term
max_monthly_fee_january_2028: the highest monthly fee the Supplier may charge in January 2028
total_fees_2027: all monthly fees for the calendar year 2027 together, before credits
credit_october_2027: the credit for October 2027 if the Supplier misses five visits in that month
liability_flood_october_2027: what the Supplier must pay at most for one flood in October 2027 that it caused by simple carelessness, with 50,000 euros of damage to furniture
liability_lost_key_october_2027: the same, for a break-in with a key the Supplier lost, with 50,000 euros of loss\n\n${CONTRACT}`,
    check(t) {
      const j = parseJson(t);
      return !!j && same(j.client_last_notice_date, "2029-10-03") && near(j.max_monthly_fee_january_2028, 2846) && near(j.total_fees_2027, 28500) &&
        near(j.credit_october_2027, 412.5) && near(j.liability_flood_october_2027, 33000) && near(j.liability_lost_key_october_2027, 50000);
    },
  },
  {
    // Workers cannot safely execute code written by a model. A pattern can be tested without executing code.
    id: "code", name: "Write a code pattern",
    prompt: `Write one JavaScript regular expression that matches a whole shelf code and nothing else. The rules:
1. A code is an aisle letter A to H, then a shelf number, then optionally a level.
2. The shelf number is 1 to 120, without leading zeros. In aisle A it is 1 to 60.
3. Shelf number 13 does not exist in any aisle.
4. A level is written as /L followed by one digit 1 to 9.
5. In aisle H the level is required.
Valid: B7, A60/L2, H120/L9. Not valid: A61, H5, C013, B13/L1.
Reply with the pattern only, in the form /pattern/ without flags.`,
    check(t) {
      const s = t.replace(/```\w*/g, "").trim();
      const m = s.match(/^\/(.{1,400})\/$/);
      if (!m) return false;
      try {
        const r = new RegExp(m[1]);
        return CASES.every(([code, ok]) => r.test(code) === ok);
      } catch { return false; }
    },
  },
  {
    id: "invoice", name: "Check an invoice",
    prompt: `This invoice contains one wrong line amount. The mistake runs through to the discount, the VAT and the totals. Quantities, unit prices and percentages are right. Work out the correct figures, rounded to cents. Answer in JSON only, with exactly these keys: wrong_line (number), correct_line_amount (number), correct_discount (number, positive), correct_vat_21 (number), correct_total_including_vat (number), correct_amount_due (number), overcharged (number), pay_by (YYYY-MM-DD).\n\n${INVOICE}`,
    check(t) {
      const j = parseJson(t);
      return !!j && near(j.wrong_line, 3) && near(j.correct_line_amount, 936) && near(j.correct_discount, 194.7) && near(j.correct_vat_21, 792.6) &&
        near(j.correct_total_including_vat, 5043.9) && near(j.correct_amount_due, 4043.9) && near(j.overcharged, 31.04) && same(j.pay_by, "2027-03-31");
    },
  },
];
