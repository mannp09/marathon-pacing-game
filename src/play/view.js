// The 3D side of the game. It is told where everybody is and draws it. It never
// decides anything about the race.

import * as THREE from '../../vendor/three/three.module.min.js';
import { RoomEnvironment } from '../../vendor/three/RoomEnvironment.js';
import { RIVALS } from '../content/races.js';
import { HAIRS, KITS, SKINS } from '../content/looks.js';
import { LONG, makeTrack, spot } from '../game/track.js';
import { Confetti, Wind } from './effects.js';
import { Bibs, Runners } from './runners.js';
import { HALF, Scenery } from './scenery.js';

const YOU = 0;
const LANES = [0.4, -1.3, 1.9, -0.4, 1, -2.1, 0.2, -1, 1.5, -1.7, 2.3];
// Where each rival stands on the line, in units ahead of you.
const GRID = [1.5, 0.2, 2.7, 1.3, 2.4, 0.3, 2.9, 1.5, 3.9, 0, 1.2];
const ease = (now, to, rate, dt) => now + (to - now) * (1 - Math.exp(-rate * dt));
const turnTo = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

const kit = (k) => (k < 0
  ? { shirt: '#ffffff', shorts: '#111114', skin: SKINS[3], hair: HAIRS[0], shoes: '#30d158', shades: '#101114' }
  : { shirt: KITS[k % KITS.length], shorts: k % 3 ? '#17181d' : '#2b2f45', skin: SKINS[(k * 3 + 1) % SKINS.length], hair: HAIRS[(k * 5 + 1) % HAIRS.length], shoes: k % 2 ? '#f5f5f7' : '#ffd60a', shades: '#101114' });

