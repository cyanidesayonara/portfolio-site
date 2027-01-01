/*
  Car bodies made from a few numbers: the plan is a rounded box that changes with the height (bumpers stand
  out, the nose and the tailgate lean back), cut off above by the shoulder line and below by the sill and the
  wheel arches. The cabin stands on it, narrower toward the roof. Lights, grille, seams and plates are patches
  that follow the same surface, so nothing floats or sinks in.

  Pure geometry: one list of triangles per finish. vehicles.ts gives them their materials. A car drives
  toward +x and stands on y 0.
*/
import * as THREE from 'three';

/** color, roughness, metalness. Under 0.2 rough counts as glass for the dust, over 0.68 as rubber (vehiclePaint.ts). */
export type Finish = readonly [number, number, number];
type Pt = readonly [number, number];

export interface BodySpec {
  len: number; wide: number;
  /** Lower edge, and the tire's radius with the two axles (rear, front). */
  sill: number; wheel: number; axles: Pt;
  /** The shoulder line from the tail to the nose: x, height. */
  belt: readonly Pt[];
  /** How far the nose and the tail stand back from the car's length at a height: height, meters. */
  nose: readonly Pt[]; tail: readonly Pt[];
  /** Corners in plan: how long and how wide they are. */
  noseCorner: Pt; tailCorner: Pt;
  /** Cabin: where its glass starts and ends at the shoulder and at the roof (rear, front), and the roof's height. */
  foot: Pt; head: Pt; roof: number;
  /** How much each side leans in from the shoulder to the roof. */
  lean: number;
  /** Along the cabin's side, 0 at the rear to 1 at the front: [from, to, what]. The rest is glass. */
  posts: readonly (readonly [number, number, 'paint' | 'dark'])[];
  /** The rear window is a panel. */
  blindRear?: boolean;
  /** Door seams on the side, by x. */
  seams: readonly number[];
  handles: readonly number[];
  /** Lights: lower edge, upper edge, how far in from the side and how far round the corner. */
  headlight: readonly [number, number, number, number]; taillight: readonly [number, number, number, number];
  /** Grille between the lights, and the wider opening below: lower edge, upper edge, half width. */
  grille?: readonly [number, number, number]; intake: readonly [number, number, number];
  /** Black plastic round the foot of the body, as part of its height. */
  cladding?: number;
  /** Plain steel wheels with a cap, or alloys with this many spokes. */
  spokes: number;
  rails?: boolean;
}

