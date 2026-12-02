/*
  Pure physics, floor/surface sampling, and road/barrier geometry helpers for /walk v2.
  Zero Three.js imports so node --test and external tools can run it directly.
*/
import type {
  BarrierDefV2, BoundsV2, CrossingDefV2, RoadDefV2, SurfaceDefV2, SurfaceKind, TownMapV2,
} from './schema';

export interface BoxLike {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  top: number;
  minY?: number;
  kind: string;
  district?: string;
}

export interface CircleLike {
  x: number;
  z: number;
  r: number;
  top: number;
  minY?: number;
  maxY?: number;
  kind: string;
}

export interface ColliderSource {
  boxesNear(x: number, z: number, r: number): readonly BoxLike[];
  circlesNear(x: number, z: number, r: number): readonly CircleLike[];
}

export interface RoadSegmentV2 {
  axis: 'x' | 'z';
  carriageway: BoundsV2;
  sidewalkLeft: BoundsV2 | null;
  sidewalkRight: BoundsV2 | null;
  curbHeight: number;
  crosswalks: BoundsV2[];
}

const inRect = (r: BoundsV2, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

/** Expand an axis-aligned road definition into carriageway, sidewalk, and crosswalk rectangles. */
export function roadSegmentsV2(road: RoadDefV2): RoadSegmentV2[] {
  const out: RoadSegmentV2[] = [];
  const halfC = road.carriagewayWidth / 2;
  for (let i = 1; i < road.points.length; i++) {
    const [ax, az] = road.points[i - 1];
    const [bx, bz] = road.points[i];
    if (Math.abs(az - bz) <= Math.abs(ax - bx)) {
      const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx);
      const cz = (az + bz) / 2;
      const carriageway: BoundsV2 = { x0, x1, z0: cz - halfC, z1: cz + halfC };
      const sidewalkLeft: BoundsV2 | null = road.sidewalkLeft > 0
        ? { x0, x1, z0: cz - halfC - road.sidewalkLeft, z1: cz - halfC }
        : null;
      const sidewalkRight: BoundsV2 | null = road.sidewalkRight > 0
        ? { x0, x1, z0: cz + halfC, z1: cz + halfC + road.sidewalkRight }
        : null;
      const crosswalks = (road.crosswalks ?? [])
        .filter((cx) => cx >= x0 && cx <= x1)
        .map((cx) => ({ x0: cx - 1.4, x1: cx + 1.4, z0: cz - halfC + 0.25, z1: cz + halfC - 0.25 }));
      out.push({ axis: 'x', carriageway, sidewalkLeft, sidewalkRight, curbHeight: road.curbHeight, crosswalks });
    } else {
      const z0 = Math.min(az, bz), z1 = Math.max(az, bz);
      const cx = (ax + bx) / 2;
      const carriageway: BoundsV2 = { x0: cx - halfC, x1: cx + halfC, z0, z1 };
      const sidewalkLeft: BoundsV2 | null = road.sidewalkLeft > 0
        ? { x0: cx - halfC - road.sidewalkLeft, x1: cx - halfC, z0, z1 }
        : null;
      const sidewalkRight: BoundsV2 | null = road.sidewalkRight > 0
        ? { x0: cx + halfC, x1: cx + halfC + road.sidewalkRight, z0, z1 }
        : null;
      const crosswalks = (road.crosswalks ?? [])
        .filter((cz) => cz >= z0 && cz <= z1)
        .map((cz) => ({ x0: cx - halfC + 0.25, x1: cx + halfC - 0.25, z0: cz - 1.4, z1: cz + 1.4 }));
      out.push({ axis: 'z', carriageway, sidewalkLeft, sidewalkRight, curbHeight: road.curbHeight, crosswalks });
    }
  }
  return out;
}

/**
 * Compute elevation along a grade-separated crossing (underpass, footbridge, bridge, ramp, stairs).
 * Returns null if the point is outside the crossing or if an elevated bridge is above a ground walker.
 */
