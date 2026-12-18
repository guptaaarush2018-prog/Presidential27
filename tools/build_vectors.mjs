// Turns each career's O*NET tasks into vectors once, so the browser only has to process the user's own words.
import { readFileSync, writeFileSync } from 'node:fs';
import { pipeline } from '@huggingface/transformers';
import { MODEL, MODEL_OPTIONS } from '../js/match.js';
const data = JSON.parse(readFileSync('data/data.json'));
const embed = await pipeline('feature-extraction', MODEL, MODEL_OPTIONS);
const out = {}, scale = 250;
for (const c of data.careers) {
  const t = await embed(c.tasks, { pooling: 'mean', normalize: true });
  const q = Int8Array.from(t.data, x => Math.max(-127, Math.min(127, Math.round(x * scale))));
  out[c.code] = { dims: t.dims[1], scale, data: Buffer.from(q.buffer).toString('base64') };
}
writeFileSync('data/vectors.json', JSON.stringify(out));
