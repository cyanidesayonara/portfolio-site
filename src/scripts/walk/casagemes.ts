/*
  Plaça de Casagemes: a small half-round square of red brick crossed by pale bands, low houses along
  its flat side, plane trees and palms round the curve, a corner for small children, and in the
  middle the old fountain: eight-sided cast stone on two granite steps, four basins, tiled panels and
  a cap with an urn (from photos and the ICGC aerial photo). Positions: casagemesGeom.ts.
*/
import * as THREE from 'three';
import { M, box, cyl, makeBench, makePlaneTree, shadowed, sphere } from './models';
import { makeDatePalm, makeLanternPost } from './props';
import { makePlayTower, makeSpringRider } from './yardProps';
import { brick } from './brickwork';
import { addTreeCurb, put } from './civicKit';
import { bakeSteps } from './bake';
import type { BlocksEnv } from './blocksDistrict';
import type { BoxCollider, CircleCollider } from './level';
import { CG_AT, CG_BENCHES, CG_FOUNTAIN, CG_LAMPS, CG_PLAY, CG_ROUND, CG_SQUARE, CG_TREES, cgWorld } from './casagemesGeom';

const ID = 'plcasagemes';

/** The eight-sided fountain, standing on its steps. */
export function makeCasagemesFountain() {
  const g = new THREE.Group(), stone = M(0xb9b3a6, 0.92), pale = M(0xd9d4c8, 0.88), granite = M(0x9fa09d, 0.9), joint = M(0x86867f, 0.92), brass = M(0x8a7646, 0.4, 0.7), water = M(0x5f8f94, 0.12, 0.1), urn = M(0x6d7078, 0.7);
  const oct = (r0: number, r1: number, h: number, m: THREE.Material, y: number) => { const c = put(g, new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 8, 1).toNonIndexed(), m), 0, y + h / 2, 0, Math.PI / 8); c.geometry.computeVertexNormals(); return c; };
  oct(2.5, 2.5, 0.2, granite, 0); oct(2.52, 2.52, 0.02, joint, 0.2); oct(1.9, 1.9, 0.2, granite, 0.21);
  oct(0.86, 0.8, 0.2, stone, 0.41); oct(0.74, 0.74, 0.72, stone, 0.6);
  // A basin on each of four sides, with a tap over it.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, b = new THREE.Group(); b.rotation.y = a;
    put(b, box(0.62, 0.5, 0.42, stone), 0, 0.66, 0.92); put(b, box(0.74, 0.1, 0.56, stone), 0, 0.46, 0.94);
    for (const s of [-1, 1]) put(b, box(0.1, 0.26, 0.56, stone), s * 0.32, 1.04, 0.94);
    put(b, box(0.74, 0.26, 0.1, stone), 0, 1.04, 1.18); put(b, box(0.56, 0.06, 0.46, stone), 0, 0.93, 0.92); put(b, box(0.54, 0.02, 0.42, water), 0, 1.09, 0.92);
    put(b, box(0.16, 0.12, 0.05, brass), 0, 1.44, 0.87); const tap = put(b, cyl(0.025, 0.025, 0.16, brass, 8), 0, 1.43, 0.95); tap.rotation.x = Math.PI / 2;
    g.add(b);
  }
  oct(0.8, 0.95, 0.1, stone, 1.3); oct(0.95, 0.95, 0.2, stone, 1.4); oct(0.9, 0.78, 0.08, stone, 1.6);
  // The drum with a tiled panel on each side between narrow posts.
  oct(0.74, 0.72, 0.82, pale, 1.66);
  const tiles = [M(0x4f8fc4, 0.3), M(0xe0b848, 0.3), M(0xefe9da, 0.3), M(0x57a9ad, 0.3)];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, r = 0.74 * Math.cos(Math.PI / 8), p = new THREE.Group(); p.rotation.y = a;
    put(p, box(0.42, 0.6, 0.03, tiles[i % 4]), 0, 2.07, r - 0.005); put(p, box(0.16, 0.16, 0.034, tiles[(i + 2) % 4]), 0, 2.07, r - 0.003).rotation.z = Math.PI / 4;
    g.add(p);
  }
  oct(0.76, 0.88, 0.09, pale, 2.48); oct(0.88, 0.84, 0.07, pale, 2.57); oct(0.8, 0.34, 0.3, pale, 2.64); oct(0.3, 0.22, 0.32, pale, 2.94);
  put(g, cyl(0.2, 0.13, 0.08, pale, 14), 0, 3.3, 0); put(g, sphere(0.17, urn, 14, 10), 0, 3.46, 0); put(g, cyl(0.02, 0.09, 0.14, urn, 10), 0, 3.66, 0);
  return shadowed(g, true, true);
}

