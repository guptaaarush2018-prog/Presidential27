import test from 'node:test';
import assert from 'node:assert/strict';
import { skillFit, textFit, blend, decodeVectors } from '../js/match.js';
const career = { skills: { Writing: [4, 4], Repairing: [2, 4] } }; // [importance, level]

test('skill fit is weighted by importance, worked by hand', () => {
  // Writing is fully covered (4 x 1). Repairing is half covered (2 x .5). 5 of 6.
  const r = skillFit(career, { Writing: 5, Repairing: 2 });
  assert.equal(r.score, 5 / 6); assert.deepEqual(r.gaps, ['Repairing']);
});
test('a ticked strength adds one level', () => {
  assert.equal(skillFit(career, { Writing: 4, Repairing: 3 }, ['Repairing']).score, 1);
});
test('a skill missing from the current job counts as zero', () => {
  assert.equal(skillFit(career, { Writing: 4 }).score, 4 / 6);
});
test('text fit averages the three closest tasks and names the closest', () => {
  const r = textFit([1, 0], [[.2, 0], [.9, 0], [.6, 0], [.3, 0]]);
  assert.ok(Math.abs(r.score - .6) < 1e-9); assert.equal(r.best, 1);
});
test('blend uses skills alone until there is text, and caps the text half', () => {
  assert.equal(blend(.8, undefined), .8); assert.equal(blend(.8, .9), .9);
});
test('stored vectors decode to their original values', () => {
  const data = Buffer.from(Int8Array.from([125, -125, 0, 50]).buffer).toString('base64');
  assert.deepEqual(decodeVectors({ dims: 2, scale: 250, data }).map(v => [...v]), [[.5, -.5], [0, Math.fround(.2)]]);
});
