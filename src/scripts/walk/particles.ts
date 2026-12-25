/*
  Particle bursts, ripples on the water and pee marks for the 3D walk.

  Every droplet, grain and spark lives in one of two instanced draws, however many there are:
  what gives off light (sparks, embers, fireworks, golden bits) and what only reflects it
  (water, sand, dust, feathers), so a splash at night is as dark as the sea it came from.
*/
import * as THREE from 'three';

/** Most pieces in the air at once, per draw. */
export const MAX_PIECES = 400;
/** Rings on the water at once, and how long one spreads (s). */
const RINGS = 48, RING_LIFE = 1.7;
/** Seconds at the end of its life in which a piece shrinks away. */
const SHRINK = 0.16;

const WATER = new Set([0xbfe6ff, 0xcfeeff, 0xe8f7ff, 0xe6f8ff, 0x9fd0ee]);
/** Sand, dust, smoke, feathers and crumbs: seen by the light that falls on them. */
const DULL = new Set([0xcdb586, 0xc9b59c, 0x3a3a40, 0xf4f4f0, 0xc8d0da, 0xb9c0cc, 0xb5700a, 0x7a2a22]);

export type PieceKind = 'water' | 'dull' | 'glow';
export const pieceKind = (color: number): PieceKind => (WATER.has(color) ? 'water' : DULL.has(color) ? 'dull' : 'glow');

interface Piece { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; g: number; size: number; color: number; drop: boolean }

/** The pieces of one draw: moved each step, the dead ones dropped so the rest stay packed at the front. */
export class PiecePool {
  readonly pieces: Piece[] = [];
  add(p: Piece) { if (this.pieces.length < MAX_PIECES) this.pieces.push(p); }
  step(dt: number) {
    const a = this.pieces;
    let n = 0;
    for (const p of a) {
      p.t -= dt;
      if (p.t <= 0) continue;
      p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      a[n++] = p;
    }
    a.length = n;
  }
}

export function createParticles(scene: THREE.Scene) {
  const geo = new THREE.IcosahedronGeometry(0.05, 1);
  const makeDraw = (mat: THREE.Material) => {
    mat.userData.noFade = true;
    const mesh = new THREE.InstancedMesh(geo, mat, MAX_PIECES);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PIECES * 3), 3);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    // With nothing in the air it stays in the scene and draws nothing, so its shader is ready.
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.userData.dynamic = true;
    mesh.userData.noCull = true;
    scene.add(mesh);
    return { mesh, pool: new PiecePool() };
  };
  const glow = makeDraw(new THREE.MeshBasicMaterial());
  const lit = makeDraw(new THREE.MeshLambertMaterial());

  const burst = (x: number, y: number, z: number, color: number, n = 10, spd = 3, up = 3, life = 0.7, g = 9) => {
    const kind = pieceKind(color), drop = kind === 'water';
    const { pool } = kind === 'glow' ? glow : lit;
    // Water breaks into more and finer drops.
    for (let i = 0; i < (drop ? n * 3 : n); i++) {
      const a = Math.random() * Math.PI * 2;
      const s = spd * (0.4 + Math.random() * 0.8);
      pool.add({
        // Drops come off all of a wet coat, not one point.
        x: x + (drop ? (Math.random() - 0.5) * 0.24 : 0), y, z: z + (drop ? (Math.random() - 0.5) * 0.24 : 0), color, g, drop,
        vx: Math.cos(a) * s, vy: up * (0.5 + Math.random()), vz: Math.sin(a) * s,
        t: life * (0.6 + Math.random() * 0.6),
        size: drop ? 0.14 + Math.random() * 0.24 : 0.7 + Math.random() * 0.5,
      });
    }
  };

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), still = new THREE.Quaternion();
  const pos = new THREE.Vector3(), scl = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const write = ({ mesh, pool }: ReturnType<typeof makeDraw>) => {
    const n = pool.pieces.length;
    if (!n && !mesh.count) return;
    pool.pieces.forEach((p, i) => {
      const s = p.size * Math.min(1, p.t / SHRINK);
      pos.set(p.x, p.y, p.z);
      if (p.drop) {
        // A drop is drawn out along the way it flies.
        const v = dir.set(p.vx, p.vy, p.vz).length();
        if (v > 1e-3) q.setFromUnitVectors(up, dir.divideScalar(v)); else q.copy(still);
        m.compose(pos, q, scl.set(s, s * (1 + Math.min(1.2, v * 0.35)), s));
      } else m.compose(pos, still, scl.setScalar(s));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, col.setHex(p.color));
    });
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  };

  // Rings spreading on the water behind whoever swims. They lighten what is under them, so they
  // follow the light of the hour like the water itself.
  const ringGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const ringBorn = new THREE.InstancedBufferAttribute(new Float32Array(RINGS).fill(-1e4), 1);
  ringBorn.setUsage(THREE.DynamicDrawUsage);
  ringGeo.setAttribute('aBorn', ringBorn);
  const ringTime = { value: 0 };
  const ringMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.OneFactor,
    depthWrite: false,
    uniforms: { uTime: ringTime, uLife: { value: RING_LIFE } },
    vertexShader: `
      attribute float aBorn; uniform float uTime; uniform float uLife;
      varying vec2 vP; varying float vK;
      void main(){
        vK = clamp((uTime - aBorn) / uLife, 0.0, 1.0);
        vP = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vP; varying float vK;
      void main(){
        // Two crests running out, thinning and fading as they go.
        float r = length(vP), edge = 0.12 + 0.86 * sqrt(vK), w = mix(0.1, 0.045, vK);
        float a = smoothstep(w, 0.0, abs(r - edge)) + 0.5 * smoothstep(w, 0.0, abs(r - edge * 0.62));
        a *= (1.0 - vK) * (1.0 - vK) * smoothstep(0.0, 0.08, vK) * step(r, 1.0);
        if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(1.5) * a, 1.0);
      }`,
  });
  ringMat.userData.noFade = true;
  const rings = new THREE.InstancedMesh(ringGeo, ringMat, RINGS);
  rings.frustumCulled = false;
  rings.renderOrder = 2;
  rings.count = 0;
  rings.userData.dynamic = true;
  rings.userData.noCull = true;
  scene.add(rings);
  let nextRing = 0, lastRing = -1e4;
  /** A ring that spreads to `size` meters across the water. */
  const ripple = (x: number, y: number, z: number, size: number) => {
    rings.setMatrixAt(nextRing, m.compose(pos.set(x, y, z), still, scl.set(size, 1, size)));
    ringBorn.setX(nextRing, ringTime.value);
    lastRing = ringTime.value;
    nextRing = (nextRing + 1) % RINGS;
    rings.instanceMatrix.needsUpdate = true;
    ringBorn.needsUpdate = true;
  };

  const stainGeo = new THREE.CircleGeometry(0.3, 14);
  const stainMat = new THREE.MeshBasicMaterial({
    color: 0xd6b23c,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  const stains: THREE.Mesh[] = [];
  const addStain = (x: number, y: number, z: number) => {
    const st = stains.length > 40 ? stains.shift()! : new THREE.Mesh(stainGeo, stainMat);
    st.rotation.x = -Math.PI / 2;
    st.position.set(x, y, z);
    scene.add(st);
    stains.push(st);
  };

  const update = (dt: number) => {
    for (const d of [glow, lit]) { d.pool.step(dt); write(d); }
    ringTime.value += dt;
    rings.count = ringTime.value - lastRing < RING_LIFE ? RINGS : 0;
  };

  return { burst, ripple, addStain, update };
}
