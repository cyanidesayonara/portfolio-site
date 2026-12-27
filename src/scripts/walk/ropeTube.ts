/*
  The leash rope as one tube mesh: a Catmull-Rom curve through the rendered
  rope points, swept with a small ring. Pure math on preallocated arrays, so
  the game rewrites a single BufferGeometry in place every frame: one draw
  call, no per-frame allocation, and no notches at the bends.
*/
export const ROPE_SIDES = 6;

/** Rings for `n` control points: two per segment, so the tube passes through every point. */
export const ropeRingCount = (n: number) => 2 * (n - 1) + 1;

/** Triangle indices for an open-ended tube of `rings` rings of `sides` vertices, wound outward. */
export function tubeIndex(rings: number, sides = ROPE_SIDES) {
  const idx = new Uint16Array((rings - 1) * sides * 6);
  let k = 0;
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + ((j + 1) % sides);
      const c = a + sides, d = b + sides;
      idx[k++] = a; idx[k++] = b; idx[k++] = c;
      idx[k++] = b; idx[k++] = d; idx[k++] = c;
    }
  }
  return idx;
}

/** Sample a uniform Catmull-Rom spline through the `n` xyz points in `src` into `rings` xyz points in `out`. */
export function sampleCatmullRom(src: ArrayLike<number>, n: number, out: Float32Array, rings: number) {
  for (let r = 0; r < rings; r++) {
    const u = (r / (rings - 1)) * (n - 1);
    const i = Math.min(n - 2, Math.floor(u));
    const s = u - i, s2 = s * s, s3 = s2 * s;
    for (let c = 0; c < 3; c++) {
      const p1 = src[i * 3 + c], p2 = src[(i + 1) * 3 + c];
      // Mirrored phantom points at the ends keep the curve straight there.
      const p0 = i > 0 ? src[(i - 1) * 3 + c] : 2 * p1 - p2;
      const p3 = i + 2 < n ? src[(i + 2) * 3 + c] : 2 * p2 - p1;
      out[r * 3 + c] = 0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s2 + (3 * p1 - p0 - 3 * p2 + p3) * s3);
    }
  }
}

/**
  Sweep a ring of `sides` vertices of `radius` along the `rings` centers,
  writing positions and unit normals. Each ring's frame is carried over from
  the previous one (projected off the new tangent), so the tube never twists
  or flips at a bend.
*/
export function writeTube(center: ArrayLike<number>, rings: number, radius: number, pos: Float32Array, nor: Float32Array, sides = ROPE_SIDES) {
  let tx = 1, ty = 0, tz = 0;
  let nx = 0, ny = 1, nz = 0;
  for (let i = 0; i < rings; i++) {
    const a = Math.max(0, i - 1) * 3, b = Math.min(rings - 1, i + 1) * 3;
    const dx = center[b] - center[a], dy = center[b + 1] - center[a + 1], dz = center[b + 2] - center[a + 2];
    const tl = Math.hypot(dx, dy, dz);
    if (tl > 1e-6) { tx = dx / tl; ty = dy / tl; tz = dz / tl; } // else keep the last tangent
    if (i === 0) {
      // Seed with the world axis least aligned with the tangent.
      if (Math.abs(ty) < 0.9) { nx = 0; ny = 1; nz = 0; } else { nx = 1; ny = 0; nz = 0; }
    }
    let d = nx * tx + ny * ty + nz * tz;
    nx -= tx * d; ny -= ty * d; nz -= tz * d;
    let nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-6) {
      // The carried normal lines up with the tangent: reseed.
      if (Math.abs(ty) < 0.9) { nx = 0; ny = 1; nz = 0; } else { nx = 1; ny = 0; nz = 0; }
      d = nx * tx + ny * ty + nz * tz;
      nx -= tx * d; ny -= ty * d; nz -= tz * d;
      nl = Math.hypot(nx, ny, nz);
    }
    nx /= nl; ny /= nl; nz /= nl;
    // Binormal = tangent x normal, so (normal, binormal, tangent) is right-handed.
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    const cx = center[i * 3], cy = center[i * 3 + 1], cz = center[i * 3 + 2];
    for (let j = 0; j < sides; j++) {
      const ang = (j / sides) * Math.PI * 2;
      const co = Math.cos(ang), si = Math.sin(ang);
      const ox = nx * co + bx * si, oy = ny * co + by * si, oz = nz * co + bz * si;
      const k = (i * sides + j) * 3;
      pos[k] = cx + ox * radius; pos[k + 1] = cy + oy * radius; pos[k + 2] = cz + oz * radius;
      nor[k] = ox; nor[k + 1] = oy; nor[k + 2] = oz;
    }
  }
}

