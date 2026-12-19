// What every page needs: the data, the saved answers and a few helpers.
import { load } from './store.js';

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
  try {
    await main(await getJson('data/data.json'), s);
  } catch (err) {
    console.error(err);
    $('error').textContent = 'This page could not load. Check your connection and reload. If you opened the file directly, run "npm start" and visit localhost:8000.';
  }
}
