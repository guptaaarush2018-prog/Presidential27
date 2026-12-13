// Training time, cost and search time are OUR STARTING GUESSES, not published data.
// Users replace them with a real program's quote. payFactor lowers pay for jobs that start as an apprentice.
export const PLANS = {
  '15-1232.00': { name: 'IT support specialist', trainMonths: 4, cost: 600, searchMonths: 3, how: 'Entry IT certificate, often online', avoid: [] },
  '29-2052.00': { name: 'Pharmacy technician', trainMonths: 4, cost: 1500, searchMonths: 2, how: 'Short certificate or paid on-the-job training', avoid: ['hours'] },
  '31-9092.00': { name: 'Medical assistant', trainMonths: 9, cost: 6000, searchMonths: 2, how: 'Community college or career school certificate', avoid: ['blood'] },
  '47-2111.00': { name: 'Electrician (apprentice)', trainMonths: 0, cost: 300, searchMonths: 4, payFactor: .75, how: 'Paid apprenticeship, usually 4 to 5 years of earning while learning', avoid: ['physical'] },
  '41-3021.00': { name: 'Insurance sales agent', trainMonths: 2, cost: 500, searchMonths: 2, how: 'Pre-license course and state exam', avoid: ['commission'] },
  '29-2072.00': { name: 'Medical records specialist', trainMonths: 9, cost: 3500, searchMonths: 3, how: 'Medical coding certificate, often online', avoid: [] },
  '43-5031.00': { name: '911 dispatcher', trainMonths: 0, cost: 0, searchMonths: 4, how: 'Training is usually paid after you are hired', avoid: ['hours'] },
  '31-9097.00': { name: 'Phlebotomist', trainMonths: 3, cost: 1500, searchMonths: 2, how: 'Short certificate with clinic practice', avoid: ['blood'] },
  '23-2011.00': { name: 'Paralegal', trainMonths: 12, cost: 7000, searchMonths: 3, how: 'Certificate or associate degree', avoid: [] },
  '49-9021.00': { name: 'Heating and cooling technician', trainMonths: 8, cost: 6000, searchMonths: 2, how: 'Trade school certificate or apprenticeship', avoid: ['physical'] },
  '21-1093.00': { name: 'Social services assistant', trainMonths: 1, cost: 200, searchMonths: 3, how: 'Often on-the-job training; some employers want a degree', avoid: [] },
};
export const AVOID = { blood: 'Blood and needles', physical: 'Heavy or outdoor work', hours: 'Nights and weekends', commission: 'Pay based on sales' };
export const STRENGTHS = ['Active Listening', 'Speaking', 'Writing', 'Reading Comprehension', 'Mathematics', 'Critical Thinking', 'Troubleshooting', 'Persuasion', 'Time Management', 'Service Orientation'];