/** Widest loop slack rope lies in (m). */
export const LOOP_MAX = 0.36;

/** The loop's radius for so much rope to spare: one round takes up its circumference. */
export const loopRadius = (spare: number) => Math.min(LOOP_MAX, Math.max(0, spare - 0.25) / (Math.PI * 2));

export interface LoopPoint {
  /** How far to move along the rope's line, toward the far end, and to its side (m). */
  along: number;
  side: number;
  /** How near the ground: 0 at the ends, 1 in the loop. */
  low: number;
  /** How far round the loop, 0 to 1. */
  turn: number;
}

/**
  Slack lies in one round loop on the ground, as in PoLR 1: down from one end, once round a circle
  of radius `r` halfway, and up to the other. For a point `t` (0 to 1) of a rope whose ends are
  `chord` apart, spread evenly along its whole length. The ends stay where they are.
*/
export function slackLoop(t: number, r: number, chord: number, out: LoopPoint): LoopPoint {
  const round = Math.PI * 2 * r, share = round / (chord + round), from = (1 - share) / 2;
  const turn = share > 1e-6 ? Math.min(1, Math.max(0, (t - from) / share)) : t < 0.5 ? 0 : 1;
  const base = t < from ? t / (1 - share) : t > 1 - from ? 1 - (1 - t) / (1 - share) : 0.5;
  const s = Math.min(1, Math.min(t, 1 - t) / from), a = turn * Math.PI * 2;
  out.along = (base - t) * chord + Math.sin(a) * r;
  out.side = (1 - Math.cos(a)) * r;
  out.low = s * s * (3 - 2 * s);
  out.turn = turn;
  return out;
}

/** Clear space between the middle of the drawn rope and what it lies against (m); the rope is 0.018 thick each way. */
export const ROPE_PAD = 0.03;

/**
  Lay the rope's curve over the ground under it. `tops` has the ground's height at each ring; between
  two rings the rope clears the higher one, so it goes over a step's edge and not through it. The
  ends, in a hand and at a collar, stay.
*/
export function layOver(center: Float32Array, rings: number, tops: ArrayLike<number>, gap = 0.02) {
  for (let i = 1; i < rings - 1; i++) {
    center[i * 3 + 1] = Math.max(center[i * 3 + 1], Math.max(tops[i - 1], tops[i], tops[i + 1]) + gap);
  }
}

interface Round { x: number; z: number; r: number }

/** Push a point in the xyz array `a` (at offset `k`) sideways out of everything round. */
function pushOut(a: Float32Array, k: number, round: readonly Round[]) {
  for (const o of round) {
    const dx = a[k] - o.x, dz = a[k + 2] - o.z, d = Math.hypot(dx, dz), min = o.r + ROPE_PAD;
    if (d >= min) continue;
    a[k] = d > 1e-5 ? o.x + (dx / d) * min : o.x + min;
    a[k + 2] = d > 1e-5 ? o.z + (dz / d) * min : o.z;
  }
}

/**
  Move a rope point from where the physics has it to (x, z), sliding round poles on the way: in
  short steps, so it can never come out on the far side of one.
*/
export function slideTo(a: Float32Array, k: number, fromX: number, fromZ: number, x: number, z: number, round: readonly Round[]) {
  const dx = x - fromX, dz = z - fromZ, steps = Math.min(40, Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.04)));
  a[k] = fromX; a[k + 2] = fromZ;
  for (let i = 0; i < steps; i++) {
    a[k] += dx / steps; a[k + 2] += dz / steps;
    pushOut(a, k, round);
  }
}

