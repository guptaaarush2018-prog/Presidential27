import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WORRIES, applies, applyChanges, testPlan, breakingPoint, smallestCut, planStart } from '../js/whatif.js';
import { startWindow } from '../js/money.js';
import { clean, rebase, load, save, clear, monthKey, KEY } from '../js/store.js';
import { allCareers, chosenCareer, monthDate, monthShort, breakText, run, personOf } from '../js/model.js';

const data = JSON.parse(readFileSync(new URL('../data/data.json', import.meta.url)));
const person = { savings: 10000, bills: 2000, otherIncome: 0, layoffMonth: 4, currentPay: 40000, stateRate: 0, benefit: 1000, benefitMonths: 3, healthCost: 100 };
const plan = { trainMonths: 4, cost: 1000, searchMonths: 2, startPay: 40000 };

test('each worry changes only what it should', () => {
  const only = (id, v) => {
    const t = applyChanges(person, plan, { [id]: v });
    const changed = {};
    for (const [a, b] of [[person, t.person], [plan, t.plan]]) for (const k in a) if (a[k] !== b[k]) changed[k] = b[k];
    return changed;
  };
  assert.deepEqual(only('sooner', 1), { layoffMonth: 1 });
  assert.deepEqual(only('search', 3), { searchMonths: 5 });
  assert.deepEqual(only('train', 3), { trainMonths: 7 });
  assert.deepEqual(only('pay', 15), { startPay: 34000 });
  assert.deepEqual(only('nobenefit', 0), { benefitMonths: 0 });
  assert.deepEqual(only('bills', 300), { bills: 2300 });
  assert.deepEqual(only('surprise', 1500), { savings: 8500 });
  assert.deepEqual(only('sooner', 9), {}); // a "sooner" layoff can never be later
  assert.deepEqual(applyChanges(person, { ...plan, trainMonths: 0 }, { train: 3 }).plan.trainMonths, 0);
  assert.deepEqual(applyChanges(person, plan, {}, { cut: 200, extra: 100, aid: 5000 }), {
    person: { ...person, bills: 1800, otherIncome: 100 }, plan: { ...plan, cost: 0 },
  });
});

test('combined worries match a hand-worked example', () => {
  // No benefits, pay stops after month 1, bills $2,300, savings $8,500. Start now: 4 months training, 5 searching.
  const t = applyChanges(person, plan, { sooner: 1, search: 3, bills: 300, surprise: 1500, nobenefit: 0 });
  const oldPay = (40000 - (1240 + 11500 * .12) - 40000 * .0765) / 12;
  // Month 1: paid, with the $1,000 fee. Months 2 to 9: $2,400 out each month, nothing in. Month 10: new job.
  const low = 8500 + oldPay - 2300 - 1000 - 8 * 2400;
  const r = testPlan(t.person, t.plan, 0);
  assert.equal(r.holds, false);
  assert.ok(Math.abs(r.gap + low) < .01, `${r.gap} vs ${-low}`);
});

test('a plan whose new pay cannot cover the bills never holds', () => {
  const t = testPlan({ ...person, savings: 1e7, bills: 4000 }, plan, 0);
  assert.equal(t.holds, false);
  assert.ok(t.monthlyShort > 0 && t.gap === 0);
});

test('worries that cannot happen are hidden', () => {
  assert.equal(applies('sooner', { ...person, layoffMonth: 0 }, plan), false);
  assert.equal(applies('train', person, { ...plan, trainMonths: 0 }), false);
  assert.equal(applies('nobenefit', { ...person, benefitMonths: 0 }, plan), false);
  assert.ok(WORRIES.every(w => applies(w.id, person, plan)));
});

test('the breaking point holds and the next step fails, over random plans', () => {
  let seed = 7;
  const rand = n => (seed = (seed * 48271) % 2147483647) % n;
  let checked = 0;
  for (let i = 0; i < 300; i++) {
    const p = { savings: rand(40000), bills: 1000 + rand(3000), otherIncome: rand(800), layoffMonth: rand(13), currentPay: 30000 + rand(40000),
      stateRate: rand(6) / 100, benefit: rand(2000), benefitMonths: rand(7), healthCost: rand(400) };
    const c = { trainMonths: rand(12), cost: rand(8000), searchMonths: rand(6), startPay: 25000 + rand(50000) };
    const delay = rand(10);
    for (const w of WORRIES.filter(y => applies(y.id, p, c))) {
      const at = v => { const t = applyChanges(p, c, { [w.id]: v }); return testPlan(t.person, t.plan, delay).holds; };
      const b = breakingPoint(p, c, delay, w.id);
      if (b.value === null) {
        assert.equal(testPlan(p, c, delay).holds, false, `${w.id} plan ${i}`);
        continue;
      }
      assert.ok(at(b.value), `${w.id} holds at ${b.value}, plan ${i}`);
      // "sooner" and "nobenefit" get worse as the value falls; the rest as it rises.
      const worse = ['sooner', 'nobenefit'].includes(w.id) ? b.value - b.step : b.value + b.step;
      if (!b.never) assert.equal(at(worse), false, `${w.id} fails at ${worse}, plan ${i}`);
      checked++;
    }
  }
  assert.ok(checked > 200, `only ${checked} breaking points checked`);
});

