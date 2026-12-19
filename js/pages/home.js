// The landing page preview: the planner's own deadline math on three numbers.
import { $, start } from '../page.js';
import { allCareers, deadline, deadlineNote, monthDate, monthShort, usd, verb } from '../model.js';
import { LATEST_START } from '../money.js';
import { save } from '../store.js';

start((data, s) => {
  const moved = new Set();
  let code = s.chosen ?? '15-1232.00';

  const road = $('road');
  road.append(...Array.from({ length: LATEST_START + 1 }, () => document.createElement('i')));

  const draw = () => {
    const list = allCareers(data, s), x = list.find(y => y.code === code) ?? list[0], { w } = x;
    $('savingsOut').textContent = usd(s.savings);
    $('billsOut').textContent = usd(s.bills);

    const what = x.plan.trainMonths ? 'start training' : 'start applying';
    $('signLabel').textContent = w.noRush ? 'No deadline in sight' : w.startBy ? `Last month to ${what}` : 'No start month works yet';
    $('signDate').textContent = w.noRush ? 'You have time' : w.startBy ? monthDate(w.startBy) : deadline(x).text;
    $('signNote').textContent = deadlineNote(x, s);
    const away = w.startBy - 1;
    $('exitTab').textContent = w.noRush ? '2 years or more' : !w.startBy ? 'Road closed'
      : away === 0 ? 'This month' : `${away} month${away === 1 ? '' : 's'} from now`;
    $('exitTab').classList.toggle('shut', !w.startBy && !w.noRush);

    [...road.children].forEach((cell, i) => {
      const m = i + 1, open = w.noRush ? m >= w.startFrom : w.startBy !== null && m >= w.startFrom && m <= w.startBy;
      cell.className = !w.noRush && m === w.startBy ? 'last' : open ? 'open' : 'closed';
    });

    const length = x.plan.trainMonths ? `${x.plan.trainMonths} months of training, ` : '';
    $('assume').textContent = `Assumes ${length}${usd(x.plan.cost)} in fees, a ${x.plan.searchMonths}-month job search, pay of ${usd(s.currentPay)} a year now, `
      + (s.layoffMonth ? `a layoff after ${monthDate(s.layoffMonth)}` : 'no paycheck now')
      + ` and unemployment benefits of ${usd(s.benefit)} a month. You can change all of it in the planner.`;
  };

  const options = allCareers(data, s);
  if (!options.some(x => x.code === code)) code = options[0].code;
  for (const x of [...options].sort((a, b) => a.name.localeCompare(b.name))) $('career').add(new Option(x.name, x.code, false, x.code === code));
  for (const id of ['savings', 'bills']) {
    const el = $(id);
    el.max = Math.max(+el.max, s[id]); el.step = s[id] % el.step ? 1 : el.step; el.value = s[id];
    el.addEventListener('input', () => { s[id] = el.valueAsNumber; moved.add(id); draw(); });
  }
  $('career').addEventListener('change', e => { code = e.target.value; moved.add('career'); draw(); });

  // Nothing is saved until the person asks to carry these numbers into the planner.
  $('use').addEventListener('click', () => {
    if (!moved.size) return;
    if (moved.has('career')) s.chosen = code;
    if (moved.has('savings') || moved.has('bills')) s.sample = false;
    if (moved.has('savings')) s.stale = false;
    save(s);
  });

  $('roadFrom').textContent = monthShort(1);
  $('roadTo').textContent = monthShort(LATEST_START + 1);
  draw();
});
