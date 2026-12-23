import { $, esc, link, start } from '../page.js';
import { save, EDIT_LIMITS } from '../store.js';
import { allCareers, picks, deadline, deadlineNote, exposureNote, outlookText, caution, usd } from '../model.js';

const FIELDS = [['trainMonths', 'Months of training'], ['cost', 'Cost after aid ($)'], ['searchMonths', 'Months to find a job'], ['startPay', 'Starting pay ($ a year)']];
const SORTS = {
  match: null,
  date: (a, b) => (b.w.startBy ?? 0) - (a.w.startBy ?? 0),
  pay: (a, b) => b.plan.startPay - a.plan.startPay,
};

start((data, s) => {
  const open = new Set();
  const card = (x, chosen, full) => {
    const d = deadline(x), risk = caution(x, data), on = chosen.includes(x.code), out = x.avoided.length > 0;
    return `<li class="career${out ? ' avoided' : ''}" data-code="${x.code}">
      <div class="row">
        <div class="what"><h2>${x.name}</h2><p>${x.how}</p>
          ${x.top ? '<p class="badge">Top 3 match</p>' : ''}${out ? `<p class="badge quiet">You chose to avoid: ${x.avoided.join(', ').toLowerCase()}</p>` : ''}${risk ? `<p class="badge quiet">${risk}</p>` : ''}</div>
        <p class="sign ${d.tone}">${d.text}</p>
        <dl><div><dt>Match</dt><dd>${Math.round(x.fit * 100)}%</dd></div><div><dt>Starting pay</dt><dd>${usd(x.plan.startPay)}</dd></div><div><dt>Training</dt><dd>${x.plan.trainMonths ? `${x.plan.trainMonths} mo` : 'On the job'}</dd></div><div><dt>Cost</dt><dd>${usd(x.plan.cost)}</dd></div></dl>
        <label class="pick"><input type="checkbox" data-pick${on ? ' checked' : ''}${out || (full && !on) ? ' disabled' : ''}>Compare</label>
      </div>
      <details${open.has(x.code) ? ' open' : ''}><summary>Details and program numbers</summary>
        <p>${deadlineNote(x, s)}</p>
        <p>${exposureNote(x.c, data)}: AI could speed up about ${Math.round(x.c.exposure * 100)}% of its tasks, compared with ${Math.round(data.csr.exposure * 100)}% of yours. U.S. jobs, 2025 to 2035: ${outlookText(x).toLowerCase()}.</p>
        <p>${x.gaps.length ? `Skills to build: ${x.gaps.slice(0, 3).join(', ').toLowerCase()}.` : ''}</p>
        ${x.task ? `<p>Your words came closest to this official task: "${esc(x.task)}"</p>` : ''}
        <p>Training time and cost are the middle of up to three published programs, before aid. Job search is a typical 3 months. Enter a real program's numbers to replace them.</p>
        <div class="edit">${FIELDS.map(([k, l]) => `<label>${l}<input type="number" min="0" max="${EDIT_LIMITS[k]}" id="${x.code}-${k}" data-edit="${k}" value="${x.plan[k]}"></label>`).join('')}</div>
        <p>${link(`https://www.onetonline.org/link/summary/${x.code}`, 'Read the official job profile')}</p>
      </details></li>`;
  };
  const render = () => {
    const focus = document.activeElement;
    const key = focus?.closest('.career') && { code: focus.closest('.career').dataset.code, sel: focus.id ? `[id="${focus.id}"]` : focus.tagName === 'SUMMARY' ? 'summary' : '[data-pick]' };
    const list = allCareers(data, s), chosen = picks(list, s).map(x => x.code);
    const usable = list.filter(x => !x.avoided.length);
    $('help').hidden = !usable.length || usable.some(x => x.w.startBy || x.w.noRush);
    const by = SORTS[$('sort').value];
    const shown = by ? [...list].sort((a, b) => !!a.avoided.length - !!b.avoided.length || by(a, b)) : list;
    $('list').innerHTML = shown.map(x => card(x, chosen, chosen.length >= 3)).join('');
    $('count').textContent = `${chosen.length} of 3 chosen to compare`;
    if (key) document.querySelector(`.career[data-code="${key.code}"] ${key.sel}`)?.focus({ preventScroll: true });
  };

  $('sort').addEventListener('change', render);
  $('list').addEventListener('toggle', e => {
    const code = e.target.closest('.career').dataset.code;
    if (e.target.open) open.add(code); else open.delete(code);
  }, true);
  $('list').addEventListener('change', e => {
    const el = e.target, code = el.closest('.career').dataset.code;
    if (el.hasAttribute('data-pick')) {
      const now = picks(allCareers(data, s), s).map(x => x.code);
      s.picked = el.checked ? [...now, code].slice(0, 3) : now.filter(c => c !== code);
      save(s); render(); return;
    }
    const k = el.dataset.edit, v = el.valueAsNumber;
    s.edits[code] ??= {};
    if (Number.isFinite(v)) s.edits[code][k] = Math.min(Math.max(0, k.endsWith('Months') ? Math.round(v) : v), EDIT_LIMITS[k]);
    else delete s.edits[code][k];
    save(s);
    setTimeout(render); // let Tab or a click finish first, so focus can be restored
  });
  render();
});
