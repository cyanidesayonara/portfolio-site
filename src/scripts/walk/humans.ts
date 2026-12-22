/*
  People's bodies, as pure geometry. One continuous skin per person (bodyMesh.ts)
  with a real face, hands and calves, and clothes that are surfaces of their own
  lying over it: a shirt with a hem and sleeves, trousers or shorts, shoes, and
  hair with a hairline. It is built standing with the arms held out, so arms and
  sides never fuse, and bends with the joints of the rig in models.ts.

  Each vertex says which part it is (PARTS); the person's own colors are filled
  in afterwards, so everyone with the same build and clothes shares one shape.
*/
import { bodyDistance, buildSurface, joinSurfaces, type Prim, type Surface, type V3 } from './bodyMesh.ts';
import { SURFACES } from './surfaces.ts';

export type HairStyle = 'ponytail' | 'short' | 'bun' | 'bald' | 'long' | 'crop' | 'curly' | 'bob';
/** Which way the strands run, for the shader: out from the crown (1) or back to the tie (2). */
export const hairFlow = (h: HairStyle) => (h === 'ponytail' || h === 'bun' ? 2 : 1);
export interface BodySpec {
  build: 'f' | 'm' | 'k';
  shorts: boolean;
  longSleeves: boolean;
  hair: HairStyle;
  /** Dressed for the water, barefoot: a one-piece or a bikini (trunks on a man). */
  swim?: 'one' | 'two';
  /** A broader jaw. */
  square?: boolean;
}

export const PARTS = { skin: 0, top: 1, trousers: 2, hair: 3, shoe: 4, sole: 5, collar: 6, foot: 7 } as const;
/** The surface each part shades as (characterShaders.ts), by PARTS id. */
export const PART_SURFACE: number[] = [SURFACES.skin, SURFACES.cloth, SURFACES.cloth, SURFACES.hair, SURFACES.leather, SURFACES.plain, SURFACES.cloth, SURFACES.skin];

/** Joint order for the skeleton. */
export const JOINTS = { hips: 0, torso: 1, head: 2, legL: 3, kneeL: 4, footL: 5, legR: 6, kneeR: 7, footR: 8, armL: 9, foreL: 10, armR: 11, foreR: 12, hairTie: 13 } as const;
/** How far the arms and legs are held out while the body is built (radians, about x). */
export const BIND_ARM = 0.55;
export const BIND_LEG = 0.1;

export interface HumanBody extends Surface { part: Uint8Array }

export const HEAD_Y = 1.698;
/** Head skin above this height carries a face. */
export const FACE_FROM = 1.6;

/**
  What the face shader needs to know about a person, in one number it can read per vertex:
  hair color (6 bits a channel), iris, build, and whether they are bald.
*/
export function packFace(hairSrgb: number, iris: number, build: BodySpec['build'], bald: boolean): number {
  const six = (v: number) => (v & 255) >> 2;
  const kind = (['f', 'm', 'k'].indexOf(build) + 3 * (iris % 5)) * 2 + (bald ? 1 : 0);
  return 1 + kind + 30 * (six(hairSrgb >> 16) * 4096 + six(hairSrgb >> 8) * 64 + six(hairSrgb));
}
const J = JOINTS;

type Out = { s: Surface; part: (x: number, y: number, z: number) => number }[];

/** A point `down` along a limb that hangs from `pivot`, held out by `angle` to `side`; `x` forward, `out` sideways. */
function limbPoint(pivot: V3, side: number, angle: number, x: number, down: number, out = 0): V3 {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [pivot[0] + x, pivot[1] - down * c + out * s, pivot[2] + side * (down * s + out * c)];
}

/** How far out the shoulder joints sit. */
export const SHOULDER = 0.176;
const armPivot = (side: number): V3 => [0, 1.5, side * SHOULDER];
const legPivot = (side: number): V3 => [0, 0.9, side * 0.09];
const arm = (side: number, x: number, down: number, out = 0) => limbPoint(armPivot(side), side, BIND_ARM, x, down, out);
const leg = (side: number, x: number, down: number, out = 0) => limbPoint(legPivot(side), side, BIND_LEG, x, down, out);
/** How far down the limb a point is, and how far from its axis. */
function alongLimb(pivot: V3, side: number, angle: number, x: number, y: number, z: number) {
  const dy = y - pivot[1], dz = (z - pivot[2]) * side, c = Math.cos(angle), s = Math.sin(angle);
  return { down: -dy * c + dz * s, off: Math.hypot(x - pivot[0], dy * s + dz * c) };
}

const prim = (bone: number, a: V3, b: V3, ra: number, rb: number, k = 0.04, sz = 1): Prim => ({ bone, a, b, ra, rb, k, sz });

