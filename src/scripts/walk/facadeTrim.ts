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
