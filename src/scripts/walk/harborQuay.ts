/*
  The harbor side of the pier, after Santtu's marks on the ICGC aerial. The pier is a walk on the roof of a
  row of restaurants and boat shops: two flights of stairs lead up to it from the square with the small
  palms, and beside them other stairs lead down to the quay the row opens onto, a level below the square,
  with white awnings, tables, trees, and a street along the water. In the marina's local frame, built and unloaded with it.
*/
import * as THREE from 'three';
import { put, signSheet } from './civicKit';
import { M, box, cyl, rod, makeCafeSet, cafeChairs } from './models';
import { makeSmallSquarePalm, makeTamarisk } from './props';
import { signTexture } from './textures';
import { avenueAsphalt, roadLines } from './avenue';
import type { DirectBuilder } from './meshbuilder';
import type { BoxCollider } from './level';
import { addPanes, type Pane } from './canalParts';
import {
  BREAKWATER as P, BREAKWATER_Y as TOP, HARBOR, HARBOR_ROAD, HARBOR_SHOPS, HARBOR_STEPS, HARBOR_TABLES, HARBOR_TREES, HARBOR_ZEBRA, MARINA_GROUND_Y as Y, PIER_STEP, PORT_STREET, TUNNEL, TURNAROUND, YARD,
  harborStepY, pierStairY, tunnelY,
} from './marinaGeom';

