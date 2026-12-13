import { simulate, NO_WAGE_TAX } from './money.js';
import { PLANS, AVOID, STRENGTHS } from './careers.js';
import { skillFit, textFit, blend, decodeVectors, MODEL } from './match.js';

const $ = id => document.getElementById(id);
const usd = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const HORIZON = 36;
const PHASE = { wait: ['Not started', '#93A4AC'], train: ['Training', '#1F5FBF'], search: ['Job search', '#C77700'], job: ['New job', '#00704A'] };

let data, start = 'now', aiScores = null, vectors = null, embed = null;
const edits = {}; // a person's own numbers for each career

function num(id, fallback = 0) {
  const el = $(id), v = el.valueAsNumber;
  const bad = !Number.isFinite(v) || v < 0 || (el.max !== '' && v > +el.max);
  el.setAttribute('aria-invalid', bad);
  return Number.isFinite(v) ? Math.min(Math.max(0, v), el.max === '' ? 1e7 : +el.max) : fallback;
}
const ticked = id => [...$(id).querySelectorAll('input:checked')].map(x => x.value);

function readPerson() {
  return {
    savings: num('savings'), bills: num('bills'), otherIncome: num('otherIncome'),
    currentPay: num('currentPay'), layoffMonth: Math.round(num('layoffMonth')),
    benefit: num('benefit'), benefitMonths: Math.round(num('benefitMonths')),
    healthCost: num('healthCost'), stateRate: num('stateRate') / 100,
  };
}

function planFor(c) {
  const p = PLANS[c.code];
  return { trainMonths: p.trainMonths, cost: p.cost, searchMonths: p.searchMonths,
    startPay: Math.round(c.startPay[$('state').value] * (p.payFactor ?? 1)), ...edits[c.code] };
}

function rank() {
  const strengths = ticked('strengths'), avoid = ticked('avoid');
  return data.careers
    .filter(c => !PLANS[c.code].avoid.some(a => avoid.includes(a)))
    .map(c => {
      const s = skillFit(c, data.csr.skills, strengths), t = aiScores?.[c.code];
      return { c, gaps: s.gaps, match: t && c.tasks[t.best], fit: blend(s.score, t?.score) };
    })
    .sort((a, b) => b.fit - a.fit).slice(0, 3);
}

function chart(r, code) {
  const W = 640, H = 210, L = 76, R = 12, T = 22, B = 172;
  const pts = [{ m: 0, balance: readPerson().savings }, ...r.months];
  let hi = Math.max(0, ...pts.map(p => p.balance)), lo = Math.min(0, ...pts.map(p => p.balance));
  if (hi === lo) hi = 1;
  const step = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 1e6].find(s => (hi - lo) / s <= 4) ?? (hi - lo) / 3;
  hi = Math.ceil(hi / step) * step; lo = Math.floor(lo / step) * step;
  const x = m => L + (W - L - R) * m / HORIZON, y = v => T + (B - T) * (hi - v) / (hi - lo);
  let s = '';
  for (let v = lo; v <= hi + 1; v += step) {
    s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? '#152830' : '#DCE5E9'}" stroke-width="${v === 0 ? 1.5 : 1}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${usd(v)}</text>`;
  }
  s += `<polyline points="${pts.map(p => `${x(p.m)},${y(p.balance)}`).join(' ')}" fill="none" stroke="#152830" stroke-width="2" stroke-linejoin="round"/>`;
  let from = 0;
  r.months.forEach((p, i) => {
    if (r.months[i + 1]?.phase === p.phase) return;
    s += `<rect x="${x(from) + 1}" y="${B + 8}" width="${Math.max(1, x(p.m) - x(from) - 2)}" height="10" rx="3" fill="${PHASE[p.phase][1]}"/>`;
    from = p.m;
  });
  for (const m of [0, 12, 24, 36]) s += `<text x="${x(m)}" y="${H - 4}" text-anchor="${m === 36 ? 'end' : 'middle'}">${m ? 'Month ' + m : 'Today'}</text>`;
  if (r.runOut) {
    const p = r.months[r.runOut - 1];
    s += `<circle cx="${x(p.m)}" cy="${y(p.balance)}" r="6" fill="#A8201A" stroke="#fff" stroke-width="2"/>`;
  }
  s += `<line class="cross" y1="${T}" y2="${B}" stroke="#50646D" visibility="hidden"/>`;
  const label = r.runOut ? `Savings run out in month ${r.runOut}. Lowest balance ${usd(r.lowest)} in month ${r.lowestMonth}.` : `Savings never run out. Lowest balance ${usd(r.lowest)} in month ${r.lowestMonth}.`;
  return `<div class="chart" data-chart="${code}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${s}</svg><div class="tip" hidden></div></div>`;
}