export function crossingFloorV2(c: CrossingDefV2, x: number, z: number, currentY: number): number | null {
  if (!inRect(c, x, z)) return null;
  const span = c.axis === 'z' ? c.z1 - c.z0 : c.x1 - c.x0;
  if (span <= 0) return null;
  const t = c.axis === 'z' ? (z - c.z0) / span : (x - c.x0) / span;
  if (c.kind === 'ramp' || c.kind === 'stairs') {
    const u = Math.max(0, Math.min(1, t));
    return c.approachY + (c.deckY - c.approachY) * u;
  }
  const rampFrac = 0.25;
  let u = 1;
  if (t < rampFrac) u = Math.max(0, t / rampFrac);
  else if (t > 1 - rampFrac) u = Math.max(0, (1 - t) / rampFrac);
  const y = c.approachY + (c.deckY - c.approachY) * u;

  if (c.kind === 'footbridge' || c.kind === 'bridge') {
    const midThreshold = c.approachY + (c.deckY - c.approachY) * 0.25 - 0.9;
    const onApproach = t < 0.18 || t > 0.82;
    if (!onApproach && currentY < midThreshold) return null;
  }
  return y;
}

/** Height of a graded surface at (x, z), or undefined when it has no grade. */
export function gradeAtV2(s: SurfaceDefV2, x: number, z: number): number | undefined {
  const g = s.grade;
  if (!g) return undefined;
  const t = g.axis === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0);
  return g.at0 + (g.at1 - g.at0) * Math.min(1, Math.max(0, t));
}

/** How deep ungraded water is below its surface (the port basin, the canal, ponds). */
export const DEEP_WATER = 3;

/**
 * Sample walkable ground height at (x, z) for a walker currently at height `currentY`.
 * Over water this is the floor under it (its grade, or DEEP_WATER below the surface);
 * sampleWaterV2 gives the surface.
 */
export function sampleFloorV2(map: TownMapV2, x: number, z: number, currentY: number): number {
  const groundY = map.manifest.groundY;
  for (const d of map.districts) {
    if (!inRect(d.bounds, x, z)) continue;
    for (const c of d.crossings) {
      const cy = crossingFloorV2(c, x, z, currentY);
      if (cy !== null) return cy;
    }
    for (const r of d.roads) {
      for (const seg of roadSegmentsV2(r)) {
        if ((seg.sidewalkLeft && inRect(seg.sidewalkLeft, x, z)) || (seg.sidewalkRight && inRect(seg.sidewalkRight, x, z))) {
          return groundY + seg.curbHeight;
        }
        if (inRect(seg.carriageway, x, z)) return groundY;
      }
    }
    let water: SurfaceDefV2 | null = null;
    for (let i = d.surfaces.length - 1; i >= 0; i--) {
      const s = d.surfaces[i];
      if (!inRect(s, x, z)) continue;
      if (s.kind === 'water') { water ??= s; continue; }
      return gradeAtV2(s, x, z) ?? s.elevation ?? groundY;
    }
    if (water) return gradeAtV2(water, x, z) ?? (water.elevation ?? map.manifest.seaLevel) - DEEP_WATER;
  }
  return groundY;
}

function mapSurfaceKind(kind: SurfaceKind): 'paving' | 'sand' | 'water' | 'deck' {
  if (kind === 'sand') return 'sand';
  if (kind === 'water') return 'water';
  if (kind === 'deck') return 'deck';
  return 'paving';
}

/** Sample surface type at (x, z) for footsteps, swimming, and dust effects. */
export function sampleSurfaceV2(map: TownMapV2, x: number, z: number, currentY: number): 'paving' | 'sand' | 'water' | 'deck' {
  for (const d of map.districts) {
    if (!inRect(d.bounds, x, z)) continue;
    for (const c of d.crossings) {
      const cy = crossingFloorV2(c, x, z, currentY);
      if (cy !== null) return c.kind === 'footbridge' || c.kind === 'bridge' ? 'deck' : 'paving';
    }
    for (const r of d.roads) {
      for (const seg of roadSegmentsV2(r)) {
        if (inRect(seg.carriageway, x, z) || (seg.sidewalkLeft && inRect(seg.sidewalkLeft, x, z)) || (seg.sidewalkRight && inRect(seg.sidewalkRight, x, z))) {
          return 'paving';
        }
      }
    }
    for (let i = d.surfaces.length - 1; i >= 0; i--) {
      const s = d.surfaces[i];
      if (inRect(s, x, z)) return mapSurfaceKind(s.kind);
    }
  }
  return 'paving';
}

