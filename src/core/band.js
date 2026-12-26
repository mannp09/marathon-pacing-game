// The pace band: what the clock should say at every kilometer or mile if the
// plan holds. It knows nothing about fuel.

import { sampleAt } from './course.js';
import { planPaces } from './plan.js';
import { clock, distance, goalClock } from './units.js';

export function bandRows(course, plan, goal, unit) {
  const times = [0];
  for (const p of planPaces(course, plan, goal).ground) times.push(times.at(-1) + p * course.step);
  const rows = [];
  let before = 0;
  for (let n = 1; before < course.length - 1; n++) {
    const to = Math.min(course.length, n * unit.meters);
    const whole = to === n * unit.meters;
    const at = sampleAt(times, to / course.length);
    rows.push({
      mark: whole ? String(n) : distance(to, unit),
      split: clock(at - sampleAt(times, before / course.length)),
      clock: clock(at),
    });
    before = to;
  }
  return rows;
}

export const bandTitle = (course, unit, goal) => `${course.name}, ${distance(course.length, unit)} ${unit.short}, Goal ${goalClock(goal)}`;

export function bandText(course, plan, goal, unit) {
  return [
    bandTitle(course, unit, goal),
    `${unit.short.padStart(5)}  ${'split'.padStart(6)}  ${'clock'.padStart(8)}`,
    ...bandRows(course, plan, goal, unit).map((r) => `${r.mark.padStart(5)}  ${r.split.padStart(6)}  ${r.clock.padStart(8)}`),
  ].join('\n');
}
