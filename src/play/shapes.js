// What stands beside the road, each made of a few plain solids welded into one mesh
// with its colors painted on. `glow` marks parts that shine by themselves.

import * as THREE from '../../vendor/three/three.module.min.js';

/** Weld parts of { shape, color, at, turn, size, glow } into one geometry. */
export function weld(parts) {
  const place = [];
  const normal = [];
  const color = [];
  const glow = [];
  const index = [];
  const paint = new THREE.Color();
  for (const { shape, color: hex, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], glow: shine = 0, fade } of parts) {
    const own = shape.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size)));
    const base = place.length / 3;
    const { position, normal: facing } = own.attributes;
    for (let k = 0; k < position.count; k++) {
      place.push(position.getX(k), position.getY(k), position.getZ(k));
      normal.push(facing.getX(k), facing.getY(k), facing.getZ(k));
      paint.set(hex);
      if (fade) paint.lerp(new THREE.Color(fade.color), THREE.MathUtils.smoothstep(position.getY(k), fade.from, fade.to));
      color.push(paint.r, paint.g, paint.b);
      glow.push(shine);
    }
    const list = own.index ? Array.from(own.index.array) : Array.from({ length: position.count }, (_, k) => k);
    for (const k of list) index.push(base + k);
    own.dispose();
    shape.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
  geometry.setIndex(index);
  return geometry;
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);
const pole = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);

/** A lumpy stone: a ball pushed in and out. */
function lump(r, seed, flat = 0.7) {
  const shape = new THREE.IcosahedronGeometry(r, 1);
  const spots = shape.attributes.position;
  for (let k = 0; k < spots.count; k++) {
    const [x, y, z] = [spots.getX(k), spots.getY(k), spots.getZ(k)];
    const push = 0.82 + 0.3 * Math.abs(Math.sin(x * 5.1 + seed) * Math.cos(z * 4.3 + y * 3.7 + seed));
    spots.setXYZ(k, x * push, y * push * flat, z * push);
  }
  shape.computeVertexNormals();
  return shape;
}

