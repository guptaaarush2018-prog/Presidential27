// "What if" math: worries change the numbers, then the usual month-by-month math runs. No page code here.
import { simulate, takeHomeMonthly, LATEST_START } from './money.js';

// start: the value a card begins with. max: the largest value its box takes.
// "sooner" is the last month with current pay, and "nobenefit" is how many months of benefits arrive.
export const WORRIES = [
  { id: 'sooner', title: 'The layoff comes sooner', start: 1, max: 18 },
  { id: 'search', title: 'Finding a job takes longer', label: 'Extra months', start: 3, max: 36 },
  { id: 'train', title: 'Training takes longer', label: 'Extra months', start: 3, max: 36 },
  { id: 'pay', title: 'The new job pays less', label: 'Percent less', start: 15, max: 100 },
  { id: 'nobenefit', title: 'Unemployment benefits never come', label: 'Months of benefits you do get', start: 0, max: 12 },
  { id: 'bills', title: 'My bills go up', label: 'More each month ($)', start: 300, max: 100000 },
  { id: 'surprise', title: 'A surprise bill hits', label: 'Bill, paid right away ($)', start: 1500, max: 10000000 },
];
export const HELP = { cut: 100000, extra: 100000, aid: 200000 }; // largest value each box takes

export function applies(id, person, plan) {
  if (id === 'sooner') return person.layoffMonth > 1;
  if (id === 'train') return plan.trainMonths > 0;
  if (id === 'nobenefit') return person.benefit > 0 && person.benefitMonths > 0;
  return true;
}

// New copies of the person and the career plan, with the worries and the help applied.
export function applyChanges(person, plan, changes = {}, help = {}) {
  const p = { ...person }, c = { ...plan };
  const { sooner, search, train, pay, nobenefit, bills, surprise } = changes;
  if (sooner !== undefined) p.layoffMonth = Math.min(p.layoffMonth, sooner);
  if (search) c.searchMonths += search;
  if (train && c.trainMonths) c.trainMonths += train;
  if (pay) c.startPay = Math.round(c.startPay * (1 - pay / 100));
  if (nobenefit !== undefined) p.benefitMonths = Math.min(p.benefitMonths, nobenefit);
  if (bills) p.bills += bills;
  if (surprise) p.savings -= surprise;
  if (help.cut) p.bills = Math.max(0, p.bills - help.cut);
  if (help.extra) p.otherIncome += help.extra;
  if (help.aid) c.cost = Math.max(0, c.cost - help.aid);
  return { person: p, plan: c };
}

// Starting after `delay` months: does savings last until the first new paycheck, and does that pay cover the bills?
export function testPlan(person, plan, delay) {
  const r = simulate(person, plan, delay, delay + plan.trainMonths + plan.searchMonths + 1);
  const monthlyShort = Math.max(0, person.bills - person.otherIncome - takeHomeMonthly(plan.startPay, person.stateRate));
  return { holds: r.runOut === null && monthlyShort === 0, gap: r.gap, monthlyShort };
}

// The largest n from 0 to last where ok(n) is true and ok(n + 1) is not. -1 when even 0 fails.
// Small ranges are walked in order. Large ones only ever get worse as n grows, so they are halved.
function limit(ok, last) {
  if (!ok(0)) return -1;
  if (last <= 120) { let n = 0; while (n < last && ok(n + 1)) n++; return n; }
  if (ok(last)) return last;
  let lo = 0, hi = last;
  while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (ok(mid)) lo = mid; else hi = mid; }
  return lo;
}

// How far one worry can go before the plan stops working. `value` is the worst value that still works,
// null when the plan fails even without the worry. `never` means we found no value that breaks it.
export function breakingPoint(person, plan, delay, id) {
  const [size, last, at] = {
    sooner: [1, person.layoffMonth, n => person.layoffMonth - n],
    search: [1, 36, n => n],
    train: [1, 36, n => n],
    pay: [1, 100, n => n],
    nobenefit: [1, person.benefitMonths, n => person.benefitMonths - n],
    bills: [10, 10000, n => n * 10],
    surprise: [50, 200000, n => n * 50],
  }[id];
  const n = limit(k => {
    const t = applyChanges(person, plan, { [id]: at(k) });
    return testPlan(t.person, t.plan, delay).holds;
  }, last);
  return n < 0 ? { value: null, never: false, step: size } : { value: at(n), never: n === last, step: size };
}

// The smallest monthly cut to bills, to the next $10, that makes this work. null when no cut can.
export function smallestCut(person, plan, delay) {
  const works = n => { const t = applyChanges(person, plan, {}, { cut: n * 10 }); return testPlan(t.person, t.plan, delay).holds; };
  let lo = 0, hi = Math.ceil(person.bills / 10);
  if (works(0)) return 0;
  if (!works(hi)) return null;
  while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (works(mid)) hi = mid; else lo = mid; }
  return hi * 10;
}

// The start month being planned: the person's own pick, else the earliest month that works, else the closest one.
export const planStart = (w, chosen) => Math.min(chosen ?? w.startFrom ?? w.bestStart, LATEST_START + 1);
