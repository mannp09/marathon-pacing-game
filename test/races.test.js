import assert from 'node:assert/strict';
import test from 'node:test';
import { RACES, RIVALS } from '../src/content/races.js';
import { LOOKS } from '../src/content/looks.js';
import { CLEAN, Contest, GRAB, MEDALS, medalFor, PACE, STATIONS, TICK } from '../src/game/contest.js';
import { levelOf } from '../src/game/level.js';
import { dragOf } from '../src/game/weather.js';
import { careful, playRace, steady } from './player.js';

const [flat] = RACES;
const race = (id) => RACES.find((r) => r.id === id);
/** One effort all the way, then whatever is left in the last two kilometers. */
const level = (effort) => (c) => (c.kicking && c.body.fuel > 0.01 ? true : c.effort < effort);
const efforts = [0.72, 0.725, 0.73, 0.735, 0.74, 0.745, 0.75, 0.755, 0.76, 0.765, 0.77, 0.775];
const best = new Map(RACES.map((r) => [r.id, efforts.map((e) => ({ e, ...playRace(r, level(e)) })).sort((a, b) => a.contest.finish - b.contest.finish)[0]]));

test('there are six races, each with its own name, course, look and full field', () => {
  assert.equal(RACES.length, 6);
  for (const key of ['id', 'name', 'twist', 'look']) assert.equal(new Set(RACES.map((r) => r[key])).size, 6);
  for (const r of RACES) {
    assert.equal(r.field.length, RIVALS.length);
    assert.deepEqual([...r.field].sort((a, b) => a - b), r.field);
    assert.ok(LOOKS[r.look]);
  }
  assert.equal(new Set(RIVALS.map((r) => r.bib)).size, RIVALS.length);
});

for (const r of RACES) {
  test(`${r.name}: a level effort wins it, inside 75 to 100 seconds`, () => {
    const { contest } = best.get(r.id);
    assert.equal(contest.place, 1);
    const real = contest.ticks * TICK;
    assert.ok(real > 75 && real < 100, `${real} s`);
  });

  test(`${r.name}: silver and bronze can be reached too, by easier runs`, () => {
    const places = new Set();
    for (let e = 0.64; e < 0.78; e += 0.004) places.add(playRace(r, steady(e)).contest.place);
    for (const place of [2, 3]) assert.ok(places.has(place), `nobody came in ${place}`);
  });

  test(`${r.name}: flat out from the gun hits the wall and loses`, () => {
    const { contest, seen } = playRace(r, () => true);
    assert.ok(seen.includes('wall'));
    assert.ok(contest.body.wall < 25000);
    assert.ok(contest.place >= 8);
  });

  test(`${r.name}: a fast start loses to a level effort`, () => {
    const { e, contest } = best.get(r.id);
    const quick = playRace(r, (c) => (c.kicking && c.body.fuel > 0.01 ? true : c.effort < (c.body.meters < 14000 ? e + 0.1 : e - 0.05)));
    assert.ok(quick.contest.finish > contest.finish + 60);
  });

  test(`${r.name}: following the green line alone is worth a medal`, () => {
    assert.ok(medalFor(playRace(r, careful()).contest.place));
  });

  test(`${r.name}: skipping every table loses`, () => {
    assert.ok(playRace(r, careful(), { grab: null }).contest.place >= 7);
  });
}

test('never pushing at all is a jog to the back, not a crash', () => {
  const { contest } = playRace(flat, () => false);
  assert.equal(contest.body.wall, null);
  assert.equal(contest.place, 12);
});

test('the same hands always give the same race', () => {
  const [a, b] = [0, 1].map(() => playRace(race('big'), careful()).contest);
  assert.equal(a.finish, b.finish);
  assert.deepEqual(a.trace, b.trace);
});

test('the clock at every cut only moves forward and ends on the finish', () => {
  const { contest } = best.get('rolling');
  assert.equal(contest.trace.length, 481);
  for (let k = 1; k < contest.trace.length; k++) assert.ok(contest.trace[k] > contest.trace[k - 1]);
  assert.equal(contest.trace.at(-1), contest.finish);
  assert.equal(contest.efforts.length, 480);
});

/** Run at one effort until a point, then hand over the race. */
function runTo(r, meters, play = steady(0.74)) {
  const contest = new Contest(r);
  while (contest.body.meters < meters) contest.step(play(contest));
  return contest;
}

test('a gel is there only near a table, and only once', () => {
  assert.equal(runTo(flat, STATIONS[0] - GRAB - 50).grab(), null);
  const contest = runTo(flat, STATIONS[0] - CLEAN + 5);
  assert.equal(contest.grab(), 'clean');
  assert.equal(contest.grab(), null);
  assert.ok(contest.body.gut > 0);
});

test('an early grab still feeds you, but costs a few seconds', () => {
  const after = (offset) => {
    const contest = runTo(flat, STATIONS[0] - GRAB + 10);
    contest.rivals = []; // an empty road, so only the grab differs
    let how = null;
    while (contest.body.meters < 9000) {
      if (!how && contest.body.meters >= STATIONS[0] + offset) how = contest.grab();
      contest.step(contest.effort < 0.74);
    }
    return { how, contest };
  };
  const [early, clean] = [after(-GRAB + 5), after(0)];
  assert.equal(early.how, 'fumbled');
  assert.equal(clean.how, 'clean');
  assert.ok(early.contest.body.seconds > clean.contest.body.seconds + 2);
});

