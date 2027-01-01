/*
  The cars one sees parked round Barcelona, by type and not by make: a small hatchback, a city car, a crossover,
  a boxy one from the eighties that will not die, a tradesman's small van, a delivery van, and the black and
  yellow taxi. All but the delivery van fit the map's parking bays, 4.1 by 1.76 m.

  Pure, for the tests; carBody.ts makes the shapes and vehicles.ts the meshes.
*/
import type { BodySpec, Finish, Looks } from './carBody.ts';

export type CarType = 'hatch' | 'city' | 'crossover' | 'old' | 'kombi' | 'van' | 'taxi';

const hatch: BodySpec = {
  len: 4.06, wide: 1.74, sill: 0.2, wheel: 0.31, axles: [-1.27, 1.28],
  belt: [[-2.03, 0.98], [-1.2, 0.97], [0.3, 0.92], [1.0, 0.88], [1.6, 0.8], [2.03, 0.66]],
  nose: [[0.2, 0.06], [0.34, 0], [0.5, 0.01], [0.62, 0.06], [0.72, 0.16], [0.85, 0.34]], tail: [[0.2, 0.08], [0.34, 0], [0.55, 0.02], [0.72, 0.06], [0.98, 0.1]],
  noseCorner: [0.34, 0.42], tailCorner: [0.24, 0.34],
  foot: [-1.94, 1.02], head: [-1.5, 0.12], roof: 1.46, lean: 0.17,
  posts: [[0, 0.1, 'paint'], [0.34, 0.37, 'dark'], [0.62, 0.66, 'dark']],
  seams: [-0.92, -0.16, 0.86], handles: [-0.72, 0.02],
  headlight: [0.6, 0.74, 0.5, -0.1], taillight: [0.7, 0.9, 0.4, -0.05], grille: [0.57, 0.66, 0.36], intake: [0.26, 0.45, 0.5], spokes: 5,
};
const city: BodySpec = {
  ...hatch, len: 3.6, wide: 1.64, wheel: 0.285, axles: [-1.14, 1.15],
  belt: [[-1.8, 0.98], [-0.9, 0.96], [0.3, 0.93], [0.95, 0.9], [1.45, 0.82], [1.8, 0.7]],
  nose: [[0.2, 0.06], [0.34, 0], [0.55, 0.02], [0.7, 0.08], [0.8, 0.18], [0.9, 0.34]], tail: [[0.2, 0.06], [0.36, 0], [0.6, 0.03], [0.98, 0.1]],
  noseCorner: [0.4, 0.5], tailCorner: [0.3, 0.42],
  foot: [-1.7, 1.0], head: [-1.3, 0.2], roof: 1.5, lean: 0.18,
  posts: [[0, 0.16, 'paint'], [0.46, 0.5, 'dark']], seams: [-0.5, 0.78], handles: [-0.3],
  headlight: [0.64, 0.81, 0.36, -0.9], taillight: [0.66, 0.88, 0.28, -0.6], grille: undefined, intake: [0.28, 0.44, 0.42], spokes: 0,
};
const crossover: BodySpec = {
  ...hatch, len: 4.1, wide: 1.76, sill: 0.26, wheel: 0.345, axles: [-1.27, 1.27],
  belt: [[-2.05, 1.1], [-1.2, 1.08], [0.3, 1.04], [1.0, 1.01], [1.65, 0.95], [2.05, 0.8]],
  nose: [[0.26, 0.05], [0.42, 0], [0.7, 0.01], [0.84, 0.06], [0.95, 0.16], [1.05, 0.34]], tail: [[0.26, 0.07], [0.42, 0], [0.64, 0.03], [1.1, 0.11]],
  noseCorner: [0.3, 0.4], tailCorner: [0.24, 0.34],
  foot: [-1.92, 0.98], head: [-1.5, 0.1], roof: 1.6, lean: 0.17, posts: [[0, 0.1, 'paint'], [0.34, 0.37, 'dark'], [0.63, 0.67, 'dark']],
  headlight: [0.8, 0.9, 0.48, -0.1], taillight: [0.82, 0.97, 0.52, 0.1], grille: [0.66, 0.82, 0.4], intake: [0.34, 0.52, 0.5], cladding: 0.24, rails: true,
};
const old: BodySpec = {
  ...hatch, len: 3.66, wide: 1.56, sill: 0.24, wheel: 0.275, axles: [-1.08, 1.12],
  belt: [[-1.83, 0.86], [0.8, 0.85], [1.5, 0.8], [1.83, 0.77]],
  nose: [[0.24, 0.05], [0.36, 0], [0.48, 0], [0.54, 0.05], [0.8, 0.07]], tail: [[0.24, 0.05], [0.36, 0], [0.48, 0], [0.54, 0.05], [0.9, 0.08]],
  noseCorner: [0.12, 0.14], tailCorner: [0.12, 0.14],
  foot: [-1.74, 0.86], head: [-1.5, 0.34], roof: 1.42, lean: 0.1, posts: [[0, 0.07, 'paint'], [0.42, 0.46, 'paint']],
  seams: [-0.4, 0.7], handles: [-0.22], headlight: [0.58, 0.72, 0.36, -1.9], taillight: [0.56, 0.78, 0.26, -1.6], grille: [0.58, 0.72, 0.4], intake: [0.34, 0.42, 0.46], spokes: 0,
};
const kombi: BodySpec = {
  ...hatch, len: 4.1, wide: 1.76, sill: 0.22, wheel: 0.315, axles: [-1.3, 1.24],
  belt: [[-2.05, 1.1], [0.3, 1.06], [1.1, 1.0], [1.65, 0.92], [2.05, 0.76]],
  nose: [[0.22, 0.05], [0.36, 0], [0.62, 0.01], [0.78, 0.07], [0.9, 0.16], [1.02, 0.3]], tail: [[0.22, 0.05], [0.36, 0], [0.5, 0.05], [1.1, 0.06]],
  noseCorner: [0.34, 0.42], tailCorner: [0.12, 0.16],
  foot: [-1.97, 1.2], head: [-1.9, 0.36], roof: 1.82, lean: 0.1, posts: [[0, 0.56, 'paint']], blindRear: true,
  seams: [-0.86, 0.06, 0.94], handles: [-0.7, 0.22], headlight: [0.72, 0.9, 0.42, -0.4], taillight: [0.72, 1.06, 0.14, -0.9], grille: [0.6, 0.74, 0.42], intake: [0.28, 0.48, 0.52], cladding: 0.16, spokes: 0,
};
const van: BodySpec = {
  ...hatch, len: 5.3, wide: 2.0, sill: 0.28, wheel: 0.35, axles: [-1.6, 1.68],
  belt: [[-2.65, 1.24], [1.2, 1.24], [1.9, 1.16], [2.35, 1.06], [2.65, 0.9]],
  nose: [[0.28, 0.05], [0.44, 0], [0.74, 0.01], [0.92, 0.07], [1.08, 0.18], [1.2, 0.36]], tail: [[0.28, 0.05], [0.44, 0], [0.58, 0.05], [1.24, 0.06]],
  noseCorner: [0.34, 0.42], tailCorner: [0.1, 0.14],
  foot: [-2.58, 2.0], head: [-2.54, 0.95], roof: 2.45, lean: 0.1, posts: [[0, 0.72, 'paint']], blindRear: true,
  seams: [-0.5, 0.72, 1.62], handles: [-0.3, 0.9], headlight: [0.84, 1.06, 0.4, -0.4], taillight: [0.84, 1.3, 0.12, -1.4], grille: [0.68, 0.86, 0.5], intake: [0.34, 0.58, 0.6], cladding: 0.2, spokes: 0,
};
const taxi: BodySpec = {
  ...hatch, len: 4.2, wide: 1.76, belt: [[-2.1, 0.99], [-1.2, 0.97], [0.3, 0.93], [1.0, 0.89], [1.7, 0.8], [2.1, 0.66]], axles: [-1.31, 1.33],
  foot: [-2.0, 1.04], head: [-1.66, 0.14], seams: [-0.96, -0.14, 0.9], handles: [-0.76, 0.04],
};
/** The town bus. */
export const BUS_SPEC: BodySpec = {
  ...hatch, len: 8.4, wide: 2.2, sill: 0.32, wheel: 0.44, axles: [-2.5, 2.1],
  belt: [[-4.2, 1.28], [4.2, 1.28]], nose: [[0.32, 0.04], [0.5, 0], [0.8, 0], [1.28, 0.03]], tail: [[0.32, 0.04], [0.5, 0], [1.28, 0.02]], noseCorner: [0.2, 0.3], tailCorner: [0.14, 0.2],
  foot: [-4.16, 4.16], head: [-4.1, 4.0], roof: 2.82, lean: 0.05, posts: [[0, 0.03, 'paint'], ...[0.2, 0.36, 0.52, 0.68, 0.84].map((u) => [u - 0.006, u + 0.006, 'dark'] as const)],
  seams: [-3.4, 3.6], handles: [], headlight: [0.66, 0.84, 0.42, -0.8], taillight: [0.8, 1.14, 0.2, -1.2], grille: undefined, intake: [0.4, 0.58, 0.6], spokes: 0,
};
export const BUS_RED: Finish = [0xc8322b, 0.35, 0.15];
export const SPECS: Record<CarType, BodySpec> = { hatch, city, crossover, old, kombi, van, taxi };

