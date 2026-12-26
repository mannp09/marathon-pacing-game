// The field. Every rival is worked out before the gun with the same body model, so a
// fast starter really does run dry. Fitness is set so that each one finishes on time.

import { STEPS } from '../core/course.js';
import { Athlete } from './athlete.js';

const STEADY = 0.74;

/** Seconds on the clock at every cut of the course for one runner. */
function times(course, vo2max, { start, end }, stations, road) {
  const body = new Athlete(vo2max);
  const clock = new Float64Array(STEPS + 1);
  let next = 0;
  for (let k = 0; k < STEPS; k++) {
    while (next < stations.length && stations[next] <= k * course.step) {
      body.eat();
      next++;
    }
    const at = (k + 0.5) / STEPS;
    // The start is spent in the first third. What comes after settles toward the end.
    const habit = at < 0.35 ? start : start + (end - start) * Math.min(1, (at - 0.35) / 0.3);
    const here = { slope: course.factors[k], ...road(at) };
    const speed = (Math.min(STEADY * habit, body.ceiling) * body.power) / (3.6 * here.slope * here.drag);
    body.step(course.step / speed, STEADY * habit, here);
    clock[k + 1] = body.seconds;
  }
  return { clock, wall: body.wall };
}

/** @param {(at: number) => {drag: number, heat: number}} road  the weather at a fraction of the course */
export function rivalRun(course, rival, finish, stations, road) {
  let low = 25;
  let high = 95;
  let best;
  let vo2max;
  for (let n = 0; n < 26; n++) {
    vo2max = (low + high) / 2;
    best = times(course, vo2max, rival, stations, road);
    if (best.clock[STEPS] > finish) low = vo2max;
    else high = vo2max;
  }
  // Nudge the clock so the last thousandth is exact.
  const scale = finish / best.clock[STEPS];
  return { ...rival, finish, times: best.clock.map((t) => t * scale), wall: best.wall, vo2max };
}

/** Meters covered on this clock. */
export function metersAt(times, seconds, length) {
  if (seconds <= 0) return 0;
  const last = times.length - 1;
  if (seconds >= times[last]) return length + (seconds - times[last]) * 1.6; // jogs on past the line
  let low = 0;
  let high = last;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (times[middle] <= seconds) low = middle;
    else high = middle;
  }
  return ((low + (seconds - times[low]) / (times[high] - times[low])) / last) * length;
}
