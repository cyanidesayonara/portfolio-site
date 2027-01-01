/*
  Dogs and cats. One skeleton and one way of moving, with the proportions,
  heads, ears and coats of different animals: Millie and Tofu after the real
  ones, and the neighborhood's podencs, galgos and fluffy little white dogs.

  Every paw is placed on the ground and the leg reaches for it (reach2), so
  feet stay put while the body passes over them, whatever the speed, the build
  or the pose. Animals face +X at rest, feet on y = 0.
*/
import * as THREE from 'three';
import { bodyDistance, boneWeights, buildSurface, joinSurfaces, reach2, type Prim, type Surface, type V3 } from './bodyMesh.ts';
import { surfaceGeometry } from './bodyGeometry.ts';
import { furMesh } from './fur.ts';
import { surface } from './characterShaders.ts';

export type Breed = 'millie' | 'podenc' | 'galgo' | 'fluffy' | 'corgi' | 'lab' | 'terrier' | 'cat' | 'tofu';

/** Proportions, relative to Millie (1 throughout). */
interface Build {
  legs: number; length: number; girth: number; head: number; muzzle: number; snout: number; neck: number; tail: number; tailR: number;
  bone: number;
  ears: 'scruff' | 'prick' | 'drop' | 'rose' | 'cat';
  /** Coat length (m): back, legs, head, beard, tail. */
  coat: [number, number, number, number, number];
  cat?: boolean;
  /** How the tail is carried: lift at the root and curl along it (radians). */
  carry: [number, number];
}

const BUILDS: Record<Breed, Build> = {
  millie: { legs: 1, length: 1, girth: 1, head: 1, muzzle: 1, snout: 1, neck: 1, tail: 1, tailR: 1, bone: 1, ears: 'scruff', coat: [0.011, 0.02, 0.026, 0.04, 0.03], carry: [0.5, 0.16] },
  podenc: { legs: 1.1, length: 0.98, girth: 0.86, head: 0.94, muzzle: 1.18, snout: 0.82, neck: 1.1, tail: 1, tailR: 0.75, bone: 0.85, ears: 'prick', coat: [0.005, 0.004, 0.004, 0.003, 0.008], carry: [0.6, 0.2] },
  galgo: { legs: 1.18, length: 1.08, girth: 0.88, head: 0.86, muzzle: 1.3, snout: 0.76, neck: 1.2, tail: 1.1, tailR: 0.6, bone: 0.85, ears: 'rose', coat: [0.004, 0.004, 0.004, 0.003, 0.006], carry: [-0.6, 0.18] },
  fluffy: { legs: 0.72, length: 0.8, girth: 1, head: 1.08, muzzle: 0.68, snout: 1, neck: 0.85, tail: 0.7, tailR: 1, bone: 1.05, ears: 'drop', coat: [0.036, 0.034, 0.042, 0.045, 0.05], carry: [1, 0.4] },
  corgi: { legs: 0.52, length: 1.02, girth: 1.1, head: 1.12, muzzle: 0.94, snout: 0.95, neck: 0.9, tail: 0.3, tailR: 1.1, bone: 1.15, ears: 'prick', coat: [0.017, 0.013, 0.011, 0.007, 0.024], carry: [0.6, 0.1] },
  lab: { legs: 0.98, length: 1.04, girth: 1.2, head: 1.14, muzzle: 0.96, snout: 1.22, neck: 0.95, tail: 0.95, tailR: 1.25, bone: 1.25, ears: 'drop', coat: [0.008, 0.007, 0.005, 0.004, 0.012], carry: [0.1, 0.08] },
  terrier: { legs: 0.84, length: 0.9, girth: 1, head: 1.05, muzzle: 1, snout: 1.12, neck: 0.95, tail: 0.6, tailR: 0.9, bone: 1.1, ears: 'rose', coat: [0.014, 0.02, 0.018, 0.045, 0.016], carry: [1, 0.08] },
  // Cats have a body of their own (catPrims): short legs, a level back and a soft, round belly.
  cat: { legs: 0.68, length: 0.97, girth: 0.92, head: 1.16, muzzle: 1, snout: 1, neck: 0.5, tail: 1.4, tailR: 1.15, bone: 1, ears: 'cat', coat: [0.013, 0.01, 0.009, 0.008, 0.02], carry: [0.25, 0.2], cat: true },
  tofu: { legs: 0.64, length: 0.95, girth: 1.09, head: 1.24, muzzle: 1, snout: 1, neck: 0.52, tail: 1.35, tailR: 1.4, bone: 1.04, ears: 'cat', coat: [0.024, 0.013, 0.015, 0.009, 0.034], carry: [0.25, 0.2], cat: true },
};

export interface AnimalLook {
  breed: Breed;
  fur: number;
  dark: number;
  muzzle: number;
  paws: number;
  /** Collar color; left out for strays. */
  collar?: number;
  scale: number;
  chest?: number;
  /** A harness, with its own color. */
  harness?: number;
  eyes?: number;
}

export interface AnimalState {
  speed: number;
  dig?: boolean;
  peeing?: boolean;
  wag: number;
  air?: boolean;
  swim?: boolean;
  turn?: number;
  barkT?: number;
  landT?: number;
  wet?: number;
  yank?: number;
  /** 0 stand, 1 sit, 2 lie down, 3 curl up asleep (cats). */
  rest?: 0 | 1 | 2 | 3;
  /** Crouched to spring, 0 to 1: chest down, haunches up and wiggling (cats). */
  crouch?: number;
  /** Up on the hind legs with both front paws against something upright ahead, patting at it, 0 to 1 (cats). */
  rear?: number;
  /** A long stretch, chest down and haunches up, 0 to 1. */
  stretch?: number;
  /** Sitting, licks a paw and draws it over the ear (cats). */
  wash?: boolean;
  /** In the air: how steeply it climbs (radians), front paws reaching ahead (cats). */
  leap?: number;
  /** Turn of the head up or down toward something (radians, + is up). */
  lookUp?: number;
  /** Turn of the head toward something (radians, + is to her left). */
  look?: number;
}

// ---- Skeleton ------------------------------------------------------------------------
const B = { body: 0, front: 1, rear: 2, neck: 3, head: 4, earL: 5, earLt: 6, earR: 7, earRt: 8, tail: 9, legs: 15 } as const;
const TAILS = 6, BONES = B.legs + 16;
type Leg = { hip: V3; mid: V3; end: V3; paw: V3; toe: V3; front: boolean; side: number };

function plan(b: Build) {
  const X = (x: number) => x * b.length;
  const Y = (y: number) => (y < 0.3 ? y * b.legs : y - 0.3 + 0.3 * b.legs);
  const body: V3 = [0, Y(0.485), 0];
  const front: V3 = [X(0.04), Y(0.49), 0];
  const rear: V3 = [X(-0.1), Y(0.495), 0];
  const neck: V3 = [X(0.2), Y(0.5), 0];
  const head: V3 = [neck[0] + 0.125 * (b.cat ? 0.75 : 1), neck[1] + 0.165 * b.neck, 0];
  const tail: V3 = [X(-0.335), Y(0.515), 0];
  const w = 0.075 * Math.min(1.12, b.girth);
  const legs: Leg[] = [];
  // Front left and right, then hind (side -1 is her left).
  for (const side of [-1, 1]) legs.push({
    front: true, side,
    hip: [X(0.165), Y(0.43), side * w * 0.9], mid: [X(0.165) - (b.cat ? 0.032 : 0.05), Y(0.285), side * w * 1.05],
    end: [X(0.165) - 0.012, Y(0.1), side * w * 0.95], paw: [X(0.165), 0.026, side * w * 0.95], toe: [X(0.165) + (b.cat ? 0.03 : 0.045), 0.02, side * w],
  });
  for (const side of [-1, 1]) legs.push({
    front: false, side,
    hip: [X(-0.245), Y(0.46), side * w * 0.85], mid: [X(-0.245) + 0.065, Y(0.285), side * w * 1.12],
    end: [X(-0.245) - (b.cat ? 0.072 : 0.085), Y(0.15), side * w], paw: [X(-0.245) - 0.05, 0.026, side * w], toe: [X(-0.245) - (b.cat ? 0.018 : 0.008), 0.02, side * w * 1.05],
  });
  return { X, Y, body, front, rear, neck, head, tail, legs, tailSeg: 0.066 * b.tail };
}
type Plan = ReturnType<typeof plan>;