const PAINT = {
  white: [0xe9e8e2, 0.34, 0.08], silver: [0xa9adb0, 0.32, 0.45], gray: [0x5d6368, 0.32, 0.4], black: [0x17191c, 0.28, 0.2], navy: [0x22385a, 0.3, 0.25], red: [0xa3241f, 0.32, 0.1],
  blue: [0x3f74a8, 0.34, 0.2], sand: [0xb9ad95, 0.34, 0.35], green: [0x3f5e4b, 0.34, 0.2], cream: [0xd8cba6, 0.5, 0], faded: [0xa9574a, 0.6, 0], sky: [0x86a6b4, 0.55, 0], yellow: [0xf2b50c, 0.34, 0.05], orange: [0xc8642a, 0.32, 0.15],
} satisfies Record<string, Finish>;
export type Paint = keyof typeof PAINT;
const PLASTIC: Finish = [0x26282b, 0.78, 0];

/** What stands at the curb: mostly white, silver, gray and black, as in any street here. */
export const FLEET: readonly (readonly [CarType, Paint])[] = [
  ['hatch', 'white'], ['crossover', 'gray'], ['hatch', 'red'], ['kombi', 'white'], ['city', 'sky'], ['hatch', 'silver'], ['crossover', 'white'], ['old', 'cream'],
  ['hatch', 'black'], ['city', 'white'], ['crossover', 'navy'], ['hatch', 'blue'], ['kombi', 'silver'], ['old', 'faded'], ['hatch', 'gray'], ['crossover', 'black'],
  ['city', 'red'], ['hatch', 'navy'], ['crossover', 'orange'], ['hatch', 'sand'], ['kombi', 'blue'], ['city', 'silver'], ['old', 'sky'], ['crossover', 'green'],
];
/** What drives past: more taxis, as they never park. */
export const DRIVING: readonly (readonly [CarType, Paint])[] = [
  ['taxi', 'black'], ['hatch', 'white'], ['crossover', 'gray'], ['kombi', 'white'], ['hatch', 'red'], ['taxi', 'black'], ['city', 'red'], ['crossover', 'sand'], ['hatch', 'navy'], ['old', 'cream'], ['crossover', 'black'],
];
export const pick = <T>(list: readonly T[], n: number): T => list[((Math.round(n) % list.length) + list.length) % list.length];

/** The room car `n` of the curb takes up, standing at (x, z) on the height `y`, along x or z; `askew` is how much wider it gets by not standing straight. */
export function carBox(n: number, x: number, z: number, along: 'x' | 'z', y = 0, askew = 0) {
  const s = SPECS[pick(FLEET, n)[0]], l = s.len / 2, w = s.wide / 2 - 0.02 + askew, [dx, dz] = along === 'x' ? [l, w] : [w, l];
  return { x0: x - dx, x1: x + dx, z0: z - dz, z1: z + dz, top: y + s.roof - 0.03, kind: 'car' };
}

export function looksOf(type: CarType, paint: Paint): Looks {
  const body = PAINT[paint];
  return { paint: body, trim: type === 'old' || type === 'crossover' || type === 'kombi' || type === 'van' ? PLASTIC : body, ...(type === 'taxi' ? { doors: PAINT.yellow, tailgate: PAINT.yellow } : {}) };
}
