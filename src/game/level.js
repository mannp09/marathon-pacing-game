// The effort a tank can hold from the gun to the line. It differs from race to race,
// because wind, heat and climbs all cost fuel.

import { fromShape } from '../content/courses.js';
import { Athlete, reachOf } from './athlete.js';
import { STATIONS, VO2MAX } from './rules.js';

const HALF_SHELTERED = 0.5; // about how much of a race is spent behind someone
const SPARE = 0.005; // nobody holds a level exactly, least of all on hills
const known = new Map();

/** @returns {number} the highest level effort that lasts, with a gel from every table */
export function levelOf(race) {
  if (known.has(race.id)) return known.get(race.id);
  const course = fromShape(race.course);
  let low = 0.6;
  let high = 0.9;
  for (let n = 0; n < 16; n++) {
    const effort = (low + high) / 2;
    if (reachOf(new Athlete(VO2MAX), course, effort, { race, heat: 0, shelter: HALF_SHELTERED }, STATIONS) >= course.length) low = effort;
    else high = effort;
  }
  known.set(race.id, low - SPARE);
  return low - SPARE;
}
