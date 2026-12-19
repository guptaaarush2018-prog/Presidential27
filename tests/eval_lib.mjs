// Scoring for the AI matching check. No model here, so it can be unit tested.

// Reads a CSV file as rows of cells. Quoted cells may hold commas, quotes and line breaks.
export function parseCsv(text) {
  const rows = [[]]; let cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const endCell = () => { rows.at(-1).push(cell.trim()); cell = ''; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch !== '"') cell += ch; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (ch === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (ch === ',') endCell();
    else if (ch === '\n') { endCell(); rows.push([]); }
    else cell += ch;
  }
  if (quoted) throw new Error('A quote mark is opened but never closed.');
  endCell();
  return rows.filter(r => r.some(Boolean));
}

// Turns the team's sheet into labelled rows, or a list of problems to fix. names: career name -> code.
export function readLabels(csv, names) {
  const [head = [], ...body] = parseCsv(csv), col = head.map(h => h.toLowerCase());
  const problems = ['text', 'rater1', 'rater2', 'final'].filter(c => !col.includes(c)).map(c => `The "${c}" column is missing.`);
  if (problems.length) return { rows: [], problems };
  const codes = new Map([...Object.entries(names).map(([n, c]) => [n.toLowerCase(), c]), ['none', 'none']]), seen = new Set(), rows = [];
  body.forEach((cells, i) => {
    const get = c => cells[col.indexOf(c)] ?? '', where = `Row ${i + 2}`, text = get('text');
    const label = c => {
      const v = get(c); if (!v) return null;
      if (!codes.has(v.toLowerCase())) { problems.push(`${where}: "${v}" in ${c} is not one of the careers or "none".`); return null; }
      return codes.get(v.toLowerCase());
    };
    const a = label('rater1'), b = label('rater2'), f = label('final');
    if (!text) problems.push(`${where}: there is no description.`);
    else if (seen.has(text.toLowerCase())) problems.push(`${where}: this description appears twice.`);
    seen.add(text.toLowerCase());
    if (!get('rater1') || !get('rater2')) problems.push(`${where}: both raters need to choose.`);
    else if (a && b && a !== b && !get('final')) problems.push(`${where}: the raters disagree, so agree on one answer and put it in "final".`);
    else if (a && a === b && f && f !== a) problems.push(`${where}: "final" does not match what both raters chose.`);
    rows.push({ text, a, b, want: f ?? a });
  });
  return { rows, problems };
}

// Place of the right answer. Ties count against it, so a method gets no credit for finding nothing.
export const rankOf = (scores, want) => Object.entries(scores).filter(([k, v]) => k === want || v >= scores[want]).length;

// Cohen's kappa: how often two raters agree, beyond what luck would give. 1 is perfect and 0 is luck.
export function kappa(pairs) {
  const n = pairs.length, share = (i, k) => pairs.filter(p => p[i] === k).length / n;
  const seen = pairs.filter(([a, b]) => a === b).length / n;
  const luck = [...new Set(pairs.flat())].reduce((s, k) => s + share(0, k) * share(1, k), 0);
  return luck === 1 ? 1 : (seen - luck) / (1 - luck);
}

// Wilson 95% range for hits out of n.
export function range95(hits, n) {
  const z = 1.96, p = hits / n, d = 1 + z * z / n, mid = p + z * z / (2 * n), half = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [Math.max(0, (mid - half) / d), Math.min(1, (mid + half) / d)];
}

// Exact two-sided sign test (McNemar): the chance of a split at least this uneven if both methods were equally good.
export function signTest(wins, losses) {
  const n = wins + losses; let c = 1, sum = 0;
  for (let i = 0; i <= Math.min(wins, losses); i++) { sum += c; c = c * (n - i) / (i + 1); }
  return Math.min(1, 2 * sum / 2 ** n);
}

// The comparison method: plain word matching on the same official tasks the AI sees.
// Each career's tasks become one bag of words, rare words count more, and endings are trimmed.
const STOP = new Set('a an and are as at be been but by can do for from had has have he her his i if in into is it its like me my not of on or our out she so such that the their them they this to up use used using was we were when with you your'.split(' '));
export const words = text => (text.toLowerCase().match(/[a-z]+/g) ?? []).filter(w => w.length > 1 && !STOP.has(w))
  .map(w => w.replace(/(?:ies|y)$/, 'i').replace(/(?:ing|ed|es|s)$/, (end, at) => (at > 2 ? '' : end)).replace(/e$/, ''));
export function keywordScorer(careers) {
  const docs = careers.map(c => ({ code: c.code, count: tally(words(c.tasks.join(' '))) }));
  const weight = w => Math.log((docs.length + 1) / (docs.filter(d => d.count.has(w)).length + 1)) + 1;
  const vector = count => new Map([...count].map(([w, n]) => [w, (1 + Math.log(n)) * weight(w)]));
  const size = v => Math.hypot(...v.values());
  const ready = docs.map(d => { const v = vector(d.count); return { code: d.code, v, size: size(v) }; });
  return text => {
    const q = vector(tally(words(text))), qs = size(q) || 1;
    return Object.fromEntries(ready.map(d => [d.code, [...q].reduce((s, [w, x]) => s + x * (d.v.get(w) ?? 0), 0) / (qs * d.size)]));
  };
}
function tally(list) { const m = new Map(); for (const w of list) m.set(w, (m.get(w) ?? 0) + 1); return m; }
