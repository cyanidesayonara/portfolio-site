/*
  Pure facade-trim geometry shared by the block builder (layout.ts) and its tests.
*/
import type { Face } from './layout';

/** How far a top cornice wraps past a facade corner. */
export const CORNICE_OVERHANG = 0.2;

/**
  The span [lo, hi] of a face's top cornice along that face (x for ±z faces, z for ±x faces),
  given the face's own extent a0..a1. The cornice only overhangs an end that is itself a facade
  corner (the block also lists the side face there). Where two blocks abut on the same face plane,
  neither lists the shared side as a face, so their cornices meet end to end instead of overlapping
  with coplanar, differently colored faces that z-fight.
*/
export function corniceSpan(faces: readonly Face[], f: Face, a0: number, a1: number): [number, number] {
  const along = f === '+z' || f === '-z';
  const lo = faces.includes(along ? '-x' : '-z') ? CORNICE_OVERHANG : 0;
  const hi = faces.includes(along ? '+x' : '+z') ? CORNICE_OVERHANG : 0;
  return [a0 - lo, a1 + hi];
}

/**
  Window reveal: a stucco surround standing `REVEAL_DEPTH` proud of the wall around the
  1.1 x 2.0 m window opening (`winGeo` in layout.ts), so the glass sits back from the face
  and picks up shadow and AO like a real recessed window. Local +z points out of the wall.
*/
export const REVEAL_DEPTH = 0.24;

export interface Quad {
  /** Corners in counter-clockwise order seen from the side the normal points to. */
  verts: [number, number, number][];
  normal: [number, number, number];
}

/**
  Only the faces that can be seen: the front ring, the four inner sides of the opening and
  the four outer sides (12 quads, 24 triangles; four boxes would be 48, half of them buried
  in the wall or in each other).
*/
export function revealQuads(ox = 0.7, oy = 1.15, ix = 0.55, iy = 1.0, d = REVEAL_DEPTH): Quad[] {
  const q = (verts: [number, number, number][], normal: [number, number, number]): Quad => ({ verts, normal });
  return [
    // Front ring, as four quads around the opening.
    q([[-ox, iy, d], [ox, iy, d], [ox, oy, d], [-ox, oy, d]], [0, 0, 1]),
    q([[-ox, -oy, d], [ox, -oy, d], [ox, -iy, d], [-ox, -iy, d]], [0, 0, 1]),
    q([[-ox, -iy, d], [-ix, -iy, d], [-ix, iy, d], [-ox, iy, d]], [0, 0, 1]),
    q([[ix, -iy, d], [ox, -iy, d], [ox, iy, d], [ix, iy, d]], [0, 0, 1]),
    // Inner sides of the opening, facing into it.
    q([[-ix, iy, 0], [ix, iy, 0], [ix, iy, d], [-ix, iy, d]], [0, -1, 0]),
    q([[-ix, -iy, d], [ix, -iy, d], [ix, -iy, 0], [-ix, -iy, 0]], [0, 1, 0]),
    q([[-ix, -iy, 0], [-ix, iy, 0], [-ix, iy, d], [-ix, -iy, d]], [1, 0, 0]),
    q([[ix, -iy, d], [ix, iy, d], [ix, iy, 0], [ix, -iy, 0]], [-1, 0, 0]),
    // Outer sides, standing proud of the wall.
    q([[-ox, oy, d], [ox, oy, d], [ox, oy, 0], [-ox, oy, 0]], [0, 1, 0]),
    q([[-ox, -oy, 0], [ox, -oy, 0], [ox, -oy, d], [-ox, -oy, d]], [0, -1, 0]),
    q([[-ox, -oy, 0], [-ox, -oy, d], [-ox, oy, d], [-ox, oy, 0]], [-1, 0, 0]),
    q([[ox, -oy, d], [ox, -oy, 0], [ox, oy, 0], [ox, oy, d]], [1, 0, 0]),
  ];
}
