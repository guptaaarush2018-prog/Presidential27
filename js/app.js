import { simulate, startWindow, horizonFor, NO_WAGE_TAX } from './money.js';
import { PLANS, AVOID, STRENGTHS } from './careers.js';
import { skillFit, textFit, blend, decodeVectors, MODEL, MODEL_OPTIONS } from './match.js';

const $ = id => document.getElementById(id);
const usd = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const getJson = async url => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
};
const PHASE = { wait: ['Not started', '#93A4AC'], train: ['Training', '#1F5FBF'], search: ['Job search', '#C77700'], job: ['New job', '#00704A'] };

let data, start = 'now', aiScores = null, vectors = null, embed = null;
const edits = {}; // a person's own numbers for each career

// Every number box has a min of 0 and a max. Blank counts as 0, and showWarning tells the person so.
function num(id) {
  const el = $(id), v = el.valueAsNumber;
  el.setAttribute('aria-invalid', !(v >= 0 && v <= +el.max));
  return Number.isFinite(v) ? Math.min(Math.max(0, v), +el.max) : 0;
}

function showWarning() {
  const bad = [...document.querySelectorAll('#form [aria-invalid=true]')].map(el => `"${el.labels[0].textContent}"`);
  $('inputWarning').textContent = bad.length
    ? `Check ${bad.join(' and ')}. Until you fix this, a blank box counts as 0 and a number out of range counts as the closest one allowed, so these results may be wrong.` : '';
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

function chart(r, code, savings) {
  const W = 640, H = 210, L = 76, R = 12, T = 22, B = 172;
  const horizon = r.months.length, pts = [{ m: 0, balance: savings }, ...r.months];
  let hi = Math.max(0, ...pts.map(p => p.balance)), lo = Math.min(0, ...pts.map(p => p.balance));
  if (hi === lo) hi = 1;
  const step = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 1e6].find(s => (hi - lo) / s <= 4) ?? (hi - lo) / 3;
  hi = Math.ceil(hi / step) * step; lo = Math.floor(lo / step) * step;
  const x = m => L + (W - L - R) * m / horizon, y = v => T + (B - T) * (hi - v) / (hi - lo);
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
  for (const m of [0, horizon / 3, horizon * 2 / 3, horizon]) s += `<text x="${x(m)}" y="${H - 4}" text-anchor="${m === horizon ? 'end' : 'middle'}">${m ? 'Month ' + m : 'Today'}</text>`;
  if (r.runOut) {
    const p = r.months[r.runOut - 1];
    s += `<circle cx="${x(p.m)}" cy="${y(p.balance)}" r="6" fill="#A8201A" stroke="#fff" stroke-width="2"/>`;
  }
  s += `<line class="cross" y1="${T}" y2="${B}" stroke="#50646D" visibility="hidden"/>`;
  const label = r.runOut ? `Savings run out in month ${r.runOut}. Lowest balance ${usd(r.lowest)} in month ${r.lowestMonth}.` : `Savings do not run out in ${horizon} months. Lowest balance ${usd(r.lowest)} in month ${r.lowestMonth}.`;
  return `<div class="chart" data-chart="${code}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${s}</svg><div class="tip" hidden></div></div>`;
}

