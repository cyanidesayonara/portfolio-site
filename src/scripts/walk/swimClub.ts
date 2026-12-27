/*
  Three.js builders for Badalona's seafront swimming & sailing club (Club Natació del Mar),
  the Patí de Vela catamaran & kayak beach yard with wooden launch slipway, and Estació's
  Rodalies R1 totem & bicycle hoops. Static geometry is baked via bakeStatic for minimal
  draw-call overhead.
*/
import * as THREE from 'three';
import { makeShrub } from './foliage';
import { bakeStatic } from './bake';
import { M, box, cyl, shadowed } from './models';
import { signTexture } from './textures';
import { BEACH_BOATS, BOAT_SLIPWAY, ESTACIO_EXTRAS, SWIM_CLUB } from './swimClubGeom';
import type { BoxCollider } from './level';

export interface SwimClubCtx {
  groundY: number;
  sandFloor: (z: number) => number;
  waterMat: THREE.Material;
}

/**
 * Builds Club Natació del Mar on the boardwalk (x 69..85.5, z -19.4..-12.0):
 * a maroon-and-white single-story clubhouse with rooftop solar panels on the west half,
 * paired with a raised limestone solarium terrace and bright turquoise outdoor lap pool
 * (racing lane ropes, starting blocks, chrome ladder, glass balustrade) on the east half.
 */
