// The rules of a race. It moves in fixed steps and has no clock, no chance and no
// page, so the same holding and letting go always gives the same result.
//
// You hold to push and let go to ease. Hills lean on your effort: a climb drives it
// up and a descent lets it fall, unless you answer.

import { RIVALS } from '../content/races.js';
import { fromShape } from '../content/courses.js';
import { STEPS } from '../core/course.js';
import { Athlete, reachOf } from './athlete.js';
import { metersAt, rivalRun } from './rivals.js';

export const TICK = 1 / 60; // real seconds
export const PACE = 130; // race seconds in each real one
export const VO2MAX = 50;
export const LOW = 0.5;
export const RED = 0.86;
export const KICK = 2000; // meters from the line where the kick opens up

const PUSH = 0.17; // effort gained in a second of holding
const EASE = 0.15; // and lost in a second of rest
const LEAN = 1.5; // how hard a slope leans on effort
const OPENING = 0.62; // everybody starts from a jog

const NEAR = 190; // meters behind someone where the slipstream begins
const CLOSE = 60;
const STILL_AIR = 0.04; // saved by tucking in on a calm day
const WIND = 0.14; // what a full headwind adds alone
const SHELTER = 0.8; // the share of the wind that someone else takes

export const STATIONS = [5, 10, 15, 20, 25, 30, 35, 40].map((km) => km * 1000);
export const GRAB = 270; // meters either side of the table that count
export const CLEAN = 115;
const FUMBLE = 7; // race seconds lost to a clumsy grab
const HOTTER = 0.34; // extra fuel burned at full heat
const COOLED = 0.3;

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

/** Gusts come and go along the road, the same every time. */
export const gustAt = (at) => 0.72 + 0.28 * Math.sin(at * 31 + 1) * Math.sin(at * 12.7);

export class Contest {
  constructor(race) {
    this.race = race;
    this.course = fromShape(race.course);
    this.body = new Athlete(VO2MAX);
    this.effort = OPENING;
    this.steady = OPENING; // effort over the last moments, which is what the reach is judged by
    this.heat = 0;
    this.shelter = 0;
    this.behind = null;
    this.next = 0;
    this.taken = STATIONS.map(() => null); // 'clean', 'fumbled' or 'missed'
    this.stumble = 0;
    this.finish = null;
    this.trace = [0]; // the clock at every cut, for splits and the ghost
    this.efforts = [];
    this.sheltered = 0; // steps spent tucked in
    this.reach = this.course.length;
    this.ticks = 0;
    const weather = (at) => ({ drag: 1 + (race.wind ?? 0) * WIND * gustAt(at) * 0.5, heat: 1 + (race.heat ?? 0) * HOTTER * at * 0.6 });
    this.rivals = race.field.map((finish, k) => rivalRun(this.course, RIVALS[k], finish, STATIONS, weather));
    for (const rival of this.rivals) Object.assign(rival, { meters: 0, dry: false });
  }

  get left() {
    return this.course.length - this.body.meters;
  }

  get kicking() {
    return this.left < KICK && this.body.wall === null;
  }

  get grade() {
    return this.course.grades[Math.min(STEPS - 1, Math.floor(this.body.meters / this.course.step))];
  }

  /** Extra cost of the air right now, sheltered or not. */
  get drag() {
    const wind = (this.race.wind ?? 0) * WIND * gustAt(this.body.meters / this.course.length);
    return (1 + wind * (1 - SHELTER * this.shelter)) * (1 - STILL_AIR * this.shelter);
  }

  get burn() {
    return 1 + HOTTER * this.heat;
  }

  /** The station that can be reached for now, or null. */
  get station() {
    const at = STATIONS[this.next];
    return at !== undefined && Math.abs(at - this.body.meters) <= GRAB ? this.next : null;
  }

  /** Where you stand, 1 for first. */
  get place() {
    const ahead = this.finish === null
      ? this.rivals.filter((r) => r.meters > this.body.meters)
      : this.rivals.filter((r) => r.finish < this.finish);
    return ahead.length + 1;
  }

