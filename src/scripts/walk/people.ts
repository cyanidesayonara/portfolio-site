/*
  The real bodies under the clothes. data/people.bin (tools/make-people.mjs) holds a woman, a man
  and a child standing the way humans.ts builds people, and a few dozen shapes that turn their
  heads into other heads. Here somebody's head is mixed, and the skin their clothes leave bare is
  handed out as a Surface, with what the face shader needs at each point:

  - where the point is on the one head the face is painted on, whoever's head this is;
  - how red the lips are there, and whether lashes grow there;
  - where it goes in a blink, a smile and with the mouth open, or when the hand closes.

  Three.js math only, so the worker and the tests can import it.
*/
import type { Surface, V3 } from './bodyMesh.ts';

export type Build = 'f' | 'm' | 'k';
/** How much of each shape: 0 is the average head, 1 all of it (and -1 its opposite). */
export type HeadMix = Partial<Record<'african' | 'asian' | 'european' | 'old' | 'girl' | 'fat' | 'round' | 'square' | 'oval' | 'noseWide' | 'noseLong' | 'noseHump' | 'noseCurve' | 'noseBroad' | 'mouthWide' | 'lipsFull' | 'mouthHigh' | 'chinLong' | 'chinOut' | 'chinWide' | 'jaw' | 'cheekBones' | 'cheekFull' | 'eyesBig' | 'eyesTilt' | 'brow' | 'foreheadHigh', number>>;

export const KIND = { skin: 0, eye: 1, teeth: 2 } as const;
export const MOVES = ['blink', 'smile', 'open'] as const;

export interface Skin extends Surface {
  kind: Uint8Array;
  /** Where each point is on the painted head (m, from the head joint), and the red of the lips. */
  ref: Float32Array;
  /**
    Where each goes in a blink, a smile and talk, in MOVE_SCALE, and the lashes beside the blink. On a
    hand the smile's place says where it goes as the hand closes, in GRIP_SCALE, and whose: -127 left, 127 right.
  */
  moves: Int8Array[];
  /** How much of the sky each point sees, 0 to 1. */
  sky: Float32Array;
}

interface Packed { at: number; scale: number }
interface Header {
  points: number; coarseHead: number; coarseAll: number; fineHead: number;
  /** Only one side of everything is kept: the row each point is in, and MIRROR if that is its twin across the body. */
  rows: { all: number; heads: number; hands: number };
  hands: { at: number; count: number }; grip: Packed; hold: V3;
  base: Record<Build, Packed>; ref: Packed;
  shapes: Record<string, Packed | Partial<Record<Build, Packed>>>;
  moves: Record<(typeof MOVES)[number], Packed>;
  skinIndex: number; skinWeight: number; kind: number; sky: number; lips: number; lash: number;
  eye: { c: V3; r: number };
  index: Record<'coarse' | 'fine' | 'eyes' | 'teeth', { at: number; count: number }>;
}
interface Store {
  h: Header;
  buf: ArrayBuffer;
  at: number;
  /** Points of the head that shapes move, as numbers of points of the whole. */
  heads: Uint16Array;
  base: Partial<Record<Build, { position: Float32Array; normal: Float32Array }>>;
  headTris: Uint16Array;
  /** As packed, both sides. */
  ref: Int16Array; moved: Int8Array[];
  /** By point: its place in `closed`, or -1. */
  handAt: Int16Array; closed: Int8Array;
}
let store: Store | null = null;
const MIRROR = 0x8000;
/** Calls `to` with each point's number, where its three numbers start and which way sideways goes. */
function unfold(buf: ArrayBuffer, table: number, n: number, to: (i: number, row: number, side: number) => void) {
  const rows = new Uint16Array(buf, table, n);
  for (let i = 0; i < n; i++) to(i, (rows[i] & ~MIRROR) * 3, rows[i] & MIRROR ? -1 : 1);
}
/** How many numbers there are to read from `at` on, at most `n` points of three. */
const room = (buf: ArrayBuffer, at: number, n: number, bytes: number) => Math.min(n * 3, Math.floor((buf.byteLength - at) / bytes));

