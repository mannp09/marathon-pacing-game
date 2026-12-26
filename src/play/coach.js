// The first race teaches itself. Each line stays up until you have done what it says.

import { GRAB, STATIONS } from '../game/contest.js';

const touch = () => matchMedia('(hover: none)').matches;

export class Coach {
  constructor() {
    this.at = 0;
    this.time = 0;
    this.held = 0;
  }

  /** @returns {string} what to show now, or nothing */
  watch(contest, holding, dt) {
    this.time += dt;
    const next = () => {
      this.at++;
      this.time = 0;
      return '';
    };
    const ahead = STATIONS[contest.next] - contest.body.meters;
    if (this.at < 3 && ahead < 1500) this.at = 3;
    switch (this.at) {
      case 0:
        this.held += holding ? dt : 0;
        return contest.effort > 0.79 ? next() : touch() ? 'Hold anywhere to push' : 'Hold Space or the mouse to push';
      case 1:
        return contest.effort < 0.76 && this.time > 0.8 ? next() : 'Now let go to ease';
      case 2:
        return this.time > 3.4 ? next() : 'Up top, green is how far your tank lasts. Keep it reaching the end.';
      case 3:
        if (contest.taken[0]) return next();
        return ahead < 1500 + GRAB ? touch() ? 'Tap Gel when the ring closes' : 'Press Enter, or Gel, when the ring closes' : '';
      case 4:
        return this.time < 3.2 ? (contest.taken[0] === 'missed' ? 'Missed it. There is a table every 5 km.' : 'More fuel. There is a table every 5 km.') : next();
      default:
        this.done = true;
        return '';
    }
  }
}