function primsFor(b: Build, p: Plan): Prim[] {
  const { X, Y } = p;
  const g = b.girth, q: Prim[] = [];
  const add = (bone: number, a: V3, c: V3, ra: number, rb: number, k = 0.045, sz = 1) => q.push({ bone, a, b: c, ra, rb, k, sz });
  if (b.cat) {
    // A tube rather than a keel: round ribs, a belly that hangs a little, full haunches.
    add(B.front, [X(0.145), Y(0.452), 0], [X(0.01), Y(0.458), 0], 0.092 * g, 0.1 * g, 0.05, 0.94);
    add(B.body, [X(0.0), Y(0.458), 0], [X(-0.15), Y(0.456), 0], 0.101 * g, 0.104 * g, 0.08, 1.02);
    add(B.body, [X(-0.05), Y(0.418), 0], [X(-0.15), Y(0.42), 0], 0.084 * g, 0.082 * g, 0.06, 1.05);
    add(B.rear, [X(-0.17), Y(0.458), 0], [X(-0.255), Y(0.45), 0], 0.104 * g, 0.094 * g, 0.07, 1.04);
    add(B.front, [X(0.2), Y(0.448), 0], [X(0.19), Y(0.47), 0], 0.064 * g, 0.066 * g, 0.05, 0.98);
    add(B.neck, [p.neck[0] - 0.02, p.neck[1] - 0.01, 0], [p.head[0] - 0.015, p.head[1] - 0.01, 0], 0.074, 0.06, 0.06, 1);
  } else {
  // Ribcage deep and narrow, a tucked waist, the pelvis.
  add(B.front, [X(0.155), Y(0.462), 0], [X(0.0), Y(0.478), 0], 0.118 * g, 0.104 * g, 0.05, 0.8);
  add(B.body, [X(0.03), Y(0.488), 0], [X(-0.14), Y(0.506), 0], 0.094 * g, 0.085 * g, 0.06, 0.88);
  add(B.rear, [X(-0.17), Y(0.5), 0], [X(-0.285), Y(0.488), 0], 0.086 * g, 0.07 * g, 0.06, 0.95);
  add(B.front, [X(0.225), Y(0.44), 0], [X(0.2), Y(0.47), 0], 0.058 * g, 0.07 * g, 0.05, 0.95);
  // Withers into the neck.
  add(B.neck, [p.neck[0] - 0.02, p.neck[1], 0], [p.head[0] - 0.02, p.head[1] - 0.012, 0], 0.08 * (0.6 + 0.4 * g), 0.057 * (0.5 + 0.5 * b.head), 0.07, 0.92);
  }
  headPrims(b, p, add);
  p.legs.forEach((l, i) => {
    const o = B.legs + i * 4, r = b.bone, side = l.side;
    if (l.front) {
      add(B.front, [l.hip[0] - 0.02, l.hip[1] + 0.055, side * 0.045], [l.hip[0], l.hip[1] - 0.02, l.hip[2] * 0.95], 0.052 * g, 0.056 * g, 0.05);
      add(o, l.hip, l.mid, 0.05 * r, 0.036 * r, 0.04);
      add(o + 1, l.mid, l.end, 0.034 * r, (b.cat ? 0.0255 : 0.0215) * r, 0.02);
      add(o + 2, l.end, l.paw, (b.cat ? 0.0255 : 0.0225) * r, (b.cat ? 0.025 : 0.022) * r, 0.012);
      add(o + 3, l.paw, l.toe, (b.cat ? 0.029 : 0.0265) * r, (b.cat ? 0.027 : 0.0225) * r, 0.014, 1.15);
    } else {
      add(o, l.hip, l.mid, 0.078 * (0.4 * g + 0.6 * r), 0.047 * r, 0.05, 0.82);
      add(o + 1, l.mid, l.end, 0.045 * r, (b.cat ? 0.025 : 0.02) * r, 0.03);
      add(o + 2, l.end, l.paw, (b.cat ? 0.0245 : 0.0215) * r, (b.cat ? 0.024 : 0.02) * r, 0.012);
      add(o + 3, l.paw, l.toe, (b.cat ? 0.029 : 0.0255) * r, (b.cat ? 0.027 : 0.022) * r, 0.014, 1.15);
    }
  });
  for (let i = 0; i < TAILS; i++) {
    const x = p.tail[0] - i * p.tailSeg, r = (i2: number) => (0.0235 - i2 * 0.0023) * b.tailR;
    add(B.tail + i, [x + (i ? 0 : 0.03), p.tail[1], 0], [x - p.tailSeg, p.tail[1], 0], r(i), r(i + 1), i ? 0.01 : 0.04);
  }
  return q;
}

type AddPrim = (bone: number, a: V3, c: V3, ra: number, rb: number, k?: number, sz?: number) => void;
function headPrims(b: Build, p: Plan, add: AddPrim) {
  const h = b.head, H = (x: number, y: number, z = 0): V3 => [p.head[0] + x * h, p.head[1] + y * h, z * h];
  if (b.cat) {
    // Broad and round, with full cheeks, set wide; a short, square muzzle under a small nose.
    for (const s of [-1, 1]) {
      add(B.head, H(-0.026, 0.022, s * 0.027), H(0.02, 0.026, s * 0.027), 0.051 * h, 0.043 * h, 0.03);
      add(B.head, H(-0.008, -0.012, s * 0.047), H(0.03, -0.013, s * 0.042), 0.034 * h, 0.029 * h, 0.03);
      add(B.head, H(0.045, 0.043, s * 0.026), H(0.034, 0.046, s * 0.044), 0.0155 * h, 0.014 * h, 0.022);
      add(B.head, H(0.077, -0.015, s * 0.0135), H(0.064, -0.017, s * 0.024), 0.0175 * h, 0.0185 * h, 0.01);
    }
    add(B.head, H(0.03, 0.03), H(0.082, 0.001), 0.031 * h, 0.0125 * h, 0.024);
    add(B.head, H(0.04, -0.03), H(0.07, -0.034), 0.025 * h, 0.0135 * h, 0.014);
    return;
  }
  const mz = b.muzzle, sn = b.snout;
  add(B.head, H(-0.02, 0.024), H(0.035, 0.028), 0.07 * h, 0.06 * h, 0.03, 1.02);
  for (const s of [-1, 1]) {
    add(B.head, H(0.02, -0.016, s * 0.034), H(0.055, -0.018, s * 0.026), 0.04 * h, 0.033 * h, 0.03);
    add(B.head, H(0.05, 0.057, s * 0.028), H(0.069, 0.054, s * 0.037), 0.022 * h, 0.0165 * h, 0.016);
  }
  add(B.head, H(0.06, 0.004), H(0.06 + 0.105 * mz, -0.004), 0.044 * h * sn, 0.0315 * h * sn, 0.03);
  add(B.head, H(0.05, -0.03), H(0.055 + 0.09 * mz, -0.033), 0.031 * h * sn, 0.022 * h * sn, 0.016);
}

