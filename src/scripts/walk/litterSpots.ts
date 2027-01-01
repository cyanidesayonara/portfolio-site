/*
  Where the small things on the ground lie: grime along the foot of the walls, weeds in the joint, leaves
  under the trees, cigarette ends, covers over the pipes. Worked out from the finished district (its
  floor, surfaces and colliders), so nothing here has to be redone when the map changes. Pure, so tests
  can run it; litter.ts draws the result.
*/
import { spotHash } from './shopTrades.ts';

/** Pictures in the atlas, in the order litter.ts draws them. */
export const LITTER = ['grime', 'leaves', 'fewLeaves', 'tissue', 'flyer', 'butts', 'can', 'manhole', 'cover', 'grate', 'wee', 'weeds', 'splash', 'hopscotch', 'droppings', 'box'] as const;
export type LitterKind = (typeof LITTER)[number];

/** `ry` turns the picture's top away from the wall; `up` stands it against the wall instead of laying it down. */
export interface LitterSpot { kind: LitterKind; x: number; y: number; z: number; ry: number; w: number; h: number; up?: boolean }

interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface LitterEnv {
  bounds: Rect;
  /** Is this spot this district's own, paved, and not one to keep clean? */
  paved(x: number, z: number): boolean;
  floor(x: number, z: number): number;
  /** No collider within `r`. */
  free(x: number, z: number, r: number): boolean;
  /** Stone or asphalt is what one sees there, not a lawn or a flower bed laid over it. */
  hard(x: number, z: number, y: number): boolean;
  /** Buildings and garden walls. */
  walls: readonly Rect[];
  trees: readonly { x: number; z: number }[];
  /** Spots in the roadway for a manhole. */
  manholes: readonly (readonly [number, number])[];
}

const SIZE: Partial<Record<LitterKind, [number, number]>> = {
  leaves: [1.2, 1.2], fewLeaves: [0.9, 0.9], tissue: [0.2, 0.2], flyer: [0.24, 0.24], butts: [0.42, 0.42], can: [0.17, 0.17],
  manhole: [0.78, 0.78], cover: [0.52, 0.52], grate: [0.62, 0.62], splash: [0.8, 0.8], droppings: [0.5, 0.5], box: [0.75, 0.75],
};
/** What lies by a wall, and out in the open: each with its share of the spots, the rest stay bare. */
const BY_WALL: [LitterKind, number][] = [['weeds', 0.3], ['wee', 0.1], ['fewLeaves', 0.1], ['butts', 0.1], ['tissue', 0.06], ['flyer', 0.04], ['can', 0.025], ['box', 0.03], ['splash', 0.05]];
const IN_OPEN: [LitterKind, number][] = [['butts', 0.07], ['cover', 0.05], ['droppings', 0.045], ['tissue', 0.03], ['splash', 0.05], ['flyer', 0.02], ['grate', 0.02], ['fewLeaves', 0.05], ['hopscotch', 0.003]];

/** What is let into the ground, or only shows on stone. */
const HARD = new Set<LitterKind>(['manhole', 'cover', 'grate', 'hopscotch', 'splash', 'droppings', 'butts', 'wee']);

const pick = (from: readonly [LitterKind, number][], v: number) => {
  for (const [kind, share] of from) { if (v < share) return kind; v -= share; }
  return undefined;
};

/** Level ground under a whole picture, so no corner of it hangs in the air or sinks in. */
const level = (env: LitterEnv, x: number, z: number, r: number) => {
  const y = env.floor(x, z);
  return [[-r, -r], [r, -r], [-r, r], [r, r]].every(([dx, dz]) => Math.abs(env.floor(x + dx, z + dz) - y) < 0.012) ? y : undefined;
};