/**
  A head without detail: the shapes only have to turn the light. Eyes, lids, brows, lips and
  the hairline are drawn per pixel over it (FACE in characterShaders.ts), in these coordinates.
*/
function headPrims(kid: boolean, f: boolean, square = false): Prim[] {
  const H = (x: number, y: number, z = 0): V3 => [x, HEAD_Y + y, z];
  const jaw = (kid ? 0.92 : f ? 0.92 : 1) + (square ? 0.09 : 0);
  const q: Prim[] = [
    prim(J.head, H(-0.03, 0.112), H(0.0, 0.112), 0.094, 0.092, 0.04, 0.92),
    prim(J.head, H(0.02, 0.072), H(0.037, 0.0), 0.069, 0.043, 0.05, 1.0),
    // The chin, just behind the lower lip.
    prim(J.head, H(0.0605, -0.0295, -0.008 * jaw), H(0.0605, -0.0295, 0.008 * jaw), 0.02, 0.02, 0.03),
    // The nose, a bridge and a tip.
    prim(J.head, H(0.0835, 0.09), H(kid ? 0.1 : 0.1055, 0.0475), 0.0082, kid ? 0.0092 : 0.0102, 0.018),
    prim(J.head, H(0.0635, 0.003, -0.009), H(0.0635, 0.003, 0.009), 0.0225, 0.0225, 0.026),
    prim(J.head, H(-0.03, 0.02), H(-0.021, -0.09), 0.046, f || kid ? 0.041 : 0.048, 0.018),
    prim(J.torso, H(-0.021, -0.09), H(-0.018, -0.19), f || kid ? 0.042 : 0.049, 0.058, 0.05),
  ];
  for (const s of [-1, 1]) {
    q.push(
      // The jawline: down from the ear to its corner, then along to the chin.
      prim(J.head, H(-0.006, 0.05, s * 0.06), H(0.004, -0.008, s * 0.05 * jaw), 0.021, 0.0175 * jaw, 0.035),
      prim(J.head, H(0.004, -0.008, s * 0.05 * jaw), H(0.05, -0.0275, s * 0.02 * jaw), 0.0175 * jaw, 0.019, 0.036),
      prim(J.head, H(0.034, 0.012, s * 0.036), H(0.05, -0.012, s * 0.028), 0.026, 0.022, 0.04),
      prim(J.head, H(0.047, 0.044, s * 0.034), H(0.032, 0.054, s * 0.044), 0.03, 0.027, 0.05),
      prim(J.head, H(0.07, 0.103, s * 0.016), H(0.056, 0.104, s * 0.044), f || kid ? 0.0165 : 0.018, 0.0165, 0.04),
      prim(J.head, H(0.092, 0.042, s * 0.0075), H(0.086, 0.041, s * 0.0105), 0.0075, 0.007, 0.012),
      // Where the ear grows out (earPrims).
      prim(J.head, H(-0.006, 0.048, s * 0.076), H(-0.01, 0.076, s * 0.08), 0.009, 0.009, 0.012, 0.8),
    );
  }
  return q;
}

/** An ear: a rim that curls over the top and down to the lobe, round a shallow bowl. */
function earPrims(s: number): Prim[] {
  const c: V3 = [-0.012, HEAD_Y + 0.064, s * 0.0865], u: V3 = [-0.17, 0.985, s * 0.04], w: V3 = [-0.9, -0.16, s * 0.42];
  const at = (a: number, k = 1): V3 => [0, 1, 2].map((i) => c[i] + u[i] * Math.cos(a) * 0.027 * k + w[i] * Math.sin(a) * 0.0165 * k) as V3;
  const q: Prim[] = [];
  const turns = [-0.75, -0.1, 0.55, 1.2, 1.85, 2.5];
  for (let i = 0; i + 1 < turns.length; i++) q.push(prim(J.head, at(turns[i]), at(turns[i + 1]), 0.0046 + i * 0.0001, 0.0047 + i * 0.0001, 0.005));
  q.push(prim(J.head, at(2.5), at(3.25, 0.95), 0.005, 0.0066, 0.008));
  q.push(prim(J.head, at(0, 0.45), at(3, 0.5), 0.0125, 0.0115, 0.006, 0.42));
  // The fold inside the rim, and the flap in front.
  q.push(prim(J.head, at(0.5, 0.45), at(1.9, 0.5), 0.0036, 0.0036, 0.006));
  q.push(prim(J.head, at(-1.7, 0.75), at(-2.1, 0.8), 0.0045, 0.0045, 0.006));
  return q;
}

function torsoPrims(b: BodySpec['build']): Prim[] {
  const f = b === 'f', w = b === 'm' ? 1.06 : b === 'k' ? 0.9 : 0.95;
  const q: Prim[] = [
    prim(J.hips, [-0.01, 0.94, -0.055], [-0.01, 0.94, 0.055], 0.102, 0.102, 0.05),
    prim(J.torso, [0, 1.02, 0], [0.004, 1.14, 0], 0.1, f ? 0.09 : 0.098, 0.08, f ? 1.22 : 1.3 * w),
    prim(J.torso, [0.0, 1.2, 0], [-0.004, 1.38, 0], f ? 0.095 : 0.104, 0.104, 0.08, 1.38 * w),
    prim(J.torso, [-0.012, 1.475, -0.118 * w], [-0.012, 1.475, 0.118 * w], 0.058, 0.058, 0.07),
    prim(J.torso, [-0.014, 1.5, 0], [-0.014, 1.585, 0], 0.075, 0.056, 0.06),
  ];
  for (const s of [-1, 1]) {
    // The slope from the neck to the shoulder.
    q.push(prim(J.torso, [-0.022, 1.575, s * 0.03], [-0.014, 1.505, s * 0.135 * w], 0.04, 0.041, 0.05));
    q.push(prim(J.hips, [-0.05, 0.91, s * 0.06], [-0.045, 0.87, s * 0.065], 0.08, 0.075, 0.05));
    if (f) q.push(prim(J.torso, [0.064, 1.325, s * 0.062], [0.05, 1.36, s * 0.064], 0.055, 0.045, 0.045));
    else q.push(prim(J.torso, [0.044, 1.36, s * 0.06], [0.036, 1.4, s * 0.09], 0.062, 0.056, 0.05));
  }
  return q;
}

