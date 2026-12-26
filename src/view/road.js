// The road itself, and everything that stands on it.

import * as THREE from '../../vendor/three/three.module.min.js';
import { STEPS } from '../core/course.js';
import { placeAt } from '../core/world.js';

export const HALF_WIDTH = 2.7;

const APRON = 10; // steps of road before the start and after the finish

// The cut through the road, from the left skirt over the top to the right one.
const PROFILE = [
  [-HALF_WIDTH, -1.6], [-HALF_WIDTH, -0.12], [-HALF_WIDTH + 0.12, 0],
  [HALF_WIDTH - 0.12, 0], [HALF_WIDTH, -0.12], [HALF_WIDTH, -1.6],
];

/** A strip of triangles following the course between two lanes and heights. `apron` steps run on past each end. */
export function strip(world, a, b, apron = 0) {
  const spots = [];
  const along = [];
  const faces = [];
  const rows = STEPS + 2 * apron;
  for (let row = 0; row <= rows; row++) {
    const k = row - apron;
    for (const [lane, lift] of [a, b]) {
      const p = placeAt(world, k / STEPS, lane);
      spots.push(p.x, p.y + lift, p.z);
      along.push(k / STEPS, 0);
    }
    if (row < rows) {
      const n = row * 2;
      faces.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(along, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** White digits on nothing, as road paint. */
function paint(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const c = canvas.getContext('2d');
  c.font = '700 104px Manrope, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.fillText(text, 128, 68);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function free(object) {
  object.traverse((node) => {
    node.geometry?.dispose();
    if (node.material?.map) node.material.map.dispose();
    node.material?.dispose();
  });
}

export class Road {
  constructor() {
    this.group = new THREE.Group();
    this.gels = new THREE.Group();
  }

  /** @param {object} unit  marks go down every five of these */
  load(world, course, unit) {
    this.world = world;
    free(this.group);
    this.group.clear();

    const tar = new THREE.MeshStandardMaterial({ color: '#4a4d55', roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide });
    for (let k = 1; k < PROFILE.length; k++) {
      const side = new THREE.Mesh(strip(world, PROFILE[k - 1], PROFILE[k], APRON), tar);
      side.castShadow = true;
      side.receiveShadow = true;
      this.group.add(side);
    }
    for (const end of [-APRON, STEPS + APRON]) this.group.add(this.#cap(end / STEPS, tar));
    const chalk = new THREE.MeshBasicMaterial({ color: '#b9bcc4', side: THREE.DoubleSide });
    for (const edge of [-1, 1]) {
      const at = edge * (HALF_WIDTH - 0.26);
      this.group.add(new THREE.Mesh(strip(world, [at - 0.06, 0.02], [at + 0.06, 0.02], APRON), chalk));
    }

    for (let n = 5; n * unit.meters < course.length - unit.meters / 2; n += 5) {
      this.#mark(n * unit.meters / course.length, String(n), chalk);
    }
    this.#arch(0, '#6e6e73', 0.5);
    this.#arch(1, '#ffffff', 1.4);
    this.group.add(this.gels);
  }

  /** Close the cut end of the road. */
  #cap(fraction, material) {
    const spots = PROFILE.flatMap(([lane, lift]) => {
      const p = placeAt(this.world, fraction, lane);
      return [p.x, p.y + lift, p.z];
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    geometry.setIndex([0, 1, 5, 1, 4, 5, 1, 2, 4, 2, 3, 4]);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }

  #stand(object, fraction, lane, lift) {
    const p = placeAt(this.world, fraction, lane);
    object.position.set(p.x, p.y + lift, p.z);
    object.rotation.order = 'YXZ';
    object.rotation.y = Math.atan2(-p.dx, -p.dz);
    object.rotation.x = Math.atan(p.dy);
    this.group.add(object);
    return object;
  }

  #mark(fraction, text, chalk) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(HALF_WIDTH * 2 - 0.7, 0.1).rotateX(-Math.PI / 2), chalk);
    this.#stand(line, fraction, 0, 0.03);
    const digits = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.7).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: paint(text), transparent: true, opacity: 0.8, depthWrite: false }),
    );
    this.#stand(digits, Math.min(1, fraction + 0.009), 0, 0.05);
  }

  #arch(fraction, color, glow) {
    const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: glow, roughness: 0.4 });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(HALF_WIDTH + 0.5, 0.13, 16, 64, Math.PI), material);
    arch.castShadow = true;
    this.#stand(arch, fraction, 0, -0.1);
  }

  /** Stand one green capsule beside the road for every gel. */
  placeGels(gels, size) {
    while (this.gels.children.length > gels.length) {
      const last = this.gels.children.at(-1);
      free(last);
      this.gels.remove(last);
    }
    while (this.gels.children.length < gels.length) {
      const gel = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.24, 0.5, 8, 20),
        new THREE.MeshStandardMaterial({ color: '#30d158', emissive: '#30d158', emissiveIntensity: 0.7, roughness: 0.35 }),
      );
      gel.castShadow = true;
      this.gels.add(gel);
    }
    gels.forEach((at, k) => {
      const p = placeAt(this.world, at, -HALF_WIDTH - 0.8);
      this.gels.children[k].position.set(p.x, p.y + 0.6 * size, p.z);
      this.gels.children[k].scale.setScalar(size);
    });
  }
}
