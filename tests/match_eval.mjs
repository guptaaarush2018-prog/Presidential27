// Small check of the AI matcher. We wrote these descriptions ourselves, so this is a sanity check, not proof.
import { readFileSync } from 'node:fs';
import { pipeline } from '@huggingface/transformers';
import { MODEL, MODEL_OPTIONS, textFit, decodeVectors } from '../js/match.js';
import { PLANS } from '../js/careers.js';
const vectors = Object.fromEntries(Object.entries(JSON.parse(readFileSync('data/vectors.json'))).map(([k, v]) => [k, decodeVectors(v)]));
const cases = [
  ['I help coworkers when their computers crash and reset passwords', '15-1232.00'],
  ['People call me when the wifi or printer stops working', '15-1232.00'],
  ['I build gaming PCs and fix software problems for my family', '15-1232.00'],
  ['I refill orders, count stock and deal with prescriptions and insurance', '29-2052.00'],
  ['I used to work the register at a drugstore and answer medicine questions', '29-2052.00'],
  ['I take care of my grandmother, check her blood pressure and drive her to the doctor', '31-9092.00'],
  ['I booked appointments and took patient histories at a clinic', '31-9092.00'],
  ['I rewired my garage and installed new light fixtures', '47-2111.00'],
  ['I like reading wiring diagrams and testing circuits', '47-2111.00'],
  ['I explain policies to callers and talk them into better coverage', '41-3021.00'],
  ['I am good at selling upgrades and following up with customers about coverage', '41-3021.00'],
  ['I enter patient charts and keep medical files accurate and private', '29-2072.00'],
  ['I like careful detailed data entry with codes and health records', '29-2072.00'],
  ['I stay calm when callers are panicking and send help fast', '43-5031.00'],
  ['I answered emergency calls as a volunteer firefighter', '43-5031.00'],
  ['I am not afraid of needles and volunteered at blood drives', '31-9097.00'],
  ['I labeled blood samples in a lab', '31-9097.00'],
  ['I research rules, organize case documents and write formal letters', '23-2011.00'],
  ['I helped a lawyer prepare files for court', '23-2011.00'],
  ['I repaired our air conditioner and replaced the furnace thermostat', '49-9021.00'],
  ['I help families apply for food stamps and find housing', '21-1093.00'],
  ['I volunteer at a shelter and connect people with services', '21-1093.00'],
];
const embed = await pipeline('feature-extraction', MODEL, MODEL_OPTIONS);
let top1 = 0, top3 = 0;
for (const [text, want] of cases) {
  const v = (await embed(text, { pooling: 'mean', normalize: true })).data;
  const order = Object.keys(vectors).map(k => [k, textFit(v, vectors[k]).score]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const rank = order.indexOf(want) + 1;
  if (rank === 1) top1++; if (rank <= 3) top3++;
  console.log(`${rank === 1 ? 'ok  ' : 'rank ' + rank} ${text}  ->  ${PLANS[order[0]].name}`);
}
console.log(`\nFirst choice correct: ${top1}/${cases.length}   In top three: ${top3}/${cases.length}`);
