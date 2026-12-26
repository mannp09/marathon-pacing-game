// The 3D stage. It draws when asked, and says through `stale` when it wants to
// be asked again: the camera is still easing, or something was changed.

import * as THREE from '../../vendor/three/three.module.min.js';
import { RoomEnvironment } from '../../vendor/three/RoomEnvironment.js';
import { RUNNERS } from '../content/runners.js';
import { layOut, placeAt } from '../core/world.js';
import { Rig } from './camera.js';
import { Figure, HEIGHT } from './figure.js';
import { Ground } from './ground.js';
import { Labels } from './labels.js';
import { Road } from './road.js';

const LANES = { you: 1.65, negative: 0.55, even: -0.55, positive: -1.65 };
const TAP = 6; // pixels; less movement than this is a tap, not a drag
const SMALLEST = 34; // pixels; far away, runners are drawn larger than life to stay this tall

export class Stage {
  /** @param {{canvas: HTMLCanvasElement, tags: HTMLElement, calm: boolean, onPick: (id: string) => void, onTurn: () => void}} options */
  constructor({ canvas, tags, over, calm, onPick, onTurn }) {
    this.canvas = canvas;
    this.over = over; // the panels that lie on top
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#000');
    const room = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.13;
    room.dispose();

    const moon = new THREE.DirectionalLight('#e8eeff', 3.6);
    moon.position.set(-62, 58, -46);
    moon.castShadow = true;
    moon.shadow.mapSize.set(4096, 2048);
    Object.assign(moon.shadow.camera, { left: -86, right: 86, top: 44, bottom: -44, near: 1, far: 220 });
    moon.shadow.bias = -0.0015;
    moon.shadow.normalBias = 0.3;
    this.scene.add(moon);

    this.ground = new Ground();
    this.road = new Road();
    this.scene.add(this.ground.mesh, this.road.group);
    this.figures = new Map(RUNNERS.map(({ id, color }) => [id, new Figure(color, LANES[id])]));
    for (const figure of this.figures.values()) this.scene.add(figure.group);

    this.labels = new Labels(tags, RUNNERS);
    this.rig = new Rig(calm);
    this.follow = null;
    this.stale = true;
    this.visible = true;
    this.#listen(onPick, onTurn);
  }

  /** Drag to look around, Ctrl and scroll to zoom, tap a runner to follow. */
  #listen(onPick, onTurn) {
    const { canvas, rig } = this;
    let held = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      held = { x: e.clientX, y: e.clientY, moved: 0 };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!held) return;
      const dx = e.clientX - held.x;
      const dy = e.clientY - held.y;
      held = { x: e.clientX, y: e.clientY, moved: held.moved + Math.abs(dx) + Math.abs(dy) };
      rig.drag(dx, e.pointerType === 'touch' ? 0 : dy);
      this.stale = true;
      if (held.moved >= TAP) onTurn();
    });
    canvas.addEventListener('pointerup', (e) => {
      const id = held && held.moved < TAP ? this.#runnerAt(e) : null;
      held = null;
      if (id) onPick(id);
    });
    canvas.addEventListener('pointercancel', () => (held = null));
    canvas.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      rig.zoom(Math.exp(e.deltaY * 0.004));
      this.stale = true;
      onTurn();
    }, { passive: false });
    new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.stale = true;
    }).observe(canvas);
  }

  #runnerAt(event) {
    const box = this.canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    let best = null;
    for (const head of this.heads ?? []) {
      const away = Math.hypot(head.x - x, head.y + 12 - y);
      if (away < 34 && (!best || away < best.away)) best = { id: head.id, away };
    }
    return best?.id ?? null;
  }

  resize(clear) {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    const ratio = Math.min(2, devicePixelRatio);
    if (width !== this.rig.width || height !== this.rig.height || ratio !== this.renderer.getPixelRatio()) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(width, height, false);
    }
    this.rig.resize(width, height, clear);
    this.stale = true;
  }

  loadCourse(course, unit) {
    this.course = course;
    this.world = layOut(course);
    this.ground.load(this.world);
    this.road.load(this.world, course, unit);
    for (const figure of this.figures.values()) figure.load(this.world);
    this.stale = true;
  }

  /** Repaint the distance marks in kilometers or miles. */
  setUnit(unit) {
    this.road.load(this.world, this.course, unit);
    this.stale = true;
  }

  setGels(gels) {
    this.gels = gels;
    this.stale = true;
  }

  setRace(id, race) {
    this.figures.get(id).setRace(race);
    this.stale = true;
  }

  /** Follow a runner, or null for the whole course. */
  look(id) {
    this.follow = id;
    this.rig.reset();
    this.stale = true;
  }

  /**
   * @param {{id: string, now: object, fraction: number}[]} field  the runners on show
   * @param {number} dt  real seconds since the last frame
   * @param {boolean} running  legs move only while the race does
   */
  draw(field, dt, running) {
    if (!this.visible || !this.world || !this.rig.width) return;
    const followed = field.find((r) => r.id === this.follow);
    const spot = followed ? placeAt(this.world, followed.fraction, LANES[followed.id]) : null;
    this.stale = this.rig.update(this.world, spot, dt);
    const { camera } = this.rig;
    const size = Math.max(1, Math.min(3, SMALLEST / (HEIGHT * this.rig.pixelsPerUnit)));
    this.road.placeGels(this.gels, size);
    const shown = new Set(field.map((r) => r.id));
    for (const [id, figure] of this.figures) figure.group.visible = shown.has(id);
    for (const { id, now, fraction } of field) this.figures.get(id).pose(now, fraction, running ? dt : 0, size);
    this.renderer.render(this.scene, camera);

    const { width, height } = this.rig;
    const point = new THREE.Vector3();
    this.heads = field.map(({ id }) => {
      point.copy(this.figures.get(id).mover.position);
      point.y += 2.9 * size;
      point.project(camera);
      return { id, x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height, on: Math.abs(point.x) < 1 && point.z < 1 };
    }).filter((h) => h.on);
    this.labels.place(this.heads, width, this.panels());
  }

  /** The boxes over the stage, in its own pixels. */
  panels() {
    const at = this.renderer.domElement.getBoundingClientRect();
    return this.over.map((el) => el.getBoundingClientRect()).filter((box) => box.width).map((box) => ({
      left: box.left - at.left, right: box.right - at.left, top: box.top - at.top, bottom: box.bottom - at.top,
    }));
  }
}
