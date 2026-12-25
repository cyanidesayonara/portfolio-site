/*
  The FUR-GONETA: a mobile dog grooming van built as a giant shaggy Catalan sheepdog
  (gos d'atura) on wheels, half washed silver-cream and half muddy brown with suds where
  the wash stops. Parked beside the Rambla dog park.

  Sleeps with eyelids lowered until Millie comes within 9 m, then wakes, tracks her with
  its windscreen eyes, pants, and wags its pompom tail faster as she gets closer. Barking
  within 6 m or marking one of its tires sets off an "AWOOGA!" horn, flashing headlamps,
  and wiggling wiper eyebrows.
*/

import * as THREE from 'three';
import { bakeStatic } from './bake';
import { M, box, cyl, sphere } from './models';
import { paintTexture } from './textures';
import {
  FURGONETA_AXLES,
  FURGONETA_BARK_RANGE,
  FURGONETA_SPOT,
  FURGONETA_WHEEL_HALF_X,
  FURGONETA_WHEEL_R,
  createFurgonetaState,
  furgonetaEyeDir,
  stepFurgoneta,
  tryHonkFurgoneta,
  type FurgonetaState,
} from './furgonetaGeom';

const COL = {
  coat: 0x6b645d,
  coatLit: 0x8f867b,
  coatDark: 0x443e39,
  clean: 0xdedad0,
  cleanLit: 0xf5f2ea,
  cleanDark: 0xb3ada1,
  collar: 0x1f9e99,
  tag: 0xe9b93f,
  nose: 0x1f1a1d,
  glass: 0x29384a,
  chrome: 0xb9bdc2,
  rubber: 0x1c1d20,
  suds: 0xf1f7fb,
  hatchLit: 0xffe39a,
  white: 0xf6f3ea,
  lid: 0xa9a298,
  pink: 0xf0909f,
  lampOff: 0xd9d3b8,
  lampOn: 0xfff0a8,
  ink: 0x26282c,
} as const;

const WIDE = 0.96;
const MIDDLE = 1.27;
const TALL = 0.93;
const BACK = -1.94;
const FACE = 1.08;
const COLLAR_Z = 0.72;
const WASHED_Z = -0.44;
const ROWS = 14;
const ROUND = 20;
const LOCK_LEN = 0.42;

/** Cross-section point from left skirt (0) over roof (0.5) to right skirt (1). */
function outline(f: number): [number, number] {
  const a = -0.24 + (Math.PI + 0.48) * f;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const x = -WIDE * Math.sign(c) * Math.pow(Math.abs(c), 0.42);
  const y = MIDDLE + TALL * Math.sign(s) * Math.pow(Math.abs(s), 0.55);
  return [x, y];
}

function outNormal(f: number): THREE.Vector3 {
  const [ax, ay] = outline(Math.max(0, f - 0.01));
  const [bx, by] = outline(Math.min(1, f + 0.01));
  // As f increases left (-x) -> top (+y) -> right (+x), outward normal is (-dy, dx, 0).
  return new THREE.Vector3(-(by - ay), bx - ax, 0).normalize();
}

function hashInt(n: number): number {
  let x = (n | 0) ^ 0x45d9f3b;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return (x ^ (x >>> 16)) >>> 0;
}

/** Vertex-colored triangle collector for merging all shaggy coat locks into one draw call. */
class CoatBatch {
  pos: number[] = [];
  nrm: number[] = [];
  col: number[] = [];
  private tmpC = new THREE.Color();

  quad(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    normal: THREE.Vector3,
    hex: number,
  ) {
    this.tmpC.setHex(hex);
    const r = this.tmpC.r, g = this.tmpC.g, bl = this.tmpC.b;
    const pts = [a, b, c, a, c, d];
    for (const p of pts) {
      this.pos.push(p.x, p.y, p.z);
      this.nrm.push(normal.x, normal.y, normal.z);
      this.col.push(r, g, bl);
    }
  }

