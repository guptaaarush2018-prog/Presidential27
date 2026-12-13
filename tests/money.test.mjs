import test from 'node:test';
import assert from 'node:assert/strict';
import { federalTax, takeHomeMonthly, simulate } from '../js/money.js';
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