export function buildSwimClub(
  root: THREE.Group,
  boxes: BoxCollider[],
  ctx: SwimClubCtx,
): void {
  const { groundY, waterMat } = ctx;
  const g = new THREE.Group();
  g.name = 'clubNatacioDelMar';

  const whiteM = M(0xf3f0e8, 0.78);
  const maroonM = M(0x9a3438, 0.8);
  const stoneM = M(0xdfd8c9, 0.86);
  const copingM = M(0xede8dc, 0.76);
  const darkMetalM = M(0x2c3440, 0.42, 0.55);
  const chromeM = M(0xd8dfe6, 0.22, 0.88);
  const solarM = M(0x1b273a, 0.3, 0.45);
  const glassM = M(0x3a647a, 0.14, 0.35);
  const railGlassM = M(0x8bc2d6, 0.12, 0.2, { transparent: true, opacity: 0.38 });
  const tileM = M(0x1cb2c8, 0.35);
  const laneRedM = M(0xd63c32, 0.65);
  const laneWhiteM = M(0xf5f2eb, 0.65);
  const accentBlueM = M(0x2a5aa8, 0.72);
  const woodM = M(0xa97d54, 0.84);

  const { x0, x1, z0, z1, hallX0, height, pool } = SWIM_CLUB;
  const clubW = x1 - hallX0;
  const clubCx = (hallX0 + x1) / 2;
  const clubD = z1 - z0 - 0.4;
  const clubCz = (z0 + z1) / 2;

  // ---- The hall: maroon and white, with a flat white roof ----
  const plinth = box(clubW + 0.12, 0.45, clubD + 0.12, stoneM);
  plinth.position.set(clubCx, 0.225, clubCz);
  g.add(plinth);

  const lowerWall = box(clubW, 1.35, clubD, whiteM);
  lowerWall.position.set(clubCx, 0.45 + 0.675, clubCz);
  g.add(lowerWall);

  const upperWall = box(clubW + 0.04, height - 1.8, clubD + 0.04, maroonM);
  upperWall.position.set(clubCx, 1.8 + (height - 1.8) / 2, clubCz);
  g.add(upperWall);

  const roofFascia = box(clubW + 0.34, 0.24, clubD + 0.34, whiteM);
  roofFascia.position.set(clubCx, height + 0.12, clubCz);
  g.add(roofFascia);

  // The roof itself, and a strip of solar panels along the edge by the pool (matching the ICGC aerial).
  const roof = box(clubW + 0.1, 0.06, clubD + 0.1, whiteM);
  roof.position.set(clubCx, height + 0.26, clubCz);
  g.add(roof);
  for (let i = 0; i < 4; i++) {
    const rack = box(1.5, 0.07, 1.3, solarM), rz = clubCz + (i - 1.5) * 1.6;
    rack.position.set(hallX0 + 1.1, height + 0.52, rz);
    rack.rotation.x = 0.24;
    g.add(rack);
    for (const sx of [-0.6, 0.6]) {
      const leg = box(0.07, 0.3, 0.07, darkMetalM);
      leg.position.set(hallX0 + 1.1 + sx, height + 0.4, rz + 0.4);
      g.add(leg);
    }
  }

  // Promenade-facing (+z) glazed clubhouse front, white shade overhang, and sign board.
  const frontZ = clubCz + clubD / 2;
  const glazing = box(clubW - 1.1, 2.15, 0.08, glassM);
  glazing.position.set(clubCx, 1.42, frontZ + 0.02);
  g.add(glazing);
  for (const mx of [-3, -1.5, 0, 1.5, 3].map((k) => clubCx + k)) {
    const mullion = box(0.08, 2.2, 0.12, darkMetalM);
    mullion.position.set(mx, 1.42, frontZ + 0.04);
    g.add(mullion);
  }
  const awning = box(clubW - 0.5, 0.08, 0.85, accentBlueM);
  awning.position.set(clubCx, 2.75, frontZ + 0.42);
  awning.rotation.x = 0.18;
  g.add(awning);

  // Small terracotta life-ring buoy beside the clubhouse entrance.
  const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.075, 8, 16), M(0xd94832, 0.65));
  buoy.position.set(x1 - 0.34, 1.65, frontZ + 0.1);
  g.add(buoy);

  // Seaward-facing (-z) club windows looking onto the beach.
  const seaZ = clubCz - clubD / 2;
  const seaGlass = box(clubW - 1.4, 1.3, 0.08, glassM);
  seaGlass.position.set(clubCx, 1.95, seaZ - 0.02);
  g.add(seaGlass);

  // ---- The raised limestone terrace + outdoor turquoise lap pool ----
  const deckX1 = hallX0;
  const deckH = 0.38;

  // Four deck surrounds around the recessed pool basin so the water sits cleanly inside.
  const poolW = pool.x1 - pool.x0;
  const poolD = pool.z1 - pool.z0;
  const poolCx = (pool.x0 + pool.x1) / 2;
  const poolCz = (pool.z0 + pool.z1) / 2;

  const addSlab = (ax0: number, ax1: number, az0: number, az1: number, h: number, mat: THREE.Material) => {
    const m = box(ax1 - ax0, h, az1 - az0, mat);
    m.position.set((ax0 + ax1) / 2, h / 2, (az0 + az1) / 2);
    g.add(m);
  };
  addSlab(x0, pool.x0, z0, z1, deckH, stoneM);
  addSlab(pool.x1, deckX1, z0, z1, deckH, stoneM);
  addSlab(pool.x0, pool.x1, z0, pool.z0, deckH, stoneM);
  addSlab(pool.x0, pool.x1, pool.z1, z1, deckH, stoneM);

  // Pale mosaic pool coping rim.
  const rimH = 0.04;
  const rimT = 0.24;
  for (const [rx0, rx1, rz0, rz1] of [
    [pool.x0 - rimT, pool.x1 + rimT, pool.z0 - rimT, pool.z0],
    [pool.x0 - rimT, pool.x1 + rimT, pool.z1, pool.z1 + rimT],
    [pool.x0 - rimT, pool.x0, pool.z0, pool.z1],
    [pool.x1, pool.x1 + rimT, pool.z0, pool.z1],
  ] as const) {
    const rim = box(rx1 - rx0, rimH, rz1 - rz0, copingM);
    rim.position.set((rx0 + rx1) / 2, deckH + rimH / 2, (rz0 + rz1) / 2);
    g.add(rim);
  }

  // Turquoise tiled pool basin floor + subtle lane markings on the bottom.
  const basin = box(poolW, 0.14, poolD, tileM);
  basin.position.set(poolCx, 0.07, poolCz);
  g.add(basin);

  // Three floating red-and-white racing lane ropes along the length of the pool.
  const waterY = deckH - 0.05;
  for (let lane = 1; lane <= 3; lane++) {
    const lz = pool.z0 + (poolD * lane) / 4;
    const segs = 12;
    const segLen = (poolW - 0.3) / segs;
    for (let s = 0; s < segs; s++) {
      const fx = pool.x0 + 0.15 + (s + 0.5) * segLen;
      const floater = box(segLen * 0.88, 0.07, 0.07, s % 2 === 0 ? laneRedM : laneWhiteM);
      floater.position.set(fx, waterY + 0.02, lz);
      g.add(floater);
    }
  }

  // Four white starting blocks on the clubhouse end of the pool.
  for (let b = 0; b < 4; b++) {
    const bz = pool.z0 + (poolD * (b + 0.5)) / 4;
    const ped = box(0.32, 0.36, 0.32, darkMetalM);
    ped.position.set(pool.x1 + 0.28, deckH + 0.18, bz);
    g.add(ped);
    const top = box(0.42, 0.07, 0.42, whiteM);
    top.position.set(pool.x1 + 0.24, deckH + 0.38, bz);
    top.rotation.z = 0.14;
    g.add(top);
  }

  // Chrome entry ladder on the promenade-side pool corner.
  for (const dx of [-0.22, 0.22]) {
    const rail = cyl(0.022, 0.022, 0.72, chromeM, 6);
    rail.position.set(pool.x0 + 0.8 + dx, deckH + 0.34, pool.z1 + 0.18);
    g.add(rail);
  }

  // Two tidy white timber-and-canvas beach loungers along the seaward solarium edge.
  for (const lx of [pool.x0 + 1.8, pool.x0 + 5.6]) {
    const base = box(1.85, 0.22, 0.64, woodM);
    base.position.set(lx, deckH + 0.11, z0 + 0.58);
    g.add(base);
    const pad = box(1.8, 0.07, 0.58, whiteM);
    pad.position.set(lx, deckH + 0.25, z0 + 0.58);
    g.add(pad);
    const back = box(0.55, 0.07, 0.58, whiteM);
    back.position.set(lx - 0.62, deckH + 0.42, z0 + 0.58);
    back.rotation.z = -0.52;
    g.add(back);
  }

  // Low dark-slate safety balustrade with glass panels around the three open pool-deck sides.
  const railH = 1.05;
  const addFenceSpan = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const midX = (ax + bx) / 2, midZ = (az + bz) / 2;
    const ry = -Math.atan2(bz - az, bx - ax);
    const topBar = box(len, 0.05, 0.05, darkMetalM);
    topBar.position.set(midX, deckH + railH, midZ);
    topBar.rotation.y = ry;
    g.add(topBar);
    const glass = box(len - 0.08, railH - 0.18, 0.025, railGlassM);
    glass.position.set(midX, deckH + railH * 0.5, midZ);
    glass.rotation.y = ry;
    g.add(glass);
    const posts = Math.max(2, Math.round(len / 2.2) + 1);
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1);
      const p = box(0.055, railH, 0.055, darkMetalM);
      p.position.set(ax + (bx - ax) * t, deckH + railH / 2, az + (bz - az) * t);
      g.add(p);
    }
  };
  addFenceSpan(deckX1 - 0.08, z1 - 0.08, x0 + 0.08, z1 - 0.08);
  addFenceSpan(x0 + 0.08, z1 - 0.08, x0 + 0.08, z0 + 0.08);
  addFenceSpan(x0 + 0.08, z0 + 0.08, deckX1 - 0.08, z0 + 0.08);

  shadowed(g, true, true);
  bakeStatic(g, 0, false);

  // Shimmering pool water surface (kept unbaked so shared waterMat stays intact).
  const water = new THREE.Mesh(new THREE.PlaneGeometry(poolW - 0.04, poolD - 0.04), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(poolCx, waterY, poolCz);
  g.add(water);

  // Crisp sign board on the promenade face (kept unbaked for its unique canvas signTexture).
  const signW = 4.8, signH = 0.64;
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(signW, signH, 0.08),
    new THREE.MeshStandardMaterial({
      map: signTexture('Club Natació del Mar', 'Piscina · Natació · Vela', '#9a3438', { aspect: signW / signH }),
      roughness: 0.58,
    }),
  );
  sign.position.set(clubCx, height - 0.52, frontZ + 0.08);
  g.add(sign);

  g.position.set(0, groundY, 0);
  root.add(g);

  // Single solid collider matching the visual footprint.
  boxes.push({
    x0,
    x1,
    z0,
    z1,
    top: groundY + height,
    kind: 'building',
  });
}