/** How deep the pieces either side of the point at `k` cut into anything round: 0 clear, 1 through the middle. */
function deepest(a: Float32Array, k: number, round: readonly Round[]) {
  let worst = 0;
  for (const o of round) {
    for (let e = k - 3; e <= k; e += 3) {
      const ex = a[e + 3] - a[e], ez = a[e + 5] - a[e + 2], l2 = ex * ex + ez * ez;
      const t = l2 > 1e-9 ? Math.min(1, Math.max(0, ((o.x - a[e]) * ex + (o.z - a[e + 2]) * ez) / l2)) : 0;
      worst = Math.max(worst, 1 - Math.hypot(a[e] + ex * t - o.x, a[e + 2] + ez * t - o.z) / o.r);
    }
  }
  return worst;
}

/**
  Ease the kinks out of slack rope: the physics leaves it in sharp folds, most of all wound round a
  pole. Writes x and z of the `n` points into the xyz array `out`. `from` and `to` are where the
  drawn rope starts and ends (the collar, the hand); the rest is pulled along after them, and no
  point is drawn across anything round.
*/
export function easeKinks(pts: readonly { x: number; z: number }[], out: Float32Array, n: number, from: { x: number; z: number }, to: { x: number; z: number }, round: readonly Round[], passes = 10) {
  for (let i = 0; i < n; i++) { out[i * 3] = pts[i].x; out[i * 3 + 2] = pts[i].z; }
  out[0] = from.x; out[2] = from.z; out[n * 3 - 3] = to.x; out[n * 3 - 1] = to.z;
  const near = round.filter((o) => {
    for (let i = 0; i < n; i++) if (Math.hypot(out[i * 3] - o.x, out[i * 3 + 2] - o.z) < o.r + 0.4) return true;
    return false;
  });
  for (let pass = 0; pass < passes; pass++) {
    // Every other point, then the rest, so each moves toward neighbors that hold still.
    for (let odd = 1; odd <= 2; odd++) {
      for (let i = odd; i < n - 1; i += 2) {
        const k = i * 3, x = out[k], z = out[k + 2], was = deepest(out, k, near);
        slideTo(out, k, x, z, x + ((out[k - 3] + out[k + 3]) / 2 - x) * 0.5, z + ((out[k - 1] + out[k + 5]) / 2 - z) * 0.5, near);
        // Not if that drags the rope on either side of this point across a pole.
        const now = deepest(out, k, near);
        if (now > 0.35 && now > was) { out[k] = x; out[k + 2] = z; }
      }
    }
  }
}

/**
  The curve between two rope points cuts the corner at a pole: lay it back on the outside, first the
  points and then the straight pieces between them. The ends stay.
*/
export function layRound(center: Float32Array, rings: number, round: readonly Round[]) {
  for (let i = 1; i < rings - 1; i++) pushOut(center, i * 3, round);
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (let i = 0; i < rings - 1; i++) {
      const a = i * 3, b = a + 3;
      for (const o of round) {
        const ex = center[b] - center[a], ez = center[b + 2] - center[a + 2], l2 = ex * ex + ez * ez;
        const t = l2 > 1e-9 ? Math.min(1, Math.max(0, ((o.x - center[a]) * ex + (o.z - center[a + 2]) * ez) / l2)) : 0;
        const dx = center[a] + ex * t - o.x, dz = center[a + 2] + ez * t - o.z, d = Math.hypot(dx, dz);
        const short = o.r + ROPE_PAD - 0.006 - d;
        if (short <= 0) continue;
        // Move whichever ends are free so that the nearest spot on the piece comes clear.
        const wa = i > 0 ? 1 - t : 0, wb = i + 1 < rings - 1 ? t : 0, w = wa * (1 - t) + wb * t;
        if (w < 1e-3) continue;
        // Straight through the middle: either side will do.
        const nx = d > 1e-5 ? dx / d : -ez / Math.sqrt(l2 || 1), nz = d > 1e-5 ? dz / d : ex / Math.sqrt(l2 || 1);
        const k = short / w;
        center[a] += nx * k * wa; center[a + 2] += nz * k * wa;
        center[b] += nx * k * wb; center[b + 2] += nz * k * wb;
        moved = true;
      }
    }
    if (!moved) return;
  }
}
