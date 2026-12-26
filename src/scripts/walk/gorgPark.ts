/*
  The park between the canal and the avenue in Gorg: raised lawns under plane trees, clipped
  hedges along the edges, a kiosk with a terrace, and Parada Canal, the tram stop, with its shelter,
  ticket machine and overhead wire. Everything is in Gorg's local frame (gorg.ts).
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, makeBench, makeCafeSet, cafeChairs, makeKiosk, makePlaneTree } from './models';
import { grassTufts, makeShrub } from './foliage';
import { makeFlowerBed } from './yardProps';
import { grassTextures, signTexture } from './textures';
import { GORG_TRAM } from './gorgGeom';
import type { BoxCollider } from './level';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface ParkKit {
  Y: number;
  root: THREE.Object3D;
  lawn: THREE.Material;
  lamp: THREE.Material;
  ground: (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number) => THREE.Mesh;
  place: (o: THREE.Object3D, x: number, y: number, z: number, ry?: number) => unknown;
  addBox: (b: Omit<BoxCollider, 'district'>) => void;
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => void;
}

/** Raised lawns: [x0, x1, z0, z1], and where trees stand in them. */
export const GORG_LAWNS: readonly { r: readonly [number, number, number, number]; trees: readonly (readonly [number, number])[] }[] = [
  { r: [-116, -108, 57, 67], trees: [[-112, 59.6], [-112, 64.6]] },
  { r: [-116, -108, 70, 80], trees: [[-112, 72.4], [-112, 77.6]] },
  { r: [-116, -108, 83, 96], trees: [[-112, 86], [-112, 92.5]] },
  { r: [-133, -122, 27, 32.6], trees: [[-130, 29.8], [-125, 29.8]] },
  { r: [-119, -108, 27, 32.6], trees: [[-116, 29.8], [-111, 29.8]] },
  // (These two hold trees the district already had.)
  { r: [-133, -115, 19, 22.6], trees: [] },
  { r: [-213, -188, 18.6, 22.6], trees: [[-200, 20.4]] },
  { r: [-215, -200, 28, 38], trees: [[-211, 33], [-204, 33]] },
  { r: [-197, -189, 28, 38], trees: [[-193, 33]] },
  { r: [-214, -188, 90, 97], trees: [[-198, 93.5], [-191, 93.5]] },
];

/** The tram stop's shelter, facing +z: a glass back and end, a timber soffit with a strip light, a bench's room inside. */
function makeShelter(W: number, D: number, lamp: THREE.Material) {
  const g = new THREE.Group(), put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const steel = M(0x2f3a40, 0.45, 0.45), teal = M(0x1b9c8c, 0.45, 0.1), wood = M(0xa87c50, 0.8), pale = M(0xe9e4d8, 0.8), poster = M(0xe8a02c, 0.6);
  const n = 5, zb = -D / 2 + 0.15;
  for (let i = 0; i <= n; i++) {
    const x = -W / 2 + 0.15 + (i / n) * (W - 0.3);
    put(box(0.09, 2.75, 0.12, steel), x, 1.45, zb);
    g.add(rod(V(x, 2.6, zb), V(x, 2.86, D / 2 + 0.2), 0.04, steel, 6));
  }
  for (const y of [0.3, 1.1, 2.5]) put(box(W - 0.3, 0.06, 0.08, steel), 0, y, zb);
  const glass = put(new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 2.15, 0.03), new THREE.MeshStandardMaterial({ color: 0xbfdcd8, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.28 })), 0, 1.4, zb);
  // Frosted dots at eye height keep birds and people from walking into it.
  for (let i = 0; i < 44; i++) put(box(0.07, 0.07, 0.036, pale), -W / 2 + 0.4 + (i / 43) * (W - 0.8), 1.62, zb);
  // Roof: a slab tilted back, teal edge, timber below.
  const roof = new THREE.Group();
  const lay = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); roof.add(o); };
  lay(box(W + 0.5, 0.08, D + 0.9, pale), 0, 0.08, 0); lay(box(W + 0.4, 0.05, D + 0.8, wood), 0, 0.015, 0);
  for (const s of [-1, 1]) { lay(box(W + 0.56, 0.2, 0.06, teal), 0, 0.06, s * (D / 2 + 0.46)); lay(box(0.06, 0.2, D + 0.94, teal), s * (W / 2 + 0.26), 0.06, 0); }
  lay(box(W - 1, 0.03, 0.12, lamp as THREE.MeshStandardMaterial), 0, -0.02, 0.25);
  roof.position.set(0, 2.88, 0.2); roof.rotation.x = -0.09; g.add(roof);
  // The map and timetable at one end, a poster at the other.
  put(box(1.3, 1.5, 0.08, steel), -W / 2 + 1.1, 1.65, zb + 0.08); put(box(1.18, 1.38, 0.02, pale), -W / 2 + 1.1, 1.65, zb + 0.13);
  g.add(rod(V(-W / 2 + 0.65, 1.95, zb + 0.145), V(-W / 2 + 1.55, 1.95, zb + 0.145), 0.018, teal, 5));
  for (let i = 0; i < 6; i++) put(cyl(0.035, 0.035, 0.02, i ? pale : poster, 10), -W / 2 + 0.65 + i * 0.18, 1.95, zb + 0.16).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) put(box(0.9, 0.018, 0.006, steel), -W / 2 + 1.1, 1.7 - i * 0.08, zb + 0.144);
  put(box(1.15, 1.6, 0.1, steel), W / 2 - 1.0, 1.6, zb + 0.08); put(box(1.02, 1.46, 0.02, poster), W / 2 - 1.0, 1.6, zb + 0.14);
  put(cyl(0.3, 0.3, 0.012, pale, 24), W / 2 - 1.0, 1.85, zb + 0.152).rotation.x = Math.PI / 2; put(box(0.7, 0.1, 0.012, teal), W / 2 - 1.0, 1.25, zb + 0.152);
  shadowed(g, true, true);
  glass.castShadow = false;
  return g;
}

