// Everybody on the road. One skeleton is posed for each runner in turn and its bones
// are copied into shared meshes, so a full field costs no more to draw than one.

import * as THREE from '../../vendor/three/three.module.min.js';

const V = THREE.Vector3;
const HIP = 0.93;

function bone(parent, x, y, z) {
  const joint = new THREE.Object3D();
  joint.position.set(x, y, z);
  parent.add(joint);
  return joint;
}

/** A limb that narrows from top to bottom, hanging from its joint. */
function limb(top, bottom, long) {
  const shape = new THREE.CapsuleGeometry(1, long, 6, 14, 6);
  const spots = shape.attributes.position;
  const half = long / 2;
  for (let k = 0; k < spots.count; k++) {
    const y = spots.getY(k);
    const at = Math.max(0, Math.min(1, (half - y) / long));
    const r = top + (bottom - top) * at + Math.sin(at * Math.PI) * (top - bottom) * 0.25;
    const cap = Math.abs(y) > half ? Math.sign(y) * (half + (Math.abs(y) - half) * r) : y;
    spots.setXYZ(k, spots.getX(k) * r, cap - half, spots.getZ(k) * r);
  }
  shape.computeVertexNormals();
  return shape;
}

function trunk() {
  const shape = new THREE.CapsuleGeometry(0.15, 0.3, 8, 20, 8);
  const spots = shape.attributes.position;
  for (let k = 0; k < spots.count; k++) {
    const y = spots.getY(k);
    const wide = 1 + 0.26 * THREE.MathUtils.smoothstep(y, -0.1, 0.17) - 0.12 * THREE.MathUtils.smoothstep(y, 0.2, 0.3);
    spots.setXYZ(k, spots.getX(k) * wide, y, spots.getZ(k) * 0.72);
  }
  shape.computeVertexNormals();
  return shape;
}

const SHOE = () => {
  const shape = new THREE.CapsuleGeometry(0.048, 0.16, 5, 10).rotateX(Math.PI / 2);
  return shape.scale(1, 0.85, 1).translate(0, -0.045, -0.06);
};

// name, which kit color it wears, shape, bones it follows
const PARTS = [
  ['trunk', 'shirt', trunk, ['chest']],
  ['shorts', 'shorts', () => new THREE.SphereGeometry(0.16, 18, 14).scale(1.02, 0.82, 0.82), ['hips']],
  ['neck', 'skin', () => new THREE.CapsuleGeometry(0.05, 0.08, 4, 10).translate(0, 0.33, 0.005), ['chest']],
  ['head', 'skin', () => new THREE.SphereGeometry(0.105, 22, 18).scale(0.88, 1.1, 1), ['head']],
  ['hair', 'hair', () => new THREE.SphereGeometry(0.113, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56).rotateX(0.5).scale(0.9, 1.08, 1).translate(0, 0.012, 0.012), ['head']],
  ['shades', 'shades', () => new THREE.SphereGeometry(0.111, 18, 6, Math.PI * 1.14, Math.PI * 0.72, Math.PI * 0.42, Math.PI * 0.13).scale(0.9, 1.1, 1), ['head']],
  ['sleeve', 'shirt', () => new THREE.SphereGeometry(0.062, 12, 10).scale(1, 1.1, 1), ['armL', 'armR']],
  ['arm', 'skin', () => limb(0.047, 0.037, 0.25), ['armL', 'armR']],
  ['fore', 'skin', () => limb(0.039, 0.028, 0.23), ['foreL', 'foreR']],
  ['hand', 'skin', () => new THREE.SphereGeometry(0.036, 10, 8).scale(0.8, 1.2, 1).translate(0, -0.27, 0), ['foreL', 'foreR']],
  ['leg', 'shorts', () => limb(0.094, 0.082, 0.17), ['thighL', 'thighR']],
  ['thigh', 'skin', () => limb(0.08, 0.055, 0.42), ['thighL', 'thighR']],
  ['shin', 'skin', () => limb(0.057, 0.034, 0.4), ['shinL', 'shinR']],
  ['shoe', 'shoes', SHOE, ['footL', 'footR']],
];

class Skeleton {
  constructor() {
    this.root = new THREE.Object3D();
    this.root.rotation.order = 'YXZ';
    this.hips = bone(this.root, 0, HIP, 0);
    this.spine = bone(this.hips, 0, 0.06, 0);
    this.chest = bone(this.spine, 0, 0.26, 0);
    this.head = bone(this.chest, 0, 0.47, -0.01);
    for (const [side, x] of [['L', -1], ['R', 1]]) {
      this[`arm${side}`] = bone(this.chest, x * 0.205, 0.2, 0);
      this[`fore${side}`] = bone(this[`arm${side}`], 0, -0.27, 0);
      this[`thigh${side}`] = bone(this.hips, x * 0.085, -0.04, 0);
      this[`shin${side}`] = bone(this[`thigh${side}`], 0, -0.44, 0);
      this[`foot${side}`] = bone(this[`shin${side}`], 0, -0.42, 0);
    }
  }

