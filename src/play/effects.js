// Things in the air: wind you can see, and paper for the first three.

import * as THREE from '../../vendor/three/three.module.min.js';
import { KITS } from '../content/looks.js';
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
