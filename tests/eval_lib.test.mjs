import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, readLabels, rankOf, kappa, range95, signTest, keywordScorer } from './eval_lib.mjs';
const names = { Paralegal: 'P', 'IT support specialist': 'I' }, head = 'text,rater1,rater2,final\n';

test('a sheet exported from Google or Excel is read correctly', () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, ""y""\nz",2\r\n,\r\n'), [['a', 'b'], ['x, "y"\nz', '2']]);
  assert.throws(() => parseCsv('"open'));
});
test('labels: agreement, a settled disagreement and none', () => {
  const r = readLabels(`${head}one,Paralegal,paralegal,\ntwo,Paralegal,IT support specialist,IT support specialist\nthree,none,None,`, names);
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.rows.map(x => x.want), ['P', 'I', 'none']);
});
test('mistakes in the sheet are reported, not guessed at', () => {
  const bad = row => readLabels(head + row, names).problems.length;
  assert.equal(bad('x,Lawyer,Paralegal,'), 1);
  assert.equal(bad('x,Paralegal,,'), 1);
  assert.equal(bad('x,Paralegal,none,'), 1);
  assert.equal(bad('x,Paralegal,Paralegal,none'), 1);
  assert.equal(bad(',Paralegal,Paralegal,'), 1);
  assert.equal(bad('x,none,none,\nX,none,none,'), 1);
  assert.equal(readLabels('text,rater1\n', names).problems.length, 2);
});
test('ties count against the right answer', () => {
  assert.equal(rankOf({ a: .9, b: .5, c: .1 }, 'b'), 2);
  assert.equal(rankOf({ a: 0, b: 0, c: 0 }, 'a'), 3);
});
test('agreement, range and sign test match values worked by hand', () => {
  assert.equal(kappa([['x', 'x'], ['y', 'y'], ['x', 'y'], ['y', 'x']]), 0); // half agree, and luck gives half
  assert.equal(kappa([['x', 'x'], ['y', 'y']]), 1);
  const [lo, hi] = range95(5, 10); assert.ok(Math.abs(lo - .2366) < .001 && Math.abs(hi - .7634) < .001);
  assert.equal(signTest(5, 0), 2 / 32); assert.equal(signTest(3, 3), 1); assert.equal(signTest(0, 0), 1);
});
test('keyword matching finds shared words, whatever their ending', () => {
  const score = keywordScorer([{ code: 'a', tasks: ['Repair broken computers.'] }, { code: 'b', tasks: ['Draw blood from patients.'] }]);
  const s = score('I repaired my computer'); assert.ok(s.a > 0); assert.equal(s.b, 0);
  assert.deepEqual(score('zzz'), { a: 0, b: 0 });
});
