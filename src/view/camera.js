// Where the viewer stands: back far enough to see the whole course, or close
// behind one runner. Every change is eased; drags add to whichever view is on.

import * as THREE from '../../vendor/three/three.module.min.js';

const FOV = 26;
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const turnTo = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class Rig {
  constructor(calm) {
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 900);
    this.calm = calm;
    this.at = { angle: 0, pitch: 0.4, reach: 150, x: 0, y: 0, z: 0, shiftX: 0, shiftY: 0 };
    this.lean = { angle: 0, pitch: 0, zoom: 1 };
    this.jump = true;
  }

  /** @param {{top: number, bottom: number}} clear  pixels covered by words */
  resize(width, height, clear) {
    Object.assign(this, { width, height, clear });
    this.camera.aspect = width / height;
  }

  /** Screen pixels for one unit of the world, at the point being looked at. */
  get pixelsPerUnit() {
    return this.height / (2 * Math.tan((FOV * Math.PI) / 360) * this.at.reach);
  }

  drag(dx, dy) {
    this.lean.angle = clamp(this.lean.angle - dx * 0.005, -1.25, 1.25);
    this.lean.pitch = clamp(this.lean.pitch + dy * 0.004, -0.24, 0.8);
  }

  zoom(by) {
    this.lean.zoom = clamp(this.lean.zoom * by, 0.35, 1.5);
  }

  reset() {
    this.lean = { angle: 0, pitch: 0, zoom: 1 };
  }

  /** The view that holds the whole course inside the clear part of the frame. */
  #whole(world) {
    const aspect = this.width / this.height;
    // A narrow screen looks along the course; a wide one looks across it.
    const angle = -0.1 - 0.85 * clamp((2.5 - aspect) / 1.4, 0, 1) + this.lean.angle;
    const pitch = clamp((aspect < 2 ? 0.52 : 0.42) + this.lean.pitch, 0.12, 1.3);
    const ahead = [-Math.sin(angle) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(angle) * Math.cos(pitch)];
    const right = [Math.cos(angle), 0, -Math.sin(angle)];
    const up = [
      -Math.sin(angle) * Math.sin(pitch), Math.cos(pitch), -Math.cos(angle) * Math.sin(pitch),
    ];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const tall = Math.tan((FOV * Math.PI) / 360);
    const wide = tall * aspect;
    const roomY = Math.max(0.3, 1 - (this.clear.top + this.clear.bottom) / this.height);
    const middle = world.top / 2;
    const spots = [];
    for (let k = 0; k < world.x.length; k += 8) {
      for (const lift of [-1, 4]) {
        const p = [world.x[k], world.y[k] + lift - middle, world.z[k]];
        spots.push([dot(p, right), dot(p, up), dot(p, ahead)]);
      }
    }
    let reach = 20;
    let bounds;
    // Sizing and centering depend on each other; a few rounds settle both.
    let cx = 0;
    let cy = 0;
    for (let round = 0; round < 6; round++) {
      reach = Math.max(...spots.map(([x, y, z]) => Math.max(
        Math.abs(x - cx) / (wide * 0.93) - z,
        Math.abs(y - cy) / (tall * roomY * 0.94) - z,
      )));
      bounds = spots.map(([x, y, z]) => [x / (reach + z), y / (reach + z)]);
      const mid = (n) => (Math.min(...bounds.map((b) => b[n])) + Math.max(...bounds.map((b) => b[n]))) / 2;
      cx = mid(0) * reach;
      cy = mid(1) * reach;
    }
    return {
      angle, pitch, x: 0, y: middle, z: 0,
      reach: reach * this.lean.zoom,
      shiftX: (cx / reach / wide) * (this.width / 2),
      shiftY: (-cy / reach / tall) * (this.height / 2) - (this.clear.top - this.clear.bottom) / 2,
    };
  }

  /** Alongside one runner, a little behind, like a camera on a motorbike. */
  #beside(spot) {
    const angle = Math.atan2(-spot.dx, -spot.dz) + 1.02 + this.lean.angle;
    return {
      angle,
      pitch: clamp(0.4 + Math.abs(Math.atan(spot.dy)) * 0.25 + this.lean.pitch, 0.08, 1.3),
      reach: 21 * this.lean.zoom,
      x: spot.x + spot.dx * 1.5, y: spot.y + 1.5, z: spot.z + spot.dz * 1.5,
      shiftX: 0,
      shiftY: this.clear.bottom / 2,
    };
  }

  /**
   * @param {object|null} spot  the runner to follow, from placeAt(), or null for the whole course
   * @returns true while the view is still moving
   */
  update(world, spot, dt) {
    const to = spot ? this.#beside(spot) : this.#whole(world);
    to.angle = turnTo(this.at.angle, to.angle);
    const pull = this.jump || this.calm ? 1 : 1 - Math.exp(-dt * (spot ? 4.5 : 3.6));
    this.jump = false;
    let moving = 0;
    for (const key of Object.keys(to)) {
      const step = (to[key] - this.at[key]) * pull;
      this.at[key] += step;
      moving = Math.max(moving, Math.abs(to[key] - this.at[key]) / (key === 'angle' || key === 'pitch' ? 0.002 : 0.05));
    }
    const { angle, pitch, reach, x, y, z, shiftX, shiftY } = this.at;
    this.camera.position.set(
      x + Math.sin(angle) * Math.cos(pitch) * reach,
      y + Math.sin(pitch) * reach,
      z + Math.cos(angle) * Math.cos(pitch) * reach,
    );
    this.camera.lookAt(x, y, z);
    // A near plane that keeps its distance leaves enough depth precision for road paint.
    this.camera.near = reach * 0.12;
    this.camera.setViewOffset(this.width, this.height, shiftX, shiftY, this.width, this.height);
    return moving > 1;
  }
}
