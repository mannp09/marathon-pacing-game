import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, DISTANCES, madeUpCourse } from '../src/content/courses.js';
import { FLAT_COST } from '../src/core/cost.js';
import { STEPS } from '../src/core/course.js';
import { holdable, topPower } from '../src/core/fuel.js';
import { FITNESS } from '../src/core/link.js';
import { preset, PRESETS } from '../src/core/plan.js';
import { distanceAt, edgeGoal, goalRange, halves, run, snapshot, splits, timeAt } from '../src/core/race.js';
import { goodGoal, OPENING, runAll } from '../src/core/setup.js';
import { UNITS } from '../src/core/units.js';
import { flat, FOUR_GELS, near, ramp } from './helpers.js';

const each = (visit) => COURSES.forEach(({ id }) => DISTANCES.forEach((d) => visit(madeUpCourse(id, d.id), `${id} ${d.id}`)));

test('a runner who never runs dry finishes on the goal', () => {
  const race = run(flat(), PRESETS.even, 14400, 50, FOUR_GELS);
  assert.equal(race.wall, null);
  near(race.finish, 14400, 1e-6, 'finish');
});

test('nobody ever beats the goal, and only the wall or the ceiling makes them miss it', () => {
  each((course, name) => {
    for (const [id, plan] of Object.entries(PRESETS)) {
      const goal = goodGoal(course, 50, FOUR_GELS);
      const race = run(course, plan, goal, 50, FOUR_GELS);
      assert.ok(race.finish >= goal - 1e-6, `${name} ${id}`);
      if (race.finish > goal + 1) assert.ok(race.wall !== null || Math.max(...race.effort) > 1 - 1e-9, `${name} ${id}`);
    }
  });
});

test('fuel only ever sits between empty and full, and stays empty after the wall', () => {
  each((course) => {
    const race = run(course, PRESETS.positive, goalRange(course, 50).fastest, 50, FOUR_GELS);
    race.fuel.forEach((f, k) => {
      assert.ok(f >= 0 && f <= 1);
      if (race.wall !== null && k * course.step >= race.wall) assert.equal(f, 0);
    });
  });
});

test('after the wall the runner slows to about half effort', () => {
  const race = run(flat(), PRESETS.even, 11400, 50);
  const after = Math.ceil(race.wall / race.course.step);
  assert.ok(race.effort[after] <= 0.55);
  assert.ok(race.pace[after] > race.pace[0] * 1.3);
});

test('for one goal time, even effort leaves the most fuel', () => {
  each((course, name) => {
    const goal = goodGoal(course, 50, []) + 3600;
    const left = (plan) => run(course, plan, goal, 50).fuel[STEPS];
    const best = left(PRESETS.effort);
    for (const id of ['even', 'negative', 'positive']) assert.ok(best >= left(PRESETS[id]) - 1e-6, `${name} ${id}`);
  });
});

test('a gentle negative split has more in the tank at 30 km than even pace', () => {
  const at30 = (plan) => snapshot(run(flat(), plan, 13000, 50), timeAt(run(flat(), plan, 13000, 50), 30000)).fuel;
  assert.ok(at30(PRESETS.negative) > at30(PRESETS.even));
  assert.ok(at30(PRESETS.even) > at30(PRESETS.positive));
});

test('gels help, and gels that come too late do not', () => {
  const course = madeUpCourse('rolling', 'marathon');
  const finish = (gels) => run(course, PRESETS.effort, 12420, 50, gels).finish;
  assert.ok(finish([0.2, 0.45, 0.7]) < finish([]));
  assert.ok(finish([0.9, 0.94, 0.98]) > finish([0.2, 0.45, 0.7]) + 300);
});

test('the gut limits how fast gels arrive', () => {
  const course = flat();
  const spread = run(course, PRESETS.even, 12600, 50, [0.1, 0.25, 0.4, 0.55]);
  const heaped = run(course, PRESETS.even, 12600, 50, [0.55, 0.55, 0.55, 0.55]);
  const at = Math.round(STEPS * 0.62);
  assert.ok(heaped.fuel[at] < spread.fuel[at]);
});

