import { $, link, start } from '../page.js';
import { save } from '../store.js';
import { allCareers, picks, best, run, deadline, deadlineNote, weekStep, usd, verb, personOf } from '../model.js';
import { LATEST_START, simulate } from '../money.js';
import { drawChart, monthTable, PHASE } from '../chart.js';

start((data, s) => {
  const render = () => {
    const list = allCareers(data, s), open = list.filter(x => !x.avoided.length);
    $('empty').hidden = open.length > 0; $('plan').hidden = !open.length;
    if (!open.length) return;
    const compared = picks(list, s);
    const x = open.find(y => y.code === s.chosen) ?? best(compared.length ? compared : open);
    $('career').innerHTML = open.map(y => `<option value="${y.code}">${y.name}</option>`).join('');
    $('career').value = x.code;

    const d = deadline(x);
    $('sign').className = `sign big ${d.tone}`; $('sign').textContent = d.text;
    $('note').textContent = deadlineNote(x, s);

    // One square per start month: does savings stay at zero or above until the first new paycheck?
    const person = personOf(s), { plan } = x;
    $('stripTitle').textContent = `Which months can you ${verb(x)}?`;
    $('strip').innerHTML = Array.from({ length: LATEST_START + 1 }, (_, delay) => {
      const r = simulate(person, plan, delay, delay + plan.trainMonths + plan.searchMonths + 1);
      const ok = x.w.payCovers && r.runOut === null, last = x.w.startBy === delay + 1 && !x.w.noRush;
      const say = `Month ${delay + 1}: ${ok ? 'works' : x.w.payCovers ? `short ${usd(r.gap)}` : 'pay is below your bills'}`;
      return `<li class="${ok ? 'yes' : 'no'}${last ? ' last' : ''}" title="${say}"><span aria-hidden="true">${delay + 1}</span><span class="sr">${say}</span></li>`;
    }).join('');

    const step = weekStep(x, list, s);
    $('step').textContent = step.text;
    $('stepLink').innerHTML = step.link ? link(step.link.url, step.link.label)
      : `<button type="button" data-choose="${step.choose.code}">Show the ${step.choose.name} plan</button>`;

    const { delay, r } = run(x, s, x.w.startBy ? 'last' : 'now');
    $('chartTitle').textContent = `Savings left if you ${verb(x)} in month ${delay + 1}`;
    drawChart($('chart'), [{ name: x.name, months: r.months }], s.savings);
    $('legend').innerHTML = [...new Set(r.months.map(m => m.phase))].map(p => `<li><i class="key ${p}"></i>${PHASE[p]}</li>`).join('');
    $('months').innerHTML = monthTable(r.months);
  };
  const choose = code => { s.chosen = code; save(s); render(); };
  $('career').addEventListener('change', e => choose(e.target.value));
  $('stepLink').addEventListener('click', e => { const b = e.target.closest('[data-choose]'); if (b) { choose(b.dataset.choose); $('career').focus(); } });
  $('print').addEventListener('click', () => print());
  addEventListener('resize', render);
  render();
});
