import test from 'node:test';
import assert from 'node:assert/strict';
import { federalTax, takeHomeMonthly, simulate, startWindow, horizonFor } from '../js/money.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < .01, `${a} vs ${b}`);
const person = { savings: 5000, bills: 2000, otherIncome: 0, layoffMonth: 0, currentPay: 40000, stateRate: 0, benefit: 0, benefitMonths: 0, healthCost: 0 };

test('federal tax, worked by hand', () => {
  near(federalTax(16100), 0);
  near(federalTax(40000), 1240 + 11500 * .12);            // 23,900 taxable
  near(federalTax(80000), 1240 + 38000 * .12 + 13500 * .22); // 63,900 taxable
});
test('take-home pay on $40,000', () => near(takeHomeMonthly(40000), (40000 - 2620 - 3060) / 12));
test('no income: $5,000 and $2,000 a month runs out in month 3', () => {
  const r = simulate(person, { trainMonths: 6, cost: 0, searchMonths: 2, startPay: 40000 });
  assert.equal(r.runOut, 3); near(r.gap, 11000); assert.equal(r.joblessMonths, 8);
});
test('training cost is paid in the first training month', () => {
  const r = simulate(person, { trainMonths: 6, cost: 3500, searchMonths: 2, startPay: 40000 });
  assert.equal(r.runOut, 1);
});
test('spending savings to exactly zero does not count as running out', () => {
  const r = simulate({ ...person, savings: 4000 }, { trainMonths: 2, cost: 0, searchMonths: 0, startPay: 40000 });
  assert.equal(r.runOut, null); near(r.lowest, 0);
});
test('unemployment benefits stop when they are used up', () => {
  const r = simulate({ ...person, benefit: 1000, benefitMonths: 2 }, { trainMonths: 4, cost: 0, searchMonths: 0, startPay: 40000 });
  assert.deepEqual(r.months.slice(0, 4).map(x => x.income), [1000, 1000, 0, 0]);
});
test('training before the layoff leaves fewer months without pay', () => {
  const p = { ...person, layoffMonth: 4 }, c = { trainMonths: 4, cost: 0, searchMonths: 2, startPay: 40000 };
  assert.equal(simulate(p, c, 0).joblessMonths, 2);
  assert.equal(simulate(p, c, 4).joblessMonths, 6);
});
test('a new job that does not cover the bills still runs out', () => {
  const r = simulate({ ...person, bills: 3500 }, { trainMonths: 0, cost: 0, searchMonths: 0, startPay: 40000 });
  assert.ok(r.monthlyAfter < 0); assert.ok(r.runOut > 1);
});

// $40,000 with no state tax takes home $2,860 a month, so bills of $2,000 leave $860.
const employed = { ...person, savings: 2000, layoffMonth: 6 };
test('start deadline, worked by hand', () => {
  // By month 6 savings are 2,000 + 6 x 860 = 7,160, which covers 3 months without pay.
  // 4 months of training + 2 of searching started after d months ends at d + 6, so d + 6 - 6 <= 3 gives d = 3, month 4.
  const w = startWindow(employed, { trainMonths: 4, cost: 0, searchMonths: 2, startPay: 40000 });
  assert.equal(w.startBy, 4); assert.equal(w.startFrom, 1);
});
test('a course fee bigger than savings means saving first', () => {
  // 3,500 fee: 2,000 + 860 - 3,500 < 0 in month 1, 2,000 + 1,720 - 3,500 > 0 in month 2.
  const w = startWindow(employed, { trainMonths: 1, cost: 3500, searchMonths: 1, startPay: 40000 });
  assert.equal(w.startFrom, 2);
});
test('no deadline when starting pay cannot cover the bills', () => {
  const w = startWindow({ ...employed, bills: 2800 }, { trainMonths: 0, cost: 0, searchMonths: 1, startPay: 30000 });
  assert.equal(w.payCovers, false); assert.equal(w.startBy, null);
});
test('no deadline when every start month falls short', () => {
  const w = startWindow({ ...employed, savings: 0, layoffMonth: 1 }, { trainMonths: 9, cost: 5000, searchMonths: 3, startPay: 40000 });
  assert.equal(w.startBy, null); assert.ok(w.bestGap > 0);
});
test('1,000 random plans: the deadline is safe, the next month is not, and no month between fails', () => {
  let seed = 7; const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
  let checked = 0;
  for (let i = 0; i < 1000; i++) {
    const p = { savings: rnd(20000), bills: 1500 + rnd(1500), otherIncome: rnd(800), layoffMonth: rnd(19), currentPay: 28000 + rnd(30000), stateRate: rnd(7) / 100, benefit: rnd(1800), benefitMonths: rnd(7), healthCost: rnd(400) };
    const c = { trainMonths: rnd(13), cost: rnd(8000), searchMonths: rnd(5), startPay: 30000 + rnd(35000) };
    const w = startWindow(p, c); if (!w.startBy) continue; checked++;
    const ok = m => simulate(p, c, m - 1, 90).runOut === null;
    for (let m = w.startFrom; m <= w.startBy; m++) assert.ok(ok(m), JSON.stringify({ p, c, w, m }));
    if (!w.noRush) assert.ok(!ok(w.startBy + 1));
  }
  assert.ok(checked > 200);
});
test('the months shown always reach the first new paycheck', () => {
  assert.equal(horizonFor({ trainMonths: 4, searchMonths: 3 }, 0), 36);
  assert.equal(horizonFor({ trainMonths: 12, searchMonths: 3 }, 24), 48); // first new paycheck is month 40
  assert.equal(horizonFor({ trainMonths: 33, searchMonths: 3 }, 0), 48);  // first new paycheck is month 37
});
test('long plans: the chart and the deadline agree on how much is missing', () => {
  const c = { trainMonths: 40, cost: 0, searchMonths: 2, startPay: 40000 }, w = startWindow(employed, c);
  const d = w.bestStart - 1, r = simulate(employed, c, d, horizonFor(c, d));
  assert.equal(w.startBy, null); near(r.gap, w.bestGap);
});
test('every month from startFrom to startBy is safe, even when an earlier month is too', () => {
  // Found by random testing: month 1 works, month 2 does not, and later months work again.
  const p = { savings: 10625, bills: 3336, otherIncome: 2185, layoffMonth: 10, currentPay: 5001, stateRate: .07, benefit: 2920, benefitMonths: 11, healthCost: 43 };
  const c = { trainMonths: 5, cost: 4142, searchMonths: 3, startPay: 81448 }, w = startWindow(p, c);
  assert.ok(w.startFrom > 2);
  for (let m = w.startFrom; m <= w.startBy; m++) assert.equal(simulate(p, c, m - 1, 90).runOut, null);
});