const at = (line: readonly Pt[], x: number) => {
  if (x <= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) if (x <= line[i][0]) { const [a, p] = line[i - 1], [b, q] = line[i], t = (x - a) / (b - a); return p + (q - p) * t * t * (3 - 2 * t) * 0.5 + (q - p) * t * 0.5; }
  return line[line.length - 1][1];
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export class Parts {
  readonly list = new Map<Finish, { pos: number[]; nor: number[] }>();
  private of(f: Finish) { let l = this.list.get(f); if (!l) this.list.set(f, (l = { pos: [], nor: [] })); return l; }
  tri(f: Finish, p: readonly THREE.Vector3[], n: readonly THREE.Vector3[]) {
    const l = this.of(f);
    for (let i = 0; i < 3; i++) { l.pos.push(p[i].x, p[i].y, p[i].z); l.nor.push(n[i].x, n[i].y, n[i].z); }
  }
  add(f: Finish, g: THREE.BufferGeometry, m?: THREE.Matrix4) {
    const s = g.index ? g.toNonIndexed() : g.clone(), l = this.of(f);
    if (m) s.applyMatrix4(m);
    for (const v of s.attributes.position.array) l.pos.push(v);
    for (const v of s.attributes.normal.array) l.nor.push(v);
  }
  box(f: Finish, w: number, h: number, d: number, x: number, y: number, z: number, rz = 0) {
    this.add(f, new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z));
  }
  /** A small flat rectangle facing along x. */
  face(f: Finish, d: number, wide: number, tall: number, x: number, y: number, z: number) {
    this.add(f, new THREE.PlaneGeometry(wide, tall).rotateY((d * Math.PI) / 2), new THREE.Matrix4().makeTranslation(x, y, z));
  }
  /**
    A sheet of `cols` by `rows` cells on the near side, and its mirror image. `side` gives a point; normals come
    from its neighbors. `finish` says what a cell is made of, or null for a hole.
  */
  sheet(cols: number, rows: number, side: (i: number, j: number) => THREE.Vector3, finish: (i: number, j: number) => Finish | null, both = true) {
    const P: THREE.Vector3[][] = [], N: THREE.Vector3[][] = [], u = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= cols; i++) { P.push([]); for (let j = 0; j <= rows; j++) P[i].push(side(i, j)); }
    const far = (a: THREE.Vector3, b: THREE.Vector3) => a.distanceToSquared(b) > 1e-7;
    for (let i = 0; i <= cols; i++) {
      N.push([]);
      for (let j = 0; j <= rows; j++) {
        // Past any neighbor that lies in the same spot.
        let a = i, b = i, c = j, d = j;
        while (a > 0 && (a === i || !far(P[a][j], P[i][j]))) a--;
        while (b < cols && (b === i || !far(P[b][j], P[i][j]))) b++;
        while (c > 0 && (c === j || !far(P[i][c], P[i][j]))) c--;
        while (d < rows && (d === j || !far(P[i][d], P[i][j]))) d++;
        u.subVectors(P[b][j], P[a][j]); v.subVectors(P[i][d], P[i][c]);
        N[i].push(new THREE.Vector3().crossVectors(u, v).normalize());
      }
    }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const f = finish(i, j);
      if (!f) continue;
      for (const q of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) {
        const p = q.map(([a, b]) => P[a][b]), n = q.map(([a, b]) => N[a][b]);
        if (u.subVectors(p[1], p[0]).cross(v.subVectors(p[2], p[0])).lengthSq() < 1e-12) continue;
        // Where the sheet runs to a point there is no neighbor to go by, or one that faces elsewhere: the triangle's own.
        u.normalize();
        n.forEach((w, k) => { if (w.lengthSq() < 0.5 || w.dot(u) < 0.05) n[k] = u.clone(); });
        this.tri(f, p, n);
        if (both) { const m = (w: THREE.Vector3) => new THREE.Vector3(w.x, w.y, -w.z); this.tri(f, [p[0], p[2], p[1]].map(m), [n[0], n[2], n[1]].map(m)); }
      }
    }
  }
}

const FACE = [0, 0.5, 1] as const, ARC = [1, 2, 3].map((k) => (k / 4) * Math.PI / 2);

/** The rounded plan of something between two ends, from the middle of its tail round the side to the middle of its nose. */
function plan(x0: number, x1: number, half: number, xs: readonly number[], tail: Pt, nose: Pt, bow: number): Pt[] {
  const out: Pt[] = [], curve = (z: number) => bow * (z / half) ** 2;
  const end = (x: number, d: number, [l, w]: Pt) => {
    const face = FACE.map((f) => f * (half - w)).map((z): Pt => [x - d * curve(z), z]);
    const arc = ARC.map((a): Pt => { const z = half - w + w * Math.sin(a); return [x - d * (l * (1 - Math.cos(a)) + curve(z) * Math.cos(a)), z]; });
    return [...face, ...arc, [x - d * l, half] as Pt];
  };
  out.push(...end(x0, -1, tail));
  for (const x of xs) out.push([x, half]);
  out.push(...end(x1, 1, nose).reverse());
  return out;
}
const END = FACE.length + ARC.length + 1;

