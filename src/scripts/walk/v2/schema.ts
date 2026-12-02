/*
  Godot-portable data schema for the /walk v2 map rework (docs/superpowers/specs/2026-12-01-walk-v2-map-rework.md).
  Kept free of Three.js imports so node --test, build tools, and external importers (such as PoLR 2 in Godot)
  can consume the exact same JSON layout definitions.
*/

export type Pt2 = [number, number];

export interface BoundsV2 {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export type SurfaceKind = 'paving' | 'asphalt' | 'sidewalk' | 'sand' | 'grass' | 'deck' | 'water';

export interface SurfaceDefV2 {
  id: string;
  kind: SurfaceKind;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  elevation?: number;
  /**
   * A linear slope across the surface: the height at its x0/z0 edge (at0) and its x1/z1 edge
   * (at1). On land it replaces elevation (a beach running down to the sea); on water it is the
   * sea floor under the surface, and elevation stays the water's surface.
   */
  grade?: { axis: 'x' | 'z'; at0: number; at1: number };
  mapColor?: string;
}

export interface RoadDefV2 {
  id: string;
  name: string;
  points: Pt2[];
  carriagewayWidth: number;
  sidewalkLeft: number;
  sidewalkRight: number;
  curbHeight: number;
  crosswalks?: number[];
  oneWay?: boolean;
}

export type FaceDir = '+x' | '-x' | '+z' | '-z';
export type FacadeStyleV2 = 'catalan' | 'rambla' | 'industrial' | 'modern';

export interface ShopfrontSlotV2 {
  face: FaceDir;
  /** Offset range along the face axis (x for +/-z faces, z for +/-x faces). */
  from: number;
  to: number;
  name: string;
  kind: string;
  color?: string;
}

export interface ParcelDefV2 {
  id: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  floors: number;
  baseY?: number;
  color: string;
  roofColor: string;
  shutterColor: string;
  facadeStyle: FacadeStyleV2;
  faces: FaceDir[];
  shopfronts?: ShopfrontSlotV2[];
  walkAround?: boolean;
}

export type BarrierKind = 'rail_fence' | 'guardrail' | 'canal_wall' | 'retaining_wall' | 'perimeter';

export interface BarrierDefV2 {
  id: string;
  kind: BarrierKind;
  points: Pt2[];
  height: number;
  baseY?: number;
}

export type CrossingKind = 'underpass' | 'footbridge' | 'bridge' | 'stairs' | 'ramp';

export interface CrossingDefV2 {
  id: string;
  kind: CrossingKind;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  deckY: number;
  approachY: number;
  axis: 'x' | 'z';
  waypoints: Pt2[];
}

export type AnchorKind =
  | 'poi' | 'pipica' | 'metro' | 'station' | 'booth' | 'quest' | 'spawn' | 'fountain' | 'home'
  // Gameplay markers: a buried find to dig up, and a pipicà hurdle (crossed along x). Not drawn on the minimap.
  | 'find' | 'hurdle';

export interface AnchorDefV2 {
  id: string;
  kind: AnchorKind;
  label: string;
  x: number;
  z: number;
  y?: number;
  color?: string;
  meta?: Record<string, string | number | boolean>;
}

export interface HeightfieldRefV2 {
  step: number;
  baseY: number;
}

export interface DistrictV2 {
  id: string;
  label: string;
  bounds: BoundsV2;
  resident?: boolean;
  surfaces: SurfaceDefV2[];
  roads: RoadDefV2[];
  parcels: ParcelDefV2[];
  barriers: BarrierDefV2[];
  crossings: CrossingDefV2[];
  anchors: AnchorDefV2[];
  heightfield?: HeightfieldRefV2;
}

export interface DistrictRefV2 {
  id: string;
  path: string;
}

export interface MapManifestV2 {
  version: 2;
  units: 'meters';
  worldBounds: BoundsV2;
  seaLevel: number;
  groundY: number;
  tracks: number[];
  districtRefs: DistrictRefV2[];
}

export interface TownMapV2 {
  manifest: MapManifestV2;
  districts: DistrictV2[];
}

const MIN_WALK_AROUND_CLEARANCE = 1.5;

function rectContainsRect(outer: BoundsV2, inner: BoundsV2): boolean {
  return inner.x0 >= outer.x0 && inner.x1 <= outer.x1 && inner.z0 >= outer.z0 && inner.z1 <= outer.z1;
}

function rectContainsPt(b: BoundsV2, x: number, z: number): boolean {
  return x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;
}

function rectOverlap(a: BoundsV2, b: BoundsV2): { ox: number; oz: number } {
  return {
    ox: Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
    oz: Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0),
  };
}

