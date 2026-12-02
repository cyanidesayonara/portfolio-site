/*
  Where things sit on a /walk?v2 boardwalk pavilion: its body, the live screen in its window
  (or Coriolis's LED wall), its door, and the spots Millie stands at to use it.
  Pure (no Three.js), so the builder, the runtime and node --test share it; sizes follow v1's
  pavilions in level.ts.
*/
import type { AnchorDefV2 } from './schema';

/** Pavilion body height (v1's 3.9 m), its roof slab and the sign above it. */
export const BOOTH_H = 3.9;
export const BOOTH_ROOF = 0.45;
export const BOOTH_HALF_DEPTH = 3.4;

/** Booths whose panel opens in place with X (the others only link to a page with Enter). */
export const INTERACTIVE_BOOTHS = ['coriolis', 'eat-prey-nap', 'dopepod', 'stemma'] as const;
export type InteractiveBooth = (typeof INTERACTIVE_BOOTHS)[number];

export interface Rect3 { x: number; y: number; z: number; w: number; h: number }

export interface BoothLayout {
  id: string;
  x0: number;
  x1: number;
  z0: number;
  /** Front face (toward the promenade, +z). */
  z1: number;
  /** The live screen in the window, or the LED wall for Coriolis. World meters; y is above ground. */
  screen: Rect3;
  /** The door, beside the window (none on Coriolis, whose front is the wall). */
  door: Rect3 | null;
  /** Where Millie stands to use the booth, and how close she must be (X). */
  use: { x: number; z: number; r: number };
}

export function boothLayout(a: AnchorDefV2): BoothLayout {
  const w = Number(a.meta?.w ?? 10);
  const x0 = a.x - w / 2;
  const x1 = a.x + w / 2;
  const z0 = a.z - BOOTH_HALF_DEPTH;
  const z1 = a.z + BOOTH_HALF_DEPTH;
  if (a.id === 'coriolis') {
    return {
      id: a.id, x0, x1, z0, z1,
      screen: { x: a.x, y: 2.3, z: z1 + 0.24, w: 4.0, h: 4.0 },
      door: null,
      use: { x: a.x, z: z1 + 2.5, r: 4.2 },
    };
  }
  const sw = a.id === 'stemma' ? 3.04 : a.id === 'eat-prey-nap' ? 3.84 : a.id === 'blog' ? 3.2 : 3.52;
  const sx = a.id === 'stemma' ? -0.3 : -w * 0.12;
  const sy = a.id === 'eat-prey-nap' ? 1.38 : 1.5;
  const use = a.id === 'eat-prey-nap'
    ? { x: a.x - 1.2, z: z1 + 1.6, r: 4.0 }
    : { x: a.x, z: z1 + 1.6, r: a.id === 'stemma' ? 3.6 : 4.0 };
  return {
    id: a.id, x0, x1, z0, z1,
    screen: { x: a.x + sx, y: sy, z: z1 + 0.11, w: sw, h: sw / 1.6 },
    door: { x: a.x + w * 0.34, y: 1.25, z: z1 + 0.03, w: 1.2, h: 2.5 },
    use,
  };
}
