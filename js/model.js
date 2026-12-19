// Turns the person's answers into ranked careers, deadlines and next steps. No page code here.
import { simulate, startWindow, horizonFor, takeHomeMonthly } from './money.js';
import { PLANS, AVOID } from './careers.js';
import { skillFit, blend } from './match.js';

export const usd = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');

export const personOf = s => ({
  savings: s.savings, bills: s.bills, otherIncome: s.otherIncome, currentPay: s.currentPay,
  layoffMonth: Math.round(s.layoffMonth), benefit: s.benefit, benefitMonths: Math.round(s.benefitMonths),
  healthCost: s.healthCost, stateRate: s.stateRate / 100,
});

export function planFor(c, s) {
  const p = PLANS[c.code];
  const plan = { trainMonths: p.trainMonths, cost: p.cost, searchMonths: p.searchMonths,
    startPay: Math.round((c.startPay[s.state] ?? c.startPay['United States']) * (p.payFactor ?? 1)), ...s.edits[c.code] };
  plan.trainMonths = Math.round(plan.trainMonths); plan.searchMonths = Math.round(plan.searchMonths);
  return plan;
}

export function exposureNote(c, data) {
  const d = c.exposure - data.csr.exposure;
  return d < -.15 ? 'Less exposed to AI than your job now' : d > .15 ? 'More exposed to AI than your job now' : 'About as exposed to AI as your job now';
}

// Every career, best match first. Ones the person wants to avoid go last and are never "top".
export function allCareers(data, s) {
  const person = personOf(s);
  const list = data.careers.map(c => {
    const skill = skillFit(c, data.csr.skills, s.strengths), t = s.ai?.[c.code], plan = planFor(c, s);
    return {
      c, code: c.code, name: PLANS[c.code].name, how: PLANS[c.code].how, plan,
      fit: blend(skill.score, t?.score), gaps: skill.gaps, task: t ? c.tasks[t.best] : undefined,
      avoided: PLANS[c.code].avoid.filter(a => s.avoid.includes(a)).map(a => AVOID[a]),
      w: startWindow(person, plan),
    };
  }).sort((a, b) => !!a.avoided.length - !!b.avoided.length || b.fit - a.fit);
  list.forEach((x, i) => { x.top = i < 3 && !x.avoided.length; });
  return list;
}

// The careers being compared: the person's own picks, or the three best matches.
export function picks(list, s) {
  const open = list.filter(x => !x.avoided.length);
  return s.picked ? open.filter(x => s.picked.includes(x.code)) : open.filter(x => x.top);
}

export function run(x, s, start = s.start) {
  const person = personOf(s), last = (x.w.startBy ?? x.w.bestStart) - 1;
  const delay = { now: 0, last, later: person.layoffMonth }[start];
  return { delay, r: simulate(person, x.plan, delay, horizonFor(x.plan, delay)) };
}

export const verb = x => (x.plan.trainMonths ? 'start training' : 'start applying');

export function deadline({ plan, w }) {
  if (w.noRush) return { tone: 'ok', text: 'Savings give you time' };
  if (w.startBy) return { tone: 'date', text: `${plan.trainMonths ? 'Start' : 'Apply'} by month ${w.startBy}` };
  return { tone: 'stop', text: w.payCovers ? `${usd(Math.ceil(w.bestGap / 10) * 10)} short` : 'Pay is below your bills' };
}

export function deadlineNote(x, s) {
  const { w } = x, act = verb(x), months = Math.round(s.layoffMonth);
  const end = months ? `If your pay stopped after month ${months}` : 'With no paycheck now';
  if (!w.payCovers) return 'Starting pay would not cover your bills, so no start date works without lower bills or other income.';
  if (w.noRush) return w.startFrom > 1
    ? `Your savings cannot cover the course fee until month ${w.startFrom}. From then on you could ${act} in any month of the next two years.`
    : `${end}, you could wait two years or more to ${act} and not run out.`;
  if (!w.startBy) return `${end}, every start month runs out of money. Month ${w.bestStart} comes closest and still needs ${usd(w.bestGap)} more.`;
  return w.startFrom > 1
    ? `${end}, ${act} between months ${w.startFrom} and ${w.startBy}. Earlier, your savings cannot cover the course fee.`
    : `${end}, month ${w.startBy} is the last month you could ${act} without running out.`;
}

// Latest workable start first, then pay that covers the bills, then the smallest shortfall.
export const best = list => [...list].sort((a, b) =>
  (b.w.startBy ?? 0) - (a.w.startBy ?? 0) || b.w.payCovers - a.w.payCovers || a.w.bestGap - b.w.bestGap)[0];

const JOB_CENTER = { url: 'https://www.careeronestop.org/LocalHelp/AmericanJobCenters/find-american-job-centers.aspx', label: 'Find your nearest American Job Center' };
const APPRENTICE = { url: 'https://www.apprenticeship.gov/apprenticeship-job-finder', label: 'Search apprenticeships' };
export const lower = name => name.replace(/^[A-Z](?=[a-z])/, l => l.toLowerCase());

// One thing to do this week for the chosen career. It never sends someone to fund training
// for a job whose starting pay would not cover their bills.
export function weekStep(x, list, s) {
  const name = lower(x.name);
  if (!x.w.payCovers) {
    const other = best(list.filter(y => !y.avoided.length && y.w.startBy));
    if (other) return { text: `Do not pay for ${name} training yet: starting pay would not cover your bills. Look at ${lower(other.name)}, which does work with your numbers.`, choose: other };
    const short = s.bills - s.otherIncome - takeHomeMonthly(x.plan.startPay, s.stateRate / 100);
    return { text: `Do not pay for training yet. List your monthly bills and find ${usd(Math.ceil(short))} a month you could cut or cover another way. No career here pays enough without that.`, link: JOB_CENTER };
  }
  if (x.code === '47-2111.00') return { text: 'Look up one electrician apprenticeship near you and write down when it takes applications.', link: APPRENTICE };
  if (!x.w.startBy) return { text: `Ask whether federal job training money (WIOA) or other aid could cover the ${usd(x.w.bestGap)} you are short for ${name}.`, link: JOB_CENTER };
  if (x.plan.cost === 0) return { text: `Find one open ${name} job near you and write down what it asks for.`, link: JOB_CENTER };
  return { text: `Ask whether federal job training money (WIOA) could pay the ${usd(x.plan.cost)} for ${name} training, and which programs near you qualify.`, link: JOB_CENTER };
}