function armPrims(side: number, b: BodySpec['build'], fine: boolean): Prim[] {
  const t = b === 'm' ? 1.1 : b === 'k' ? 0.98 : 0.92;
  const u = side < 0 ? J.armL : J.armR, l = side < 0 ? J.foreL : J.foreR;
  const q = [
    prim(u, arm(side, -0.004, 0.006, -0.008), arm(side, 0, 0.09), 0.05 * t, 0.046 * t, 0.06),
    prim(u, arm(side, 0, 0.09), arm(side, 0, 0.32), 0.045 * t, 0.038 * t, 0.03),
    prim(l, arm(side, 0, 0.34), arm(side, 0.004, 0.42), 0.038 * t, 0.037 * t, 0.03),
    prim(l, arm(side, 0.004, 0.42), arm(side, 0.004, 0.565), 0.037 * t, 0.0235 * t, 0.03),
  ];
  const wrist = 0.575;
  // From farther off the fingers are a touch thicker and stand apart, so they still read as fingers.
  const wide = fine ? 1 : 1.16, thick = fine ? 1 : 1.12;
  // A palm, four fingers a little curled, and a thumb.
  for (const x of [-0.018, 0.002, 0.022]) q.push(prim(l, arm(side, x * 0.6 + 0.004, wrist + 0.01), arm(side, x + 0.004, wrist + 0.062), 0.0165, 0.0145, 0.014));
  for (let i = 0; i < 4; i++) {
    const x = (-0.024 + i * 0.0185) * wide, len = [0.052, 0.064, 0.068, 0.06][i];
    q.push(prim(l, arm(side, x + 0.004, wrist + 0.066), arm(side, x + 0.006, wrist + 0.066 + len * 0.55, -0.006), 0.0092 * thick, 0.0084 * thick, 0.003));
    q.push(prim(l, arm(side, x + 0.006, wrist + 0.066 + len * 0.55, -0.006), arm(side, x + 0.006, wrist + 0.066 + len * 0.94, -0.026), 0.0084 * thick, 0.0074 * thick, 0.003));
  }
  q.push(prim(l, arm(side, 0.02, wrist + 0.012), arm(side, 0.043, wrist + 0.045, -0.01), 0.013, 0.0108, 0.012));
  q.push(prim(l, arm(side, 0.043, wrist + 0.045, -0.01), arm(side, 0.05, wrist + 0.078, -0.016), 0.0106, 0.0085, 0.006));
  return q;
}

function legPrims(side: number, b: BodySpec['build']): Prim[] {
  const t = b === 'k' ? 0.95 : b === 'm' ? 1.03 : 1;
  const u = side < 0 ? J.legL : J.legR, k = side < 0 ? J.kneeL : J.kneeR;
  return [
    prim(u, leg(side, 0, 0.0), leg(side, 0.004, 0.38), 0.084 * t, 0.056 * t, 0.04),
    prim(k, leg(side, 0.008, 0.44), leg(side, 0.0, 0.5), 0.053 * t, 0.049 * t, 0.03),
    prim(k, leg(side, -0.014, 0.52), leg(side, -0.012, 0.62), 0.052 * t, 0.046 * t, 0.04),
    prim(k, leg(side, 0, 0.6), leg(side, -0.004, 0.83), 0.045 * t, 0.031 * t, 0.03),
  ];
}

function shoePrims(side: number): Prim[] {
  const b = side < 0 ? J.footL : J.footR, a = leg(side, 0, 0.84);
  const F = (x: number, y: number, z = 0): V3 => [a[0] + x, y, a[2] + side * z];
  return [
    prim(b, F(-0.035, 0.042), F(0.04, 0.045), 0.046, 0.045, 0.03),
    prim(b, F(0.05, 0.036), F(0.125, 0.026, 0.004), 0.047, 0.036, 0.04, 1.08),
    prim(b, F(-0.012, 0.06), F(-0.012, 0.085), 0.044, 0.042, 0.03),
  ];
}

const mod = (q: Prim[], f: (p: Prim) => Prim) => q.map(f);

const cache = new Map<string, HumanBody>();
const pieces = new Map<string, Out>();
const piece = (key: string, make: () => Out) => {
  let p = pieces.get(key);
  if (!p) { p = make(); pieces.set(key, p); }
  return p;
};

export const specKey = (s: BodySpec, fine: boolean) => `${s.build}|${s.shorts}|${s.longSleeves}|${s.hair}|${!!s.square}|${s.swim ?? ''}|${fine}`;

export const hasBody = (key: string) => cache.has(key);
/** Take a body shaped elsewhere (humans.worker.ts). */
export const keepBody = (key: string, body: HumanBody) => { cache.set(key, body); };

export function humanBody(spec: BodySpec, fine: boolean): HumanBody {
  const key = specKey(spec, fine);
  const hit = cache.get(key);
  if (hit) return hit;
  const b = spec.build;
  const all: Out = [
    ...piece(`head|${b}|${!!spec.square}|${fine}|${!!spec.swim}`, () => headPiece(b, fine, !!spec.square, !!spec.swim)),
    ...(spec.hair === 'bald' ? [] : piece(`hair|${b}|${spec.hair}|${fine}`, () => hairPiece(b, spec.hair, fine))),
    ...(spec.swim ? piece(`swim|${b}|${b === 'f' ? spec.swim : ''}|${fine}`, () => swimPiece(b, spec.swim!, fine)) : [
    ...piece(`shirt|${b}|${spec.longSleeves}|${fine}`, () => shirtPiece(b, spec.longSleeves, fine)),
    ...piece(`arms|${b}|${spec.longSleeves}|${fine}`, () => armPiece(b, spec.longSleeves, fine)),
    ...piece(`legs|${b}|${spec.shorts}|${fine}`, () => legPiece(b, spec.shorts, fine)),
    ]),
  ];
  const s = joinSurfaces(all.map((o) => o.s));
  const part = new Uint8Array(s.position.length / 3);
  let at = 0;
  for (const o of all) {
    const p = o.s.position;
    for (let i = 0; i < p.length; i += 3) part[at++] = o.part(p[i], p[i + 1], p[i + 2]);
  }
  const body = { ...s, part };
  cache.set(key, body);
  return body;
}