// ---- Coats ---------------------------------------------------------------------------
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth noise, 0..1, about one blob per unit. */
function noise(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const f = x - i, g = y - j, h = z - k;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  return L(
    L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
    L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
}

interface Spot { col: THREE.Color; len: number; lay: number; grizzle: number; kind: number }
const C = (hex: number) => new THREE.Color(hex);

/** The coat at one point of the skin, at rest. `bone` is the bone that holds it most. */
function coatAt(look: AnimalLook, b: Build, p: Plan, x: number, y: number, z: number, bone: number, ny: number, out: Spot) {
  const [cBack, cLeg, cHead, cBeard, cTail] = b.coat;
  const h = b.head, hx = (x - p.head[0]) / h, hy = (y - p.head[1]) / h, hz = z / h;
  const isHead = bone === B.head || (bone >= B.earL && bone <= B.earRt), isEar = bone >= B.earL && bone <= B.earRt;
  const isTail = bone >= B.tail && bone < B.legs, leg = bone >= B.legs ? Math.floor((bone - B.legs) / 4) : -1;
  const n1 = noise(x * 22, y * 22, z * 22), n2 = noise(x * 60 + 9, y * 60, z * 60);
  const col = out.col.set(look.fur);
  out.len = cBack; out.lay = 0.8; out.grizzle = 0; out.kind = 0;
  const yBack = p.Y(0.5);

  if (isEar) { out.len = Math.min(cHead * 0.45, 0.014); out.lay = 0.75; }
  else if (isHead) { out.len = cHead; out.lay = 0.45; }
  else if (isTail) { out.len = cTail * (0.55 + 0.45 * smooth(0, 0.7, (p.tail[0] - x) / (p.tailSeg * TAILS))); out.lay = 0.7; }
  else if (leg >= 0) { out.len = cLeg * (0.45 + 0.55 * smooth(0.02, 0.09, y)); out.lay = 0.6; }
  else if (bone === B.neck) { out.len = Math.max(cBack, cHead * 0.8); out.lay = 0.6; }

  if (b.cat) {
    if (look.breed === 'tofu') tofuCoat(p, x, y, z, hx, hy, hz, bone, isHead, isEar, isTail, leg, ny, n1, n2, out);
    else {
      // Mackerel stripes in the darker shade, a paler underside.
      const stripe = smooth(0.35, 0.75, Math.sin((isTail ? x * 115 : x * 78 + y * 14) + n1 * 3.4) * 0.5 + 0.5);
      col.lerp(C(look.dark), stripe * 0.75 * (isHead ? smooth(0.03, 0.07, hy) : 1));
      col.lerp(C(look.muzzle), Math.max(isHead ? smooth(0.045, 0.075, hx) * smooth(0.02, -0.01, hy) : 0, isHead || isTail ? 0 : smooth(yBack - 0.08, yBack - 0.13, y) * 0.7));
      if (leg >= 0 && y < 0.05) col.set(look.paws);
    }
    if (isHead && !isEar) {
      out.len *= 1 - 0.8 * smooth(0.025, 0.072, hx);
      // Dark rims round the eyes, drawn out toward the ears.
      const e = Math.hypot(hx - 0.058, (hy - 0.019 - (Math.abs(hz) - 0.037) * 0.3) * 1.25, (Math.abs(hz) - 0.0385) * 0.86);
      out.len = Math.min(out.len, 0.001 + 0.03 * smooth(0.019, 0.05, e));
      col.lerp(C(0x2a1f1b), smooth(0.0245, 0.019, e) * 0.85);
    }
    return;
  }

  if (look.breed === 'millie') {
    // Black and sleek along the back; grizzled, wiry silver on the head, the legs and the
    // backs of the thighs; a ginger beard, a white blaze on the chest and white toes.
    const silver = C(0x77706a), ginger = C(0x93623d), white = C(0xe9e4da);
    if (isEar) { col.set(0x17161a); out.grizzle = 0.12; }
    else if (isHead) {
      const top = smooth(-0.01, 0.07, hy) * smooth(0.075, 0.02, hx);
      col.set(0x2c2826).lerp(C(0x161518), top * 0.8).lerp(silver, 0.3 * n1 * n1);
      const beard = smooth(0.055, 0.1, hx) * smooth(0.012, -0.02, hy);
      col.lerp(ginger, Math.max(beard * 0.85, smooth(0.07, 0.11, hx) * 0.35));
      out.grizzle = 0.55;
      out.len = cHead * (0.55 + 0.5 * n1) * (1 - 0.35 * smooth(0.02, -0.03, hx));
      out.lay = 0.42;
      // Short on the bridge of the nose, long on the chin and the brows.
      out.len *= 1 - 0.75 * smooth(0.06, 0.1, hx) * smooth(0.0, 0.02, hy);
      if (hy < -0.015) out.len = Math.max(out.len, cBeard * smooth(0.02, 0.08, hx) * (0.7 + 0.5 * n1));
      
    } else {
      col.set(0x111013);
      out.lay = 0.88;
      const haunch = leg >= 2 ? smooth(0.0, 0.07, p.legs[2].hip[0] + 0.03 - x) : 0;
      const under = leg < 0 && !isTail ? smooth(yBack - 0.03, yBack - 0.11, y) : 0;
      const shoulder = leg === 0 || leg === 1 ? 0.55 : bone === B.neck ? 0.45 : bone === B.front ? smooth(0.08, 0.2, x) * 0.4 : 0;
      const wiry = Math.max(haunch * 0.9, under * 0.7, shoulder, leg >= 0 ? 0.3 : 0);
      col.lerp(C(0x34302e), wiry * (0.35 + 0.6 * n1));
      out.grizzle = Math.max(0.05, wiry * 0.55);
      if (leg < 0 && !isTail) out.len = cBack + (0.02 - cBack) * Math.max(under, shoulder);
      const blaze = x > p.X(0.18) && ny < 0.5 ? smooth(0.03, 0.014, Math.abs(z) + (n2 - 0.5) * 0.02) * smooth(p.Y(0.57), p.Y(0.54), y) * smooth(p.Y(0.34), p.Y(0.38), y) : 0;
      col.lerp(white, blaze);
      if (blaze > 0.3) out.grizzle = 0;
      if (leg >= 0) { const toe = smooth(0.05, 0.028, y + (n2 - 0.5) * 0.03); col.lerp(white, toe * 0.95); out.grizzle *= 1 - toe; }
    }
  } else {
    const dark = C(look.dark), pale = C(look.muzzle), paws = C(look.paws);
    if (b.coat[0] > 0.01) out.grizzle = look.breed === 'terrier' ? 0.6 : 0.12;
    if (isEar) col.set(look.breed === 'fluffy' || look.breed === 'corgi' || look.breed === 'podenc' ? look.fur : look.dark);
    else if (isHead) {
      const mask = Math.max(smooth(0.05, 0.1, hx), smooth(0.02, 0.008, Math.abs(hz)) * smooth(0.0, 0.05, hx) * (look.breed === 'corgi' || look.breed === 'podenc' ? 1 : 0), smooth(-0.02, -0.045, hy) * 0.8);
      col.lerp(pale, mask);
      out.len *= 1 - 0.7 * smooth(0.06, 0.1, hx) * smooth(0.0, 0.02, hy);
      if (cBeard > 0.02 && hy < -0.015) out.len = Math.max(out.len, cBeard * smooth(0.02, 0.08, hx));
    } else {
      if (look.breed === 'galgo') col.lerp(dark, smooth(0.45, 0.8, Math.sin(x * 74 + z * 16 + n1 * 5) * 0.5 + 0.5) * 0.6 * (isTail ? 0.4 : 1));
      else col.lerp(dark, smooth(0.05, 0.1, y - yBack) * (isTail ? 0.2 : 0.55) + n1 * 0.12);
      const under = leg < 0 && !isTail ? smooth(yBack - 0.05, yBack - 0.11, y) : 0;
      col.lerp(pale, under * 0.75);
      const socks = look.breed === 'corgi' || look.breed === 'podenc' ? 0.11 : 0.055;
      if (leg >= 0) col.lerp(paws, smooth(socks, socks - 0.03, y + (n2 - 0.5) * 0.03));
      if (look.chest !== undefined && x > p.X(0.17) && y < p.Y(0.56)) col.lerp(C(look.chest), smooth(0.07, 0.04, Math.abs(z)));
      if (isTail && (look.breed === 'podenc' || look.breed === 'galgo')) col.lerp(paws, smooth(0.8, 0.92, (p.tail[0] - x) / (p.tailSeg * TAILS)));
    }
  }
  if (isHead && !isEar) {
    // Dark rims round the eyes and a dark line where the lips meet.
    const e = Math.hypot(hx - 0.077, hy - 0.029, Math.abs(hz) - 0.04);
    out.len = Math.min(out.len, 0.001 + 0.03 * smooth(0.018, 0.045, e));
    col.lerp(C(0x0d0b0b), smooth(0.024, 0.016, e));
    out.grizzle *= smooth(0.02, 0.034, e);
    // Brows, standing out over the eyes.
    if (b.coat[3] > 0.02 && hy > 0.046 && hy < 0.075 && hx > 0.05 && Math.abs(hz) > 0.014 && Math.abs(hz) < 0.056) {
      out.len = 0.03; out.lay = 0.35;
      if (look.breed === 'millie') col.lerp(C(0x6a625b), 0.5);
    }
    // The hair thins out toward the nose.
    out.len *= 1 - 0.8 * smooth(0.055 + 0.075 * b.muzzle, 0.06 + 0.12 * b.muzzle, hx);
    if (hx > 0.075 && Math.abs(hy + 0.021) < 0.006 && look.breed !== 'fluffy') col.lerp(C(0x15100f), 0.7);
  }
}

/** Tofu: a dilute calico. White below, ginger-cream and soft gray in patches above, a ringed tail. */
function tofuCoat(p: Plan, x: number, y: number, z: number, hx: number, hy: number, hz: number, bone: number, isHead: boolean, isEar: boolean, isTail: boolean, leg: number, ny: number, n1: number, n2: number, out: Spot) {
  const white = 0xf6f2ec, ginger = C(0xc79058), gray = C(0x5f5654);
  const col = out.col.set(white);
  const w = (n2 - 0.5) * 0.018 + (n1 - 0.5) * 0.02;
  if (isEar) { col.set(z < 0 ? 0x86705f : 0x655b58); return; }
  if (isHead) {
    // Gray over the crown, ginger round the eyes and temples, and a white blaze that comes down
    // between the eyes and opens over the cheeks.
    const az = Math.abs(hz);
    const blaze = 0.005 * smooth(0.0, 0.03, hx) + 0.07 * smooth(0.03, -0.012, hy) * smooth(-0.02, 0.03, hx);
    const cap = smooth(blaze - 0.003, blaze + 0.005, az + w * 0.35) * smooth(-0.036, -0.018, hy + w * 0.6);
    const crown = smooth(0.056, 0.042, hx + w * 1.4) * smooth(0.034, 0.05, hy + w);
    const cheek = smooth(0.012, -0.012, hx + w) * (hz > 0 ? 0.9 : 0.5);
    col.lerp(ginger.lerp(C(0xd9a671), 0.35 * smooth(0.0, 0.05, hx)).lerp(gray, Math.max(crown, cheek)), Math.max(cap, crown * smooth(0.0, 0.006, az + w * 0.3)));
    return;
  }
  if (isTail) {
    const f = (p.tail[0] - x) / (p.tailSeg * TAILS);
    col.copy(ginger).lerp(C(0x3f3836), Math.max(smooth(0.4, 0.75, Math.sin(f * 29 + n1) * 0.5 + 0.5) * (0.3 + 0.6 * f), smooth(0.88, 0.96, f)));
    return;
  }
  // The saddle: ginger with charcoal along the spine, over the hips to the thigh, ragged against the white.
  const back = p.Y(0.5);
  const edge = back - 0.018 - 0.075 * smooth(p.X(0.0), p.X(-0.22), x) + w * 2.6;
  const saddle = smooth(edge - 0.008, edge + 0.01, y) * (bone === B.neck || x > p.X(0.17) ? smooth(0.1, 0.5, ny) * 0.9 : 1);
  const spine = smooth(0.34, 0.58, n1 * 0.75 + n2 * 0.3) * smooth(back - 0.02, back + 0.04, y) * (0.55 + 0.45 * smooth(p.X(-0.22), p.X(-0.02), x));
  const flank = leg >= 2 ? smooth(0.03, 0.0, Math.hypot(x - p.X(-0.2), (y - p.Y(0.31)) * 1.1) - 0.018 + w) : 0;
  col.lerp(ginger.lerp(C(0xdca873), 0.35 * n2).lerp(gray, spine), saddle).lerp(gray, flank * 0.85);
}

/** Which way the coat lies: back along the body and down, forward and down off the chin. */
function combAt(b: Build, p: Plan, x: number, y: number, z: number, bone: number, n: V3, len: number): V3 {
  let c: V3;
  const h = b.head, hx = (x - p.head[0]) / h, hy = (y - p.head[1]) / h;
  if (bone >= B.earL && bone <= B.earRt) c = b.ears === 'prick' || b.ears === 'cat' ? [-0.3, 1, 0] : [0.1, -0.8, Math.sign(z) * 0.5];
  else if (bone === B.head) {
    if (hy < -0.01) c = [0.15, -1, Math.sign(z) * 0.3];
    else if (hx > 0.05 && hy > 0.04) c = [0.75, 0.25, Math.sign(z) * 0.6];
    else c = [-0.9, 0.15, Math.sign(z) * 0.7];
  } else if (bone >= B.tail && bone < B.legs) c = [-1, -0.35, 0];
  else if (bone >= B.legs) c = [-0.35, -1, 0];
  else c = [-1, -0.55 - (y < p.Y(0.47) ? 0.7 : 0), 0];
  // Scruffy coats go their own way a little, tuft by tuft.
  const mess = 0.9 * smooth(0.012, 0.03, len);
  c[0] += (noise(x * 45, y * 45, z * 45) - 0.5) * 2 * mess;
  c[1] += (noise(x * 45 + 17, y * 45, z * 45) - 0.5) * 2 * mess;
  c[2] += (noise(x * 45, y * 45 + 31, z * 45) - 0.5) * 2 * mess;
  const d = c[0] * n[0] + c[1] * n[1] + c[2] * n[2];
  const t: V3 = [c[0] - n[0] * d, c[1] - n[1] * d, c[2] - n[2] * d];
  const l = Math.hypot(...t) || 1;
  return [t[0] / l, t[1] / l, t[2] / l];
}

// ---- Ears ----------------------------------------------------------------------------
/** An ear's center line, from root to tip, and its half-width along the way (head units). */
function earShape(kind: Build['ears'], side: number): { line: V3[]; width: number[]; across: V3; cup: number } {
  const s = side;
  switch (kind) {
    case 'cat': return { line: [[-0.014, 0.05, s * 0.05], [-0.016, 0.08, s * 0.064], [-0.017, 0.106, s * 0.074], [-0.019, 0.127, s * 0.08]], width: [0.04, 0.034, 0.02, 0.003], across: [0.55, 0.35 * -1, -s * 0.8], cup: 0.35 };
    case 'prick': return { line: [[-0.025, 0.066, s * 0.045], [-0.03, 0.105, s * 0.056], [-0.034, 0.142, s * 0.064], [-0.036, 0.172, s * 0.066]], width: [0.032, 0.034, 0.023, 0.004], across: [0.6, 0, -s * 0.8], cup: 0.4 };
    case 'rose': return { line: [[-0.03, 0.062, s * 0.05], [-0.05, 0.078, s * 0.068], [-0.078, 0.068, s * 0.078], [-0.1, 0.045, s * 0.08]], width: [0.026, 0.028, 0.02, 0.004], across: [0.4, 0.9, 0], cup: 0.2 };
    case 'drop': return { line: [[-0.022, 0.066, s * 0.05], [-0.018, 0.058, s * 0.082], [-0.006, 0.018, s * 0.09], [0.004, -0.024, s * 0.084]], width: [0.03, 0.038, 0.037, 0.012], across: [1, 0, 0], cup: 0.12 };
    // Millie: her right ear stands out to the side with a bent tip, her left folds over.
    default: return s > 0
      ? { line: [[-0.026, 0.066, 0.046], [-0.034, 0.09, 0.084], [-0.036, 0.086, 0.128], [-0.03, 0.06, 0.16]], width: [0.038, 0.046, 0.034, 0.005], across: [1, 0.05, 0.1], cup: 0.16 }
      : { line: [[-0.022, 0.07, -0.046], [-0.022, 0.092, -0.074], [-0.006, 0.068, -0.1], [0.01, 0.012, -0.102]], width: [0.038, 0.046, 0.04, 0.008], across: [1, 0.1, 0], cup: 0.14 };
  }
}

function earSurface(b: Build, p: Plan, side: number): Surface {
  const e = earShape(b.ears, side), h = b.head;
  const curve = new THREE.CatmullRomCurve3(e.line.map((q) => new THREE.Vector3(p.head[0] + q[0] * h, p.head[1] + q[1] * h, q[2] * h)));
  const NL = 9, NA = 12, pos: number[] = [], index: number[] = [], si: number[] = [], sw: number[] = [];
  const t = new THREE.Vector3(), a = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3();
  const root = side < 0 ? B.earL : B.earR;
  for (let i = 0; i <= NL; i++) {
    const u = i / NL;
    curve.getPoint(u, c); curve.getTangent(u, t);
    a.fromArray(e.across).normalize();
    a.addScaledVector(t, -a.dot(t)).normalize();
    n.crossVectors(a, t).normalize();
    const f = u * 3, k = Math.min(2, Math.floor(f));
    const w = (e.width[k] + (e.width[k + 1] - e.width[k]) * (f - k)) * h;
    const thick = 0.0055 * h * (1 - 0.6 * u);
    for (let j = 0; j < NA; j++) {
      const q = (j / NA) * Math.PI * 2, cu = Math.cos(q);
      // Cupped: the edges curl to one side.
      const off = Math.sin(q) * thick + e.cup * w * (cu * cu - 0.5) * (side > 0 ? 1 : -1);
      pos.push(c.x + a.x * cu * w + n.x * off, c.y + a.y * cu * w + n.y * off, c.z + a.z * cu * w + n.z * off);
      const tip = smooth(0.3, 0.75, u), base = 1 - smooth(0, 0.18, u);
      si.push(B.head, root, root + 1, 0); sw.push(base, (1 - base) * (1 - tip), (1 - base) * tip, 0);
    }
  }
  for (let i = 0; i < NL; i++) for (let j = 0; j < NA; j++) {
    const q0 = i * NA + j, q1 = i * NA + ((j + 1) % NA), q2 = q0 + NA, q3 = q1 + NA;
    index.push(q0, q1, q2, q1, q3, q2);
  }
  const tip = NL * NA;
  for (let j = 1; j < NA - 1; j++) index.push(tip, tip + j, tip + j + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // Normals must point away from the ear's own middle; flip the winding if this side came out inside out.
  let sum = 0;
  const nor = g.attributes.normal.array as Float32Array;
  for (let i = 0; i <= NL; i++) for (let j = 0; j < NA; j++) {
    const v = (i * NA + j) * 3, o = (i * NA + ((j + NA / 2) % NA)) * 3;
    for (let d = 0; d < 3; d++) sum += nor[v + d] * (pos[v + d] - pos[o + d]);
  }
  if (sum < 0) { for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]; for (let i = 0; i < nor.length; i++) nor[i] = -nor[i]; }
  return { position: new Float32Array(pos), normal: nor, skinIndex: new Uint16Array(si), skinWeight: new Float32Array(sw), index };
}

// ---- Cats' eyes -------------------------------------------------------------------------
/**
  Set into the head: only the front of each ball shows, between a sloping upper lid and a lower
  one, which makes the opening an almond. `eyes` sits at eye height on the head bone.
*/
function catEyes(eyes: THREE.Group, prims: Prim[], p: Plan, h: number, iris: number, look: AnimalLook, { M, sphere }: Parts) {
  const R = 0.0205 * h, eyeY = 0.019 * h, up = new THREE.Vector3(0, 1, 0);
  const lidMat = M(new THREE.Color(look.breed === 'tofu' ? 0x9c7a5c : look.fur).lerp(new THREE.Color(0x2a201a), 0.72).getHex(), 0.75);
  const lid = (r: number, open: number) => new THREE.SphereGeometry(r, 18, 7, 0, Math.PI * 2, 0, open);
  for (const s of [-1, 1]) {
    const out = new THREE.Vector3(0.87, 0.1, s * 0.48).normalize();
    // Walk in to the skin, then sink most of the ball behind it.
    const at = new THREE.Vector3(0.052 * h, 0, s * 0.0375 * h).addScaledVector(out, 0.05);
    for (let k = 0; k < 16; k++) at.addScaledVector(out, -bodyDistance(prims, p.head[0] + at.x, p.head[1] + eyeY + at.y, at.z) * 0.9);
    at.addScaledVector(out, -R * 0.8);
    const eye = new THREE.Group();
    eye.position.copy(at);
    eye.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), out);
    eyes.add(eye);
    const ball = sphere(R, M(iris, 0.16, 0, surface('eye')), 18, 12);
    eye.add(ball);
    // A tall pupil lying on the ball, and a glint.
    const pupil = sphere(R * 0.5, M(0x050506, 0.1, 0, surface('eye')), 12, 10);
    pupil.scale.set(0.3, 1.12, 0.62);
    // The eyes sit turned out, but look ahead.
    const gaze = new THREE.Group();
    gaze.quaternion.setFromUnitVectors(out, new THREE.Vector3(0.95, 0.1, s * 0.27).normalize()).premultiply(eye.quaternion.clone().invert()).multiply(eye.quaternion);
    pupil.position.x = R * 0.885;
    gaze.add(pupil);
    eye.add(gaze);
    const glint = sphere(R * 0.15, M(0xffffff, 0.2), 6, 5);
    glint.position.set(R * 0.97, R * 0.27, s * -R * 0.16);
    gaze.add(glint);
    // Lids: caps just proud of the ball; the outer corner sits higher.
    for (const [side, rim] of [[1, 1.13], [-1, 0.92]]) {
      const cap = new THREE.Mesh(lid(R * 1.05, rim), lidMat);
      cap.quaternion.setFromUnitVectors(up, new THREE.Vector3(-0.08, side, side * -s * 0.24).normalize());
      eye.add(cap);
    }
  }
}

