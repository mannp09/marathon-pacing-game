// One runner: a small figure of light, a trail on the road behind it, a ring
// that shows its fuel, and the wall it meets if it runs dry.

import * as THREE from '../../vendor/three/three.module.min.js';
import { placeAt } from '../core/world.js';
import { strip } from './road.js';

export const HEIGHT = 2.7;
const RED = new THREE.Color('#ff453a');

const glowTexture = (() => {
  let texture;
  return () => {
    if (texture) return texture;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d');
    const fade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, 'rgba(255,255,255,0.9)');
    fade.addColorStop(0.25, 'rgba(255,255,255,0.32)');
    fade.addColorStop(0.6, 'rgba(255,255,255,0.07)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = fade;
    c.fillRect(0, 0, 128, 128);
    texture = new THREE.CanvasTexture(canvas);
    return texture;
  };
})();

const trailMaterial = (color) => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { color: { value: color }, red: { value: RED }, head: { value: 0 }, wall: { value: 2 } },
  vertexShader: 'varying float at; void main() { at = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    varying float at;
    uniform vec3 color; uniform vec3 red; uniform float head; uniform float wall;
    void main() {
      if (at > head) discard;
      float near = 1.0 - smoothstep(0.0, 0.16, head - at);
      gl_FragColor = vec4(mix(color, red, step(wall, at)), 0.42 + 0.58 * near);
      #include <colorspace_fragment>
    }`,
});

const ringMaterial = (color) => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { color: { value: color }, red: { value: RED }, fuel: { value: 1 } },
  vertexShader: 'varying vec2 spot; void main() { spot = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    varying vec2 spot;
    uniform vec3 color; uniform vec3 red; uniform float fuel;
    void main() {
      float turn = atan(spot.x, -spot.y) / 6.2831853;
      float on = step(turn < 0.0 ? turn + 1.0 : turn, fuel);
      vec3 paint = mix(red, color, smoothstep(0.08, 0.2, fuel));
      gl_FragColor = vec4(mix(vec3(0.5), paint, on), mix(0.28, 1.0, on));
      #include <colorspace_fragment>
    }`,
});

export class Figure {
  constructor(hex, lane) {
    this.lane = lane;
    this.group = new THREE.Group();
    this.color = new THREE.Color(hex);
    this.phase = lane * 2;

    this.skin = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.4, roughness: 0.45 });
    this.body = this.#build();
    this.body.scale.setScalar(HEIGHT);

    const halo = new THREE.SpriteMaterial({ map: glowTexture(), color: hex, transparent: true, opacity: 0.36, depthWrite: false, blending: THREE.AdditiveBlending });
    this.halo = new THREE.Sprite(halo);
    this.halo.scale.setScalar(4.6);
    this.halo.position.y = 1.5;

    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.04, 64).rotateX(-Math.PI / 2), ringMaterial(this.color));
    this.ring.position.y = 0.06;

    this.mover = new THREE.Group();
    this.mover.rotation.order = 'YXZ';
    this.mover.add(this.body, this.halo, this.ring);

    this.trail = new THREE.Mesh(new THREE.BufferGeometry(), trailMaterial(this.color));
    this.trail.renderOrder = 1;

    this.wall = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 3, 0.12),
      new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: 0.5, roughness: 0.2, transparent: true, opacity: 0.5, depthWrite: false }),
    );
    this.wall.rotation.order = 'YXZ';
    this.group.add(this.trail, this.mover, this.wall);
  }

  #build() {
    const limb = (radius, length) => {
      const joint = new THREE.Group();
      const bone = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length - radius * 1.2, 6, 14), this.skin);
      bone.position.y = -length / 2;
      bone.castShadow = true;
      joint.add(bone);
      return joint;
    };
    const body = new THREE.Group();
    this.hips = new THREE.Group();
    this.hips.position.y = 0.5;
    this.chest = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 8, 18), this.skin);
    torso.position.y = 0.17;
    torso.scale.set(1.15, 1, 0.82);
    torso.castShadow = true;
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.072, 24, 18), this.skin);
    this.head.position.y = 0.43;
    this.head.castShadow = true;
    this.chest.add(torso, this.head);
    this.hips.add(this.chest);
    this.legs = [-1, 1].map((side) => {
      const thigh = limb(0.047, 0.25);
      const shin = limb(0.036, 0.25);
      thigh.position.x = side * 0.05;
      shin.position.y = -0.24;
      thigh.add(shin);
      this.hips.add(thigh);
      return { thigh, shin };
    });
    this.arms = [-1, 1].map((side) => {
      const upper = limb(0.031, 0.17);
      const fore = limb(0.026, 0.16);
      upper.position.set(side * 0.115, 0.3, 0);
      upper.rotation.z = side * 0.16;
      fore.position.y = -0.16;
      upper.add(fore);
      this.chest.add(upper);
      return { upper, fore };
    });
    body.add(this.hips);
    return body;
  }

  load(world) {
    this.world = world;
    this.trail.geometry.dispose();
    this.trail.geometry = strip(world, [this.lane - 0.17, 0.045], [this.lane + 0.17, 0.045]);
  }

  setRace(race) {
    this.at = race.wall === null ? null : race.wall / race.course.length;
    this.trail.material.uniforms.wall.value = this.at ?? 2;
    if (this.at !== null) {
      const p = placeAt(this.world, this.at, this.lane);
      this.wall.position.set(p.x, p.y + 1.5, p.z);
      this.wall.rotation.set(0, Math.atan2(-p.dx, -p.dz), 0);
    }
  }

  /**
   * @param {object} now  from snapshot()
   * @param {number} fraction  how far along the course
   * @param {number} dt  seconds since the last frame, 0 when still
   * @param {number} size  drawn larger when the camera is far away
   */
  pose(now, fraction, dt, size) {
    const p = placeAt(this.world, fraction, this.lane);
    this.mover.position.set(p.x, p.y, p.z);
    this.mover.rotation.set(Math.atan(p.dy) * 0.5, Math.atan2(-p.dx, -p.dz), 0);
    this.mover.scale.setScalar(size);
    this.trail.material.uniforms.head.value = fraction;
    this.ring.material.uniforms.fuel.value = now.fuel;
    this.wall.visible = this.at !== null && fraction >= this.at;

    // Stride follows effort: long and quick when fresh, a shuffle when empty.
    const life = now.done ? 0 : now.walled ? 0.42 : 0.65 + 0.5 * now.effort;
    this.phase += dt * (now.walled ? 7 : 11 + 4 * now.effort);
    this.skin.emissiveIntensity = now.walled ? 0.12 : 0.4;
    this.halo.material.opacity = now.walled ? 0.14 : 0.36;
    this.hips.position.y = 0.5 + Math.abs(Math.sin(this.phase)) * 0.035 * life;
    this.chest.rotation.x = now.done ? 0 : now.walled ? -0.42 : -0.16;
    this.head.position.z = now.walled ? -0.03 : 0;
    this.legs.forEach(({ thigh, shin }, k) => {
      const swing = this.phase + k * Math.PI;
      thigh.rotation.x = Math.sin(swing) * 0.85 * life + 0.16 * life;
      shin.rotation.x = -(0.18 + 1.25 * Math.max(0, Math.cos(swing + 0.35))) * life;
    });
    this.arms.forEach(({ upper, fore }, k) => {
      upper.rotation.x = -Math.sin(this.phase + k * Math.PI) * 0.8 * life;
      fore.rotation.x = now.done ? 0.1 : now.walled ? 0.7 : 1.5;
    });
  }
}
