// Things in the air: wind you can see, and paper for the first three.

import * as THREE from '../../vendor/three/three.module.min.js';
import { KITS } from '../content/looks.js';
import { CLOSE, NEAR } from '../game/contest.js';
import { spot } from '../game/track.js';
import { dice } from './random.js';

const STREAKS = 80;
const PAPERS = 260;
const dummy = new THREE.Object3D();

export class Wind {
  constructor() {
    const roll = dice(5);
    this.bits = Array.from({ length: STREAKS }, () => ({ x: (roll() - 0.5) * 22, y: 0.3 + roll() * 6, z: -30 + roll() * 40, fast: 0.7 + roll() * 0.6 }));
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.018, 2.6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }), STREAKS);
    this.mesh.frustumCulled = false;
  }

  /** @param {number} power  how hard it blows here, after any shelter */
  update(at, power, dt) {
    const { material } = this.mesh;
    material.opacity += (power * 0.42 - material.opacity) * Math.min(1, dt * 4);
    this.mesh.visible = material.opacity > 0.01;
    if (!this.mesh.visible) return;
    this.bits.forEach((bit, k) => {
      bit.z += dt * 34 * bit.fast;
      if (bit.z > 8) bit.z -= 40;
      const [c, s] = [Math.cos(at.angle), Math.sin(at.angle)];
      dummy.position.set(at.x + c * bit.x - s * bit.z, at.y + bit.y, at.z + s * bit.x + c * bit.z);
      dummy.rotation.set(0, -at.angle, 0);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(k, dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class Confetti {
  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.08), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PAPERS);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    const color = new THREE.Color();
    for (let k = 0; k < PAPERS; k++) this.mesh.setColorAt(k, color.set(KITS[k % KITS.length]));
  }

  burst({ x, y, z }) {
    const roll = dice(9);
    this.bits = Array.from({ length: PAPERS }, () => {
      const turn = roll() * Math.PI * 2;
      const out = roll() * 4.6;
      return { x: x + Math.cos(turn) * 2.5, y: y + 4.6 + roll() * 2, z: z + Math.sin(turn) * 1.2, vx: Math.cos(turn) * out, vy: 1 + roll() * 5, vz: Math.sin(turn) * out, spin: roll() * 6, rate: 3 + roll() * 7 };
    });
    this.floor = y;
    this.mesh.visible = true;
  }

  clear() {
    this.mesh.visible = false;
  }

  update(dt) {
    if (!this.mesh.visible) return;
    this.bits.forEach((bit, k) => {
      const drag = Math.exp(-1.7 * dt);
      bit.vx *= drag;
      bit.vz *= drag;
      bit.vy = Math.max(-1.5, bit.vy - 6 * dt);
      if (bit.y > this.floor + 0.05) {
        bit.x += bit.vx * dt + Math.sin(bit.spin) * 0.5 * dt;
        bit.y += bit.vy * dt;
        bit.z += bit.vz * dt;
        bit.spin += bit.rate * dt;
      }
      dummy.position.set(bit.x, bit.y, bit.z);
      dummy.rotation.set(bit.spin, bit.spin * 0.7, bit.spin * 0.3);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(k, dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const ROWS = 12;

/** The still air behind the runner just ahead, drawn as a soft patch on the road. */
export class Pocket {
  constructor() {
    const index = [];
    const across = [];
    for (let r = 0; r <= ROWS; r++) {
      for (const [n, side] of [-1, 0, 1].entries()) {
        across.push(side, r / ROWS);
        if (r < ROWS && n < 2) index.push(r * 3 + n, r * 3 + n + 1, r * 3 + n + 3, r * 3 + n + 1, r * 3 + n + 4, r * 3 + n + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    this.place = new THREE.BufferAttribute(new Float32Array((ROWS + 1) * 9), 3);
    geometry.setAttribute('position', this.place);
    geometry.setAttribute('across', new THREE.Float32BufferAttribute(across, 2));
    geometry.setIndex(index);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { color: { value: new THREE.Color('#ffffff') }, much: { value: 0 } },
      vertexShader: 'attribute vec2 across; varying vec2 at; void main() { at = across; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 color; uniform float much; varying vec2 at; void main() { float edge = 1.0 - smoothstep(0.35, 1.0, abs(at.x)); gl_FragColor = vec4(color, much * edge * smoothstep(0.0, 0.3, at.y) * (1.0 - smoothstep(0.75, 1.0, at.y))); }',
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.green = new THREE.Color('#6bf08f');
    this.white = new THREE.Color('#ffffff');
  }

  /**
   * @param {number|null} tucked  how sheltered you are, or null to draw nothing
   * @param {number} behind  who shelters you, or 0
   */
  update(track, along, lanes, tucked, behind, windy, dt) {
    const { uniforms } = this.mesh.material;
    // With nobody in front of you, show the one that is easiest to get behind.
    let who = tucked === null ? 0 : behind;
    let least = Infinity;
    for (let k = 1; k < along.length && tucked !== null && !behind; k++) {
      const gap = along[k] - along[0];
      const reach = gap + 3 * Math.abs(lanes[k] - lanes[0]);
      if (gap > 1 && gap < 11 && reach < least) [who, least] = [k, reach];
    }
    if (who !== this.who) {
      // Fade out where it was before showing up behind someone else.
      uniforms.much.value = Math.max(0, uniforms.much.value - dt * 1.2);
      if (uniforms.much.value > 0 && this.who) who = this.who;
      else this.who = who;
    } else if (who) uniforms.much.value += ((windy ? 0.3 : 0.2) + tucked * 0.14 - uniforms.much.value) * Math.min(1, dt * 4);
    this.mesh.visible = who > 0 && uniforms.much.value > 0.005;
    if (!this.mesh.visible) return;
    uniforms.color.value.lerpColors(this.white, this.green, tucked ?? 0);
    const at = {};
    const [near, far] = [CLOSE * track.scale * 0.75, NEAR * track.scale];
    for (let r = 0; r <= ROWS; r++) {
      for (let n = 0; n < 3; n++) {
        spot(track, along[who] - far + ((far - near) * r) / ROWS, lanes[who] + (n - 1) * 0.8, at);
        this.place.setXYZ(r * 3 + n, at.x, at.y + 0.03, at.z);
      }
    }
    this.place.needsUpdate = true;
  }
}

/** A cup handed over from the table. */
export class Cup {
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.15, 12), new THREE.MeshStandardMaterial({ color: '#30d158', emissive: '#30d158', emissiveIntensity: 0.6 }));
    this.clear();
  }

  send({ x, y, z }) {
    this.from = { x, y: y + 1.1, z };
    this.time = 0;
    this.mesh.visible = true;
  }

  clear() {
    this.mesh.visible = false;
  }

  update(here, dt) {
    if (!this.mesh.visible) return;
    this.time += dt;
    const way = Math.min(1, this.time / 0.32);
    const mix = (a, b) => a + (b - a) * way;
    // It ends at the runner's hand and goes along for a moment.
    const [x, z] = [here.x + Math.cos(here.angle) * 0.25 + Math.sin(here.angle) * 0.3, here.z + Math.sin(here.angle) * 0.25 - Math.cos(here.angle) * 0.3];
    this.mesh.position.set(mix(this.from.x, x), mix(this.from.y, here.y + 1.35) + Math.sin(way * Math.PI) * 0.35, mix(this.from.z, z));
    if (this.time > 0.75) this.clear();
  }
}
