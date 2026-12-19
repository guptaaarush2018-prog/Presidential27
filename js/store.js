// The person's answers. Kept in this browser tab, so the pages can share them.
// A second copy stays on the device only when the person asks us to remember it.
import { WORRIES, HELP } from './whatif.js';
import { LATEST_START } from './money.js';

export const KEY = 'switch-planner';

export const DEFAULTS = {
  state: 'United States', currentPay: 40000, savings: 6000, bills: 2500, otherIncome: 0,
  layoffMonth: 6, benefit: 1200, benefitMonths: 4, healthCost: 150, stateRate: 0,
  strengths: [], avoid: [], about: '', ai: null, edits: {}, picked: null, chosen: null, start: 'now', sample: true,
  startMonth: null, worries: {}, on: [], help: {}, scenarios: [], ownPlans: [],
  remember: false, savedMonth: null, stale: false,
};
export const MAX_SCENARIOS = 4, MAX_OWN_PLANS = 5;
export const LIMITS = {
  currentPay: 500000, savings: 10000000, bills: 100000, otherIncome: 100000,
  layoffMonth: 18, benefit: 100000, benefitMonths: 12, healthCost: 100000, stateRate: 15,
};
export const EDIT_LIMITS = { trainMonths: 60, cost: 200000, searchMonths: 24, startPay: 500000 };

const clamp = (v, max) => Math.min(Math.max(0, v), max);
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const strings = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
const list = v => (Array.isArray(v) ? v.filter(isObject) : []);
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const month = v => (Number.isFinite(v) ? Math.min(Math.max(1, Math.round(v)), LATEST_START + 1) : null);
const WORRY_LIMITS = Object.fromEntries(WORRIES.map(w => [w.id, w.max]));
// Keeps only the known number fields, each within its limit.
const numbers = (v, limits) => Object.fromEntries(Object.entries(limits)
  .filter(([k]) => Number.isFinite(v?.[k])).map(([k, max]) => [k, clamp(Math.round(v[k]), max)]));

// Stored text can be stale or edited, so every value is checked before a page uses it.
export function clean(raw) {
  const s = structuredClone(DEFAULTS);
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
  s.startMonth = month(raw.startMonth);
  s.worries = numbers(raw.worries, WORRY_LIMITS);
  s.on = strings(raw.on).filter(id => id in WORRY_LIMITS);
  s.help = numbers(raw.help, HELP);
  s.scenarios = list(raw.scenarios).slice(0, MAX_SCENARIOS).map(x => ({
    name: text(x.name, 40), code: text(x.code, 20), start: month(x.start) ?? 1,
    changes: numbers(x.changes, WORRY_LIMITS), help: numbers(x.help, HELP),
  }));
  s.ownPlans = list(raw.ownPlans).map(x => ({ when: text(x.when, 120), then: text(x.then, 120) }))
    .filter(x => x.when || x.then).slice(0, MAX_OWN_PLANS);
  s.remember = raw.remember === true;
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(raw.savedMonth)) s.savedMonth = raw.savedMonth;
  s.stale = raw.stale === true;
  return s;
}

export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

// Saved months count from the month they were saved in. In a later month, move them all closer.
export function rebase(s, now = new Date()) {
  const [y, m] = (s.savedMonth ?? monthKey(now)).split('-').map(Number);
  const passed = (now.getFullYear() - y) * 12 + now.getMonth() + 1 - m;
  if (passed <= 0) return s;
  const closer = (v, least) => Math.max(least, v - passed);
  if (!s.sample) {
    s.benefitMonths = Math.max(0, s.benefitMonths - Math.max(0, passed - s.layoffMonth)); // some were used up
    s.layoffMonth = closer(s.layoffMonth, 0);
    s.stale = true;
  }
  if (s.startMonth) s.startMonth = closer(s.startMonth, 1);
  if ('sooner' in s.worries) s.worries.sooner = closer(s.worries.sooner, 0);
  for (const x of s.scenarios) {
    x.start = closer(x.start, 1);
    if ('sooner' in x.changes) x.changes.sooner = closer(x.changes.sooner, 0);
  }
  s.savedMonth = monthKey(now);
  return s;
}

const read = store => { try { return JSON.parse(globalThis[store].getItem(KEY)); } catch { return null; } };
export function load(now = new Date()) {
  const kept = read('localStorage');
  const s = clean(kept ?? read('sessionStorage'));
  s.remember = kept !== null && s.remember; // another tab may have turned it off
  return rebase(s, now);
}
// Returns false when the browser blocks storage, so a page can say answers will not carry over.
export function save(s) {
  s.savedMonth = monthKey();
  try {
    const value = JSON.stringify(s);
    sessionStorage.setItem(KEY, value);
    if (s.remember) localStorage.setItem(KEY, value); else localStorage.removeItem(KEY);
    return true;
  } catch { return false; }
}
export function clear() {
  for (const store of ['sessionStorage', 'localStorage']) {
    try { globalThis[store].removeItem(KEY); } catch { /* nothing was stored */ }
  }
}