  /** Reach for a cup and a gel. @returns 'clean', 'fumbled' or null when there is nothing there */
  grab() {
    const { station } = this;
    if (station === null || this.finish !== null) return null;
    const off = Math.abs(STATIONS[station] - this.body.meters);
    const how = off <= CLEAN ? 'clean' : 'fumbled';
    this.taken[station] = how;
    this.next++;
    this.body.eat();
    this.heat = Math.max(0, this.heat - COOLED);
    if (how === 'fumbled') this.stumble = FUMBLE;
    return how;
  }

  /** @returns {string[]} what happened in this step: 'missed', 'wall', 'finish' */
  step(holding) {
    const events = [];
    if (this.finish !== null) {
      this.after = (this.after ?? 0) + TICK * PACE;
      this.#moveRivals(this.finish + this.after);
      return events;
    }
    this.ticks++;
    const { body, course, race } = this;
    const at = body.meters / course.length;
    const { grade } = this;

    const top = this.kicking ? 1.12 : 1;
    const drift = clamp(grade * LEAN, -0.09, 0.1);
    const rate = (holding ? PUSH * (this.kicking ? 1.8 : 1) : -EASE) + drift;
    this.effort = clamp(this.effort + rate * TICK, LOW, Math.min(top, Math.max(LOW, body.ceiling)));
    this.steady += (this.effort - this.steady) * TICK * 1.6;

    this.#tuckIn();
    if (race.heat) this.heat = clamp(this.heat + TICK * race.heat * (0.012 + 0.05 * at) * (this.effort / 0.78) ** 2, 0, 1);

    // Late in a lost race the clock runs on faster, so a walk home is not a punishment.
    const dt = TICK * PACE * (body.wall === null ? 1 : 1.5);
    const before = body.meters;
    const secondsBefore = body.seconds;
    const fresh = body.wall === null;
    body.step(dt, this.effort, { slope: course.factors[Math.min(STEPS - 1, Math.floor(before / course.step))], drag: this.drag, heat: this.burn });
    if (this.stumble > 0) {
      const lost = Math.min(this.stumble, dt * 0.6);
      this.stumble -= lost;
      body.meters -= body.speed * lost;
    }
    if (fresh && body.wall !== null) events.push('wall');

    for (let cut = this.trace.length; cut <= STEPS && cut * course.step <= body.meters; cut++) {
      const share = (cut * course.step - before) / (body.meters - before);
      this.trace.push(secondsBefore + share * (body.seconds - secondsBefore));
      this.efforts.push(this.effort);
    }
    if (STATIONS[this.next] !== undefined && body.meters > STATIONS[this.next] + GRAB) {
      this.taken[this.next] = 'missed';
      this.next++;
      events.push('missed');
    }
    if (body.meters >= course.length - 1e-6) {
      this.finish = body.seconds - (body.meters - course.length) / body.speed;
      this.trace[STEPS] = this.finish;
      while (this.efforts.length < STEPS) this.efforts.push(this.effort);
      body.meters = course.length;
      events.push('finish');
    }
    this.#moveRivals(body.seconds);
    if (this.ticks % 6 === 0) this.reach = reachOf(body, course, this.steady, { drag: this.drag, heat: this.burn }, STATIONS.slice(this.next));
    return events;
  }

  #moveRivals(seconds) {
    for (const rival of this.rivals) {
      rival.meters = metersAt(rival.times, seconds, this.course.length);
      rival.dry = rival.wall !== null && rival.meters >= rival.wall && seconds < rival.finish;
    }
  }

  /** Find the runner just ahead, and how much of the slipstream you are in. */
  #tuckIn() {
    let gap = Infinity;
    this.behind = null;
    for (const rival of this.rivals) {
      const ahead = rival.meters - this.body.meters;
      if (ahead > CLOSE && ahead < NEAR && ahead < gap) {
        gap = ahead;
        this.behind = rival;
      }
    }
    const to = this.behind ? 1 : 0;
    this.shelter = clamp(this.shelter + Math.sign(to - this.shelter) * TICK * 2.4, 0, 1);
    this.sheltered += to;
  }
}

export const MEDALS = ['gold', 'silver', 'bronze'];
export const medalFor = (place) => MEDALS[place - 1] ?? null;
