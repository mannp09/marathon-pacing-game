// The road as the game draws it: a marathon folded into a few hundred strides, with
// hills drawn steeper than life. x is right, y is up, and the race heads toward -z.

import { sampleAt, smooth, throughKnots } from '../core/course.js';

export const LONG = 820; // units from start to finish; a runner is 1.8 tall
export const CUTS = 1640;
const STEEPEST = 0.19;
const MOST = 9; // hills are never drawn more than this many times too tall
const TIGHTEST = 1 / 105; // the sharpest bend

export function makeTrack(course, shape) {
  // Swing the line from side to side as far as the sharpest bend allows.
  const side = Array.from({ length: CUTS + 1 }, (_, k) => throughKnots(shape.path, k / CUTS));
  const calm = smooth(side, 30);
  let bend = 0;
  const step = LONG / CUTS;
  for (let k = 1; k < CUTS; k++) bend = Math.max(bend, Math.abs(calm[k + 1] - 2 * calm[k] + calm[k - 1]) / (step * step));
  const swing = TIGHTEST / bend;

  const scale = LONG / course.length;
  const grade = Math.max(...course.grades.map(Math.abs));
  const tall = scale * Math.min(MOST, STEEPEST / grade);
  const y = smooth(Array.from({ length: CUTS + 1 }, (_, k) => (sampleAt(course.elevation, k / CUTS) - course.low) * tall), 6);

  // Walk along the line so that every cut is the same distance from the last.
  const x = new Float64Array(CUTS + 1);
  const z = new Float64Array(CUTS + 1);
  const angle = new Float64Array(CUTS + 1);
  for (let k = 0; k <= CUTS; k++) {
    const a = Math.max(0, k - 1);
    const b = Math.min(CUTS, k + 1);
    angle[k] = Math.asin(Math.max(-0.9, Math.min(0.9, ((calm[b] - calm[a]) * swing) / ((b - a) * step))));
    if (k) {
      const mean = (angle[k] + angle[k - 1]) / 2;
      x[k] = x[k - 1] + Math.sin(mean) * step;
      z[k] = z[k - 1] - Math.cos(mean) * step;
    }
  }
  return { x, y, z, angle, step, scale, length: course.length, top: Math.max(...y) };
}

/** Where something stands: `along` in units from the start, `lane` units to the right. The road runs on past both ends. */
export function spot(track, along, lane = 0, out = {}) {
  const at = Math.max(0, Math.min(CUTS - 1e-6, along / track.step));
  const k = Math.floor(at);
  const u = at - k;
  const mix = (list) => list[k] + (list[k + 1] - list[k]) * u;
  const angle = mix(track.angle);
  const past = along - at * track.step;
  out.angle = angle;
  out.slope = (track.y[k + 1] - track.y[k]) / track.step;
  out.x = mix(track.x) + Math.cos(angle) * lane + Math.sin(angle) * past;
  out.y = mix(track.y);
  out.z = mix(track.z) + Math.sin(angle) * lane - Math.cos(angle) * past;
  return out;
}