// ---- Collars ---------------------------------------------------------------------------
/** Where on the neck the collar sits, 0 at the shoulders to 1 at the skull. */
const collarAt = (b: Build) => (b.cat ? 0.5 : 0.45);
const COLLAR_W = 0.028;

/** A band that follows the neck's real outline, just proud of the skin (in the neck bone's space). */
function collarBand(prims: Prim[], p: Plan, along: number) {
  const dx = p.head[0] - p.neck[0], dy = p.head[1] - p.neck[1], l = Math.hypot(dx, dy);
  const t = [dx / l, dy / l], u = [-t[1], t[0]];
  const near = prims.filter((q) => q.bone <= B.head);
  const N = 32, pos: number[] = [], idx: number[] = [];
  let throat: [number, number] = [0, 0];
  // The band's section, from its lower edge over the outside to its upper edge.
  const section = [[-0.5, 0.0], [-0.46, 0.007], [0, 0.0085], [0.46, 0.007], [0.5, 0.0]];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    for (const [w, out] of section) {
      const ax = dx * along + t[0] * w * COLLAR_W, ay = dy * along + t[1] * w * COLLAR_W;
      let r = 0.02;
      for (let k = 0; k < 14; k++) {
        const d = bodyDistance(near, p.neck[0] + ax + u[0] * c * r, p.neck[1] + ay + u[1] * c * r, s * r);
        r = Math.min(0.13, r - d);
      }
      const R = r + out;
      pos.push(ax + u[0] * c * R, ay + u[1] * c * R, s * R);
      if (i === N / 2 && w === 0) throat = [ax + u[0] * c * R, ay + u[1] * c * R];
    }
  }
  const W = section.length;
  for (let i = 0; i < N; i++) for (let k = 0; k < W - 1; k++) {
    const q0 = i * W + k, q1 = ((i + 1) % N) * W + k;
    idx.push(q0, q1, q0 + 1, q1, q1 + 1, q0 + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return { geometry, throat };
}

// ---- Geometry ------------------------------------------------------------------------
const cache = new Map<string, THREE.BufferGeometry>();

function strongest(s: Surface, v: number) {
  let best = 0;
  for (let k = 1; k < 4; k++) if (s.skinWeight[v * 4 + k] > s.skinWeight[v * 4 + best]) best = k;
  return s.skinIndex[v * 4 + best];
}

function animalGeometry(look: AnimalLook, fine: boolean) {
  const key = JSON.stringify([look.breed, look.fur, look.dark, look.muzzle, look.paws, look.chest, look.harness, fine]);
  const hit = cache.get(key);
  if (hit) return hit;
  const b = BUILDS[look.breed], p = plan(b), prims = primsFor(b, p);
  // The head on a finer grid than the body, joined inside the neck's fur.
  const cut = (x: number, y: number) => (x - p.neck[0]) * 0.6 + (y - p.neck[1]) * 0.8 - 0.085 * b.neck;
  const lap = fine ? 0.006 : 0.01;
  const upper = prims.filter((q) => q.bone === B.head || q.bone === B.neck || q.bone === B.front);
  const headS = buildSurface(upper, { step: fine ? 0.0098 : 0.0125, keep: (x, y) => cut(x, y) > -lap });
  const bodyS = buildSurface(prims, { step: fine ? 0.015 : 0.0185, keep: (x, y) => cut(x, y) < lap });
  const skin = joinSurfaces([headS, bodyS, earSurface(b, p, -1), earSurface(b, p, 1)]);
  const parts: Surface[] = [skin];
  let harnessFrom = skin.position.length / 3;
  if (look.harness !== undefined) {
    const vest = harnessRegion(b, p);
    parts.push(buildSurface(prims, { step: b.cat ? 0.0088 : 0.0105, offset: b.cat ? 0.0045 : 0.0075, region: (x, y, z) => vest(x, y, z).d }));
  }
  const all = joinSurfaces(parts);
  const n = all.position.length / 3;
  const color = new Float32Array(n * 3), fur = new Float32Array(n * 4), comb = new Float32Array(n * 3);
  const spot: Spot = { col: new THREE.Color(), len: 0, lay: 0, grizzle: 0, kind: 0 };
  const vest = look.harness !== undefined ? harnessRegion(b, p) : null;
  for (let v = 0; v < n; v++) {
    const x = all.position[v * 3], y = all.position[v * 3 + 1], z = all.position[v * 3 + 2];
    const nn: V3 = [all.normal[v * 3], all.normal[v * 3 + 1], all.normal[v * 3 + 2]];
    const bone = strongest(all, v);
    if (v >= harnessFrom) {
      const r = vest!(x, y, z);
      // The shader draws the binding from the distance to the rim, so it stays crisp.
      spot.col.set(r.strap ? 0x17171a : look.harness!); spot.len = r.d; spot.kind = 2; spot.lay = 1; spot.grizzle = b.cat ? 1 : 0;
    } else {
      coatAt(look, b, p, x, y, z, bone, nn[1], spot);
      // Pink inside a cat's or a prick-eared dog's ears.
      if (bone >= B.earL && bone <= B.earRt && (b.ears === 'cat' || b.ears === 'prick') && nn[0] > 0.25) { spot.col.lerp(C(0xd9a294), 0.75); spot.len = 0.003; }
      // Pressed flat under the harness and the collar, and parted just above it, so they sit on the coat.
      if (vest) spot.len = Math.min(spot.len, 0.002 + 0.05 * smooth(0.002, 0.03, vest(x, y, z).d));
      if (look.collar !== undefined && (bone === B.neck || bone === B.head || bone === B.front)) {
        const dx = p.head[0] - p.neck[0], dy = p.head[1] - p.neck[1], l = Math.hypot(dx, dy);
        const from = ((x - p.neck[0]) * dx + (y - p.neck[1]) * dy) / l - collarAt(b) * l;
        const gap = Math.max(0, Math.abs(from) - COLLAR_W * 0.5);
        spot.len = Math.min(spot.len, 0.002 + (from > 0 ? 0.42 : 1.2) * gap);
      }
    }
    color[v * 3] = spot.col.r; color[v * 3 + 1] = spot.col.g; color[v * 3 + 2] = spot.col.b;
    // Lengths are for the animal at its own scale.
    fur[v * 4] = spot.len; fur[v * 4 + 1] = spot.lay; fur[v * 4 + 2] = spot.grizzle; fur[v * 4 + 3] = spot.kind;
    comb.set(combAt(b, p, x, y, z, bone, nn, spot.len), v * 3);
  }
  const g = surfaceGeometry(all);
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('aFur', new THREE.BufferAttribute(fur, 4));
  g.setAttribute('aComb', new THREE.BufferAttribute(comb, 3));
  cache.set(key, g);
  return g;
}

/** Distance to a line from a to b in the side view, less a half-width. */
function strapDistance(x: number, y: number, ax: number, ay: number, bx: number, by: number, w: number) {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t) - w;
}

