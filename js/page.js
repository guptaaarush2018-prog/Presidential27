// What every page needs: the data, the saved answers and a few helpers.
import { load, save, KEY } from './store.js';

export const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const link = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
export const getJson = async url => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
};

export async function start(main) {
  document.querySelector('nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const s = load();
  if ($('sampleNote')) $('sampleNote').hidden = !s.sample;
  // A page brought back by the Back button, or cleared from another tab, must not save old answers again.
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  addEventListener('storage', e => { if (e.key === KEY && e.newValue === null) location.reload(); });
  if (s.stale) movedNote(s);
  try {
    await main(await getJson('data/data.json'), s);
  } catch (err) {
    console.error(err);
    $('error').textContent = 'This page could not load. Check your connection and reload. If you opened the file directly, run "npm start" and visit localhost:8000.';
  }
}

// Saved months were moved forward, so the savings figure is probably out of date too.
function movedNote(s) {
  const note = document.createElement('p');
  note.id = 'movedNote'; note.className = 'notice';
  note.innerHTML = 'A new month has started, so we moved your dates forward. <a href="situation.html">Update your savings</a>. <button type="button" class="plain">My savings are up to date</button>';
  note.querySelector('button').addEventListener('click', () => { s.stale = false; save(s); note.remove(); });
  $('main').prepend(note);
}
