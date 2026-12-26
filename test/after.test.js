import assert from 'node:assert/strict';
import test from 'node:test';
import { RACES } from '../src/content/races.js';
import { sampleAt } from '../src/core/course.js';
import { Contest, STATIONS } from '../src/game/contest.js';
import { fives, GEL_METERS, halves, lesson } from '../src/game/lesson.js';
import { metersAt } from '../src/game/rivals.js';
import { keep, POINTS, recall, remember } from '../src/game/saved.js';
import { CUTS, LONG, makeTrack, spot } from '../src/game/track.js';
import { careful, playRace, steady } from './player.js';

const [flat, , coast, desert] = RACES;
const shelf = (text) => {
  const box = { text };
  return { getItem: () => box.text ?? null, setItem: (_, value) => { box.text = value; }, box };
};

test('splits and halves add up to the finish', () => {
  const { contest } = playRace(flat, steady(0.74));
  const rows = fives(contest);
  assert.equal(rows.length, 9);
  let from = 0;
  let total = 0;
  for (const { to, pace } of rows) {
    total += (to - from) * pace;
    from = to;
  }
  assert.ok(Math.abs(total - contest.finish) < 0.5);
  assert.ok(Math.abs(halves(contest).reduce((a, b) => a + b) - contest.finish) < 1e-6);
});

const kickAt = (level) => (c) => (c.kicking && c.body.fuel > 0.01 ? true : c.effort < level);
/** A steady run that misses these tables. */
function missing(race, effort, skip) {
  const contest = new Contest(race);
  while (contest.finish === null) {
    if (contest.station !== null && !skip.includes(contest.next) && contest.body.meters >= STATIONS[contest.next]) contest.grab();
    contest.step(contest.effort < effort);
  }
  return contest;
}

test('each way of racing gets its own lesson, in plain words', () => {
  const said = [
    [/^Empty at 1\d km\. You were at 9\d% effort until then\. About 7\d% lasts all the way here\.$/, playRace(flat, () => true).contest],
    [/tables/, playRace(flat, careful(), { grab: null }).contest],
    [/still in the tank/, playRace(flat, steady(0.7)).contest],
    [/swung between|early and/, playRace(flat, (c) => (c.kicking ? c.body.fuel > 0.01 : Math.floor(c.body.meters / 3000) % 2 ? c.effort < 0.82 : c.effort < 0.66)).contest],
    [/That is how it is done/, playRace(flat, kickAt(0.75)).contest],
  ];
  for (const [pattern, contest] of said) {
    const words = lesson(contest);
    assert.match(words, pattern);
    assert.ok(words.length < 160, words);
  }
});

test('missed gels are named from the first one', () => {
  assert.match(lesson(missing(desert, 0.74, [2])), /a table/);
  assert.match(lesson(missing(desert, 0.74, [2, 5])), /2 tables/);
});

test('a run that hits the wall is never praised, even near the line', () => {
  let late = 0;
  for (const race of RACES) {
    for (let effort = 0.72; effort < 0.8; effort += 0.005) {
      for (const play of [steady(effort), kickAt(effort)]) {
        const { contest } = playRace(race, play);
        const words = lesson(contest);
        if (contest.body.wall === null) continue;
        assert.match(words, /^Empty/);
        if (contest.course.length - contest.body.wall < 2000) late++;
        const told = /You were at (\d+)% .*About (\d+)% lasts/.exec(words);
        if (told) assert.ok(Number(told[1]) > Number(told[2]), words);
      }
    }
  }
  assert.ok(late > 5, 'some of these should run dry in the last 2 km');
});

test('what a gel is worth is checked against a race', () => {
  const wall = (skip) => {
    const contest = new Contest(flat);
    while (contest.body.wall === null && contest.finish === null) {
      if (contest.station !== null && contest.next >= skip) contest.grab();
      contest.step(contest.effort < 0.8);
    }
    return contest.body.wall;
  };
  const lost = wall(0) - wall(1);
  assert.ok(GEL_METERS > lost * 0.5 && GEL_METERS < lost * 1.8, `${GEL_METERS} against ${lost}`);
});

