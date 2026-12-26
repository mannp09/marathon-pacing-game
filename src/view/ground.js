// The land around the road. Near the course it sits just under the road; away
// from it, it rolls off into low hills and then into the dark.

import * as THREE from '../../vendor/three/three.module.min.js';
import { STEPS } from '../core/course.js';

const WIDTH = 230;
const DEPTH = 130;
const COLUMNS = 230;
const ROWS = 130;
const LINES = [10, 20, 50, 100]; // meters between contour lines

/** Smooth noise that is the same on every visit. */
function noise(x, z) {
  const hash = (i, j) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = (x - i) ** 2 * (3 - 2 * (x - i));
  const v = (z - j) ** 2 * (3 - 2 * (z - j));
  const near = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u;
  const far = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
  return near + (far - near) * v;
}

const ease = (from, to, v) => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

function heightAt(world, x, z) {
  let sum = 0;
  let weights = 0;
  let nearest = Infinity;
  for (let k = 0; k <= STEPS; k += 4) {
    const gap = (world.x[k] - x) ** 2 + (world.z[k] - z) ** 2;
    const weight = 1 / (gap + 0.6) ** 2;
    sum += world.y[k] * weight;
    weights += weight;
    if (gap < nearest) nearest = gap;
  }
  const away = Math.sqrt(nearest);
  const hills = noise(x * 0.05 + 9, z * 0.05 + 4) * 9 + noise(x * 0.13, z * 0.13) * 3.4 + noise(x * 0.36, z * 0.36) * 0.9 - 5.5;
  // Hills rise behind the road and fall away in front, so nothing hides it.
  const side = 1 - ease(-6, 26, z) * 0.75;
  return sum / weights - 0.75 + hills * ease(3.4, 26, away) * side - ease(8, 46, away) * 3 * (1 - side);
}

export class Ground {
  constructor() {
    this.geometry = new THREE.PlaneGeometry(WIDTH, DEPTH, COLUMNS, ROWS).rotateX(-Math.PI / 2);
    this.line = { value: 1 };
    const material = new THREE.MeshStandardMaterial({ color: '#292b2f', roughness: 0.94, metalness: 0 });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.line = this.line;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 land;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nland = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 land;\nuniform float line;')
        .replace('#include <opaque_fragment>', `
          float level = land.y / line;
          float edge = abs(fract(level - 0.5) - 0.5) / max(fwidth(level), 1e-4);
          float ink = (1.0 - smoothstep(0.2, 1.1, edge)) * (1.0 - smoothstep(0.25, 0.7, fwidth(level)));
          outgoingLight += vec3(0.026, 0.029, 0.034) * ink;
          vec2 reach = land.xz / vec2(${(WIDTH / 2).toFixed(1)}, ${(DEPTH / 2).toFixed(1)});
          outgoingLight *= 1.0 - smoothstep(0.45, 0.98, length(reach));
          #include <opaque_fragment>`);
    };
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = true;
  }

  load(world) {
    const spots = this.geometry.attributes.position;
    for (let k = 0; k < spots.count; k++) spots.setY(k, heightAt(world, spots.getX(k), spots.getZ(k)));
    spots.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();
    const range = world.top / world.rise;
    this.line.value = (LINES.find((meters) => range / meters <= 30) ?? 200) * world.rise;
  }
}
