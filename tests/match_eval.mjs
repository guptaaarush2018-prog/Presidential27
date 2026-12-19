// Checks the AI matcher against simpler methods.
//   npm run eval         22 sentences written alongside the tool, so a sanity check and not proof
//   npm run eval:check   looks for mistakes in tests/blind/descriptions.csv without showing any AI answers
//   npm run eval:blind   the real test, on other people's words. See tests/blind/README.md
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { MODEL, MODEL_OPTIONS, textFit, decodeVectors, skillFit, blend } from '../js/match.js';
import { PLANS } from '../js/careers.js';
import { readLabels, rankOf, kappa, range95, signTest, keywordScorer } from './eval_lib.mjs';
import { cases } from './sample_cases.mjs';

const blind = process.argv.includes('--blind'), check = process.argv.includes('--check');
const here = f => new URL(f, import.meta.url), FILE = here('blind/descriptions.csv');
const stop = message => { console.error(message); process.exit(1); };
const name = code => PLANS[code]?.name ?? 'none';

let rows = cases.map(([text, want]) => ({ text, want })), hash;
if (blind || check) {
  if (!existsSync(FILE)) stop('Put your sheet at tests/blind/descriptions.csv first. tests/blind/README.md explains how.');
  const csv = readFileSync(FILE, 'utf8'), read = readLabels(csv, Object.fromEntries(Object.entries(PLANS).map(([c, p]) => [p.name, c])));
  if (read.problems.length) stop(`Fix these first:\n- ${read.problems.join('\n- ')}`);
  if (!read.rows.length) stop('The sheet has no descriptions yet.');
  rows = read.rows; hash = createHash('sha256').update(csv).digest('hex').slice(0, 12);
  if (check) {
    const fits = rows.filter(r => r.want !== 'none').length;
    console.log(`Ready. ${rows.length} descriptions, ${fits} with a fitting career and ${rows.length - fits} marked none. Sheet ID ${hash}.`);
    process.exit();
  }
}
const scored = rows.filter(r => r.want !== 'none'), n = scored.length;
if (!n) stop('No description has a fitting career, so there is nothing to score.');

const data = JSON.parse(readFileSync(here('../data/data.json')));
const vectors = Object.fromEntries(Object.entries(JSON.parse(readFileSync(here('../data/vectors.json')))).map(([k, v]) => [k, decodeVectors(v)]));
const { pipeline } = await import('@huggingface/transformers');
const embed = await pipeline('feature-extraction', MODEL, MODEL_OPTIONS);
const keywords = keywordScorer(data.careers);
const skills = Object.fromEntries(data.careers.map(c => [c.code, skillFit(c, data.csr.skills).score]));

for (const r of scored) {
  const v = (await embed(r.text, { pooling: 'mean', normalize: true })).data;
  const ai = Object.fromEntries(data.careers.map(c => [c.code, textFit(v, vectors[c.code]).score]));
  r.scores = { ai, keywords: keywords(r.text), skills, site: Object.fromEntries(data.careers.map(c => [c.code, blend(skills[c.code], ai[c.code])])) };
  r.rank = Object.fromEntries(Object.entries(r.scores).map(([k, s]) => [k, rankOf(s, r.want)]));
}
const METHODS = { ai: 'AI on the description', keywords: 'Keyword matching on the description', skills: 'Job skills only, no description', site: 'What the site shows (skills and AI)' };
const hits = (m, k) => scored.filter(r => r.rank[m] <= k).length, pct = x => `${Math.round(x * 100)}%`;
const cell = h => { const [lo, hi] = range95(h, n); return `${h} of ${n} (${pct(h / n)}, range ${pct(lo)} to ${pct(hi)})`; };
const wins = scored.filter(r => r.rank.ai === 1 && r.rank.keywords > 1).length, losses = scored.filter(r => r.rank.ai > 1 && r.rank.keywords === 1).length, p = signTest(wins, losses);
const top = s => Object.entries(s).sort((a, b) => b[1] - a[1])[0][0], quote = t => t.replace(/\s+/g, ' ').replace(/\|/g, '/');

const out = [`# ${blind ? 'Blind' : 'Sample'} test of the AI matching`, ''];
if (blind) {
  const pairs = rows.map(r => [r.a, r.b]), same = pairs.filter(([a, b]) => a === b).length;
  out.push(`Run ${new Date().toLocaleDateString('en-US', { dateStyle: 'long' })} on sheet ${hash}. ${rows.length} descriptions, ${rows.length - n} of them marked "none" and not scored.`, '',
    `The two raters chose the same answer for ${same} of ${rows.length} (${pct(same / rows.length)}, kappa ${kappa(pairs).toFixed(2)}).`, '');
  if (n < 30) out.push(`**Only ${n} descriptions were scored, so treat this as an early look.**`, '');
} else out.push('These sentences were written alongside the tool, so this is a sanity check and not proof.', '');
out.push('| Method | Right career first | Right career in top three |', '|---|---|---|', ...Object.keys(METHODS).map(m => `| ${METHODS[m]} | ${cell(hits(m, 1))} | ${cell(hits(m, 3))} |`),
  `| Guessing | ${pct(1 / data.careers.length)} on average | ${pct(3 / data.careers.length)} on average |`, '',
  'The range shows where the true rate could plausibly be, with 95% confidence. Ties count as misses.', '',
  `**AI against keywords, right career first:** the AI alone was right on ${wins}, keywords alone on ${losses}. ${
    wins + losses === 0 ? 'They did equally well.' : p < .05 ? `The difference is unlikely to be luck (p = ${p < .001 ? 'less than 0.001' : p.toFixed(3)}).` : `A gap this size could be luck (p = ${p.toFixed(2)}), so do not claim one is better.`}`, '',
  '## What the AI missed', '');
const missed = scored.filter(r => r.rank.ai > 1);
out.push(...missed.length ? ['| Description | Right career | AI chose | Right career came |', '|---|---|---|---|', ...missed.map(r => `| ${quote(r.text)} | ${name(r.want)} | ${name(top(r.scores.ai))} | ${r.rank.ai} of ${data.careers.length} |`)] : ['Nothing.']);
console.log(out.join('\n'));
if (blind) {
  writeFileSync(here('blind/results.md'), out.join('\n') + '\n');
  console.log('\nSaved to tests/blind/results.md. It quotes the missed descriptions, so check that none names a person before you share it.');
}
