/*
  Three.js builders for Badalona's inland town-center landmarks in plaza.ts:
  - Baetulo Roman excavation upgrade (Estany del Jardí de Quint Licini garden pool in opus
    signinum, Roman Baths hypocaust brick pilae, geometric opus tessellatum mosaic floor,
    fluted limestone columns with capitals, terracotta Roman amphorae, cantilevered steel-and-
    timber viewing walkway, glass balustrade, info lecterns and steel-and-glass shelter canopy).
  - Plaça de Pompeu Fabra modern civic upgrades (twin slatted-timber & dark-steel shade
    pergolas over the side benches, flush dark-granite dry-deck water-jet ring, concrete
    playground curb, Metro L2 stainless bike hoops and civic Badalona city-map totem).
  - Baked pale-granite tree curbs for both Plaça del Mercat and Plaça de Pompeu Fabra.
*/
import * as THREE from 'three';
import { bakeStatic } from './bake';
import { M, box, cyl, shadowed } from './models';
import { makeShrub } from './foliage';
import { signTexture } from './textures';
import {
  BAETULO_HYPOCAUST,
  BAETULO_PIT,
  BAETULO_POOL,
  POMPEU_EXTRAS,
  POMPEU_PERGOLAS,
  POMPEU_SPLASH_PAD,
  POMPEU_TREE_SPOTS,
} from './plazaLandmarksGeom';
import type { BoxCollider } from './level';

export interface PlazaLandmarkCtx {
  groundY: number;
  romanStoneMat: THREE.Material;
  fountainWaterMat: THREE.Material;
  addBox: (b: Omit<BoxCollider, 'district'>) => void;
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => void;
}

/**
 * Builds the upgraded Roman Baetulo archaeological excavation pit (x -40..-20, z 161..173):
 * Estany del Jardí de Quint Licini pool, Roman Baths hypocaust brick pilae, geometric Roman
 * mosaic, fluted columns with capitals, terracotta amphorae, viewing deck and weather canopy.
 */