export const peopleLoaded = () => store !== null;
/** What is left of a packed move times this is meters. The same for all three, so the shader needs one number. */
export const MOVE_SCALE = 0.02 / 127;
/** What is left of a packed closing hand times this is meters. */
export const GRIP_SCALE = 0.12 / 127;
/** The middle of a closed hand, where a bar runs: from the wrist, toward the thumb, down the hand and to the palm's side (m). */
export const HOLD: V3 = [-0.013, 0.098, 0.025];
export const holdOfStore = () => opened().h.hold;
/** What the painted head's coordinates are packed against (m). */
export const REF_SPAN = 0.25;
/** Where the painted head's eyes are (z to either side) and how big. */
export const EYE = { x: 0.07347, y: 0.07561, z: 0.03311, r: 0.018 } as const;

export function loadPeople(buf: ArrayBuffer) {
  const size = new DataView(buf).getUint32(0, true), at = 4 + size;
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))) as Header;
  const heads = new Uint16Array(h.coarseHead + h.fineHead - h.coarseAll);
  for (let i = 0; i < heads.length; i++) heads[i] = i < h.coarseHead ? i : i - h.coarseHead + h.coarseAll;
  const isHead = (v: number) => v < h.coarseHead || (v >= h.coarseAll && v < h.fineHead);
  const all = [...list(buf, at, h.index.fine)], tris: number[] = [];
  for (let i = 0; i < all.length; i += 3) if (isHead(all[i]) || isHead(all[i + 1]) || isHead(all[i + 2])) tris.push(all[i], all[i + 1], all[i + 2]);
  const hands = list(buf, at, h.hands), handAt = new Int16Array(h.points).fill(-1);
  hands.forEach((v, i) => { handAt[v] = i; });
  const whole = <T extends Int16Array | Int8Array>(q: Packed, out: T, bytes: number, points = heads.length, rows = h.rows.heads): T => {
    const from = at + q.at, n = room(buf, from, points, bytes), d = bytes === 2 ? new Int16Array(buf, from, n) : new Int8Array(buf, from, n);
    unfold(buf, at + rows, points, (i, row, side) => { out[i * 3] = d[row]; out[i * 3 + 1] = d[row + 1]; out[i * 3 + 2] = d[row + 2] * side; });
    return out;
  };
  store = { h, buf, at, heads, base: {}, ref: whole(h.ref, new Int16Array(heads.length * 3), 2), moved: MOVES.map((m) => whole(h.moves[m], new Int8Array(heads.length * 3), 1)), handAt, closed: whole(h.grip, new Int8Array(hands.length * 3), 1, hands.length, h.rows.hands), headTris: Uint16Array.from([...tris, ...list(buf, at, h.index.eyes), ...list(buf, at, h.index.teeth)]) };
}
/** From the file as it is served, packed with gzip. */
export async function unpackPeople(file: ArrayBuffer): Promise<ArrayBuffer> {
  return new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
const list = (buf: ArrayBuffer, at: number, l: { at: number; count: number }) => new Uint16Array(buf, at + l.at, l.count);

function opened(): Store {
  if (!store) throw new Error('loadPeople() comes before anybody is built.');
  return store;
}

/** Add up the normals of triangles, and make them one long. */
function normals(position: Float32Array, index: ArrayLike<number>, normal: Float32Array, which?: ArrayLike<number>) {
  const p = position, n = normal;
  if (which) for (let i = 0; i < which.length; i++) { const v = which[i] * 3; n[v] = n[v + 1] = n[v + 2] = 0; }
  else n.fill(0);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  const one = (v: number) => { const l = Math.hypot(n[v], n[v + 1], n[v + 2]) || 1; n[v] /= l; n[v + 1] /= l; n[v + 2] /= l; };
  if (which) for (let i = 0; i < which.length; i++) one(which[i] * 3);
  else for (let v = 0; v < n.length; v += 3) one(v);
}

/** The average woman, man or child, every point. */
export function baseOf(b: Build) {
  const s = opened();
  return (s.base[b] ??= (() => {
    const q = s.h.base[b], from = s.at + q.at, d = new Int16Array(s.buf, from, room(s.buf, from, s.h.points, 2)), position = new Float32Array(s.h.points * 3), normal = new Float32Array(position.length);
    unfold(s.buf, s.at + s.h.rows.all, s.h.points, (i, row, side) => { position[i * 3] = d[row] * q.scale; position[i * 3 + 1] = d[row + 1] * q.scale; position[i * 3 + 2] = d[row + 2] * q.scale * side; });
    normals(position, list(s.buf, s.at, s.h.index.fine), normal);
    normals(position, s.headTris, normal, s.heads);
    return { position, normal };
  })());
}

/** Somebody: the base with their own head on it. Every point, fine or not. */
export function bodyOf(b: Build, mix: HeadMix) {
  const s = opened(), base = baseOf(b), position = base.position.slice(), normal = base.normal.slice(), n = s.heads.length;
  for (const [name, k] of Object.entries(mix)) {
    const shape = s.h.shapes[name];
    const q = !shape ? undefined : 'scale' in shape ? (shape as Packed) : (shape as Partial<Record<Build, Packed>>)[b] ?? (b === 'k' ? (shape as Partial<Record<Build, Packed>>).m : undefined);
    if (!q || !k) continue;
    const from = s.at + q.at, d = new Int8Array(s.buf, from, room(s.buf, from, n, 1)), w = k * q.scale;
    unfold(s.buf, s.at + s.h.rows.heads, n, (i, row, side) => { const v = s.heads[i] * 3; position[v] += d[row] * w; position[v + 1] += d[row + 1] * w; position[v + 2] += d[row + 2] * w * side; });
  }
  normals(position, s.headTris, normal, s.heads);
  return { position, normal };
}
export type Body = ReturnType<typeof bodyOf>;

/** The skin of a body where `hidden` does not cover it, with its eyes and teeth. */
export function skinSurface(body: Body, fine: boolean, hidden: (x: number, y: number, z: number) => boolean): Skin {
  const s = opened(), { h, buf, at } = s, points = fine ? h.points : h.coarseAll, P = body.position;
  const under = new Uint8Array(points);
  for (let v = 0; v < points; v++) if (hidden(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])) under[v] = 1;
  const place = new Int32Array(points).fill(-1), order: number[] = [], index: number[] = [];
  const add = (l: Uint16Array) => {
    for (let i = 0; i < l.length; i += 3) {
      if (under[l[i]] && under[l[i + 1]] && under[l[i + 2]]) continue;
      for (let c = 0; c < 3; c++) { const v = l[i + c]; if (place[v] < 0) { place[v] = order.length; order.push(v); } index.push(place[v]); }
    }
  };
  add(list(buf, at, fine ? h.index.fine : h.index.coarse));
  if (fine) { add(list(buf, at, h.index.eyes)); add(list(buf, at, h.index.teeth)); }
  return gather(body, order, index);
}