export class View {
  constructor(canvas, { calm }) {
    this.calm = calm;
    this.limit = 2; // pixels per point, lowered on slow machines
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.canvas = canvas;

    this.scene = new THREE.Scene();
    const room = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.22;
    room.dispose();

    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.04;
    this.air = new THREE.HemisphereLight('#fff', '#333', 1);
    // A soft light that travels with the leader of the picture, so night races read.
    this.follow = new THREE.PointLight('#ffffff', 0, 16, 1.4);
    this.scene.add(this.sun, this.sun.target, this.air, this.follow);

    const count = RIVALS.length + 1;
    this.runners = new Runners(count);
    this.runners.dress([kit(-1), ...RIVALS.map((_, k) => kit(k))]);
    this.bibs = new Bibs(count);
    this.ghost = new Runners(1, { ghost: true });
    this.ghost.group.visible = false;
    this.wind = new Wind();
    this.confetti = new Confetti();
    this.scene.add(this.runners.group, this.bibs.mesh, this.ghost.group, this.wind.mesh, this.confetti.mesh);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1200);
    this.eye = new THREE.Vector3();
    this.goal = new THREE.Vector3();
    this.phases = Array.from({ length: count }, (_, k) => k * 1.7);
    this.lanes = [0.6, ...LANES];
    this.speeds = new Array(count).fill(10);
    this.shake = 0;
    document.fonts.load('800 100px Manrope').then(() => this.bibs.write(['YOU', ...RIVALS.map(({ bib }) => String(bib))]), () => {});
  }

  load(contest) {
    if (this.loaded === contest.race.id) {
      this.start();
      return;
    }
    this.loaded = contest.race.id;
    if (this.scenery) {
      this.scene.remove(this.scenery.group);
      this.scenery.free();
    }
    this.track = makeTrack(contest.course, contest.race.course);
    this.scenery = new Scenery(this.track, contest.race);
    this.scene.add(this.scenery.group);
    const { look } = this.scenery;
    this.scene.fog = new THREE.Fog(look.fog, look.near, look.far);
    this.scene.background = new THREE.Color(look.fog);
    this.sun.color.set(look.sun);
    this.sun.intensity = look.sunPower;
    this.air.color.set(look.air);
    this.air.groundColor.set(look.earth);
    this.air.intensity = look.airPower;
    this.follow.intensity = look.lit * 26;
    this.lit = look.lit;
    this.start();
  }

  /** Back to the line, with the camera already in place. */
  start() {
    this.jump = true;
    this.confetti.clear();
    this.lanes = [0.6, ...LANES];
    this.last = null;
    this.over = 0;
    for (const { table, carpet } of this.scenery.tables) table.visible = carpet.visible = true;
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio, this.limit);
    if (this.width === width && this.height === height && this.ratio === ratio) return;
    Object.assign(this, { width, height, ratio });
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
  }

  celebrate() {
    if (!this.calm) this.confetti.burst(spot(this.track, LONG + 4));
  }

  /** The carpet at a station fades once it has been used. */
  use(station) {
    this.scenery.tables[station].carpet.visible = false;
  }

  /**
   * @param {object} now  meters for `you`, `ghost` and each of `rivals`, plus how you are doing
   * @param {'chase'|'watch'|'finish'} shot  where the camera is
   */
  draw(now, dt, shot) {
    this.resize();
    if (!this.width || !this.track) return;
    const { track, runners } = this;
    const { scale } = track;
    this.scenery.time.value += this.calm ? 0 : dt;
    if (now.done) this.over += dt;

    // Nobody stops dead on the line.
    const past = now.done ? 7 * (1 - Math.exp(-this.over * 0.9)) : 0;
    const along = [now.you * scale + past, ...now.rivals.map((m, k) => Math.min(m * scale, LONG + 9 + k * 1.1) + GRID[k] * Math.max(0, 1 - m / 1200))];
    this.#steer(along, now, dt);

    const at = {};
    along.forEach((s, who) => {
      const moved = this.last ? Math.max(0, s - this.last[who]) / Math.max(dt, 1e-3) : 10;
      this.speeds[who] = ease(this.speeds[who], Math.min(moved, 20), 5, dt);
      const speed = now.waiting ? 0 : this.speeds[who];
      const still = 1 - Math.min(1, speed / 3);
      const mine = who === YOU;
      const dry = mine ? now.walled : now.dry[who - 1];
      this.phases[who] += dt * (dry ? 6.6 : 8.4 + speed * 0.42) * (1 - still);
      spot(track, s, this.lanes[who], at);
      const joy = mine && now.done && now.medal ? THREE.MathUtils.smoothstep(this.over, 0, 0.5) : 0;
      const tired = mine ? (now.done && !now.medal ? THREE.MathUtils.smoothstep(this.over, 0.6, 2) * 1.5 : now.walled ? 1 : THREE.MathUtils.smoothstep(0.16 - now.fuel, 0, 0.16) * 0.55) : Number(dry);
      const hidden = shot === 'chase' && !mine && this.#inTheWay(s - along[YOU], this.lanes[who] - this.lanes[YOU] * 0.62);
      runners.place(who, at, { phase: this.phases[who], life: dry ? 0.55 : 0.62 + Math.min(0.45, speed / 30), tired, joy, still, turn: mine ? this.lean ?? 0 : 0 }, hidden ? 0 : 1);
      this.bibs.mesh.setMatrixAt(who, runners.back(new THREE.Matrix4()));
    });
    runners.commit();
    this.bibs.mesh.instanceMatrix.needsUpdate = true;
    this.last = along;

    this.ghost.group.visible = now.ghost !== null && shot === 'chase' && Math.abs(now.ghost - now.you) > 12;
    if (this.ghost.group.visible) {
      spot(track, Math.min(now.ghost * scale, LONG + 6), 0.2, at);
      this.ghost.place(0, at, { phase: this.phases[YOU] + 1, life: 0.95, tired: 0, joy: 0, still: 0 });
      this.ghost.commit();
    }

    const here = spot(track, along[YOU], this.lanes[YOU], {});
    this.#camera(here, along[YOU], now, dt, shot);
    this.wind.update(here, now.wind, this.calm ? 0 : dt);
    this.confetti.update(dt);

    this.sun.target.position.set(here.x, here.y, here.z);
    this.sun.position.copy(this.scenery.sun).multiplyScalar(70).add(this.sun.target.position);
    this.follow.position.set(here.x + Math.sin(here.angle) * -3, here.y + 4.2, here.z + Math.cos(here.angle) * 3);
    this.scenery.dome.position.copy(this.camera.position);
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.render(this.scene, this.camera);
    this.along = along;
  }

  /** A rival right between the lens and you is left out. */
  #inTheWay = (ahead, aside) => ahead < -2.8 && ahead > -8 && Math.abs(aside) < 1.1;

  /** Sideways moves are only for show: tuck in, go round, reach for the table. */
  #steer(along, now, dt) {
    const mine = along[YOU];
    const taken = (lane, reach) => along.some((s, k) => k > 0 && s - mine > -0.7 && s - mine < reach && Math.abs(this.lanes[k] - lane) < 0.72);
    let want = this.wish ?? 0.6;
    if (now.done) want = 0;
    else if (now.table !== null) want = 2.35;
    else if (now.behind !== null && along[now.behind + 1] - mine > 1.15) want = this.lanes[now.behind + 1];
    else if (taken(this.lanes[YOU], 1.9)) {
      const options = [-2.4, -1.5, -0.7, 0.1, 0.9, 1.7, 2.4].filter((lane) => !taken(lane, 2.4));
      want = options.sort((a, b) => Math.abs(a - this.lanes[YOU]) - Math.abs(b - this.lanes[YOU]))[0] ?? want;
    }
    else if (Math.abs(want) > 1.2 && !taken(Math.sign(want) * 0.7, 2.4)) want = Math.sign(want) * 0.7; // back from the edge
    this.wish = want;
    const before = this.lanes[YOU];
    this.lanes[YOU] = ease(before, want, 3.4, dt);
    this.lean = ease(this.lean ?? 0, -(this.lanes[YOU] - before) / Math.max(dt, 1e-3) * 0.09, 8, dt);
    for (let k = 1; k < along.length; k++) {
      let home = LANES[k - 1];
      const near = Math.abs(along[k] - mine) < 0.9 && Math.abs(home - this.lanes[YOU]) < 0.8;
      if (near) home = this.lanes[YOU] + (home >= this.lanes[YOU] ? 0.85 : -0.85);
      // Anyone just behind keeps out from between you and the camera.
      const back = along[k] - mine;
      if (back < -0.7 && back > -7 && Math.abs(home - this.lanes[YOU]) < 1.35) home = this.lanes[YOU] + (home > this.lanes[YOU] ? 1.5 : -1.5);
      this.lanes[k] = ease(this.lanes[k], THREE.MathUtils.clamp(home, -HALF + 0.5, HALF - 0.5), 2.6, dt);
    }
  }

  #camera(here, along, now, dt, shot) {
    const { camera, track, calm } = this;
    const tall = camera.aspect < 0.8;
    const at = {};
    let fov;
    let rate = 7;
    if (shot === 'watch') {
      // Beside the leaders, drifting slowly round them.
      this.drift = (this.drift ?? 0) + (calm ? 0 : dt);
      const swing = Math.sin(this.drift * 0.09) * 0.5;
      spot(track, along + (tall ? 11 : 9.5) + swing * 4, tall ? 1.4 : -4.4 + swing * 2, at);
      this.goal.set(at.x, at.y + (tall ? 2.2 : 1.35), at.z);
      spot(track, along + (tall ? 0 : 1.4), tall ? 0 : -0.6, at);
      this.aim = [at.x, at.y + (tall ? 3.2 : 2.35), at.z];
      fov = tall ? 48 : 44;
      rate = 3;
    } else if (shot === 'finish') {
      const turn = calm ? 0.5 : 0.5 + this.over * 0.09;
      const far = tall ? 6.8 : 5.2;
      spot(track, along, 0, at);
      const way = at.angle + turn;
      this.goal.set(at.x + Math.sin(way) * far, at.y + 1.75, at.z - Math.cos(way) * far);
      this.aim = [here.x, here.y + (tall ? 0.55 : 0.95), here.z];
      fov = tall ? 56 : 46;
      rate = 2.6;
    } else {
      const fast = Math.max(0, now.effort - 0.86);
      const back = (tall ? 6.3 : 5.5) - (now.walled ? 0.9 : 0) + fast * 3;
      spot(track, along - back, this.lanes[YOU] * (tall ? 0.85 : 0.62), at);
      const slope = here.slope;
      this.goal.set(at.x, Math.max(at.y, here.y - 1) + (tall ? 3 : 2.45) + Math.max(0, -slope) * 3, at.z);
      spot(track, along + 7, this.lanes[YOU] * (tall ? 0.7 : 0.35), at);
      this.aim = [at.x, at.y + (tall ? 0.1 : 0.25), at.z];
      fov = (tall ? 62 : 52) + (calm ? 0 : fast * 40);
    }
    const pull = this.jump ? 1 : 1 - Math.exp(-rate * dt);
    // Ride with the runner, then ease only what is left. That keeps a fast chase steady.
    if (!this.jump && this.was && shot === this.shot) this.eye.add(new THREE.Vector3(here.x - this.was.x, here.y - this.was.y, here.z - this.was.z));
    this.eye.lerp(this.goal, pull);
    this.look ??= new THREE.Vector3(...this.aim);
    if (!this.jump && this.was && shot === this.shot) this.look.add(new THREE.Vector3(here.x - this.was.x, here.y - this.was.y, here.z - this.was.z));
    this.look.lerp(new THREE.Vector3(...this.aim), pull);
    this.was = { x: here.x, y: here.y, z: here.z };
    this.shot = shot;
    this.jump = false;

    camera.position.copy(this.eye);
    if (!calm && shot === 'chase') {
      this.shake = Math.max(0, this.shake - dt * 1.4);
      const step = Math.sin(this.phases[YOU] * 2) * 0.018;
      camera.position.y += step + (Math.random() - 0.5) * this.shake * 0.3;
      camera.position.x += (Math.random() - 0.5) * this.shake * 0.3;
    }
    camera.lookAt(this.look);
    if (!calm && now.walled && shot === 'chase') camera.rotateZ(Math.sin(this.phases[YOU] * 0.5) * 0.035);
    // Leave room for the result card: beside it on a wide screen, above it on a tall one.
    this.aside = ease(this.aside ?? 0, shot === 'finish' ? 1 : 0, shot === 'finish' ? 2 : 50, dt);
    if (this.aside > 0.01) camera.setViewOffset(this.width, this.height, tall ? 0 : this.width * 0.21 * this.aside, tall ? this.height * 0.2 * this.aside : 0, this.width, this.height);
    else camera.clearViewOffset();
    camera.fov = this.fov = ease(this.fov ?? fov, fov, 4, dt);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Where the names go: the few rivals near enough to read. @returns {{k: number, x: number, y: number, near: number}[]} */
  heads(most) {
    if (!this.along) return [];
    const mine = this.along[YOU];
    const point = new THREE.Vector3();
    const at = {};
    const seen = [];
    for (let k = 1; k < this.along.length; k++) {
      const ahead = this.along[k] - mine;
      if (ahead < -1.2 || ahead > 26) continue;
      spot(this.track, this.along[k], this.lanes[k], at);
      point.set(at.x, at.y + 2.12, at.z).project(this.camera);
      if (point.z > 1 || Math.abs(point.x) > 0.98 || Math.abs(point.y) > 0.98) continue;
      seen.push({ k: k - 1, x: ((point.x + 1) / 2) * this.width, y: ((1 - point.y) / 2) * this.height, near: Math.abs(ahead) });
    }
    // The nearest first, and none on top of another.
    const kept = [];
    for (const head of seen.sort((a, b) => a.near - b.near)) {
      if (kept.length < most && !kept.some((other) => Math.abs(other.x - head.x) < 62 && Math.abs(other.y - head.y) < 24)) kept.push(head);
    }
    return kept;
  }
}
