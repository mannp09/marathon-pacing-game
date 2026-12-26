// Who runs where across the road. Your place is yours: it goes where you steer, comes
// back to the middle when you stop, and nothing else moves it. Rivals make room.

import { LONG } from './track.js';

export const EDGE = 2.5; // how far from the middle you can steer; the road is 3.5 either side
const VERGE = 2.9; // and how far a rival can be pushed
const WIDTH = 0.85; // room two runners need side by side
const SHOULDERS = 0.56; // room nobody gets inside
const STEERING = 3; // how briskly you move, and how gently you come back
const RETURNING = 1.9;

// Rivals each have a favorite line, and a place in the crowd at the start.
const HOMES = [0.4, -1.3, 1.9, -0.4, 1, -2.1, 0.2, -1, 1.5, -1.7, 2.3];
const GRID = [1.5, 0.4, 2.7, 1.3, 2.4, 0.3, 2.9, 1.5, 3.9, 0.6, 1.2];

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const smooth = (t) => t * t * (3 - 2 * t);

/** How far along the drawn road a rival is, in units. The start is staggered so nobody stands in anybody. */
export const alongOf = (k, meters, length) => (meters / length) * LONG + GRID[k] * Math.max(0, 1 - meters / 1200);

export const homes = () => HOMES.map((lane) => ({ lane, drift: 0 }));

/** A spring that settles without swinging past. */
function settle(one, want, pace, dt) {
  one.drift += (pace * pace * (want - one.lane) - 2 * pace * one.drift) * dt;
  one.lane += one.drift * dt;
}

/** How deep in the pocket behind a rival you are, from the gap ahead and to the side. */
export function pocket(aside) {
  return 1 - smooth(clamp((Math.abs(aside) - 0.6) / 0.75, 0, 1));
}

/**
 * Move everybody sideways for one step.
 * @param {{lane: number, drift: number}} you
 * @param {{lane: number, drift: number}[]} rivals
 * @param {number} mine  how far along you are, in units
 * @param {number[]} along  the same for each rival
 * @param {number} steer  -1 for hard left to 1 for hard right
 */
export function stepLanes(you, rivals, mine, along, steer, dt) {
  // A rival with no road left holds their ground, so you slide along beside them.
  let [low, high] = [-EDGE, EDGE];
  rivals.forEach((rival, k) => {
    if (Math.abs(along[k] - mine) > 0.9 || Math.abs(rival.lane) < VERGE - 0.25) return;
    if (rival.lane > 0) high = Math.min(high, rival.lane - WIDTH);
    else low = Math.max(low, rival.lane + WIDTH);
  });
  // Who is on which side of you, before anybody moves.
  const sides = rivals.map((rival, k) => (Math.abs(along[k] - mine) < 1.15 ? Math.sign(rival.lane - you.lane) || (HOMES[k] >= you.lane ? 1 : -1) : 0));
  settle(you, clamp(clamp(steer, -1, 1) * EDGE, low, high), Math.abs(steer) > 0.02 ? STEERING : RETURNING, dt);

  rivals.forEach((rival, k) => {
    let [left, right] = [-VERGE, VERGE];
    let pressed = false;
    const keepOff = (other, room) => {
      const side = Math.abs(rival.lane - other) > 0.02 ? rival.lane - other : HOMES[k] >= other ? 1 : -1;
      if (side > 0) left = Math.max(left, other + room);
      else right = Math.min(right, other - room);
      pressed ||= Math.abs(rival.lane - other) < room;
    };
    const ahead = along[k] - mine;
    if (ahead < 1.15 && ahead > -3.2) keepOff(you.lane, ahead < -0.6 ? 1.05 : WIDTH);
    for (let j = 0; j < k; j++) if (Math.abs(along[j] - along[k]) < 0.9) keepOff(rivals[j].lane, WIDTH * 0.85);
    const want = left > right ? clamp((left + right) / 2, -VERGE, VERGE) : clamp(HOMES[k], left, right);
    settle(rival, want, pressed ? 6.5 : 2.2, dt);
  });

  // Shoulder to shoulder, you lean on each other and move over together.
  for (let twice = 0; twice < 2; twice++) {
    sides.forEach((side, k) => {
      if (!side) return;
      const rival = rivals[k];
      const room = SHOULDERS * clamp((1.15 - Math.abs(along[k] - mine)) / 0.5, 0, 1);
      const short = room - side * (rival.lane - you.lane);
      if (short <= 0) return;
      // Off the wheel you hold your line, and they make all of the room.
      const give = Math.min(short * (Math.abs(steer) > 0.02 ? 0.7 : 1), Math.max(0, VERGE - side * rival.lane));
      rival.lane += side * give;
      you.lane -= side * (short - give);
      if (side * (you.drift - rival.drift) > 0) {
        const both = (you.drift + rival.drift) / 2;
        rival.drift = both;
        if (short > give + 1e-9) you.drift = both;
      }
    });
  }
}