/**
  Where a harness lies: negative inside. Dogs wear a saddle over the withers with a strap
  round the chest and a girth behind the elbows (`strap`, plain black); cats a soft vest that
  goes all the way round, with holes for the front legs and a binding of its own color.
*/
function harnessRegion(b: Build, p: Plan) {
  if (b.cat) {
    const dx = p.head[0] - p.neck[0], dy = p.head[1] - p.neck[1], l = Math.hypot(dx, dy);
    const leg = p.legs[1];
    return (x: number, y: number, z: number) => {
      // Cut low at the throat, so the collar has the neck to itself.
      const scoop = 0.034 + 0.022 * smooth(p.Y(0.5), p.Y(0.42), y);
      const neckline = ((x - p.neck[0]) * dx + (y - p.neck[1]) * dy) / l - (collarAt(b) * l - scoop);
      // The hem: longest along the spine, cut away over the flanks, and a band under the chest behind the elbows.
      const flank = smooth(p.Y(0.56), p.Y(0.47), y), under = smooth(p.Y(0.41), p.Y(0.35), y);
      const back = p.X(-0.005) + 0.046 * flank - 0.016 * under - x;
      // Roomy round each front leg, from the shoulder down, so that it can swing.
      const t = Math.max(0, Math.min(1, (leg.hip[1] - 0.012 - y) / (leg.hip[1] - leg.mid[1])));
      const hole = 0.074 - Math.hypot(x - 0.004 - (leg.hip[0] + (leg.mid[0] - leg.hip[0]) * t), Math.max(0, y - leg.hip[1] + 0.006) * 0.86, Math.max(0, 0.1 - Math.abs(z)) * 0.6);
      return { d: Math.max(neckline, back, hole, p.Y(0.27) - y), strap: false };
    };
  }
  const x0 = p.X(0.0), x1 = p.X(0.155), low = p.Y(0.462);
  return (x: number, y: number, _z: number) => {
    // The saddle: rounded corners, a little shorter in front.
    const qx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + 0.03, qy = low + (x - x0) * 0.16 - y + 0.03;
    const saddle = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0.03;
    const chest = strapDistance(x, y, p.X(0.11), p.Y(0.497), p.X(0.32), p.Y(0.442), 0.0215);
    const girth = strapDistance(x, y, p.X(0.05), p.Y(0.5), p.X(0.03), p.Y(0.2), 0.0125);
    return { d: Math.min(saddle, chest, girth), strap: saddle > 0 && girth < 0.001 };
  };
}

// ---- The living model ----------------------------------------------------------------
export interface AnimalModel {
  group: THREE.Group;
  body: THREE.Object3D;
  head: THREE.Object3D;
  tail: THREE.Object3D;
  collarAnchor: THREE.Object3D;
  mouthAnchor: THREE.Object3D;
  animate: (t: number, s: AnimalState) => void;
}