function gather(body: Body, order: number[], index: number[]): Skin {
  const s0 = opened(), { h, buf, at } = s0, n = order.length;
  const bytes = (o: number, k = 1) => new Uint8Array(buf, at + o, h.points * k);
  const [si, sw, kinds, skies, lips, lash] = [bytes(h.skinIndex, 4), bytes(h.skinWeight, 4), bytes(h.kind), bytes(h.sky), bytes(h.lips), bytes(h.lash)];
  const refs = s0.ref, moved = s0.moved, by = MOVES.map((m) => h.moves[m].scale / MOVE_SCALE);
  const out: Skin = {
    position: new Float32Array(n * 3), normal: new Float32Array(n * 3), skinIndex: new Uint16Array(n * 4), skinWeight: new Float32Array(n * 4), index,
    kind: new Uint8Array(n), ref: new Float32Array(n * 4), moves: MOVES.map(() => new Int8Array(n * 4)), sky: new Float32Array(n),
  };
  for (let i = 0; i < n; i++) {
    const v = order[i], head = v < h.coarseHead ? v : v >= h.coarseAll && v < h.fineHead ? v - h.coarseAll + h.coarseHead : -1;
    for (let c = 0; c < 3; c++) { out.position[i * 3 + c] = body.position[v * 3 + c]; out.normal[i * 3 + c] = body.normal[v * 3 + c]; }
    for (let c = 0; c < 4; c++) { out.skinIndex[i * 4 + c] = si[v * 4 + c]; out.skinWeight[i * 4 + c] = sw[v * 4 + c] / 255; }
    out.kind[i] = kinds[v]; out.sky[i] = skies[v] / 255;
    if (head < 0) {
      out.ref[i * 4 + 1] = -1;
      const q = s0.handAt[v];
      if (q >= 0) {
        for (let c = 0; c < 3; c++) out.moves[1][i * 4 + c] = Math.max(-127, Math.min(127, Math.round((s0.closed[q * 3 + c] * h.grip.scale) / GRIP_SCALE)));
        out.moves[1][i * 4 + 3] = body.position[v * 3 + 2] < 0 ? -127 : 127;
      }
      continue;
    }
    for (let c = 0; c < 3; c++) {
      out.ref[i * 4 + c] = refs[head * 3 + c] * h.ref.scale;
      for (let m = 0; m < 3; m++) out.moves[m][i * 4 + c] = Math.max(-127, Math.min(127, Math.round(moved[m][head * 3 + c] * by[m])));
    }
    out.ref[i * 4 + 3] = lips[v] / 255;
    out.moves[0][i * 4 + 3] = lash[v] >> 1;
  }
  return out;
}