test('the suggested cut is the smallest that works', () => {
  const p = { ...person, savings: 0 };
  const cut = smallestCut(p, plan, 0);
  const holds = n => testPlan(applyChanges(p, plan, {}, { cut: n }).person, plan, 0).holds;
  assert.ok(cut > 0 && holds(cut) && !holds(cut - 10), `${cut}`);
});

test('the planned start is the pick, else the earliest month that works', () => {
  const w = startWindow(person, plan);
  assert.equal(planStart(w, null), w.startFrom);
  assert.equal(planStart(w, 3), 3);
  const s = clean(null), x = chosenCareer(allCareers(data, s), s);
  assert.equal(run(x, s, 'plan').delay, planStart(x.w, null) - 1);
  assert.ok(breakText('search', personOf(s), x.plan, run(x, s, 'plan').delay).length > 10);
});

test('months become real dates, across a year end', () => {
  const now = new Date(2026, 11, 18);
  assert.equal(monthDate(1, now), 'December 2026');
  assert.equal(monthDate(2, now), 'January 2027');
  assert.equal(monthDate(14, now), 'January 2028');
  assert.equal(monthShort(5, now), 'Apr 2027');
});

test('coming back in a later month moves dates forward', () => {
  const saved = over => ({ ...clean(null), sample: false, savedMonth: '2026-11', layoffMonth: 6, benefitMonths: 4, startMonth: 5, ...over });
  const s = rebase(saved({ worries: { sooner: 2 }, scenarios: [{ name: 'a', code: 'x', start: 4, changes: { sooner: 3 }, help: {} }] }), new Date(2027, 1, 3));
  assert.deepEqual([s.layoffMonth, s.benefitMonths, s.startMonth, s.worries.sooner, s.scenarios[0].start, s.scenarios[0].changes.sooner],
    [3, 4, 2, 0, 1, 0]);
  assert.equal(s.stale, true);
  assert.equal(s.savedMonth, '2027-02');
  // Laid off two months before coming back: two months of benefits are gone.
  const laid = rebase(saved({ layoffMonth: 1 }), new Date(2027, 1, 3));
  assert.deepEqual([laid.layoffMonth, laid.benefitMonths], [0, 2]);
  assert.equal(rebase(saved(), new Date(2026, 10, 30)).stale, false);
});

test('damaged saved data is cleaned', () => {
  const s = clean({ startMonth: 999, worries: { bills: -5, nope: 3, pay: 'x' }, on: ['bills', 'nope', 4], help: 7,
    scenarios: [null, 5, { name: 'n'.repeat(99), start: 'x', changes: { surprise: 1e12 } }, {}, {}, {}, {}],
    ownPlans: [{ when: 'a', then: 5 }, {}, 'x', ...Array(9).fill({ when: 'b' })], remember: 'yes', savedMonth: '2026-13', stale: 1 });
  assert.equal(s.startMonth, 25);
  assert.deepEqual(s.worries, { bills: 0 });
  assert.deepEqual(s.on, ['bills']);
  assert.deepEqual(s.help, {});
  assert.equal(s.scenarios.length, 4);
  assert.deepEqual(s.scenarios[0], { name: 'n'.repeat(40), code: '', start: 1, changes: { surprise: 10000000 }, help: {} });
  assert.equal(s.ownPlans.length, 5);
  assert.deepEqual(s.ownPlans[0], { when: 'a', then: '' });
  assert.deepEqual([s.remember, s.savedMonth, s.stale], [false, null, false]);
});

test('answers stay on the device only when asked, and clearing removes both copies', () => {
  const box = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
  globalThis.sessionStorage = box(); globalThis.localStorage = box();
  const s = { ...clean(null), savings: 42 };
  assert.ok(save(s));
  assert.equal(localStorage.getItem(KEY), null);
  save(Object.assign(s, { remember: true }));
  assert.equal(s.savedMonth, monthKey());
  sessionStorage = box(); // a new tab
  assert.equal(load().savings, 42);
  clear();
  assert.equal(localStorage.getItem(KEY), null);
  assert.equal(load().savings, clean(null).savings);
  // Turned off in another tab: this tab keeps its answers but must not write them back.
  sessionStorage.setItem(KEY, JSON.stringify(s));
  assert.equal(load().remember, false);
  delete globalThis.sessionStorage; delete globalThis.localStorage;
});
