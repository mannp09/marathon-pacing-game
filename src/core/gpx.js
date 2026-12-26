// Makes a course from a recorded track. The page parses the file with the
// browser's own DOMParser and hands the document here; nothing leaves the
// machine. Every value is checked, and nothing from the file is ever shown.

import { buildCourse, sampleAt, smooth, STEPS } from './course.js';

export const MAX_BYTES = 10 * 1024 * 1024;
const MAX_POINTS = 100_000;
const SHORTEST = 1000;
const LONGEST = 100_000;
const FINE = 4; // the line is smoothed on a grid this much finer than the steps
const SMOOTH_METERS = 90; // GPS heights jitter by meters; hills are wider than this

const EARTH = 6_371_000;
const radians = (degrees) => (degrees * Math.PI) / 180;

/** Degrees east from a to b, the short way, even across the date line. */
const eastward = (a, b) => ((b - a + 540) % 360) - 180;

/** Raised for anything wrong with a file, with a message fit for the page. */
export class TrackError extends Error {
  name = 'TrackError';
}

/** Text checks that come before any parsing. */
export function checkText(text) {
  if (text.length > MAX_BYTES) throw new TrackError('That file is over 10 MB.');
  if (!/<([\w-]+:)?gpx[\s/>]/i.test(text)) throw new TrackError('That is not a GPX file.');
  if (/<!(DOCTYPE|ENTITY)/i.test(text)) throw new TrackError('That is not a plain GPX file.');
}

/**
 * Read the points out of a parsed document: { lat, lon, height } with height null when
 * missing, and gap: true on the first point after the recording was paused.
 */
export function readTrack(doc) {
  const all = (name) => Array.from(doc.getElementsByTagNameNS('*', name));
  const nodes = all('trkpt').length ? all('trkpt') : all('rtept');
  if (!nodes.length) throw new TrackError('No track was found in that file.');
  if (nodes.length > MAX_POINTS) throw new TrackError('That track has too many points.');
  const points = [];
  let segment = null;
  for (const node of nodes) {
    const lat = number(node.getAttribute('lat'));
    const lon = number(node.getAttribute('lon'));
    if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const height = number(node.getElementsByTagNameNS('*', 'ele')[0]?.textContent);
    points.push({ lat, lon, height: height !== null && height > -500 && height < 9000 ? height : null });
    if (segment && node.parentNode !== segment) points.at(-1).gap = true;
    segment = node.parentNode;
  }
  return points;
}

function number(text) {
  if (text === null || text === undefined || text.trim() === '') return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function metersBetween(a, b) {
  const dLat = radians(b.lat - a.lat);
  const dLon = radians(eastward(a.lon, b.lon));
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Resample a track into an even course with calm heights. Pieces with a pause between them are joined end to end. */
export function courseFromTrack(points) {
  const known = points.filter((p) => p.height !== null);
  if (points.length < 2) throw new TrackError('That track is too short.');
  if (known.length < points.length * 0.8) throw new TrackError('That track has no heights, so there are no hills to pace.');

  const first = points[0];
  const flatten = Math.cos(radians(first.lat));
  const line = [];
  let run = 0;
  let height = known[0].height;
  let last = first;
  let shift = { x: 0, y: 0 };
  for (const p of points) {
    const x = radians(eastward(first.lon, p.lon)) * EARTH * flatten;
    const y = radians(p.lat - first.lat) * EARTH;
    if (p.gap && line.length) {
      const end = line.at(-1);
      shift = { x: end.x - x, y: end.y - y };
      last = p;
      continue;
    }
    const moved = metersBetween(last, p);
    if (line.length && moved < 0.5) continue; // standing still
    run += moved;
    height = p.height ?? height;
    line.push({ run, height, x: x + shift.x, y: y + shift.y });
    last = p;
  }
  if (run < SHORTEST) throw new TrackError('That track is under 1 km.');
  if (run > LONGEST) throw new TrackError('That track is over 100 km.');

  const count = STEPS * FINE;
  const even = [];
  let k = 0;
  for (let n = 0; n <= count; n++) {
    const at = (run * n) / count;
    while (k < line.length - 2 && line[k + 1].run < at) k++;
    const a = line[k];
    const b = line[k + 1];
    const u = Math.min(1, (at - a.run) / (b.run - a.run));
    const mix = (key) => a[key] + (b[key] - a[key]) * u;
    even.push({ height: mix('height'), x: mix('x'), y: mix('y') });
  }
  const reach = Math.max(1, Math.round(SMOOTH_METERS / (run / count)));
  const heights = smooth(even.map((p) => p.height), reach);
  const cuts = Array.from({ length: STEPS + 1 }, (_, n) => n / STEPS);
  return buildCourse({
    id: 'own',
    name: 'Your Course',
    length: run,
    elevation: cuts.map((t) => sampleAt(heights, t)),
    path: cuts.map((_, n) => ({ x: even[n * FINE].x, y: even[n * FINE].y })),
  });
}
