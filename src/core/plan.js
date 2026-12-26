// A pacing plan is a shape, not a speed: nine numbers spread along the course,
// each a pace relative to the others (1.05 is 5% slower than 1). The goal time
// sets the speed. Going faster in one place therefore always means going slower
// in the others, and the planned finish never moves.

import { STEPS } from './course.js';

export const HANDLES = 9;
export const SLOWEST = 1.35;
export const FASTEST = 0.75;

// How much each handle counts at each step: a Catmull-Rom spline, which passes
// through every handle and is linear in their values. The ends mirror inward.
const WEIGHTS = Array.from({ length: STEPS }, (_, k) => {
  const at = ((k + 0.5) / STEPS) * (HANDLES - 1);
  const j = Math.min(HANDLES - 2, Math.floor(at));
  const u = at - j;
  const spread = [
    (-u + 2 * u * u - u ** 3) / 2,
    (2 - 5 * u * u + 3 * u ** 3) / 2,
    (u + 4 * u * u - 3 * u ** 3) / 2,
    (-u * u + u ** 3) / 2,
  ];
  const row = new Float64Array(HANDLES);
  spread.forEach((w, n) => {
    const handle = j - 1 + n;
    if (handle < 0) {
      row[0] += 2 * w;
      row[1] -= w;
    } else if (handle >= HANDLES) {
      row[HANDLES - 1] += 2 * w;
      row[HANDLES - 2] -= w;
    } else row[handle] += w;
  });
  return row;
});

const ramp = (first, last) => Array.from({ length: HANDLES }, (_, k) => first + ((last - first) * k) / (HANDLES - 1));

/** The three rivals, and the starting points offered for the visitor's own plan. */
export const PRESETS = {
  even: { name: 'Even Pace', shape: ramp(1, 1), hills: false },
  effort: { name: 'Even Effort', shape: ramp(1, 1), hills: true },
  negative: { name: 'Negative Split', shape: ramp(1.05, 0.95), hills: false },
  positive: { name: 'Positive Split', shape: ramp(0.86, 1.14), hills: false },
};

export const preset = (id) => ({ shape: [...PRESETS[id].shape], hills: PRESETS[id].hills });

/** The shape read at every step, before the goal time is applied. */
const relative = (shape) => WEIGHTS.map((row) => row.reduce((sum, w, j) => sum + w * shape[j], 0));

/** Seconds per meter that a handle value of 1 stands for, so the plan ends on the goal. */
export function basePace(course, plan, goal) {
  const values = relative(plan.shape);
  let total = 0;
  for (let k = 0; k < STEPS; k++) total += values[k] * (plan.hills ? course.factors[k] : 1);
  return goal / (total * course.step);
}

/**
 * The plan in seconds per meter at every step. `set` is what the runner aims
 * for; `ground` is what a watch would show. They differ only when the plan
 * gives time back to the hills.
 */
export function planPaces(course, plan, goal) {
  const base = basePace(course, plan, goal);
  const set = relative(plan.shape).map((v) => v * base);
  const ground = plan.hills ? set.map((p, k) => p * course.factors[k]) : set;
  return { base, set, ground };
}

/** Scale a shape so its mean is 1. Only the ratios carry meaning. */
export function settle(shape) {
  const mean = shape.reduce((a, b) => a + b, 0) / shape.length;
  return shape.map((v) => v / mean);
}

/** Move one handle to a pace in seconds per meter. The others share the difference. */
export function moveHandle(course, plan, goal, handle, pace) {
  // The planned time is base * (rest + own * value) = goal, and base * value is
  // the pace asked for. Two equations, one unknown.
  let rest = 0;
  let own = 0;
  WEIGHTS.forEach((row, k) => {
    const factor = (plan.hills ? course.factors[k] : 1) * course.step;
    row.forEach((w, j) => {
      if (j === handle) own += w * factor;
      else rest += w * factor * plan.shape[j];
    });
  });
  const others = plan.shape.filter((_, j) => j !== handle);
  const typical = others.reduce((a, b) => a + b, 0) / others.length;
  const left = goal - pace * own;
  const wanted = left > 0 ? (pace * rest) / left : Infinity;
  const value = Math.max(typical * FASTEST, Math.min(typical * SLOWEST, wanted));
  return { ...plan, shape: settle(plan.shape.map((v, j) => (j === handle ? value : v))) };
}