function makeTicketMachine() {
  const g = new THREE.Group(), put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const teal = M(0x1b9c8c, 0.45, 0.1), dark = M(0x232a33, 0.4, 0.2), pale = M(0xe9e4d8, 0.7);
  put(box(0.72, 1.75, 0.5, teal), 0, 0.875, 0); put(box(0.78, 0.08, 0.58, dark), 0, 1.79, 0); put(box(0.74, 0.12, 0.52, dark), 0, 0.06, 0);
  put(box(0.5, 0.36, 0.03, dark), 0, 1.35, 0.25).rotation.x = -0.12;
  put(box(0.42, 0.28, 0.02, M(0x8fd0e8, 0.3, 0, { emissive: 0x4fa8c8, emissiveIntensity: 0.4 })), 0, 1.355, 0.268).rotation.x = -0.12;
  for (let i = 0; i < 6; i++) put(box(0.05, 0.04, 0.02, pale), -0.1 + (i % 3) * 0.07, 1.06 - Math.floor(i / 3) * 0.06, 0.26);
  put(box(0.14, 0.03, 0.02, dark), 0.2, 1.05, 0.255); put(box(0.4, 0.16, 0.03, dark), 0, 0.62, 0.25); put(box(0.4, 0.1, 0.02, pale), 0, 1.65, 0.252);
  return shadowed(g, true, true);
}

/** A clipped hedge on a low wall from one point to another. */
function hedge(k: ParkKit, x0: number, z0: number, x1: number, z1: number) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 1.45), along = Math.abs(x1 - x0) > Math.abs(z1 - z0), wall = box(along ? len : 0.5, 0.42, along ? 0.5 : len, M(0xcfc6b4, 0.9)), cap = box(along ? len : 0.62, 0.07, along ? 0.62 : len, M(0xe2dacb, 0.85));
  for (const [m, y] of [[wall, 0.21], [cap, 0.45]] as const) { m.castShadow = m.receiveShadow = true; k.place(m, (x0 + x1) / 2, k.Y + y, (z0 + z1) / 2); }
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; k.place(makeShrub(i * 3 + n, 0.98, 0.74), x0 + (x1 - x0) * t, k.Y + 1.0, z0 + (z1 - z0) * t, i * 2.1); }
  const w = 0.7; // The leaves hang out past the wall.
  k.addBox({ x0: Math.min(x0, x1) - (along ? 0 : w), x1: Math.max(x0, x1) + (along ? 0 : w), z0: Math.min(z0, z1) - (along ? w : 0), z1: Math.max(z0, z1) + (along ? w : 0), top: k.Y + 1.5, kind: 'hedge' });
}