export interface Looks { paint: Finish; doors?: Finish; tailgate?: Finish; trim: Finish }
export const GLASS: Finish = [0x18212a, 0.1, 0.35], BLACK: Finish = [0x1a1c20, 0.8, 0], RUBBER: Finish = [0x17181a, 0.88, 0], RIM: Finish = [0xb4bac0, 0.35, 0.7], CHROME: Finish = [0xc9ced2, 0.24, 0.85],
  CLEAR: Finish = [0xe8ecec, 0.22, 0.25], RED: Finish = [0xa31a18, 0.3, 0.05], AMBER: Finish = [0xd07a1c, 0.35, 0], PLATE: Finish = [0xf0efe8, 0.45, 0], EU: Finish = [0x1d4fa0, 0.45, 0], SEAM: Finish = [0x0d0e10, 0.85, 0], GREEN: Finish = [0x37c24e, 0.3, 0];

/** One wheel, its outside at z 0 facing +z, at the origin. */
function wheel(out: Parts, r: number, spokes: number, x: number, z: number, s: number) {
  const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI)).setPosition(x, r, z);
  const lathe = (pts: Pt[], n = 14) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n);
  out.add(RUBBER, lathe([[r, -0.2], [r, -0.03], [r * 0.93, 0], [r * 0.66, 0.004]], 16), m);
  if (spokes) {
    out.add(BLACK, lathe([[r * 0.66, -0.03], [0.001, -0.035]], 10), m);
    out.add(RIM, lathe([[r * 0.68, 0.005], [r * 0.58, 0]]), m);
    for (let i = 0; i < spokes; i++) out.add(RIM, new THREE.PlaneGeometry(r * 0.6, r * 0.17).rotateX(-Math.PI / 2).translate(r * 0.32, 0, 0).rotateY((i / spokes) * Math.PI * 2 + 0.3), m);
    out.add(BLACK, new THREE.CircleGeometry(r * 0.1, 7).rotateX(-Math.PI / 2).translate(0, 0.003, 0), m);
  } else {
    out.add(RIM, lathe([[r * 0.67, 0.006], [r * 0.6, -0.02], [0.001, 0.012]]), m);
    out.add(BLACK, lathe([[r * 0.5, 0.0], [r * 0.43, 0.004]], 14), m);
  }
}