  /**
   * One moment of running. `life` is how big the stride is, `tired` folds the body,
   * `joy` lifts the arms.
   */
  pose({ phase, life, tired, joy, still }) {
    const run = life * (1 - still);
    const flight = Math.abs(Math.sin(phase + 0.5));
    this.hips.position.y = HIP - 0.045 * run + flight * 0.085 * run - tired * 0.05;
    this.hips.rotation.set(-0.05 * run, Math.sin(phase) * 0.13 * run, Math.cos(phase) * 0.045 * run);
    this.spine.rotation.set(-0.12 * run - tired * 0.38 + joy * 0.1, 0, Math.sin(phase * 0.5) * tired * 0.08);
    this.chest.rotation.set(-0.03, -Math.sin(phase) * 0.3 * run, 0);
    this.head.rotation.set(0.12 * run + tired * 0.05 - joy * 0.25, Math.sin(phase) * 0.17 * run, tired * Math.sin(phase * 0.5) * 0.16);
    for (const [side, turn, x] of [['L', 0, -1], ['R', Math.PI, 1]]) {
      const swing = phase + turn;
      const s = Math.sin(swing);
      const c = Math.cos(swing);
      // The knee drives up in front, then the heel folds up behind.
      this[`thigh${side}`].rotation.x = (s * 0.86 + 0.26) * run + tired * 0.12;
      this[`shin${side}`].rotation.x = -(0.22 + 1.55 * Math.max(0, Math.sin(swing - 1.05 + Math.PI / 2) * 0.5 + 0.5) ** 1.7) * run - 0.05;
      this[`foot${side}`].rotation.x = (-0.35 * Math.max(0, -s) + 0.12 * c) * run;
      const arm = this[`arm${side}`];
      arm.rotation.set(-s * 0.82 * run * (1 - joy), 0, x * (0.12 + 0.05 * run) + joy * x * 2.55);
      this[`fore${side}`].rotation.set((1.62 - tired * 0.8) * (0.25 + 0.75 * (1 - still)) * (1 - joy) + 0.12, 0, -x * (0.24 * run + joy * 0.1));
    }
  }
}

const matrix = new THREE.Matrix4();

export class Runners {
  /** @param {object[]} kits  { shirt, shorts, skin, hair, shoes, shades } for each runner */
  constructor(count, { ghost = false } = {}) {
    this.group = new THREE.Group();
    this.count = count;
    this.bones = new Skeleton();
    this.meshes = PARTS.map(([name, kit, shape, joints]) => {
      const material = ghost
        ? new THREE.MeshBasicMaterial({ color: '#7fc4ff', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending })
        : new THREE.MeshStandardMaterial({ roughness: kit === 'skin' ? 0.55 : 0.7 });
      const mesh = new THREE.InstancedMesh(shape(), material, count * joints.length);
      mesh.castShadow = !ghost;
      mesh.receiveShadow = !ghost;
      mesh.frustumCulled = false;
      mesh.name = name;
      this.group.add(mesh);
      return { mesh, kit, joints };
    });
  }

  dress(kits) {
    const color = new THREE.Color();
    for (const { mesh, kit, joints } of this.meshes) {
      kits.forEach((own, who) => joints.forEach((_, n) => mesh.setColorAt(who * joints.length + n, color.set(own[kit]))));
      mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Set one runner down. `size` 0 hides them. */
  place(who, at, pose, size = 1) {
    const { root } = this.bones;
    root.position.set(at.x, at.y, at.z);
    root.rotation.set(Math.atan(at.slope) * 0.45, -at.angle + (pose.turn ?? 0), pose.roll ?? 0);
    root.scale.setScalar(size || 1e-4);
    this.bones.pose(pose);
    root.updateMatrixWorld(true);
    for (const { mesh, joints } of this.meshes) {
      joints.forEach((joint, n) => mesh.setMatrixAt(who * joints.length + n, this.bones[joint].matrixWorld));
    }
  }

  /** Where the back of the shirt is, for a bib. */
  back(out) {
    return out.copy(matrix.copy(this.bones.chest.matrixWorld)).multiply(new THREE.Matrix4().makeTranslation(0, 0.04, 0.142));
  }

  commit() {
    for (const { mesh } of this.meshes) mesh.instanceMatrix.needsUpdate = true;
  }
}

/** All the bib numbers in one picture, and a small plane for each runner to wear one. */
export class Bibs {
  constructor(count) {
    const shape = new THREE.PlaneGeometry(0.21, 0.155);
    shape.setAttribute('row', new THREE.InstancedBufferAttribute(new Float32Array(count).map((_, k) => k), 1));
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 128 * count;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    const material = new THREE.MeshStandardMaterial({ map: this.texture, roughness: 0.8 });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float row;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y = 1.0 - (row + 1.0 - uv.y) / ${count.toFixed(1)};`);
    };
    this.mesh = new THREE.InstancedMesh(shape, material, count);
    this.mesh.frustumCulled = false;
  }

  write(bibs) {
    const c = this.canvas.getContext('2d');
    bibs.forEach((bib, k) => {
      c.fillStyle = '#fff';
      c.fillRect(0, k * 128, 256, 128);
      c.fillStyle = '#101014';
      c.font = '800 100px Manrope, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(bib, 128, k * 128 + 70);
    });
    this.texture.needsUpdate = true;
  }
}

export const spotOf = (x, y, z) => new V(x, y, z);
