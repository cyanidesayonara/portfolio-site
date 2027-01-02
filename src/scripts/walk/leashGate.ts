/*
  Leash gate: a taut leash stretched across a path makes wheeled passersby
  (skateboarder, roller skaters, bikes and scooters) jump, duck or brake
  depending on the rope's height above their ground.

  Pure geometry and height-band classification live here so they can be
  tested without Three.js and shared with PoLR 2.
*/

export type WheeledKind = 'skater' | 'blader' | 'scooter' | 'bike';
export type GateAction = 'ignore' | 'jump' | 'duck' | 'stop';

export interface RopeCrossing {
  /** Forward distance from the rider to the rope along their heading (m). */
  dist: number;
  /** Height of the rope above the rider's ground at the crossing point (m). */
  height: number;
  /** World XZ of the crossing point. */
  x: number;
  z: number;
}

export interface GateBand {
  /** Ropes at or below this height lie on the ground and are rolled over. */
  groundMax: number;
  /** Maximum rope height this rider can jump/ollie over (m). */
  jumpMax: number;
  /** Minimum rope height this rider can duck under (m). */
  duckMin: number;
  /** Distance ahead at which a jump triggers (m). */
  jumpDist: number;
  /** Distance ahead at which a duck triggers (m). */
  duckDist: number;
  /** Peak vertical lift of the jump arc (m). */
  jumpPeak: number;
  /** Duration of the jump arc (s). */
  jumpDur: number;
  /** Duration of the duck crouch (s). */
  duckDur: number;
}

/** Minimum rope tautness (0..1) before a stretched leash acts as a gate. */
export const GATE_TAUT = 0.42;

/** Height bands and maneuver timings per wheeled passerby kind. */
export const GATE_BANDS: Record<WheeledKind, GateBand> = {
  skater: {
    groundMax: 0.14,
    jumpMax: 0.72,
    duckMin: 1.15,
    jumpDist: 1.9,
    duckDist: 2.3,
    jumpPeak: 0.78,
    jumpDur: 0.56,
    duckDur: 0.72,
  },
  blader: {
    groundMax: 0.14,
    jumpMax: 0.55,
    duckMin: 1.05,
    jumpDist: 1.65,
    duckDist: 2.1,
    jumpPeak: 0.62,
    jumpDur: 0.48,
    duckDur: 0.70,
  },
  scooter: {
    groundMax: 0.14,
    jumpMax: 0.45,
    duckMin: 1.25,
    jumpDist: 1.8,
    duckDist: 2.5,
    jumpPeak: 0.52,
    jumpDur: 0.46,
    duckDur: 0.76,
  },
  bike: {
    groundMax: 0.14,
    jumpMax: 0.30,
    duckMin: 1.25,
    jumpDist: 1.6,
    duckDist: 2.6,
    jumpPeak: 0.36,
    jumpDur: 0.40,
    duckDur: 0.80,
  },
};

/** Classify what a wheeled passerby must do when facing a taut rope at `height` meters. */
export function classifyGate(kind: WheeledKind, height: number): GateAction {
  const b = GATE_BANDS[kind];
  if (height <= b.groundMax) return 'ignore';
  if (height <= b.jumpMax) return 'jump';
  if (height >= b.duckMin) return 'duck';
  return 'stop';
}

/**
 * Find the nearest crossing of a taut rope polyline (`ropeCtl`, stride 3: x, y, z)
 * ahead of a rider at `(x, z)` moving along unit direction `(dx, dz)` up to `lookAhead` m.
 * Returns null if the rope is slack, off-leash, behind the rider or clear of their path.
 */
