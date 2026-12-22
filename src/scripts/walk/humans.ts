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

export type HairStyle = 'ponytail' | 'short' | 'bun' | 'bald' | 'long';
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
export const BIND_ARM = 0.8;
export const BIND_LEG = 0.1;

export interface HumanBody extends Surface { part: Uint8Array }

const HEAD_Y = 1.72;
/** Head skin above this height carries a face. */
export const FACE_FROM = 1.62;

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

const armPivot = (side: number): V3 => [0, 1.5, side * 0.188];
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
      // Ears.
      prim(J.head, H(-0.008, 0.044, s * 0.079), H(-0.021, 0.08, s * 0.0925), 0.0085, 0.0145, 0.01, 0.75),
    );
  }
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
    prim(u, arm(side, -0.004, 0.016, -0.03), arm(side, 0, 0.09), 0.044 * t, 0.044 * t, 0.06),
    prim(u, arm(side, 0, 0.09), arm(side, 0, 0.32), 0.045 * t, 0.038 * t, 0.03),
    prim(l, arm(side, 0, 0.34), arm(side, 0.004, 0.42), 0.038 * t, 0.037 * t, 0.03),
    prim(l, arm(side, 0.004, 0.42), arm(side, 0.004, 0.565), 0.037 * t, 0.0235 * t, 0.03),
  ];
  const wrist = 0.575;
  if (!fine) {
    q.push(prim(l, arm(side, 0.004, wrist), arm(side, 0.01, wrist + 0.1), 0.029, 0.027, 0.03));
    return q;
  }
  // A palm, four fingers a little curled, and a thumb.
  for (const x of [-0.018, 0.002, 0.022]) q.push(prim(l, arm(side, x * 0.6 + 0.004, wrist + 0.01), arm(side, x + 0.004, wrist + 0.062), 0.0165, 0.0145, 0.014));
  for (let i = 0; i < 4; i++) {
    const x = -0.024 + i * 0.0185, len = [0.052, 0.064, 0.068, 0.06][i];
    q.push(prim(l, arm(side, x + 0.004, wrist + 0.066), arm(side, x + 0.006, wrist + 0.066 + len * 0.55, -0.004), 0.0096, 0.0088, 0.006));
    q.push(prim(l, arm(side, x + 0.006, wrist + 0.066 + len * 0.55, -0.004), arm(side, x + 0.006, wrist + 0.066 + len, -0.017), 0.0088, 0.0074, 0.006));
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
  return [{ s, part: () => PARTS.skin }];
}

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function hairPiece(b: BodySpec['build'], style: HairStyle, fine: boolean): Out {
  const H = (x: number, y: number, z = 0): V3 => [x, HEAD_Y + y, z];
  const skull = headPrims(b === 'k', b === 'f').filter((q) => q.bone === J.head && Math.max(q.ra, q.rb) > 0.06);
  const long = style === 'long';
  const extra: Prim[] = [];
  if (long) {
    // Falls behind the ears to the shoulders.
    extra.push(prim(J.head, H(-0.062, 0.12), H(-0.072, -0.1), 0.062, 0.05, 0.05, 1.3));
    for (const s of [-1, 1]) extra.push(prim(J.head, H(-0.03, 0.12, s * 0.066), H(-0.03, -0.11, s * 0.07), 0.04, 0.026, 0.04));
  } else if (style === 'short') {
    // Fuller on top, swept to one side.
    extra.push(prim(J.head, H(-0.05, 0.16, 0.01), H(0.045, 0.168, -0.022), 0.052, 0.04, 0.05, 1.3));
  } else {
    // Pulled back toward the tie.
    extra.push(prim(J.head, H(-0.05, 0.13), H(-0.112, 0.125), 0.075, 0.03, 0.05));
  }
  const region = (x: number, y: number, z: number) => {
    const hy = y - HEAD_Y, around = Math.abs(Math.atan2(z, x + 0.012));
    const nape = long ? 0.4 : style === 'short' ? 0.125 : 0.115;
    // Over the forehead, down past the temples to the tops of the ears, then to the nape.
    const part = style === 'short' ? 0.012 * smooth(0.02, -0.05, z) : 0.006 * smooth(0.02, 0.0, Math.abs(z));
    const line = 0.169 + part * 0.6 - 0.07 * smooth(0.5, 1.2, around) - nape * (long ? smooth(1.2, 1.6, around) : smooth(1.6, 2.2, around));
    return (line - hy) * 0.8;
  };
  const out: Out = [{
    s: tousle(thinEdge(buildSurface([...skull, ...extra], { step: fine ? 0.0115 : 0.0185, offset: style === 'short' ? 0.013 : 0.0115, region, blend: 0.02 }), skull, region), fine ? 0.003 : 0.002),
    part: () => PARTS.hair,
  }];
  if (style === 'ponytail') {
    const tail = [
      prim(J.hairTie, H(-0.12, 0.125), H(-0.165, 0.09), 0.022, 0.032, 0.02),
      prim(J.hairTie, H(-0.165, 0.09), H(-0.178, -0.01), 0.032, 0.029, 0.03),
      prim(J.hairTie, H(-0.178, -0.01), H(-0.162, -0.1), 0.028, 0.01, 0.03),
    ];
    out.push({ s: tousle(buildSurface(tail, { step: fine ? 0.0095 : 0.016 }), 0.003), part: (_x, _y, _z) => PARTS.hair });
    out.push({ s: ball(H(-0.126, 0.121), [0.014, 0.027, 0.027], J.head, fine), part: () => PARTS.top });
  } else if (style === 'bun') {
    out.push({ s: tousle(buildSurface([prim(J.hairTie, H(-0.128, 0.155), H(-0.142, 0.165), 0.046, 0.042, 0.02)], { step: fine ? 0.0095 : 0.016 }), 0.004), part: () => PARTS.hair });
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
function tousle(s: Surface, amount: number): Surface {
  const p = s.position, n = s.normal;
  for (let i = 0; i < p.length; i += 3) {
    const a = Math.atan2(p[i + 2], p[i] + 0.02), y = p[i + 1];
    const r = Math.sin(a * 17 + Math.sin(y * 37) * 1.6) * 0.6 + Math.sin(a * 31 + y * 50) * 0.4;
    p[i] += n[i] * r * amount; p[i + 1] += n[i + 1] * r * amount; p[i + 2] += n[i + 2] * r * amount;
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

/** Creases where cloth bunches: at the elbows, the waist and behind the knees. */
function crease(s: Surface, at: (x: number, y: number, z: number) => number): Surface {
  const p = s.position, n = s.normal;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    const w = at(x, y, z);
    if (w < 0.01) continue;
    const r = Math.sin(y * 92 + Math.sin(x * 21 + z * 13) * 2.2 + z * 24) * 0.6 + Math.sin(y * 57 - x * 44 + z * 30) * 0.4;
    p[i] += n[i] * r * w * 0.0052; p[i + 1] += n[i + 1] * r * w * 0.0052; p[i + 2] += n[i + 2] * r * w * 0.0052;
  }
  return refreshNormals(s);
}

function shirtPiece(b: BodySpec['build'], longSleeves: boolean, fine: boolean): Out {
  const f = b === 'f';
  const loose = longSleeves ? 0.005 : 0.009;
  const q = [
    ...torsoPrims(b),
    // Hangs from the chest instead of clinging to the waist.
    prim(J.torso, [0.006, 1.33, 0], [0.002, 1.03, 0], f ? 0.1 : 0.112, f ? 0.104 : 0.114, 0.06, f ? 1.26 : 1.32),
    prim(J.hips, [0, 1.0, 0], [0, 0.88, 0], f ? 0.11 : 0.114, 0.129, 0.05, 1.43),
    ...[-1, 1].flatMap((side) => mod(armPrims(side, b, false).slice(0, longSleeves ? 4 : 3), (p) => ({ ...p, ra: p.ra + loose, rb: p.rb + loose }))),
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
  if (fine) crease(s, (x, y, z) => {
    let w = 0.35 + 0.65 * smooth(1.18, 1.0, y);
    for (const side of [-1, 1]) {
      const l = alongLimb(armPivot(side), side, BIND_ARM, x, y, z);
      if (l.off < 0.11) w = Math.max(w * 0.6, smooth(0.12, 0.02, Math.abs(l.down - 0.33)), smooth(0.1, 0.02, Math.abs(l.down)) * 0.6);
    }
    return w;
  });
  return [{
    s,
    // A ribbed band round the neck.
    part: (x, y, z) => (y > 1.569 + Math.abs(z) * 0.1 - Math.max(0, x) * 0.62 ? PARTS.collar : PARTS.top),
  }];
}

function armPiece(b: BodySpec['build'], longSleeves: boolean, fine: boolean): Out {
  const from = longSleeves ? 0.51 : 0.19;
  return [-1, 1].map((side) => ({
    s: buildSurface(armPrims(side, b, fine), {
      step: fine ? 0.0118 : 0.024, blend: 0.02,
      keep: (x, y, z) => alongLimb(armPivot(side), side, BIND_ARM, x, y, z).down > from,
    }),
    part: () => PARTS.skin,
  }));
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
      step: fine ? 0.0128 : 0.027, blend: 0.036, region: (_x, y) => Math.max(y - 1.582, 0.002 - y),
    }),
    part: (_x, y) => (y < 0.09 ? PARTS.foot : PARTS.skin),
  }];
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
    return Math.max(Math.min(body, strap), y > 1.2 ? az - 0.142 : -1) * 0.8;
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
