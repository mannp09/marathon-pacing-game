import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STEPS } from '../src/core/course.js';
import { checkText, courseFromTrack, MAX_BYTES, readTrack, TrackError } from '../src/core/gpx.js';
import { layOut } from '../src/core/world.js';
import { fakeDocument, near } from './helpers.js';

const sample = readFileSync(new URL('./sample.gpx', import.meta.url), 'utf8');
const track = (count, height = (k) => 50 + k) => Array.from({ length: count }, (_, k) => ({ lat: k * 0.001, lon: 0, height: height(k) }));

test('the made-up sample becomes a course', () => {
  checkText(sample);
  const points = readTrack(fakeDocument(sample));
  assert.equal(points.length, 61);
  const course = courseFromTrack(points);
  assert.equal(course.name, 'Your Course');
  near(course.length, 6672, 30, 'meters'); // 60 steps of 0.001 degrees of latitude, 111.2 m each
  assert.equal(course.elevation.length, STEPS + 1);
  // Two hills of 40 m each, with GPS-like jitter on top.
  assert.ok(course.climb > 70 && course.climb < 85, `climb ${course.climb}`);
  const world = layOut(course);
  assert.ok(world.x[0] < world.x[STEPS]);
  assert.ok([...world.x, ...world.y, ...world.z].every(Number.isFinite));
});

test('jitter in the heights is smoothed away', () => {
  const calm = courseFromTrack(track(300, () => 100));
  const jittery = courseFromTrack(track(300, (k) => 100 + (k % 2 ? 3 : -3)));
  assert.equal(calm.climb, 0);
  assert.ok(jittery.climb < 300, `climb ${jittery.climb}`); // the raw track climbs 900 m
});

test('odd points are skipped, not trusted', () => {
  const xml = `<gpx>
    <trkpt lat="1" lon="2"><ele>10</ele></trkpt>
    <trkpt lat="91" lon="2"><ele>10</ele></trkpt>
    <trkpt lat="abc" lon="2"/>
    <trkpt lon="2"/>
    <trkpt lat="1.1" lon="2"><ele>99999</ele></trkpt>
    <trkpt lat="1.2" lon="2"><ele></ele></trkpt></gpx>`;
  assert.deepEqual(readTrack(fakeDocument(xml)), [
    { lat: 1, lon: 2, height: 10 }, { lat: 1.1, lon: 2, height: null }, { lat: 1.2, lon: 2, height: null },
  ]);
});

test('a route works when there is no track', () => {
  assert.equal(readTrack(fakeDocument('<gpx><rtept lat="1" lon="2"><ele>3</ele></rtept></gpx>')).length, 1);
});

test('files that cannot be used are refused with a reason', () => {
  const refused = (work, words) => assert.throws(work, (e) => e instanceof TrackError && words.test(e.message));
  refused(() => readTrack(fakeDocument('<gpx></gpx>')), /No track/);
  refused(() => courseFromTrack(track(1)), /too short/);
  refused(() => courseFromTrack(track(5)), /under 1 km/);
  refused(() => courseFromTrack(track(2000)), /over 100 km/);
  refused(() => courseFromTrack(track(100, () => null)), /no heights/);
  refused(() => checkText('<!DOCTYPE gpx [<!ENTITY a "b">]><gpx/>'), /plain GPX/);
  refused(() => checkText('hello'), /not a GPX/);
  refused(() => checkText('x'.repeat(MAX_BYTES + 1)), /10 MB/);
});

const lay = (points) => courseFromTrack(points.map(([lat, lon, gap]) => ({ lat, lon, height: 5, ...(gap && { gap }) })));

test('a track across the date line stays in one piece', () => {
  const course = lay(Array.from({ length: 41 }, (_, k) => [-17, ((179.95 + k * 0.0025 + 180) % 360) - 180]));
  const wide = course.path.map((p) => p.x);
  assert.ok(Math.abs(Math.max(...wide) - Math.min(...wide) - course.length) < 50);
});

test('a pause in the recording adds no distance and no jump', () => {
  const piece = (from) => Array.from({ length: 11 }, (_, k) => [40 + from + k * 0.001, -74, k === 0 && from > 0]);
  const course = lay([...piece(0), ...piece(0.3)]);
  assert.ok(Math.abs(course.length - 2 * 1112) < 10, String(course.length));
  course.path.slice(1).forEach((p, k) => assert.ok(Math.hypot(p.x - course.path[k].x, p.y - course.path[k].y) < 50));
});

test('each recorded piece after the first is marked', () => {
  const point = (parentNode) => ({ parentNode, getAttribute: () => '1', getElementsByTagNameNS: () => [] });
  const doc = { getElementsByTagNameNS: (_, name) => (name === 'trkpt' ? [point('a'), point('a'), point('b')] : []) };
  assert.deepEqual(readTrack(doc).map((p) => Boolean(p.gap)), [false, false, true]);
});