/**
 * Builds Badalona's beach Patí de Vela catamaran & kayak yard and its wooden boat-launch
 * slipway on the dry sand (x 83..107, z -39.5..-22.2), baked into minimal draw calls.
 */
export function buildBeachBoatYard(
  root: THREE.Group,
  boxes: BoxCollider[],
  sandFloor: (z: number) => number,
): void {
  const g = new THREE.Group();
  g.name = 'patiDeVelaYard';

  const plankM = M(0xb4966e, 0.88);
  const skidM = M(0x8a6d4b, 0.9);
  const hullWhiteM = M(0xf5f2ea, 0.42);
  const deckWoodM = M(0xc78f4e, 0.65);
  const aluM = M(0xc8cfd6, 0.35, 0.72);
  const sailClothM = M(0xf8f5ee, 0.75);

  // Wooden boat-launch slipway following the beach slope out toward the water.
  const slipW = BOAT_SLIPWAY.x1 - BOAT_SLIPWAY.x0;
  const slipCx = (BOAT_SLIPWAY.x0 + BOAT_SLIPWAY.x1) / 2;
  const steps = 11;
  const dz = (BOAT_SLIPWAY.z0 - BOAT_SLIPWAY.z1) / steps;
  for (let i = 0; i < steps; i++) {
    const za = BOAT_SLIPWAY.z0 - i * dz;
    const zb = za - dz;
    const zm = (za + zb) / 2;
    const ym = sandFloor(zm) + 0.04;
    const slope = Math.atan((sandFloor(za) - sandFloor(zb)) / dz);
    const plank = box(slipW, 0.06, dz - 0.06, plankM);
    plank.position.set(slipCx, ym, zm);
    plank.rotation.x = -slope;
    plank.receiveShadow = true;
    g.add(plank);
  }
  for (const sx of [BOAT_SLIPWAY.x0 + 0.14, BOAT_SLIPWAY.x1 - 0.14]) {
    const len = BOAT_SLIPWAY.z0 - BOAT_SLIPWAY.z1;
    const zm = (BOAT_SLIPWAY.z0 + BOAT_SLIPWAY.z1) / 2;
    const slope = Math.atan((sandFloor(BOAT_SLIPWAY.z0) - sandFloor(BOAT_SLIPWAY.z1)) / len);
    const rail = box(0.11, 0.09, len, skidM);
    rail.position.set(sx, sandFloor(zm) + 0.06, zm);
    rail.rotation.x = -slope;
    g.add(rail);
  }

  // Patins de vela (Catalan twin-hull beach catamarans) and colorful sea kayaks.
  for (const b of BEACH_BOATS) {
    const boat = new THREE.Group();
    const y = sandFloor(b.z);
    const slope = -Math.atan((sandFloor(b.z + 1.0) - sandFloor(b.z - 1.0)) / 2.0);
    boat.position.set(b.x, y, b.z);
    boat.rotation.set(slope, b.ry, 0);

    const stripeM = M(b.accent, 0.65);

    if (b.kind === 'pati') {
      // Twin narrow hulls (length 4.3 m, spaced 1.45 m apart) resting on two sand rollers.
      for (const rz of [-1.2, 1.1]) {
        const roller = cyl(0.06, 0.06, 1.9, skidM, 7);
        roller.rotation.z = Math.PI / 2;
        roller.position.set(0, 0.06, rz);
        boat.add(roller);
      }
      for (const hx of [-0.72, 0.72]) {
        const hull = box(0.22, 0.34, 4.1, hullWhiteM);
        hull.position.set(hx, 0.28, 0);
        boat.add(hull);
        const bow = box(0.18, 0.28, 0.55, stripeM);
        bow.position.set(hx, 0.28, -2.18);
        boat.add(bow);
        const cap = box(0.24, 0.04, 4.15, deckWoodM);
        cap.position.set(hx, 0.46, 0);
        boat.add(cap);
      }
      // Five characteristic slatted wooden benches (bancades) bridging the twin hulls.
      for (const bz of [-1.25, -0.6, 0.05, 0.7, 1.35]) {
        const bench = box(1.52, 0.05, 0.24, deckWoodM);
        bench.position.set(0, 0.47, bz);
        boat.add(bench);
      }
      // Aluminum mast stepped upright with furled sail bundle tied along the deck.
      const mast = cyl(0.028, 0.036, 4.4, aluM, 7);
      mast.position.set(0, 2.65, -0.45);
      boat.add(mast);
      const furled = cyl(0.065, 0.055, 3.1, sailClothM, 7);
      furled.rotation.x = Math.PI / 2;
      furled.position.set(0.14, 0.56, 0.2);
      boat.add(furled);
      const sailBand = cyl(0.072, 0.072, 0.42, stripeM, 7);
      sailBand.rotation.x = Math.PI / 2;
      sailBand.position.set(0.14, 0.56, -0.45);
      boat.add(sailBand);

      boxes.push({
        x0: b.x - 0.9,
        x1: b.x + 0.9,
        z0: b.z - 2.25,
        z1: b.z + 2.1,
        top: y + 0.65,
        kind: 'boat',
      });
    } else {
      // Colorful plastic sea kayak resting slightly tilted on the sand with a paddle beside it.
      const body = box(0.62, 0.24, 3.1, stripeM);
      body.position.set(0, 0.14, 0);
      boat.add(body);
      const cockpit = box(0.42, 0.08, 0.78, M(0x252b33, 0.7));
      cockpit.position.set(0, 0.26, 0.05);
      boat.add(cockpit);
      const nose = box(0.32, 0.18, 0.5, hullWhiteM);
      nose.position.set(0, 0.13, -1.72);
      boat.add(nose);
      const stern = box(0.32, 0.18, 0.45, hullWhiteM);
      stern.position.set(0, 0.13, 1.7);
      boat.add(stern);
      // Paddle laid across the kayak.
      const paddle = cyl(0.016, 0.016, 1.9, aluM, 6);
      paddle.rotation.x = Math.PI / 2;
      paddle.rotation.z = 0.22;
      paddle.position.set(0.1, 0.3, 0.15);
      boat.add(paddle);

      boxes.push({
        x0: b.x - 0.42,
        x1: b.x + 0.42,
        z0: b.z - 1.85,
        z1: b.z + 1.85,
        top: y + 0.36,
        kind: 'boat',
      });
    }
    g.add(boat);
  }

  shadowed(g, true, true);
  bakeStatic(g, 0, false);
  root.add(g);
}