function wireChart(box, r) {
  const svg = box.querySelector('svg'), tip = box.querySelector('.tip'), cross = box.querySelector('.cross'), horizon = r.months.length;
  const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  const show = e => {
    const b = svg.getBoundingClientRect(), vx = (e.clientX - b.left) / b.width * 640;
    const m = Math.min(horizon, Math.max(1, Math.round((vx - 76) / 552 * horizon))), p = r.months[m - 1];
    const px = 76 + 552 * m / horizon;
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

const verb = c => planFor(c).trainMonths ? 'Start' : 'Apply';

// The sign shows the deadline. It does not change when someone looks at a different scenario.
function deadline(c, w) {
  if (w.noRush) return ['ok', 'Your savings give you time'];
  if (w.startBy) return ['out', `${verb(c)} by month ${w.startBy}`];
  return ['out', w.payCovers ? `${usd(Math.ceil(w.bestGap / 10) * 10)} short` : 'Pay is below your bills'];
}

function deadlineNote(c, w, person) {
  const act = planFor(c).trainMonths ? 'start training' : 'start applying';
  const end = person.layoffMonth ? `If your pay stopped after month ${person.layoffMonth}` : 'With no paycheck now';
  if (!w.payCovers) return 'Starting pay here would not cover your bills, so no start date makes this work without lower bills or other income.';
  if (w.noRush) return w.startFrom > 1
    ? `Your savings can't cover the course fee until month ${w.startFrom}. From then on, you could ${act} in any month of the next two years and not run out.`
    : `${end}, you could wait two years or more to ${act} and still not run out.`;
  if (!w.startBy) return `${end}, no start date would keep you above zero. The closest is month ${w.bestStart}, and you would still need ${usd(w.bestGap)} more from savings, aid or lower bills.`;
  return `${end}, month ${w.startBy} is the last month you could ${act} without running out of money.` +
    (w.startFrom > 1 ? ` Your savings can't cover the course fee until month ${w.startFrom}, so start between months ${w.startFrom} and ${w.startBy}.` : '');
}

function card({ c, gaps, match, fit }, person, open) {
  const plan = planFor(c), w = startWindow(person, plan);
  const last = (w.startBy ?? w.bestStart) - 1;
  const delay = { now: 0, last, later: person.layoffMonth }[start];
  const r = simulate(person, plan, delay, horizonFor(plan, delay));
  const [tone, sign] = deadline(c, w);
  const after = r.monthlyAfter < 0
    ? `Starting pay would fall ${usd(-r.monthlyAfter)} a month short of your bills.`
    : `Starting pay would cover your bills with ${usd(r.monthlyAfter)} a month left.`;
  const phases = [...new Set(r.months.map(m => m.phase))];
  const html = `<article class="career" data-code="${c.code}">
    <div class="sign"><div><h3>${PLANS[c.code].name}</h3><p>${PLANS[c.code].how}</p></div>
      <p class="panel ${tone}">${sign}</p></div>
    <div class="body">
      <p class="lead">${deadlineNote(c, w, person)}</p>
      <dl class="facts">
        <div><dt>Starting pay, per year</dt><dd>${usd(plan.startPay)}</dd></div>
        <div><dt>Extra money you'd need</dt><dd>${r.gap ? usd(r.gap) : 'None'}</dd></div>
        <div><dt>Savings run out</dt><dd>${r.runOut ? `Month ${r.runOut}` : 'No'}</dd></div>
        <div><dt>${match ? 'Match, skills and words' : 'Skill overlap'}</dt><dd>${Math.round(fit * 100)}%</dd></div>
      </dl>
      <p class="chart-title">Savings left if you ${plan.trainMonths ? 'start training' : 'start applying'} in month ${delay + 1}</p>
      ${chart(r, c.code, person.savings)}
      <ul class="key" aria-label="Savings left, by stage">${phases.map(p => `<li><i class="${p}"></i>${PHASE[p][0]}</li>`).join('')}</ul>
      <p class="note">${after}</p>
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
  return { html, r, w, plan, c };
}

function weekStep(cards) {
  if (!cards.length) return '';
  const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
  const jobCenter = link('https://www.careeronestop.org/LocalHelp/AmericanJobCenters/find-american-job-centers.aspx', 'Find your nearest American Job Center');
  const best = [...cards].sort((a, b) => (b.w.startBy ?? 0) - (a.w.startBy ?? 0) || b.w.payCovers - a.w.payCovers || a.w.bestGap - b.w.bestGap)[0];
  const name = PLANS[best.c.code].name.replace(/^[A-Z](?=[a-z])/, l => l.toLowerCase());
  let text;
  if (best.c.code === '47-2111.00') text = `Look up one electrician apprenticeship near you and write down when it takes applications. ${link('https://www.apprenticeship.gov/apprenticeship-job-finder', 'Search apprenticeships')}.`;
  else if (best.plan.cost === 0) text = `Find one open ${name} job near you and write down what it asks for. ${jobCenter} if you want help applying.`;
  else text = `Ask whether federal job training money (called WIOA) could pay the ${usd(best.plan.cost)} for ${name} training, and which programs near you qualify. ${jobCenter}.`;
  const why = best.w.noRush ? 'Your savings give you time, so use it to compare programs.'
    : best.w.startBy ? `Of these three, it gives you the most time: ${planFor(best.c).trainMonths ? 'start' : 'apply'} by month ${best.w.startBy}.`
    : best.w.payCovers ? `Of these three, it comes closest to working. You would still need ${usd(best.w.bestGap)} more.`
    : 'None of these would cover your bills at starting pay, so ask about higher-paying options too.';
  return `<h2>One thing to do this week</h2><p>${text}</p><p>${why}</p>`;
}

function render() {
  const person = readPerson();
  showWarning();
  $('layoffOut').textContent = person.layoffMonth === 0 ? 'already laid off' : `month ${person.layoffMonth}`;
  const open = new Set([...document.querySelectorAll('.career details[open]')].map(d => d.closest('.career').dataset.code + d.dataset.d));
  const focus = document.activeElement?.id;
  // Same three best matches, with the ones that have a workable start date first.
  const cards = rank().map(x => card(x, person, open)).sort((a, b) => !!b.w.startBy - !!a.w.startBy);
  $('cards').innerHTML = cards.map(x => x.html).join('') || '<p>No careers are left with those choices. Untick something under "What would you rather avoid?"</p>';
  for (const x of cards) wireChart(document.querySelector(`[data-chart="${x.c.code}"]`), x.r);
  if (focus && !$('form').contains(document.activeElement)) $(focus)?.focus();
  const dated = cards.filter(x => x.w.startBy && !x.w.noRush).sort((a, b) => a.w.startBy - b.w.startBy);
  const stuck = cards.filter(x => !x.w.startBy).length;
  $('summary').textContent = !cards.length ? '' : [
    dated.length ? `Your first deadline is month ${dated[0].w.startBy}, for ${PLANS[dated[0].c.code].name}.` : '',
    stuck ? `${stuck === cards.length ? 'None' : stuck} of these ${cards.length} ${stuck === cards.length ? 'work' : stuck === 1 ? "doesn't work" : "don't work"} with these numbers, whatever month you start.` : '',
    person.layoffMonth ? 'Training before a layoff assumes you can fit it around work.' : '',
  ].filter(Boolean).join(' ');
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
  if (!text && aiScores) { aiScores = null; render(); status.textContent = 'Your words no longer count. Results use your skills alone.'; return; }
  if (text.length < 15) { status.textContent = 'Write at least one full sentence first.'; $('about').focus(); return; }
  btn.disabled = true; status.textContent = embed ? 'Reading your words…' : 'Downloading the AI model. This happens once.';
  try {
    if (!embed) {
      const { pipeline, env } = await import('../vendor/transformers.min.js');
      const local = f => new URL(`../vendor/${f}`, import.meta.url).href;
      env.useWasmCache = false; // the cache loads code through blob: URLs, which our security policy blocks
      env.backends.onnx.wasm.wasmPaths = { mjs: local('ort-wasm-simd-threaded.mjs'), wasm: local('ort-wasm-simd-threaded.wasm') };
      [embed, vectors] = await Promise.all([
        pipeline('feature-extraction', MODEL, { ...MODEL_OPTIONS, device: 'wasm' }),
        getJson('data/vectors.json').then(v => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decodeVectors(x)]))),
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
  data = await getJson('data/data.json');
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
  // Redrawing while the pointer is down would replace whatever is being clicked and lose the click.
  let pressed = false;
  document.addEventListener('pointerdown', () => { pressed = true; }, true);
  for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => { pressed = false; }, true);
  $('cards').addEventListener('change', e => {
    const k = e.target.dataset.edit; if (!k) return;
    const code = e.target.closest('.career').dataset.code, v = e.target.valueAsNumber;
    edits[code] ??= {};
    if (Number.isFinite(v)) edits[code][k] = Math.min(Math.max(0, k.endsWith('Months') ? Math.round(v) : v), +e.target.max); else delete edits[code][k];
    const redraw = () => setTimeout(render); // let Tab or the click finish first, so render can restore focus
    if (pressed) document.addEventListener('pointerup', redraw, { once: true }); else redraw();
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