function headPiece(b: BodySpec['build'], fine: boolean, square: boolean, bare = false): Out {
  // Bare shoulders run into the neck: the head is then cut from the same body as the rest.
  const s = buildSurface([...headPrims(b === 'k', b === 'f', square), ...(bare ? torsoPrims(b).filter((q) => q.bone === J.torso) : [])], { step: fine ? 0.0086 : 0.0165, blend: 0.02, keep: (_x, y) => y > (bare ? 1.572 : 1.53) });
  const ears = [-1, 1].map((side) => ({ s: buildSurface(earPrims(side), { step: fine ? 0.0046 : 0.0105 }), part: () => PARTS.foot }));
  return [{ s, part: () => PARTS.skin }, ...ears];
}

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A repeatable random number, 0 to 1. */
const rnd = (k: number) => { const n = Math.sin(k * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };

/**
  Locks of hair. A path is given as points round the skull: `az` from the forehead (0) to the
  nape (pi, negative on the left), `pol` down from the crown, `lift` off the scalp; or plain
  points below it.
*/
const SKULL: V3 = [-0.015, 0.106, 0];
const onSkull = (az: number, pol: number, lift: number): V3 => {
  const s = Math.sin(pol);
  return [SKULL[0] + Math.cos(az) * s * (0.107 + lift), HEAD_Y + SKULL[1] + Math.cos(pol) * (0.094 + lift), Math.sin(az) * s * (0.0865 + lift)];
};
let strands = 0;
function lock(points: V3[], r0: number, r1: number, tip: number, k = 0.005, bone: number = J.head): Prim[] {
  // A smooth curve through the points.
  const path: V3[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < 3; k++) {
      const t = k / 3, u = t * t, w = u * t;
      path.push([0, 1, 2].map((m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * u + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * w)) as V3);
    }
  }
  path.push(points[points.length - 1]);
  const n = path.length - 1, rad = (t: number) => (t < 0.45 ? r0 + (r1 - r0) * (t / 0.45) : r1 + (tip - r1) * ((t - 0.45) / 0.55) ** 1.8);
  const strand = ++strands;
  return path.slice(0, n).map((a, i) => ({ ...prim(bone, a, path[i + 1], rad(i / n), rad((i + 1) / n), k), strand }));
}

function locksFor(style: HairStyle): Prim[] {
  const q: Prim[] = [];
  if (style === 'short') {
    // From a part on the left, over the top and forward; short down the sides and back.
    for (let i = 0; i < 16; i++) {
      const t = i / 15, x = -0.084 + t * 0.138, j = rnd(i) - 0.5;
      const z0 = -0.034, end = 0.066 - 0.018 * t * t + 0.008 * j;
      const y = (px: number, pz: number, lift: number) => HEAD_Y + SKULL[1] + Math.sqrt(Math.max(0.02, 1 - ((px - SKULL[0]) / 0.118) ** 2 - (pz / 0.095) ** 2)) * (0.094 + lift);
      const P = (f: number, lift: number): V3 => { const px = x + f * (0.02 + 0.014 * j) * (1 - 0.6 * t), pz = z0 + (end - z0) * f; return [px, y(px, pz, lift), pz]; };
      q.push(...lock([P(0, 0.002), P(0.3, 0.013 + 0.006 * t), P(0.65, 0.013 + 0.005 * t + 0.004 * j), P(0.95, 0.005), P(1.1, -0.004)], 0.008, 0.0125, 0.006, 0.008));
      if (i % 2 === 0) q.push(...lock([P(-0.02, 0.002), P(-0.22, 0.007), P(-0.48, -0.003)], 0.008, 0.0105, 0.005, 0.008));
    }
    for (let i = 0; i < 22; i++) {
      const az = 1.5 + (i / 21) * (Math.PI * 2 - 3), j = rnd(i + 50) - 0.5, back = smooth(1.9, 2.5, Math.min(az, Math.PI * 2 - az));
      q.push(...lock([onSkull(az, 0.7, 0.003), onSkull(az + j * 0.1, 1.1, 0.0065 + j * 0.003), onSkull(az + j * 0.16, 1.4 + back * 0.25, 0.003), onSkull(az + j * 0.2, 1.62 + back * 0.42 + j * 0.06, -0.009)], 0.009, 0.0115, 0.005, 0.009));
    }
  } else if (style === 'curly') {
    for (let i = 0; i < 300; i++) {
      const pol = Math.acos(1 - ((i + 0.5) / 300) * 1.42), az = i * 2.39996, side = Math.abs(Math.atan2(Math.sin(az), Math.cos(az)));
      // The forehead and the ears stay clear.
      if (pol > 0.92 + 0.45 * smooth(0.5, 1.3, side) + 0.75 * smooth(1.55, 2.1, side)) continue;
      const lift = 0.006 + rnd(i) * 0.014, a = onSkull(az, pol, lift), b = onSkull(az + (rnd(i + 9) - 0.5) * 0.24, pol + (rnd(i + 5) - 0.5) * 0.24, lift + 0.004);
      q.push(prim(J.head, a, b, 0.0078 + rnd(i + 3) * 0.0035, 0.0072 + rnd(i + 4) * 0.003, 0.007));
    }
  } else if (style === 'long' || style === 'bob') {
    const bob = style === 'bob';
    // From a middle part, down past the temples and behind the ears.
    for (const s of [-1, 1]) for (let i = 0; i < 15; i++) {
      const t = i / 14, az = s * (0.95 + t * 2.12), j = rnd(i * 2 + (s > 0 ? 1 : 0) + 70) - 0.5;
      const top: V3 = [0.052 - t * 0.13, HEAD_Y + SKULL[1] + 0.094 * Math.sqrt(Math.max(0.05, 1 - ((0.067 - t * 0.13) / 0.12) ** 2)) + 0.007, s * 0.005];
      const out = (rnd(i + 200 + s * 40) - 0.5) * 0.007;
      const mid = onSkull(s * (0.62 + t * 2.3), 0.75, 0.011 + out * 0.6), side = onSkull(az, 1.42, 0.013 - 0.002 * t + out);
      const len = bob ? -0.022 - 0.012 * t + j * 0.008 : -0.112 - 0.05 * Math.sin(t * 2.2) + j * 0.02;
      const wave = 0.006 * Math.sin(i * 1.9), inward = bob ? 0.86 : 0.98;
      const D = (y: number, k: number, w: number): V3 => [side[0] * k - (1 - t) * 0.012 * (1 - k) - 0.012 * t + w, HEAD_Y + y, side[2] * k + s * j * 0.006];
      const path = [top, mid, side, D(bob ? 0.03 : 0.02, 1.02, wave), D((bob ? 0.03 : 0.02) * 0.45 + len * 0.55, bob ? 0.99 : 1.0, -wave), D(len, inward, wave * 0.5)];
      q.push(...lock(path, 0.008, 0.0145 + out * 0.35, bob ? 0.0085 : 0.0062, 0.008));
    }
  }
  return q;
}

