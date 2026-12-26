// The two places to read: how it went, and what to run next.

import { RACES } from '../content/races.js';
import { fromShape } from '../content/courses.js';
import { MEDALS, medalFor } from '../game/contest.js';
import { fives, lesson } from '../game/lesson.js';
import { clock, gap } from '../core/units.js';
import { ordinal } from './hud.js';
import { outline } from './strip.js';

const $ = (id) => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';

function shape(name, attributes, text) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function part(name, className, text) {
  const node = document.createElement(name);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function badge(place) {
  const medal = medalFor(place);
  return medal ? part('span', `medal ${medal}`, String(place)) : null;
}

const TITLES = ['You Won', 'Second Place', 'Third Place'];
export const titleOf = (place) => TITLES[place - 1] ?? `${place}${ordinal(place)} Place`;

function drawSplits(contest) {
  const rows = fives(contest);
  const paces = rows.map((row) => row.pace);
  const mean = contest.finish / contest.course.length;
  const whole = paces.slice(0, -1); // the short last piece may stand taller than the rest
  const [best, worst] = [Math.min(...whole, mean * 0.985), Math.max(...whole, mean * 1.015)];
  const svg = $('splits');
  const wide = Math.max(300, Math.min(580, svg.clientWidth || 580));
  svg.setAttribute('viewBox', `0 0 ${wide} 96`);
  const each = wide / rows.length;
  svg.replaceChildren(...rows.flatMap(({ to, pace }, k) => {
    const high = 14 + 34 * Math.max(0, Math.min(1.25, (worst - pace) / (worst - best)));
    const x = k * each + each / 2;
    const how = pace < mean * 0.985 ? 'fast' : pace > mean * 1.03 ? 'slow' : '';
    return [
      shape('rect', { x: x - each * 0.32, y: 76 - high, width: each * 0.64, height: high, rx: 6, class: how }),
      shape('text', { x, y: 70 - high }, clock(pace * 1000)),
      shape('text', { x, y: 92 }, to > 42000 ? 'End' : String(to / 1000)),
    ];
  }));
  svg.setAttribute('aria-label', `Pace for each 5 km: ${paces.map((p) => clock(p * 1000)).join(', ')}.`);
}

/** @param {{first: boolean, gained: number|null}} kept  @param {number|null} best  the time to beat, in seconds */
export function showResult(contest, kept, best) {
  const { place, race } = contest;
  const medal = medalFor(place);
  const seal = $('medal');
  seal.hidden = !medal;
  seal.className = `medal ${medal ?? ''}`;
  seal.textContent = String(place);
  $('result-title').textContent = titleOf(place);
  $('result-time').textContent = clock(contest.finish);
  const won = contest.rivals[0].finish;
  $('result-sub').textContent = kept.gained !== null ? `Your best by ${gap(kept.gained)}`
    : !kept.first && best !== null ? `${gap(contest.finish - best)} behind your best`
      : place === 1 ? `${race.name}, by ${gap(contest.rivals[0].finish - contest.finish)}`
        : `${gap(contest.finish - won)} behind the winner`;
  $('lesson').textContent = lesson(contest);
  const last = RACES.at(-1).id === race.id;
  $('next').textContent = last ? 'First Race' : 'Next Race';
  // With a medal the way is forward. Without one, have another go.
  $('next').className = medal ? 'cta' : 'glass';
  $('again').className = medal ? 'glass' : 'cta';
  (medal ? $('next') : $('again')).parentNode.prepend(medal ? $('next') : $('again'));
  $('result').hidden = false;
  drawSplits(contest);
}

export function listRaces(saved, pick) {
  $('race-list').replaceChildren(...RACES.map((race) => {
    const row = part('li');
    const button = part('button', 'race');
    button.type = 'button';
    const best = saved.best[race.id];
    const svg = shape('svg', { viewBox: '0 0 200 52', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const line = outline(fromShape(race.course), 200, 50, 6).filter((_, k) => k % 4 === 0);
    const d = `M0 52L${line.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}L200 52Z`;
    svg.append(shape('path', { d, fill: best && best.place <= MEDALS.length ? ['#f2c230', '#c3c9d3', '#cd8347'][best.place - 1] : '#6e6e73' }));
    const line2 = part('span', 'best');
    if (best) line2.append(...[badge(best.place), part('span', '', clock(best.time))].filter(Boolean));
    else line2.append(part('span', 'none', 'Not run yet'));
    button.append(svg, part('b', '', race.name), part('span', 'twist', race.twist), line2);
    button.addEventListener('click', () => pick(race));
    row.append(button);
    return row;
  }));
}
