import { test } from 'node:test';
import assert from 'node:assert/strict';
import { madeUpCourse } from '../src/content/courses.js';
import { bandRows, bandText } from '../src/core/band.js';
import { preset } from '../src/core/plan.js';
import { OPENING, runAll } from '../src/core/setup.js';
import { clock, gap, goalClock, pace, UNITS } from '../src/core/units.js';
import { verdict } from '../src/core/verdict.js';

test('times and paces read the way runners write them', () => {
  assert.equal(clock(0), '0:00');
  assert.equal(clock(3599.6), '1:00:00');
  assert.equal(clock(11225), '3:07:05');
  assert.equal(goalClock(12120), '3:22');
  assert.equal(pace(0.3, UNITS.km), '5:00');
  assert.equal(pace(0.3, UNITS.mi), '8:03');
  assert.equal(gap(-59.4), '59 s');
  assert.equal(gap(59.6), '1:00');
});

test('the pace band ends on the goal and follows the plan, wall or no wall', () => {
  const course = madeUpCourse('rolling', 'marathon');
  for (const [unit, count] of [[UNITS.km, 43], [UNITS.mi, 27]]) {
    const rows = bandRows(course, OPENING.plan, OPENING.goal, unit);
    assert.equal(rows.length, count);
    assert.equal(rows.at(-1).clock, '3:22:00');
  }
  assert.equal(bandRows(course, preset('even'), 42195 * 0.3, UNITS.km)[9].clock, '50:00');
  const text = bandText(course, OPENING.plan, OPENING.goal, UNITS.km).split('\n');
  assert.equal(text[0], 'Rolling Hills, 42.2 km, Goal 3:22');
  assert.equal(text.length, 45);
  assert.equal(bandRows(madeUpCourse('flat', 'half'), preset('even'), 6000, UNITS.km).at(-1).mark, '21.1');
});

test('the verdict says what happened and what to try', () => {
  const say = (part) => {
    const setup = { ...OPENING, ...part };
    const { you, ...rivals } = runAll(madeUpCourse(setup.course, setup.distance), setup);
    return verdict(you, Object.values(rivals), setup.goal, UNITS.km);
  };
  assert.match(say({}), /^Your tank runs dry at 37\.\d km\. .*behind the plan\. Slow the start\.$/);
  assert.match(say({ plan: preset('even') }), /Ease off on the climbs\.$/);
  assert.match(say({ plan: preset('effort') }), /^You make 3:22 .*Every rival falls behind\.$/);
  assert.match(say({ plan: preset('effort'), goal: 200 * 60 }), /Pick a slower goal or add a gel\.$/);
  assert.match(say({ plan: preset('even'), goal: 240 * 60 }), /So does everyone\. Try a faster goal\.$/);
  assert.match(say({ plan: preset('positive'), distance: 'half', goal: 85 * 60 }), /asks for more than you have/);
});
