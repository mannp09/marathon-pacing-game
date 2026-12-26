// The first race teaches itself. Each line stays up until you have done what it says.

import { STATIONS } from '../game/contest.js';

const touch = () => matchMedia('(pointer: coarse)').matches;

const STEER = {
  tilt: 'Tilt to move. Level to come back.',
  slide: 'Slide your finger to move. Let go to come back.',
  keys: 'Arrow keys to move. Let go to come back.',
};

/** What to teach, in order. `done` says when it has been learned. */
const LESSONS = [
  { id: 'push', words: () => (touch() ? 'Hold anywhere to push' : 'Hold Space or the mouse to push'), done: ({ contest }) => contest.effort > 0.79 },
  { id: 'ease', words: () => 'Now let go to ease', done: ({ contest, time }) => contest.effort < 0.76 && time > 0.8 },
  { id: 'steer', words: ({ steering }) => STEER[steering.tilting ? 'tilt' : touch() ? 'slide' : 'keys'], done: ({ contest, time }) => Math.abs(contest.you.lane) > 0.8 || time > 6 },
  { id: 'green', words: () => 'Up top, green is how far your tank lasts. Keep it reaching the end.', done: ({ time }) => time > 3.4 },
];

export class Coach {
  /** @param {{all: boolean}} what  everything, or only how to steer */
  constructor({ all }) {
    this.left = LESSONS.filter(({ id }) => all || id === 'steer');
    this.gel = all ? 'coming' : 'known';
    this.time = 0;
    this.after = 0;
  }

  get done() {
    return this.left.length === 0 && this.gel === 'known';
  }

  /** @returns {string} what to show now, or nothing */
  watch(contest, steering, dt) {
    // The first table does not wait, so it goes ahead of everything else.
    if (this.gel === 'coming') {
      const ahead = STATIONS[0] - contest.body.meters;
      if (contest.taken[0]) this.gel = 'taken';
      else if (ahead < 1500) return touch() ? 'Tap Gel when the ring closes' : 'Press Enter, or Gel, when the ring closes';
    }
    if (this.gel === 'taken') {
      this.after += dt;
      if (this.after < 3) return contest.taken[0] === 'missed' ? 'Missed it. There is a table every 5 km.' : 'More fuel. There is a table every 5 km.';
      this.gel = 'known';
      this.time = 0;
    }
    const [now] = this.left;
    if (!now) return '';
    this.time += dt;
    if (now.done({ contest, time: this.time })) {
      this.left.shift();
      this.time = 0;
      return '';
    }
    return now.words({ steering });
  }
}
