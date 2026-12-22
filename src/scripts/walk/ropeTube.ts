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