export const SHAPES = {
  oak: () => weld([
    { shape: pole(0.14, 0.24, 2), color: '#5a4030', at: [0, 1, 0] },
    { shape: lump(1.5, 1, 0.95), color: '#3f6b2c', at: [0, 3.1, 0], fade: { color: '#8fae45', from: 2.6, to: 4.6 } },
    { shape: lump(1.05, 4, 0.95), color: '#3a6329', at: [0.9, 2.6, 0.4], fade: { color: '#86a540', from: 2.2, to: 3.6 } },
    { shape: lump(0.95, 7, 0.95), color: '#355c27', at: [-0.85, 2.5, -0.3], fade: { color: '#7d9d3c', from: 2.1, to: 3.4 } },
  ]),
  pine: () => weld([
    { shape: pole(0.13, 0.18, 1), color: '#4a3527', at: [0, 0.5, 0] },
    ...[[1.35, 2, 1.7], [1.05, 1.8, 2.9], [0.7, 1.6, 4]].map(([r, h, y]) => ({ shape: cone(r, h, 9), color: '#1f4a34', at: [0, y, 0], fade: { color: '#4d8a5a', from: y - 0.6, to: y + 0.9 } })),
  ]),
  cactus: () => weld([
    { shape: new THREE.CapsuleGeometry(0.3, 2.6, 5, 9), color: '#3f7a45', at: [0, 1.5, 0] },
    { shape: new THREE.CapsuleGeometry(0.19, 0.9, 4, 8), color: '#4a874d', at: [0.75, 2, 0] },
    { shape: new THREE.CapsuleGeometry(0.17, 0.4, 4, 8), color: '#4a874d', at: [0.45, 1.6, 0], turn: [0, 0, Math.PI / 2] },
    { shape: new THREE.CapsuleGeometry(0.17, 0.6, 4, 8), color: '#4a874d', at: [-0.65, 1.7, 0] },
    { shape: new THREE.CapsuleGeometry(0.15, 0.3, 4, 8), color: '#4a874d', at: [-0.4, 1.4, 0], turn: [0, 0, Math.PI / 2] },
  ]),
  rock: () => weld([
    { shape: lump(0.95, 2), color: '#7d7468', at: [0, 0.3, 0], fade: { color: '#a89c8a', from: 0.1, to: 0.9 } },
    { shape: lump(0.5, 6), color: '#6f675d', at: [1, 0.15, 0.4] },
  ]),
  mesa: () => weld([
    { shape: pole(13, 19, 15, 9), color: '#8f4a2c', at: [0, 5, 0], fade: { color: '#d98a55', from: 0, to: 13 } },
    { shape: pole(12, 13, 5, 9), color: '#b4633a', at: [0, 14, 0], fade: { color: '#e8a06a', from: 12, to: 17 } },
  ]),
  peak: () => weld([
    { shape: cone(34, 48, 7), color: '#5d6d84', at: [0, 18, 0], fade: { color: '#f4f8ff', from: 16, to: 24 } },
    { shape: cone(22, 32, 6), color: '#556580', at: [20, 11, 10], fade: { color: '#eef4ff', from: 12, to: 19 } },
  ]),
  house: () => weld([
    { shape: box(3.6, 2.4, 3), color: '#eae4d8', at: [0, 1.2, 0] },
    { shape: new THREE.CylinderGeometry(0.02, 2.35, 1.5, 4).rotateY(Math.PI / 4), color: '#a4523c', at: [0, 3.1, 0], size: [1.15, 1, 0.98] },
    { shape: box(0.7, 0.8, 0.06), color: '#ffdf9a', at: [-0.9, 1.4, 1.52], glow: 0.5 },
    { shape: box(0.7, 0.8, 0.06), color: '#ffdf9a', at: [0.9, 1.4, 1.52], glow: 0.5 },
  ]),
  light: () => weld([
    { shape: pole(1.5, 2.3, 13, 18), color: '#f4f2ec', at: [0, 6.5, 0] },
    { shape: pole(1.76, 1.92, 2.2, 18), color: '#c23b32', at: [0, 9, 0] },
    { shape: pole(2.02, 2.18, 2.2, 18), color: '#c23b32', at: [0, 3.6, 0] },
    { shape: pole(1.1, 1.1, 1.7, 14), color: '#fff0b8', at: [0, 13.9, 0], glow: 1.6 },
    { shape: cone(1.7, 1.4, 16), color: '#8c2b25', at: [0, 15.4, 0] },
  ]),
  lamp: () => weld([
    { shape: pole(0.06, 0.09, 5, 7), color: '#3c3f4a', at: [0, 2.5, 0] },
    { shape: box(1.1, 0.08, 0.14), color: '#3c3f4a', at: [-0.45, 5, 0] },
    { shape: ball(0.2, 2), color: '#ffe2ae', at: [-0.95, 4.86, 0], glow: 2.4 },
  ]),
  post: () => weld([
    { shape: pole(0.05, 0.05, 0.9, 6), color: '#dcd7cc', at: [0, 0.45, 0] },
    { shape: pole(0.055, 0.055, 0.12, 6), color: '#e2483f', at: [0, 0.8, 0] },
  ]),
  table: () => weld([
    { shape: box(0.8, 0.08, 3.4), color: '#f5f5f7', at: [0, 0.95, 0] },
    { shape: box(0.7, 0.86, 3.3), color: '#0f8f4a', at: [0, 0.48, 0] },
    ...Array.from({ length: 8 }, (_, k) => ({ shape: pole(0.09, 0.07, 0.22, 8), color: '#30d158', at: [k % 2 ? 0.16 : -0.16, 1.1, -1.4 + k * 0.4], glow: 0.5 })),
  ]),
};

/** A piece of an arm or a leg between two points. */
function bar(from, to, thick, color) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const way = b.clone().sub(a);
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
  const middle = a.add(b).multiplyScalar(0.5);
  return { shape: new THREE.CapsuleGeometry(thick, way.length(), 2, 6), color, at: middle.toArray(), turn: [turn.x, turn.y, turn.z] };
}

// Elbow and hand of each arm: both up, one up, clapping, holding a sign.
const CHEERS = {
  up: [[[-0.36, 1.62, 0.04], [-0.3, 1.94, 0.02]], [[0.37, 1.6, 0.04], [0.34, 1.92, 0.04]]],
  wave: [[[-0.34, 1.12, 0.05], [-0.22, 1.02, 0.24]], [[0.4, 1.58, 0], [0.42, 1.9, 0.02]]],
  clap: [[[-0.32, 1.16, 0.14], [-0.03, 1.3, 0.32]], [[0.32, 1.16, 0.14], [0.03, 1.3, 0.32]]],
  sign: [[[-0.33, 1.55, 0.14], [-0.28, 1.86, 0.18]], [[0.33, 1.55, 0.14], [0.28, 1.86, 0.18]]],
};

