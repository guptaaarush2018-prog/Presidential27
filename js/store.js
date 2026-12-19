// The person's answers. Kept in this browser tab only, so the pages can share them.
const KEY = 'switch-planner';

export const DEFAULTS = {
  state: 'United States', currentPay: 40000, savings: 6000, bills: 2500, otherIncome: 0,
  layoffMonth: 6, benefit: 1200, benefitMonths: 4, healthCost: 150, stateRate: 0,
  strengths: [], avoid: [], about: '', ai: null, edits: {}, picked: null, chosen: null, start: 'now', sample: true,
};
export const LIMITS = {
  currentPay: 500000, savings: 10000000, bills: 100000, otherIncome: 100000,
  layoffMonth: 18, benefit: 100000, benefitMonths: 12, healthCost: 100000, stateRate: 15,
};
export const EDIT_LIMITS = { trainMonths: 60, cost: 200000, searchMonths: 24, startPay: 500000 };

const clamp = (v, max) => Math.min(Math.max(0, v), max);
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const strings = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);

// Stored text can be stale or edited, so every value is checked before a page uses it.
export function clean(raw) {
  const s = { ...DEFAULTS, edits: {} };
  if (!isObject(raw)) return s;
  for (const [k, max] of Object.entries(LIMITS)) if (Number.isFinite(raw[k])) s[k] = clamp(raw[k], max);
  if (typeof raw.state === 'string') s.state = raw.state;
  if (typeof raw.about === 'string') s.about = raw.about.slice(0, 600);
  s.strengths = strings(raw.strengths); s.avoid = strings(raw.avoid);
  if (Array.isArray(raw.picked)) s.picked = strings(raw.picked).slice(0, 3);
  if (typeof raw.chosen === 'string') s.chosen = raw.chosen;
  if (['now', 'last', 'later'].includes(raw.start)) s.start = raw.start;
  s.sample = raw.sample !== false;
  if (isObject(raw.ai)) {
    const ai = Object.entries(raw.ai).filter(([, t]) => Number.isFinite(t?.score) && Number.isInteger(t?.best));
    if (ai.length) s.ai = Object.fromEntries(ai.map(([k, t]) => [k, { score: clamp(t.score, 1), best: t.best }]));
  }
  if (isObject(raw.edits)) for (const [code, e] of Object.entries(raw.edits)) {
    for (const [k, max] of Object.entries(EDIT_LIMITS)) if (Number.isFinite(e?.[k])) (s.edits[code] ??= {})[k] = clamp(e[k], max);
  }
  return s;
}

export function load() {
  try { return clean(JSON.parse(sessionStorage.getItem(KEY))); } catch { return clean(null); }
}
// Returns false when the browser blocks storage, so a page can say answers will not carry over.
export function save(s) {
  try { sessionStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}
export function clear() {
  try { sessionStorage.removeItem(KEY); } catch { /* nothing was stored */ }
}