let lawnM: THREE.MeshStandardMaterial | undefined;
export function lawnMat() {
  if (!lawnM) {
    const gr = grassTextures('#5c8549');
    lawnM = new THREE.MeshStandardMaterial({ map: gr.map, normalMap: gr.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.94 });
    lawnM.userData.noFade = true;
  }
  return lawnM;
}

/** Raised lawns with stone edges, a timber seat, shrubs in two corners and plane trees. */
export function* layLawns(k: Omit<ParkKit, 'lamp'>, lawns: typeof GORG_LAWNS, seed: number): Generator<void, void, void> {
  const { Y } = k, stone = M(0xd6cdbb, 0.88), seat = M(0x9a6b40, 0.75);
  for (const [n, { r: [x0, x1, z0, z1], trees }] of lawns.entries()) {
    const q = n + seed;
    const top = Y + 0.3, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, g = new THREE.Group();
    const lawn = k.ground(x0 + 0.2, x1 - 0.2, z0 + 0.2, z1 - 0.2, top, k.lawn, 3);
    lawn.userData.baked = true;
    k.root.add(lawn);
    for (const s of [-1, 1]) {
      const a = box(w, 0.36, 0.3, stone); a.position.set(0, 0.18, s * (d / 2 - 0.15)); g.add(a);
      const b = box(0.3, 0.36, d - 0.6, stone); b.position.set(s * (w / 2 - 0.15), 0.18, 0); g.add(b);
    }
    // Timber slats on one edge, to sit on.
    for (let i = 0; i < 3; i++) { const b = box(Math.min(3.2, w * 0.4), 0.05, 0.1, seat); b.position.set(-w * 0.18, 0.39, d / 2 - 0.27 + i * 0.12); g.add(b); }
    k.place(shadowed(g, true, true), cx, Y, cz);
    k.root.add(grassTufts(300 + q, [[x0 + 0.2, x1 - 0.2, z0 + 0.2, z1 - 0.2]], () => top, 1.3));
    // Shrubs massed in two corners.
    for (let i = 0; i < 5; i++) {
      const s = i < 3 ? 1 : -1, u = (i % 3) * 0.95;
      k.place(makeShrub(q * 5 + i, 0.62, 0.5, i % 2 ? 'cypress' : 'leaves'), s > 0 ? x0 + 0.95 + u : x1 - 0.95 - u, top + 0.3, s > 0 ? z0 + 0.95 : z1 - 0.95, i);
    }
    k.addBox({ x0, x1, z0, z1, top, kind: 'planter' });
    for (const [i, [tx, tz]] of trees.entries()) {
      const t = makePlaneTree(740 + q * 4 + i);
      k.place(t.group, tx, top - 0.05, tz, q * 1.7 + i * 2.3);
      k.addCircle(tx, tz, t.radius, Y + 6, 'tree', true, false);
      yield;
    }
  }
}

