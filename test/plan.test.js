import { test } from 'node:test';
import assert from 'node:assert/strict';
import { madeUpCourse } from '../src/content/courses.js';
import { FASTEST, HANDLES, moveHandle, planPaces, preset, PRESETS, SLOWEST } from '../src/core/plan.js';
import { near } from './helpers.js';

const course = madeUpCourse('rolling', 'marathon');
const GOAL = 12000;
const planned = (plan, goal = GOAL) => planPaces(course, plan, goal).ground.reduce((sum, p) => sum + p * course.step, 0);

test('every plan adds up to the goal time, before and after a drag', () => {
  for (const id of Object.keys(PRESETS)) {
    let plan = preset(id);
    near(planned(plan), GOAL, 1e-6, id);
    for (let k = 0; k < HANDLES; k++) {
      plan = moveHandle(course, plan, GOAL, k, 0.25 + 0.01 * k);
      near(planned(plan), GOAL, 1e-6, `${id}, handle ${k}`);
    }
  }
});

test('a dragged point lands on the pace asked for', () => {
  for (const id of ['even', 'effort', 'positive']) {
    for (let k = 0; k < HANDLES; k++) {
      const plan = moveHandle(course, preset(id), GOAL, k, 0.27);
      near(plan.shape[k] * planPaces(course, plan, GOAL).base, 0.27, 1e-9, `${id}, handle ${k}`);
    }
  }
});

test('going faster in one place slows every other point', () => {
  const before = preset('even');
  const base = planPaces(course, before, GOAL).base;
  const after = moveHandle(course, before, GOAL, 2, base * 0.9);
  const newBase = planPaces(course, after, GOAL).base;
  after.shape.forEach((v, k) => assert.ok(k === 2 ? v * newBase < base : v * newBase > base));
});

test('a wild drag stops at the limits', () => {
  for (const pace of [-5, 0, 1e-6, 50, 1e9]) {
    const { shape } = moveHandle(course, preset('even'), GOAL, 4, pace);
    const ratio = shape[4] / shape[0];
    assert.ok(ratio >= FASTEST - 1e-9 && ratio <= SLOWEST + 1e-9, `ratio ${ratio}`);
  }
});

test('dragging a point back where it was restores the plan', () => {
  const start = preset('negative');
  const base = planPaces(course, start, GOAL).base;
  const there = moveHandle(course, start, GOAL, 3, 0.26);
  const back = moveHandle(course, there, GOAL, 3, start.shape[3] * base);
  back.shape.forEach((v, k) => near(v, start.shape[k], 1e-9, `point ${k}`));
});

test('slowing for hills makes the ground pace follow the slope', () => {
  const { set, ground } = planPaces(course, preset('effort'), GOAL);
  course.grades.forEach((g, k) => {
    if (g > 0.005) assert.ok(ground[k] > set[k]);
    if (g < -0.005) assert.ok(ground[k] < set[k]);
  });
});
