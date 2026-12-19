import { $, getJson, start } from '../page.js';
import { simulate } from '../money.js';
import { personOf, monthDate } from '../model.js';
import { save, clear, clean, LIMITS } from '../store.js';
import { NO_WAGE_TAX } from '../money.js';
import { AVOID, STRENGTHS } from '../careers.js';
import { textFit, decodeVectors, MODEL, MODEL_OPTIONS } from '../match.js';

let embed = null, vectors = null;
const numbers = Object.keys(LIMITS);

start((data, s) => {
  const keep = () => {
    if (!save(s)) $('error').textContent = 'Your browser is blocking storage, so the other pages will show sample numbers. Allow site data and reload.';
  };
  const layoffText = () => { $('layoffOut').textContent = s.layoffMonth ? monthDate(s.layoffMonth) : 'already laid off'; };
  // How long savings last with no new job: the same math, with a job search that never ends.
  const answer = () => {
    const person = personOf(s), out = simulate(person, { trainMonths: 0, cost: 0, searchMonths: 600, startPay: 0 }, 0, 60).runOut;
    const when = person.layoffMonth ? `If your pay stopped after ${monthDate(person.layoffMonth)}` : 'With no paycheck now';
    $('answer').textContent = !out ? `${when}, your savings would last five years or more.`
      : out <= person.layoffMonth ? `Your bills are higher than your income now, so your savings would last only until ${monthDate(out)}.`
      : `${when}, your savings would last until ${monthDate(out)}.`;
  };
  const taxHint = () => {
    $('taxHint').textContent = s.state === 'United States' ? 'Pick your state for a closer estimate.'
      : NO_WAGE_TAX.includes(s.state) ? `${s.state} does not tax wages.` : '4% is a rough guess. Your pay stub shows the real amount.';
  };
  const warn = () => {
    const bad = [...document.querySelectorAll('#form [aria-invalid=true]')].map(el => `"${el.labels[0].textContent}"`);
    $('inputWarning').textContent = bad.length
      ? `Check ${bad.join(' and ')}. A blank box counts as 0 and a number out of range counts as the closest one allowed.` : '';
  };

  $('state').innerHTML = ['United States', ...data.states].map(v => `<option value="${v}">${v === 'United States' ? 'National average' : v}</option>`).join('');
  const ticks = (id, list, chosen) => { $(id).innerHTML = list.map(([v, l]) => `<label><input type="checkbox" value="${v}"${chosen.includes(v) ? ' checked' : ''}>${l}</label>`).join(''); };
  ticks('strengths', STRENGTHS.map(v => [v, v[0] + v.slice(1).toLowerCase()]), s.strengths);
  ticks('avoid', Object.entries(AVOID), s.avoid);
  const fill = () => { for (const id of [...numbers, 'state', 'about']) $(id).value = s[id]; $('remember').checked = s.remember; layoffText(); taxHint(); answer(); };
  fill();
  if (s.ai) $('matchStatus').textContent = 'Your words are counted in your matches.';

  $('form').addEventListener('submit', e => e.preventDefault());
  $('form').addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'about') { s.about = el.value; return keep(); }
    if (el.type === 'checkbox') {
      const group = el.closest('.ticks').id;
      s[group] = [...$(group).querySelectorAll('input:checked')].map(x => x.value);
      if (group === 'avoid') s.picked = null;
    } else if (el.id === 'state') {
      s.state = el.value;
      s.stateRate = NO_WAGE_TAX.includes(s.state) || s.state === 'United States' ? 0 : 4;
      $('stateRate').value = s.stateRate; taxHint();
    } else {
      const v = el.valueAsNumber;
      el.setAttribute('aria-invalid', !(v >= 0 && v <= +el.max));
      s[el.id] = Number.isFinite(v) ? Math.min(Math.max(0, v), +el.max) : 0;
      layoffText(); warn();
      if (el.id === 'savings') { s.stale = false; document.getElementById('movedNote')?.remove(); }
    }
    // Ticking a skill or an avoid box does not replace the sample money figures.
    if (el.type !== 'checkbox') s.sample = false;
    $('sampleNote').hidden = !s.sample;
    answer(); keep();
  });

  $('reset').addEventListener('click', () => {
    clear(); Object.assign(s, clean(null)); fill(); warn();
    document.getElementById('movedNote')?.remove();
    document.querySelectorAll('.ticks input').forEach(x => { x.checked = false; });
    document.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    $('inputWarning').textContent = ''; $('sampleNote').hidden = false;
    $('matchStatus').textContent = 'Your answers were cleared.';
  });

  $('remember').addEventListener('change', e => { s.remember = e.target.checked; keep(); });

  $('matchBtn').addEventListener('click', async () => {
    const text = $('about').value.trim(), status = $('matchStatus'), btn = $('matchBtn');
    if (!text && s.ai) { s.ai = null; s.picked = null; keep(); status.textContent = 'Your words no longer count. Matches use your skills alone.'; return; }
    if (text.length < 15) { status.textContent = 'Write at least one full sentence first.'; $('about').focus(); return; }
    btn.disabled = true; status.textContent = embed ? 'Reading your words…' : 'Downloading the AI model…';
    try {
      if (!embed) {
        const { pipeline, env } = await import('../../vendor/transformers.min.js');
        const local = f => new URL(`../../vendor/${f}`, import.meta.url).href;
        env.useWasmCache = false; // the cache loads code through blob: URLs, which our security policy blocks
        env.backends.onnx.wasm.wasmPaths = { mjs: local('ort-wasm-simd-threaded.mjs'), wasm: local('ort-wasm-simd-threaded.wasm') };
        [embed, vectors] = await Promise.all([
          pipeline('feature-extraction', MODEL, { ...MODEL_OPTIONS, device: 'wasm' }),
          getJson('data/vectors.json').then(v => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decodeVectors(x)]))),
        ]);
      }
      const v = (await embed(text, { pooling: 'mean', normalize: true })).data;
      s.ai = Object.fromEntries(Object.entries(vectors).map(([k, t]) => [k, textFit(v, t)]));
      s.picked = null; keep();
      status.textContent = 'Done. Your words now count for half of each match score.';
    } catch (err) {
      console.error(err); embed = null;
      status.textContent = 'The AI model could not load. Check your connection, reload the page and try again. Matches still work from your skills.';
    }
    btn.disabled = false;
  });
});
