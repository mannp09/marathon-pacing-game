// One race's world: land, road, sky, and everything beside the road. Built when a race
// is loaded and thrown away when the next one is.

import * as THREE from '../../vendor/three/three.module.min.js';
import { FANS, LOOKS } from '../content/looks.js';
import { SIDES, STATIONS } from '../game/rules.js';
import { LONG, spot } from '../game/track.js';
import { dice, noise } from './random.js';
import { fan, painted, SHAPES, tower } from './shapes.js';

export const HALF = 3.5; // half the width of the road
const BEFORE = 26; // units of road behind the start
const PAST = 60;
const ACROSS = [-190, -140, -100, -72, -52, -38, -28, -20, -14, -10, -7, -5, -HALF - 0.05, HALF + 0.05, 5, 7, 10, 14, 20, 28, 38, 52, 72, 100, 140, 190];
const ROW = 2.5;

const ease = (from, to, v) => THREE.MathUtils.smoothstep(v, from, to);

/** Height of the land above the road's own height, `lane` units to the side. */
function rise(look, x, z, lane) {
  const away = Math.abs(lane) - HALF;
  if (away <= 0) return -0.03;
  const hills = (noise(x * 0.022 + 7, z * 0.022 + 3) - 0.38) * 15 + (noise(x * 0.07, z * 0.07) - 0.45) * 4;
  let y = -0.05 + hills * look.rough * ease(3, 55, away) + (noise(x * 0.3, z * 0.3) - 0.5) * 0.35 * ease(1, 6, away) * Math.min(1, look.rough + 0.2);
  if (look.sea && lane > 0) y = -0.05 - 12 * ease(1.5, 15, away) + (noise(x * 0.25, z * 0.25) - 0.5) * 2 * ease(2, 8, away);
  return y;
}

function land(track, look) {
  const rows = Math.round((LONG + BEFORE + PAST + 180) / ROW);
  const place = [];
  const color = [];
  const index = [];
  const at = {};
  const [a, b, snow] = [new THREE.Color(look.land[0]), new THREE.Color(look.land[1]), new THREE.Color('#eef3fa')];
  const paint = new THREE.Color();
  for (let r = 0; r <= rows; r++) {
    const along = -BEFORE - 40 + r * ROW;
    for (const lane of ACROSS) {
      spot(track, along, lane, at);
      const up = rise(look, at.x, at.z, lane);
      place.push(at.x, at.y + up, at.z);
      paint.copy(a).lerp(b, THREE.MathUtils.clamp(noise(at.x * 0.06 + 31, at.z * 0.06) * 1.3 - 0.15, 0, 1));
      if (look.snow) paint.lerp(snow, ease(look.snow, look.snow + 5, at.y + up + noise(at.x * 0.2, at.z * 0.2) * 3) * ease(0.3, 5, Math.abs(lane) - HALF));
      color.push(paint.r, paint.g, paint.b);
    }
  }
  const wide = ACROSS.length;
  for (let r = 0; r < rows; r++) for (let c = 0; c + 1 < wide; c++) index.push(r * wide + c, r * wide + c + 1, (r + 1) * wide + c, r * wide + c + 1, (r + 1) * wide + c + 1, (r + 1) * wide + c);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.receiveShadow = true;
  return mesh;
}

