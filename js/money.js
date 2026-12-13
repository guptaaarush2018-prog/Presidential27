// All money math lives here. No AI touches these numbers.
// 2026 federal figures, single filer, standard deduction.
const STANDARD_DEDUCTION = 16100;
const BRACKETS = [[12400, .10], [50400, .12], [105700, .22], [201775, .24], [256225, .32], [640600, .35], [Infinity, .37]];
const SOCIAL_SECURITY = .062, SS_WAGE_BASE = 184500, MEDICARE = .0145;

export const NO_WAGE_TAX = ['Alaska', 'Florida', 'Nevada', 'New Hampshire', 'South Dakota', 'Tennessee', 'Texas', 'Washington', 'Wyoming'];

export function federalTax(gross) {
  let left = Math.max(0, gross - STANDARD_DEDUCTION), low = 0, tax = 0;
  for (const [top, rate] of BRACKETS) {
    const slice = Math.min(left, top - low);
    if (slice <= 0) break;
    tax += slice * rate; left -= slice; low = top;
  }
  return tax;
}

export function takeHomeMonthly(gross, stateRate = 0) {
  const payroll = Math.min(gross, SS_WAGE_BASE) * SOCIAL_SECURITY + gross * MEDICARE;
  return (gross - federalTax(gross) - payroll - gross * stateRate) / 12;
}

// Walks month by month. Month 1 starts today.
// p: savings, bills, otherIncome, layoffMonth (last month of current pay), currentPay (annual),
//    stateRate, benefit (monthly unemployment), benefitMonths, healthCost
// c: trainMonths, cost (after aid), searchMonths, startPay (annual)
// startDelay: months to wait before training begins
export function simulate(p, c, startDelay = 0, horizon = 36) {
  const oldPay = takeHomeMonthly(p.currentPay, p.stateRate);
  const newPay = takeHomeMonthly(c.startPay, p.stateRate);
  const trainEnd = startDelay + c.trainMonths;
  const ready = trainEnd + c.searchMonths; // new job begins the month after this
  let balance = p.savings, benefitsUsed = 0;
  const months = [];
  for (let m = 1; m <= horizon; m++) {
    const inNewJob = m > ready;
    const inOldJob = !inNewJob && m <= p.layoffMonth;
    const jobless = !inNewJob && !inOldJob;
    let income = p.otherIncome, spend = p.bills;
    if (inNewJob) income += newPay;
    if (inOldJob) income += oldPay;
    if (jobless) {
      spend += p.healthCost;
      if (benefitsUsed < p.benefitMonths) { income += p.benefit; benefitsUsed++; }
    }
    if (m === startDelay + 1) spend += c.cost;
    balance += income - spend;
    const phase = inNewJob ? 'job' : m <= startDelay ? 'wait' : m <= trainEnd ? 'train' : 'search';
    months.push({ m, balance, income, spend, phase, jobless });
  }
  const low = months.reduce((a, b) => (b.balance < a.balance ? b : a));
  const out = months.find(x => x.balance < -0.005);
  return {
    months, newPay, oldPay, ready,
    runOut: out ? out.m : null,
    gap: Math.max(0, -low.balance),
    lowest: low.balance, lowestMonth: low.m,
    joblessMonths: months.filter(x => x.jobless).length,
    monthlyAfter: newPay + p.otherIncome - p.bills,
  };
}
