// Left and right, from whatever you have: tilting a phone, sliding the finger or mouse
// that holds, or the arrow keys. Letting go or leveling out always comes to 0.

import { rollOf, steerOf } from '../game/tilt.js';

const STILL = 12; // pixels a finger can wander before it steers
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

const turned = () => (((screen.orientation?.angle ?? window.orientation ?? 0) % 360) + 360) % 360;
/** Tilting is for things held in the hand. */
const handheld = () => matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window && window.isSecureContext;

export class Steering {
  constructor(tilt) {
    this.tilt = tilt; // whether the player wants it
    this.keys = new Set();
    this.drag = null;
    this.value = 0;
    this.roll = null;
    this.neutral = null;
    this.answer = null; // what the phone said when asked for motion
  }

  /** Some phones only share motion if asked, and only from a tap. */
  get mustAsk() {
    return this.tilt && handheld() && !this.answer && typeof DeviceOrientationEvent.requestPermission === 'function';
  }

  get canTilt() {
    return handheld() && this.answer !== 'denied' && (this.roll !== null || typeof DeviceOrientationEvent.requestPermission === 'function');
  }

  /** Whether tilting is what steers right now. */
  get tilting() {
    return this.tilt && this.roll !== null;
  }

  /** Start listening. Call it straight from a tap. Resolves once the phone has its answer. */
  async listen() {
    if (!this.tilt || !handheld() || this.listening) return;
    if (this.mustAsk) {
      try {
        this.answer = await DeviceOrientationEvent.requestPermission();
      } catch {
        this.answer = 'denied';
      }
      if (this.answer !== 'granted') return;
    }
    this.listening = true;
    addEventListener('deviceorientation', (event) => this.#read(event));
  }

  #read({ beta, gamma }) {
    if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return; // no sensor in here
    const now = turned();
    const roll = rollOf(beta, gamma, now);
    if (now !== this.turned) this.neutral = roll; // turning the phone round starts afresh
    else if (this.centering) this.neutral += (roll - this.neutral) * 0.15;
    this.neutral ??= roll;
    this.turned = now;
    this.roll = roll;
  }

  /** However you hold the phone from here on is straight ahead. While `on`, it keeps adjusting. */
  center(on) {
    if (on) this.neutral = this.roll;
    this.centering = on;
  }

  key(side, down) {
    if (down) this.keys.add(side);
    else this.keys.delete(side);
  }

  grip(x, touch) {
    this.drag = { from: x, x, far: touch ? Math.min(110, innerWidth * 0.28) : 150, touch };
  }

  slide(x) {
    if (this.drag) this.drag.x = x;
  }

  letGo() {
    this.drag = null;
  }

  clear() {
    this.keys.clear();
    this.drag = null;
  }

  #aim() {
    const keys = [...this.keys].reduce((sum, side) => sum + side, 0);
    if (keys) return Math.sign(keys);
    if (this.drag && !(this.drag.touch && this.tilting)) {
      const off = this.drag.x - this.drag.from;
      return Math.sign(off) * clamp((Math.abs(off) - STILL) / (this.drag.far - STILL), 0, 1);
    }
    return this.tilting ? steerOf(this.roll, this.neutral) : 0;
  }

  /** The wheel now, a little behind the hand so that nothing jerks. */
  read(dt) {
    this.value += (this.#aim() - this.value) * (1 - Math.exp(-dt * 11));
    if (Math.abs(this.value) < 0.01) this.value = 0;
    return this.value;
  }
}