export function buildBaetuloSite(root: THREE.Group, ctx: PlazaLandmarkCtx): void {
  const { groundY: Y, romanStoneMat, fountainWaterMat, addBox } = ctx;
  const R = BAETULO_PIT;
  const pitY = Y - 0.6;

  const g = new THREE.Group();
  g.name = 'baetuloArchaeology';

  const darkStoneM = M(0x9a8a70, 0.9);
  const paleStoneM = M(0xd8ccb4, 0.86);
  const opusSigninumM = M(0xb36850, 0.86); // waterproof reddish Roman hydraulic mortar
  const romanBrickM = M(0xb8583e, 0.9);
  const terracottaM = M(0xc46b46, 0.82);
  const steelM = M(0x2d343e, 0.44, 0.55);
  const timberM = M(0x9c744c, 0.84);
  const glassM = M(0x98c8d8, 0.14, 0.2, { transparent: true, opacity: 0.34 });
  const creamTessM = M(0xebe2cc, 0.78);
  const darkTessM = M(0x2a2d33, 0.78);
  const ochreTessM = M(0xd4a450, 0.78);

  // ---- Retaining pit walls on west, east and north ----
  for (const [x0, z0, x1, z1] of [
    [R.x0, R.z0, R.x0 + 0.3, R.z1],
    [R.x1 - 0.3, R.z0, R.x1, R.z1],
    [R.x0, R.z1 - 0.3, R.x1, R.z1],
  ] as const) {
    const w = box(x1 - x0, 0.62, z1 - z0, darkStoneM);
    w.position.set((x0 + x1) / 2, pitY + 0.31, (z0 + z1) / 2);
    g.add(w);
  }

  // ---- Geometric Roman opus tessellatum mosaic floor (SW room, x -37.2..-31.0, z 163.8..167.0) ----
  const mBase = box(6.0, 0.04, 3.0, creamTessM);
  mBase.position.set(-34.1, pitY + 0.02, 165.4);
  g.add(mBase);
  // Crisp dark border frame.
  for (const dz of [-1.32, 1.32]) {
    const b = box(5.6, 0.05, 0.16, darkTessM);
    b.position.set(-34.1, pitY + 0.028, 165.4 + dz);
    g.add(b);
  }
  for (const dx of [-2.72, 2.72]) {
    const b = box(0.16, 0.05, 2.8, darkTessM);
    b.position.set(-34.1 + dx, pitY + 0.028, 165.4);
    g.add(b);
  }
  // Polychrome geometric diamond & square emblemata inside the mosaic border.
  for (let i = 0; i < 4; i++) {
    const mx = -36.05 + i * 1.3;
    const outer = box(0.76, 0.055, 0.76, darkTessM);
    outer.position.set(mx, pitY + 0.032, 165.4);
    outer.rotation.y = Math.PI / 4;
    g.add(outer);
    const inner = box(0.5, 0.06, 0.5, i % 2 === 0 ? opusSigninumM : ochreTessM);
    inner.position.set(mx, pitY + 0.036, 165.4);
    inner.rotation.y = Math.PI / 4;
    g.add(inner);
  }

  // ---- Estany del Jardí de Quint Licini (1st c. AD Roman garden pool in opus signinum) ----
  const P = BAETULO_POOL;
  const pW = P.x1 - P.x0, pD = P.z1 - P.z0;
  const pCx = (P.x0 + P.x1) / 2, pCz = (P.z0 + P.z1) / 2;
  const poolFloor = box(pW, 0.14, pD, opusSigninumM);
  poolFloor.position.set(pCx, pitY + 0.07, pCz);
  g.add(poolFloor);
  for (const [x0, z0, x1, z1] of [
    [P.x0, P.z0, P.x1, P.z0 + 0.34],
    [P.x0, P.z1 - 0.34, P.x1, P.z1],
    [P.x0, P.z0, P.x0 + 0.34, P.z1],
    [P.x1 - 0.34, P.z0, P.x1, P.z1],
  ] as const) {
    const wall = box(x1 - x0, 0.44, z1 - z0, opusSigninumM);
    wall.position.set((x0 + x1) / 2, pitY + 0.22, (z0 + z1) / 2);
    g.add(wall);
    const cope = box(x1 - x0 + 0.06, 0.07, z1 - z0 + 0.06, paleStoneM);
    cope.position.set((x0 + x1) / 2, pitY + 0.47, (z0 + z1) / 2);
    g.add(cope);
  }
  // Curved apse niche detail on the north pool edge.
  const apse = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.8, 0.46, 12, 1, false, -Math.PI / 2, Math.PI),
    paleStoneM,
  );
  apse.position.set(pCx, pitY + 0.23, P.z1 - 0.12);
  g.add(apse);

  // ---- Roman Baths Hypocaust (stacked brick pilae columns, NW room) ----
  const H = BAETULO_HYPOCAUST;
  const hBase = box(H.x1 - H.x0 + 0.4, 0.06, H.z1 - H.z0 + 0.4, opusSigninumM);
  hBase.position.set((H.x0 + H.x1) / 2, pitY + 0.03, (H.z0 + H.z1) / 2);
  g.add(hBase);
  for (let ix = 0; ix < 4; ix++) {
    for (let iz = 0; iz < 3; iz++) {
      const px = H.x0 + 0.45 + ix * 1.35;
      const pz = H.z0 + 0.35 + iz * 0.7;
      const tiers = 3 + ((ix + iz) % 2);
      for (let t = 0; t < tiers; t++) {
        const brick = box(0.32, 0.1, 0.32, romanBrickM);
        brick.position.set(px, pitY + 0.11 + t * 0.12, pz);
        g.add(brick);
      }
    }
  }

  // ---- Carved Roman columns with square plinths, capitals and broken lintel ----
  for (const [cx, cz, ch] of [
    [-28.4, 169.4, 1.85],
    [-25.6, 169.4, 1.35],
    [-23.2, 169.4, 2.2],
  ] as const) {
    const base = box(0.76, 0.22, 0.76, darkStoneM);
    base.position.set(cx, pitY + 0.11, cz);
    g.add(base);
    const torus = cyl(0.32, 0.35, 0.1, paleStoneM, 12);
    torus.position.set(cx, pitY + 0.27, cz);
    g.add(torus);
    const shaft = cyl(0.24, 0.28, ch, paleStoneM, 12);
    shaft.position.set(cx, pitY + 0.32 + ch / 2, cz);
    g.add(shaft);
    if (ch > 1.7) {
      const cap = box(0.66, 0.16, 0.66, paleStoneM);
      cap.position.set(cx, pitY + 0.32 + ch + 0.08, cz);
      g.add(cap);
    }
  }
  // Fallen fluted column drum resting horizontally on the courtyard earth.
  const fallen = cyl(0.25, 0.26, 1.2, paleStoneM, 10);
  fallen.rotation.set(0, 0.45, Math.PI / 2);
  fallen.position.set(-29.6, pitY + 0.24, 168.4);
  g.add(fallen);

  // ---- Terracotta Roman amphorae & dolium storage jar by the courtyard wall ----
  for (const [ax, az, tilt] of [
    [-37.1, 166.8, 0.18],
    [-36.5, 167.0, -0.14],
    [-22.9, 163.8, 0.08],
  ] as const) {
    const belly = cyl(0.16, 0.1, 0.44, terracottaM, 9);
    belly.position.set(ax, pitY + 0.24, az);
    belly.rotation.z = tilt;
    g.add(belly);
    const neck = cyl(0.08, 0.12, 0.2, terracottaM, 8);
    neck.position.set(ax - Math.sin(tilt) * 0.28, pitY + 0.52, az);
    neck.rotation.z = tilt;
    g.add(neck);
  }

  // ---- Mediterranean rosemary/cypress tufts tucked along the north pit wall ----
  for (const [sx, seed] of [[-38.8, 41], [-30.0, 47], [-21.2, 53]] as const) {
    const sh = makeShrub(seed, 0.55, 0.62, 'cypress');
    sh.position.set(sx, pitY + 0.42, 171.9);
    g.add(sh);
  }

  // ---- Sleek steel-and-glass archaeological viewing railing, cantilevered deck lip & lecterns ----
  const deckLip = box(R.x1 - R.x0, 0.12, 0.9, timberM);
  deckLip.position.set((R.x0 + R.x1) / 2, Y - 0.05, R.z0 + 0.45);
  g.add(deckLip);
  const topRail = box(R.x1 - R.x0, 0.055, 0.065, steelM);
  topRail.position.set((R.x0 + R.x1) / 2, Y + 1.02, R.z0 + 0.06);
  g.add(topRail);
  const glassBand = box(R.x1 - R.x0 - 0.2, 0.8, 0.024, glassM);
  glassBand.position.set((R.x0 + R.x1) / 2, Y + 0.54, R.z0 + 0.06);
  g.add(glassBand);
  for (let x = R.x0; x <= R.x1 + 0.01; x += 2.5) {
    const post = box(0.055, 1.02, 0.06, steelM);
    post.position.set(x, Y + 0.51, R.z0 + 0.06);
    g.add(post);
  }
  // Two slanted museum info lecterns mounted along the viewing rail.
  for (const lx of [-34.0, -25.8]) {
    const plate = box(0.86, 0.04, 0.44, steelM);
    plate.position.set(lx, Y + 1.06, R.z0 + 0.18);
    plate.rotation.x = 0.46;
    g.add(plate);
  }
  // Twin vertical mounting brackets bolting the Baetulo sign board onto the viewing rail.
  for (const bx of [-31.3, -28.7]) {
    const bracket = box(0.055, 0.21, 0.055, steelM);
    bracket.position.set(bx, Y + 1.125, R.z0 + 0.08);
    g.add(bracket);
  }

  // ---- Architectural steel-and-glass archaeological shelter canopy over the rear Roman baths ----
  const canX0 = -38.4, canX1 = -21.6, canZ0 = 168.4, canZ1 = 172.5, canY = Y + 2.85;
  for (const px of [canX0 + 0.3, -30.0, canX1 - 0.3]) {
    const col = cyl(0.075, 0.075, canY - pitY, steelM, 8);
    col.position.set(px, (canY + pitY) / 2, canZ1 - 0.25);
    g.add(col);
    const arm = box(0.09, 0.12, canZ1 - canZ0, steelM);
    arm.position.set(px, canY - 0.08, (canZ0 + canZ1) / 2);
    arm.rotation.x = -0.08;
    g.add(arm);
  }
  const beam = box(canX1 - canX0, 0.1, 0.12, steelM);
  beam.position.set((canX0 + canX1) / 2, canY + 0.06, canZ1 - 0.25);
  g.add(beam);
  const canopyRoof = box(canX1 - canX0, 0.04, canZ1 - canZ0, glassM);
  canopyRoof.position.set((canX0 + canX1) / 2, canY + 0.04, (canZ0 + canZ1) / 2);
  canopyRoof.rotation.x = -0.08;
  g.add(canopyRoof);

  // Masonry-textured low Roman house walls (baked into one shared textured mesh).
  const kerb = box(R.x1 - R.x0, 0.62, 0.3, romanStoneMat);
  kerb.position.set((R.x0 + R.x1) / 2, pitY + 0.31, R.z0 + 0.15);
  g.add(kerb);
  for (const [x0, z0, x1, z1] of [
    [-38, 163, -22, 163.4],
    [-38, 163, -37.6, 171],
    [-22.4, 163, -22, 171],
    [-38, 170.6, -22, 171],
    [-30.2, 163, -29.8, 167.5],
    [-38, 167.3, -33, 167.7],
    [-22.9, 167.3, -22, 167.7],
  ] as const) {
    const w = box(x1 - x0, 0.72, z1 - z0, romanStoneMat);
    w.position.set((x0 + x1) / 2, pitY + 0.36, (z0 + z1) / 2);
    g.add(w);
  }

  shadowed(g, true, true);
  glassBand.castShadow = false;
  canopyRoof.castShadow = false;
  bakeStatic(g, 0, false);
  root.add(g);

  // Shimmering shallow water inside the Estany del Jardí de Quint Licini.
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(pW - 0.72, pD - 0.72), fountainWaterMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(pCx, pitY + 0.32, pCz);
  poolWater.userData.dynamic = true;
  root.add(poolWater);

  // Archaeological site sign board.
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.64, 0.06),
    new THREE.MeshStandardMaterial({
      map: signTexture('Baetulo · Ciutat Romana', 'Termes i Jardí de Quint Licini', '#c97b4a', { aspect: 3.8 / 0.64 }),
      roughness: 0.6,
    }),
  );
  sign.position.set(-30, Y + 1.54, R.z0 + 0.08);
  root.add(sign);

  addBox({ x0: R.x0, x1: R.x1, z0: R.z0 - 0.15, z1: R.z0 + 0.25, top: Y + 1.6, kind: 'rail' });
}