export function buildCasagemes(env: BlocksEnv, lampGlass: THREE.Material) {
  const { grid, groundY: Y, mats } = env;
  /** Colliders take the square's own frame, like the props; `w` runs along the flat side. */
  const addBox = (lx: number, lz: number, w: number, d: number, top: number, kind: BoxCollider['kind']) => {
    const { x, z } = cgWorld(lx, lz);
    grid.addBox({ x0: x - d / 2, x1: x + d / 2, z0: z - w / 2, z1: z + w / 2, top, kind, district: ID });
  };
  const addCircle = (lx: number, lz: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => {
    const { x, z } = cgWorld(lx, lz);
    const c: CircleCollider = { x, z, r, top, kind, canPee, canWhirl, marked: false, district: ID };
    if (canWhirl || kind === 'tree') c.obstacle = { x, z, r, kind: 'pole' };
    grid.addCircle(c);
  };
  return function* (root: THREE.Group): Generator<void, void, void> {
    const S = CG_SQUARE, E = CG_ROUND, g = new THREE.Group();
    root.add(env.ground(S.x0, S.x1, S.z0, S.z1, Y + 0.002, mats.panot, mats.panotTile));
    // The brick floor, a pale curb round its curve and the bands across it.
    const half = (k: number, y: number, m: THREE.Material) => {
      const s = new THREE.Shape(), n = 40;
      for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * (E.a + k), -Math.sin(a) * (E.b + k)); }
      s.closePath();
      const geo = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), uv = geo.attributes.uv, p = geo.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 1.5, p.getZ(i) / 1.5);
      const mesh = new THREE.Mesh(geo, m); mesh.position.y = y; mesh.receiveShadow = true; g.add(mesh);
    };
    const pave = brick('#a8584a', '#c4b3a4', 0xf2dcd4).clone(), pale = M(0xcfc9bd, 0.92);
    pave.userData.noFade = true;
    half(0.28, 0.012, pale); half(0, 0.02, pave);
    const reach = (dz: number) => E.a * Math.sqrt(Math.max(0, 1 - (dz / E.b) ** 2)), deep = (dx: number) => E.b * Math.sqrt(Math.max(0, 1 - (dx / E.a) ** 2));
    for (const dz of [4.4, 12.6]) put(g, box(reach(dz) * 2, 0.012, 0.5, pale), 0, 0.022, dz).castShadow = false;
    for (const dx of [-5.2, 4.6]) put(g, box(0.5, 0.012, deep(dx), pale), dx, 0.0225, deep(dx) / 2).castShadow = false;
    yield;
    const F = CG_FOUNTAIN;
    put(g, makeCasagemesFountain(), F.x, 0.02, F.z, Math.PI / 4);
    addCircle(F.x, F.z, 1.35, Y + 3.4, 'fountain', true, false);
    grid.addCircle({ ...cgWorld(F.x, F.z), r: F.r - 0.2, top: Y + 0.22, kind: 'step', canPee: false, canWhirl: false, marked: false, district: ID });
    yield;
    for (const [i, [x, z, kind]] of CG_TREES.entries()) {
      addTreeCurb(g, x, z);
      const t = kind === 'palm' ? makeDatePalm(90 + i, 7.5 + i * 0.4).group : makePlaneTree(910 + i).group;
      put(g, t, x, 0, z, i * 1.9);
      addCircle(x, z, 0.32, Y + 5, 'tree', true, false);
      yield;
    }
    for (const [x, z, ry] of CG_BENCHES) {
      put(g, makeBench(), x, 0, z, ry);
      addBox(x, z, 1.9, 0.7, Y + 0.5, 'bench');
    }
    const P = CG_PLAY;
    put(g, makePlayTower(0x3d73c7, 0xffb020, 0xb9c2c9), P.slide.x, 0.02, P.slide.z, Math.PI);
    addBox(P.slide.x, P.slide.z, 1.8, 1.8, Y + 2.4, 'play');
    put(g, makeSpringRider(0xffb020), P.rider.x, 0.02, P.rider.z, 0.6);
    addCircle(P.rider.x, P.rider.z, 0.4, Y + 0.9, 'play', false, false);
    for (const [x, z] of CG_LAMPS) {
      const lamp = makeLanternPost();
      lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = lampGlass; });
      put(g, lamp.group, x, 0, z);
      addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
      addCircle(x, z, lamp.foot.r, Y + lamp.foot.h, 'lampFoot', false, false);
    }
    // Merged on its own: the square lies across the district's chunk lines.
    yield* bakeSteps(g, 0, false);
    g.position.set(CG_AT.x, Y, CG_AT.z);
    g.rotation.y = -Math.PI / 2;
    root.add(g);
  };
}
