import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, DISTANCES, madeUpCourse } from '../src/content/courses.js';
import { climbBetween, smooth, STEPS, throughKnots } from '../src/core/course.js';
import { layOut, placeAt } from '../src/core/world.js';
import { near } from './helpers.js';

test('every made-up course has the shape its name promises', () => {
  const get = (id) => madeUpCourse(id, 'marathon');
  assert.ok(get('flat').climb < 30);
  assert.ok(get('downhill').drop - get('downhill').climb > 200);
  const climb = get('climb');
  assert.ok(climbBetween(climb, climb.length * 0.65, climb.length).up > climb.climb * 0.8);
  const { grades } = get('rolling');
  let hills = 0;
  for (let k = 1; k < STEPS; k++) if (grades[k - 1] > 0 && grades[k] <= 0) hills++;
  assert.equal(hills, 6);
});

test('hills are as steep in the half as in the marathon, and never extreme', () => {
  for (const { id } of COURSES) {
    const [full, half] = DISTANCES.map((d) => madeUpCourse(id, d.id));
    near(full.climb / 2, half.climb, 0.01, id);
    near(Math.max(...full.grades), Math.max(...half.grades), 1e-6, id);
    assert.ok(Math.max(...full.grades.map(Math.abs)) < 0.06);
    near(full.climb - full.drop, full.elevation[STEPS] - full.elevation[0], 1e-6, 'net climb');
  }
});

test('the curve through knots hits every knot and does not overshoot', () => {
  const knots = [[0, 5], [0.3, 40], [0.5, 10], [1, 12]];
  for (const [t, v] of knots) near(throughKnots(knots, t), v, 1e-9, `knot ${t}`);
  for (let t = 0; t <= 1; t += 0.01) assert.ok(throughKnots(knots, t) >= 5 - 1e-9 && throughKnots(knots, t) <= 40 + 1e-9);
});

test('smoothing keeps the ends and calms the middle', () => {
  const rough = Array.from({ length: 101 }, (_, k) => k + (k % 2 ? 4 : -4));
  const calm = smooth(rough, 5);
  assert.equal(calm[0], rough[0]);
  assert.equal(calm[100], rough[100]);
  for (let k = 12; k < 89; k++) near(calm[k], k, 1, `value ${k}`);
});

test('the 3D line runs left to right and keeps lanes a fixed distance apart', () => {
  for (const { id } of COURSES) {
    const world = layOut(madeUpCourse(id, 'marathon'));
    for (let k = 1; k <= STEPS; k++) assert.ok(world.x[k] > world.x[k - 1]);
    for (const t of [0, 0.37, 1]) {
      const [a, b] = [placeAt(world, t, -1), placeAt(world, t, 1)];
      near(Math.hypot(a.x - b.x, a.z - b.z), 2, 1e-9, 'lane gap');
    }
  }
});