export function carBody(c: BodySpec, look: Looks): Parts {
  const out = new Parts(), L = c.len / 2, half = c.wide / 2, arch = c.wheel + 0.06, top = Math.max(...c.belt.map((p) => p[1]));
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // ---- Body ----
  const xs: number[] = [];
  const ends = [-L + c.tailCorner[0] + 0.08, L - c.noseCorner[0] - 0.08];
  for (const a of c.axles) { xs.push(a - arch - 0.002, a - arch); for (let k = 1; k < 7; k++) xs.push(a - arch * Math.cos((k / 7) * Math.PI)); xs.push(a + arch, a + arch + 0.002); }
  for (const x of [...c.seams, 0]) xs.push(x);
  const side = [...new Set(xs)].filter((x) => x > ends[0] && x < ends[1]).sort((a, b) => a - b);
  // A side bulges: widest a little above the middle, tucked in below and toward the shoulder.
  const wideAt = (y: number) => { const t = (y - c.sill) / (top - c.sill); return half * (1 - 0.055 * Math.max(0, 0.45 - t) ** 1.5 * 4 - 0.05 * Math.max(0, t - 0.62) ** 1.6 * 4); };
  const shape = (y: number) => plan(-L + at(c.tail, y), L - at(c.nose, y), wideAt(y), side, c.tailCorner, c.noseCorner, 0.09);
  const low = (x: number) => { for (const a of c.axles) { const d = Math.abs(x - a); if (d <= arch + 1e-6) return c.wheel + Math.sqrt(Math.max(0, arch * arch - d * d)); } return c.sill; };
  const mid = shape((c.sill + top) / 2), n = mid.length - 1, rows = [0, c.cladding ?? 0.1, 0.38, 0.68, 0.9, 1];
  // The nose leans back as it rises, but no further than the first station of the side: past that it would fold over the bonnet.
  const point = (i: number, y: number): Pt => {
    const [x, z] = shape(y)[i], front = i - (n - END), back = END - 1 - i;
    return [front > 0 ? Math.max(x, side[side.length - 1] + front * 0.02) : back >= 0 ? Math.min(x, side[0] - (back + 1) * 0.02) : x, z];
  };
  // The shoulder's height where a station ends up, which is further back than where it starts.
  const shoulder = mid.map(([x0], i) => { let y = at(c.belt, x0); for (let k = 0; k < 8; k++) y = mix(y, at(c.belt, point(i, y)[0]), 0.6); return y; });
  const P = (i: number, s: number) => { const y = mix(low(mid[i][0]), shoulder[i], s), [x, z] = point(i, y); return V(x, y, z); };
  const doorFrom = Math.min(...c.seams), doorTo = Math.max(...c.seams);
  out.sheet(n, rows.length - 1, (i, j) => P(i, rows[j]), (i, j) => {
    if (j === 0) return look.trim;
    const x = (mid[i][0] + mid[i + 1][0]) / 2;
    if (look.doors && x > doorFrom && x < doorTo && i >= END && i < n - END) return look.doors;
    if (look.tailgate && i < 3 && j > 2) return look.tailgate;
    return look.paint;
  });
  // The bonnet and whatever is behind the cabin: across from side to side.
  const across = [1, 0.85, 0];
  out.sheet(n, across.length - 1, (i, j) => { const p = P(i, 1), f = across[j]; return V(p.x, p.y + 0.055 * (1 - f * f) * Math.min(1, (p.z / half) * 1.2), p.z * f); }, () => look.paint);
  // Under it, dark: the arches' insides and the floor.
  out.box(BLACK, c.len - 0.5, 0.22, c.wide - 0.4, 0, c.sill + 0.12, 0);
  for (const a of c.axles) out.box(BLACK, arch * 2 + 0.04, arch * 1.5, c.wide - 0.46, a, c.wheel + 0.1, 0);
  // The arches' linings, from their rims in to that.
  for (const a of c.axles) out.sheet(8, 1, (i, j) => { const t = ((i - 1) / 6) * Math.PI, y = i === 0 || i === 8 ? c.sill : c.wheel + arch * Math.sin(t); return V(a - arch * Math.cos(Math.max(0, Math.min(Math.PI, t))), y, j ? wideAt(y) - 0.004 : half - 0.25); }, () => BLACK);
  for (const a of c.axles) for (const s of [-1, 1]) wheel(out, c.wheel, c.spokes, a, s * (half - 0.035), s);

  // ---- Cabin ----
  const cuts = [...new Set([0, 1, ...c.posts.flatMap((p) => [p[0], p[1]])])].sort((a, b) => a - b), base = at(c.belt, (c.foot[0] + c.foot[1]) / 2) - 0.02;
  const cabin = (s: number) => {
    const x0 = mix(c.foot[0], c.head[0], s), x1 = mix(c.foot[1], c.head[1], s), w = half * 0.93 - c.lean * s + 0.02 * Math.sin(s * Math.PI), corner = mix(0.16, 0.2, s);
    return plan(x0, x1, w, cuts.slice(1, -1).map((u) => mix(x0 + 0.13, x1 - 0.2, u)), [0.1, corner], [0.17, corner], 0.07);
  };
  const levels = [0, 0.1, 0.5, 0.9, 1], m = cabin(0).length - 1;
  const crown = (x: number) => { const t = (x - (c.head[0] + c.head[1]) / 2) / ((c.head[1] - c.head[0]) / 2); return 0.045 * (1 - Math.min(1, t * t)); };
  const Q = (i: number, s: number) => { const [x, z] = cabin(s)[i], b = Math.min(base + 0.02, at(c.belt, x)) - 0.02; return V(x, mix(b, c.roof - 0.045 + crown(x), s) , z * (s === 1 ? 0.95 : 1)); };
  const kind = (i: number): Finish => {
    if (i < 2) return c.blindRear ? look.tailgate ?? look.paint : GLASS;
    if (i < END - 1) return look.paint; // The rear corners.
    if (i >= m - 2) return GLASS;
    if (i >= m - END + 1) return look.paint; // And the front ones, which lean with the windshield.
    const u = (cuts[i - END + 1] + cuts[i - END + 2]) / 2, post = c.posts.find((p) => u > p[0] && u < p[1]);
    return post ? (post[2] === 'paint' ? look.paint : BLACK) : GLASS;
  };
  out.sheet(m, levels.length - 1, (i, j) => Q(i, levels[j]), (i, j) => (j === 0 || j >= levels.length - 2 ? (i < 2 || i >= m - 2) && j === 0 ? BLACK : look.paint : kind(i)));
  out.sheet(m, across.length - 1, (i, j) => { const p = Q(i, 1), f = across[j]; return V(p.x, p.y + 0.03 * (1 - f * f) * Math.min(1, (p.z / half) * 1.4), p.z * f); }, () => look.paint);

  // ---- On the surface: patches that follow it ----
  /** A station's point at a height, on the straight edges the body is really drawn with. */
  const onMesh = (i: number, y: number) => {
    let a = P(i, 0);
    for (let j = 1; j < rows.length; j++) { const b = P(i, rows[j]); if (y <= b.y || j === rows.length - 1) return a.lerp(b, Math.max(0, Math.min(0.99, (y - a.y) / (b.y - a.y || 1)))); a = b; }
    return a;
  };
  /** Where the body is at a height: at x along the side, or at z on the nose (`d` 1) or the tail (-1); past the face it goes round the corner. */
  const onSide = (x: number, y: number, off: number) => V(x, y, wideAt(y) + off);
  const onEnd = (d: number, t: number, y: number, off: number) => {
    // `t` counts stations from the middle of the end.
    const k = Math.min(Math.floor(t), END - 1), f = t - k, a = onMesh(d > 0 ? n - k : k, y), b = onMesh(d > 0 ? n - 1 - k : k + 1, y), p = a.clone().lerp(b, f);
    const nx = d * (b.z - a.z), nz = d * (a.x - b.x), l = Math.hypot(nx, nz) || 1;
    return p.set(p.x + (nx / l) * off, p.y + off * 0.3, p.z + (nz / l) * off);
  };
  const station = (d: number, z: number, y: number) => { for (let k = 0; k < END; k++) { const a = onMesh(d > 0 ? n - k : k, y).z, b = onMesh(d > 0 ? n - 1 - k : k + 1, y).z; if (z <= b + 1e-6) return k + (z - a) / (b - a || 1); } return END - 0.01; };
  const patch = (f: Finish, d: number, t0: number, t1: number, y0: (u: number) => number, y1: (u: number) => number, off: number, tall = 3) => {
    // Bent where the body is bent: at every station on the way.
    const ts = [t0]; for (let k = Math.floor(t0) + 1; k < t1 - 0.02; k++) if (k > t0 + 0.02) ts.push(k); ts.push(t1);
    if (d > 0) ts.reverse();
    out.sheet(ts.length - 1, tall, (i, j) => { const u = (ts[i] - t0) / (t1 - t0); return onEnd(d, ts[i], mix(y0(u), y1(u), j / tall), off); }, () => f);
  };
  for (const x of c.seams) out.sheet(1, 5, (i, j) => onSide(x - 0.006 + i * 0.012, mix(Math.max(c.sill + 0.06, low(x) + 0.02), at(c.belt, x) - 0.005, j / 5), 0.003), () => SEAM);
  out.sheet(4, 1, (i, j) => onSide(mix(doorFrom, doorTo, i / 4), c.sill + 0.13 + j * 0.01, 0.003), () => SEAM);
  for (const x of c.handles) out.box(look.doors ?? look.paint, 0.17, 0.028, 0.035, x, top - 0.13, wideAt(top - 0.13) + 0.004), out.box(look.doors ?? look.paint, 0.17, 0.028, 0.035, x, top - 0.13, -wideAt(top - 0.13) - 0.004);
  const [h0, h1, hin, hround] = c.headlight, [r0, r1, rin, rround] = c.taillight;
  const front = station(1, half - hin, h0), back = station(-1, half - rin, r0);
  patch(BLACK, 1, front - 0.1, END - 1 + hround + 0.05, (u) => h0 - 0.012 + u * 0.03, (u) => h1 + 0.012 + u * 0.015, 0.006);
  patch(CLEAR, 1, front, END - 1 + hround, (u) => h0 + u * 0.03, (u) => h1 + u * 0.015, 0.011);
  patch(AMBER, 1, END - 1.3 + hround, END - 1 + hround, (u) => h0 + 0.035 + u * 0.01, () => h1, 0.014, 2);
  patch(BLACK, -1, back - 0.07, END - 0.97 + rround, () => r0 - 0.01, (u) => r1 + 0.01 - u * 0.02, 0.006);
  patch(RED, -1, back, END - 1 + rround, () => r0, (u) => r1 - u * 0.02, 0.01);
  patch(CLEAR, -1, back + 0.2, back + 1.1, () => r0 + (r1 - r0) * 0.34, () => r0 + (r1 - r0) * 0.55, 0.014, 1);
  if (c.grille) { const t = station(1, c.grille[2], c.grille[0]); patch(BLACK, 1, 0, t, () => c.grille![0], () => c.grille![1], 0.007); patch(CHROME, 1, 0, t, () => c.grille![1] - 0.012, () => c.grille![1] + 0.01, 0.011, 1); }
  { const t = station(1, c.intake[2], c.intake[0]); patch(BLACK, 1, 0, t, () => c.intake[0], (u) => c.intake[1] - u * u * 0.03, 0.007); }
  // Plates: white with the blue band, and a row of characters one can't make out.
  for (const d of [-1, 1]) {
    const y = d > 0 ? c.intake[1] - 0.03 : Math.min(c.taillight[0] - 0.03, 0.62), x = onEnd(d, 0, y, 0.016).x;
    out.face(PLATE, d, 0.48, 0.105, x, y, 0); out.face(EU, d, 0.04, 0.1, x + d * 0.002, y, d * 0.215);
    for (const k of [-3, -2, -1, 0, 1.4, 2.4, 3.4]) out.face(BLACK, d, 0.03, 0.062, x + d * 0.002, y, -d * (k * 0.052 - 0.012));
  }
  // Mirrors, on the front corner of the cabin.
  for (const s of [-1, 1]) {
    const x = c.foot[1] - 0.28, y = base + 0.11, g = new THREE.SphereGeometry(0.5, 8, 6);
    out.add(look.paint, g, new THREE.Matrix4().compose(V(x, y, s * (half + 0.03)), new THREE.Quaternion(), V(0.12, 0.14, 0.2)));
    out.face(GLASS, -1, 0.14, 0.09, x - 0.061, y, s * (half + 0.03));
    out.box(BLACK, 0.06, 0.03, 0.16, x + 0.01, y - 0.05, s * (half - 0.07));
  }
  if (c.rails) for (const s of [-1, 1]) {
    const x = (c.head[0] + c.head[1]) / 2, l = (c.head[1] - c.head[0]) * 0.36, z = s * (half * 0.93 - c.lean - 0.09);
    out.box(BLACK, l * 2, 0.022, 0.03, x, c.roof + 0.034, z);
    for (const e of [-1, 0, 1]) out.box(BLACK, 0.09, 0.06, 0.028, x + e * (l - 0.045), c.roof + 0.008, z);
  }
  return out;
}