export interface Parts {
  M: (color: number, rough?: number, metal?: number, extra?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.Material;
  sphere: (r: number, m: THREE.Material, ws?: number, hs?: number) => THREE.Mesh;
}

/** `legPhase`: when each foot lands in a stride (front left, front right, hind left, hind right). */
const GAITS = {
  walk: { phase: [0.25, 0.75, 0, 0.5], duty: 0.62 },
  trot: { phase: [0.5, 0, 0, 0.5], duty: 0.44 },
  gallop: { phase: [0.5, 0.6, 0, 0.12], duty: 0.3 },
};

/** The stride for a ground speed (at the animal's own scale): how it blends the gaits, and how long it is. */
export function strideFor(v: number) {
  const trot = smooth(1.1, 1.7, v), gallop = smooth(3.4, 4.4, v);
  const mix = (a: number, b: number, c: number) => (a + (b - a) * trot) * (1 - gallop) + c * gallop;
  return {
    gallop,
    duty: mix(GAITS.walk.duty, GAITS.trot.duty, GAITS.gallop.duty),
    phase: [0, 1, 2, 3].map((i) => mix(GAITS.walk.phase[i], GAITS.trot.phase[i], GAITS.gallop.phase[i])),
    length: Math.min(1.9, 0.5 + 0.26 * v),
    lift: Math.min(0.13, 0.035 + 0.026 * v),
  };
}

export function buildAnimal(look: AnimalLook, parts: Parts, fine = false): AnimalModel {
  const { M, sphere } = parts;
  const b = BUILDS[look.breed], p = plan(b);
  const group = new THREE.Group();
  const bones: THREE.Bone[] = Array.from({ length: BONES }, () => new THREE.Bone());
  const rest: V3[] = Array.from({ length: BONES }, () => [0, 0, 0] as V3);
  const link = (i: number, parent: number | null, at: V3) => {
    rest[i] = at;
    const o = parent === null ? [0, 0, 0] : rest[parent];
    bones[i].position.set(at[0] - o[0], at[1] - o[1], at[2] - o[2]);
    (parent === null ? group : bones[parent]).add(bones[i]);
  };
  link(B.body, null, p.body);
  link(B.front, B.body, p.front);
  link(B.rear, B.body, p.rear);
  link(B.neck, B.front, p.neck);
  link(B.head, B.neck, p.head);
  for (const [root, side] of [[B.earL, -1], [B.earR, 1]] as const) {
    const e = earShape(b.ears, side), h = b.head;
    const at = (q: V3): V3 => [p.head[0] + q[0] * h, p.head[1] + q[1] * h, q[2] * h];
    link(root, B.head, at(e.line[0]));
    link(root + 1, root, at(e.line[1]));
  }
  for (let i = 0; i < TAILS; i++) link(B.tail + i, i ? B.tail + i - 1 : B.rear, [p.tail[0] - i * p.tailSeg, p.tail[1], 0]);
  p.legs.forEach((l, i) => {
    const o = B.legs + i * 4;
    link(o, l.front ? B.front : B.rear, l.hip);
    link(o + 1, o, l.mid);
    link(o + 2, o + 1, l.end);
    link(o + 3, o + 2, l.paw);
  });
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const mesh = furMesh(animalGeometry(look, fine), skeleton, 0.95);
  group.add(mesh);

  // ---- Eyes, nose, collar: small hard things that ride on the bones ----
  const head = bones[B.head], h = b.head;
  const eyes = new THREE.Group();
  const ex = 0.074, ey = b.cat ? 0.019 : 0.03, ez = 0.0385;
  eyes.position.set(0, ey * h, 0);
  head.add(eyes);
  const R = 0.0165 * h;
  const iris = look.eyes ?? (b.cat ? 0xa9b04a : 0x6b3a16);
  if (b.cat) catEyes(eyes, primsFor(b, p), p, h, iris, look, { M, sphere });
  else for (const s of [-1, 1]) {
    const out = new THREE.Vector3(0.82, 0.1, s * 0.56).normalize();
    const put = (r: number, m: THREE.Material, push: number) => {
      const ball = sphere(r, m, 14, 10);
      ball.position.set(ex * h, 0, s * ez * h).addScaledVector(out, push);
      ball.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), out);
      eyes.add(ball);
    };
    put(R, M(0x0b0908, 0.2, 0, surface('eye')), 0);
    put(R * 0.86, M(iris, 0.2, 0, surface('eye')), R * 0.23);
    put(R * 0.5, M(0x050506, 0.1, 0, surface('eye')), R * 0.64);
    const glint = sphere(R * 0.13, M(0xffffff, 0.2), 6, 5);
    glint.position.set(ex * h, R * 0.42, s * ez * h).addScaledVector(out, R * 0.98);
    eyes.add(glint);
  }
  const nose = sphere(b.cat ? 0.0085 * h : 0.0185 * h * Math.sqrt(b.snout), M(b.cat ? 0xd98f86 : 0x0b0b0d, 0.35, 0, surface('leather')), 14, 10);
  if (b.cat) { nose.position.set(0.0955 * h, 0.0005 * h, 0); nose.scale.set(0.7, 0.75, 1.05); }
  else {
    const nx = (0.06 + 0.105 * b.muzzle + 0.029 * b.snout) * h;
    nose.position.set(nx, 0.008 * h, 0);
    nose.scale.set(0.85, 0.85, 1.12);
    for (const s of [-1, 1]) {
      const nostril = sphere(0.0045 * h, M(0x000000, 0.9), 6, 5);
      nostril.position.set(nx + 0.013 * h, 0.006 * h, s * 0.0085 * h);
      head.add(nostril);
    }
  }
  head.add(nose);
  const mouthAnchor = new THREE.Object3D();
  if (b.cat) mouthAnchor.position.set(0.088 * h, -0.02 * h, 0);
  else mouthAnchor.position.set((0.06 + 0.095 * b.muzzle) * h, -0.024 * h, 0);
  head.add(mouthAnchor);
  if (b.cat) {
    // The mouth: a short line down from the nose, parting to either side.
    const line = M(0x8a5a52, 0.8);
    const near = primsFor(b, p).filter((q) => q.bone === B.head);
    const onLip = (y: number, z: number) => {
      let x = 0.13 * h;
      for (let k = 0; k < 14; k++) x -= bodyDistance(near, p.head[0] + x, p.head[1] + y * h, z * h) * 0.9;
      return new THREE.Vector3(x + 0.0006 * h, y * h, z * h);
    };
    const stroke = (y0: number, z0: number, y1: number, z1: number) => {
      const a = onLip(y0, z0), c = onLip(y1, z1);
      const m = sphere(0.0011 * h, line, 6, 5);
      m.position.copy(a).add(c).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize());
      m.scale.y = (a.distanceTo(c) / (0.0022 * h)) * 1.25;
      head.add(m);
    };
    stroke(-0.006, 0, -0.0185, 0);
    for (const s of [-1, 1]) { stroke(-0.0185, 0, -0.0238, s * 0.0065); stroke(-0.0238, s * 0.0065, -0.0243, s * 0.0135); stroke(-0.0243, s * 0.0135, -0.0205, s * 0.0215); stroke(-0.0205, s * 0.0215, -0.0145, s * 0.0275); }
    const wm = M(0xf4f1ea, 0.5);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const w = new THREE.Mesh(whisker(), wm);
      w.position.set(0.079 * h, (-0.009 - i * 0.004) * h, s * 0.029 * h);
      w.rotation.set(0, s > 0 ? -2.05 + i * 0.12 : 2.05 - i * 0.12, 0.12 - i * 0.14);
      head.add(w);
    }
  }
  const neck = bones[B.neck];
  const nd = [p.head[0] - p.neck[0], p.head[1] - p.neck[1]];
  const along = collarAt(b), prims = primsFor(b, p);
  if (look.collar !== undefined) {
    const c = collarBand(prims, p, along);
    const band = new THREE.Mesh(c.geometry, M(look.collar, 0.6, 0, surface('leather')));
    neck.add(band);
    const tag = sphere(0.017, M(look.breed === 'millie' ? 0xf0cf1e : 0xd8b04a, 0.4, look.breed === 'millie' ? 0 : 0.7), 14, 8);
    tag.scale.set(0.25, 1.1, 1);
    tag.position.set(c.throat[0] + 0.012, c.throat[1] - 0.026, 0);
    if (b.cat) {
      // A cat's chest runs straight down from the collar: lay the tag on it.
      const y = p.neck[1] + c.throat[1] - 0.02;
      let x = p.neck[0] + c.throat[0] + 0.06;
      for (let k = 0; k < 16; k++) x -= (bodyDistance(prims, x, y, 0) - 0.013) * 0.9;
      tag.position.set(x - p.neck[0], y - p.neck[1], 0);
    }
    neck.add(tag);
  }
  const collarAnchor = new THREE.Object3D();
  if (look.harness !== undefined) {
    // The ring on the harness's back, where the leash clips on.
    collarAnchor.position.set(p.X(0.075) - p.front[0], p.Y(0.6) + 0.022 * b.girth - p.front[1], 0);
    bones[B.front].add(collarAnchor);
    const top = (x: number) => {
      let y = p.Y(0.7);
      for (let k = 0; k < 12; k++) y -= bodyDistance(prims, x, y, 0);
      return y + 0.006;
    };
    const ax = p.X(0.07), ay = top(ax);
    collarAnchor.position.set(ax - p.front[0], ay + 0.014 - p.front[1], 0);
    const steel = M(0xb9bdc2, 0.3, 0.85), webbing = M(0x141416, 0.8, 0, surface('cloth'));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0105, 0.0022, 6, 16), steel);
    ring.position.copy(collarAnchor.position).y -= 0.004;
    bones[B.front].add(ring);
    if (!b.cat) {
      // A grab handle along the back, and a roll of bags hanging at her side.
      const x2 = p.X(0.1), x3 = p.X(0.148);
      const grip = new THREE.CatmullRomCurve3([[x2, top(x2) - 0.004], [x2 + 0.006, top(x2) + 0.013], [x3 - 0.006, top(x3) + 0.013], [x3, top(x3) - 0.004]].map(([x, y]) => new THREE.Vector3(x - p.front[0], y - p.front[1], 0)));
      const handle = new THREE.Mesh(new THREE.TubeGeometry(grip, 14, 0.0052, 7), webbing);
      handle.scale.z = 1.7;
      bones[B.front].add(handle);
      const px = p.X(0.045), py = p.Y(0.512);
      let pz = 0.13;
      for (let k = 0; k < 12; k++) pz -= bodyDistance(prims, px, py, pz);
      const bag = M(look.collar ?? look.harness, 0.5, 0, surface('leather'));
      const roll = sphere(0.0155, bag, 12, 8);
      roll.scale.set(1.5, 0.9, 0.9);
      roll.position.set(px - p.front[0], py - p.front[1], pz + 0.019);
      bones[B.front].add(roll);
      for (const [ox, oy] of [[-1, 1], [-1, -1], [1, 1], [1, -1]]) {
        const knob = sphere(0.0095, bag, 10, 7);
        knob.position.set(px - p.front[0] + ox * 0.0205, py - p.front[1] + oy * 0.0085, pz + 0.019);
        bones[B.front].add(knob);
      }
    }
  } else {
    collarAnchor.position.set(nd[0] * along - 0.045, nd[1] * along + 0.05, 0);
    neck.add(collarAnchor);
  }
  group.scale.setScalar(look.scale);

  // ---- Movement ------------------------------------------------------------------------
  const legRest = p.legs.map((l) => ({
    ...l,
    l1: Math.hypot(l.mid[0] - l.hip[0], l.mid[1] - l.hip[1]), a1: Math.atan2(l.mid[1] - l.hip[1], l.mid[0] - l.hip[0]),
    l2: Math.hypot(l.end[0] - l.mid[0], l.end[1] - l.mid[1]), a2: Math.atan2(l.end[1] - l.mid[1], l.end[0] - l.mid[0]),
    // From the paw up to the wrist or hock.
    up: [l.end[0] - l.paw[0], l.end[1] - l.paw[1]] as [number, number],
  }));
  const foot = legRest.map(() => ({ x: 0, y: 0, meta: 0, toe: 0, out: 0 }));
  const seed = Math.random() * 50;
  let lastT = Number.NaN, cycle = Math.random(), wagP = 0, swimP = 0;
  let sitK = 0, lieK = 0, curlK = 0, crouchK = 0, leapK = 0, rearK = 0, upK = 0, moveK = 0, airK = 0, swimK = 0, digK = 0, peeK = 0, turnK = 0, lookK = 0, vK = 0;
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const chance = (k: number) => { const n = Math.sin(k * 127.1 + seed * 31.7) * 43758.5453; return n - Math.floor(n); };
  // Loose parts trail behind the body on springs: the tail joint by joint, and the ears.
  const spring = () => ({ x: 0, v: 0 });
  const pull = (o: { x: number; v: number }, want: number, w: number, damp: number, dt: number) => {
    for (let k = 0; k < 2; k++) { o.v += ((want - o.x) * w * w - o.v * 2 * damp * w) * dt * 0.5; o.x += o.v * dt * 0.5; }
    return o.x;
  };
  const tailYaw = Array.from({ length: TAILS }, spring), tailLift = Array.from({ length: TAILS }, spring), earLag = spring(), surge = spring();
  let lastYaw = Number.NaN, yawRate = 0, idleT = 0, sniffK = 0, bowK = 0, washK = 0, gazeK = 0, shiftK = 0, winded = 0;

  const animate: AnimalModel['animate'] = (t, s) => {
    const first = !Number.isFinite(lastT);
    const dt = first ? 0 : Math.max(0, Math.min(0.1, t - lastT));
    lastT = t;
    const to = (k: number, want: number, rate: number) => (first ? want : k + (want - k) * (1 - Math.exp(-dt * rate)));
    const v = s.speed / look.scale;
    const moving = s.speed > 0.12;
    const busy = moving || s.swim || s.air || s.dig || s.peeing;
    const resting = busy || s.crouch ? 0 : Math.min(2, s.rest ?? 0);
    lieK = to(lieK, resting === 2 ? 1 : 0, resting === 2 ? 2.6 : 9);
    sitK = to(sitK, resting === 1 || (resting === 2 && lieK < 0.35) ? 1 : 0, resting ? 3.2 : 9);
    curlK = to(curlK, !busy && !s.crouch && s.rest === 3 ? 1 : 0, s.rest === 3 ? 1.6 : 6);
    crouchK = to(crouchK, busy ? 0 : (s.crouch ?? 0), 9);
    leapK = to(leapK, s.air && s.leap !== undefined ? 1 : 0, 18);
    rearK = to(rearK, busy ? 0 : (s.rear ?? 0), 9);
    upK = to(upK, Math.max(-0.7, Math.min(0.9, s.lookUp ?? 0)), 6);
    moveK = to(moveK, moving && !s.swim && !s.air ? 1 : 0, 12);
    airK = to(airK, s.air && !s.swim ? 1 : 0, 16);
    swimK = to(swimK, s.swim ? 1 : 0, 7);
    digK = to(digK, s.dig ? 1 : 0, 9);
    peeK = to(peeK, s.peeing ? 1 : 0, 8);
    turnK = to(turnK, Math.max(-1, Math.min(1, s.turn ?? 0)) * (moving ? 1 : 0), 8);
    lookK = to(lookK, Math.max(-1.1, Math.min(1.1, s.look ?? 0)), 5);
    vK = to(vK, v, 14);
    const st = strideFor(vK);
    cycle = (cycle + (dt * vK) / st.length) % 1;
    wagP += dt * (5 + s.wag * 13);
    swimP += dt * (7 + Math.min(4, vK) * 1.4);

    const yk = Math.max(0, Math.min(1, s.yank ?? 0));
    const land = Math.sin(Math.max(0, Math.min(1, (s.landT ?? 0) / 0.22)) * Math.PI);
    const bark = Math.max(0, Math.min(1, (s.barkT ?? 0) / 0.24));
    const sit = sitK * (1 - lieK), lie = lieK, curl = curlK * lieK, still = 1 - Math.max(moveK, airK, swimK, digK);
    const wiggle = crouchK * Math.sin(t * 15) * (0.35 + 0.65 * Math.max(0, Math.sin(t * 2.4 + 1)));
    const tau = Math.PI * 2, cy = cycle * tau;
    // How fast it is turning, and speeding up or braking.
    const yawNow = group.rotation.y;
    if (dt > 0 && Number.isFinite(lastYaw)) yawRate += (Math.max(-6, Math.min(6, wrap(yawNow - lastYaw) / dt)) - yawRate) * Math.min(1, dt * 14);
    lastYaw = yawNow;
    const rush = dt > 0 ? pull(surge, Math.max(-1, Math.min(1, (v - vK) * 0.7)) * (1 - Math.max(airK, swimK)), 9, 0.8, dt) : 0;
    winded = to(winded, moving && v > 3 ? 1 : 0, moving && v > 3 ? 0.5 : 0.12);
    // Left alone it looks about, sniffs the ground, stretches; a cat washes.
    idleT = busy ? 0 : idleT + dt;
    const turnOf = Math.floor((t + seed) / 5.5), whim = chance(turnOf), into = ((t + seed) / 5.5) % 1;
    const spell = idleT > 2.5 && !s.crouch && s.rest !== 3 && into > 0.1 && into < 0.72 && !s.look;
    sniffK = to(sniffK, spell && !resting && !b.cat && whim < 0.26 ? 1 : 0, 4);
    bowK = to(bowK, s.stretch ?? (spell && !resting && whim > 0.9 && into < 0.55 ? 1 : 0), s.stretch === undefined ? 3.2 : 5);
    washK = to(washK, b.cat && resting === 1 && (s.wash || (spell && whim > 0.55)) ? 1 : 0, 4);
    // Glances jump from one thing to the next and stay there a while.
    const gazeOf = Math.floor((t + seed) / (1.6 + chance(3) * 1.8));
    gazeK = to(gazeK, chance(gazeOf + 0.5) < 0.35 ? 0 : (chance(gazeOf) - 0.5) * 1.5, 7);
    shiftK = to(shiftK, chance(Math.floor((t + seed) / 4.3) + 9) - 0.5, 2.2);
    const quick = winded * still * (1 - lieK * 0.3);
    const breath = Math.sin(t * 2.3 + seed) * still + quick * Math.sin(t * 17) * 1.1;
    const shiver = (s.wet ?? 0) > 0.7 && !moving && !s.swim ? Math.sin(t * 42) * 0.1 : 0;

    // ---- Body ----
    const hipY = p.body[1];
    const bounce = moveK * (b.cat ? 0.45 : 1) * ((1 - st.gallop) * Math.cos(cy * 2) * 0.008 * Math.min(1.5, vK) + st.gallop * Math.sin(cy + 0.6) * 0.035);
    const sitTip = b.cat ? 0.78 : 0.72;
    let by = hipY + bounce - moveK * 0.012 - land * 0.07 - yk * 0.035 - peeK * 0.01;
    by += (-(b.cat ? 0.088 : 0.145 * (0.2 + 0.8 * b.legs) - Math.max(0, b.girth - 1) * 0.25)) * sit + ((b.cat ? 0.112 : 0.11) * b.girth + (b.cat ? 0 : Math.max(0, 1 - b.legs) * 0.08 + Math.max(0, b.girth - 1) * 0.12) - hipY) * lie + (0.0 + Math.sin(t * 2.6) * 0.012) * swimK;
    const bx = -0.02 * sit - yk * 0.05;
    let pitch = sitTip * sit + 0.02 * lie + moveK * st.gallop * Math.sin(cy + 2.2) * 0.12 + 0.12 * swimK - 0.24 * digK + 0.1 * yk + airK * 0.08;
    pitch += breath * 0.002 + rush * 0.09 * (1 - sit) * (1 - lie) - sniffK * 0.16 - bowK * 0.42;
    by -= crouchK * 0.125; pitch -= crouchK * 0.1;
    by += rearK * 0.1; pitch += rearK * (1.12 + Math.sin(t * 7.4) * 0.03 - pitch);
    pitch += leapK * ((s.leap ?? 0) - pitch);
    by -= sniffK * 0.012 + bowK * 0.045 + Math.abs(rush) * 0.012;
    const roll = moveK * (1 - st.gallop) * Math.sin(cy + 0.5) * (b.cat ? 0.03 : 0.045), stand = still * (1 - sit) * (1 - lie);
    const body = bones[B.body], fr = bones[B.front], re = bones[B.rear];
    body.position.set(bx - bowK * 0.05, by, roll * 0.14 + shiftK * 0.022 * stand + wiggle * 0.012);
    body.rotation.set(-turnK * 0.14 * moveK + shiver + peeK * 0.1 + roll + shiftK * 0.05 * stand, shiftK * 0.05 * stand + wiggle * 0.05, pitch);
    // The spine folds and stretches in a gallop, and curves into a turn.
    const flex = moveK * st.gallop * Math.sin(cy - 0.4) * (b.cat ? 0.36 : 0.24);
    const sway = moveK * (1 - st.gallop) * Math.sin(cy) * (b.cat ? 0.11 : 0.075);
    fr.rotation.set(0, turnK * -0.16 * moveK + sway + curl * 0.85, -flex * 0.5 - 0.06 * sit + leapK * 0.12);
    re.rotation.set(0, turnK * 0.16 * moveK - sway + Math.sin(wagP) * 0.05 * s.wag * still * (1 - curl) + wiggle * 0.13 - curl * 0.95, flex + (b.cat ? 0.2 : 0.08) * sit);
    fr.scale.setScalar(1 + breath * 0.008);

    // ---- Paws, in the group's space ----
    legRest.forEach((l, i) => {
      const f = foot[i], hind = !l.front;
      const px = l.paw[0], py = l.paw[1];
      // Standing, with a slight shift of weight.
      let x = px, y = py, meta = 0, toe = 0, out = 0;
      if (moveK > 0.001) {
        const ph = (cycle + st.phase[i]) % 1;
        const reach = Math.min(st.duty * st.length, 0.44 * (0.5 + 0.5 * b.legs));
        let fx: number, fy = 0, fm = 0, ft = 0;
        if (ph < st.duty) {
          const u = ph / st.duty;
          fx = reach * (0.5 - u);
          // The heel lifts first as the foot is left behind.
          fm = -smooth(0.55, 1, u) * (hind ? 0.5 : 0.42);
        } else {
          const u = (ph - st.duty) / (1 - st.duty), e = u * u * (3 - 2 * u);
          fx = reach * (-0.5 + e);
          fy = Math.sin(Math.PI * Math.pow(u, 0.8)) * st.lift * (b.cat ? 0.75 : 1) * (0.5 + 0.5 * b.legs);
          const fold = Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.06));
          fm = -(hind ? 0.55 : 1.05) * fold - (1 - smooth(0, 0.3, u)) * 0.4;
          ft = -0.75 * fold;
        }
        x += (px + fx - (hind ? 0 : 0.015) - x) * moveK; y += fy * moveK; meta += fm * moveK; toe += ft * moveK;
      }
      const blend = (k: number, tx: number, ty: number, tm: number, tt: number) => { x += (tx - x) * k; y += (ty - y) * k; meta += (tm - meta) * k; toe += (tt - toe) * k; };
      if (sit > 0.001) {
        if (hind) { blend(sit, p.X(b.cat ? -0.035 : -0.1), py, 1.12, 0); if (b.cat) out += sit * 0.24; }
        else blend(sit, p.X(0.165) - 0.03, py, 0, 0);
      }
      if (lie > 0.001) {
        if (hind) blend(lie, p.X(-0.13), py, 1.2, 0);
        else blend(lie, p.X(0.2) + 0.235 * b.legs, py, -1.2, 0);
        if (hind) out += lie * 0.28;
      }
      if (curl > 0.001) {
        // Paws folded in under the chest and the belly.
        if (hind) blend(curl, p.X(-0.1), py + 0.012, 1.2, 0);
        else blend(curl, p.X(0.13), py + 0.012, -1.45, -0.6);
      }
      if (crouchK > 0.001) x += crouchK * (hind ? 0.045 + wiggle * l.side * 0.012 : 0.035);
      if (rearK > 0.001) {
        // The front paws pat in turn: up, and down the glass.
        const u = Math.max(0, Math.sin(t * 7.4 + (l.side > 0 ? Math.PI : 0)));
        if (hind) blend(rearK, px + 0.1, py, 0.05, 0);
        else blend(rearK, px + 0.13 - u * 0.05, by + 0.3 + u * 0.13, 1.1 + u * 0.35, 1.45);
      }
      if (leapK > 0.001) {
        // Front paws out ahead of the nose, hind legs trailing, all turned with the body.
        const lx = hind ? px - 0.17 : px + 0.27, ly = hind ? 0.1 - hipY : -0.13, c = Math.cos(pitch), n = Math.sin(pitch);
        blend(leapK, bx + lx * c - ly * n, by + lx * n + ly * c, pitch + (hind ? -1.1 : 0.9), pitch + (hind ? -1.2 : 0.75));
      } else if (airK > 0.001) blend(airK, px + (hind ? -0.13 : 0.13), by - hipY + (hind ? 0.12 : 0.13), hind ? -0.9 : -0.5, -0.5);
      if (swimK > 0.001) {
        const a = swimP + (i % 2 ? Math.PI : 0) + (hind ? 0.9 : 0);
        blend(swimK, px + Math.cos(a) * 0.12 + (hind ? -0.05 : 0.06), by - hipY + 0.1 + Math.sin(a) * 0.075, -0.4 - Math.sin(a) * 0.5, -0.4);
      }
      if (digK > 0.001 && !hind) {
        const a = t * 21 + (i % 2 ? Math.PI : 0);
        blend(digK, px + 0.1 + Math.cos(a) * 0.09, py + 0.03 + Math.max(0, Math.sin(a)) * 0.08, -0.4, -0.3);
      }
      if (digK > 0.001 && hind) x += 0.02 * digK;
      if (peeK > 0.001 && i === 3) { blend(peeK, px - 0.05, 0.27 * b.legs, -0.5, -0.3); out += peeK * 1.05; }
      if (yk > 0) { x += (hind ? 0.07 : 0.12) * yk; }
      if (land > 0.01) x += (hind ? -0.02 : 0.03) * land;
      // One hind foot rests a little back.
      if (hind && stand > 0) x += Math.max(0, shiftK * l.side) * 0.05 * stand * (1 - bowK);
      if (bowK > 0.001) x += bowK * (hind ? -0.01 : 0.1 * b.legs);
      if (washK > 0.001 && i === 1) {
        // A paw to the mouth, licked and drawn over the ear.
        const w = Math.sin(t * 5.2), k = washK * sit;
        blend(k, px + 0.085 + w * 0.012, 0.3 + w * 0.03, 0.5, 0.2 - w * 0.3);
      }
      f.x = x; f.y = y; f.meta = meta; f.toe = toe; f.out = out;
    });
    solveLegs(pitch, bx - bowK * 0.05, by);

    // ---- Head and neck: steady while the body moves ----
    const nk = bones[B.neck], hd = bones[B.head];
    const nod = moveK * (1 - st.gallop) * Math.sin(cy * 2 + 0.7) * (b.cat ? 0.02 : 0.045);
    const carry = 0.22 * swimK - 0.95 * digK - 0.12 * moveK * smooth(1.5, 4.5, vK) + 0.28 * bark + 0.35 * yk - 0.22 * lie - (b.cat ? 0.42 : 0.38) * sit - sniffK * (1.5 + Math.sin(t * 9) * 0.02) + bowK * 0.5 - washK * 0.5 + upK * 0.55 - crouchK * 0.2 - rearK * 0.75 - curl * 0.2;
    const idle = still * (0.05 * Math.sin(t * 0.9 + seed) + 0.03 * Math.sin(t * 0.37 + seed * 2));
    const glance = (still * gazeK * (1 - Math.max(sniffK, washK)) + lookK) * (1 - 0.4 * lie) * (1 - curl) + Math.max(-0.35, Math.min(0.35, yawRate * 0.07)) * moveK
      + sniffK * Math.sin(t * 1.7) * 0.22;
    nk.rotation.set(0, glance * 0.4 - turnK * 0.18 + curl * 0.75, carry + idle + nod - pitch * 0.35 * (moveK + airK));
    hd.rotation.set(curl * -0.25 + still * (1 - curl) * Math.max(0, Math.sin(t * 0.31 + seed * 3) - 0.75) * 1.1, glance * 0.6 + curl * 0.55, -carry * 0.45 + upK * 0.6 - nod * 1.6 + 0.12 * bark - pitch * 0.45 * (moveK + airK) - 0.28 * sit + idle * 0.5 - washK * (0.45 + Math.sin(t * 5.2) * 0.12) + quick * Math.sin(t * 17) * 0.012);
    // A blink now and then; half closed when lying down for a while.
    const bl = (t * 0.27 + seed) % 1;
    eyes.scale.y = bl < 0.03 ? 0.12 : (1 - 0.3 * lie * (1 - Math.abs(upK) * 0.5)) * (1 - 0.92 * curl);

    // ---- Tail ----
    const wag = Math.sin(wagP) * (0.1 + s.wag * 0.4) * (b.cat ? 0.35 : 1) * (1 - curl);
    const lift = (b.carry[0] * (0.55 + 0.45 * s.wag) + 0.15 * moveK) * (1 - 0.9 * lie) * (1 - 0.6 * swimK) * (1 - st.gallop * 0.6 * moveK) * (1 - 0.95 * Math.max(crouchK, rearK)) + (b.cat ? 0.5 * moveK : 0) - crouchK * 0.1 + rearK * 0.7;
    // Each joint chases the one before it, so a wag or a turn runs down to the tip.
    const swing = Math.max(-0.5, Math.min(0.5, -yawRate * 0.13)), tip = b.cat ? Math.pow(Math.max(0, Math.sin(t * 1.3 + seed)), 6) * Math.sin(t * 7) * 0.5 * (1 - moveK) * (1 - curl) + crouchK * Math.sin(t * 9) * 0.35 : 0;
    for (let i = 0; i < TAILS; i++) {
      const o = bones[B.tail + i], w = 17 - i * 1.4;
      const side = i === 0 ? wag * (1 - 0.4 * sit) + swing + (b.cat ? 0.75 * sit * (1 - crouchK) : 0) - curl * 1.05 : Math.sin(wagP - i * 0.55) * (0.05 + s.wag * 0.15) * (b.cat ? 0.6 : 1) + swing * 0.45 + (sit + lie) * (b.cat ? (i < 5 ? 0.46 : 0.2) : 0.12) * (1 - curl) - curl * 0.5 + (i > 3 ? tip : 0);
      const up = i === 0 ? -lift + sit * (b.cat ? -0.06 : 0.3) - pitch * 0.4 * moveK + pitch * sit * -0.72 + bowK * 0.1
        : -b.carry[1] * (1 - 0.95 * Math.max(sit, lie, crouchK * 0.8)) + moveK * Math.sin(cy * 2 - i * 0.6) * 0.03 - rush * 0.12;
      if (dt > 0) o.rotation.set(0, pull(tailYaw[i], side, w, 0.42, dt), pull(tailLift[i], up, w * 0.7, 0.5, dt));
      else { tailYaw[i].x = side; tailLift[i].x = up; o.rotation.set(0, side, up); }
    }
    if (dt > 0) pull(earLag, bounce * 9 + rush * 0.35 + land * -0.4, 15, 0.3, dt);

    // ---- Ears: they lag the gait, flick, and prick up on a bark ----
    for (const [root, side] of [[B.earL, -1], [B.earR, 1]] as const) {
      const flick = still * Math.max(0, Math.sin(t * 1.1 + seed + side * 2) - 0.985) * 18;
      const flop = b.ears === 'prick' || b.ears === 'cat' ? 0.3 : 1;
      const bob = moveK * Math.sin(cy * 2 + 1.1) * 0.13 * Math.min(1.6, vK * 0.5) * flop * 0.5 + Math.max(-0.12, Math.min(0.14, (bounce * 9 - earLag.x) * 0.5)) * flop;
      const back = Math.max(smooth(3, 5, vK) * moveK, leapK * 0.8);
      bones[root].rotation.set(side * (bob - bark * 0.3 - back * 0.1 + flick), side * back * 0.35, back * 0.35 + bob * 0.4);
      bones[root + 1].rotation.set(side * (bob * 1.3 - back * 0.35 * flop), 0, 0);
    }
  };

  /** Turn each leg's joints so its paw lands where `foot` says, given where the body is. */
  function solveLegs(pitch: number, bx: number, by: number) {
    legRest.forEach((l, i) => {
      const f = foot[i], o = B.legs + i * 4;
      const parent = l.front ? B.front : B.rear;
      const pr = rest[parent], pz = bones[parent].rotation.z;
      const total = pitch + pz;
      // The shoulder blade slides over the ribs with the stride.
      const slide = moveK * (f.x - l.paw[0]) * (l.front ? (b.cat ? 0.45 : 0.3) : 0.12);
      const lx = l.hip[0] - pr[0] + slide, ly = l.hip[1] - pr[1];
      const ox = pr[0] - p.body[0], oy = pr[1] - p.body[1];
      const c = Math.cos(pitch), sn = Math.sin(pitch), c2 = Math.cos(total), s2 = Math.sin(total);
      const hx = bx + ox * c - oy * sn + lx * c2 - ly * s2, hy = by + ox * sn + oy * c + lx * s2 + ly * c2;
      // The wrist or hock sits above the paw, tipped by `meta`.
      const cm = Math.cos(f.meta), sm = Math.sin(f.meta);
      const ex2 = f.x + l.up[0] * cm - l.up[1] * sm, ey2 = f.y + l.up[0] * sm + l.up[1] * cm;
      const r = reach2(l.l1, l.l2, ex2 - hx, ey2 - hy, l.front ? -1 : 1);
      const a = wrap(r.first - l.a1 - total), k = wrap(r.second - l.a2 - total - a);
      bones[o].position.set(lx, ly, l.hip[2]);
      bones[o].rotation.set(-l.side * f.out, 0, a);
      bones[o + 1].rotation.z = k;
      bones[o + 2].rotation.z = wrap(f.meta - total - a - k);
      bones[o + 3].rotation.z = wrap(f.toe - f.meta);
    });
  }

  animate(0, { speed: 0, wag: 0.3 });
  lastT = Number.NaN;
  return { group, body: bones[B.body], head, tail: bones[B.tail], collarAnchor, mouthAnchor, animate };
}

let whiskerGeo: THREE.BufferGeometry | null = null;
const whisker = () => (whiskerGeo ??= new THREE.CylinderGeometry(0.0004, 0.0009, 0.085, 3).translate(0, 0.0425, 0).rotateZ(-Math.PI / 2));

// Kept for the tests: the parts of an animal, without a renderer.
export const animalInternals = { BUILDS, plan, primsFor, boneWeights };