/** Chebyshev/box gap between two disjoint axis-aligned rectangles (0 if touching or overlapping). */
function rectGap(a: BoundsV2, b: BoundsV2): number {
  const gx = Math.max(a.x0 - b.x1, b.x0 - a.x1, 0);
  const gz = Math.max(a.z0 - b.z1, b.z0 - a.z1, 0);
  return Math.hypot(gx, gz);
}

/**
 * Validate a TownMapV2 document for structural invariants, non-overlapping districts/parcels,
 * walk-around clearances, and valid road/barrier geometry. Returns an empty array when valid.
 */
export function validateTownMapV2(map: TownMapV2): string[] {
  const errors: string[] = [];
  const { manifest, districts } = map;

  if (manifest.version !== 2) errors.push(`manifest.version must be 2 (got ${String(manifest.version)})`);
  if (manifest.units !== 'meters') errors.push(`manifest.units must be "meters" (got ${String(manifest.units)})`);
  if (manifest.worldBounds.x1 <= manifest.worldBounds.x0 || manifest.worldBounds.z1 <= manifest.worldBounds.z0) {
    errors.push('manifest.worldBounds must have positive width and depth');
  }

  const seenIds = new Set<string>();
  for (let i = 0; i < districts.length; i++) {
    const d = districts[i];
    if (seenIds.has(d.id)) errors.push(`duplicate district id "${d.id}"`);
    seenIds.add(d.id);

    if (d.bounds.x1 <= d.bounds.x0 || d.bounds.z1 <= d.bounds.z0) {
      errors.push(`district "${d.id}" bounds must have positive width and depth`);
    }
    if (!rectContainsRect(manifest.worldBounds, d.bounds)) {
      errors.push(`district "${d.id}" bounds lie outside manifest.worldBounds`);
    }

    for (let j = i + 1; j < districts.length; j++) {
      const other = districts[j];
      const { ox, oz } = rectOverlap(d.bounds, other.bounds);
      if (ox > 0 && oz > 0) {
        errors.push(`district "${d.id}" overlaps "${other.id}" by ${ox.toFixed(2)} x ${oz.toFixed(2)} m`);
      }
    }

    for (let pIdx = 0; pIdx < d.parcels.length; pIdx++) {
      const p = d.parcels[pIdx];
      if (p.x1 <= p.x0 || p.z1 <= p.z0) {
        errors.push(`parcel "${p.id}" in "${d.id}" must have positive width and depth`);
      }
      if (!rectContainsRect(d.bounds, p)) {
        errors.push(`parcel "${p.id}" lies outside district "${d.id}" bounds`);
      }
      for (let qIdx = pIdx + 1; qIdx < d.parcels.length; qIdx++) {
        const q = d.parcels[qIdx];
        const { ox, oz } = rectOverlap(p, q);
        if (ox > 0 && oz > 0) {
          errors.push(`parcel "${p.id}" overlaps "${q.id}" in "${d.id}" by ${ox.toFixed(2)} x ${oz.toFixed(2)} m`);
        } else if (p.walkAround || q.walkAround) {
          const gap = rectGap(p, q);
          if (gap < MIN_WALK_AROUND_CLEARANCE) {
            errors.push(
              `walkAround parcel "${p.id}" and "${q.id}" in "${d.id}" are only ${gap.toFixed(2)} m apart (need >= ${MIN_WALK_AROUND_CLEARANCE} m)`,
            );
          }
        }
      }
    }

    for (const c of d.crossings) {
      if (c.x1 <= c.x0 || c.z1 <= c.z0) {
        errors.push(`crossing "${c.id}" in "${d.id}" must have positive width and depth`);
      }
      if (!rectContainsRect(d.bounds, c)) {
        errors.push(`crossing "${c.id}" lies outside district "${d.id}" bounds`);
      }
    }

    for (const a of d.anchors) {
      if (!rectContainsPt(d.bounds, a.x, a.z)) {
        errors.push(`anchor "${a.id}" at (${a.x}, ${a.z}) lies outside district "${d.id}" bounds`);
      }
    }

    for (const r of d.roads) {
      if (r.points.length < 2) errors.push(`road "${r.id}" in "${d.id}" must have at least 2 points`);
      if (r.carriagewayWidth <= 0) errors.push(`road "${r.id}" in "${d.id}" must have positive carriagewayWidth`);
      if (r.sidewalkLeft < 0 || r.sidewalkRight < 0) {
        errors.push(`road "${r.id}" in "${d.id}" cannot have negative sidewalk width`);
      }
    }

    for (const b of d.barriers) {
      if (b.points.length < 2) errors.push(`barrier "${b.id}" in "${d.id}" must have at least 2 points`);
      if (b.height <= 0) errors.push(`barrier "${b.id}" in "${d.id}" must have positive height`);
    }
  }

  return errors;
}
