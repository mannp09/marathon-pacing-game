import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGES } from '../src/content/challenges.js';
import { madeUpCourse } from '../src/content/courses.js';
import { preset, settle } from '../src/core/plan.js';
import { goalRange } from '../src/core/race.js';
import { runAll } from '../src/core/setup.js';
import { UNITS } from '../src/core/units.js';

const judge = (challenge, part = {}) => {
  const setup = { ...challenge.setup, ...part };
  const now = { races: runAll(madeUpCourse(setup.course, setup.distance), setup), goal: setup.goal, unit: UNITS.km };
  assert.ok(challenge.status(now).length > 3);
  return challenge.won(now);
};
const minutes = (n) => n * 60;

// Ways to win that touch only what each challenge leaves unlocked.
const ANSWERS = {
  wall: [{ plan: preset('even') }, { plan: preset('negative') }, { plan: preset('effort') }],
  negative: [{ plan: { shape: settle([1.03, 1.02, 1.02, 1.01, 1, 0.99, 0.98, 0.98, 0.97]), hills: false } }, { plan: preset('negative') }],
  climb: [{ plan: preset('effort') }, { plan: { shape: settle([0.95, 0.95, 0.95, 0.95, 0.95, 0.98, 1.15, 1.12, 0.95]), hills: false } }],
  gels: [{ gels: [0.2, 0.45, 0.7] }],
  edge: [{ goal: minutes(192), gels: [0.1, 0.2, 0.31, 0.42, 0.53, 0.64, 0.75] }],
};

test('no challenge is solved before it starts', () => {
  for (const challenge of CHALLENGES) assert.equal(judge(challenge), false, challenge.id);
});

test('every challenge can be won, some in more than one way', () => {
  for (const challenge of CHALLENGES) {
    assert.ok(ANSWERS[challenge.id]?.length, challenge.id);
    ANSWERS[challenge.id].forEach((part, k) => {
      const opens = Object.keys(part);
      assert.ok(!opens.some((key) => challenge.locks.includes(key)), `${challenge.id} answer ${k} uses a locked control`);
      assert.equal(judge(challenge, part), true, `${challenge.id} answer ${k}`);
    });
  }
});

test('even pace alone does not win the climb, and a goal of 3:12 needs more than four gels', () => {
  const by = (id) => CHALLENGES.find((c) => c.id === id);
  assert.equal(judge(by('climb'), { plan: preset('even') }), false);
  assert.equal(judge(by('edge'), { goal: minutes(192) }), false);
});

test('every goal is one the slider can reach', () => {
  for (const { id, setup } of CHALLENGES) {
    const { fastest, slowest } = goalRange(madeUpCourse(setup.course, setup.distance), setup.vo2max);
    assert.ok(setup.goal >= fastest && setup.goal <= slowest, id);
  }
});
