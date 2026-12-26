/*
  Three.js builders for Badalona's La Rambla heritage landmarks and café shade pergolas:
  - Monument a Roca i Pi (1894, architect Joan Baptista Pons i Traval, sculptor Torquat Tasso):
    granite flowerbed curb, stepped Montjuïc limestone pedestal with bronze inscription plaque
    ("Badalona a Roca i Pi · 1894"), and sculpted patinated-bronze statue group of Roca i Pi
    in 19th-century frock coat flanked by two children, facing the sea (-z).
  - Nens saltant (Josep Campeny): two bronze boys at leapfrog on a bracket of rusty steel.
  - White metal-and-canvas Catalan Rambla café shade pergolas with low side timber planters
    and café tables/chairs.
  Static geometry is baked via bakeStatic and tagged with userData.owner = 'rambla'.
*/
import * as THREE from 'three';
import { bakeStatic } from './bake';
import { M, box, cyl, shadowed, sphere, makeBench, makeCafeSet, cafeChairs } from './models';
import { makeShrub } from './foliage';
import { signTexture } from './textures';
import { limb } from './dimoni';
import { LEAPFROG, PERGOLA_SIZE, RAMBLA_PERGOLAS, ROCA_I_PI } from './ramblaHeritageGeom';
import type { BoxCollider } from './level';

export interface RamblaHeritageCtx {
  groundY: number;
  place: (o: THREE.Object3D, x: number, y: number, z: number, ry?: number) => void;
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => void;
}

/**
 * Nens saltant: Josep Campeny's two bronze boys playing leapfrog, up on a plate of rusty steel that
 * hangs off a single upright by the railway fence. The jumper faces inland (+z), over the Rambla.
 */
export function buildLeapfrog(root: THREE.Group, boxes: BoxCollider[], ctx: RamblaHeritageCtx): void {
  const { x, z, plateY } = LEAPFROG;
  const g = new THREE.Group();
  g.name = 'nensSaltant';
  g.userData.owner = 'rambla';
  const rust = M(0x6b3a26, 0.92, 0.15), bronze = M(0x3f4640, 0.42, 0.55), dark = M(0x2f3631, 0.5, 0.5);
  const put = <T extends THREE.Object3D>(o: T, px: number, py: number, pz: number) => { o.position.set(px, py, pz); g.add(o); return o; };
  put(box(1.0, plateY, 0.16, rust), 0.45, plateY / 2, 0);
  put(box(1.95, 0.07, 1.25, rust), 0, plateY + 0.035, 0);

  const boys = new THREE.Group();
  const add = (o: THREE.Object3D, px = 0, py = 0, pz = 0) => { o.position.set(px, py, pz); boys.add(o); return o; };
  add(cyl(0.34, 0.38, 0.05, dark, 16), 0.02, 0.025, 0);
  add(cyl(0.1, 0.14, 0.36, dark, 8), 0.14, 0.2, 0); // the basket he leans on
  // The boy bent double: legs, back, head down toward +x, hands on his knees.
  for (const k of [-1, 1]) {
    add(limb([[-0.14, 0.05, k * 0.09], [-0.06, 0.32, k * 0.1], [-0.18, 0.62, k * 0.08]], [0.055, 0.07, 0.1], bronze, 9, 10));
    add(box(0.17, 0.06, 0.08, bronze), -0.1, 0.07, k * 0.09);
    add(limb([[0.2, 0.62, k * 0.13], [0.12, 0.44, k * 0.16], [0, 0.36, k * 0.12]], [0.055, 0.045, 0.04], bronze, 8, 8));
  }
  add(limb([[-0.22, 0.62, 0], [0, 0.72, 0], [0.24, 0.62, 0]], [0.13, 0.15, 0.12], bronze, 11, 10));
  add(sphere(0.105, bronze, 11, 9), 0.34, 0.54, 0.02);
  // The jumper: hands planted on that back, legs flung wide.
  for (const k of [-1, 1]) {
    add(limb([[k * 0.13, 1.3, 0.08], [k * 0.12, 1.04, 0.13], [k * 0.06, 0.8, 0.06]], [0.058, 0.046, 0.042], bronze, 8, 10));
    add(limb([[k * 0.07, 1.0, -0.14], [k * 0.34, 0.95, -0.06], [k * 0.52, 0.74, -0.14], [k * 0.64, 0.64, -0.2]], [0.1, 0.082, 0.055, 0.04], bronze, 9, 12));
    add(box(0.17, 0.05, 0.08, bronze), k * 0.68, 0.61, -0.2).rotation.z = k * -0.5;
  }
  add(limb([[0, 0.98, -0.16], [0, 1.18, -0.04], [0, 1.36, 0.08]], [0.13, 0.13, 0.12], bronze, 11, 10));
  add(cyl(0.055, 0.07, 0.16, bronze, 9), 0, 1.39, 0.1).rotation.x = 0.35;
  add(sphere(0.115, bronze, 12, 10), 0, 1.51, 0.14);
  add(sphere(0.118, dark, 10, 8), 0, 1.545, 0.115);
  put(boys, -0.05, plateY + 0.07, 0);

  shadowed(g, true, true);
  bakeStatic(g, 0, false);
  ctx.place(g, x, ctx.groundY, z);
  boxes.push({ x0: x - 0.05, x1: x + 0.95, z0: z - 0.1, z1: z + 0.1, top: ctx.groundY + plateY, kind: 'statue' });
}