  /** One shaggy lock of fur: two angled diamond facets meeting along a raised ridge. */
  lock(
    root: THREE.Vector3,
    combIn: THREE.Vector3,
    out: THREE.Vector3,
    palette: readonly [number, number, number],
    seed: number,
  ) {
    const span = LOCK_LEN * (0.85 + 0.06 * (seed % 6));
    const wide = 0.12 + 0.012 * ((seed >> 3) % 4);
    const over = new THREE.Vector3().crossVectors(combIn, out).normalize();
    const sway = (((seed >> 5) % 7) - 3) * 0.06;
    const comb = combIn.clone().addScaledVector(over, sway).normalize();

    const pRoot = root.clone().addScaledVector(out, 0.02);
    const pRidge = root.clone().addScaledVector(comb, span * 0.4).addScaledVector(out, 0.075);
    const pTip = root.clone().addScaledVector(comb, span).addScaledVector(out, 0.03);

    const c0 = palette[0];
    const c1 = palette[seed % 3 > 0 ? 1 : 2];
    for (let k = 0; k < 2; k++) {
      const sign = k === 0 ? 1 : -1;
      const pEdge = root
        .clone()
        .addScaledVector(comb, span * 0.45)
        .addScaledVector(over, sign * wide)
        .addScaledVector(out, 0.012);
      const n = out.clone().addScaledVector(over, sign * 0.45).normalize();
      if (k === 0) this.quad(pRoot, pEdge, pTip, pRidge, n, c0);
      else this.quad(pRoot, pRidge, pTip, pEdge, n, c1);
    }
  }

  toMesh(): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
}

function makeBoneSignTexture(): THREE.CanvasTexture {
  return paintTexture((g, w, h) => {
    g.fillStyle = '#f5f2ea';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d3cdc0';
    g.lineWidth = 6;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#1f9e99';
    g.fillRect(10, 10, w - 20, 8);
    g.fillRect(10, h - 18, w - 20, 8);
    g.fillStyle = '#3a3236';
    g.font = '900 46px system-ui, -apple-system, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('FUR-GONETA', w / 2, h / 2 + 2);
  }, 512, 128);
}