export function* buildGorgPark(k: ParkKit): Generator<void, void, void> {
  const { Y } = k, stone = M(0xd6cdbb, 0.88);
  yield* layLawns(k, GORG_LAWNS, 0);
  // ---- Hedges where the park ends ----
  hedge(k, -104, 14.5, -104, 34.6); hedge(k, -104, 39.4, -104, 107);
  yield;
  hedge(k, -151.5, 100.5, -104.6, 100.5); hedge(k, -219.6, 100.5, -178.5, 100.5); hedge(k, -220, 41, -220, 100);
  yield;
  // ---- The kiosk and its terrace, by the avenue ----
  k.place(makeKiosk(0x1fc9b7), -109.5, Y, 48.5, -Math.PI / 2);
  k.addBox({ x0: -110.9, x1: -108.1, z0: 47.0, z1: 50.0, top: Y + 2.8, kind: 'kiosk' });
  for (const [i, [x, z]] of ([[-113.4, 44.2], [-116.2, 47.6], [-113.6, 52.8]] as const).entries()) { k.place(makeCafeSet([0xf2b84a, 0x1fc9b7, 0xe5487a][i]), x, Y, z, i * 1.3); k.addCircle(x, z, 0.5, Y + 0.8, 'table', false, false); for (const [cx, cz] of cafeChairs(x, z, i * 1.3)) k.addCircle(cx, cz, 0.24, Y + 0.87, 'chair', false, false); }
  k.place(makeFlowerBed(6, 1.5, 9), -127.5, Y, 43.4); k.addBox({ x0: -130.5, x1: -124.5, z0: 42.65, z1: 44.15, top: Y + 0.6, kind: 'planter' });
  for (const [x, z, ry] of [[-117.2, 62, -Math.PI / 2], [-117.2, 75, -Math.PI / 2], [-206, 26.9, 0]] as const) {
    k.place(makeBench(), x, Y, z, ry);
    const a = ry === 0;
    k.addBox({ x0: x - (a ? 0.9 : 0.4), x1: x + (a ? 0.9 : 0.4), z0: z - (a ? 0.4 : 0.9), z1: z + (a ? 0.4 : 0.9), top: Y + 0.5, kind: 'bench' });
  }
  yield;

  // ---- Parada Canal ----
  const x0 = -152.6, x1 = -143.4, z0 = 32.8, z1 = 34.8, sx = GORG_TRAM.stopX, steel = M(0x2f3a40, 0.45, 0.45);
  const slab = new THREE.Group();
  const put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); slab.add(o); };
  put(box(17.6, 0.06, 3.0, stone), 0, 0.03, 0); put(box(17.6, 0.065, 0.12, M(0xf0c93a, 0.7)), 0, 0.034, 1.0);
  for (let i = 0; i < 58; i++) for (const dz of [1.2, 1.32]) put(cyl(0.04, 0.05, 0.02, M(0xbdb3a0, 0.85), 6), -8.6 + i * 0.3, 0.068, dz);
  k.place(shadowed(slab, false, true), sx, Y, 34.1);
  k.place(makeShelter(x1 - x0, z1 - z0, k.lamp), sx, Y + 0.05, (z0 + z1) / 2);
  k.addBox({ x0, x1, z0, z1: z0 + 0.4, top: Y + 3.2, kind: 'wall' });
  k.place(makeBench(), sx, Y + 0.06, 33.5, 0);
  k.place(makeTicketMachine(), -142.2, Y + 0.05, 33.3);
  k.addBox({ x0: -142.6, x1: -141.8, z0: 33.0, z1: 33.6, top: Y + 1.8, kind: 'wall' });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.46, 0.07), new THREE.MeshStandardMaterial({ map: signTexture('Tramvia', 'Parada Canal', '#1fc9b7', { aspect: 4.0 / 0.46 }), roughness: 0.65 }));
  k.place(sign, sx, Y + 3.42, z1 + 0.62);
  // The overhead wire: masts north of the track, an arm over it, a contact wire under a slack one.
  const wireY = 4.1, masts = [-156, -139.5, -123, -106.5], wires = new THREE.Group();
  for (const [i, x] of masts.entries()) {
    const m = new THREE.Group();
    const add = (o: THREE.Object3D) => m.add(o);
    const pole = cyl(0.07, 0.11, 5.6, steel, 10); pole.position.y = 2.8; add(pole);
    const foot = cyl(0.2, 0.24, 0.2, steel, 12); foot.position.y = 0.1; add(foot);
    add(rod(V(0, 4.55, 0), V(0, 4.55, -2.6), 0.035, steel, 6)); add(rod(V(0, 5.4, 0), V(0, 4.62, -2.3), 0.018, steel, 5)); add(rod(V(0, 4.55, -2.3), V(0, wireY, -2.3), 0.018, steel, 5));
    k.place(shadowed(m), x, Y, 39.3);
    k.addCircle(x, 39.3, 0.13, Y + 5.6, 'pole', true, true);
    const b = masts[i + 1];
    if (b === undefined) continue;
    let prev = V(x, 4.55, 37);
    for (let j = 1; j <= 8; j++) { const t = j / 8, p = V(x + (b - x) * t, 4.55 - Math.sin(t * Math.PI) * 0.28, 37); wires.add(rod(prev, p, 0.012, steel, 4)); if (j % 2 && j < 8) wires.add(rod(p, V(p.x, wireY, 37), 0.007, steel, 3)); prev = p; }
  }
  wires.add(rod(V(-157, wireY, 37), V(-104, wireY, 37), 0.014, steel, 4));
  k.place(wires, 0, Y, 0);
}
