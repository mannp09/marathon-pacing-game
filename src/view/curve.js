// The pacing chart. Drag the white points to change the plan, the green pins to
// move a gel, and anywhere else to move through the race. Pace is on top with
// fast at the top; fuel is underneath, on the same distance.

import { RUNNERS } from '../content/runners.js';
import { STEPS } from '../core/course.js';
import { HANDLES } from '../core/plan.js';
import { distance, pace } from '../core/units.js';
import { draw, set } from './dom.js';

const LEFT = 52;
const RIGHT = 14;
const TOP = 10;
const FUEL = 56;
const GAP = 22;
const AXIS = 22;

export class Curve {
  /**
   * @param {SVGSVGElement} svg
   * @param {{onHandle: Function, onGel: Function, onDropGel: Function, onScrub: Function}} on
   */
  constructor(svg, on) {
    this.svg = svg;
    this.on = on;
    this.layers = {};
    for (const name of ['hills', 'grid', 'races', 'you', 'walls', 'playhead', 'gels', 'handles']) {
      this.layers[name] = draw('g');
      svg.append(this.layers[name]);
    }
    this.#makePlayhead();
    this.#makeHandles();
    this.#listen();
    new ResizeObserver(() => this.data && this.render(this.data)).observe(svg);
  }

  #makePlayhead() {
    this.head = draw('g', { class: 'playhead', role: 'slider', tabindex: 0, 'aria-label': 'Position in the race', 'aria-valuemin': 0 });
    this.headLine = draw('line');
    this.headGrip = draw('circle', { r: 5 });
    this.head.append(this.headLine, this.headGrip);
    this.layers.playhead.append(this.head);
    this.head.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -0.01, ArrowDown: -0.01, ArrowRight: 0.01, ArrowUp: 0.01, PageDown: -0.1, PageUp: 0.1 }[e.key];
      const to = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : step ? this.at + step : null;
      if (to === null) return;
      e.preventDefault();
      this.on.onScrub(Math.max(0, Math.min(1, to)));
    });
  }

  #makeHandles() {
    this.handles = Array.from({ length: HANDLES }, (_, k) => {
      const handle = draw('g', { class: 'handle', role: 'slider', tabindex: 0 });
      handle.append(draw('circle', { r: 22, class: 'reach' }), draw('circle', { r: 7, class: 'dot' }));
      handle.addEventListener('keydown', (e) => {
        const by = { ArrowUp: -1, ArrowRight: -1, ArrowDown: 1, ArrowLeft: 1, PageUp: -5, PageDown: 5 }[e.key];
        if (!by) return;
        e.preventDefault();
        this.on.onHandle(k, this.values[k] + by / this.data.unit.meters);
      });
      this.layers.handles.append(handle);
      return handle;
    });
    this.tip = draw('text', { class: 'tip', 'text-anchor': 'middle' });
    this.layers.handles.append(this.tip);
  }

  #listen() {
    const { svg } = this;
    let held = null;
    const spot = (e) => {
      const box = svg.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const move = (e) => {
      const { x, y } = spot(e);
      if (held.handle !== undefined) this.on.onHandle(held.handle, this.#paceAt(y + held.off));
      else if (held.gel !== undefined) this.on.onGel(held.gel, this.#fractionAt(x));
      else this.on.onScrub(this.#fractionAt(x));
    };
    svg.addEventListener('pointerdown', (e) => {
      if (e.button || !this.data) return;
      const target = e.target.closest('.handle, .gel');
      const { y } = spot(e);
      if (target?.classList.contains('handle')) {
        const handle = this.handles.indexOf(target);
        held = { handle, off: this.#y(this.values[handle]) - y };
        this.scale = { ...this.scale, frozen: true }; // the axis must not run away from the finger
        this.active = handle;
      } else if (target) held = { gel: Number(target.dataset.gel) };
      else held = {};
      target?.focus({ preventScroll: true });
      svg.setPointerCapture(e.pointerId);
      if (!target) move(e);
      else this.render(this.data);
    });
    svg.addEventListener('pointermove', (e) => held && move(e));
    const drop = () => {
      if (!held) return;
      held = null;
      this.active = undefined;
      this.scale = { ...this.scale, frozen: false };
      this.render(this.data);
    };
    svg.addEventListener('pointerup', drop);
    svg.addEventListener('pointercancel', drop);
    this.layers.gels.addEventListener('keydown', (e) => {
      const gel = Number(e.target.dataset.gel);
      const step = { ArrowLeft: -0.01, ArrowDown: -0.01, ArrowRight: 0.01, ArrowUp: 0.01 }[e.key];
      if (step) this.on.onGel(gel, this.data.gels[gel] + step);
      else if (e.key === 'Delete' || e.key === 'Backspace') this.on.onDropGel(gel);
      else return;
      e.preventDefault();
    });
  }

  #x = (fraction) => LEFT + fraction * (this.width - LEFT - RIGHT);
  #fractionAt = (x) => Math.max(0, Math.min(1, (x - LEFT) / (this.width - LEFT - RIGHT)));
  #y = (p) => TOP + ((p - this.scale.fast) / (this.scale.slow - this.scale.fast)) * this.tall;
  #paceAt = (y) => this.scale.fast + ((y - TOP) / this.tall) * (this.scale.slow - this.scale.fast);
  #fuelY = (level) => this.height - AXIS - level * FUEL;

  /** Fit the pace axis to the plans, in even steps of 15 or 30 seconds and up. */
  #fitScale({ races, unit }) {
    if (this.scale?.frozen) return;
    const plans = races.flatMap(({ race }) => [Math.min(...race.set), Math.max(...race.set)]);
    const ends = [Math.min(...plans) * unit.meters, Math.max(...plans) * unit.meters];
    const middle = (ends[0] + ends[1]) / 2;
    const half = Math.max((ends[1] - ends[0]) / 2 + 8, middle * 0.13);
    const step = [15, 30, 60, 120, 300].find((s) => (half * 2) / s <= Math.max(3, this.tall / 34)) ?? 600;
    this.scale = { fast: (middle - half) / unit.meters, slow: (middle + half) / unit.meters, step };
  }

  /** @param data  { course, races: [{ id, race }], gels, unit, goal } with the visitor's race first */
  render(data) {
    this.data = data;
    const { width, height } = this.svg.getBoundingClientRect();
    if (!width) return;
    Object.assign(this, { width, height, tall: height - TOP - FUEL - GAP - AXIS });
    set(this.svg, { viewBox: `0 0 ${width} ${height}` });
    this.#fitScale(data);
    this.#drawBack(data);
    this.#drawRaces(data);
    this.#drawGels(data);
    this.#drawHandles(data);
    this.setTime(this.at ?? 0, this.timeText ?? '');
  }

  #drawBack({ course, unit }) {
    const { hills, grid } = this.layers;
    const bottom = TOP + this.tall;
    const rise = (this.tall * 0.62) / Math.max(120, course.high - course.low);
    const points = [];
    for (let k = 0; k <= STEPS; k += 3) points.push(`${this.#x(k / STEPS).toFixed(1)},${(bottom - (course.elevation[k] - course.low) * rise).toFixed(1)}`);
    hills.replaceChildren(draw('polygon', { class: 'hill', points: `${this.#x(0)},${bottom} ${points.join(' ')} ${this.#x(1)},${bottom}` }));

    const bits = [];
    const label = (x, y, words, anchor) => {
      const text = draw('text', { x, y, 'text-anchor': anchor });
      text.textContent = words;
      bits.push(text);
    };
    const { step } = this.scale;
    const slow = this.scale.slow * unit.meters;
    for (let s = Math.ceil((this.scale.fast * unit.meters) / step) * step; s <= slow; s += step) {
      const y = this.#y(s / unit.meters);
      if (y < TOP + 2 || y > bottom - 2) continue;
      bits.push(draw('line', { x1: LEFT, x2: this.width - RIGHT, y1: y, y2: y }));
      label(LEFT - 10, y + 4, pace(s / unit.meters, unit), 'end');
    }
    bits.push(draw('rect', { class: 'trough', x: LEFT, y: this.#fuelY(1), width: this.width - LEFT - RIGHT, height: FUEL, rx: 8 }));
    label(LEFT - 10, this.#fuelY(1) + 12, 'Full', 'end');
    label(LEFT - 10, this.#fuelY(0), 'Empty', 'end');

    const total = course.length / unit.meters;
    const every = [1, 2, 5, 10, 20].find((n) => (total / n) * 56 <= this.width - LEFT) ?? 20;
    for (let n = every; this.#x(n / total) < this.width - 74; n += every) label(this.#x(n / total), this.height - 5, String(n), 'middle');
    label(this.#x(1), this.height - 5, `${distance(course.length, unit)} ${unit.short}`, 'end');
    grid.replaceChildren(...bits);
  }

  #drawRaces({ races, course }) {
    const lines = { races: [], you: [], walls: [] };
    const trace = (length, x, y) => {
      let d = '';
      for (let k = 0; k < length; k += 2) d += `${d ? 'L' : 'M'}${x(k).toFixed(1)} ${y(k).toFixed(1)}`;
      return d;
    };
    for (const { id, race } of [...races].reverse()) {
      const { color } = RUNNERS.find((r) => r.id === id);
      const mine = id === 'you';
      const layer = mine ? lines.you : lines.races;
      const stop = race.wall === null ? STEPS : Math.round(race.wall / course.step);
      if (mine && race.wall !== null) {
        layer.push(draw('path', { class: 'missed', d: trace(STEPS - stop, (k) => this.#x((stop + k + 0.5) / STEPS), (k) => this.#y(race.set[stop + k])) }));
      }
      const plan = draw('path', { class: mine ? 'plan mine' : 'plan', stroke: color, d: trace(stop, (k) => this.#x((k + 0.5) / STEPS), (k) => this.#y(race.set[k])) });
      const tank = draw('path', { class: mine ? 'fuel mine' : 'fuel', stroke: color, d: trace(stop + 1, (k) => this.#x(k / STEPS), (k) => this.#fuelY(race.fuel[k])) });
      if (mine) layer.push(draw('path', { class: 'fuel-fill', d: `${tank.getAttribute('d')}L${this.#x(stop / STEPS)} ${this.#fuelY(0)}L${this.#x(0)} ${this.#fuelY(0)}Z` }));
      layer.push(plan, tank);
      if (race.wall === null) continue;
      const x = this.#x(race.wall / course.length);
      const edge = this.#y(race.set[Math.max(0, stop - 1)]);
      const low = TOP + this.tall;
      layer.push(draw('path', { class: 'lost', stroke: color, d: `M${x} ${edge}L${x} ${low}` }));
      lines.walls.push(draw('circle', { class: 'wall', cx: x, cy: this.#fuelY(0), r: mine ? 5 : 4 }));
    }
    for (const [name, items] of Object.entries(lines)) this.layers[name].replaceChildren(...items);
  }

  #drawGels({ gels, course, unit }) {
    const box = this.layers.gels;
    while (box.children.length > gels.length) box.lastChild.remove();
    while (box.children.length < gels.length) {
      const pin = draw('g', { class: 'gel', role: 'slider', tabindex: 0, 'data-gel': box.children.length });
      pin.append(draw('rect', { class: 'reach', x: -16, y: -22, width: 32, height: 44 }), draw('rect', { class: 'pill', x: -5, y: -10, width: 10, height: 20, rx: 5 }));
      box.append(pin);
    }
    gels.forEach((at, k) => {
      const where = `${distance(at * course.length, unit)} ${unit.short}`;
      set(box.children[k], {
        transform: `translate(${this.#x(at).toFixed(1)} ${this.#fuelY(1) - 1})`,
        'aria-label': `Gel ${k + 1}. Arrow keys move it, Delete removes it`,
        'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(at * 100), 'aria-valuetext': where,
      });
    });
  }

  #drawHandles({ plan, base, unit, course }) {
    this.values = plan.shape.map((v) => v * base);
    this.handles.forEach((handle, k) => {
      const at = k / (HANDLES - 1);
      const words = `${pace(this.values[k], unit)} per ${unit.one.toLowerCase()}`;
      set(handle, {
        transform: `translate(${this.#x(at).toFixed(1)} ${this.#y(this.values[k]).toFixed(1)})`,
        'aria-label': `Pace at ${distance(at * course.length, unit)} ${unit.short}. Up is faster`,
        'aria-valuemin': 0, 'aria-valuemax': 1800, 'aria-valuenow': Math.round(this.values[k] * unit.meters), 'aria-valuetext': words,
      });
      handle.classList.toggle('on', this.active === k);
    });
    const { active } = this;
    this.tip.textContent = active === undefined ? '' : `${pace(this.values[active], unit)} /${unit.short}`;
    if (active !== undefined) {
      const y = this.#y(this.values[active]);
      set(this.tip, { x: Math.max(LEFT + 34, Math.min(this.width - 40, this.#x(active / (HANDLES - 1)))), y: y < TOP + 30 ? y + 30 : y - 18 });
    }
  }

  /** Move the playhead. @param {number} at  fraction of the course @param {string} words  read aloud */
  setTime(at, words) {
    this.at = at;
    this.timeText = words;
    if (!this.width) return;
    const x = this.#x(at).toFixed(1);
    set(this.headLine, { x1: x, x2: x, y1: TOP - 4, y2: this.height - AXIS });
    set(this.headGrip, { cx: x, cy: TOP - 4 });
    set(this.head, { 'aria-valuemax': 100, 'aria-valuenow': Math.round(at * 100), 'aria-valuetext': words });
  }
}
