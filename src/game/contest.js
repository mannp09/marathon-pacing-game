// The rules of a race. It moves in fixed steps and has no clock, no chance and no
// page, so the same holding and letting go always gives the same result.
//
// You hold to push and let go to ease. Hills lean on your effort: a climb drives it
// up and a descent lets it fall, unless you answer.

import { RIVALS } from '../content/races.js';
import { fromShape } from '../content/courses.js';
import { STEPS } from '../core/course.js';
import { Athlete, reachOf } from './athlete.js';
import { PACE, TICK } from './clock.js';
import { alongOf, homes, pocket, stepLanes } from './lanes.js';
import { metersAt, rivalRun } from './rivals.js';
import { SIDES, STATIONS, VO2MAX } from './rules.js';
import { burnOf, COOLED, dragOf, gustAt, HEAT_COST, warming, WIND } from './weather.js';
import { LONG } from './track.js';

export { PACE, SIDES, STATIONS, TICK };
export const LOW = 0.5;
export const RED = 0.86;
export const KICK = 2000; // meters from the line where the kick opens up

const PUSH = 0.17; // effort gained in a second of holding
const EASE = 0.15; // and lost in a second of rest
const LEAN = 1.5; // how hard a slope leans on effort
const OPENING = 0.62; // everybody starts from a jog

export const NEAR = 190; // meters behind someone where the slipstream begins
export const CLOSE = 60;

export const GRAB = 270; // meters either side of the table that count
export const CLEAN = 115;
const BESIDE = 75; // more of both when you run close to the table
const FUMBLE = 7; // race seconds lost to a clumsy grab

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

export class Contest {
  constructor(race) {
    this.race = race;
    this.course = fromShape(race.course);
    this.body = new Athlete(VO2MAX);
    this.effort = OPENING;
    this.steady = OPENING; // effort over the last moments, which is what the reach is judged by
    this.heat = 0;
    this.shelter = 0;
    this.company = 0.5; // shelter over the last while, which the reach expects to go on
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
    const weather = (at) => ({ drag: 1 + (race.wind ?? 0) * WIND * gustAt(at) * 0.5, heat: 1 + (race.heat ?? 0) * HEAT_COST * at * 0.6 });
    this.rivals = race.field.map((finish, k) => rivalRun(this.course, RIVALS[k], finish, STATIONS, weather));
    for (const rival of this.rivals) Object.assign(rival, { meters: 0, dry: false });
    const places = homes();
    this.rivals.forEach((rival, k) => (rival.place = places[k]));
    this.you = { lane: 0, drift: 0 }; // where you are across the road, 0 in the middle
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
    return dragOf(this.race, this.body.meters / this.course.length, this.shelter);
  }

  get burn() {
    return burnOf(this.heat);
  }

  /** How much closer to the next table you have steered, from 0 to 1. */
  get beside() {
    return clamp(((SIDES[this.next] ?? 0) * this.you.lane) / 1.8, 0, 1);
  }

  /** Meters either side of the table that make a clean grab from here. */
  get clean() {
    return CLEAN + BESIDE * this.beside;
  }

  get grabbing() {
    return GRAB + BESIDE * this.beside;
  }

  /** The station that can be reached for now, or null. */
  get station() {
    const at = STATIONS[this.next];
    return at !== undefined && Math.abs(at - this.body.meters) <= this.grabbing ? this.next : null;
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
    const how = off <= this.clean ? 'clean' : 'fumbled';
    this.taken[station] = how;
    this.next++;
    this.body.eat();
    this.heat = Math.max(0, this.heat - COOLED);
    if (how === 'fumbled') this.stumble = FUMBLE;
    return how;
  }

  /**
   * @param {boolean} holding  whether you push
   * @param {number} steer  -1 for left to 1 for right; 0 goes back to the middle
   * @returns {string[]} what happened in this step: 'missed', 'wall', 'finish'
   */
  step(holding, steer = 0) {
    const events = [];
    if (this.finish !== null) {
      this.after = (this.after ?? 0) + TICK * PACE;
      this.#moveRivals(this.finish + this.after);
      this.#lanes(0);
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

    this.#lanes(steer);
    this.#tuckIn();
    this.company += (this.shelter - this.company) * TICK * 0.12;
    this.heat = clamp(this.heat + TICK * warming(race, at, this.effort), 0, 1);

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
    if (STATIONS[this.next] !== undefined && body.meters > STATIONS[this.next] + this.grabbing) {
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
    if (this.ticks % 6 === 0) this.reach = reachOf(body, course, this.steady, { race, heat: this.heat, shelter: this.company }, STATIONS.slice(this.next));
    return events;
  }

  #moveRivals(seconds) {
    for (const rival of this.rivals) {
      rival.meters = metersAt(rival.times, seconds, this.course.length);
      rival.dry = rival.wall !== null && rival.meters >= rival.wall && seconds < rival.finish;
    }
  }

  /** Find the pocket behind a runner just ahead, and how deep in it you are. */
  #tuckIn() {
    let to = 0;
    this.behind = null;
    for (const rival of this.rivals) {
      const ahead = rival.meters - this.body.meters;
      if (ahead <= CLOSE || ahead >= NEAR) continue;
      const deep = pocket(rival.place.lane - this.you.lane);
      if (deep > to) [to, this.behind] = [deep, rival];
    }
    if (to < 0.3) this.behind = null;
    const change = TICK * 2.4;
    this.shelter = clamp(to, this.shelter - change, this.shelter + change);
    this.sheltered += to;
  }

  #lanes(steer) {
    const { length } = this.course;
    stepLanes(this.you, this.rivals.map((r) => r.place), (this.body.meters / length) * LONG, this.rivals.map((r, k) => alongOf(k, r.meters, length)), steer, TICK);
  }
}

export const MEDALS = ['gold', 'silver', 'bronze'];
export const medalFor = (place) => MEDALS[place - 1] ?? null;