test('a first finish is kept, a slower one is not, a faster one says by how much', () => {
  const saved = recall(shelf());
  const [slow, slower, fast] = [0.72, 0.68, 0.75].map((e) => playRace(flat, steady(e)).contest);
  assert.deepEqual(keep(saved, slow), { first: true, gained: null });
  assert.deepEqual(keep(saved, slower), { first: false, gained: null });
  assert.ok(Math.abs(keep(saved, fast).gained - (slow.finish - fast.finish)) < 1e-9);
  assert.equal(saved.best.flat.time, fast.finish);
});

test('the ghost runs the race you ran', () => {
  const saved = recall(shelf());
  const { contest } = playRace(coast, steady(0.74));
  keep(saved, contest);
  const { ghost } = saved.best.coast;
  assert.equal(ghost.length, POINTS + 1);
  for (const at of [0.1, 0.37, 0.8]) {
    const clock = sampleAt(contest.trace, at);
    assert.ok(Math.abs(metersAt(ghost, clock, contest.course.length) - at * contest.course.length) < 40);
  }
});

test('bests survive a reload', () => {
  const box = shelf();
  const saved = recall(box);
  keep(saved, playRace(flat, steady(0.74)).contest);
  saved.music = saved.tilt = false;
  remember(saved, box);
  assert.deepEqual(recall(box), saved);
});

const fresh = { best: {}, taught: false, steered: false, music: true, effects: true, tilt: true };

test('each switch is remembered, and a mute from before there were two still counts', () => {
  for (const what of ['music', 'effects', 'tilt']) {
    const box = shelf();
    remember({ ...fresh, [what]: false }, box);
    assert.deepEqual(recall(box), { ...fresh, [what]: false });
    assert.equal(recall(shelf(JSON.stringify({ [what]: 'nonsense' })))[what], true);
  }
  assert.deepEqual(recall(shelf('{"sound":false}')), { ...fresh, music: false, effects: false });
});

test('broken or hostile saved data is ignored', () => {
  for (const text of ['', 'no', 'null', '[]', '7', '{"best":3}', '{"best":{"flat":{"time":-1,"place":1}}}', '{"best":{"flat":{"time":11000,"place":"<b>"}}}', '{"best":{"moon":{"time":11000,"place":1}}}']) {
    assert.deepEqual(recall(shelf(text)), fresh, text);
  }
  assert.equal(recall(shelf('{"best":{"flat":{"time":11000,"place":1,"ghost":[1,2]}}}')).best.flat.ghost, null);
  const closed = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
  assert.deepEqual(recall(closed), fresh);
  remember(fresh, closed);
});

test('a browser that will not even hand over its storage does not stop the game', () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('denied'); } });
  try {
    assert.deepEqual(recall(), fresh);
    remember({ best: {} });
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  }
});

test('every road is one long line without jumps, kinks or cliffs', () => {
  for (const race of RACES) {
    const { course } = new Contest(race);
    const track = makeTrack(course, race.course);
    assert.equal(track.x.length, CUTS + 1);
    let last = spot(track, 0, 0);
    for (let s = 1; s <= LONG; s++) {
      const here = spot(track, s, 0);
      const step = Math.hypot(here.x - last.x, here.z - last.z);
      assert.ok(step > 0.9 && step < 1.1, `${race.id} at ${s}: ${step}`);
      assert.ok(Math.abs(here.y - last.y) < 0.35, `${race.id} at ${s} is too steep`);
      const turn = Math.abs(Math.atan2(Math.sin(here.angle - last.angle), Math.cos(here.angle - last.angle)));
      assert.ok(turn < 0.08, `${race.id} at ${s} bends too fast`);
      last = here;
    }
  }
});
