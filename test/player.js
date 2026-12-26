// Scripted players, to prove what can and cannot be done.

import { Contest, STATIONS } from '../src/game/contest.js';

/** Run a race to the end. `play(contest)` says whether to hold. */
export function playRace(race, play, { grab = 0 } = {}) {
  const contest = new Contest(race);
  const seen = [];
  for (let n = 0; contest.finish === null; n++) {
    if (n > 60 * 400) throw new Error('the race never ended');
    const at = STATIONS[contest.next];
    if (grab !== null && at !== undefined && contest.body.meters >= at + grab && contest.station !== null) contest.grab();
    seen.push(...contest.step(play(contest, n)));
  }
  return { contest, seen };
}

/** Keeps effort at one level by feel. */
export const steady = (level) => (contest) => contest.effort < level;

/** Watches the reach line: pushes while the tank lasts to the finish, eases when it does not. */
export const careful = (margin = 0) => (contest) => (contest.kicking ? contest.body.fuel > 0.004 : contest.reach >= contest.course.length - 1 - margin && contest.effort < 0.9);
