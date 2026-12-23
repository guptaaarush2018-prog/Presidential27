import { $, start } from '../page.js';
import { save } from '../store.js';
import { allCareers, picks, run, deadline, exposureNote, outlookText, usd, monthDate } from '../model.js';
import { drawChart, monthTable } from '../chart.js';

start((data, s) => {
  const render = () => {
    const rows = picks(allCareers(data, s), s).map(x => ({ x, ...run(x, s) }));
    $('empty').hidden = rows.length > 0; $('compare').hidden = !rows.length;
    for (const b of $('when').children) b.setAttribute('aria-pressed', b.dataset.start === s.start);
    if (!rows.length) return;
    $('help').hidden = !rows.some(({ x, r }) => r.gap || !x.w.payCovers);
    const line = (label, f) => `<tr><th scope="row">${label}</th>${rows.map(r => `<td>${f(r)}</td>`).join('')}</tr>`;
    $('table').innerHTML = `<thead><tr><td></td>${rows.map((r, i) => `<th scope="col"><i class="key s${i}"></i>${r.x.name}</th>`).join('')}</tr></thead><tbody>
      ${line('Start deadline', ({ x }) => { const d = deadline(x); return `<span class="sign ${d.tone}">${d.text}</span>`; })}
      ${line('Starting month shown', r => monthDate(r.delay + 1))}
      ${line('Training cost', ({ x }) => usd(x.plan.cost))}
      ${line('Months of training', ({ x }) => x.plan.trainMonths || 'Paid on the job')}
      ${line('Months with no paycheck', ({ r }) => r.joblessMonths)}
      ${line('Savings run out', ({ r }) => r.runOut ? monthDate(r.runOut) : 'No')}
      ${line('Extra money needed', ({ r }) => r.gap ? usd(r.gap) : 'None')}
      ${line('Starting pay, per year', ({ x }) => usd(x.plan.startPay))}
      ${line('Typical pay, national median', ({ x }) => usd(x.c.median))}
      ${line('Left each month after bills', ({ r }) => usd(r.monthlyAfter))}
      ${line('Match with your skills', ({ x }) => `${Math.round(x.fit * 100)}%`)}
      ${line('AI exposure', ({ x }) => exposureNote(x.c, data))}
      ${line('U.S. jobs, 2025 to 2035', ({ x }) => outlookText(x))}
    </tbody>`;
    $('legend').innerHTML = rows.map((r, i) => `<li><i class="key s${i}"></i>${r.x.name}</li>`).join('');
    drawChart($('chart'), rows.map(r => ({ name: r.x.name, months: r.r.months })), s.savings);
    $('months').innerHTML = rows.map(r => `<h3>${r.x.name}</h3>${monthTable(r.r.months)}`).join('');
  };
  $('when').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    s.start = b.dataset.start; save(s); render();
  });
  addEventListener('resize', render);
  render();
});