/**
 * Builds the 1894 Monument a Roca i Pi at (x -46, z 26.2) on La Rambla, flanked by two
 * cast-iron and wood Rambla benches facing inward.
 */
export function buildRocaIPiMonument(
  root: THREE.Group,
  boxes: BoxCollider[],
  ctx: RamblaHeritageCtx,
): void {
  const { groundY, place } = ctx;
  const { x, z, curbHalf, benches } = ROCA_I_PI;

  const g = new THREE.Group();
  g.name = 'monumentRocaIPi';
  g.userData.owner = 'rambla';

  const curbM = M(0xd6d0c2, 0.86);
  const earthM = M(0x6e553d, 0.96);
  const stoneM = M(0xe3d9c6, 0.84);
  const darkStoneM = M(0xc8beaa, 0.88);
  const bronzeM = M(0x3a463c, 0.42, 0.58); // patinated Mediterranean bronze
  const darkBronzeM = M(0x28322b, 0.46, 0.62);
  const ironM = M(0x232930, 0.48, 0.55);

  // ---- Low granite flowerbed curb & dark soil surround ----
  const outer = curbHalf * 2;
  const inner = outer - 0.34;
  const earth = box(inner, 0.08, inner, earthM);
  earth.position.set(0, 0.04, 0);
  g.add(earth);
  for (const s of [-1, 1] as const) {
    const cx = box(outer, 0.16, 0.17, curbM);
    cx.position.set(0, 0.08, s * (curbHalf - 0.085));
    g.add(cx);
    const cz = box(0.17, 0.16, inner, curbM);
    cz.position.set(s * (curbHalf - 0.085), 0.08, 0);
    g.add(cz);
  }
  // Four corner flower shrubs inside the planted border.
  for (const [sx, sz, seed] of [
    [-0.82, -0.82, 11],
    [0.82, -0.82, 19],
    [-0.82, 0.82, 27],
    [0.82, 0.82, 35],
  ] as const) {
    const sh = makeShrub(seed, 0.34, 0.28, 'leaves');
    sh.position.set(sx, 0.2, sz);
    g.add(sh);
  }

  // ---- Three-stepped limestone base + tall rectangular pedestal ----
  const step1 = box(1.56, 0.22, 1.56, darkStoneM);
  step1.position.set(0, 0.11, 0);
  g.add(step1);
  const step2 = box(1.32, 0.22, 1.32, stoneM);
  step2.position.set(0, 0.33, 0);
  g.add(step2);
  const plinthFoot = box(1.1, 0.24, 1.1, darkStoneM);
  plinthFoot.position.set(0, 0.56, 0);
  g.add(plinthFoot);

  const shaft = box(0.92, 1.52, 0.92, stoneM);
  shaft.position.set(0, 0.68 + 0.76, 0);
  g.add(shaft);
  // Moulded stone cornice cap & sculpted bronze base slab.
  const cap1 = box(1.08, 0.14, 1.08, darkStoneM);
  cap1.position.set(0, 2.27, 0);
  g.add(cap1);
  const cap2 = box(1.16, 0.12, 1.16, stoneM);
  cap2.position.set(0, 2.4, 0);
  g.add(cap2);
  const bronzePlinth = box(0.88, 0.14, 0.88, darkBronzeM);
  bronzePlinth.position.set(0, 2.53, 0);
  g.add(bronzePlinth);

  // ---- Patinated-bronze statue group (facing the sea, -z) ----
  const baseY = 2.6;
  // Central standing figure of Vicenç de Roca i Pi in 19th-century frock coat.
  const coatLower = cyl(0.19, 0.25, 0.76, bronzeM, 10);
  coatLower.position.set(0, baseY + 0.38, 0.02);
  g.add(coatLower);
  const torso = cyl(0.21, 0.18, 0.56, bronzeM, 10);
  torso.position.set(0, baseY + 1.02, 0.02);
  g.add(torso);
  const shoulders = box(0.5, 0.18, 0.24, bronzeM);
  shoulders.position.set(0, baseY + 1.24, 0.02);
  g.add(shoulders);
  // Draped cloak fold along the back.
  const cloak = box(0.38, 0.92, 0.12, darkBronzeM);
  cloak.position.set(0, baseY + 0.78, 0.14);
  cloak.rotation.x = 0.08;
  g.add(cloak);
  const head = sphere(0.13, bronzeM, 10, 8);
  head.position.set(0, baseY + 1.48, 0.0);
  g.add(head);
  // Extended protective arms gesturing toward the two children.
  const armL = cyl(0.055, 0.065, 0.46, bronzeM, 7);
  armL.position.set(-0.27, baseY + 1.02, -0.06);
  armL.rotation.set(0.32, 0, -0.36);
  g.add(armL);
  const armR = cyl(0.055, 0.065, 0.44, bronzeM, 7);
  armR.position.set(0.27, baseY + 1.0, -0.04);
  armR.rotation.set(0.24, 0, 0.4);
  g.add(armR);

  // Standing boy on Roca i Pi's left (+x when facing -z).
  const boyBody = cyl(0.1, 0.13, 0.64, darkBronzeM, 8);
  boyBody.position.set(0.28, baseY + 0.32, -0.08);
  g.add(boyBody);
  const boyHead = sphere(0.085, darkBronzeM, 8, 6);
  boyHead.position.set(0.28, baseY + 0.72, -0.08);
  g.add(boyHead);

  // Kneeling girl on Roca i Pi's right (-x when facing -z).
  const girlBody = cyl(0.095, 0.14, 0.46, darkBronzeM, 8);
  girlBody.position.set(-0.28, baseY + 0.23, -0.1);
  g.add(girlBody);
  const girlHead = sphere(0.08, darkBronzeM, 8, 6);
  girlHead.position.set(-0.26, baseY + 0.54, -0.1);
  g.add(girlHead);

  // Low angled municipal heritage lectern standing at the seaward curb (-z).
  const lecternPost = cyl(0.032, 0.036, 0.86, ironM, 7);
  lecternPost.position.set(0, 0.43, -curbHalf - 0.18);
  g.add(lecternPost);
  const lecternPlate = box(0.46, 0.03, 0.3, ironM);
  lecternPlate.position.set(0, 0.88, -curbHalf - 0.18);
  lecternPlate.rotation.x = 0.52;
  g.add(lecternPlate);

  shadowed(g, true, true);
  bakeStatic(g, 0, false);

  // Crisp bronze inscription plaque on the seaward pedestal face (kept unbaked for unique canvas texture).
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.44, 0.04),
    new THREE.MeshStandardMaterial({
      map: signTexture('Badalona a Roca i Pi', '1894', '#3a463c', {
        bg: '#2f3a31',
        fg: '#e8dcc0',
        aspect: 0.72 / 0.44,
      }),
      roughness: 0.48,
      metalness: 0.35,
    }),
  );
  plaque.position.set(0, 1.48, -0.47);
  plaque.rotation.y = Math.PI;
  g.add(plaque);

  g.position.set(x, groundY, z);
  root.add(g);

  // Solid collider covering the granite curb & monument plinth.
  boxes.push({
    x0: x - curbHalf,
    x1: x + curbHalf,
    z0: z - curbHalf - 0.24,
    z1: z + curbHalf,
    top: groundY + 4.2,
    kind: 'monument',
  });

  // Flanking benches facing inward toward the monument.
  for (const b of benches) {
    place(makeBench(), b.x, groundY, b.z, b.ry);
    boxes.push({
      x0: b.x - 0.38,
      x1: b.x + 0.38,
      z0: b.z - 0.92,
      z1: b.z + 0.92,
      top: groundY + 0.5,
      kind: 'bench',
    });
  }
}

