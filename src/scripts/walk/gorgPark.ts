/*
  The park between the canal and the avenue in Gorg: raised lawns under plane trees, clipped
  hedges along the edges, and a kiosk with a terrace. Everything is in Gorg's local frame (gorg.ts).
*/
import * as THREE from 'three';
import { M, box, shadowed, makeBench, makeCafeSet, cafeChairs, makeKiosk, makePlaneTree } from './models';
import { grassTufts, makeShrub } from './foliage';
import { makeFlowerBed } from './yardProps';
import { grassTextures } from './textures';
import { GORG_T4 } from './gorgGeom';
import type { BoxCollider } from './level';
import { patchGround } from './wear';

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
    lawnM = patchGround(new THREE.MeshStandardMaterial({ map: gr.map, normalMap: gr.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.94 }), 'grass');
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
  const { Y } = k;
  yield* layLawns(k, GORG_LAWNS, 0);
  // Grass where the T4 is to run on one day, with nothing standing on it.
  for (const [x0, x1] of GORG_T4.runs) {
    const g = k.ground(x0, x1, GORG_T4.z0, GORG_T4.z1, Y + 0.01, k.lawn, 3);
    g.userData.baked = true;
    k.root.add(g);
    for (const z of [GORG_T4.z0, GORG_T4.z1]) { const c = box(x1 - x0, 0.06, 0.16, M(0xd6cdbb, 0.88)); c.castShadow = false; c.receiveShadow = true; k.place(c, (x0 + x1) / 2, Y + 0.02, z); }
  }
  // ---- Hedges where the park ends ----
  hedge(k, -104, 14.5, -104, 34.6); hedge(k, -104, 50.2, -104, 107);
  yield;
  hedge(k, -151.5, 100.5, -104.6, 100.5); hedge(k, -217, 100.5, -178.5, 100.5);
  yield;
  // ---- The kiosk and its terrace, by the avenue ----
  k.place(makeKiosk(0x1fc9b7), -109.5, Y, 53.1, -Math.PI / 2);
  k.addBox({ x0: -110.9, x1: -108.1, z0: 51.6, z1: 54.6, top: Y + 2.8, kind: 'kiosk' });
  for (const [i, [x, z]] of ([[-113.6, 51.4], [-116.8, 53.8], [-119.4, 51.2]] as const).entries()) { k.place(makeCafeSet([0xf2b84a, 0x1fc9b7, 0xe5487a][i]), x, Y, z, i * 1.3); k.addCircle(x, z, 0.5, Y + 0.8, 'table', false, false); for (const [cx, cz] of cafeChairs(x, z, i * 1.3)) k.addCircle(cx, cz, 0.24, Y + 0.87, 'chair', false, false); }
  k.place(makeFlowerBed(6, 1.5, 9), -128.5, Y, 51); k.addBox({ x0: -131.5, x1: -125.5, z0: 50.25, z1: 51.75, top: Y + 0.6, kind: 'planter' });
  for (const [x, z, ry] of [[-117.2, 62, -Math.PI / 2], [-117.2, 75, -Math.PI / 2], [-206, 26.9, 0]] as const) {
    k.place(makeBench(), x, Y, z, ry);
    const a = ry === 0;
    k.addBox({ x0: x - (a ? 0.9 : 0.4), x1: x + (a ? 0.9 : 0.4), z0: z - (a ? 0.4 : 0.9), z1: z + (a ? 0.4 : 0.9), top: Y + 0.5, kind: 'bench' });
  }
}
