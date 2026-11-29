/*
  Walkable "street up to a square" shapes (Pep Ventura, Rambla del Gorg): a street from
  z0 to the square's near edge, the square, and optionally a link street on from its far
  edge. Free of Three.js so node --test can exercise it.
*/

export interface Rect { x0: number; x1: number; z0: number; z1: number }

const M = 0.4;
const within = (v: number, a: number, b: number) => v > a && v < b;

/** Is (x, z) in the street, the square or the link (with the clamp margin)? */
export function inStreetSquare(x: number, z: number, street: Rect, square: Rect, link?: Rect): boolean {
  if (within(x, street.x0 - M, street.x1 + M) && z > street.z0 && z < square.z0) return true;
  if (within(x, square.x0 - M, square.x1 + M) && z >= square.z0 - M && z <= square.z1 + M) return true;
  return !!link && within(x, link.x0 - M, link.x1 + M) && z > square.z1 && z <= link.z1;
}

/**
 * Keep a walker in the street, the square or the link. Near the square's edges a walker who
 * stepped just past it (out of line with the street or link) is held at the edge rather than
 * snapped sideways into the street.
 */
export function clampStreetSquare(x: number, z: number, street: Rect, square: Rect, link?: Rect): { x: number; z: number } {
  const inStreetX = within(x, street.x0 + M, street.x1 - M);
  if (z < square.z0) {
    if (inStreetX || z < square.z0 - 1) return { x: Math.max(street.x0 + M, Math.min(street.x1 - M, x)), z };
    return { x: Math.max(square.x0 + M, Math.min(square.x1 - M, x)), z: square.z0 };
  }
  const sq = { x: Math.max(square.x0 + M, Math.min(square.x1 - M, x)), z };
  if (z <= square.z1 - M) return sq;
  if (link && within(x, link.x0 + M, link.x1 - M)) return { x, z: Math.min(z, link.z1) };
  if (link && z > square.z1 + 1) return { x: Math.max(link.x0 + M, Math.min(link.x1 - M, x)), z: Math.min(z, link.z1) };
  return { x: sq.x, z: square.z1 - M };
}
