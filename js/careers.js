// Training time and cost are the middle of up to three published programs, before aid. Job search is a BLS median for
// office workers. Every source is in TRAINING_SOURCES.md. Users replace them with a real program's quote. payFactor lowers pay for jobs that start as an apprentice.
export const PLANS = {
  '15-1232.00': { name: 'IT support specialist', trainMonths: 6, cost: 2593, searchMonths: 3, how: 'Entry IT certificate, often online', avoid: [] },
  '29-2052.00': { name: 'Pharmacy technician', trainMonths: 4, cost: 3695, searchMonths: 3, how: 'Short certificate or paid on-the-job training', avoid: ['hours'] },
  '31-9092.00': { name: 'Medical assistant', trainMonths: 12, cost: 5965, searchMonths: 3, how: 'Community college or career school certificate', avoid: ['blood'] },
  '47-2111.00': { name: 'Electrician (apprentice)', trainMonths: 0, cost: 222, searchMonths: 3, payFactor: .75, how: 'Paid apprenticeship, usually 4 to 5 years of earning while learning', avoid: ['physical'] },
  '41-3021.00': { name: 'Insurance sales agent', trainMonths: 1, cost: 243, searchMonths: 3, how: 'Pre-license course and state exam', avoid: ['commission'] },
  '29-2072.00': { name: 'Medical records specialist', trainMonths: 9, cost: 4658, searchMonths: 3, how: 'Medical coding certificate, often online', avoid: [] },
  '43-5031.00': { name: '911 dispatcher', trainMonths: 0, cost: 0, searchMonths: 3, how: 'Training is usually paid after you are hired', avoid: ['hours'] },
  '31-9097.00': { name: 'Phlebotomist', trainMonths: 3, cost: 1800, searchMonths: 3, how: 'Short certificate with clinic practice', avoid: ['blood'] },
  '23-2011.00': { name: 'Paralegal', trainMonths: 11, cost: 2970, searchMonths: 3, how: 'Certificate or associate degree', avoid: [] },
  '49-9021.00': { name: 'Heating and cooling technician', trainMonths: 12, cost: 4122, searchMonths: 3, how: 'Trade school certificate or apprenticeship', avoid: ['physical'] },
  '21-1093.00': { name: 'Social services assistant', trainMonths: 0, cost: 0, searchMonths: 3, how: 'Often on-the-job training; some employers want a degree', avoid: [] },
};
export const AVOID = { blood: 'Blood and needles', physical: 'Heavy or outdoor work', hours: 'Nights and weekends', commission: 'Pay based on sales' };
export const STRENGTHS = ['Active Listening', 'Speaking', 'Writing', 'Reading Comprehension', 'Mathematics', 'Critical Thinking', 'Troubleshooting', 'Persuasion', 'Time Management', 'Service Orientation'];
// Expected change in U.S. jobs, 2025 to 2035: BLS projections as grouped by O*NET OnLine, read December 19, 2026.
export const OUTLOOK = {
  '15-1232.00': 'shrink', '29-2052.00': 'faster', '31-9092.00': 'fastest', '47-2111.00': 'fastest', '41-3021.00': 'average', '29-2072.00': 'fastest',
  '43-5031.00': 'average', '31-9097.00': 'fastest', '23-2011.00': 'flat', '49-9021.00': 'fastest', '21-1093.00': 'fastest',
};
export const OUTLOOK_TEXT = {
  shrink: 'Expected to shrink', flat: 'Little or no change', average: 'Average growth (3% to 4%)',
  faster: 'Faster than average (5% to 6%)', fastest: 'Much faster than average (7% or more)',
};
