/** The stepped rise by the port with the town's flag on top (portRiseGeom.ts has its shape and why). */
import * as THREE from 'three';
import { put, type LandmarkCtx } from './civicKit';
import { makeFlagpole } from './flags';
import type { BoxCollider } from './level';
import { M, box, rod } from './models';
import { makeTamarisk } from './props';
import { RISE, RISE_BENCH, RISE_BENCHES, RISE_BUSHES, RISE_DECK, RISE_FLAG, RISE_H, RISE_RAIL, RISE_TREES, RISE_WALL, SLOPE, SPIT, STEPS, clip, riseEdge, riseHeight, slopeAt, slopeZ, spitAt, stepX, type Pt } from './portRiseGeom';
import { makeShrub } from './foliage';
import { bakeStatic } from './bake';
import { rng } from './textures';

export function buildPortRise(root: THREE.Object3D, boxes: Omit<BoxCollider, 'district'>[], env: Pick<LandmarkCtx, 'groundY' | 'addCircle'> & { floor: THREE.Material; tile: number; deck: THREE.Material; ground: (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number) => THREE.Mesh; sand: (z: number) => number }) {
  const Y = env.groundY, g = new THREE.Group();
  g.position.y = Y;
  // ---- The floor in pieces: the square, the treads, the slope and the top; risers between the treads, walls down to the sand on the open sides ----
  const floors: number[] = [], tuv: number[] = [], sides: number[] = [], risers: number[] = [];
  const tri = (out: number[], ...p: readonly (readonly [number, number, number])[]) => { for (const q of p) out.push(...q); };
  const edge = (a: Pt, b: Pt) => RISE.some((p, i) => { const q = RISE[(i + 1) % RISE.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [a, b].every(([x, z]) => Math.abs((q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0])) / l < 1e-4); });
  const UP = 0.012;
  const lay = (poly: readonly Pt[], high: (z: number) => number) => poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], ya = high(a[1]) + UP, yb = high(b[1]) + UP;
    if (i > 0 && i + 1 < poly.length) for (const p of [poly[0], a, b]) { floors.push(p[0], high(p[1]) + UP, p[1]); tuv.push(p[0] / env.tile, p[1] / env.tile); }
    if ((a[1] > -20.01 && b[1] > -20.01) || !edge(a, b)) return;
    tri(sides, [a[0], -2.4, a[1]], [a[0], ya, a[1]], [b[0], yb, b[1]], [a[0], -2.4, a[1]], [b[0], yb, b[1]], [b[0], -2.4, b[1]]);
  });
  for (let k = 0; k <= STEPS.n; k++) {
    const y = k * STEPS.high, x0 = k ? stepX(k) : -1e4, x1 = k < STEPS.n ? stepX(k + 1) : 1e4, zk = slopeZ(y);
    const band = clip(clip(RISE, (x) => x - x0), (x) => x1 - x);
    lay(clip(band, (_x, z) => zk - z), () => y);
    // The slope, where it is still lower than this step.
    const ramp = clip(band, (_x, z) => z - zk);
    lay(clip(ramp, (_x, z) => SLOPE.z0 - z), slopeAt);
    if (k) lay(clip(ramp, (_x, z) => z - SLOPE.z0), () => 0);
    if (!k) continue;
    const far = Math.min(...band.filter((p) => Math.abs(p[0] - x0) < 1e-6).map((p) => p[1])), z0 = slopeZ(y - STEPS.high), low = y - STEPS.high + UP;
    tri(risers, [x0, low, z0], [x0, y + UP, zk], [x0, y + UP, far], [x0, low, z0], [x0, y + UP, far], [x0, low, far]);
  }
  const mesh = (pos: number[], m: THREE.Material, uv?: number[]) => {
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    q.setAttribute('uv', new THREE.Float32BufferAttribute(uv ?? pos.flatMap((_, i) => (i % 3 ? [] : [0, 0])), 2));
    q.computeVertexNormals();
    const o = put(g, new THREE.Mesh(q, m), 0, 0, 0);
    o.castShadow = true; o.receiveShadow = true;
    return o;
  };
  const top = mesh(floors, env.floor, tuv);
  top.userData.baked = true;
  const both = { side: THREE.DoubleSide };
  mesh(risers, M(0x8f887b, 0.92, 0, both)).castShadow = false;
  mesh(sides, M(0xd9d3c6, 0.9, 0, both));

  // ---- The white wall over the beach, and the steel railing round the terrace ----
  const white = M(0xe6e1d6, 0.88), steel = M(0x8b9096, 0.45, 0.6);
  for (let k = 1; k < RISE_WALL.length; k++) {
    const [ax, az] = RISE_WALL[k - 1], [bx, bz] = RISE_WALL[k], wl = Math.hypot(bx - ax, bz - az), n = 9, ry = -Math.atan2(bz - az, bx - ax);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, h = riseHeight(x, z + 0.4), w = put(g, box(wl / n + 0.02, 0.62, 0.24, white), x, h + 0.22, z, ry);
      w.castShadow = true; w.receiveShadow = true;
      // Too high to jump: there is only water behind it.
      boxes.push({ x0: x - wl / n / 2 - 0.02, x1: x + wl / n / 2 + 0.02, z0: z - 0.2, z1: z + 0.2, top: Y + h + 1.7, kind: 'wall' });
    }
  }
  for (let i = 1; i < RISE_RAIL.length; i++) {
    const [px, pz] = RISE_RAIL[i - 1], [qx, qz] = RISE_RAIL[i], l = Math.hypot(qx - px, qz - pz), m = Math.round(l / 1.6);
    const at = (t: number, y: number) => { const x = px + (qx - px) * t, z = pz + (qz - pz) * t; return new THREE.Vector3(x, riseHeight(x, z) + y, z); };
    for (let k = 0; k <= m; k++) if (k || i === 1) g.add(rod(at(k / m, 0), at(k / m, 1.02), 0.025, steel, 5));
    for (let k = 0; k < m; k++) {
      for (const y of [0.35, 0.68, 1.02]) g.add(rod(at(k / m, y), at((k + 1) / m, y), y > 1 ? 0.03 : 0.014, steel, 5));
      const a = at(k / m, 0), b = at((k + 1) / m, 0);
      boxes.push({ x0: Math.min(a.x, b.x) - 0.06, x1: Math.max(a.x, b.x) + 0.06, z0: Math.min(a.z, b.z) - 0.06, z1: Math.max(a.z, b.z) + 0.06, top: Y + Math.max(a.y, b.y) + 1.05, kind: 'rail' });
    }
  }

  // ---- Rocks in the water below the wall, and the spit that ends the beach ----
  const r = rng(5512), rock = new THREE.IcosahedronGeometry(1, 0), stones = [0xb8b4aa, 0x9a968e, 0xc9c4b8].map((c) => M(c, 0.95, 0, { flatShading: true }));
  const heap = (x: number, z: number, y: number, big = 0.8) => {
    const s = big + r() * 0.75, o = put(g, new THREE.Mesh(rock, stones[Math.floor(r() * 3)]), x + (r() - 0.5) * 0.7, y - Y + s * 0.42, z + (r() - 0.5) * 0.7);
    o.scale.set(s * 1.2, s, s); o.rotation.set(r() * 3, r() * 3, r() * 3); o.castShadow = o.receiveShadow = true;
  };
  for (let x = 335; x < 357.6; x += 1.5) for (let k = 0; k < 3; k++) heap(x + (k % 2) * 0.6, Math.min(-45.2, -43.2 - (x - 333.4) * 0.16) - 1.1 - k * 1.45, [-1.05, -1.45, -1.9][k]);
  boxes.push({ x0: 342, x1: 358, z0: -50.4, z1: -45.8, top: Y + 1.1, kind: 'rocks' }, { x0: 333, x1: 342, z0: -49.6, z1: -45, top: Y + 0.8, kind: 'rocks' });
  for (let z: number = SPIT.a[1]; z >= SPIT.b[1]; z -= 1.45) {
    const { x, w } = spitAt(z), n = Math.max(3, Math.round((w * 2) / 1.4)), bed = Math.max(env.sand(z), -1.9);
    // Highest down the middle, lower at both sides and toward its head.
    for (let k = 0; k < n; k++) {
      const u = (k / (n - 1)) * 2 - 1, px = x + u * (w - 0.6);
      if (px < riseEdge(z) - 0.7 || z < -44.4) heap(px, z, bed + (1 - u * u) * (z < -68 ? 0.45 : 0.95), 0.85);
    }
  }
  for (let z: number = SPIT.a[1]; z > SPIT.b[1]; z -= 2) {
    const { x, w } = spitAt(z - 1);
    boxes.push({ x0: x - w, x1: z > -44 ? Math.min(x + w, riseEdge(z) - 0.1) : x + w, z0: Math.max(z - 2, SPIT.b[1] - 0.3), z1: z + 0.01, top: Y + 2.6, kind: 'rocks' });
  }

  // ---- The boardwalk's branch along the beach side, and the bushes in the sand next to it ----
  const D = RISE_DECK, planks = env.ground(D.x0, D.x1, D.z0, D.z1, UP + 0.006, env.deck, 3);
  g.add(planks);
  RISE_BUSHES.forEach(([x, z], i) => put(g, makeShrub(9100 + i, 0.5 + (i % 3) * 0.12, 0.42), x, env.sand(z) - Y + 0.16, z, i));

  // ---- Long benches: a thick plank on concrete blocks ----
  for (const [x, z, ry] of RISE_BENCHES) {
    const b = new THREE.Group(), l = RISE_BENCH.len, y = riseHeight(x, z);
    put(b, box(l, 0.09, RISE_BENCH.deep, M(0x9a6a45, 0.85)), 0, 0.48, 0);
    for (const s of [-1, 0, 1]) put(b, box(0.3, 0.44, 0.5, M(0x57585a, 0.9)), s * (l / 2 - 0.35), 0.22, 0);
    put(g, b, x, y, z, ry);
    const w = (l * Math.cos(ry) + RISE_BENCH.deep * Math.sin(ry)) / 2, d = (l * Math.sin(ry) + RISE_BENCH.deep * Math.cos(ry)) / 2;
    boxes.push({ x0: x - w, x1: x + w, z0: z - d, z1: z + d, top: Y + y + 0.53, kind: 'bench' });
  }
  bakeStatic(g, 0, false);
  root.add(g);
  // ---- Trees and the flag ----
  RISE_TREES.forEach(([x, z], i) => {
    const t = makeTamarisk(3310 + i * 17), y = Y + riseHeight(x, z);
    put(root, t.group, x, y, z, i * 1.7);
    env.addCircle(x, z, t.radius, y + 4, 'tree', true, true);
  });
  put(root, makeFlagpole('badalona', 8.6, 3.1), RISE_FLAG[0], Y + RISE_H, RISE_FLAG[1], -0.5);
  env.addCircle(RISE_FLAG[0], RISE_FLAG[1], 0.14, Y + RISE_H + 8.6, 'pole', true, true);
}