function wireChart(box, r) {
  const svg = box.querySelector('svg'), tip = box.querySelector('.tip'), cross = box.querySelector('.cross');
  const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  const show = e => {
    const b = svg.getBoundingClientRect(), vx = (e.clientX - b.left) / b.width * 640;
    const m = Math.min(HORIZON, Math.max(1, Math.round((vx - 76) / 552 * HORIZON))), p = r.months[m - 1];
    const px = 76 + 552 * m / HORIZON;
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    tip.innerHTML = `<strong>${usd(p.balance)}</strong> left, month ${m}<br>${PHASE[p.phase][0]}, in ${usd(p.income)}, out ${usd(p.spend)}`;
    tip.hidden = false;
    tip.style.left = Math.min(Math.max(0, px / 640 * b.width - tip.offsetWidth / 2), b.width - tip.offsetWidth) + 'px';
  };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show); svg.addEventListener('pointerleave', hide);
}

function exposureNote(c) {
  const d = c.exposure - data.csr.exposure;
  return d < -.15 ? 'Less exposed to AI than your job now.' : d > .15 ? 'More exposed to AI than your job now.' : 'About as exposed to AI as your job now, so it may not be safer.';
}

function card({ c, gaps, match, fit }, person, open) {
  const plan = planFor(c), now = simulate(person, plan, 0, HORIZON), later = simulate(person, plan, person.layoffMonth, HORIZON);
  const r = start === 'now' ? now : later, other = start === 'now' ? later : now;
  const same = person.layoffMonth === 0;
  const when = x => x.runOut ? `run out in month ${x.runOut}` : `last all ${HORIZON} months`;
  const otherText = same ? '' : start === 'now'
    ? `If you waited for the layoff to start, your savings would ${when(other)}.`
    : `If you started now instead, your savings would ${when(other)}.`;
  const after = r.monthlyAfter < 0
    ? `Starting pay would fall ${usd(-r.monthlyAfter)} a month short of your bills.`
    : `Starting pay would cover your bills with ${usd(r.monthlyAfter)} a month left.`;
  const phases = [...new Set(r.months.map(m => m.phase))];
  const html = `<article class="career" data-code="${c.code}">
    <div class="sign"><div><h3>${PLANS[c.code].name}</h3><p>${PLANS[c.code].how}</p></div>
      <p class="panel ${r.runOut ? 'out' : 'ok'}">${r.runOut ? `Money runs out in month ${r.runOut}` : 'Your savings last'}</p></div>
    <div class="body">
      <dl class="facts">
        <div><dt>Starting pay, per year</dt><dd>${usd(plan.startPay)}</dd></div>
        <div><dt>Extra money you'd need</dt><dd>${r.gap ? usd(r.gap) : 'None'}</dd></div>
        <div><dt>Months without a paycheck</dt><dd>${r.joblessMonths}</dd></div>
        <div><dt>${match ? 'Match, skills and words' : 'Skill overlap'}</dt><dd>${Math.round(fit * 100)}%</dd></div>
      </dl>
      ${chart(r, c.code)}
      <ul class="key" aria-label="Savings left, by stage">${phases.map(p => `<li><i style="background:${PHASE[p][1]}"></i>${PHASE[p][0]}</li>`).join('')}</ul>
      <p class="note">${after} ${otherText}</p>
      <p class="note">${exposureNote(c)}${gaps.length ? ` Skills to build: ${gaps.slice(0, 3).join(', ').toLowerCase()}.` : ''}</p>
      ${match ? `<p class="note">Your words came closest to this official task: "${esc(match)}"</p>` : ''}
      <details data-d="edit" ${open.has(c.code + 'edit') ? 'open' : ''}><summary>Use a real program's numbers</summary>
        <p class="hint">Training time, cost and job search are our guesses until you change them.</p>
        <div class="edit">${[['trainMonths', 'Months of training', 60], ['cost', 'Cost after aid ($)', 200000], ['searchMonths', 'Months to find a job', 24], ['startPay', 'Starting pay ($ a year)', 500000]]
          .map(([k, l, max]) => `<div><label for="${c.code}-${k}">${l}</label><input type="number" min="0" max="${max}" id="${c.code}-${k}" data-edit="${k}" value="${plan[k]}"></div>`).join('')}</div>
      </details>
      <details data-d="table" ${open.has(c.code + 'table') ? 'open' : ''}><summary>See every month</summary>
        <div class="scroll" tabindex="0" role="region" aria-label="Month by month for ${PLANS[c.code].name}"><table><thead><tr><th>Month</th><th>Stage</th><th>In</th><th>Out</th><th>Left</th></tr></thead><tbody>
        ${r.months.map(m => `<tr><td>${m.m}</td><td>${PHASE[m.phase][0]}</td><td>${usd(m.income)}</td><td>${usd(m.spend)}</td><td>${usd(m.balance)}</td></tr>`).join('')}</tbody></table></div>
      </details>
      <p class="note"><a href="https://www.onetonline.org/link/summary/${c.code}" target="_blank" rel="noopener">Read the official job profile</a></p>
    </div></article>`;
  return { html, r, now, later, plan, c };
}