/** Someone at the roadside, facing it. */
export function fan({ coat, legs, skin, hair, cheer, sign }) {
  const parts = [
    { shape: new THREE.CapsuleGeometry(0.17, 0.32, 5, 10), color: coat, at: [0, 1.16, 0], size: [1.16, 1, 0.76] },
    { shape: new THREE.CapsuleGeometry(0.15, 0.08, 4, 10), color: coat, at: [0, 0.92, 0], size: [1.1, 1, 0.8] },
    { shape: ball(0.115, 2), color: skin, at: [0, 1.66, 0.01], size: [0.9, 1.12, 1] },
    { shape: ball(0.125, 2), color: hair, at: [0, 1.7, -0.025], size: [0.93, 1.02, 0.96] },
    bar([0, 1.46, 0], [0, 1.56, 0], 0.05, skin),
  ];
  [-1, 1].forEach((side, k) => {
    const [elbow, hand] = CHEERS[cheer][k];
    parts.push(
      bar([side * 0.1, 0.86, 0], [side * 0.12, 0.1, 0.01], 0.075, legs),
      { shape: ball(0.085, 1), color: '#26262b', at: [side * 0.12, 0.04, 0.06], size: [0.85, 0.6, 1.5] },
      bar([side * 0.2, 1.34, 0], elbow, 0.052, coat),
      bar(elbow, hand, 0.042, coat),
      { shape: ball(0.055, 1), color: skin, at: [hand[0], hand[1] + (hand[1] > 1.5 ? 0.06 : 0), hand[2]] },
    );
  });
  if (sign) {
    parts.push({ shape: box(0.78, 0.46, 0.03), color: sign, at: [0, 2.12, 0.2], glow: 0.12 });
    [0.3, 0.46, 0.22].forEach((wide, k) => parts.push({ shape: box(wide, 0.045, 0.01), color: '#26262b', at: [0, 2.24 - k * 0.115, 0.22] }));
  }
  return weld(parts);
}

/** A material for welded shapes. `time` makes a crowd jump. */
export function painted({ time, windows = false } = {}) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    if (time) shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float glow; varying float vGlow; ${windows ? 'varying vec3 wall; varying vec3 face; varying float seed;' : ''} ${time ? 'uniform float time;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlow = glow;
        ${windows ? 'vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); wall = position * size; face = normal; seed = fract(instanceMatrix[3].x * 0.731 + instanceMatrix[3].z * 0.377);' : ''}
        ${time ? 'float hop = max(0.0, sin(time * 7.0 + instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7)); transformed.y += hop * 0.16;' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vGlow; ${windows ? 'varying vec3 wall; varying vec3 face; varying float seed;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vGlow;
        ${windows ? `
        if (abs(face.y) < 0.5) {
          vec2 at = vec2(abs(face.x) > 0.5 ? wall.z : wall.x, wall.y) / vec2(1.25, 1.7) + 40.0;
          vec2 cell = floor(at);
          vec2 in_ = abs(fract(at) - 0.5);
          float pane = (1.0 - smoothstep(0.24, 0.3, in_.x)) * (1.0 - smoothstep(0.28, 0.34, in_.y));
          float roll = fract(sin(dot(cell, vec2(12.9898, 78.233)) + seed * 91.7 + face.x * 7.0 + face.z * 3.0) * 43758.5453);
          vec3 warm = mix(vec3(1.0, 0.72, 0.38), vec3(0.62, 0.78, 1.0), step(0.8, fract(roll * 17.0)));
          totalEmissiveRadiance += warm * pane * step(0.6, roll) * (0.35 + 0.65 * fract(roll * 31.0));
        }` : ''}`);
  };
  material.customProgramCacheKey = () => `painted-${Boolean(time)}-${windows}`;
  return material;
}

export const tower = () => weld([{ shape: box(1, 1, 1).translate(0, 0.5, 0), color: '#2a2d3f' }]);
