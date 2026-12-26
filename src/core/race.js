// Runs one plan over one course, step by step.

import { FLAT_COST } from './cost.js';
import { climbBetween, sampleAt, STEPS } from './course.js';
import { ABSORB, carbBurn, emptyEffort, GEL, holdable, STORE, topPower } from './fuel.js';
import { planPaces, PRESETS } from './plan.js';

/**
 * @param {number[]} gels  where each gel is taken, as fractions of the course
 * @returns times and fuel at every cut (STEPS + 1 values), effort and pace on
 *   every step, the finish in seconds, and where the store ran out, if it did
 */
export function run(course, plan, goal, vo2max, gels = []) {
  const power = topPower(vo2max);
  const { set, ground, base } = planPaces(course, plan, goal);
  const times = new Float64Array(STEPS + 1);
  const fuel = new Float64Array(STEPS + 1);
  const effort = new Float64Array(STEPS);
  const pace = new Float64Array(STEPS);
  const queue = [...gels].sort((a, b) => a - b);
  let store = STORE;
  let gut = 0;
  let wall = null;
  fuel[0] = 1;

  for (let k = 0; k < STEPS; k++) {
    while (queue.length && queue[0] * STEPS <= k) {
      gut += GEL;
      queue.shift();
    }
    const cost = FLAT_COST * course.factors[k];
    const planned = cost / ground[k] / power;
    // Nobody can work above their own ceiling, and an empty store lowers it.
    const ceiling = wall === null ? 1 : emptyEffort(gut > 0 ? ABSORB : 0, power);
    effort[k] = Math.min(planned, ceiling);
    pace[k] = cost / (effort[k] * power);
    const seconds = pace[k] * course.step;
    const burned = carbBurn(effort[k], power) * seconds;
    const absorbed = Math.min(gut, ABSORB * seconds);
    gut -= absorbed;
    if (wall === null) {
      store = Math.min(STORE, store - burned + absorbed);
      if (store <= 0) {
        store = 0;
        wall = (k + 1) * course.step;
      }
    }
    times[k + 1] = times[k] + seconds;
    fuel[k + 1] = store / STORE;
  }

  // Running dry on the line itself costs nothing, so it is not a wall.
  if (wall !== null && wall >= course.length - 1e-6) wall = null;
  return { course, set, base, times, fuel, effort, pace, wall, finish: times[STEPS] };
}

/** Meters covered after this many seconds. */
export function distanceAt(race, seconds) {
  const { times, course } = race;
  if (seconds <= 0) return 0;
  if (seconds >= race.finish) return course.length;
  let low = 0;
  let high = STEPS;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (times[middle] <= seconds) low = middle;
    else high = middle;
  }
  return (low + (seconds - times[low]) / (times[high] - times[low])) * course.step;
}

/** Seconds on the clock at this many meters. */
export const timeAt = (race, meters) => sampleAt(race.times, meters / race.course.length);

/** Everything worth showing about a runner at one moment. */
export function snapshot(race, seconds) {
  const meters = distanceAt(race, seconds);
  const k = Math.min(STEPS - 1, Math.floor(meters / race.course.step));
  return {
    meters,
    fuel: sampleAt(race.fuel, meters / race.course.length),
    pace: race.pace[k],
    effort: race.effort[k],
    grade: race.course.grades[k],
    walled: race.wall !== null && meters >= race.wall,
    done: seconds >= race.finish,
  };
}

/** One row per kilometer or mile. The last row is whatever is left over. */
export function splits(race, unit) {
  const rows = [];
  const { length } = race.course;
  for (let from = 0; from < length - 1; from += unit) {
    const to = Math.min(length, from + unit);
    const seconds = timeAt(race, to) - timeAt(race, from);
    const first = Math.floor(from / race.course.step);
    const last = Math.min(STEPS, Math.ceil(to / race.course.step));
    let work = 0;
    for (let k = first; k < last; k++) work += race.effort[k];
    rows.push({
      from,
      to,
      seconds,
      pace: seconds / (to - from),
      clock: timeAt(race, to),
      effort: work / (last - first),
      fuel: sampleAt(race.fuel, to / length),
      ...climbBetween(race.course, from, to),
    });
  }
  return rows;
}

export function halves(race) {
  const first = timeAt(race, race.course.length / 2);
  return [first, race.finish - first];
}

/** Total energy of the course in J per kg, at any pace. */
const courseEnergy = (course) => course.factors.reduce((sum, f) => sum + f, 0) * course.step * FLAT_COST;

/** The fastest and slowest goals worth offering, in whole minutes, as seconds. */
export function goalRange(course, vo2max) {
  const energy = courseEnergy(course);
  const power = topPower(vo2max);
  let low = 60;
  let high = 60 * 60 * 40;
  for (let k = 0; k < 50; k++) {
    const middle = (low + high) / 2;
    if (energy / (middle * power) > holdable(middle)) low = middle;
    else high = middle;
  }
  const fastest = Math.ceil(high / 60) * 60;
  return { fastest, slowest: Math.ceil((fastest * 1.7) / 60) * 60 };
}

/** The fastest whole-minute goal that an even effort can finish without running dry. */
export function edgeGoal(course, vo2max, gels) {
  const { fastest, slowest } = goalRange(course, vo2max);
  let low = fastest / 60;
  let high = slowest / 60;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (run(course, PRESETS.effort, middle * 60, vo2max, gels).wall === null) high = middle;
    else low = middle + 1;
  }
  return low * 60;
}
