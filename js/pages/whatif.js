import { $, esc, start } from '../page.js';
import { save, MAX_SCENARIOS } from '../store.js';
import { allCareers, chosenCareer, personOf, activeWorries, worryValue, changeText, breakText, deadline, exposureNote, usd, verb, monthDate, lower } from '../model.js';
import { WORRIES, HELP, applyChanges, testPlan, planStart } from '../whatif.js';
import { LATEST_START, simulate, startWindow, horizonFor } from '../money.js';
import { drawChart } from '../chart.js';

const resultText = t => (t.holds ? 'Holds' : t.monthlyShort ? `Short ${usd(Math.ceil(t.monthlyShort))} a month` : `Runs short by ${usd(Math.ceil(t.gap))}`);
const tone = t => (t.holds ? 'ok' : 'stop');
const helpText = h => [h.cut && `cut bills ${usd(h.cut)} a month`, h.extra && `earn ${usd(h.extra)} more a month`, h.aid && `${usd(h.aid)} training aid`].filter(Boolean);

start((data, s) => {
  // Cards are built once and then only updated, so typing in a box never loses its place.
  $('cards').innerHTML = WORRIES.map(w => `<li class="worry" data-id="${w.id}">
    <label class="pick"><input type="checkbox" data-on><strong>${w.title}</strong></label>
    ${w.id === 'sooner' ? '<label>Last paycheck<select data-value></select></label>'
      : `<label>${w.label}<input type="number" inputmode="decimal" min="0" max="${w.max}" data-value></label>`}
    <p class="outcome"><span class="sign" data-sign></span></p><p class="limit" data-limit></p></li>`).join('');

  let now; // the career, plan and start month on screen

  // One set of changes and help, run against the person's numbers.
  const scenario = (x, month, changes, help) => {
    const t = applyChanges(personOf(s), x.plan, changes, help);
    return { ...t, ...testPlan(t.person, t.plan, month - 1), w: startWindow(t.person, t.plan) };
  };

  const render = () => {
    const list = allCareers(data, s), open = list.filter(x => !x.avoided.length);
    $('empty').hidden = open.length > 0; $('whatif').hidden = !open.length;
    if (!open.length) return;
    const x = chosenCareer(list, s), month = planStart(x.w, s.startMonth), delay = month - 1, person = personOf(s);
    const worries = activeWorries(person, x.plan);

    $('career').innerHTML = open.map(y => `<option value="${y.code}">${y.name}</option>`).join('');
    $('career').value = x.code;
    $('startLabel').textContent = x.plan.trainMonths ? 'Start training in' : 'Start applying in';
    $('startMonth').innerHTML = Array.from({ length: LATEST_START + 1 }, (_, i) => {
      const t = testPlan(person, x.plan, i);
      return `<option value="${i + 1}">${monthDate(i + 1)}${t.holds ? '' : ' (runs short)'}</option>`;
    }).join('');
    $('startMonth').value = month;

    const base = testPlan(person, x.plan, delay);
    let held = 0;
    for (const w of WORRIES) {
      const li = $('cards').querySelector(`[data-id="${w.id}"]`), shown = worries.includes(w);
      li.hidden = !shown;
      if (!shown) continue;
      const value = worryValue(w, person, s), t = scenario(x, month, { [w.id]: value }, s.help);
      if (t.holds) held++;
      const box = li.querySelector('[data-value]');
      if (w.id === 'sooner') box.innerHTML = Array.from({ length: person.layoffMonth }, (_, m) => `<option value="${m}">${m ? monthDate(m) : 'Already stopped'}</option>`).join('');
      if (box !== document.activeElement || w.id === 'sooner') box.value = value;
      li.querySelector('[data-on]').checked = s.on.includes(w.id);
      li.classList.toggle('on', s.on.includes(w.id));
      const sign = li.querySelector('[data-sign]');
      sign.className = `sign ${tone(t)}`; sign.textContent = resultText(t);
      // The breaking point includes the help, so it answers "how far can it go with this fix?"
      const helped = applyChanges(person, x.plan, {}, s.help);
      li.querySelector('[data-limit]').textContent = breakText(w.id, helped.person, helped.plan, delay);
    }
    const helping = helpText(s.help).length > 0;
    $('headline').textContent = `Your plan holds up in ${held} of ${worries.length} worries${helping ? ' with the help below' : ''}.`
      + (base.holds ? '' : helping ? '' : ' It runs short even with nothing going wrong, so try "What could help".');

    for (const k of Object.keys(HELP)) if ($(k) !== document.activeElement) $(k).value = s.help[k] || '';

    const changes = Object.fromEntries(worries.filter(w => s.on.includes(w.id)).map(w => [w.id, worryValue(w, person, s)]));
    const t = scenario(x, month, changes, s.help);
    const included = [...Object.entries(changes).map(([id, v]) => changeText(id, v)), ...helpText(s.help)];
    $('included').textContent = included.length ? `Includes: ${included.join(', ')}.` : 'Nothing is ticked yet, so this matches your plan.';
    $('result').className = `sign big ${tone(t)}`; $('result').textContent = resultText(t);
    $('help').hidden = t.holds;
    const d = deadline({ plan: t.plan, w: t.w });
    $('resultNote').textContent = `${t.holds ? `Starting in ${monthDate(month)} still works.` : `Starting in ${monthDate(month)} would not be enough.`} ${
      d.tone === 'date' ? `${included.length ? 'New deadline' : 'Deadline'}: ${lower(d.text)}.` : d.tone === 'ok' ? 'Any start month in the next two years works.' : 'No start month works in this scenario.'}`;

    const horizon = Math.max(horizonFor(x.plan, delay), horizonFor(t.plan, delay));
    drawChart($('chart'), [
      { name: 'Your plan', months: simulate(person, x.plan, delay, horizon).months },
      { name: 'This scenario', months: simulate(t.person, t.plan, delay, horizon).months },
    ], s.savings);

    now = { x, month, changes };

    const rows = s.scenarios.map((saved, i) => {
      const y = open.find(c => c.code === saved.code);
      const name = esc(saved.name), what = [...Object.entries(saved.changes).map(([id, v]) => changeText(id, v)), ...helpText(saved.help)].join(', ') || 'Nothing changed';
      const r = y && scenario(y, saved.start, saved.changes, saved.help);
      return `<tr><th scope="row">${name}</th><td data-label="Plan">${y ? `${y.name}, ${monthDate(saved.start)}` : 'Career now ruled out'}</td><td data-label="What changes">${what}</td>
        <td data-label="Result">${r ? `<span class="sign ${tone(r)}">${resultText(r)}</span>` : ''}</td><td data-label="Deadline">${r ? deadline({ plan: r.plan, w: r.w }).text : ''}</td>
        <td>${y ? `<button type="button" class="plain" data-show="${i}" aria-label="Show ${name}">Show</button> ` : ''}<button type="button" class="plain" data-delete="${i}" aria-label="Delete ${name}">Delete</button></td></tr>`;
    });
    $('saved').innerHTML = rows.length ? `<thead><tr><th scope="col">Name</th><th scope="col">Plan</th><th scope="col">What changes</th><th scope="col">Result</th><th scope="col">Deadline</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${rows.join('')}</tbody>` : '';
    $('saveBtn').disabled = s.scenarios.length >= MAX_SCENARIOS;
    if (!rows.length) $('saveStatus').textContent = 'Save up to four to compare them.';
  };
  const update = () => { save(s); render(); };
  const number = (el, max) => (Number.isFinite(el.valueAsNumber) ? Math.min(Math.max(0, Math.round(el.valueAsNumber)), max) : undefined);

  $('career').addEventListener('change', e => { s.chosen = e.target.value; s.startMonth = null; update(); });
  $('startMonth').addEventListener('change', e => { s.startMonth = +e.target.value; update(); });
  $('cards').addEventListener('input', e => {
    const id = e.target.closest('.worry').dataset.id, w = WORRIES.find(y => y.id === id);
    if (e.target.matches('[data-on]')) s.on = e.target.checked ? [...s.on, id] : s.on.filter(y => y !== id);
    else {
      const v = w.id === 'sooner' ? +e.target.value : number(e.target, w.max);
      if (v === undefined) delete s.worries[id]; else s.worries[id] = v;
    }
    update();
  });
  // Show the number actually used once someone leaves a box.
  $('whatif').addEventListener('focusout', e => { if (e.target.type === 'number') setTimeout(render); });
  for (const [k, max] of Object.entries(HELP)) $(k).addEventListener('input', e => { s.help[k] = number(e.target, max) ?? 0; update(); });

  $('saveForm').addEventListener('submit', e => {
    e.preventDefault();
    if (s.scenarios.length >= MAX_SCENARIOS) return;
    const name = $('scenarioName').value.trim() || `Scenario ${s.scenarios.length + 1}`;
    s.scenarios.push({ name, code: now.x.code, start: now.month, changes: now.changes, help: { ...s.help } });
    $('scenarioName').value = '';
    update();
    $('saveStatus').textContent = s.scenarios.length >= MAX_SCENARIOS ? `Saved "${name}". Delete one to save another.` : `Saved "${name}".`;
  });
  $('saved').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.delete !== undefined) {
      const [gone] = s.scenarios.splice(+b.dataset.delete, 1);
      update();
      $('saveStatus').textContent = `Deleted "${gone.name}".`; $('scenarioName').focus();
      return;
    }
    const saved = s.scenarios[+b.dataset.show];
    s.chosen = saved.code; s.startMonth = saved.start; s.help = { ...saved.help };
    s.on = Object.keys(saved.changes); Object.assign(s.worries, saved.changes);
    update();
    $('saveStatus').textContent = `Showing "${saved.name}" above.`; $('career').focus();
  });

  addEventListener('resize', render);
  const aiNote = () => { const x = now?.x; if (x) $('aiNote').textContent = `${x.name}: ${lower(exposureNote(x.c, data))}. AI could speed up about ${Math.round(x.c.exposure * 100)}% of its tasks, compared with ${Math.round(data.csr.exposure * 100)}% in customer service.`; };
  $('career').addEventListener('change', aiNote);
  $('saved').addEventListener('click', aiNote);
  render(); aiNote();
});
