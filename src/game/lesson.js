// What a race was about, in one or two plain sentences, and how it went by the numbers.

import { sampleAt } from '../core/course.js';
import { FLAT_COST } from '../core/cost.js';
import { carbShare, GEL } from '../core/fuel.js';
import { clock, gap } from '../core/units.js';
import { KICK } from './contest.js';
import { levelOf } from './level.js';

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

const percent = (effort) => `${Math.round(effort * 100)}%`;
const tables = (n) => (n === 1 ? 'a table' : `${n} tables`);
const worth = () => `Each gel is worth about ${Math.round(GEL_METERS / 1000)} km.`;

/** What the middle eight tenths of the race were run at. */
function swing(efforts) {
  const sorted = efforts.slice(12).sort((a, b) => a - b); // past the first kilometer
  return [sorted[Math.floor(sorted.length * 0.1)], sorted[Math.floor(sorted.length * 0.9)]];
}

/** The tank ran dry on the way. */
function empty(contest, missed) {
  const { body, course, efforts, race } = contest;
  const left = course.length - body.wall;
  if (left < KICK) {
    const short = `${Math.max(100, Math.round(left / 100) * 100)} m from the line`;
    return missed
      ? `Empty ${short}, and you missed ${tables(missed)}. One more gel would have carried you in.`
      : `Empty ${short}. Start the kick a little later, or save a little more for it.`;
  }
  const at = `Empty at ${Math.round(body.wall / 1000)} km`;
  const before = mean(efforts.slice(0, Math.floor(body.wall / course.step)));
  const level = Math.floor(levelOf(race) * 100) / 100;
  const hard = before > level + 0.015;
  if (missed && !hard) return `${at}, after missing ${tables(missed)}. ${worth()}`;
  if (Math.round(before * 100) > Math.round(level * 100)) return `${at}. You were at ${percent(before)} effort until then${missed ? `, and missed ${tables(missed)}` : ''}. About ${percent(level)} lasts all the way here.`;
  return `${at}. Your effort was right on average, but it swung. The peaks burn the most.`;
}

export function lesson(contest) {
  const { body, taken, race, place } = contest;
  const missed = taken.filter((how) => how === 'missed').length;
  if (body.wall !== null) return empty(contest, missed);
  if (body.fuel > 0.07) return `You finished with ${Math.round(body.fuel * 100)}% still in the tank. That was speed you could have used.`;
  if (missed) return `You missed ${tables(missed)}. ${worth()}`;
  const efforts = contest.efforts.slice(0, -Math.ceil(KICK / contest.course.step)); // the kick does not count
  const [early, late] = [efforts.slice(0, efforts.length >> 1), efforts.slice(efforts.length >> 1)].map(mean);
  if (early - late > 0.035) return `You worked at ${percent(early)} early and ${percent(late)} late. The same fuel goes further when it is spent evenly.`;
  if (race.wind && contest.sheltered / contest.ticks < 0.35) return 'You ran most of it alone. Behind another runner the wind costs almost nothing.';
  const [low, high] = swing(efforts);
  if (high - low > 0.07) return `Your effort swung between ${percent(low)} and ${percent(high)}. Holding it level is faster, hills and all.`;
  const [first, second] = halves(contest);
  const how = Math.abs(first - second) < 90 ? `Both halves within ${gap(first - second)}` : `Halves of ${clock(first)} and ${clock(second)}, on an even effort`;
  return `${how}. ${place === 1 ? 'That is how it is done.' : 'Well paced. A little more effort would still last.'}`;
}