/** Builds the curved inner hull shell so no background leaks through the coat locks. */
function buildShellGeometry(z0: number, z1: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const ring = ROUND + 1;
  for (const z of [z0, z1]) {
    for (let k = 0; k <= ROUND; k++) {
      const [x, y] = outline(k / ROUND);
      pos.push(x * 0.97, y * 0.985, z);
    }
  }
  for (let k = 0; k < ROUND; k++) {
    const a = k, b = k + 1, c = ring + k, d = ring + k + 1;
    idx.push(a, c, b, b, c, d);
  }
  // Cap front and back faces with a hub at (0, MIDDLE, z).
  const cap = (z: number, flip: boolean) => {
    const hub = pos.length / 3;
    pos.push(0, MIDDLE, z);
    const start = pos.length / 3;
    for (let k = 0; k <= ROUND; k++) {
      const [x, y] = outline(k / ROUND);
      pos.push(x * 0.97, y * 0.985, z);
    }
    for (let k = 0; k < ROUND; k++) {
      if (flip) idx.push(hub, start + k + 1, start + k);
      else idx.push(hub, start + k, start + k + 1);
    }
  };
  cap(z0, true);
  cap(z1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export interface FurgonetaCallbacks {
  onHonk: (firstTime: boolean, at: { x: number; z: number }) => void;
}

export interface FurgonetaCtrl {
  group: THREE.Group;
  state: FurgonetaState;
  update: (dt: number, now: number, dogX: number, dogY: number, dogZ: number, nightGlow: number) => void;
  bark: (dogX: number, dogZ: number, now: number) => boolean;
  poke: (now: number) => boolean;
  barkPrompt: (dogX: number, dogZ: number) => string | null;
  bubblePos: () => { x: number; y: number; z: number };
}

/** Builds the FUR-GONETA group, places it at FURGONETA_SPOT, and returns its live animation controller. */
export function buildFurgoneta(baseY: number, cb: FurgonetaCallbacks): FurgonetaCtrl {
  const group = new THREE.Group();
  group.name = 'furgoneta';
  group.position.set(FURGONETA_SPOT.x, baseY, FURGONETA_SPOT.z);
  group.rotation.y = FURGONETA_SPOT.yaw;

  const staticBody = new THREE.Group();

  const cleanM = M(COL.clean, 0.9);
  const paleM = M(COL.cleanLit, 0.9);
  const coatM = M(COL.coat, 0.95);
  const coatLitM = M(COL.coatLit, 0.95);
  const coatDarkM = M(COL.coatDark, 0.95);
  const noseM = M(COL.nose, 0.25);
  const glassM = M(COL.glass, 0.16, 0.2);
  const chromeM = M(COL.chrome, 0.26, 0.72);
  const rubberM = M(COL.rubber, 0.9);
  const collarM = M(COL.collar, 0.5);
  const tagM = M(COL.tag, 0.3, 0.55);
  const sudsM = M(COL.suds, 0.42);
  const hatchM = M(COL.hatchLit, 0.55, 0, { emissive: 0xffd27a, emissiveIntensity: 0.28 });
  const whiteEyeM = M(COL.white, 0.25);
  const inkM = M(COL.ink, 0.15);
  const lidM = M(COL.lid, 0.9);
  const pinkM = M(COL.pink, 0.4);
  const lampM = M(COL.lampOff, 0.2, 0, { emissive: COL.lampOn, emissiveIntensity: 0 });

  // ---- Inner body shells (muddy rear + clean washed front) & undercarriage ----
  const rearShell = new THREE.Mesh(buildShellGeometry(BACK, WASHED_Z), coatDarkM);
  rearShell.castShadow = true;
  rearShell.receiveShadow = true;
  staticBody.add(rearShell);

  const frontShell = new THREE.Mesh(buildShellGeometry(WASHED_Z, FACE), cleanM);
  frontShell.castShadow = true;
  frontShell.receiveShadow = true;
  staticBody.add(frontShell);

  const sill = box(WIDE * 1.8, 0.78, FACE - BACK - 0.14, coatDarkM);
  sill.position.set(0, 0.76, -0.43);
  sill.castShadow = true;
  staticBody.add(sill);

  const jaw = box(1.22, 0.42, 0.98, cleanM);
  jaw.position.set(0, 0.58, 1.48);
  jaw.castShadow = true;
  staticBody.add(jaw);

  // ---- Four rubber tires with paw-print hubcaps ----
  for (const lz of FURGONETA_AXLES) {
    for (const side of [-1, 1] as const) {
      const tire = cyl(FURGONETA_WHEEL_R, FURGONETA_WHEEL_R, 0.24, rubberM, 16);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(side * FURGONETA_WHEEL_HALF_X, FURGONETA_WHEEL_R, lz);
      tire.castShadow = true;
      staticBody.add(tire);

      // Paw-print hubcap: main heel pad + 4 toe beans
      const faceX = side * (FURGONETA_WHEEL_HALF_X + 0.125);
      const pad = sphere(0.115, cleanM, 10, 8);
      pad.scale.set(0.28, 0.88, 1.0);
      pad.position.set(faceX, FURGONETA_WHEEL_R - 0.03, lz);
      staticBody.add(pad);
      for (let t = 0; t < 4; t++) {
        const ang = THREE.MathUtils.degToRad(35 + 36.6 * t);
        const toe = sphere(0.044, cleanM, 8, 6);
        toe.scale.set(0.4, 1, 1);
        toe.position.set(faceX, FURGONETA_WHEEL_R + 0.165 * Math.sin(ang) + 0.02, lz + 0.165 * Math.cos(ang));
        staticBody.add(toe);
      }
    }
  }

  // ---- Combed shaggy fur coat (single merged vertex-colored draw call) ----
  const coat = new CoatBatch();
  const wornPal: readonly [number, number, number] = [COL.coat, COL.coatLit, COL.coatDark];
  const cleanPal: readonly [number, number, number] = [COL.clean, COL.cleanLit, COL.cleanDark];

  for (let r = 0; r <= ROWS; r++) {
    const z = THREE.MathUtils.lerp(BACK + LOCK_LEN * 0.6, FACE, r / ROWS);
    for (let k = 0; k <= ROUND; k++) {
      const f = Math.min(1, Math.max(0, (k + 0.5 * (r % 2)) / ROUND));
      const n = hashInt(r * 97 + k * 13 + 7);
      const pal = z + (n % 5) * 0.03 > WASHED_Z ? cleanPal : wornPal;
      const [ox, oy] = outline(f);
      const out = outNormal(f);
      const comb = new THREE.Vector3(0, -0.75 * Math.abs(out.x), -1).normalize();
      coat.lock(new THREE.Vector3(ox, oy, z), comb, out, pal, n);
    }
  }
  // Back doors' hanging hair in tiers
  for (let tier = 0; tier < 5; tier++) {
    for (let k = 0; k < 10; k++) {
      const x = THREE.MathUtils.lerp(-0.82, 0.82, (k + 0.5 * (tier % 2)) / 9.5);
      const n = hashInt(tier * 313 + k * 17 + 200);
      const top = Math.min(0.75 + 0.36 * tier, outline(0.5)[1] - 0.06 - Math.abs(x) * 0.12);
      coat.lock(new THREE.Vector3(x, top, BACK + 0.08), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, -1), wornPal, n);
    }
  }
  // Hanging skirt locks along both sills (skipping wheel wells)
  const skirtRows = ROWS * 2;
  for (let r = 0; r < skirtRows; r++) {
    const z = THREE.MathUtils.lerp(BACK + 0.12, FACE - 0.1, r / (skirtRows - 1));
    if (Math.min(Math.abs(z - FURGONETA_AXLES[0]), Math.abs(z - FURGONETA_AXLES[1])) < FURGONETA_WHEEL_R + 0.04) continue;
    for (const f of [0, 1] as const) {
      const n = hashInt(r * 53 + f * 911 + 90);
      const [ox, oy] = outline(f);
      const pal = z > WASHED_Z ? cleanPal : wornPal;
      const comb = new THREE.Vector3(0, -1, -0.35).normalize();
      coat.lock(new THREE.Vector3(ox, oy + 0.1, z), comb, outNormal(f), pal, n);
    }
  }
  // Combed pale fringe over the windscreen
  for (let k = 0; k < 15; k++) {
    const x = THREE.MathUtils.lerp(-0.78, 0.78, k / 14);
    const root = new THREE.Vector3(x, 2.1, 1.2);
    const comb = new THREE.Vector3(x * 0.32, -1, 0.14).normalize();
    coat.lock(root, comb, new THREE.Vector3(0, 0, 1), cleanPal, 40 + k * 7);
  }
  const coatMesh = coat.toMesh();
  coatMesh.userData.baked = true;
  group.add(coatMesh);

  // ---- Front face: snout, cheeks, whisker dots, nose badge, bumper, windscreen, ears ----
  const snout = sphere(1, cleanM, 18, 12);
  snout.scale.set(0.84, 0.47, 0.72);
  snout.position.set(0, 0.86, 1.36);
  snout.castShadow = true;
  staticBody.add(snout);

  for (const side of [-1, 1] as const) {
    const cheek = sphere(0.35, paleM, 12, 10);
    cheek.scale.set(1.0, 0.72, 0.9);
    cheek.position.set(side * 0.36, 0.72, 1.72);
    staticBody.add(cheek);
    for (let k = 0; k < 3; k++) {
      const dot = sphere(0.02, noseM, 6, 5);
      dot.position.set(side * (0.42 + 0.09 * (k % 2)), 0.74 - 0.065 * k, 2.02);
      staticBody.add(dot);
    }
  }

  const nose = sphere(0.17, noseM, 14, 10);
  nose.scale.set(1.25, 0.85, 0.8);
  nose.position.set(0, 1.1, 2.02);
  staticBody.add(nose);

  const noseGlint = sphere(0.036, sudsM, 7, 6);
  noseGlint.position.set(-0.06, 1.17, 2.12);
  staticBody.add(noseGlint);

  const bumper = box(1.82, 0.17, 0.24, chromeM);
  bumper.position.set(0, 0.4, 1.97);
  bumper.castShadow = true;
  staticBody.add(bumper);

  const windscreen = box(1.58, 0.78, 0.06, glassM);
  windscreen.position.set(0, 1.58, 1.13);
  staticBody.add(windscreen);

  const brow = box(1.64, 0.2, 0.2, cleanM);
  brow.position.set(0, 2.02, 1.13);
  staticBody.add(brow);

  // Droopy shaggy ears over the front corners
  const earProfile = [
    new THREE.Vector2(0.0, -1.0),
    new THREE.Vector2(0.55, -0.9),
    new THREE.Vector2(0.92, -0.62),
    new THREE.Vector2(1.0, -0.3),
    new THREE.Vector2(0.86, 0.2),
    new THREE.Vector2(0.62, 0.7),
    new THREE.Vector2(0.4, 1.0),
    new THREE.Vector2(0.0, 1.05),
  ];
  const earGeo = new THREE.LatheGeometry(earProfile, 12);
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(earGeo, coatM);
    ear.scale.set(0.11, 0.56, 0.38);
    ear.position.set(side * 0.98, 1.66, 0.98);
    ear.rotation.z = side * 0.06;
    ear.castShadow = true;
    staticBody.add(ear);

    const earRoot = sphere(0.1, coatDarkM, 8, 6);
    earRoot.scale.set(1.0, 0.7, 2.0);
    earRoot.position.set(side * 0.97, 2.15, 0.98);
    staticBody.add(earRoot);
  }

  // ---- Turquoise collar, gold tags, suds ring, bone signboards, rear hatches, roof vent ----
  for (let k = 0; k < ROUND; k++) {
    const [ax, ay] = outline(k / ROUND);
    const [bx, by] = outline((k + 1) / ROUND);
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    const dx = bx - ax, dy = by - ay;
    const segLen = Math.hypot(dx, dy);
    const out = outNormal((k + 0.5) / ROUND);
    const seg = box(segLen + 0.05, 0.065, 0.2, collarM);
    seg.position.set(mx + out.x * 0.065, my + out.y * 0.065, COLLAR_Z);
    seg.rotation.z = Math.atan2(dy, dx);
    staticBody.add(seg);

    // Suds bubbles along the wash line (z = WASHED_Z)
    const n = hashInt(k * 31 + 11);
    const b1 = sphere(0.072 + 0.012 * (n % 4), sudsM, 7, 6);
    b1.position.set(mx + out.x * 0.045, my + out.y * 0.045, WASHED_Z);
    staticBody.add(b1);
    const b2 = sphere(0.048 + 0.01 * (n % 3), sudsM, 6, 5);
    b2.position.set(
      mx + out.x * 0.05 + (dx / segLen) * 0.08,
      my + out.y * 0.05 + (dy / segLen) * 0.08,
      WASHED_Z + 0.1 - 0.05 * (n % 5),
    );
    staticBody.add(b2);
  }

  const signMat = new THREE.MeshStandardMaterial({ map: makeBoneSignTexture(), roughness: 0.65 });
  for (const side of [-1, 1] as const) {
    // Gold collar tag
    const tag = cyl(0.13, 0.13, 0.032, tagM, 14);
    tag.rotation.z = Math.PI / 2;
    tag.position.set(side * 1.05, 0.84, COLLAR_Z);
    staticBody.add(tag);

    // Bone-shaped signboard ("FUR-GONETA")
    const bx = side * 1.045;
    const boneBar = box(0.05, 0.3, 1.3, paleM);
    boneBar.position.set(bx, 1.12, 0.02);
    staticBody.add(boneBar);
    for (const end of [-1, 1] as const) {
      for (const up of [-1, 1] as const) {
        const knob = cyl(0.15, 0.15, 0.05, paleM, 14);
        knob.rotation.z = Math.PI / 2;
        knob.position.set(bx, 1.12 + up * 0.13, 0.02 + end * 0.65);
        staticBody.add(knob);
      }
    }
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.27), signMat);
    label.position.set(bx + side * 0.032, 1.12, 0.02);
    label.rotation.y = side * Math.PI / 2;
    staticBody.add(label);

    // Chrome-framed rear grooming hatch window (pane stays unbaked so its night glow updates)
    const hatchFrame = box(0.045, 0.56, 0.86, chromeM);
    hatchFrame.position.set(side * 0.99, 1.42, -1.25);
    staticBody.add(hatchFrame);
    const hatchPane = box(0.04, 0.48, 0.78, hatchM);
    hatchPane.position.set(side * 1.015, 1.42, -1.25);
    group.add(hatchPane);
  }

  // Chrome roof vent + bubbly suds crown
  const ventBase = cyl(0.2, 0.2, 0.11, chromeM, 14);
  ventBase.position.set(0, 2.24, -1.3);
  staticBody.add(ventBase);
  const ventCap = cyl(0.26, 0.1, 0.07, chromeM, 14);
  ventCap.position.set(0, 2.32, -1.3);
  staticBody.add(ventCap);
  for (let k = 0; k < 5; k++) {
    const a = (Math.PI * 2 * k) / 5;
    const puff = sphere(0.06 + 0.015 * (k % 2), sudsM, 7, 5);
    puff.position.set(Math.cos(a) * 0.16, 2.38 + (k % 2) * 0.04, -1.3 + Math.sin(a) * 0.16);
    staticBody.add(puff);
  }

  // Bake static body parts (shells, wheels, snout, collar, suds, bone boards, vent) into ~4 calls.
  bakeStatic(staticBody, 0, false);
  group.add(staticBody);

  // ---- Animated parts: windscreen eyes, eyelids, wiper eyebrows, headlamps, tongue, pompom tail ----
  const EYE_X = 0.36, EYE_Y = 1.52, EYE_Z = 1.14, EYE_R = 0.24, PUPIL_R = 0.115;
  const pupils: THREE.Mesh[] = [];
  const lids: THREE.Mesh[] = [];
  const wipers: THREE.Group[] = [];

  const lidGeo = new THREE.SphereGeometry(EYE_R * 1.07, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.54);
  for (const side of [-1, 1] as const) {
    const ex = side * EYE_X;
    const ball = sphere(EYE_R, whiteEyeM, 14, 10);
    ball.position.set(ex, EYE_Y, EYE_Z);
    group.add(ball);

    const pupil = sphere(PUPIL_R, inkM, 10, 8);
    pupil.position.set(ex, EYE_Y, EYE_Z + EYE_R - PUPIL_R * 0.6);
    group.add(pupil);
    pupils.push(pupil);

    const lid = new THREE.Mesh(lidGeo, lidM);
    lid.position.set(ex, EYE_Y, EYE_Z);
    // Start shut (rotated forward over the eyeball)
    lid.rotation.x = 1.3;
    group.add(lid);
    lids.push(lid);

    // Headlamp beside the snout
    const lamp = sphere(0.17, lampM, 12, 8);
    lamp.scale.set(1, 1, 0.45);
    lamp.position.set(side * 0.76, 0.68, 1.84);
    group.add(lamp);

    // Wiper blade eyebrow
    const wiper = new THREE.Group();
    wiper.position.set(ex, 1.83, 1.23);
    const blade = box(0.44, 0.055, 0.04, inkM);
    wiper.add(blade);
    group.add(wiper);
    wipers.push(wiper);
  }

  // Panting pink tongue hanging over the bumper
  const tongue = new THREE.Group();
  tongue.position.set(0.11, 0.62, 2.02);
  const tongueMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.26, 6, 10), pinkM);
  tongueMesh.position.set(0, -0.17, 0);
  tongueMesh.scale.set(1, 1, 0.32);
  tongue.add(tongueMesh);
  group.add(tongue);

  // Fluffy pompom tail on the rear doors (baked into one mesh so wagging stays 1 draw call)
  const tail = new THREE.Group();
  const stalk = cyl(0.05, 0.07, 0.26, coatLitM, 8);
  stalk.position.set(0, 0.1, 0);
  tail.add(stalk);
  const tailCore = sphere(0.155, coatLitM, 10, 8);
  tailCore.position.set(0, 0.3, -0.03);
  tail.add(tailCore);
  const cleanDarkM = M(COL.cleanDark, 0.95);
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI * 2 * k) / 6;
    const puff = sphere(0.125, k % 2 ? cleanDarkM : coatLitM, 8, 6);
    puff.position.set(Math.cos(a) * 0.11, 0.3 + Math.sin(a) * 0.11, -0.02);
    tail.add(puff);
  }
  bakeStatic(tail, 0, false);
  tail.position.set(0, 1.46, -2.01);
  group.add(tail);

  // ---- Controller state & animation ----
  const state = createFurgonetaState();
  const cosY = Math.cos(-FURGONETA_SPOT.yaw);
  const sinY = Math.sin(-FURGONETA_SPOT.yaw);

  const fireHonk = (now: number, dogDist: number, force = false): boolean => {
    const res = tryHonkFurgoneta(state, now, dogDist, force);
    if (res.triggered) {
      cb.onHonk(res.firstTime, { x: FURGONETA_SPOT.x, z: FURGONETA_SPOT.z });
    }
    return res.triggered;
  };

  return {
    group,
    state,
    update(dt, now, dogX, dogY, dogZ, nightGlow) {
      const dxW = dogX - FURGONETA_SPOT.x;
      const dzW = dogZ - FURGONETA_SPOT.z;
      const dist = Math.hypot(dxW, dzW);
      const f = stepFurgoneta(state, dt, now, dist);

      // Transform dog position into van-local space (+z forward, +x right)
      const lx = dxW * cosY + dzW * sinY;
      const lz = -dxW * sinY + dzW * cosY;
      const ly = dogY + 0.45 - baseY;

      for (let k = 0; k < 2; k++) {
        const side = k === 0 ? -1 : 1;
        const ex = side * EYE_X;
        const dir = furgonetaEyeDir(lx - ex, ly - EYE_Y, lz - EYE_Z);
        const rOff = EYE_R - PUPIL_R * 0.62;
        pupils[k].position.set(ex + dir.x * rOff, EYE_Y + dir.y * rOff, EYE_Z + dir.z * rOff);
        pupils[k].visible = f.pupilVisible;
        lids[k].rotation.x = THREE.MathUtils.lerp(-0.95, 1.32, f.shut);
        wipers[k].rotation.z = side * (0.1 + 0.16 * f.awake) + f.wiperTilt;
      }

      lampM.emissiveIntensity = f.flash ? 2.4 : nightGlow * 0.65;
      hatchM.emissiveIntensity = 0.25 + nightGlow * 0.75;
      tongue.scale.set(1, f.tongueScaleY, 1);
      tongue.rotation.x = f.tongueRotX;
      tail.rotation.z = f.tailRotZ;
    },
    bark(dogX, dogZ, now) {
      const dist = Math.hypot(dogX - FURGONETA_SPOT.x, dogZ - FURGONETA_SPOT.z);
      return fireHonk(now, dist, false);
    },
    poke(now) {
      return fireHonk(now, 0, true);
    },
    barkPrompt(dogX, dogZ) {
      const dist = Math.hypot(dogX - FURGONETA_SPOT.x, dogZ - FURGONETA_SPOT.z);
      return dist < FURGONETA_BARK_RANGE - 0.3 ? 'Bark at the Fur-goneta' : null;
    },
    bubblePos() {
      // Float above the snout / windscreen
      const fwd = 0.9;
      return {
        x: FURGONETA_SPOT.x + Math.sin(FURGONETA_SPOT.yaw) * fwd,
        y: baseY + 3.0,
        z: FURGONETA_SPOT.z + Math.cos(FURGONETA_SPOT.yaw) * fwd,
      };
    },
  };
}