test('effort follows the slope at a steady pace', () => {
  const up = run(ramp(0.04), PRESETS.even, 18000, 50);
  const level = run(flat(), PRESETS.even, 18000, 50);
  assert.ok(up.effort[0] > level.effort[0] * 1.2);
  near(level.effort[0], (FLAT_COST * 42195) / 18000 / topPower(50), 1e-9, 'flat effort');
});

test('clock and distance are inverses', () => {
  const race = run(madeUpCourse('climb', 'marathon'), PRESETS.positive, 12420, 50, FOUR_GELS);
  for (let m = 0; m <= 42000; m += 1370) near(distanceAt(race, timeAt(race, m)), m, 1e-6, 'meters');
  assert.equal(distanceAt(race, -5), 0);
  assert.equal(distanceAt(race, 1e9), race.course.length);
});

test('splits add up to the finish, in both units', () => {
  const race = run(madeUpCourse('rolling', 'marathon'), PRESETS.negative, 12120, 50, FOUR_GELS);
  for (const [id, count] of [['km', 43], ['mi', 27]]) {
    const rows = splits(race, UNITS[id].meters);
    assert.equal(rows.length, count);
    near(rows.reduce((sum, r) => sum + r.seconds, 0), race.finish, 1e-6, id);
    near(rows.at(-1).clock, race.finish, 1e-6, `${id} clock`);
    assert.equal(rows.at(-1).to, race.course.length);
  }
  const [first, second] = halves(race);
  near(first + second, race.finish, 1e-9, 'halves');
});

test('goals stay within what a runner of this fitness can hold', () => {
  each((course, name) => {
    let last = Infinity;
    for (const vo2max of FITNESS) {
      const { fastest, slowest } = goalRange(course, vo2max);
      assert.ok(fastest < last && slowest > fastest, `${name} ${vo2max}`);
      last = fastest;
      const race = run(course, PRESETS.effort, fastest, vo2max, []);
      assert.ok(race.effort[0] <= holdable(fastest) + 1e-6, `${name} ${vo2max}`);
      const edge = edgeGoal(course, vo2max, FOUR_GELS);
      assert.equal(edge % 60, 0);
      assert.equal(run(course, preset('effort'), edge, vo2max, FOUR_GELS).wall, null);
      if (edge > fastest) assert.notEqual(run(course, preset('effort'), edge - 60, vo2max, FOUR_GELS).wall, null);
    }
  });
});

test('with four gels, even the fastest half marathon does not empty the tank', () => {
  for (const { id } of COURSES) {
    const course = madeUpCourse(id, 'half');
    for (const plan of Object.values(PRESETS)) assert.equal(run(course, plan, goalRange(course, 50).fastest, 50, FOUR_GELS).wall, null);
  }
});

test('the opening scene tells its story: a fast start loses, slowing for hills wins', () => {
  const course = madeUpCourse(OPENING.course, OPENING.distance);
  const races = runAll(course, OPENING);
  assert.ok(races.you.wall !== null && races.positive.finish > races.negative.finish);
  assert.equal(run(course, PRESETS.effort, OPENING.goal, OPENING.vo2max, OPENING.gels).wall, null);
});

test('on a late climb, a negative split in pace loses to even pace', () => {
  const course = madeUpCourse('climb', 'marathon');
  const finish = (id) => run(course, PRESETS[id], 12420, 50, FOUR_GELS).finish;
  assert.ok(finish('effort') < finish('even') && finish('even') < finish('negative'));
});

test('on the flat, a gentle negative split costs almost nothing', () => {
  const left = (id) => run(madeUpCourse('flat', 'marathon'), PRESETS[id], 12240, 50, FOUR_GELS).fuel[STEPS];
  assert.ok(left('even') - left('negative') < 0.01);
});
