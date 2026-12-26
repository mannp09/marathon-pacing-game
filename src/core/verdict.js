// One or two plain sentences about how the visitor's race went.

import { STEPS } from './course.js';
import { clock, distance, gap, goalClock } from './units.js';

/** How far off the plan a runner finished, in seconds. Under one counts as on time. */
export const lost = (race, goal) => (race.finish - goal < 1 ? 0 : race.finish - goal);

export function verdict(you, rivals, goal, unit) {
  const late = lost(you, goal);
  if (you.wall !== null) {
    const where = `${distance(you.wall, unit)} ${unit.short}`;
    const tip = advice(you);
    return `Your tank runs dry at ${where}. You finish in ${clock(you.finish)}, ${gap(late)} behind the plan. ${tip}`;
  }
  if (late) return `A hill asks for more than you have. You finish in ${clock(you.finish)}, ${gap(late)} behind the plan. Ease off on the climbs.`;
  const beaten = rivals.filter((r) => lost(r, goal)).length;
  const left = Math.round(you.fuel[STEPS] * 100);
  const tank = left < 1 ? 'an empty tank, right on the line' : `${left}% of the tank left`;
  if (rivals.length && beaten === rivals.length) return `You make ${goalClock(goal)} with ${tank}. Every rival falls behind.`;
  if (beaten) return `You make ${goalClock(goal)} with ${tank}. ${beaten} of ${rivals.length} rivals ${beaten === 1 ? 'falls' : 'fall'} behind.`;
  return `You make ${goalClock(goal)} with ${tank}. ${rivals.length ? 'So does everyone. ' : ''}Try a faster goal.`;
}

/** The change most likely to help, judged from where the effort went. */
function advice(race) {
  const mean = (from, to) => {
    const part = race.effort.slice(from, to);
    return part.reduce((a, b) => a + b, 0) / part.length;
  };
  const before = Math.floor(race.wall / race.course.step);
  const third = Math.max(1, Math.floor(before / 3));
  if (mean(0, third) > mean(third, before) * 1.02) return 'Slow the start.';
  const swing = Math.max(...race.effort.slice(0, before)) / mean(0, before);
  if (swing > 1.09) return 'Ease off on the climbs.';
  return 'Pick a slower goal or add a gel.';
}
