import test from 'node:test';
import assert from 'node:assert/strict';
import { RACES } from '../src/content/races.js';
import { Contest, SIDES, STATIONS } from '../src/game/contest.js';
import { EDGE, homes, pocket, stepLanes } from '../src/game/lanes.js';
import { rollOf, steerOf } from '../src/game/tilt.js';
import { playRace, steady } from './player.js';

const DT = 1 / 60;
const alone = (steer, seconds, you = { lane: 0, drift: 0 }) => {
  const seen = [];
  for (let n = 0; n < seconds * 60; n++) {
    stepLanes(you, [], 0, [], steer, DT);
    seen.push(you.lane);
  }
  return { you, seen };
};

test('hands off the wheel, the runner never leaves the middle, in any race', () => {
  for (const race of RACES) {
    let most = 0;
    playRace(race, (contest) => {
      most = Math.max(most, Math.abs(contest.you.lane));
      return contest.effort < 0.74;
    });
    assert.equal(most, 0, race.name);
  }
});

test('steering moves you over, and letting go brings you back without swinging past', () => {
  const { you } = alone(1, 2);
  assert.ok(you.lane > EDGE * 0.95 && you.lane <= EDGE);
  const { seen } = alone(0, 5, you);
  assert.ok(seen.every((lane, k) => lane > -1e-6 && (k === 0 || lane <= seen[k - 1] + 0.05)));
  assert.ok(Math.abs(seen.at(-1)) < 0.02);
});

test('however hard you steer, you stay on the road', () => {
  for (const steer of [-9, -1, 1, 9]) assert.ok(alone(steer, 6).seen.every((lane) => Math.abs(lane) <= EDGE + 1e-6));
});

test('nothing sideways is sudden', () => {
  const you = { lane: 0, drift: 0 };
  let last = 0;
  for (let n = 0; n < 900; n++) {
    stepLanes(you, [], 0, [], n % 120 < 60 ? 1 : -1, DT);
    assert.ok(Math.abs(you.lane - last) < 0.1);
    last = you.lane;
  }
});

test('you never run through anybody, and nobody stops you', () => {
  // Everyone drawn slowly past, while you swing from side to side at every speed.
  for (const swing of [15, 25, 40, 50, 80]) {
    const rivals = homes();
    const you = { lane: 0, drift: 0 };
    let reach = 0;
    let last = 0;
    for (let n = 0; n < 60 * 40; n++) {
      const along = rivals.map((_, k) => 6 + k * 3 - n * 0.012);
      const sides = rivals.map((rival) => Math.sign(rival.lane - you.lane));
      stepLanes(you, rivals, 0, along, Math.sin(n / swing), DT);
      rivals.forEach((rival, k) => {
        if (Math.abs(along[k]) > 0.6) return;
        assert.ok(Math.abs(rival.lane - you.lane) > 0.5, `rival ${k}, swing ${swing}: ${Math.abs(rival.lane - you.lane)}`);
        assert.equal(Math.sign(rival.lane - you.lane), sides[k]);
      });
      assert.ok(Math.abs(you.lane - last) < 0.1);
      last = you.lane;
      reach = Math.max(reach, Math.abs(you.lane));
    }
    assert.ok(reach > 1.2, `${reach}`);
  }
});

test('the pocket is behind a runner, and gone beside one', () => {
  assert.equal(pocket(0), 1);
  assert.ok(pocket(1) < 0.7);
  assert.equal(pocket(1.5), 0);
  const windy = RACES.find((race) => race.wind);
  const sheltered = (steer) => {
    let most = 0;
    const contest = new Contest(windy);
    for (let n = 0; n < 60 * 60 && contest.finish === null; n++) {
      const front = contest.rivals.filter((r) => r.meters > contest.body.meters).sort((a, b) => a.meters - b.meters)[0];
      contest.step(front ? front.meters - contest.body.meters > 100 && contest.effort < 0.95 : contest.effort < 0.72, front ? steer(contest, front) : 0);
      if (n > 600) most += contest.shelter / 60;
    }
    return most;
  };
  const behind = sheltered((contest, front) => Math.max(-1, Math.min(1, front.place.lane / EDGE)));
  const away = sheltered((contest, front) => (front.place.lane > 0 ? -1 : 1));
  assert.ok(behind > away * 2, `${behind.toFixed(1)} s against ${away.toFixed(1)} s`);
});

test('a table is easier to reach from its side, and never out of reach from the middle', () => {
  const at = (steer) => {
    const contest = new Contest(RACES[0]);
    while (contest.body.meters < STATIONS[0] - 100) contest.step(contest.effort < 0.74, steer);
    return contest;
  };
  const [middle, near, far] = [0, SIDES[0], -SIDES[0]].map(at);
  assert.ok(near.clean > middle.clean + 30 && near.grabbing > middle.grabbing && far.clean === middle.clean);
  assert.ok(far.grabbing > 0 && middle.grabbing >= 200);
  while (middle.body.meters < STATIONS[0]) middle.step(middle.effort < 0.74);
  assert.equal(middle.grab(), 'clean');
});

test('a race can be won without ever steering', () => {
  const { contest } = playRace(RACES[0], steady(0.77));
  assert.ok(contest.place <= 3, String(contest.place));
});

test('tipping the right side down steers right, upright and on either side', () => {
  // The same lean, as the phone reports it in each position.
  assert.ok(rollOf(45, 12, 0) > 5);
  assert.ok(rollOf(45, -12, 0) < -5);
  assert.ok(rollOf(12, -40, 90) > 5);
  assert.ok(rollOf(-12, -40, 90) < -5);
  assert.ok(rollOf(-12, 40, 270) > 5);
  assert.ok(rollOf(12, 40, 270) < -5);
  // Tipping it toward you or away is not steering.
  for (const [beta, gamma, turned] of [[10, 0, 0], [80, 0, 0], [0, -20, 90], [0, -80, 90], [0, 70, 270]]) assert.ok(Math.abs(rollOf(beta, gamma, turned)) < 1e-9);
});

test('level is wherever you held it, small wobbles do nothing, and the wheel has an end', () => {
  for (const neutral of [-15, 0, 22]) {
    assert.equal(steerOf(neutral, neutral), 0);
    assert.equal(steerOf(neutral + 2.9, neutral), 0);
    assert.equal(steerOf(neutral - 2.9, neutral), 0);
    assert.ok(steerOf(neutral + 8, neutral) > 0.2 && steerOf(neutral + 8, neutral) < 0.4);
    assert.equal(steerOf(neutral - 60, neutral), -1);
  }
});