type Env = {
  builder: DirectBuilder; botY: number; quay: number; coping: number;
  addBox: (b: Omit<BoxCollider, 'district'>) => void;
  ground: (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number, segX?: number, segZ?: number, height?: (x: number, z: number) => number) => THREE.Mesh;
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean, minY?: number) => void;
  inst: Parameters<typeof addPanes>[0]; lit: THREE.Material; dark: THREE.Material;
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function* buildHarborQuay(root: THREE.Object3D, env: Env) {
  const { builder, botY, quay, coping, addBox, addCircle } = env, L = HARBOR.y, face = P.x1;
  const steel = M(0x8b9096, 0.45, 0.6), step = 0xddd3bb;
  // ---- Stairs: solid steps with a pale nosing, and a rail that follows them ----
  const flight = (x0: number, x1: number, z0: number, z1: number, at: (z: number) => number) => {
    let start = z0, y = at(z0 - 0.01);
    const lay = (end: number) => { builder.addBox(x0, botY, end, x1, y, start, step, { skipBottom: true }); builder.addBox(x0, y - 0.03, start - 0.06, x1, y + 0.006, start + 0.012, 0xf0eadc, { cast: false }); };
    for (let z = z0 - 0.02; z > z1; z -= 0.02) { const h = at(z); if (Math.abs(h - y) > 0.02) { lay(z); start = z; y = h; } }
    lay(z1);
  };
  const handrail = (x: number, z0: number, z1: number, at: (z: number) => number) => {
    const n = Math.round((z0 - z1) / 0.9), p = (i: number, h: number) => { const z = z0 + (z1 - z0) * (i / n); return V(x, at(z) + h, z); };
    for (let i = 0; i <= n; i++) root.add(rod(p(i, 0), p(i, 1), 0.024, steel, 5));
    for (let i = 0; i < n; i++) {
      for (const h of [0.5, 1]) root.add(rod(p(i, h), p(i + 1, h), h === 1 ? 0.03 : 0.016, steel, 5));
      const a = p(i, 0), b = p(i + 1, 0);
      addBox({ x0: x - 0.1, x1: x + 0.1, z0: b.z, z1: a.z, top: Math.max(a.y, b.y) + 1.7, kind: 'rail' });
    }
  };
  // Each step's height, for what is drawn; people walk the smooth line through them.
  const stepped = (line: (z: number) => number, base: number, high: number) => (z: number) => base + Math.round((line(z) - base) / high) * high;
  flight(P.x0, P.x1, P.rampZ1, P.z1, (z) => Math.min(TOP, stepped(pierStairY, Y, PIER_STEP.high)(z)));
  for (const x of [P.x0 + 0.08, (P.x0 + P.x1) / 2, P.x1 - 0.08]) handrail(x, P.rampZ1 - 0.1, P.z1, pierStairY);
  const R = HARBOR_ROAD, stair = (z: number) => harborStepY(R.x0 - 1, z), ramp = (z: number) => harborStepY(R.x1, z);
  flight(HARBOR.x0, R.x0 - 0.2, HARBOR_STEPS.z0, HARBOR_STEPS.z1, stepped(stair, L, HARBOR_STEPS.high));
  handrail(HARBOR.x0 + 0.24, HARBOR_STEPS.z0 - 0.1, HARBOR_STEPS.z1, stair);
  for (const x of [R.x0 - 0.1, HARBOR.x1 - 0.06]) handrail(x, HARBOR_STEPS.z0 - 0.1, R.ramp, ramp);
  yield;

  // ---- The street: over Moll de Llevant, down a ramp beside the stairs, and along the water to a turnaround round a tree ----
  const T = TURNAROUND, S = PORT_STREET, up = 0.012, asphalt = avenueAsphalt(), curb = 0xbdb7aa;
  for (let z = HARBOR_STEPS.z0; z > R.ramp + 0.01; z -= 0.5) {
    builder.addBox(R.x0 - 0.2, botY, z - 0.5, HARBOR.x1, ramp(z - 0.5) - 0.02, z, quay, { skipBottom: true });
    for (const [a, b] of [[R.x0 - 0.2, R.x0], [HARBOR.x1 - 0.5, HARBOR.x1 + 0.06]]) builder.addBox(a, ramp(z - 0.5) - 0.3, z - 0.5, b, ramp(z - 0.25) + 0.1, z, coping);
  }
  root.add(env.ground(S.x0, S.x1, S.z0, S.z1, Y + up, asphalt, 6));
  root.add(env.ground(R.x0, R.x1, HARBOR_STEPS.z0, S.z0, Y + up, asphalt, 6));
  root.add(env.ground(R.x0, R.x1, R.ramp, HARBOR_STEPS.z0, 0, asphalt, 6, 1, 8, (_x, z) => ramp(z) + up));
  root.add(env.ground(R.x0, R.x1, R.z0, R.ramp, L + up, asphalt, 6));
  // Out of the tunnel, over the pavement to the street.
  root.add(env.ground(P.x0, P.x1, TUNNEL.z0, TUNNEL.z1, 0, asphalt, 6, 4, 1, (x) => tunnelY(x) + up));
  root.add(env.ground(P.x1, R.x0, TUNNEL.z0 + 0.5, TUNNEL.z1 - 0.5, L + up, asphalt, 6));
  const round = new THREE.Mesh(new THREE.CircleGeometry(T.out, 40).rotateX(-Math.PI / 2), asphalt), uv = round.geometry.attributes.uv, at = round.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (T.x + at.getX(i)) / 6, (T.z + at.getZ(i)) / 6);
  round.receiveShadow = true;
  put(root, round, T.x, L + up + 0.003, T.z);
  const island = put(root, cyl(T.island, T.island + 0.06, 0.18, M(0xcfc8ba, 0.9), 24), T.x, L + 0.08, T.z);
  island.receiveShadow = true;
  put(root, cyl(T.island - 0.18, T.island - 0.18, 0.2, M(0x6b553c, 0.96), 20), T.x, L + 0.085, T.z);
  // Curbs, open where cars or stairs come in.
  const edge = (ax: number, az: number, bx: number, bz: number, y: number) => builder.addBox(ax, y, az, bx, y + 0.09, bz, curb, { cast: false });
  edge(S.x0 + 0.6, S.z0 - 0.16, R.x0 - 0.16, S.z0, Y); edge(S.x0 + 0.6, S.z1, S.x1 + 0.16, S.z1 + 0.16, Y);
  edge(R.x0 - 0.16, HARBOR_STEPS.z0, R.x0, S.z0, Y); edge(R.x1, HARBOR_STEPS.z0, R.x1 + 0.16, S.z1, Y);
  for (const [z0, z1] of [[TUNNEL.z1 - 0.5, R.ramp], [T.z + T.out, TUNNEL.z0 + 0.5]]) edge(R.x0 - 0.16, z0, R.x0, z1, L);
  for (const z of [TUNNEL.z0 + 0.34, TUNNEL.z1 - 0.5]) edge(P.x1 + 0.2, z, R.x0, z + 0.16, L);
  // A zebra from the quay to the footbridge.
  const lines = roadLines(0.004);
  for (let k = 0; k < 5; k++) lines.line(0.42, 2.2, R.x0 + 0.4 + k * 0.8, HARBOR_ZEBRA.z);
  const paint = new THREE.Group();
  lines.lay(paint);
  paint.position.y = Y + up;
  root.add(paint);
  // The tunnel: a pale frame at both mouths, a strip of light under its roof.
  for (const [a, b] of [[P.x0 - 0.12, P.x0 + 0.2], [P.x1 - 0.2, P.x1 + 0.22]]) {
    for (const z of [TUNNEL.z0, TUNNEL.z1]) builder.addBox(a, YARD.y, z - 0.25, b, TUNNEL.top, z + 0.25, 0xe0d8c8);
    builder.addBox(a, TUNNEL.top - 0.32, TUNNEL.z0, b, TUNNEL.top + 0.06, TUNNEL.z1, 0xe0d8c8);
  }
  for (const z of [TUNNEL.z0, TUNNEL.z1]) addBox({ x0: P.x0 - 0.12, x1: P.x1 + 0.22, z0: z - 0.25, z1: z + 0.25, top: TUNNEL.top, kind: 'wall' });
  put(root, box(P.x1 - P.x0 - 1.6, 0.05, 0.16, new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xffe9b8, emissiveIntensity: 1.1 })), (P.x0 + P.x1) / 2, TUNNEL.top - 0.03, (TUNNEL.z0 + TUNNEL.z1) / 2);
  yield;

  // ---- The gate at the top of the stairs, its two leaves standing open against the rails ----
  const gz = P.z1 - 0.5, green = M(0x2f3a42, 0.5, 0.5);
  for (const [x, s] of [[P.x0 + 0.35, 1], [P.x1 - 0.35, -1]] as const) {
    put(root, box(0.16, 2.3, 0.16, green), x, TOP + 1.15, gz); put(root, box(0.22, 0.06, 0.22, green), x, TOP + 2.33, gz);
    addBox({ x0: x - 0.12, x1: x + 0.12, z0: gz - 3.5, z1: gz + 0.12, top: TOP + 2.3, kind: 'fence' });
    for (const y of [0.14, 1.05, 1.98]) put(root, box(0.05, 0.05, 3.3, green), x + s * 0.02, TOP + y, gz - 1.72);
    for (let i = 0; i <= 22; i++) root.add(rod(V(x + s * 0.02, TOP + 0.14, gz - 0.1 - i * 0.147), V(x + s * 0.02, TOP + 1.98, gz - 0.1 - i * 0.147), 0.012, green, 4));
  }
  // The slot drain along the square's edge, from the hotel's end to the foot of the stairs.
  const dx = P.x0 - 4.3;
  builder.addBox(dx - 0.14, Y - 0.05, -25.7, dx + 0.14, Y + 0.012, -3, 0x9a958a, { cast: false });
  builder.addBox(dx - 0.05, Y, -25.7, dx + 0.05, Y + 0.018, -3, 0x23262a, { cast: false });
  for (let z = -25.2; z < -3; z += 0.5) builder.addBox(dx - 0.05, Y, z - 0.03, dx + 0.05, Y + 0.02, z + 0.03, 0x9a958a, { cast: false });
  yield;

  // ---- The quay: its fill, the edge along the water, bollards ----
  builder.addBox(HARBOR.x0, botY, HARBOR.z0, HARBOR.x1, L - 0.01, R.ramp, quay, { skipBottom: true });
  builder.addBox(HARBOR.x0, botY, R.ramp, R.x0 - 0.2, L - 0.01, HARBOR.z1, quay, { skipBottom: true });
  builder.addBox(HARBOR.x1 - 0.7, L - 0.12, HARBOR.z0, HARBOR.x1 + 0.06, L + 0.05, R.ramp, coping);
  for (let z = R.ramp - 5; z > HARBOR.z0 + 3; z -= 11) {
    const b = cyl(0.13, 0.17, 0.42, M(0x2f3644, 0.6, 0.3), 10);
    put(root, b, HARBOR.x1 - 0.4, L + 0.25, z);
    addCircle(HARBOR.x1 - 0.4, z, 0.2, L + 0.45, 'bollard', true, false);
  }

  // ---- The row under the walk: white piers and a sign band, glass between, roller shutters on the workshops ----
  const signs = signSheet(HARBOR_SHOPS.map((s) => signTexture(s.name, s.sub, s.color, { bg: '#f6f2e8', aspect: 7 })), 0.6), panes: Pane[] = [];
  const white = 0xf1ece0, under = TOP - 0.42;
  for (const [z0, z1] of [[HARBOR.z0, TUNNEL.z0], [TUNNEL.z1, P.z1]]) builder.addBox(face - 0.2, L, z0, face + 0.02, TOP - 0.02, z1, white);
  // The walk's edge stands out over the row.
  builder.addBox(face - 0.2, TOP - 0.3, HARBOR.z0, face + 0.42, TOP, P.z1, coping);
  for (const s of HARBOR_SHOPS) {
    const mid = (s.z0 + s.z1) / 2, len = s.z0 - s.z1, bar = new THREE.Color(s.color).getHex();
    for (const z of [s.z0, s.z1]) builder.addBox(face, L, z - 0.22, face + 0.2, under + 0.12, z + 0.22, 0xe0d8c8);
    builder.addBox(face, L, s.z1 + 0.2, face + 0.07, L + 0.36, s.z0 - 0.2, 0x8d8678);
    builder.addBox(face, under - 0.66, s.z1 + 0.2, face + 0.12, under + 0.12, s.z0 - 0.2, bar);
    const w = Math.min(len - 1.6, 5.2), sign = put(root, signs(HARBOR_SHOPS.indexOf(s), w, w / 7), face + 0.135, under - 0.27, mid, Math.PI / 2);
    sign.receiveShadow = true;
    // Bays: the door in one, windows or shutters in the rest.
    const n = 4, bay = (len - 0.8) / n;
    for (let i = 0; i < n; i++) {
      const z = s.z0 - 0.4 - bay * (i + 0.5), door = i === s.door, h = under - 0.7 - L;
      if (s.kind === 'shop' && !door && i !== (s.door + 1) % n) {
        builder.addBox(face, L + 0.02, z - bay / 2 + 0.12, face + 0.06, L + h - 0.02, z + bay / 2 - 0.12, 0xaab0b2);
        for (let y = L + 0.2; y < L + h - 0.1; y += 0.24) builder.addBox(face, y, z - bay / 2 + 0.12, face + 0.075, y + 0.03, z + bay / 2 - 0.12, 0x868d90, { cast: false });
        continue;
      }
      const foot = door ? 0.04 : 0.42;
      panes.push({ x: face + 0.1, y: L + (foot + h) / 2, z, ry: Math.PI / 2, w: bay - 0.3, h: h - foot, lit: true });
      for (const e of [-1, 1]) builder.addBox(face, L, z + e * (bay / 2 - 0.1) - 0.05, face + 0.14, L + h, z + e * (bay / 2 - 0.1) + 0.05, bar);
      if (door) builder.addBox(face + 0.1, L + 1.02, z - bay / 2 + 0.2, face + 0.15, L + 1.1, z + bay / 2 - 0.2, 0xd8dbdc);
    }
    if (s.kind === 'food') {
      // A white awning on posts over the tables.
      const out = 3.7, hi = under - 0.62, lo = L + 2.32, cloth = put(root, box(Math.hypot(out, hi - lo), 0.05, len - 0.5, M(0xf6f4ee, 0.9)), face + 0.1 + out / 2, (hi + lo) / 2, mid);
      cloth.rotation.z = -Math.atan2(hi - lo, out);
      cloth.castShadow = cloth.receiveShadow = true;
      builder.addBox(face + out + 0.05, lo - 0.24, s.z1 + 0.25, face + out + 0.1, lo + 0.02, s.z0 - 0.25, bar);
      for (const z of [s.z0 - 0.5, mid, s.z1 + 0.5]) {
        builder.addBox(face + out - 0.04, L, z - 0.04, face + out + 0.04, lo, z + 0.04, 0xe9e9e4);
        addCircle(face + out, z, 0.1, lo, 'pole', true, false);
      }
    } else {
      // Outside a boat shop: a dinghy on its side, buoys, a coil of rope and fenders on a rack.
      const z = s.z0 - 0.4 - bay * (s.door === 0 ? 3 : 0.8);
      const hull = put(root, new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(bar, 0.5)), face + 0.42, L + 0.72, z, 0);
      hull.scale.set(0.62, 0.36, 1.35); hull.rotation.z = -1.25; hull.castShadow = true;
      for (const [dz, c] of [[1.75, 0xf26c22], [2.2, 0xf2c230]] as const) put(root, new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), M(c, 0.5)), face + 0.36, L + 0.2, z + dz);
      addBox({ x0: face, x1: face + 0.85, z0: z - 1.4, z1: z + 2.45, top: L + 1.4, kind: 'crates' });
    }
  }
  addPanes(env.inst, panes, 0, 0, 0, env.lit, env.dark);
  yield;

  // ---- Tables under the awnings, and the trees between them and the water ----
  for (const [x, z, ry, c] of HARBOR_TABLES) {
    const set = makeCafeSet(c);
    // The awning is over them: no pole, no parasol.
    set.remove(...set.children.slice(-2));
    put(root, set, x, L, z, ry);
    addCircle(x, z, 0.5, L + 0.8, 'table', false, false);
    for (const [cx, cz] of cafeChairs(x, z, ry)) addCircle(cx, cz, 0.24, L + 0.87, 'chair', false, false);
  }
  for (const [i, [x, z, kind]] of HARBOR_TREES.entries()) {
    const t = kind === 'palm' ? makeSmallSquarePalm(520 + i * 7) : makeTamarisk(540 + i * 7);
    put(root, t.group, x, L, z, i * 1.3);
    if (z !== T.z) put(root, box(1.3, 0.03, 1.3, M(0x6b553c, 0.96)), x, L + 0.012, z);
    addCircle(x, z, t.radius, L + 3, 'tree', true, true);
    if (i % 2) yield;
  }
}
