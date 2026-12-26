import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, DISTANCES } from '../src/content/courses.js';
import { addGel, dropGel, moveGel } from '../src/core/gels.js';
import { MAX_GELS, readLink, writeLink } from '../src/core/link.js';
import { keepInRange, OPENING } from '../src/core/setup.js';
import { near } from './helpers.js';

const known = { courses: COURSES.map((c) => c.id), distances: DISTANCES.map((d) => d.id) };
const read = (text) => readLink(text, known);

test('a setup survives the trip through an address', () => {
  const setup = { ...OPENING, course: 'climb', vo2max: 60, unit: 'mi', hidden: ['positive'], plan: { ...OPENING.plan, hills: true } };
  const back = read(writeLink(setup));
  back.plan.shape.forEach((v, k) => near(v, setup.plan.shape[k], 0.001, `point ${k}`));
  assert.deepEqual({ ...back, plan: null }, { ...setup, plan: null });
  assert.equal(back.plan.hills, true);
  assert.deepEqual(read(writeLink({ ...setup, gels: [] })).gels, []);
});

test('anything wrong in an address is ignored', () => {
  for (const bad of [
    '', 'nonsense', '%E0%A4%A', 'course=own', 'course=__proto__', 'distance=ultra', 'vo2=9000', 'vo2=NaN',
    'goal=-60', 'goal=61', 'goal=1e99', 'goal=Infinity', 'plan=1.2.3', 'plan=0.0.0.0.0.0.0.0.0', `plan=${'9999.'.repeat(8)}9999`,
    'plan=<script>', 'gels=2000', 'gels=1.2.3.4.5.6.7.8.9', 'gels=-5', 'unit=furlong', 'x'.repeat(5000),
  ]) assert.deepEqual(read(bad), {}, bad.slice(0, 40));
  assert.deepEqual(read('hide=you.even.even.zzz').hidden, ['even']);
});

test('goals are kept inside the range on offer', () => {
  const range = { fastest: 600, slowest: 1200 };
  assert.equal(keepInRange(1, range), 600);
  assert.equal(keepInRange(5000, range), 1200);
  assert.equal(keepInRange(799, range), 780);
});

test('gels can be added, moved and dropped', () => {
  assert.deepEqual(addGel([]), [0.5]);
  assert.deepEqual(addGel([0.5]), [0.25, 0.5]);
  assert.deepEqual(addGel([0.2, 0.4]), [0.2, 0.4, 0.7]);
  let gels = [];
  for (let k = 0; k < 20; k++) gels = addGel(gels);
  assert.equal(gels.length, MAX_GELS);
  assert.deepEqual(moveGel([0.2, 0.4], 1, 7), [0.2, 1]);
  assert.deepEqual(moveGel([0.2, 0.4], 0, -7), [0, 0.4]);
  assert.deepEqual(dropGel([0.2, 0.4], 0), [0.4]);
});
