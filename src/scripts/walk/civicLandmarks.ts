/*
  Three.js builders for Badalona's town-center civic squares:
  - Plaça del Mercat / Plaça de la Vila gateway civic wayfinding totem, modernist Mercat
    Maignon forecourt bollards and terracotta olive urns, and flush radial stone ring curb
    around the central fountain (`plaza.ts`).
  - Plaça dels Països Catalans / Pep Ventura (`pepVentura.ts`): baked pale-granite tree
    curbs, concrete playground perimeter curb, slatted-timber civic shade pergolas over the
    side benches, and a purple-capped Metro L2 civic city-map totem.
*/
import * as THREE from 'three';
import { bakeStatic } from './bake';
import { M, box, cyl, shadowed } from './models';
import { makeShrub } from './foliage';
import { signTexture } from './textures';
import {
  MERCAT_CIVIC_TOTEM,
  MERCAT_FORECOURT_BOLLARDS,
  MERCAT_FOUNTAIN_RING,
  PV_CIVIC_TOTEM,
  PV_PERGOLAS,
  PV_PLAYGROUND,
  PV_TREE_CURB_SPOTS,
} from './civicLandmarksGeom';

export interface CivicLandmarkCtx {
  groundY: number;
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => void;
}

/**
 * Adds Plaça del Mercat / Centre civic accents in `plaza.ts`: the `Centre · Plaça de la Vila`
 * wayfinding totem, flush limestone medallion ring around the central fountain, and modernist
 * cast-iron forecourt bollards & terracotta urns flanking the Mercat Maignon facade.
 */
export function buildMercatCivicExtras(root: THREE.Group, ctx: CivicLandmarkCtx): void {
  const { groundY: Y, addCircle } = ctx;
  const g = new THREE.Group();
  g.name = 'mercatCivicExtras';

  const steelM = M(0x28303a, 0.44, 0.58);
  const brassM = M(0xc89e46, 0.34, 0.78);
  const goldAccentM = M(0xc88a2e, 0.55);
  const paleStoneM = M(0xded6c4, 0.86);
  const darkStoneM = M(0x5b6168, 0.85);
  const terracottaM = M(0xb85e3e, 0.84);

  // ---- Flush stone civic ring framing the central fountain at (0, 114) ----
  const FR = MERCAT_FOUNTAIN_RING;
  const outerRing = cyl(FR.r, FR.r + 0.05, 0.024, darkStoneM, 32);
  outerRing.position.set(FR.x, 0.012, FR.z);
  g.add(outerRing);
  const innerStone = cyl(FR.r - 0.36, FR.r - 0.36, 0.028, paleStoneM, 32);
  innerStone.position.set(FR.x, 0.014, FR.z);
  g.add(innerStone);

  // ---- Modernist cast-iron bollards & twin terracotta olive urns along Mercat facade ----
  for (const [bx, bz] of MERCAT_FORECOURT_BOLLARDS) {
    const base = cyl(0.11, 0.13, 0.1, steelM, 8);
    base.position.set(bx, 0.05, bz);
    g.add(base);
    const post = cyl(0.065, 0.08, 0.76, steelM, 8);
    post.position.set(bx, 0.46, bz);
    g.add(post);
    const finial = cyl(0.085, 0.07, 0.09, brassM, 8);
    finial.position.set(bx, 0.88, bz);
    g.add(finial);
    addCircle(bx, bz, 0.13, Y + 0.95, 'pole', true, false);
  }
  for (const [ux, seed] of [[-2.65, 81], [2.65, 83]] as const) {
    const pot = cyl(0.34, 0.24, 0.48, terracottaM, 10);
    pot.position.set(ux, 0.24, 138.4);
    g.add(pot);
    const rim = cyl(0.38, 0.35, 0.07, terracottaM, 10);
    rim.position.set(ux, 0.5, 138.4);
    g.add(rim);
    const sh = makeShrub(seed, 0.52, 0.58, 'leaves');
    sh.position.set(ux, 0.84, 138.4);
    g.add(sh);
    addCircle(ux, 138.4, 0.4, Y + 1.2, 'planter', true, false);
  }

  // ---- Civic Centre · Plaça de la Vila heritage wayfinding totem ----
  const { x: mx, z: mz } = MERCAT_CIVIC_TOTEM;
  const totemBody = box(0.72, 2.38, 0.16, steelM);
  totemBody.position.set(mx, 1.19, mz);
  g.add(totemBody);
  const totemCap = box(0.74, 0.28, 0.18, goldAccentM);
  totemCap.position.set(mx, 2.28, mz);
  g.add(totemCap);
  const totemBase = box(0.84, 0.12, 0.28, steelM);
  totemBase.position.set(mx, 0.06, mz);
  g.add(totemBase);
  addCircle(mx, mz, 0.42, Y + 2.45, 'pole', true, true);

  shadowed(g, true, true);
  bakeStatic(g, 0, false);

  const faceMat = new THREE.MeshStandardMaterial({
    map: signTexture('Centre · Pl. de la Vila', 'Mercat · Baetulo · Dalt de la Vila', '#b5700a', { aspect: 0.62 / 1.1 }),
    roughness: 0.55,
  });
  for (const side of [-1, 1] as const) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.1), faceMat);
    face.position.set(mx, 1.48, mz + side * 0.085);
    if (side < 0) face.rotation.y = Math.PI;
    g.add(face);
  }

  g.position.set(0, Y, 0);
  root.add(g);
}

