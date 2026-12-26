// Two small charts that open up the model: what a slope costs, and what an
// effort burns. Each has one slider.

import { MEASURED } from '../content/measured.js';
import { gradeFactor } from '../core/cost.js';
import { carbBurn, carbShare, MASS, STORE, topPower } from '../core/fuel.js';
import { pace } from '../core/units.js';
import { $, draw, set } from './dom.js';

const W = 360;
const H = 190;
const PAD = { left: 40, right: 12, top: 12, bottom: 24 };
const GRAMS = (3600 * MASS) / (4 * 4184); // from W per kg to grams an hour

function plot(svg, { x: [x0, x1], y: [y0, y1], curve, ticksX, ticksY, words }) {
  const x = (v) => PAD.left + ((v - x0) / (x1 - x0)) * (W - PAD.left - PAD.right);
  const y = (v) => H - PAD.bottom - ((v - y0) / (y1 - y0)) * (H - PAD.top - PAD.bottom);
  set(svg, { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': words });
  for (const [value, text] of ticksY) {
    svg.append(draw('line', { class: 'rule', x1: PAD.left, x2: W - PAD.right, y1: y(value), y2: y(value) }));
    const label = draw('text', { x: PAD.left - 8, y: y(value) + 4, 'text-anchor': 'end' });
    label.textContent = text;
    svg.append(label);
  }
  for (const [value, text] of ticksX) {
    const label = draw('text', { x: x(value), y: H - 5, 'text-anchor': 'middle' });
    label.textContent = text;
    svg.append(label);
  }
  const points = Array.from({ length: 121 }, (_, k) => x0 + ((x1 - x0) * k) / 120);
  svg.append(draw('path', { class: 'line', d: `M${points.map((v) => `${x(v).toFixed(1)} ${y(curve(v)).toFixed(1)}`).join('L')}` }));
  const dot = draw('circle', { class: 'dot', r: 7 });
  svg.append(dot);
  return { x, y, mark: (v) => set(dot, { cx: x(v), cy: y(curve(v)) }) };
}

const percent = (v) => `${Math.round(v * 100)}%`;

export class Ideas {
  constructor() {
    this.slope = plot($('slope-chart'), {
      x: [-0.15, 0.15], y: [0.4, 2.2], curve: gradeFactor,
      ticksX: [[-0.1, '10% down'], [0, 'Flat'], [0.1, '10% up']],
      ticksY: [[0.5, '0.5x'], [1, '1x'], [1.5, '1.5x'], [2, '2x']],
      words: 'Energy per meter against slope. It rises steeply uphill and falls downhill.',
    });
    const svg = $('burn-chart');
    this.burn = plot(svg, {
      x: [0.4, 0.95], y: [0.2, 1.6], curve: carbShare,
      ticksX: [[0.5, '50%'], [0.7, '70%'], [0.9, '90%']],
      ticksY: [[0.5, '50%'], [1, '100%'], [1.5, '150%']],
      words: 'Share of energy from carbohydrate against effort. Level at first, then steep.',
    });
    for (const { effort, share, spread } of MEASURED) {
      const x = this.burn.x(effort);
      svg.append(
        draw('line', { class: 'spread', x1: x, x2: x, y1: this.burn.y(share - spread), y2: this.burn.y(share + spread) }),
        draw('circle', { class: 'measured', r: 3.5, cx: x, cy: this.burn.y(share) }),
      );
    }
    for (const id of ['slope', 'burn']) $(id).addEventListener('input', () => this.data && this.render(this.data));
  }

  /** @param data  { vo2max, unit, flatPace } */
  render(data) {
    this.data = data;
    const { vo2max, unit, flatPace } = data;
    const grade = Number($('slope').value) / 100;
    this.slope.mark(grade);
    const words = grade === 0 ? 'On the flat' : `${Math.abs(grade * 100)}% ${grade > 0 ? 'up' : 'down'}`;
    $('slope-says').textContent = `${words}, the effort of ${pace(flatPace, unit)} gives ${pace(flatPace * gradeFactor(grade), unit)} per ${unit.one.toLowerCase()}.`;
    $('slope').setAttribute('aria-valuetext', $('slope-says').textContent);

    const effort = Number($('burn').value) / 100;
    this.burn.mark(effort);
    const watts = carbBurn(effort, topPower(vo2max));
    const minutes = Math.floor(STORE / watts / 60);
    $('burn-says').textContent = `${percent(effort)} effort burns ${Math.round(watts * GRAMS)} g of carbohydrate an hour. A full tank lasts ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min.`;
    $('burn').setAttribute('aria-valuetext', $('burn-says').textContent);
    for (const id of ['slope', 'burn']) {
      const { min, max, value } = $(id);
      $(id).style.setProperty('--fill', `${((value - min) / (max - min)) * 100}%`);
    }
  }
}
