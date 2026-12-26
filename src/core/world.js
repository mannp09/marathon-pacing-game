// Turns a course into a line in a small world: x runs left to right along the
// course, z comes toward the viewer, y is height, drawn much taller than life.

import { sampleAt, STEPS } from './course.js';

const WIDE = 124;
const DEEP = 52;
const TALL = 12;
const GENTLE = 0.0038; // rise over length; flatter courses than this stay flat

/** Turn a map so its long direction runs left to right, start on the left. */
function levelled(path) {
  const n = path.length;
  const cx = path.reduce((s, p) => s + p.x, 0) / n;
  const cy = path.reduce((s, p) => s + p.y, 0) / n;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const p of path) {
    xx += (p.x - cx) ** 2;
    yy += (p.y - cy) ** 2;
    xy += (p.x - cx) * (p.y - cy);
  }
  let angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  const along = (p) => (p.x - cx) * Math.cos(angle) + (p.y - cy) * Math.sin(angle);
  if (along(path[0]) > along(path[n - 1])) angle += Math.PI;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return path.map((p) => ({ x: (p.x - cx) * c + (p.y - cy) * s, y: (p.y - cy) * c - (p.x - cx) * s }));
}

export function layOut(course) {
  const flat = course.id === 'own' ? levelled(course.path) : course.path;
  const xs = flat.map((p) => p.x);
  const ys = flat.map((p) => p.y);
  const [left, right, near, far] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min(WIDE / Math.max(right - left, 1e-9), DEEP / Math.max(far - near, 1e-9));
  const rise = TALL / Math.max(GENTLE * course.length, course.high - course.low);
  const x = flat.map((p) => (p.x - (left + right) / 2) * scale);
  const z = flat.map((p) => ((near + far) / 2 - p.y) * scale);
  const y = Array.from(course.elevation, (h) => (h - course.low) * rise);
  let span = 0;
  for (let k = 1; k < x.length; k++) span += Math.hypot(x[k] - x[k - 1], z[k] - z[k - 1]);
  return { x, y, z, rise, span, top: (course.high - course.low) * rise };
}

/**
 * Where a runner stands at a fraction of the course, `lane` units right of the
 * middle. Just past either end the line runs on, level and straight.
 */
export function placeAt(world, fraction, lane = 0) {
  const { dx, dy, dz } = heading(world, fraction);
  const past = (fraction - Math.max(0, Math.min(1, fraction))) * world.span;
  return {
    x: sampleAt(world.x, fraction) + dx * past - dz * lane,
    y: sampleAt(world.y, fraction),
    z: sampleAt(world.z, fraction) + dz * past + dx * lane,
    dx, dy, dz,
  };
}

/** The unit direction along the ground, and the rise per unit. */
export function heading(world, fraction) {
  const reach = 2 / STEPS;
  const a = Math.max(0, Math.min(1, fraction) - reach);
  const b = Math.min(1, Math.max(0, fraction) + reach);
  const dx = sampleAt(world.x, b) - sampleAt(world.x, a);
  const dz = sampleAt(world.z, b) - sampleAt(world.z, a);
  const size = Math.hypot(dx, dz) || 1;
  return { dx: dx / size, dz: dz / size, dy: (sampleAt(world.y, b) - sampleAt(world.y, a)) / size };
}
