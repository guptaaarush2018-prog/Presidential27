import { $, esc, link, start } from '../page.js';
import { save, MAX_OWN_PLANS } from '../store.js';
import { allCareers, chosenCareer, run, deadline, deadlineNote, caution, weekStep, usd, verb, personOf, monthDate, monthShort, activeWorries, worryValue, breakText, ACTIONS } from '../model.js';
import { applyChanges, testPlan, smallestCut, planStart } from '../whatif.js';
import { LATEST_START, simulate } from '../money.js';
import { drawChart, monthTable, PHASE } from '../chart.js';

start((data, s) => {
  const render = () => {
    const list = allCareers(data, s), open = list.filter(x => !x.avoided.length);
    $('empty').hidden = open.length > 0; $('plan').hidden = !open.length;
    if (!open.length) return;
    const x = chosenCareer(list, s);
    $('career').innerHTML = open.map(y => `<option value="${y.code}">${y.name}</option>`).join('');
    $('career').value = x.code;
    $('printCareer').textContent = `Career: ${x.name}. Printed ${monthDate(1)}.`;

    const d = deadline(x);
    $('sign').className = `sign big ${d.tone}`; $('sign').textContent = d.text;
    const risk = caution(x, data);
    $('note').textContent = deadlineNote(x, s) + (risk ? ` Before you pay for training: ${risk[0].toLowerCase()}${risk.slice(1)}.` : '');

    // One square per start month: does savings stay at zero or above until the first new paycheck?
    const person = personOf(s), { plan } = x, mine = planStart(x.w, s.startMonth);
    const focused = document.activeElement?.dataset.month;
    $('stripTitle').textContent = `Which months can you ${verb(x)}?`;
    $('strip').innerHTML = Array.from({ length: LATEST_START + 1 }, (_, delay) => {
      const r = simulate(person, plan, delay, delay + plan.trainMonths + plan.searchMonths + 1);
      const ok = x.w.payCovers && r.runOut === null, last = x.w.startBy === delay + 1 && !x.w.noRush;
      const say = `${monthDate(delay + 1)}: ${ok ? 'works' : x.w.payCovers ? `short ${usd(r.gap)}` : 'pay is below your bills'}${last ? ', the last month that works' : ''}`;
      const [name, year] = monthShort(delay + 1).split(' ');
      return `<li><button type="button" class="${ok ? 'yes' : 'no'}${last ? ' last' : ''}" data-month="${delay + 1}" aria-pressed="${mine === delay + 1}" aria-label="${say}" title="${say}">${name}<small>${year}</small></button></li>`;
    }).join('');

    if (focused) $('strip').querySelector(`[data-month="${focused}"]`)?.focus({ preventScroll: true });

    const step = weekStep(x, list, s);
    $('step').textContent = step.text;
    $('stepLink').innerHTML = step.link ? link(step.link.url, step.link.label)
      : `<button type="button" data-choose="${step.choose.code}">Show the ${step.choose.name} plan</button>`;

    const { delay, r } = run(x, s, 'plan');
    $('help').hidden = testPlan(person, plan, delay).holds;
    $('chartTitle').textContent = `Savings left if you ${verb(x)} in ${monthDate(delay + 1)}`;
    drawChart($('chart'), [{ name: x.name, months: r.months }], s.savings);
    $('legend').innerHTML = [...new Set(r.months.map(m => m.phase))].map(p => `<li><i class="key ${p}"></i>${PHASE[p]}</li>`).join('');
    $('months').innerHTML = monthTable(r.months);
    ifLines(x, person, delay);
    $('done').textContent = `Look at this again in ${monthDate(2)}, or sooner if something on this page happens.`;
  };

  // One line for each worry that would break the plan from the chosen start month.
  const ifLines = (x, person, delay) => {
    if (!testPlan(person, x.plan, delay).holds) {
      $('ifIntro').textContent = `Starting in ${monthDate(delay + 1)} runs short before anything goes wrong. ${x.w.startBy ? 'Pick a green month above, or see' : 'No month works yet, so first see'} what could help on the What if page.`;
      $('ifList').innerHTML = '';
      return;
    }
    const lines = activeWorries(person, x.plan).map(w => {
      const t = applyChanges(person, x.plan, { [w.id]: worryValue(w, person, s) });
      if (testPlan(t.person, t.plan, delay).holds) return '';
      const cut = smallestCut(t.person, t.plan, delay);
      return `<li><strong>${w.title}.</strong> ${breakText(w.id, person, x.plan, delay)} ${ACTIONS[w.id]}${cut ? ` Cutting ${usd(cut)} a month from your bills would cover it.` : ''}</li>`;
    }).filter(Boolean);
    $('ifIntro').textContent = lines.length ? `Your plan to ${verb(x)} in ${monthDate(delay + 1)} would need a change if one of these happened.`
      : `Your plan to ${verb(x)} in ${monthDate(delay + 1)} holds up against every worry we test.`;
    $('ifList').innerHTML = lines.join('');
  };

  // The person's own "If... I will..." pairs. The boxes are the source, so typing is never interrupted.
  const ownRow = (p, i) => `<li><label>If<textarea rows="2" maxlength="120" data-k="when" aria-label="If, number ${i + 1}">${esc(p.when)}</textarea></label><label>I will<textarea rows="2" maxlength="120" data-k="then" aria-label="I will, number ${i + 1}">${esc(p.then)}</textarea></label><button type="button" class="plain" aria-label="Remove number ${i + 1}">Remove</button></li>`;
  const ownRows = () => [...$('own').children].map(li => ({ when: li.querySelector('[data-k=when]').value, then: li.querySelector('[data-k=then]').value }));
  const markOwn = () => {
    ownRows().forEach((p, i) => $('own').children[i].classList.toggle('blank', !p.when.trim() && !p.then.trim()));
    $('addOwn').hidden = $('own').children.length >= MAX_OWN_PLANS;
  };
  const drawOwn = pairs => { $('own').innerHTML = (pairs.length ? pairs : [{ when: '', then: '' }]).map(ownRow).join(''); markOwn(); };
  const keepOwn = () => { s.ownPlans = ownRows().filter(p => p.when.trim() || p.then.trim()); save(s); markOwn(); };
  drawOwn(s.ownPlans);
  $('own').addEventListener('input', keepOwn);
  $('own').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const gone = [...$('own').children].indexOf(b.closest('li'));
    drawOwn(ownRows().filter((_, i) => i !== gone)); keepOwn(); $('own').querySelector('textarea').focus();
  });
  $('addOwn').addEventListener('click', () => {
    drawOwn([...ownRows(), { when: '', then: '' }]);
    $('own').lastElementChild.querySelector('textarea').focus();
  });
  $('strip').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    s.startMonth = +b.dataset.month; save(s); render();
  });
  const choose = code => { s.chosen = code; s.startMonth = null; save(s); render(); };
  $('career').addEventListener('change', e => choose(e.target.value));
  $('stepLink').addEventListener('click', e => { const b = e.target.closest('[data-choose]'); if (b) { choose(b.dataset.choose); $('career').focus(); } });
  $('print').addEventListener('click', () => print());
  addEventListener('resize', render);
  render();
});