/** The water's surface height at (x, z), or null when (x, z) is not water. */
export function sampleWaterV2(map: TownMapV2, x: number, z: number, currentY: number): number | null {
  if (sampleSurfaceV2(map, x, z, currentY) !== 'water') return null;
  for (const d of map.districts) {
    if (!inRect(d.bounds, x, z)) continue;
    for (let i = d.surfaces.length - 1; i >= 0; i--) {
      const s = d.surfaces[i];
      if (s.kind === 'water' && inRect(s, x, z)) return s.elevation ?? map.manifest.seaLevel;
    }
  }
  return map.manifest.seaLevel;
}

/** Convert linear barrier polylines into thin BoxCollider entries for ColliderGrid. */
export function barrierBoxesV2(districtId: string, barriers: BarrierDefV2[], defaultBaseY: number): BoxLike[] {
  const out: BoxLike[] = [];
  const halfT = 0.15;
  for (const b of barriers) {
    const minY = b.baseY ?? defaultBaseY;
    const top = minY + b.height;
    for (let i = 1; i < b.points.length; i++) {
      const [ax, az] = b.points[i - 1];
      const [bx, bz] = b.points[i];
      if (Math.abs(az - bz) < 0.01) {
        out.push({ x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: az - halfT, z1: az + halfT, minY, top, kind: b.kind, district: districtId });
      } else if (Math.abs(ax - bx) < 0.01) {
        out.push({ x0: ax - halfT, x1: ax + halfT, z0: Math.min(az, bz), z1: Math.max(az, bz), minY, top, kind: b.kind, district: districtId });
      } else {
        const len = Math.hypot(bx - ax, bz - az);
        const steps = Math.max(1, Math.ceil(len));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          out.push({ x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5, minY, top, kind: b.kind, district: districtId });
        }
      }
    }
  }
  return out;
}

/** Clamp a walker position to the outer world bounds (no per-district corridor clamps). */
export function clampWorldBoundsV2(map: TownMapV2, p: { x: number; z: number }, r: number): void {
  const wb = map.manifest.worldBounds;
  if (p.x < wb.x0 + r) p.x = wb.x0 + r;
  else if (p.x > wb.x1 - r) p.x = wb.x1 - r;
  if (p.z < wb.z0 + r) p.z = wb.z0 + r;
  else if (p.z > wb.z1 - r) p.z = wb.z1 - r;
}

function resolveBoxPush(b: BoxLike, p: { x: number; z: number }, r: number, y: number, stepUp: number): void {
  if (b.top <= y + stepUp) return;
  if ((b.minY ?? -10) > y + 1.2) return;
  const nx = Math.max(b.x0, Math.min(p.x, b.x1));
  const nz = Math.max(b.z0, Math.min(p.z, b.z1));
  const dx = p.x - nx;
  const dz = p.z - nz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    p.x += (dx / d) * (r - d);
    p.z += (dz / d) * (r - d);
  } else {
    const left = p.x - b.x0;
    const right = b.x1 - p.x;
    const front = p.z - b.z0;
    const back = b.z1 - p.z;
    const m = Math.min(left, right, front, back);
    if (m === left) p.x = b.x0 - r;
    else if (m === right) p.x = b.x1 + r;
    else if (m === front) p.z = b.z0 - r;
    else p.z = b.z1 + r;
  }
}

/**
 * Resolve free-walk collisions against building parcels, barriers, and circle props in ColliderGrid,
 * allowing curb step-ups up to `stepUp` meters.
 */
export function collideFreeWalkV2(
  grid: ColliderSource,
  map: TownMapV2,
  p: { x: number; z: number },
  r: number,
  y: number,
  stepUp = 0.35,
  extraBoxes?: readonly BoxLike[],
): void {
  for (const b of grid.boxesNear(p.x, p.z, r + 1.5)) resolveBoxPush(b, p, r, y, stepUp);
  if (extraBoxes) {
    for (const b of extraBoxes) resolveBoxPush(b, p, r, y, stepUp);
  }
  for (const c of grid.circlesNear(p.x, p.z, r + 1.5)) {
    if (c.top <= y + stepUp) continue;
    if ((c.minY ?? -10) > y + 1.2) continue;
    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const min = r + c.r;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    const d = Math.sqrt(d2) || 1e-4;
    p.x += (dx / d) * (min - d);
    p.z += (dz / d) * (min - d);
  }
  clampWorldBoundsV2(map, p, r);
}
