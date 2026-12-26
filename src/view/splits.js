// Every split of one runner, and the pace band.

import { bandRows, bandTitle } from '../core/band.js';
import { splits } from '../core/race.js';
import { clock, height, pace } from '../core/units.js';
import { make } from './dom.js';

function table(el, head, rows) {
  const top = make('tr');
  top.append(...head.map((words) => {
    const cell = make('th', '', words);
    cell.scope = 'col';
    return cell;
  }));
  const thead = make('thead');
  thead.append(top);
  const body = make('tbody');
  body.append(...rows);
  el.replaceChildren(thead, body);
}

const cells = (row, values) => {
  row.append(...values.map((v) => (v instanceof Node ? v : make('td', '', v))));
  return row;
};

const signed = (sign, n) => (n ? `${sign}${n}` : '0');

/** A bar beside a number, so the column can be read at a glance. */
function meter(share, words, low) {
  const cell = make('td', low ? 'meter low' : 'meter');
  const bar = make('i');
  bar.style.width = `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%`;
  const track = make('span', 'track');
  track.append(bar);
  cell.append(track, make('span', '', words));
  return cell;
}

export function drawSplits(el, race, unit) {
  const rows = splits(race, unit.meters).map((row, k) => {
    const dry = race.wall !== null && row.to > race.wall;
    const whole = Math.abs(row.to - row.from - unit.meters) < 1;
    const tr = make('tr', dry ? 'dry' : '');
    return cells(tr, [
      whole ? String(k + 1) : 'Finish',
      signed('+', height(row.up, unit)),
      signed('\u2212', height(row.down, unit)),
      pace(row.pace, unit),
      meter(row.effort, `${Math.round(row.effort * 100)}%`, false),
      meter(row.fuel, dry ? 'Empty' : `${Math.round(row.fuel * 100)}%`, row.fuel < 0.12),
      clock(row.clock),
    ]);
  });
  table(el, [unit.one, `Up (${unit.heightName})`, `Down (${unit.heightName})`, `Pace /${unit.short}`, 'Effort', 'Fuel Left', 'Clock'], rows);
}

export function drawBand(el, title, course, plan, goal, unit) {
  title.textContent = bandTitle(course, unit, goal);
  const rows = bandRows(course, plan, goal, unit).map((r) => cells(make('tr'), [r.mark, r.split, r.clock]));
  table(el, [unit.short, 'Split', 'Clock'], rows);
}