/** How the points of every body are joined and held, near or from afar. */
export function meshOf(fine: boolean) {
  const { h, buf, at } = opened();
  return { index: list(buf, at, fine ? h.index.fine : h.index.coarse), skinIndex: new Uint8Array(buf, at + h.skinIndex, h.points * 4), skinWeight: new Uint8Array(buf, at + h.skinWeight, h.points * 4) };
}

// ---------- The size of a skull, by direction, so hair and hats made for one head fit another ----------
const [AROUND, DOWN] = [28, 14];
/** What a skull is measured from (from the head joint). */
export const CROWN: V3 = [-0.012, 0.1, 0];
/** How far out the head goes, in rings from the crown to just over the jaw. The ears are left out. */
export function skullOf(body: Body, headY: number): Float32Array {
  const s = opened(), ref = s.ref, k = s.h.ref.scale, kinds = new Uint8Array(s.buf, s.at + s.h.kind, s.h.points);
  const sum = new Float32Array(AROUND * DOWN), n = new Float32Array(AROUND * DOWN);
  for (let i = 0; i < s.heads.length; i++) {
    const v = s.heads[i], rx = ref[i * 3] * k, ry = ref[i * 3 + 1] * k, rz = Math.abs(ref[i * 3 + 2] * k);
    if (kinds[v] || ry < -0.03 || (rx > -0.05 && rx < 0.02 && ry > 0.02 && ry < 0.12 && rz > 0.074) || (rx > 0.05 && ry < 0.085)) continue;
    const x = body.position[v * 3] - CROWN[0], y = body.position[v * 3 + 1] - headY - CROWN[1], z = body.position[v * 3 + 2], r = Math.hypot(x, y, z);
    // Inner walls (the mouth, the nose, behind the eyes) do not count.
    if (r < 0.06) continue;
    const a = (((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * AROUND), d = Math.min(DOWN - 1.001, (Math.acos(y / r) / (Math.PI * 0.72)) * (DOWN - 1));
    for (const [i0, wi] of [[Math.floor(a), 1 - (a % 1)], [Math.ceil(a) % AROUND, a % 1]]) for (const [j0, wj] of [[Math.floor(d), 1 - (d % 1)], [Math.ceil(d), d % 1]]) { const c = (i0 % AROUND) + j0 * AROUND; sum[c] += r * wi * wj; n[c] += wi * wj; }
  }
  const out = new Float32Array(AROUND * DOWN);
  for (let c = 0; c < out.length; c++) out[c] = n[c] > 0.05 ? sum[c] / n[c] : 0;
  // What no point fell in takes after its neighbors.
  for (let pass = 0; pass < 12 && out.some((v) => !v); pass++) {
    const from = out.slice();
    for (let j = 0; j < DOWN; j++) for (let i = 0; i < AROUND; i++) {
      if (from[i + j * AROUND]) continue;
      let q = 0, m = 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = from[((i + di + AROUND) % AROUND) + Math.max(0, Math.min(DOWN - 1, j + dj)) * AROUND]; if (o) { q += o; m++; } }
      if (m) out[i + j * AROUND] = q / m;
    }
  }
  return out;
}
/** The same for a shape given as a distance (made for the head in humans.ts). */
export function skullOfField(dist: (x: number, y: number, z: number) => number): Float32Array {
  const out = new Float32Array(AROUND * DOWN);
  for (let j = 0; j < DOWN; j++) for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2, d = (j / (DOWN - 1)) * Math.PI * 0.72, x = Math.sin(d) * Math.cos(a), y = Math.cos(d), z = Math.sin(d) * Math.sin(a);
    let r = 0.19;
    for (let s = 0; s < 30; s++) { const e = dist(CROWN[0] + x * r, CROWN[1] + y * r, z * r); if (e < 0.0004) break; r -= e * 0.9; }
    out[i + j * AROUND] = r;
  }
  return out;
}
/** Takes what was made for a skull `from` to a skull `to`, point by point, straight out from the middle. `stiff` things keep their shape better. */
export function refit(s: Surface, from: Float32Array, to: Float32Array, headY: number, stiff = false): Surface {
  let by = to.map((v, c) => v - from[c]);
  for (let n = 0; n < (stiff ? 40 : 0); n++) by = by.map((_, c) => { const i = c % AROUND, j = Math.floor(c / AROUND), g = (p: number, q: number) => by[((p + AROUND) % AROUND) + Math.max(0, Math.min(DOWN - 1, q)) * AROUND]; return (g(i - 1, j) + g(i + 1, j) + g(i, j - 1) + g(i, j + 1)) / 4; });
  const position = s.position.slice(), look = (x: number, y: number, z: number, r: number) => {
    const a = ((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * AROUND, d = Math.min(DOWN - 1.001, (Math.acos(Math.max(-1, Math.min(1, y / r))) / (Math.PI * 0.72)) * (DOWN - 1));
    const i = Math.floor(a), j = Math.floor(d), u = a - i, v = d - j, g = (p: number, q: number) => { return by[(p % AROUND) + q * AROUND]; };
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  };
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i] - CROWN[0], y = position[i + 1] - headY - CROWN[1], z = position[i + 2], r = Math.hypot(x, y, z) || 1;
    // Hair that hangs below the jaw keeps the width it has there.
    const m = look(x, y, z, r), flat = Math.hypot(x, z) || 1, low = Math.max(0, Math.min(1, (-y - 0.07) / 0.06));
    position[i] += (x / r) * m * (1 - low) + (x / flat) * m * low * 0.6;
    position[i + 1] += (y / r) * m * (1 - low);
    position[i + 2] += (z / r) * m * (1 - low) + (z / flat) * m * low * 0.6;
  }
  return { ...s, position };
}
