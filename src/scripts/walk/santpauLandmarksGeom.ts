/*
  Pure coordinates for the Sant Pau i Prim details (santpauLandmarks.ts), in world coordinates.
  Free of Three.js so node --test can check them against the runoff lanes and the quests.
*/
import type { Rect } from './civicKit';

/** Orange trees in the Placeta, each in a granite curb. */
export const SANTPAU_ORANGES: readonly [number, number][] = [[-143, 65.4], [-137, 67.4], [-131, 66.6]];
/** The round stone seat goes round this one. */
export const SANTPAU_SEAT_TREE = 1;
export const SANTPAU_SEAT_R = 1.35;
/** A vine-covered pergola over the Placeta's bench (at -137, 75.2). */
export const SANTPAU_PERGOLA: Rect = { x0: -139.6, x1: -134.9, z0: 73.7, z1: 76.4 };
/** A stone table with stools, for dominoes. */
export const SANTPAU_TABLE = { x: -141.8, z: 70.8 } as const;
/** Bollards that close both streets to cars at the Rambla end, seaward of where the runoff stops (z 36). */
export const SANTPAU_BOLLARDS: readonly [number, number][] = [
  [-125.3, 34.5], [-123.9, 34.5], [-120.1, 34.5], [-118.7, 34.5],
  [-169.3, 34.5], [-164.2, 34.5], [-162.7, 34.5],
];
/** Street name plates on the corner houses: position, the way the wall faces, and the name. */
export const SANTPAU_PLATES: readonly { x: number; z: number; ry: number; name: string }[] = [
  { x: -126, z: 58.4, ry: Math.PI / 2, name: 'Carrer de Sant Pau' },
  { x: -126, z: 84.6, ry: Math.PI / 2, name: 'Carrer de Sant Pau' },
  { x: -162, z: 58.4, ry: -Math.PI / 2, name: 'Carrer de Prim' },
  { x: -162, z: 84.6, ry: -Math.PI / 2, name: 'Carrer de Prim' },
];
export const SANTPAU_PLATE_Y = 4.0;
