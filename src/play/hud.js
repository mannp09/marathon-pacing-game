// Everything flat on top of the race: numbers, the push control, the gel ring, names.

import { LOW, SIDES, STATIONS } from '../game/contest.js';
import { clock } from '../core/units.js';
import { Strip } from './strip.js';

const $ = (id) => document.getElementById(id);
const RING = 68; // radius of the effort ring
const TANK = 53;
const FROM = 135; // degrees, clockwise from the right
const SWEEP = 270;
const FULL = 1.12; // effort at the end of the ring
const EASY = 0.7; // where the ring turns green
const HARD = 0.8; // and red
const SEEN = 760; // meters before a table that its ring appears

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const angleOf = (effort) => ((FROM + clamp((effort - LOW) / (FULL - LOW), 0, 1) * SWEEP) * Math.PI) / 180;
const on = (radius, angle) => `${(80 + Math.cos(angle) * radius).toFixed(2)} ${(80 + Math.sin(angle) * radius).toFixed(2)}`;

function arc(from, to) {
  const [a, b] = [angleOf(from), angleOf(to)];
  return `M${on(RING, a)}A${RING} ${RING} 0 ${b - a > Math.PI ? 1 : 0} 1 ${on(RING, b)}`;
}

export const ordinal = (n) => ({ 1: 'st', 2: 'nd', 3: 'rd' }[n] ?? 'th');

export class Hud {
  constructor(colors) {
    this.colors = colors;
    this.shown = new Map();
    this.strip = new Strip($('strip'), colors);
    $('arc-easy').setAttribute('d', arc(LOW, EASY - 0.008));
    $('arc-good').setAttribute('d', arc(EASY, HARD));
    $('arc-hard').setAttribute('d', arc(HARD + 0.008, FULL));
    this.closing = $('closing');
    this.tags = [];
    this.wave = 0;
    this.pace = 0;
  }

  /** Touch the page only when the words change. */
  write(id, text) {
    if (this.shown.get(id) === text) return;
    this.shown.set(id, text);
    $(id).textContent = text;
  }

  begin(contest, names) {
    this.contest = contest;
    this.names = names;
    this.pace = 0;
    this.write('race-name', contest.race.name);
    this.strip.begin(contest.course);
    for (const tag of this.tags) tag.hidden = true;
    this.shout('');
    this.hint('');
  }

  /** @param {{ghost: number|null, calm: boolean, holding: boolean, waiting: boolean}} now */
  draw(contest, now, dt) {
    const { body } = contest;
    const { place } = contest;
    if (this.place !== place) {
      const line = document.querySelector('.place');
      line.classList.remove('up');
      if (this.place > place && body.meters > 1500) requestAnimationFrame(() => line.classList.add('up'));
      this.place = place;
    }
    this.write('place', now.waiting ? '' : String(place));
    this.write('place-of', now.waiting ? `${contest.rivals.length + 1} runners` : `${ordinal(place)} of ${contest.rivals.length + 1}`);
    this.write('clock', clock(contest.finish ?? body.seconds));
    if (body.speed > 0) {
      const target = 1000 / body.speed;
      this.pace = this.pace ? this.pace + (target - this.pace) * Math.min(1, dt * 5) : target;
    }
    this.write('pace', this.pace ? clock(this.pace) : '0:00');
    this.write('effort', `${Math.round(contest.effort * 100)}%`);

    const angle = angleOf(contest.effort);
    $('needle').setAttribute('d', `M${on(RING - 9, angle)}L${on(RING + 9, angle)}`);
    this.#liquid(body.fuel, now.calm ? 0 : dt);
    this.#gel(contest);
    this.strip.draw(contest, now.ghost, dt);
    this.#road(contest);

    const { classList } = document.body;
    const walled = body.wall !== null && contest.finish === null;
    classList.toggle('walled', walled);
    $('give-up').hidden = !(walled && contest.left > 4000);
    classList.toggle('low', !walled && body.fuel < 0.16 && contest.finish === null);
    classList.toggle('empty', !walled && body.fuel < 0.06);
    classList.toggle('kick', contest.kicking && contest.finish === null);
    classList.toggle('holding', now.holding);
  }