test('there is time to react at a table', () => {
  const contest = runTo(flat, 4000);
  const speed = contest.body.speed * PACE; // meters in a real second
  assert.ok((2 * GRAB) / speed > 1);
  assert.ok((2 * CLEAN) / speed > 0.4);
});

test('running past a table says so', () => {
  const { contest, seen } = playRace(flat, steady(0.7), { grab: null });
  assert.equal(seen.filter((e) => e === 'missed').length, STATIONS.length);
  assert.ok(contest.taken.every((how) => how === 'missed'));
});

test('tucking in behind someone makes the wind cheaper', () => {
  const contest = runTo(race('coast'), 3000);
  contest.shelter = 0;
  const alone = contest.drag;
  contest.shelter = 1;
  assert.ok(alone - contest.drag > 0.07);
});

test('heat builds, burns more fuel, and a cup cools you', () => {
  const contest = runTo(race('desert'), STATIONS[0]);
  const { heat, burn } = contest;
  assert.ok(heat > 0.05 && burn > 1);
  contest.grab();
  assert.ok(contest.heat < heat);
  assert.equal(runTo(flat, 20000).heat, 0);
});

test('climbs lean on your effort and descents let it go', () => {
  const contest = new Contest(race('rolling'));
  let [up, down] = [0, 0];
  while (contest.body.meters < 30000) {
    const before = contest.effort;
    contest.effort = 0.75;
    const { grade } = contest;
    contest.step(false);
    if (grade > 0.02) up = Math.max(up, contest.effort - 0.75);
    if (grade < -0.02) down = Math.min(down, contest.effort - 0.75);
    contest.effort = before;
  }
  assert.ok(up > down);
});

for (const r of RACES) {
  test(`${r.name}: the green line tells the truth, whatever the weather`, () => {
    for (const [effort, from] of [[0.8, 8000], [0.84, 12000], [0.78, 20000]]) {
      const contest = new Contest(r);
      let said = null;
      while (contest.body.wall === null && contest.finish === null) {
        if (contest.station !== null && contest.body.meters >= STATIONS[contest.next]) contest.grab();
        contest.step(contest.effort < effort);
        if (said === null && contest.body.meters > from) said = contest.reach;
      }
      assert.ok(Math.abs(contest.body.wall - said) < 1600, `${effort} from ${from}: said ${Math.round(said)}, was ${Math.round(contest.body.wall)}`);
    }
  });

  test(`${r.name}: the effort it says will last does last, and a little more does not`, () => {
    const level = Math.floor(levelOf(r) * 100) / 100;
    assert.equal(playRace(r, steady(level)).contest.body.wall, null);
    assert.notEqual(playRace(r, steady(level + 0.03)).contest.body.wall, null);
  });
}

test('wind, heat and a late climb lower the effort that lasts', () => {
  for (const id of ['coast', 'desert', 'climb', 'big']) assert.ok(levelOf(race(id)) < levelOf(flat), id);
});

test('alone, the wind takes about one step in eleven', () => {
  let drag = 0;
  for (let k = 0; k < 1000; k++) drag += dragOf(race('coast'), (k + 0.5) / 1000, 0) / 1000;
  const lost = 1 - 1 / drag;
  assert.ok(Math.abs(1 / lost - 11) < 0.5, `one in ${1 / lost}`);
  assert.ok(dragOf(race('coast'), 0.5, 1) < 1.01);
});

test('The Big One has the strongest runners at the front', () => {
  const field = (r) => new Contest(r).rivals.slice(0, 3).map((x) => x.vo2max);
  const big = field(race('big'));
  for (const r of RACES.filter(({ id }) => id !== 'big')) field(r).forEach((fit, k) => assert.ok(big[k] > fit, `${r.name}, place ${k + 1}`));
});

test('the kick only opens near the line, and only with fuel left', () => {
  assert.equal(runTo(flat, 39000, steady(0.6)).kicking, false);
  assert.equal(runTo(flat, 41000, steady(0.6)).kicking, true);
  const empty = runTo(flat, 41000, () => true);
  assert.equal(empty.kicking, false);
});

test('every rival crosses the line on the time in the table', () => {
  for (const r of RACES) {
    const contest = new Contest(r);
    contest.rivals.forEach((rival, k) => assert.ok(Math.abs(rival.times.at(-1) - r.field[k]) < 0.01));
  }
});

test('the fast starters lead early and pay for it', () => {
  const contest = runTo(flat, 10000);
  const freya = contest.rivals.find((r) => r.name === 'Freya');
  const amara = contest.rivals.find((r) => r.name === 'Amara');
  assert.ok(freya.meters > amara.meters);
  assert.ok(freya.finish > amara.finish);
});

test('the first three places are the medals', () => {
  assert.deepEqual([1, 2, 3, 4].map(medalFor), [...MEDALS, null]);
});
