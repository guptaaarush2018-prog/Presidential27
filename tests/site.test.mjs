// Checks that the data files agree with each other and that the page keeps its security promises.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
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
const pages = readdirSync(new URL('..', import.meta.url)).filter(f => f.endsWith('.html'));
const scripts = readdirSync(new URL('../js', import.meta.url), { recursive: true }).filter(f => f.endsWith('.js'));

test('there are eight pages and each links to all of them', () => {
  assert.equal(pages.length, 8);
  for (const f of pages) for (const other of pages) assert.ok(read(f).includes(`href="${other}"`), `${f} -> ${other}`);
});
test('every page only runs its own code', () => {
  for (const f of pages) {
    const html = read(f), policy = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
    assert.match(policy, /default-src 'none'; script-src 'self'/, f);
    assert.doesNotMatch(policy, /unsafe-inline|'unsafe-eval'/, f);
    assert.doesNotMatch(html, /\sstyle="/, f); // the policy blocks inline styles, so they would silently vanish
  }
  for (const f of scripts) {
    const code = read(`js/${f}`);
    for (const [, url] of code.matchAll(/(?:import\(|from )'([^']+)'/g)) assert.ok(url.startsWith('.'), `${f}: ${url}`);
    assert.doesNotMatch(code, /\sstyle="/, f);
  }
});
test('every id a page script asks for is on its page', () => {
  const pageOf = { home: 'index' };
  for (const f of scripts.filter(f => f.startsWith('pages'))) {
    const name = f.slice(6, -3), html = read(`${pageOf[name] ?? name}.html`);
    for (const [, id] of read(`js/${f}`).matchAll(/\$\('([A-Za-z]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), `${f}: ${id}`);
  }
});
test('the help note is the same on all five pages, and only starts hidden where a script shows it', () => {
  const note = f => read(f).match(/<section id="help"[^]*?<\/section>/)?.[0];
  const always = note('sources.html');
  for (const word of ['211', '988', '911']) assert.ok(always.includes(word), word);
  for (const f of ['careers', 'compare', 'whatif', 'plan']) {
    assert.equal(note(`${f}.html`).replace(' hidden', ''), always, f);
    assert.match(note(`${f}.html`), /^<section id="help" class="panel help" hidden/, f);
    assert.match(read(`js/pages/${f}.js`), /\$\('help'\)\.hidden = /, f);
  }
  assert.doesNotMatch(always, / hidden/);
});
test('every number box has a limit', () => {
  for (const f of pages) for (const [tag] of read(f).matchAll(/<input[^>]+type="number"[^>]*>/g)) assert.match(tag, /max="\d+"/, tag);
});