/**
 * Builds Estació de Badalona's forecourt: the Rodalies R1 totem, bicycle hoops, the gate to the platforms,
 * and the paving and planters in front.
 */
export function buildEstacioExtras(
  root: THREE.Group,
  boxes: BoxCollider[],
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => void,
  groundY: number,
): void {
  const g = new THREE.Group();
  g.name = 'estacioExtras';

  const darkM = M(0x252b34, 0.45, 0.55);
  const redM = M(0xe5302a, 0.5);
  const steelM = M(0xbcc4cc, 0.3, 0.8);

  // Rodalies R1 totem in front of the gate to the platforms.
  const { x: tx, z: tz } = ESTACIO_EXTRAS.totem;
  const post = box(0.54, 2.65, 0.14, darkM);
  post.position.set(tx, 1.325, tz);
  g.add(post);
  const cap = box(0.56, 0.36, 0.16, redM);
  cap.position.set(tx, 2.52, tz);
  g.add(cap);
  const base = box(0.68, 0.12, 0.26, darkM);
  base.position.set(tx, 0.06, tz);
  g.add(base);
  addCircle(tx, tz, 0.34, groundY + 2.7, 'pole', true, true);

  // Four inverted-U stainless bicycle hoops along the railing over the road to the beach.
  const { x: hx, z: hzs } = ESTACIO_EXTRAS.hoops;
  for (const hz of hzs) {
    for (const dx of [-0.34, 0.34]) {
      const leg = cyl(0.025, 0.025, 0.78, steelM, 6);
      leg.position.set(hx + dx, 0.39, hz);
      g.add(leg);
    }
    const bar = cyl(0.025, 0.025, 0.7, steelM, 6);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(hx, 0.78, hz);
    g.add(bar);
  }
  boxes.push({ x0: hx - 0.4, x1: hx + 0.4, z0: hzs[0] - 0.12, z1: hzs[hzs.length - 1] + 0.12, top: groundY + 0.82, kind: 'bike' });

  // The gate to the platforms: a dark steel portal with a row of ticket barriers under it.
  {
    const { x0, x1, z } = ESTACIO_EXTRAS.gate, w = x1 - x0, cx = (x0 + x1) / 2;
    const add = (o: THREE.Mesh, x: number, y: number, oz: number = z) => { o.position.set(x, y, oz); g.add(o); };
    for (const x of [x0 + 0.18, x1 - 0.18]) add(box(0.36, 2.9, 0.42, darkM), x, 1.45);
    add(box(w, 0.4, 0.56, darkM), cx, 2.9);
    add(box(w - 0.8, 0.05, 0.4, M(0xf4efe0, 0.4, 0, { emissive: 0xfff2d2, emissiveIntensity: 0.5 })), cx, 2.68);
    for (let i = 0; i <= 4; i++) {
      const x = x0 + 0.55 + ((w - 1.1) * i) / 4;
      add(box(0.2, 1, 0.8, steelM), x, 0.5, z + 0.12);
      add(box(0.16, 0.05, 0.3, i % 2 ? redM : M(0x3f9a56, 0.5)), x, 1.03, z + 0.36);
      if (i < 4) for (const s of [0, 1]) add(box((w - 1.1) / 8 - 0.13, 0.6, 0.02, M(0x9fb8bd, 0.2)), x + ((w - 1.1) / 4) * (s ? 0.72 : 0.28), 0.62);
    }
    boxes.push({ x0, x1, z0: z - 0.3, z1: z + 0.54, top: groundY + 3.1, kind: 'wall' });
  }
  // Patches of brick-red paving, and two box planters.
  for (const [x0, x1] of ESTACIO_EXTRAS.brick) {
    const [z0, z1] = ESTACIO_EXTRAS.brickZ, slab = box(x1 - x0, 0.016, z1 - z0, M(0xa3624e, 0.92));
    slab.position.set((x0 + x1) / 2, 0.002, (z0 + z1) / 2);
    g.add(slab);
  }
  for (const [i, { x, z }] of ESTACIO_EXTRAS.planters.entries()) {
    const pot = box(1, 0.7, 1, M(0x5a5c5e, 0.8)), bush = makeShrub(i + 5, 0.55, 0.75);
    pot.position.set(x, 0.35, z);
    bush.position.set(x, 1.05, z);
    g.add(pot, bush);
    boxes.push({ x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5, top: groundY + 1.1, kind: 'planter' });
  }

  shadowed(g, true, true);
  bakeStatic(g, 0, false);

  // Crisp timetable/line face on both sides of the Rodalies totem.
  const faceMat = new THREE.MeshStandardMaterial({
    map: signTexture('R1 · Badalona', 'Barcelona · Mataró', '#e5302a', { aspect: 0.48 / 1.15 }),
    roughness: 0.55,
  });
  for (const side of [-1, 1] as const) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1.1), faceMat);
    face.position.set(tx, 1.65, tz + side * 0.075);
    if (side < 0) face.rotation.y = Math.PI;
    g.add(face);
  }

  g.position.set(0, groundY, 0);
  root.add(g);
}
