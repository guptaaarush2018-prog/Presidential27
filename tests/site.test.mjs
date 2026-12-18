// Checks that the data files agree with each other and that the page keeps its security promises.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLANS, AVOID, STRENGTHS } from '../js/careers.js';
import { decodeVectors } from '../js/match.js';
import { NO_WAGE_TAX } from '../js/money.js';
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const data = JSON.parse(read('data/data.json')), vectors = JSON.parse(read('data/vectors.json'));
const codes = data.careers.map(c => c.code).sort();

test('every career has a plan and vectors', () => {
  assert.deepEqual(Object.keys(PLANS).sort(), codes);
  assert.deepEqual(Object.keys(vectors).sort(), codes);
});
test('every career has a believable wage in every state', () => {
  assert.equal(data.states.length, 51);
  for (const c of data.careers) for (const s of ['United States', ...data.states])
    assert.ok(c.startPay[s] > 15000 && c.startPay[s] < 200000, `${c.code} ${s}`);
});
test('each task has one unit-length vector, so the quoted task is the right one', () => {
  for (const c of data.careers) {
    const v = decodeVectors(vectors[c.code]);
    assert.equal(v.length, c.tasks.length, c.code);
    for (const x of v) assert.ok(Math.abs(Math.hypot(...x) - 1) < .05, c.code);
  }
});
test('names used in the code exist in the data', () => {
  for (const s of STRENGTHS) assert.ok(s in data.csr.skills, s);
  for (const s of NO_WAGE_TAX) assert.ok(data.states.includes(s), s);
  for (const p of Object.values(PLANS)) for (const a of p.avoid) assert.ok(a in AVOID, a);
});
test('the page only runs its own code', () => {
  const html = read('index.html'), app = read('js/app.js');
  const policy = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(policy, /default-src 'none'; script-src 'self' 'wasm-unsafe-eval';/);
  assert.doesNotMatch(policy, /unsafe-inline|'unsafe-eval'/);
  for (const [, url] of app.matchAll(/(?:import\(|from )'([^']+)'/g)) assert.ok(url.startsWith('.'), url);
  assert.doesNotMatch(html + app, /\sstyle="/); // the policy blocks inline styles, so they would silently vanish
});
test('every number box has a limit', () => {
  for (const [tag] of read('index.html').matchAll(/<input[^>]+type="number"[^>]*>/g)) assert.match(tag, /max="\d+"/, tag);
});