/** A band of road between two lanes. */
function band(track, from, to, lift, start, end, each = 0.8) {
  const place = [];
  const index = [];
  const at = {};
  const rows = Math.max(1, Math.round((end - start) / each));
  for (let r = 0; r <= rows; r++) {
    for (const lane of [from, to]) {
      spot(track, start + ((end - start) * r) / rows, lane, at);
      place.push(at.x, at.y + lift, at.z);
    }
    if (r < rows) index.push(r * 2, r * 2 + 1, r * 2 + 2, r * 2 + 1, r * 2 + 3, r * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function merge(list) {
  const place = [];
  const normal = [];
  const index = [];
  for (const one of list) {
    const base = place.length / 3;
    place.push(...one.attributes.position.array);
    normal.push(...one.attributes.normal.array);
    for (const k of one.index.array) index.push(base + k);
    one.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

function writing(draw, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export class Scenery {
  constructor(track, race) {
    this.track = track;
    this.look = LOOKS[race.look];
    this.group = new THREE.Group();
    this.time = { value: 0 };
    const { look, group } = this;

    group.add(land(track, look));
    const tar = new THREE.Mesh(band(track, -HALF, HALF, 0, -BEFORE, LONG + PAST), new THREE.MeshStandardMaterial({ color: look.road, roughness: 0.92 }));
    tar.receiveShadow = true;
    const dashes = [];
    for (let at = -BEFORE + 2; at < LONG + PAST; at += 6) dashes.push(band(track, -0.07, 0.07, 0.014, at, at + 2.2));
    for (const lane of [-HALF + 0.22, HALF - 0.22]) dashes.push(band(track, lane - 0.05, lane + 0.05, 0.014, -BEFORE, LONG + PAST));
    const lines = new THREE.Mesh(merge(dashes), new THREE.MeshStandardMaterial({ color: '#d9dbe2', roughness: 0.8, emissive: '#d9dbe2', emissiveIntensity: look.lit ? 0.12 : 0 }));
    lines.receiveShadow = true;
    group.add(tar, lines);
    if (look.sea) this.#sea();
    this.#beside(race);
    this.#gates();
    this.#tables();
    this.#sky();
  }

  #sea() {
    const { track, look } = this;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1800).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: look.sea, roughness: 0.28, metalness: 0.35 }));
    water.position.set(track.x[800], -6.5, track.z[800]);
    water.material.onBeforeCompile = (shader) => {
      shader.uniforms.time = this.time;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 sea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nsea = (modelMatrix * vec4(position, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 sea; uniform float time;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec2 w = sea.xz;
          float a = sin(w.x * 0.5 + time * 1.3 + sin(w.y * 0.31)) + sin(w.y * 0.7 - time * 1.1 + w.x * 0.22);
          float b = cos(w.y * 0.45 + time * 0.9 + sin(w.x * 0.27)) + cos(w.x * 0.8 + time * 1.4);
          normal = normalize(normal + (viewMatrix * vec4(a * 0.05, 0.0, b * 0.05, 0.0)).xyz);
          diffuseColor.rgb += 0.1 * smoothstep(1.45, 2.0, a);`);
    };
    this.group.add(water);
  }

  /** Scatter each kind along both sides of the road. */
  #beside(race) {
    const roll = dice(race.id.length * 977 + race.id.charCodeAt(0));
    const at = {};
    const dummy = new THREE.Object3D();
    for (const [kind, every, from, to, sides, size] of this.look.beside) {
      const spots = [];
      for (const side of sides === 2 ? [-1, 1] : [sides]) {
        const loose = to > from;
        for (let along = loose ? -BEFORE - 10 : -BEFORE; along < LONG + PAST + (from > 30 ? 120 : 30); along += every * (loose ? 0.6 + roll() * 0.8 : 1)) {
          // Crowds gather at the start, the tables and the finish.
          if (kind === 'fan') {
            const busy = along < 30 || along > LONG - 90 || STATIONS.some((m) => Math.abs(m * this.track.scale - along) < 14);
            if (!busy && every > 2 && roll() > 0.45) continue;
            for (let n = busy && every > 2 ? 5 : 1; n > 0; n--) spots.push([along + roll() * 3, side * (from + roll() * (to - from)), roll()]);
          } else spots.push([along, side * (from + roll() ** 1.4 * (to - from)), roll()]);
        }
      }
      if (kind === 'fan') this.#count(spots);
      const variants = kind === 'fan'
        ? FANS.map(fan)
        : [kind === 'tower' ? tower() : SHAPES[kind]()];
      const material = painted({ time: kind === 'fan' ? this.time : undefined, windows: kind === 'tower' });
      variants.forEach((geometry, v) => {
        const mine = spots.filter((_, k) => k % variants.length === v);
        if (!mine.length) return;
        const mesh = new THREE.InstancedMesh(geometry, material, mine.length);
        mine.forEach(([along, lane, luck], k) => {
          spot(this.track, along, lane, at);
          const near = kind === 'fan' || kind === 'lamp' || kind === 'post';
          dummy.position.set(at.x, at.y + (near && !this.look.sea ? -0.05 : rise(this.look, at.x, at.z, lane)) - (kind === 'tower' || kind === 'peak' || kind === 'mesa' ? 2 : 0), at.z);
          // Face the road, or anywhere at all.
          dummy.rotation.set(0, near || kind === 'house' ? -at.angle + (lane > 0 ? 0 : Math.PI) + (kind === 'fan' ? Math.PI / 2 : kind === 'house' ? -Math.PI / 2 : 0) : luck * 6.3, 0);
          if (kind === 'tower') {
            dummy.rotation.y = -at.angle;
            const tall = (9 + luck ** 2 * 34) * size;
            dummy.scale.set(6 * size + luck * 4, tall, 6 * size + (1 - luck) * 5);
          } else dummy.scale.setScalar(near ? 0.94 + luck * 0.12 : size * (0.72 + luck * 0.62));
          dummy.updateMatrix();
          mesh.setMatrixAt(k, dummy.matrix);
        });
        mesh.castShadow = kind !== 'peak' && kind !== 'mesa' && kind !== 'fan' && kind !== 'tower';
        mesh.frustumCulled = false;
        this.group.add(mesh);
      });
    }
  }

  /** How many people stand near each unit of road, for the sound of them. */
  #count(spots) {
    this.crowd = new Float32Array(LONG + 1);
    for (const [along] of spots) for (let s = Math.max(0, Math.round(along) - 6); s <= Math.min(LONG, along + 6); s++) this.crowd[s] += 1 / 26;
  }

  #stand(object, along, lane = 0, lift = 0) {
    const at = spot(this.track, along, lane);
    object.position.set(at.x, at.y + lift, at.z);
    object.rotation.y = -at.angle;
    this.group.add(object);
    return object;
  }

  /** The start, the finish, and a mark on the road every kilometer. */
  #gates() {
    const { track, group } = this;
    const gate = (text, color, ink) => {
      const arch = new THREE.Group();
      const skin = new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: color, emissiveIntensity: 0.35 });
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.2, 0.7), skin);
        leg.position.set(side * (HALF + 0.75), 2.6, 0);
        leg.castShadow = true;
        arch.add(leg);
      }
      const map = writing((c, w, h) => {
        c.fillStyle = color;
        c.fillRect(0, 0, w, h);
        c.fillStyle = ink;
        c.font = `800 ${h * 0.62}px Manrope, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, w / 2, h * 0.54);
      }, 1024, 160);
      const face = new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.5 });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 2.2, 1.4, 0.72), [skin, skin, skin, skin, face, face]);
      beam.position.y = 5.2;
      beam.castShadow = true;
      arch.add(beam);
      return arch;
    };
    this.#stand(gate('START', '#0071e3', '#ffffff'), 1.6);
    this.#stand(gate('FINISH', '#f5f5f7', '#0b0b0c'), LONG);
    const checks = [];
    for (let row = 0; row < 3; row++) for (let n = row % 2; n < 14; n += 2) checks.push(band(track, -HALF + n * 0.5, -HALF + (n + 1) * 0.5, 0.018, LONG - 0.75 + row * 0.5, LONG - 0.25 + row * 0.5));
    group.add(new THREE.Mesh(merge(checks), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.25 })));

    for (let km = 1; km <= 42; km++) {
      const big = km % 5 === 0;
      const map = writing((c, w, h) => {
        c.font = `800 ${h * 0.78}px Manrope, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#fff';
        c.fillText(km, w / 2, h * 0.55);
      }, 256, 160);
      const digits = new THREE.Mesh(
        new THREE.PlaneGeometry(big ? 3 : 1.9, big ? 2.4 : 1.5),
        new THREE.MeshBasicMaterial({ map, transparent: true, opacity: big ? 0.85 : 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
      );
      const at = spot(track, km * 1000 * track.scale, 0);
      digits.position.set(at.x, at.y + 0.03, at.z);
      digits.rotation.order = 'YXZ';
      digits.rotation.set(-Math.PI / 2 + Math.atan(at.slope), -at.angle, 0);
      group.add(digits);
    }
  }

  /** A table of cups on the right at every station, with a green carpet that marks the reach. */
  #tables() {
    const { track } = this;
    const material = painted();
    this.tables = STATIONS.map((meters, k) => {
      const along = meters * track.scale;
      const table = new THREE.Mesh(SHAPES.table(), material);
      table.castShadow = true;
      const side = SIDES[k];
      this.#stand(table, along, side * (HALF + 0.75));
      const reach = 115 * track.scale;
      const carpet = new THREE.Mesh(band(track, side > 0 ? 0.9 : 0.3 - HALF, side > 0 ? HALF - 0.3 : -0.9, 0.02, along - reach, along + reach, 0.4), new THREE.MeshBasicMaterial({ color: '#30d158', transparent: true, opacity: 0.55, depthWrite: false }));
      this.group.add(carpet);
      return { table, carpet };
    });
  }

  #sky() {
    const { look } = this;
    const [top, middle, low] = look.sky.map((c) => ({ value: new THREE.Color(c) }));
    const sun = new THREE.Vector3(...look.sunAt).normalize();
    this.sun = sun;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top, middle, low, fog: { value: new THREE.Color(look.fog) }, sun: { value: sun }, glow: { value: new THREE.Color(look.sun) }, disc: { value: look.disc }, stars: { value: look.stars } },
      vertexShader: 'varying vec3 way; void main() { way = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 way;
        uniform vec3 top, middle, low, fog, sun, glow; uniform float disc, stars;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        void main() {
          vec3 d = normalize(way);
          vec3 c = mix(low, middle, smoothstep(0.02, 0.22, d.y));
          c = mix(c, top, smoothstep(0.16, 0.7, d.y));
          c = mix(fog, c, smoothstep(-0.02, 0.09, d.y));
          float near = max(0.0, dot(d, sun));
          c += glow * disc * (0.22 * pow(near, 8.0) + 0.5 * pow(near, 90.0) + 2.0 * smoothstep(0.9988, 0.9993, near));
          vec3 cell = floor(d * 190.0);
          float star = step(0.9973, hash(cell)) * smoothstep(0.62, 0.1, length(fract(d * 190.0) - 0.5));
          c += star * stars * smoothstep(0.08, 0.45, d.y) * (0.4 + 0.6 * hash(cell + 3.0));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    this.group.add(this.dome);
  }

  free() {
    this.group.traverse((node) => {
      node.geometry?.dispose();
      for (const material of [node.material].flat()) {
        material?.map?.dispose();
        material?.dispose();
      }
    });
  }
}