/** What hangs from the tie and swings with it: a tail of twisted locks, or a coiled bun. */
function tailFor(style: HairStyle): Prim[] {
  const q: Prim[] = [];
  const H = (x: number, y: number, z = 0): V3 => [x, HEAD_Y + y, z];
  if (style === 'bun') {
    const c = H(-0.147, 0.166);
    q.push(prim(J.hairTie, c, c, 0.027, 0.027, 0.006));
    let last: V3 | null = null;
    for (let i = 0; i <= 18; i++) {
      // A coil about an axis that points back and a little up.
      const a = (i / 18) * Math.PI * 4.1, R = 0.034 - 0.017 * (i / 18), out = -0.012 + 0.03 * (i / 18);
      const p: V3 = [c[0] - out * 0.95 + Math.cos(a) * R * 0.3, c[1] + out * 0.3 + Math.cos(a) * R * 0.95, Math.sin(a) * R];
      if (last) q.push(prim(J.hairTie, last, p, 0.0135, 0.0135, 0.004));
      last = p;
    }
    return q;
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, j = rnd(i + 31) - 0.5, spread = i === 6 ? 0 : 1;
    const P = (x: number, y: number, R: number, twist: number): V3 => H(x + Math.cos(a + twist) * R * spread, y, Math.sin(a + twist) * R * 1.1 * spread);
    q.push(...lock([H(-0.118, 0.125), P(-0.146, 0.118, 0.009, 0), P(-0.17, 0.068, 0.017, 0.3), P(-0.178, 0.0, 0.017, 0.7), P(-0.17, -0.06, 0.012, 1.1), P(-0.158 + j * 0.012, -0.112 + j * 0.05, 0.006, 1.4)], 0.009, 0.0165, 0.003, 0.004, J.hairTie));
  }
  return q;
}

function hairPiece(b: BodySpec['build'], style: HairStyle, fine: boolean): Out {
  const H = (x: number, y: number, z = 0): V3 => [x, HEAD_Y + y, z];
  const skull = headPrims(b === 'k', b === 'f').filter((q) => q.bone === J.head && Math.max(q.ra, q.rb) > 0.06);
  const falls = style === 'long' || style === 'bob', cut = style === 'short' || style === 'crop' || style === 'curly';
  const extra: Prim[] = [];
  if (falls) {
    // What the locks lie on.
    const down = style === 'long' ? -0.09 : 0.0, thin = fine ? 0.8 : 1;
    extra.push(prim(J.head, H(-0.062, 0.12), H(-0.072 + (1 - thin) * 0.05, down), 0.062 * thin, 0.05 * thin, 0.05, 1.3));
    for (const s of [-1, 1]) extra.push(prim(J.head, H(-0.03, 0.12, s * 0.066), H(-0.035, down - 0.01, s * 0.068), 0.036 * thin, 0.026 * thin, 0.04));
  } else if (style === 'short') {
    extra.push(prim(J.head, H(-0.05, 0.16, 0.01), H(0.045, 0.165, 0), 0.052, 0.036, 0.05, 1.3));
  } else if (style === 'curly' && !fine) {
    extra.push(prim(J.head, H(-0.04, 0.13), H(0.0, 0.14), 0.108, 0.1, 0.03, 0.96));
  }
  const region = (x: number, y: number, z: number) => {
    const hy = y - HEAD_Y, around = Math.abs(Math.atan2(z, x + 0.012));
    const nape = falls ? 0.4 : cut ? 0.125 : 0.115;
    // Over the forehead, down past the temples to the tops of the ears, then to the nape.
    const part = style === 'short' ? 0.012 * smooth(0.02, -0.05, z) : cut ? 0 : 0.006 * smooth(0.02, 0.0, Math.abs(z));
    // Loose hair falls from the part, so there the scalp's own edge sits back under the locks.
    const line = 0.169 + (fine && falls ? 0.03 * smooth(0.75, 0.1, around) : 0) + part * 0.6 - 0.07 * smooth(0.5, 1.2, around) - nape * (falls ? smooth(1.2, 1.6, around) : smooth(1.6, 2.2, around));
    return (line - hy) * 0.8;
  };
  // Under the locks a fine head has only a thin base; a coarse one is all base.
  const offset = style === 'crop' ? 0.0055 : style === 'short' || style === 'curly' ? (fine ? 0.007 : 0.014) : fine && falls ? 0.0065 : 0.0115;
  const tied = style === 'ponytail' || style === 'bun';
  const out: Out = [{
    s: tousle(thinEdge(buildSurface([...skull, ...extra], { step: fine ? (tied ? 0.0088 : 0.0115) : 0.0185, offset, region, blend: 0.02 }), skull, region), fine ? (tied ? 0.0024 : 0.0012) : 0.002, tied),
    part: () => PARTS.hair,
  }];
  if (fine && !tied && style !== 'crop') {
    const locks = buildSurface(locksFor(style), { step: 0.0078, blend: 0.003 });
    out.push({ s: falls ? relax(locks, 3) : locks, part: () => PARTS.hair });
  }
  if (style === 'ponytail') {
    const tail = fine ? tailFor(style) : [
      prim(J.hairTie, H(-0.12, 0.125), H(-0.165, 0.09), 0.022, 0.032, 0.02),
      prim(J.hairTie, H(-0.165, 0.09), H(-0.178, -0.01), 0.032, 0.029, 0.03),
      prim(J.hairTie, H(-0.178, -0.01), H(-0.162, -0.1), 0.028, 0.01, 0.03),
    ];
    out.push({ s: buildSurface(tail, { step: fine ? 0.0068 : 0.016, blend: 0.003 }), part: () => PARTS.hair });
    out.push({ s: ball(H(-0.126, 0.121), [0.012, 0.02, 0.02], J.head, fine), part: () => PARTS.top });
  } else if (style === 'bun') {
    out.push({ s: buildSurface(fine ? tailFor(style) : [prim(J.hairTie, H(-0.128, 0.155), H(-0.142, 0.165), 0.046, 0.042, 0.02)], { step: fine ? 0.0068 : 0.016 }), part: () => PARTS.hair });
  }
  return out;
}

