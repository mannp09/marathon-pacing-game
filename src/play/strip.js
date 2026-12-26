// The course from the side: who is where, where the tables are, and how far the tank lasts.

import { STATIONS } from '../game/contest.js';
import { sampleAt } from '../core/course.js';

const DOTS = 320;

/** The outline of a course inside a box, as [x, y] pairs. */
export function outline(course, width, height, top) {
  const rise = Math.max(60, course.high - course.low);
  return Array.from({ length: DOTS + 1 }, (_, k) => [
    (k / DOTS) * width,
    height - ((sampleAt(course.elevation, k / DOTS) - course.low) / rise) * (height - top),
  ]);
}

export class Strip {
  constructor(canvas, colors) {
    this.canvas = canvas;
    this.pen = canvas.getContext('2d');
    this.colors = colors;
  }

  begin(course) {
    this.course = course;
    this.reach = course.length;
    this.size = '';
  }

  #fit() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const ratio = Math.min(devicePixelRatio, 3);
    if (this.size === `${w} ${h} ${ratio}`) return;
    this.size = `${w} ${h} ${ratio}`;
    Object.assign(this.canvas, { width: Math.round(w * ratio), height: Math.round(h * ratio) });
    Object.assign(this, { w, h, ratio, wide: w - 24, floor: h - 10 });
    this.line = outline(this.course, this.wide, this.floor - 12, 14).map(([x, y]) => [x + 12, y]);
  }

  #at(meters) {
    const at = Math.max(0, Math.min(1, meters / this.course.length));
    return [12 + at * this.wide, sampleAt(this.line.map((p) => p[1]), at)];
  }

  /** The land between two distances. */
  #land(from, to, color) {
    if (to - from < 1) return;
    const { pen } = this;
    const [x0, y0] = this.#at(from);
    const [x1, y1] = this.#at(to);
    pen.beginPath();
    pen.moveTo(x0, this.floor);
    pen.lineTo(x0, y0);
    for (const [x, y] of this.line) if (x > x0 && x < x1) pen.lineTo(x, y);
    pen.lineTo(x1, y1);
    pen.lineTo(x1, this.floor);
    pen.fillStyle = color;
    pen.fill();
  }

  #dot(meters, radius, color, edge) {
    const { pen } = this;
    const [x, y] = this.#at(meters);
    pen.beginPath();
    pen.arc(x, y, radius, 0, 7);
    if (color) {
      pen.fillStyle = color;
      pen.fill();
    }
    pen.lineWidth = 1.5;
    pen.strokeStyle = edge;
    pen.stroke();
  }

  draw(contest, ghost, dt) {
    this.#fit();
    if (!this.w) return;
    const { pen, course } = this;
    const you = contest.body.meters;
    this.reach += (Math.max(you, contest.reach) - this.reach) * Math.min(1, dt * 5);
    pen.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    pen.clearRect(0, 0, this.w, this.h);
    this.#land(0, you, 'rgb(245 245 247 / 0.86)');
    this.#land(you, this.reach, '#30d158');
    this.#land(Math.max(you, this.reach), course.length, '#ff453a');

    STATIONS.forEach((at, k) => {
      const [x] = this.#at(at);
      const how = contest.taken[k];
      pen.beginPath();
      pen.arc(x, this.floor + 5, 2.6, 0, 7);
      pen.fillStyle = how === 'missed' ? '#ff453a' : how ? '#30d158' : '#f5f5f7';
      pen.fill();
    });
    for (let k = contest.rivals.length - 1; k >= 0; k--) this.#dot(contest.rivals[k].meters, 4, this.colors[k], '#000');
    // The flag at the end.
    const [end, top] = this.#at(course.length);
    pen.fillStyle = '#fff';
    pen.fillRect(end - 1, top - 15, 2, 15);
    pen.beginPath();
    pen.moveTo(end + 1, top - 15);
    pen.lineTo(end + 11, top - 11.5);
    pen.lineTo(end + 1, top - 8);
    pen.fill();
    if (ghost !== null) this.#dot(ghost, 5, null, '#fff');
    this.#dot(you, 6.5, '#fff', '#000');
  }
}
