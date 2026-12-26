// One runner's body, moved forward a little at a time. The physiology is the same
// model the Plan Lab uses: slopes cost energy, effort burns carbohydrate, and an
// empty store halves what is left.

import { FLAT_COST } from '../core/cost.js';
import { PACE } from './clock.js';
import { burnOf, COOLED, dragOf, warming } from './weather.js';
import { ABSORB, carbBurn, carbShare, emptyEffort, GEL, STORE, topPower } from '../core/fuel.js';

export class Athlete {
  constructor(vo2max) {
    this.power = topPower(vo2max);
    this.store = STORE;
    this.gut = 0;
    this.meters = 0;
    this.seconds = 0;
    this.speed = 0; // meters per race second
    this.wall = null; // where the store ran out
  }

  get fuel() {
    return this.store / STORE;
  }

  /** The most this runner can do right now. */
  get ceiling() {
    return this.wall === null ? Infinity : emptyEffort(this.gut > 0 ? ABSORB : 0, this.power);
  }

  eat() {
    this.gut += GEL;
  }

  /**
   * @param {number} dt  race seconds
   * @param {number} effort  share of the most the runner can do with oxygen
   * @param {{slope: number, drag: number, heat: number}} road  what a meter costs next to a flat, still, cool one
   */
  step(dt, effort, { slope, drag, heat }) {
    const work = Math.min(effort, this.ceiling);
    this.speed = (work * this.power) / (FLAT_COST * slope * drag);
    this.meters += this.speed * dt;
    this.seconds += dt;
    const absorbed = Math.min(this.gut, ABSORB * dt);
    this.gut -= absorbed;
    if (this.wall !== null) return;
    this.store = Math.min(STORE, this.store - carbBurn(work, this.power) * heat * dt + absorbed);
    if (this.store <= 0) {
      this.store = 0;
      this.wall = this.meters;
    }
  }
}

/**
 * How far the tank lasts if this effort is held, counting the gels still to come,
 * the wind ahead, and the heat as it builds and is cooled at each table.
 * @param {{race: object, heat: number, shelter: number}} air  how hot you are, and how much of the wind others take
 * @param {number[]} stations  meters of the aid stations ahead
 * @returns meters from the start, at most the length of the course
 */
export function reachOf(athlete, course, effort, { race, heat, shelter }, stations) {
  if (athlete.wall !== null) return athlete.wall;
  let { store, gut, meters } = athlete;
  const share = carbShare(effort);
  let next = 0;
  while (meters < course.length) {
    const k = Math.min(course.factors.length - 1, Math.floor(meters / course.step + 1e-9));
    const long = Math.min((k + 1) * course.step, course.length) - meters;
    if (long <= 1e-6) break;
    while (next < stations.length && stations[next] <= meters) {
      gut += GEL;
      heat = Math.max(0, heat - COOLED);
      next++;
    }
    const at = meters / course.length;
    const energy = FLAT_COST * course.factors[k] * dragOf(race, at, shelter) * long;
    const seconds = energy / (effort * athlete.power);
    const absorbed = Math.min(gut, ABSORB * seconds);
    heat = Math.min(1, heat + (warming(race, at, effort) * seconds) / PACE);
    gut -= absorbed;
    const after = Math.min(STORE, store - energy * share * burnOf(heat) + absorbed);
    if (after <= 0) return meters + long * (store / (store - after));
    store = after;
    meters += long;
  }
  return course.length;
}