/** Lay the hair down onto the skin toward the hairline, so it grows out of the head and is not a cap. */
function thinEdge(s: Surface, skull: Prim[], region: (x: number, y: number, z: number) => number): Surface {
  const p = s.position, e = 0.002;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    if (y < HEAD_Y + 0.05) continue;
    const t = 1 - smooth(0, 0.032, -region(x, y, z));
    const d = bodyDistance(skull, x, y, z);
    if (t < 0.01 || d < 0.0015) continue;
    const g = [bodyDistance(skull, x + e, y, z) - d, bodyDistance(skull, x, y + e, z) - d, bodyDistance(skull, x, y, z + e) - d];
    const l = Math.hypot(g[0], g[1], g[2]) || 1, m = (d - 0.0015) * t;
    p[i] -= (g[0] / l) * m; p[i + 1] -= (g[1] / l) * m; p[i + 2] -= (g[2] / l) * m;
  }
  return s;
}

/** Locks: ridges that run down the hair. */
function tousle(s: Surface, amount: number, tied = false): Surface {
  const p = s.position, n = s.normal;
  for (let i = 0; i < p.length; i += 3) {
    const y = p[i + 1];
    if (tied) {
      // Combed back to the tie, flat where it leaves the forehead.
      const a = Math.atan2(p[i + 2], y - HEAD_Y - 0.1), wide = Math.hypot(p[i + 2], y - HEAD_Y - 0.1);
      const m = (Math.sin(a * 23 + Math.sin(p[i] * 45) * 0.8) * 0.6 + Math.sin(a * 41 + p[i] * 30) * 0.4) * amount * smooth(0.015, 0.06, wide);
      p[i] += n[i] * m; p[i + 1] += n[i + 1] * m; p[i + 2] += n[i + 2] * m;
      continue;
    }
    const a = Math.atan2(p[i + 2], p[i] + 0.02);
    const r = Math.sin(a * 17 + Math.sin(y * 37) * 1.6) * 0.6 + Math.sin(a * 31 + y * 50) * 0.4;
    p[i] += n[i] * r * amount; p[i + 1] += n[i + 1] * r * amount; p[i + 2] += n[i + 2] * r * amount;
  }
  return refreshNormals(s);
}

/** Ease the grid's stair steps out of a surface, giving back the volume that would lose. */
function relax(s: Surface, times: number): Surface {
  const p = s.position, idx = s.index, sum = new Float32Array(p.length), n = new Float32Array(p.length / 3);
  // Each pass moves points toward their neighbors, then most of the way back out (Taubin smoothing).
  for (let pass = 0; pass < times * 2; pass++) {
    sum.fill(0); n.fill(0);
    for (let i = 0; i < idx.length; i++) {
      const v = idx[i], w = idx[i % 3 === 2 ? i - 2 : i + 1];
      for (let c = 0; c < 3; c++) { sum[v * 3 + c] += p[w * 3 + c]; sum[w * 3 + c] += p[v * 3 + c]; }
      n[v]++; n[w]++;
    }
    const k = pass % 2 ? -0.53 : 0.5;
    for (let v = 0; v < n.length; v++) if (n[v]) for (let c = 0; c < 3; c++) p[v * 3 + c] += (sum[v * 3 + c] / n[v] - p[v * 3 + c]) * k;
  }
  return refreshNormals(s);
}

function refreshNormals(s: Surface): Surface {
  const p = s.position, n = s.normal.fill(0), idx = s.index;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) { n[v] += nx; n[v + 1] += ny; n[v + 2] += nz; }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return s;
}

/** Creases where cloth bunches: across the elbows and behind the knees. */
function crease(s: Surface, at: (x: number, y: number, z: number) => number): Surface {
  return shift(s, (x, y, z) => {
    const w = at(x, y, z);
    return w < 0.01 ? 0 : (Math.sin(y * 92 + Math.sin(x * 21 + z * 13) * 2.2 + z * 24) * 0.6 + Math.sin(y * 57 - x * 44 + z * 30) * 0.4) * w * 0.0046;
  });
}

/** How a shirt hangs: folds that fall from the chest and spread at the hem, and pulls out of the armpits. */
function drape(s: Surface, sleeve: (x: number, y: number, z: number) => number): Surface {
  return shift(s, (x, y, z) => {
    const a = Math.atan2(z, x), low = smooth(1.28, 0.95, y), az = Math.abs(z);
    const fall = Math.sin(a * 5 + Math.sin(a * 2 + 1.3) * 1.7 + (y - 1) * 5) * 0.6 + Math.sin(a * 11 - y * 9 + Math.sin(a * 3) * 2) * 0.4;
    // A soft slump just above the waistband.
    const slump = Math.sin(y * 62 + Math.sin(a * 3 + 0.6) * 2.4) * smooth(0.09, 0.02, Math.abs(y - 0.985)) * (0.5 + 0.5 * Math.sin(a * 2 + 0.8));
    const pull = Math.sin((y * 0.8 + az * (y > 1.38 ? 0.7 : -0.7)) * 105) * smooth(0.1, 0.02, Math.abs(y - 1.34)) * smooth(0.07, 0.13, az) * smooth(0.21, 0.17, az);
    return fall * low * 0.0062 + slump * 0.0032 + pull * 0.0026 + sleeve(x, y, z);
  });
}