export function ropeAcrossPath(
  ropeCtl: Float32Array,
  n: number,
  taut: number,
  offLeash: boolean,
  x: number,
  z: number,
  dx: number,
  dz: number,
  floorY: number,
  lookAhead: number,
  halfWidth = 0.35,
): RopeCrossing | null {
  if (offLeash || taut < GATE_TAUT || n < 2 || lookAhead <= 0) return null;
  let bestDist = Infinity;
  let bestHeight = 0;
  let bestX = 0;
  let bestZ = 0;
  // Perpendicular to heading (left-hand normal in XZ).
  const nx = -dz;
  const nz = dx;

  for (let i = 0; i < n - 1; i++) {
    const i0 = i * 3;
    const i1 = (i + 1) * 3;
    const ax = ropeCtl[i0] - x;
    const az = ropeCtl[i0 + 2] - z;
    const bx = ropeCtl[i1] - x;
    const bz = ropeCtl[i1 + 2] - z;

    // Project segment endpoints into rider's local frame: s = forward, l = lateral.
    const sa = ax * dx + az * dz;
    const sb = bx * dx + bz * dz;
    if (sa < 0 && sb < 0) continue;
    if (sa > lookAhead && sb > lookAhead) continue;

    const la = ax * nx + az * nz;
    const lb = bx * nx + bz * nz;
    if ((la < -halfWidth && lb < -halfWidth) || (la > halfWidth && lb > halfWidth)) continue;

    // Parameter u where the segment crosses l = 0 (or closest approach to l = 0).
    const dl = lb - la;
    let u: number;
    if (Math.abs(dl) > 1e-6) {
      u = Math.max(0, Math.min(1, -la / dl));
    } else {
      // Nearly parallel to the rider's path inside the corridor: take the nearer endpoint.
      u = sa <= sb ? 0 : 1;
    }
    const lAt = la + dl * u;
    if (Math.abs(lAt) > halfWidth) continue;

    const sAt = sa + (sb - sa) * u;
    if (sAt < 0 || sAt > lookAhead || sAt >= bestDist) continue;

    const ay = ropeCtl[i0 + 1];
    const by = ropeCtl[i1 + 1];
    const ropeY = ay + (by - ay) * u;
    bestDist = sAt;
    bestHeight = Math.max(0, ropeY - floorY);
    bestX = ropeCtl[i0] + (ropeCtl[i1] - ropeCtl[i0]) * u;
    bestZ = ropeCtl[i0 + 2] + (ropeCtl[i1 + 2] - ropeCtl[i0 + 2]) * u;
  }

  if (!Number.isFinite(bestDist)) return null;
  return { dist: bestDist, height: bestHeight, x: bestX, z: bestZ };
}

/** Parabolic jump lift (0..peak..0) for normalized progress u in [0, 1]. */
export function gateJumpY(u: number, peak: number): number {
  if (u <= 0 || u >= 1) return 0;
  return 4 * u * (1 - u) * peak;
}

/** Smooth crouch scale (1 -> 0.68 -> 1) for normalized duck progress u in [0, 1]. */
export function gateDuckScale(u: number): number {
  if (u <= 0 || u >= 1) return 1;
  const s = Math.sin(Math.PI * u);
  return 1 - 0.32 * s * s;
}

/**
 * Write a flat ground shadow ribbon directly under the sampled rope centerline.
 * Helps players read the rope's height above the ground from the gap between
 * the rope and its shadow. `out` must hold `rings * 2 * 3` floats.
 */
export function writeRopeShadow(
  center: Float32Array,
  tops: Float32Array,
  rings: number,
  halfWidth: number,
  out: Float32Array,
): void {
  for (let i = 0; i < rings; i++) {
    const cx = center[i * 3];
    const cz = center[i * 3 + 2];
    const i0 = Math.max(0, i - 1) * 3;
    const i1 = Math.min(rings - 1, i + 1) * 3;
    let tx = center[i1] - center[i0];
    let tz = center[i1 + 2] - center[i0 + 2];
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    const px = -tz * halfWidth;
    const pz = tx * halfWidth;
    const y = tops[i] + 0.016;
    const o = i * 6;
    out[o] = cx - px;
    out[o + 1] = y;
    out[o + 2] = cz - pz;
    out[o + 3] = cx + px;
    out[o + 4] = y;
    out[o + 5] = cz + pz;
  }
}

/** Build triangle indices for a ribbon of `rings` pairs of vertices. */
export function ropeShadowIndex(rings: number): Uint16Array {
  const idx = new Uint16Array((rings - 1) * 6);
  let k = 0;
  for (let i = 0; i < rings - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    idx[k++] = a; idx[k++] = b; idx[k++] = c;
    idx[k++] = b; idx[k++] = d; idx[k++] = c;
  }
  return idx;
}
