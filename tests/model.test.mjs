import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clean, DEFAULTS } from '../js/store.js';
import { allCareers, picks, best, weekStep, run } from '../js/model.js';
const data = JSON.parse(readFileSync(new URL('../data/data.json', import.meta.url)));
const state = over => ({ ...clean(null), ...over });

test('stored answers are checked before use', () => {
  const s = clean({ savings: 1e12, bills: '<img>', picked: [1, 'a', 'b', 'c', 'd'], ai: { x: { score: 'hi' } }, edits: { x: { cost: -5 } } });
  assert.equal(s.savings, 10000000);
  assert.equal(s.bills, DEFAULTS.bills);
  assert.deepEqual(s.picked, ['a', 'b', 'c']);
  assert.equal(s.ai, null);
  assert.equal(s.edits.x.cost, 0);
});
test('the three best matches are compared until the person picks', () => {
  const s = state(), list = allCareers(data, s);
  assert.equal(list.length, 11);
  assert.deepEqual(picks(list, s), list.slice(0, 3));
  assert.equal(picks(list, state({ picked: [list[5].code] }))[0].code, list[5].code);
});
test('avoided careers are never compared', () => {
  const s = state({ avoid: ['blood'], picked: ['31-9097.00'] });
  assert.deepEqual(picks(allCareers(data, s), s), []);
});
test('no one is told to fund training for a job that cannot cover their bills', () => {
  for (const bills of [2500, 3200, 4000, 9000]) {
    const s = state({ bills }), list = allCareers(data, s);
    for (const x of list.filter(y => !y.w.payCovers)) {
      const step = weekStep(x, list, s);
      assert.match(step.text, /^Do not pay/, `${x.name} at ${bills}`);
      if (step.choose) assert.ok(step.choose.w.startBy);
    }
  }
});
test('the latest start runs without running out', () => {
  const s = state(), list = allCareers(data, s), x = best(list);
  assert.equal(run(x, s, 'last').r.runOut, null);
});