export function* litterSpots(env: LitterEnv): Generator<void, LitterSpot[], void> {
  const out: LitterSpot[] = [], { bounds: B } = env;
  // Looking at the drawn ground is the slow part: one look to a step, so that streaming never holds up a frame.
  let looks = 0;
  const due = () => looks > 0 && !(looks = 0);
  const lay = (kind: LitterKind, x: number, z: number, ry: number, [w, h] = SIZE[kind]!) => {
    const y = level(env, x, z, Math.min(w, h) / 2);
    if (y === undefined) return;
    if (HARD.has(kind) && ++looks && !env.hard(x, z, y)) return;
    out.push({ kind, x, y, z, ry, w, h });
  };
  let n = 0;
  const STEP = 2.4;
  for (const b of env.walls) {
    for (const [nx, nz, ry] of [[0, 1, Math.PI], [0, -1, 0], [1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2]] as const) {
      const a0 = nx ? b.z0 : b.x0, a1 = nx ? b.z1 : b.x1, fixed = nx ? (nx > 0 ? b.x1 : b.x0) : nz > 0 ? b.z1 : b.z0;
      const at = (s: number, d: number): [number, number] => (nx ? [fixed + nx * d, s] : [s, fixed + nz * d]);
      const count = Math.floor((a1 - a0) / STEP);
      for (let i = 0; i < count; i++) {
        const w = (a1 - a0) / count, s = a0 + w * (i + 0.5), [x, z] = at(s, 0.4);
        if (x < B.x0 || x >= B.x1 || z < B.z0 || z >= B.z1 || !env.paved(x, z) || !env.free(x, z, 0.12)) continue;
        const y = level(env, x, z, 0.3);
        if (y === undefined) continue;
        out.push({ kind: 'grime', x, y, z, ry, w, h: 0.8 });
        const v = spotHash(x, z, 51), slide = (spotHash(x, z, 52) - 0.5) * (w - 1), kind = pick(BY_WALL, v);
        if (!kind) continue;
        if (kind === 'weeds') {
          const [wx, wz] = at(s + slide, 0.05), size = 0.17 + 0.1 * spotHash(x, z, 53);
          out.push({ kind, x: wx, y, z: wz, ry: ry + Math.PI, w: size * 1.6, h: size, up: true });
        } else if (kind === 'wee') {
          const [wx, wz] = at(s + slide, 0.5);
          if (env.free(wx, wz, 0.1)) lay(kind, wx, wz, ry, [0.6, 1]);
        } else {
          const [wx, wz] = at(s + slide, 0.3 + (SIZE[kind]![0] / 2) * 0.9);
          if (env.free(wx, wz, 0.15)) lay(kind, wx, wz, spotHash(x, z, 54) * 6.28);
        }
        if (due()) yield;
      }
      if (++n % 4 === 0) yield;
    }
  }
  for (const t of env.trees) {
    for (let i = 0; i < 3; i++) {
      const a = spotHash(t.x, t.z, 60 + i) * 6.28, d = 0.9 + spotHash(t.x, t.z, 70 + i) * 1.8, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d;
      if (env.paved(x, z) && env.free(x, z, 0.3)) lay(i ? 'fewLeaves' : 'leaves', x, z, a * 3);
    }
  }
  // The open ground, one chance in every cell.
  const CELL = 4.5;
  for (let ix = Math.ceil(B.x0 / CELL); ix < B.x1 / CELL; ix++) {
    for (let iz = Math.ceil(B.z0 / CELL); iz < B.z1 / CELL; iz++) {
      const kind = pick(IN_OPEN, spotHash(ix, iz, 81));
      if (!kind) continue;
      const x = (ix + 0.8 * (spotHash(ix, iz, 82) - 0.5)) * CELL, z = (iz + 0.8 * (spotHash(ix, iz, 83) - 0.5)) * CELL;
      if (x < B.x0 || x >= B.x1 || z < B.z0 || z >= B.z1 || !env.paved(x, z) || !env.free(x, z, kind === 'hopscotch' ? 1.6 : 0.45)) continue;
      // Covers are laid square with the street; what was dropped lies as it fell.
      const ry = kind === 'cover' || kind === 'grate' || kind === 'hopscotch' ? 0 : spotHash(ix, iz, 84) * 6.28;
      lay(kind, x, z, ry, kind === 'hopscotch' ? [1.1, 2.9] : SIZE[kind]);
      if (due()) yield;
    }
    if (++n % 4 === 0) yield;
  }
  for (const [x, z] of env.manholes) {
    if (x >= B.x0 && x < B.x1 && z >= B.z0 && z < B.z1 && env.paved(x, z)) lay('manhole', x, z, spotHash(x, z, 90) * 6.28);
    if (due()) yield;
  }
  return out;
}

/** A manhole now and then along the ways the cars drive, and never two close together. */
export function manholesAlong(ways: readonly (readonly (readonly [number, number])[])[], every = 21, apart = 13): [number, number][] {
  const out: [number, number][] = [];
  for (const way of ways) {
    let left = every * 0.4;
    for (let i = 1; i < way.length; i++) {
      const [ax, az] = way[i - 1], [bx, bz] = way[i], l = Math.hypot(bx - ax, bz - az);
      for (; left < l; left += every) {
        const t = left / l, x = ax + (bx - ax) * t, z = az + (bz - az) * t, off = (spotHash(x, z, 91) - 0.5) * 1.1;
        const px = x - ((bz - az) / l) * off, pz = z + ((bx - ax) / l) * off;
        if (out.every(([ox, oz]) => Math.hypot(ox - px, oz - pz) > apart)) out.push([px, pz]);
      }
      left -= l;
    }
  }
  return out;
}
