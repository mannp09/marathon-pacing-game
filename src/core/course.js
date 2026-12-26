// A course is a line on the ground cut into equal steps, with a height at every
// cut and a grade for every step.

import { gradeFactor } from './cost.js';

export const STEPS = 480;

/**
 * @param {object} raw
 * @param {number} raw.length  meters
 * @param {number[]} raw.elevation  meters, STEPS + 1 values
 * @param {{x: number, y: number}[]} raw.path  where the line goes, STEPS + 1 points, any unit
 */
export function buildCourse({ id, name, length, elevation, path }) {
  const step = length / STEPS;
  const grades = new Float64Array(STEPS);
  const factors = new Float64Array(STEPS);
  let climb = 0;
  let drop = 0;
  for (let k = 0; k < STEPS; k++) {
    const rise = elevation[k + 1] - elevation[k];
    grades[k] = rise / step;
    factors[k] = gradeFactor(grades[k]);
    if (rise > 0) climb += rise;
    else drop -= rise;
  }
  return {
    id, name, length, step, elevation, path, grades, factors, climb, drop,
    low: Math.min(...elevation),
    high: Math.max(...elevation),
  };
}

/** Read a list of evenly spaced values at any fraction from 0 to 1. */
export function sampleAt(values, fraction) {
  const at = Math.max(0, Math.min(1, fraction)) * (values.length - 1);
  const k = Math.min(values.length - 2, Math.floor(at));
  return values[k] + (values[k + 1] - values[k]) * (at - k);
}

/** Climb and drop between two distances, in meters. */
export function climbBetween(course, from, to) {
  const at = (meters) => sampleAt(course.elevation, meters / course.length);
  let up = 0;
  let down = 0;
  let last = at(from);
  const cuts = Math.max(1, Math.ceil((to - from) / course.step));
  for (let k = 1; k <= cuts; k++) {
    const next = at(from + ((to - from) * k) / cuts);
    if (next > last) up += next - last;
    else down += last - next;
    last = next;
  }
  return { up, down };
}

/** Smooth values with a sliding mean, run twice. The ends stay put. */
export function smooth(values, reach) {
  let out = Array.from(values);
  for (let pass = 0; pass < 2; pass++) {
    const sums = [0];
    for (const v of out) sums.push(sums[sums.length - 1] + v);
    out = out.map((_, k) => {
      const r = Math.min(reach, k, out.length - 1 - k);
      return (sums[k + r + 1] - sums[k - r]) / (2 * r + 1);
    });
  }
  return out;
}

/** A smooth curve through [position, value] knots, flat at every knot that is a peak or a dip. */
export function throughKnots(knots, t) {
  let k = 0;
  while (k < knots.length - 2 && t > knots[k + 1][0]) k++;
  const slope = (a, b) => (b[1] - a[1]) / (b[0] - a[0]);
  const tangent = (j) => {
    if (j === 0) return slope(knots[0], knots[1]);
    if (j === knots.length - 1) return slope(knots[j - 1], knots[j]);
    const before = slope(knots[j - 1], knots[j]);
    const after = slope(knots[j], knots[j + 1]);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const [x0, y0] = knots[k];
  const [x1, y1] = knots[k + 1];
  const w = x1 - x0;
  const u = Math.max(0, Math.min(1, (t - x0) / w));
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * w * tangent(k)
    + (3 * u2 - 2 * u3) * y1 + (u3 - u2) * w * tangent(k + 1);
}