/** Move the skin in or out along its normal. */
function shift(s: Surface, by: (x: number, y: number, z: number) => number): Surface {
  const p = s.position, n = s.normal;
  for (let i = 0; i < p.length; i += 3) {
    const d = by(p[i], p[i + 1], p[i + 2]);
    p[i] += n[i] * d; p[i + 1] += n[i + 1] * d; p[i + 2] += n[i + 2] * d;
  }
  return refreshNormals(s);
}

function shirtPiece(b: BodySpec['build'], longSleeves: boolean, fine: boolean): Out {
  const f = b === 'f';
  // Close at the shoulder, looser toward the cuff.
  const loose = longSleeves ? [0.001, 0.004, 0.006, 0.006] : [0.001, 0.009, 0.013];
  const q = [
    ...torsoPrims(b),
    // Hangs from the chest instead of clinging to the waist.
    prim(J.torso, [0.006, 1.33, 0], [0.002, 1.03, 0], f ? 0.1 : 0.112, f ? 0.104 : 0.114, 0.06, f ? 1.26 : 1.32),
    prim(J.hips, [0, 1.0, 0], [0, 0.88, 0], f ? 0.11 : 0.114, 0.129, 0.05, 1.43),
    ...[-1, 1].flatMap((side) => mod(armPrims(side, b, false).slice(0, longSleeves ? 4 : 3), (p) => p).map((p, i) => ({ ...p, ra: p.ra + (loose[i - 1] ?? 0), rb: p.rb + loose[i] }))),
  ];
  const end = longSleeves ? 0.55 : 0.235;
  const hem = f ? 0.88 : 0.86;
  const region = (x: number, y: number, z: number) => {
    let d = Math.max(hem - y, y - (1.585 + Math.abs(z) * 0.1 - Math.max(0, x) * 0.62));
    for (const side of [-1, 1]) {
      const l = alongLimb(armPivot(side), side, BIND_ARM, x, y, z);
      if (l.off < 0.13 && z * side > 0.12) d = Math.max(d, l.down - end);
    }
    return d;
  };
  const s = buildSurface(q, { step: fine ? 0.0195 : 0.034, offset: 0.01, region, blend: 0.026 });
  if (fine) drape(s, (x, y, z) => {
    const side = z < 0 ? -1 : 1, l = alongLimb(armPivot(side), side, BIND_ARM, x, y, z);
    if (l.off > 0.09 || l.down < 0.03) return 0;
    // Rings at a long sleeve's elbow and cuff; a slight twist down a short one.
    const bunch = longSleeves ? smooth(0.1, 0.02, Math.abs(l.down - 0.33)) + 0.6 * smooth(0.07, 0.01, Math.abs(l.down - 0.5)) : 0;
    return Math.sin(l.down * 95 + x * 40) * bunch * 0.0036 + Math.sin(x * 60 + l.down * 28 + side) * smooth(0.03, 0.12, l.down) * 0.0016;
  });
  return [{
    s,
    // A ribbed band round the neck.
    part: (x, y, z) => (y > 1.569 + Math.abs(z) * 0.1 - Math.max(0, x) * 0.62 ? PARTS.collar : PARTS.top),
  }];
}

/** Where the arm ends and the hand, which is shaped on a finer grid, begins. */
const HAND = 0.562;
const handPiece = (b: BodySpec['build'], fine: boolean): Out => [-1, 1].map((side) => ({
  s: buildSurface(armPrims(side, b, fine).filter((q) => Math.min(q.ra, q.rb) < 0.03), {
    step: fine ? 0.0062 : 0.0098, blend: 0.02, keep: (x, y, z) => alongLimb(armPivot(side), side, BIND_ARM, x, y, z).down > HAND - 0.004,
  }),
  part: () => PARTS.foot,
}));

function armPiece(b: BodySpec['build'], longSleeves: boolean, fine: boolean): Out {
  const from = longSleeves ? 0.525 : 0.217;
  const arms: Out = [-1, 1].map((side) => ({
    s: buildSurface(armPrims(side, b, fine), {
      step: fine ? 0.0118 : 0.024, blend: 0.02,
      keep: (x, y, z) => { const d = alongLimb(armPivot(side), side, BIND_ARM, x, y, z).down; return d > from && d < HAND; },
    }),
    part: () => PARTS.skin,
  }));
  return [...arms, ...piece(`hands|${b}|${fine}`, () => handPiece(b, fine))];
}

function legPiece(b: BodySpec['build'], shorts: boolean, fine: boolean): Out {
  const out: Out = [];
  const pelvis = torsoPrims(b).filter((q) => q.bone === J.hips);
  const cloth = [
    ...pelvis,
    ...[-1, 1].flatMap((side) => {
      const u = side < 0 ? J.legL : J.legR, k = side < 0 ? J.kneeL : J.kneeR;
      const legs = legPrims(side, b);
      return shorts
        ? [prim(u, leg(side, 0, 0), leg(side, 0.004, 0.36), 0.09, 0.084, 0.03)]
        : [...legs, prim(k, leg(side, -0.004, 0.6), leg(side, 0.004, 0.84), 0.05, 0.051, 0.05)];
    }),
  ];
  const region = (x: number, y: number, z: number) => {
    let d = y - 0.93;
    for (const side of [-1, 1]) {
      if (z * side < 0) continue;
      const l = alongLimb(legPivot(side), side, BIND_LEG, x, y, z);
      d = Math.max(d, l.down - (shorts ? 0.31 : 0.83));
    }
    return d;
  };
  const s = buildSurface(cloth, { step: fine ? 0.0195 : 0.034, offset: 0.009, region, blend: 0.026 });
  if (fine) crease(s, (_x, y) => Math.max(0.25, smooth(0.13, 0.03, Math.abs(y - 0.46)), smooth(0.2, 0.08, y), smooth(0.09, 0.02, Math.abs(y - 0.86)) * 0.8));
  out.push({ s, part: () => PARTS.trousers });
  for (const side of [-1, 1]) {
    if (shorts) out.push({
      s: buildSurface(mod(legPrims(side, b), (q) => ({ ...q, k: Math.max(q.k, 0.055) })), { step: fine ? 0.0165 : 0.034, blend: 0.036, keep: (x, y, z) => alongLimb(legPivot(side), side, BIND_LEG, x, y, z).down > 0.26 }),
      part: () => PARTS.skin,
    });
    const flat = (_x: number, y: number) => 0.003 - y;
    out.push({ s: buildSurface(shoePrims(side), { step: fine ? 0.0135 : 0.024, region: flat }), part: (_x, y) => (y < 0.0235 ? PARTS.sole : PARTS.shoe) });
  }
  return out;
}

