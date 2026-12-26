// The visitor's choices, and what follows from them.

import { edgeGoal, goalRange, run } from './race.js';
import { settle, PRESETS } from './plan.js';
import { RIVALS } from './link.js';

const MINUTE = 60;

/** The first thing anyone sees: a plan that starts too fast, ready to be fixed. */
export const OPENING = {
  course: 'rolling',
  distance: 'marathon',
  vo2max: 50,
  goal: 202 * MINUTE,
  plan: { shape: settle([0.88, 0.9, 0.95, 1, 1.02, 1.04, 1.06, 1.08, 1.07]), hills: false },
  gels: [0.2, 0.4, 0.6, 0.8],
  unit: 'km',
  hidden: [],
};

/** A goal worth pacing: a minute slower than the best an even effort can do. */
export function goodGoal(course, vo2max, gels) {
  return Math.min(edgeGoal(course, vo2max, gels) + MINUTE, goalRange(course, vo2max).slowest);
}

export function keepInRange(goal, { fastest, slowest }) {
  return Math.max(fastest, Math.min(slowest, Math.round(goal / MINUTE) * MINUTE));
}

/** Everyone gets the same course, goal, fitness and gels. Only the pacing differs. */
export function runAll(course, { plan, goal, vo2max, gels }) {
  const races = { you: run(course, plan, goal, vo2max, gels) };
  for (const id of RIVALS) races[id] = run(course, PRESETS[id], goal, vo2max, gels);
  return races;
}
