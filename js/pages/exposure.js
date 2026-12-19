import { $, esc, start } from '../page.js';
import { PLANS } from '../careers.js';

const GROUPS = [['E1', 'A chatbot alone could speed these up'], ['E2', 'AI built into other software could speed these up'], ['E0', 'Little change expected']];

start(data => {
  const tasks = data.csr.tasks, by = l => tasks.filter(t => t.label === l);
  const exposed = by('E1').length + by('E2').length;
  $('headline').textContent = `AI could cut the time for ${exposed} of ${tasks.length} customer service tasks at least in half`;
  const tabs = $('tabs'), panel = $('taskPanel');
  tabs.innerHTML = GROUPS.map(([l, h]) => `<button type="button" role="tab" id="tab-${l}" data-l="${l}" aria-controls="taskPanel"><b>${by(l).length}</b> ${h}</button>`).join('');
  const show = l => {
    for (const b of tabs.children) { const on = b.dataset.l === l; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; }
    panel.setAttribute('aria-labelledby', `tab-${l}`);
    panel.innerHTML = `<ul class="rows">${by(l).map(t => `<li>${esc(t.t)}</li>`).join('')}</ul>`;
  };
  tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.l); });
  tabs.addEventListener('keydown', e => {
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!move) return;
    e.preventDefault();
    const all = [...tabs.children], next = all[(all.indexOf(e.target) + move + all.length) % all.length];
    show(next.dataset.l); next.focus();
  });
  show('E1');

  const rows = [{ name: 'Your job: customer service', v: data.csr.exposure, you: true },
    ...data.careers.map(c => ({ name: PLANS[c.code].name, v: c.exposure }))].sort((a, b) => b.v - a.v);
  $('bars').innerHTML = rows.map(r => `<tr${r.you ? ' class="you"' : ''}><th scope="row">${r.name}</th><td><progress max="1" value="${r.v}" aria-hidden="true"></progress></td><td>${Math.round(r.v * 100)}%</td></tr>`).join('');
});