function weekStep(cards) {
  if (!cards.length) return '';
  const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
  const jobCenter = link('https://www.careeronestop.org/LocalHelp/AmericanJobCenters/find-american-job-centers.aspx', 'Find your nearest American Job Center');
  const best = [...cards].sort((a, b) => a.r.gap - b.r.gap || b.r.monthlyAfter - a.r.monthlyAfter)[0];
  const name = PLANS[best.c.code].name.replace(/^[A-Z](?=[a-z])/, l => l.toLowerCase());
  let text;
  if (best.c.code === '47-2111.00') text = `Look up one electrician apprenticeship near you and write down when it takes applications. ${link('https://www.apprenticeship.gov/apprenticeship-job-finder', 'Search apprenticeships')}.`;
  else if (best.plan.cost === 0) text = `Find one open ${name} job near you and write down what it asks for. ${jobCenter} if you want help applying.`;
  else text = `Ask whether federal job training money (called WIOA) could pay the ${usd(best.plan.cost)} for ${name} training, and which programs near you qualify. ${jobCenter}.`;
  const why = best.r.gap ? `Of these three, it needs the least extra money: ${usd(best.r.gap)}.` : 'Of these three, it looks easiest on your savings.';
  return `<h2>One thing to do this week</h2><p>${text}</p><p>${why}</p>`;
}

function render() {
  const person = readPerson();
  $('layoffOut').textContent = person.layoffMonth === 0 ? 'already laid off' : `month ${person.layoffMonth}`;
  const open = new Set([...document.querySelectorAll('.career details[open]')].map(d => d.closest('.career').dataset.code + d.dataset.d));
  const focus = document.activeElement?.id;
  const cards = rank().map(x => card(x, person, open));
  $('cards').innerHTML = cards.map(x => x.html).join('') || '<p>No careers are left with those choices. Untick something under "What would you rather avoid?"</p>';
  for (const x of cards) wireChart(document.querySelector(`[data-chart="${x.c.code}"]`), x.r);
  if (focus && !$('form').contains(document.activeElement)) $(focus)?.focus();
  const lasting = cards.filter(x => !x.r.runOut).length;
  const helped = cards.filter(x => x.now.gap < x.later.gap).length;
  $('summary').textContent = !cards.length ? '' :
    `Your savings would last through ${lasting || 'none'} of these ${cards.length}.` +
    (person.layoffMonth && helped ? ` Starting before the layoff shrinks the money you'd need for ${helped === cards.length ? 'all of them' : `${helped} of them`}.` : '') +
    (person.layoffMonth && start === 'now' ? ' This assumes you can train around your work hours.' : '');
  $('week').innerHTML = weekStep(cards); $('week').hidden = !cards.length;
}