/**
 * Builds Badalona's white metal-and-canvas Rambla café shade pergolas with low side timber
 * planter boxes and café tables/chairs underneath.
 */
export function buildRamblaPergolas(
  root: THREE.Group,
  boxes: BoxCollider[],
  ctx: RamblaHeritageCtx,
): void {
  const { groundY, addCircle } = ctx;
  const g = new THREE.Group();
  g.name = 'ramblaCafePergolas';
  g.userData.owner = 'rambla';

  const frameM = M(0x2c333c, 0.45, 0.52);
  const canvasM = M(0xf6f3ea, 0.82);
  const valanceM = M(0xeae4d6, 0.85);
  const woodM = M(0x8d633e, 0.85);
  const leafM = M(0x46733f, 0.88);
  const { w, d, h } = PERGOLA_SIZE;

  for (const [idx, p] of RAMBLA_PERGOLAS.entries()) {
    const hw = w / 2, hd = d / 2;
    // Four slim dark-iron corner posts.
    for (const sx of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        const px = p.x + sx * (hw - 0.08);
        const pz = p.z + sz * (hd - 0.08);
        const post = box(0.08, h, 0.08, frameM);
        post.position.set(px, h / 2, pz);
        g.add(post);
        addCircle(px, pz, 0.08, groundY + h, 'pole', true, false);
      }
    }
    // Perimeter beams & cross-rafters.
    for (const sz of [-1, 1] as const) {
      const beam = box(w, 0.08, 0.08, frameM);
      beam.position.set(p.x, h - 0.04, p.z + sz * (hd - 0.08));
      g.add(beam);
    }
    for (const sx of [-1, 1] as const) {
      const sideBeam = box(0.08, 0.08, d, frameM);
      sideBeam.position.set(p.x + sx * (hw - 0.08), h - 0.04, p.z);
      g.add(sideBeam);
    }
    // Crisp white gently pitched canvas canopy + scalloped perimeter valance.
    const canopy = box(w + 0.16, 0.06, d + 0.16, canvasM);
    canopy.position.set(p.x, h + 0.05, p.z);
    canopy.rotation.x = 0.05;
    g.add(canopy);
    for (const sz of [-1, 1] as const) {
      const val = box(w + 0.16, 0.2, 0.03, valanceM);
      val.position.set(p.x, h - 0.08, p.z + sz * (hd + 0.06));
      g.add(val);
      const stripe = box(w + 0.17, 0.045, 0.036, M(p.accent, 0.72));
      stripe.position.set(p.x, h - 0.16, p.z + sz * (hd + 0.06));
      g.add(stripe);
    }

    // Low timber-and-greenery planter boxes framing the two narrow ends (-x and +x).
    for (const sx of [-1, 1] as const) {
      const bx = p.x + sx * (hw - 0.22);
      const planter = box(0.34, 0.44, d - 0.36, woodM);
      planter.position.set(bx, 0.22, p.z);
      g.add(planter);
      const hedge = box(0.28, 0.34, d - 0.46, leafM);
      hedge.position.set(bx, 0.56, p.z);
      g.add(hedge);
      boxes.push({
        x0: bx - 0.2,
        x1: bx + 0.2,
        z0: p.z - (hd - 0.14),
        z1: p.z + (hd - 0.14),
        top: groundY + 0.72,
        kind: 'planter',
      });
    }

    // Two umbrella-free café table sets neatly arranged under each roofed pergola
    // (strip pole & parasol per makeCafeSet contract; deterministic chair angle, zero r()).
    for (const [ti, dx] of ([-0.85, 0.85] as const).entries()) {
      const tx = p.x + dx;
      const chairRy = (idx * 1.1 + ti * 1.7) % Math.PI;
      const set = makeCafeSet(p.accent);
      for (const extra of set.children.slice(-2)) set.remove(extra);
      set.position.set(tx, 0, p.z);
      set.rotation.y = chairRy;
      g.add(set);
      addCircle(tx, p.z, 0.46, groundY + 0.8, 'table', false, false);
      for (const [cx, cz] of cafeChairs(tx, p.z, chairRy)) {
        addCircle(cx, cz, 0.24, groundY + 0.87, 'chair', false, false);
      }
    }
  }

  shadowed(g, true, true);
  bakeStatic(g, 0, false);
  g.position.set(0, groundY, 0);
  root.add(g);
}