/**
 * Adds Plaça dels Països Catalans (Pep Ventura) civic upgrades in `pepVentura.ts`:
 * baked granite tree curbs, concrete playground curb, slatted-timber civic shade pergolas
 * over the side benches, and a purple-capped Metro L2 Pep Ventura city-map totem.
 */
export function buildPepVenturaCivicExtras(root: THREE.Group, ctx: CivicLandmarkCtx): void {
  const { groundY: Y, addCircle } = ctx;
  const g = new THREE.Group();
  g.name = 'pepVenturaCivic';

  const steelM = M(0x2b323c, 0.44, 0.56);
  const timberM = M(0xa97b4c, 0.8);
  const concreteM = M(0xd8d2c4, 0.86);
  const earthM = M(0x7c6248, 0.96);
  const purpleM = M(0x9b2d8f, 0.55); // Metro L2 accent

  // ---- Slatted-timber & dark-steel civic shade pergolas over the side benches ----
  const pergH = 3.15;
  for (const p of PV_PERGOLAS) {
    const w = p.x1 - p.x0;
    const d = p.z1 - p.z0;
    const cx = (p.x0 + p.x1) / 2;
    const cz = (p.z0 + p.z1) / 2;
    const postZs = d > 6 ? [p.z0 + 0.25, (p.z0 + p.z1) / 2, p.z1 - 0.25] : [p.z0 + 0.2, p.z1 - 0.2];
    for (const pz of postZs) {
      for (const px of [p.x0 + 0.14, p.x1 - 0.14]) {
        const col = box(0.11, pergH, 0.11, steelM);
        col.position.set(px, pergH / 2, pz);
        g.add(col);
        addCircle(px, pz, 0.1, Y + pergH, 'pole', true, false);
      }
      const cross = box(w + 0.16, 0.12, 0.1, steelM);
      cross.position.set(cx, pergH - 0.06, pz);
      g.add(cross);
    }
    for (const px of [p.x0 + 0.14, p.x1 - 0.14]) {
      const longBeam = box(0.1, 0.14, d + 0.2, steelM);
      longBeam.position.set(px, pergH + 0.04, cz);
      g.add(longBeam);
    }
    for (let z = p.z0 + 0.28; z <= p.z1 - 0.22; z += 0.42) {
      const slat = box(w + 0.24, 0.055, 0.14, timberM);
      slat.position.set(cx, pergH + 0.12, z);
      g.add(slat);
    }
  }

  // ---- Pale concrete perimeter curb around the soft-rubber playground ----
  const PG = PV_PLAYGROUND;
  const pgW = PG.x1 - PG.x0, pgD = PG.z1 - PG.z0;
  const pgCx = (PG.x0 + PG.x1) / 2, pgCz = (PG.z0 + PG.z1) / 2;
  for (const [cx, cz, sx, sz] of [
    [pgCx, PG.z0 - 0.1, pgW + 0.4, 0.2],
    [pgCx, PG.z1 + 0.1, pgW + 0.4, 0.2],
    [PG.x0 - 0.1, pgCz, 0.2, pgD],
    [PG.x1 + 0.1, pgCz, 0.2, pgD],
  ] as const) {
    const curb = box(sx, 0.12, sz, concreteM);
    curb.position.set(cx, 0.06, cz);
    g.add(curb);
  }

  // ---- Civic Pl. Països Catalans / Metro L2 Pep Ventura city-map totem ----
  const { x: mx, z: mz } = PV_CIVIC_TOTEM;
  const totemBody = box(0.72, 2.35, 0.16, steelM);
  totemBody.position.set(mx, 1.175, mz);
  g.add(totemBody);
  const totemCap = box(0.74, 0.28, 0.18, purpleM);
  totemCap.position.set(mx, 2.26, mz);
  g.add(totemCap);
  const totemBase = box(0.84, 0.12, 0.28, steelM);
  totemBase.position.set(mx, 0.06, mz);
  g.add(totemBase);
  addCircle(mx, mz, 0.42, Y + 2.45, 'pole', true, true);

  // ---- Baked pale-granite tree curbs for Pep Ventura's paved plane trees ----
  for (const [tx, tz] of PV_TREE_CURB_SPOTS) {
    const earth = box(1.36, 0.02, 1.36, earthM);
    earth.position.set(tx, 0.01, tz);
    g.add(earth);
    for (const s of [-1, 1] as const) {
      const curbX = box(1.62, 0.06, 0.13, concreteM);
      curbX.position.set(tx, 0.03, tz + s * 0.745);
      g.add(curbX);
      const curbZ = box(0.13, 0.06, 1.36, concreteM);
      curbZ.position.set(tx + s * 0.745, 0.03, tz);
      g.add(curbZ);
    }
  }

  shadowed(g, true, true);
  bakeStatic(g, 0, false);

  const mapFaceMat = new THREE.MeshStandardMaterial({
    map: signTexture('Pl. Països Catalans', 'Metro L2 Pep Ventura', '#9b2d8f', { aspect: 0.62 / 1.1 }),
    roughness: 0.55,
  });
  for (const side of [-1, 1] as const) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.1), mapFaceMat);
    face.position.set(mx, 1.48, mz + side * 0.085);
    if (side < 0) face.rotation.y = Math.PI;
    g.add(face);
  }

  g.position.set(0, Y, 0);
  root.add(g);
}