/**
 * Builds Plaça de Pompeu Fabra's modern civic upgrades (twin slatted-timber & dark-steel
 * shade pergolas over the side benches, flush dark-granite dry-deck water-jet ring, concrete
 * playground curb, Metro L2 bicycle hoops and city-map totem) plus baked granite tree curbs
 * for both Plaça del Mercat and Plaça de Pompeu Fabra.
 */
export function buildPompeuFabraAndCurbs(
  root: THREE.Group,
  marketTrees: readonly [number, number][],
  ctx: Omit<PlazaLandmarkCtx, 'romanStoneMat' | 'fountainWaterMat'>,
): void {
  const { groundY: Y, addBox, addCircle } = ctx;
  const g = new THREE.Group();
  g.name = 'pompeuFabraCivic';

  const steelM = M(0x2b323c, 0.44, 0.56);
  const timberM = M(0xa97b4c, 0.8);
  const concreteM = M(0xd8d2c4, 0.86);
  const darkGraniteM = M(0x4a5058, 0.84);
  const jetWaterM = M(0x4aa2c6, 0.25, 0.25);
  const chromeM = M(0xc2cad2, 0.3, 0.82);
  const purpleM = M(0x9b2d8f, 0.55); // Metro L2 accent
  const earthM = M(0x7c6248, 0.96);

  // ---- Twin architectural slatted-timber & steel shade pergolas over the side benches ----
  const pergH = 3.15;
  for (const p of POMPEU_PERGOLAS) {
    const w = p.x1 - p.x0;
    const d = p.z1 - p.z0;
    const cx = (p.x0 + p.x1) / 2;
    const cz = (p.z0 + p.z1) / 2;
    const postZs = [p.z0 + 0.2, (p.z0 + p.z1) / 2, p.z1 - 0.2];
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
    // Warm slatted timber sun-louvers running across the top of each pergola.
    for (let z = p.z0 + 0.3; z <= p.z1 - 0.25; z += 0.42) {
      const slat = box(w + 0.26, 0.055, 0.14, timberM);
      slat.position.set(cx, pergH + 0.12, z);
      g.add(slat);
    }
  }

  // ---- Flush dark-granite dry-deck water-jet ring in the open plaza forecourt ----
  const SP = POMPEU_SPLASH_PAD;
  const outerRing = cyl(SP.r, SP.r + 0.06, 0.025, darkGraniteM, 28);
  outerRing.position.set(SP.x, 0.012, SP.z);
  g.add(outerRing);
  const innerDisc = cyl(SP.r - 0.42, SP.r - 0.42, 0.028, concreteM, 24);
  innerDisc.position.set(SP.x, 0.014, SP.z);
  g.add(innerDisc);
  const centerHub = cyl(0.55, 0.55, 0.032, darkGraniteM, 18);
  centerHub.position.set(SP.x, 0.016, SP.z);
  g.add(centerHub);
  // Seven flush bronze-and-water jet nozzles (center + 6 radial).
  const jets: [number, number][] = [[0, 0]];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    jets.push([Math.cos(a) * 1.45, Math.sin(a) * 1.45]);
  }
  for (const [jx, jz] of jets) {
    const nozzle = cyl(0.14, 0.16, 0.036, jetWaterM, 10);
    nozzle.position.set(SP.x + jx, 0.018, SP.z + jz);
    g.add(nozzle);
  }

  // ---- Pale concrete perimeter curb around the soft-rubber playground ----
  const PG = POMPEU_EXTRAS.playground;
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

  // ---- Four stainless bicycle parking hoops beside the Metro L2 stairwell ----
  const hz = POMPEU_EXTRAS.bikeHoopZ;
  for (const hx of POMPEU_EXTRAS.bikeHoops) {
    for (const dz of [-0.34, 0.34]) {
      const leg = cyl(0.025, 0.025, 0.78, chromeM, 6);
      leg.position.set(hx, 0.39, hz + dz);
      g.add(leg);
    }
    const bar = cyl(0.025, 0.025, 0.7, chromeM, 6);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(hx, 0.78, hz);
    g.add(bar);
  }
  addBox({
    x0: POMPEU_EXTRAS.bikeHoops[0] - 0.15,
    x1: POMPEU_EXTRAS.bikeHoops[POMPEU_EXTRAS.bikeHoops.length - 1] + 0.15,
    z0: hz - 0.42,
    z1: hz + 0.42,
    top: Y + 0.82,
    kind: 'bike',
  });

  // ---- Civic Badalona city-map & Metro L2 totem in Plaça de Pompeu Fabra ----
  const { x: mx, z: mz } = POMPEU_EXTRAS.mapTotem;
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

  // ---- Baked pale-granite tree curbs for both Plaça del Mercat and Plaça de Pompeu Fabra ----
  for (const [tx, tz] of [...marketTrees, ...POMPEU_TREE_SPOTS]) {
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

  // Double-sided civic map face on the Pompeu Fabra totem.
  const mapFaceMat = new THREE.MeshStandardMaterial({
    map: signTexture('Pl. Pompeu Fabra', 'Metro L2 · Centre · Baetulo', '#9b2d8f', { aspect: 0.62 / 1.1 }),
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