function renderTasks() {
  const t = data.csr.tasks, by = l => t.filter(x => x.label === l);
  $('taskIntro').textContent = `Researchers rated ${t.length} official customer service tasks. They judged that AI could cut the time for ${by('E1').length + by('E2').length} of them at least in half. That can change a job without ending it.`;
  $('taskList').innerHTML = [['E1', 'A chatbot alone could speed these up'], ['E2', 'AI built into other software could speed these up'], ['E0', 'Little change expected']]
    .map(([l, h]) => by(l).length ? `<details><summary>${h} (${by(l).length})</summary><ul>${by(l).map(x => `<li>${esc(x.t)}</li>`).join('')}</ul></details>` : '').join('');
}

async function matchWords() {
  const text = $('about').value.trim(), status = $('matchStatus'), btn = $('matchBtn');
  if (text.length < 15) { status.textContent = 'Write at least one full sentence first.'; $('about').focus(); return; }
  btn.disabled = true; status.textContent = embed ? 'Reading your words…' : 'Downloading the AI model. This happens once.';
  try {
    if (!embed) {
      const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2');
      [embed, vectors] = await Promise.all([
        pipeline('feature-extraction', MODEL, { dtype: 'q8', device: 'wasm' }),
        fetch('data/vectors.json').then(r => r.json()).then(v => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decodeVectors(x)]))),
      ]);
    }
    const v = (await embed(text, { pooling: 'mean', normalize: true })).data;
    aiScores = Object.fromEntries(Object.entries(vectors).map(([k, t]) => [k, textFit(v, t)]));
    render();
    status.textContent = 'Done. Your words now count for half of each fit score. Change them and match again any time.';
  } catch (err) {
    console.error(err); embed = null;
    status.textContent = 'The AI model could not load. Check your connection and try again. Results still work from your skills alone.';
  }
  btn.disabled = false;
}

function setTaxDefault() {
  const s = $('state').value, none = NO_WAGE_TAX.includes(s) || s === 'United States';
  $('stateRate').value = none ? 0 : 4;
  $('taxHint').textContent = s === 'United States' ? 'Pick your state for a closer estimate.' : none ? `${s} does not tax wages.` : '4% is a rough guess. Your pay stub shows the real amount.';
}

async function init() {
  data = await fetch('data/data.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  $('state').innerHTML = ['United States', ...data.states].map(s => `<option value="${s}">${s === 'United States' ? 'National average' : s}</option>`).join('');
  const ticks = (id, list) => { $(id).innerHTML = list.map(([v, l]) => `<label><input type="checkbox" value="${v}">${l}</label>`).join(''); };
  ticks('strengths', STRENGTHS.map(s => [s, s[0] + s.slice(1).toLowerCase()])); ticks('avoid', Object.entries(AVOID));
  setTaxDefault(); renderTasks(); render();
  $('form').addEventListener('submit', e => e.preventDefault());
  $('form').addEventListener('input', e => {
    if (e.target.id === 'about') return;
    if (e.target.id === 'state') setTaxDefault();
    $('sample').hidden = true; render();
  });
  $('cards').addEventListener('change', e => {
    const k = e.target.dataset.edit; if (!k) return;
    const code = e.target.closest('.career').dataset.code, v = e.target.valueAsNumber;
    edits[code] ??= {};
    if (Number.isFinite(v)) edits[code][k] = Math.min(Math.max(0, k.endsWith('Months') ? Math.round(v) : v), +e.target.max); else delete edits[code][k];
    setTimeout(render); // let Tab move focus first, so render can restore it
  });
  document.querySelector('.switcher').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    start = b.dataset.start;
    document.querySelectorAll('.switcher button').forEach(x => x.setAttribute('aria-pressed', x === b));
    render();
  });
  $('matchBtn').addEventListener('click', matchWords);
}
init().catch(err => { console.error(err); $('cards').innerHTML = '<p>The career data could not load. If you opened this file directly, start it with "npm start" and visit localhost:8000.</p>'; });