/** Bare skin from the neck to the toes, with swimwear lying on it. */
function swimPiece(b: BodySpec['build'], cut: 'one' | 'two', fine: boolean): Out {
  const f = b === 'f';
  // Rounder at the joints than under clothes.
  const soft = (q: Prim) => (q.bone === J.torso || q.bone === J.hips ? q : { ...q, k: Math.max(q.k, 0.055) });
  const legs = mod([-1, 1].flatMap((side) => legPrims(side, b)), soft);
  const trunk = [...torsoPrims(b), ...legs];
  const neck = headPrims(b === 'k', f);
  const feet = [-1, 1].flatMap((side) => mod(shoePrims(side), (q) => ({ ...q, ra: q.ra * 0.8, rb: q.rb * 0.78, a: [q.a[0], q.a[1] - 0.008, q.a[2]] as V3, b: [q.b[0], q.b[1] - 0.007, q.b[2]] as V3 })));
  // What lies on the skin is cut from the same body, so it bends with it.
  const whole = [...trunk, ...neck, ...[-1, 1].flatMap((side) => armPrims(side, b, fine).map((q) => (q.ra > 0.025 ? soft(q) : q)))];
  const out: Out = [{
    s: buildSurface([...whole, ...feet], {
      step: fine ? 0.0128 : 0.027, blend: 0.036,
      keep: (x: number, y: number, z: number) => alongLimb(armPivot(Math.sign(z) || 1), Math.sign(z) || 1, BIND_ARM, x, y, z).down < HAND || Math.abs(z) < 0.25,
      region: (_x, y) => Math.max(y - 1.582, 0.002 - y),
    }),
    part: (_x, y) => (y < 0.09 ? PARTS.foot : PARTS.skin),
  }];
  out.push(...piece(`hands|${b}|${fine}`, () => handPiece(b, fine)));
  if (!f) {
    // Trunks, a little loose at the leg.
    const cloth = [...torsoPrims(b).filter((q) => q.bone === J.hips), prim(J.hips, [0, 1.0, 0], [0, 0.95, 0], 0.103, 0.112, 0.05, 1.24),
      ...[-1, 1].map((side) => prim(side < 0 ? J.legL : J.legR, leg(side, 0, 0), leg(side, 0.004, 0.34), 0.091, 0.084, 0.03))];
    const region = (x: number, y: number, z: number) => {
      let d = y - 0.985;
      for (const side of [-1, 1]) if (z * side >= 0) d = Math.max(d, alongLimb(legPivot(side), side, BIND_LEG, x, y, z).down - 0.24);
      return d;
    };
    out.push({ s: buildSurface(cloth, { step: fine ? 0.0165 : 0.03, offset: 0.007, region, blend: 0.026 }), part: () => PARTS.trousers });
    return out;
  }
  const box = (y: number, lo: number, hi: number) => Math.max(lo - y, y - hi);
  const region = (x: number, y: number, z: number) => {
    const az = Math.abs(z);
    // High at the hip, low in front; lower at the seat.
    const front = smooth(-0.045, 0.045, x);
    const legLine = 0.815 + Math.max(0, az - 0.025) * (0.62 + 0.33 * front);
    const top = 1.4 - Math.max(0, 0.05 - az) * 0.9 * front - (1 - front) * 0.085 - Math.max(0, az - 0.09) * 0.5;
    const strap = Math.max(Math.abs(az - 0.082) - 0.0085, 1.3 - y, y - 1.62);
    const body = cut === 'one' ? box(y, legLine, top) : Math.min(box(y, legLine, 0.965), box(y, 1.285 - 0.02 * front, top));
    return Math.max(Math.min(body, strap), az - (y > 1.2 ? 0.142 : 0.21)) * 0.8;
  };
  out.push({ s: buildSurface(whole, { step: fine ? 0.0105 : 0.021, offset: 0.0045, region, blend: 0.036 }), part: () => PARTS.top });
  return out;
}

/** A small ellipsoid on one bone. */
function ball(at: V3, r: V3, bone: number, fine: boolean): Surface {
  const W = fine ? 12 : 7, H = fine ? 8 : 5;
  const position = new Float32Array((H + 1) * W * 3), normal = new Float32Array((H + 1) * W * 3), index: number[] = [];
  for (let j = 0; j <= H; j++) for (let i = 0; i < W; i++) {
    const v = (j / H) * Math.PI, u = (i / W) * Math.PI * 2, o = (j * W + i) * 3;
    const n: V3 = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)];
    const l = Math.hypot(n[0] / r[0], n[1] / r[1], n[2] / r[2]);
    for (let k = 0; k < 3; k++) { position[o + k] = at[k] + n[k] * r[k]; normal[o + k] = n[k] / r[k] / l; }
    if (j < H) {
      const a = j * W + i, b = j * W + ((i + 1) % W), c = a + W, d = b + W;
      if (j > 0) index.push(a, b, c);
      if (j < H - 1) index.push(b, d, c);
    }
  }
  const n = (H + 1) * W, skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { skinIndex[i * 4] = bone; skinWeight[i * 4] = 1; }
  return { position, normal, skinIndex, skinWeight, index };
}