  #liquid(fuel, dt) {
    this.wave += dt * 5;
    const top = 80 + TANK - fuel * TANK * 2;
    const high = fuel > 0.01 && fuel < 0.985 ? 2.4 : 0;
    let d = '';
    for (let x = 26; x <= 134; x += 6) d += `${d ? 'L' : 'M'}${x} ${(top + Math.sin(x * 0.09 + this.wave) * high).toFixed(1)}`;
    $('liquid').setAttribute('d', `${d}V134H26Z`);
  }

  /** What the road is doing to you right now, in a few words. */
  #road(contest) {
    const { race, grade } = contest;
    const tucked = contest.shelter > 0.5 && contest.behind;
    this.chip('wind', tucked ? `Behind ${contest.behind.name}` : race.wind ? 'Headwind' : '', tucked ? 'good' : 'bad');
    this.chip('heat', race.heat ? `Heat ${Math.round(contest.heat * 100)}%` : '', contest.heat > 0.5 ? 'bad' : '');
    this.steep = (this.steep ?? 0) + (grade * 100 - (this.steep ?? 0)) * 0.06;
    const slope = Math.round(this.steep);
    this.chip('slope', Math.abs(slope) >= 2 ? `${slope > 0 ? 'Up' : 'Down'} ${Math.abs(slope)}%` : '', slope > 0 ? 'bad' : 'good');
  }

  chip(id, text, how) {
    const key = `${text} ${how}`;
    if (this.shown.get(id) === key) return;
    this.shown.set(id, key);
    const node = $(id);
    node.hidden = !text;
    node.className = how;
    node.textContent = text;
  }

  #gel(contest) {
    const at = STATIONS[contest.next];
    const ahead = at === undefined ? Infinity : at - contest.body.meters;
    const show = ahead < SEEN && ahead > -contest.grabbing && contest.finish === null;
    const button = $('gel');
    if (button.hidden === show) button.hidden = !show;
    if (!show) return;
    // The ring shrinks onto the button and meets it at the table.
    this.closing.setAttribute('r', String(34 + clamp(Math.abs(ahead) / SEEN, 0, 1) * (innerWidth < 720 ? 42 : 62)));
    button.classList.toggle('left', SIDES[contest.next] < 0);
    button.classList.toggle('now', Math.abs(ahead) <= contest.clean);
  }

  /** Names over the few runners close enough to matter. */
  name(all, contest) {
    // Big words go first: no name shows behind them.
    const { over } = this;
    const heads = over && performance.now() < over.until ? all.filter(({ x, y }) => Math.abs(x - over.x) > over.wide || Math.abs(y - 12 - over.y) > over.high) : all;
    heads.forEach(({ k, x, y }, n) => {
      const tag = (this.tags[n] ??= this.#tag());
      if (tag.dataset.k !== String(k)) {
        tag.dataset.k = String(k);
        tag.textContent = this.names[k];
        tag.style.setProperty('--kit', this.colors[k]);
      }
      tag.classList.toggle('dry', Boolean(contest.rivals[k].dry));
      tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      tag.hidden = false;
    });
    for (let n = heads.length; n < this.tags.length; n++) this.tags[n].hidden = true;
  }

  #tag() {
    const tag = document.createElement('span');
    tag.className = 'tag';
    $('tags').append(tag);
    return tag;
  }

  /** Big words over the race. @param {string} how  'good', 'bad', 'minor' or a mix */
  shout(text, how = '') {
    const box = $('shout');
    box.className = 'shout';
    box.textContent = text;
    if (!text) return;
    // Reading its size also starts the motion again.
    this.over = { x: innerWidth / 2, y: box.offsetTop, wide: box.offsetWidth / 2 + 44, high: box.offsetHeight / 2 + 34, until: performance.now() + 1300 };
    box.className = `shout on ${how}`;
  }

  hint(text) {
    const box = $('hint');
    if (text) this.write('hint', text);
    box.classList.toggle('on', Boolean(text));
  }

  say(text) {
    $('spoken').textContent = text;
  }
}

