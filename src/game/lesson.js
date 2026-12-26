// What a race was about, in one or two plain sentences, and how it went by the numbers.

import { sampleAt } from '../core/course.js';
import { FLAT_COST } from '../core/cost.js';
import { carbShare, GEL } from '../core/fuel.js';
import { clock, gap } from '../core/units.js';
import { KICK } from './contest.js';

/** How far one gel carries a runner at an effort they can hold, in meters. */
export const GEL_METERS = GEL / (FLAT_COST * carbShare(0.75));

const mean = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);

/** Time for every 5 km, and the last bit. */
export function fives(contest) {
  const { length } = contest.course;
  const at = (meters) => sampleAt(contest.trace, meters / length);
  const rows = [];
  for (let from = 0; from < length - 1; from += 5000) {
    const to = Math.min(length, from + 5000);
    rows.push({ to, pace: (at(to) - at(from)) / (to - from) });
  }
  return rows;
}

export function halves(contest) {
  const first = sampleAt(contest.trace, 0.5);
  return [first, contest.finish - first];
}

export function lesson(contest) {
  const { body, taken, race } = contest;
  const efforts = contest.efforts.slice(0, -Math.ceil(KICK / contest.course.step)); // the kick does not count
  const missed = taken.filter((how) => how === 'missed').length;
  const percent = (list) => `${Math.round(mean(list) * 100)}%`;
  const half = efforts.length >> 1;
  const wall = body.wall !== null && body.wall < contest.course.length - 1500 ? body.wall : null;
  if (wall !== null) {
    const before = efforts.slice(0, Math.floor(wall / contest.course.step));
    if (missed >= 3) return `Empty at ${Math.round(wall / 1000)} km, with ${missed} tables missed. Each gel is worth about ${Math.round(GEL_METERS / 1000)} km.`;
    return `Empty at ${Math.round(wall / 1000)} km. You were at ${percent(before)} effort until then. Somewhere near 75% lasts all the way.`;
  }
  if (missed >= 2) return `You missed ${missed} tables. Each gel is worth about ${Math.round(GEL_METERS / 1000)} km of running.`;
  if (body.fuel > 0.07) return `You finished with ${Math.round(body.fuel * 100)}% still in the tank. That was speed you could have used.`;
  const [first, second] = halves(contest);
  const early = mean(efforts.slice(0, half));
  const late = mean(efforts.slice(half));
  if (early - late > 0.035) return `You worked at ${percent(efforts.slice(0, half))} early and ${percent(efforts.slice(half))} late. The same fuel goes further when it is spent evenly.`;
  if (race.wind && contest.sheltered / contest.ticks < 0.35) return 'You ran most of it alone. Behind another runner the wind costs almost nothing.';
  const sorted = efforts.slice(12).sort((a, b) => a - b); // past the first kilometer
  const [low, high] = [sorted[Math.floor(sorted.length * 0.1)], sorted[Math.floor(sorted.length * 0.9)]];
  if (high - low > 0.07) return `Your effort swung between ${Math.round(low * 100)}% and ${Math.round(high * 100)}%. Holding it level is faster, hills and all.`;
  return Math.abs(first - second) < 90
    ? `Both halves within ${gap(first - second)}. That is how it is done.`
    : `Halves of ${clock(first)} and ${clock(second)}, on an even effort. That is how it is done.`;
}
