// Savings over time, drawn at the box's real width so the labels stay readable on a phone.
import { usd, monthDate, monthShort } from './model.js';

export const PHASE = { wait: 'Not started', train: 'Training', search: 'Job search', job: 'New job' };

// series: [{ name, months }] from simulate(). With one series, a bar under the axis shows each stage.
export function drawChart(box, series, savings) {
  const stages = series.length === 1;
  const W = Math.max(280, box.clientWidth), H = 260, L = 64, R = 10, T = 12, B = stages ? 214 : 228;
  const horizon = Math.min(...series.map(x => x.months.length));
  const all = [savings, ...series.flatMap(x => x.months.slice(0, horizon).map(p => p.balance))];
  let hi = Math.max(0, ...all), lo = Math.min(0, ...all);
  if (hi === lo) hi = 1;
  const step = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 1e6].find(v => (hi - lo) / v <= 4) ?? (hi - lo) / 3;
  hi = Math.ceil(hi / step) * step; lo = Math.floor(lo / step) * step;
  const x = m => L + (W - L - R) * m / horizon, y = v => T + (B - T) * (hi - v) / (hi - lo);
  let s = '';
  for (let v = lo; v <= hi + 1; v += step) {
    s += `<line class="${v === 0 ? 'zero' : 'grid'}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${usd(v)}</text>`;
  }
  series.forEach((line, i) => {
    const pts = [{ m: 0, balance: savings }, ...line.months.slice(0, horizon)];
    s += `<polyline class="line s${stages ? 'one' : i}" points="${pts.map(p => `${x(p.m)},${y(p.balance)}`).join(' ')}"/>`;
    const out = line.months.slice(0, horizon).find(p => p.balance < -0.005);
    if (out) s += `<circle class="out" cx="${x(out.m)}" cy="${y(out.balance)}" r="5"/>`;
  });
  if (stages) {
    let from = 0;
    series[0].months.slice(0, horizon).forEach((p, i, ms) => {
      if (ms[i + 1]?.phase === p.phase) return;
      s += `<rect class="${p.phase}" x="${x(from) + 1}" y="${B + 8}" width="${Math.max(1, x(p.m) - x(from) - 2)}" height="10" rx="3"/>`;
      from = p.m;
    });
  }
  for (const m of W < 420 ? [0, horizon / 2, horizon] : [0, horizon / 3, horizon * 2 / 3, horizon]) s += `<text x="${x(m)}" y="${H - 6}" text-anchor="${m === horizon ? 'end' : 'middle'}">${m ? monthShort(m) : 'Today'}</text>`;
  s += `<line class="cross" y1="${T}" y2="${B}" visibility="hidden"/>`;
  const label = series.map(l => {
    const out = l.months.slice(0, horizon).find(p => p.balance < -0.005);
    return `${l.name}: ${out ? `savings run out in ${monthDate(out.m)}` : `savings last ${horizon} months`}`;
  }).join('. ');
  box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${s}</svg><div class="tip" hidden></div>`;

  const svg = box.querySelector('svg'), tip = box.querySelector('.tip'), cross = box.querySelector('.cross');
  const show = e => {
    const vx = e.clientX - svg.getBoundingClientRect().left;
    const m = Math.min(horizon, Math.max(1, Math.round((vx - L) / (W - L - R) * horizon)));
    cross.setAttribute('x1', x(m)); cross.setAttribute('x2', x(m)); cross.setAttribute('visibility', 'visible');
    tip.innerHTML = `<strong>${monthDate(m)}</strong>` + series.map(l => {
      const p = l.months[m - 1];
      return `<br>${stages ? PHASE[p.phase] : l.name}: ${usd(p.balance)} left`;
    }).join('');
    tip.hidden = false;
    tip.style.left = Math.max(0, Math.min(x(m) + 10, W - tip.offsetWidth)) + 'px';
  };
  const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show); svg.addEventListener('pointerleave', hide);
}

export function monthTable(months) {
  return `<table><thead><tr><th>Month</th><th>Stage</th><th>In</th><th>Out</th><th>Left</th></tr></thead><tbody>${
    months.map(m => `<tr><td>${monthShort(m.m)}</td><td>${PHASE[m.phase]}</td><td>${usd(m.income)}</td><td>${usd(m.spend)}</td><td>${usd(m.balance)}</td></tr>`).join('')}</tbody></table>`;
}
