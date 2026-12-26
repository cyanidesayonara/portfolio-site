/*
  Palau Municipal d'Esports (palau.ts), in Palau i Parc's local frame, without three.js so tests can
  load it. The hall is a long oval with its doors at the seaward end, reached up a flight of steps
  that wraps round a landing.
*/
/** The oval's middle and its half-width and half-length. */
export const PALAU = { x: -201, z: 178, a: 14, b: 14.5 } as const;
/** The landing before the doors, `h` above the park, with steps `run` deep on its open sides. Offsets from the middle. */
export const PALAU_STEPS = { half: 7.5, front: -18.2, back: -8, h: 1.05, run: 3.8, n: 7 } as const;
/** The doors' line, and the two walls that stand out either side of them: [x, z] offsets, inner or free end first. */
export const PALAU_DOORS = { z: -12, half: 5.2 } as const;
export const PALAU_WINGS = { left: [[5.2, -12], [12.5, -16.2]], right: [[-5.2, -16.8], [-12.3, -7]] } as const;
/** What the building covers, wings included. */
export const PALAU_BOX = { x0: PALAU.x - PALAU.a, x1: PALAU.x + PALAU.a, z0: PALAU.z - 16.8, z1: PALAU.z + PALAU.b } as const;

/** How far the steps lift the ground at (x, z). */
export function palauStep(x: number, z: number): number {
  const S = PALAU_STEPS, dx = Math.abs(x - PALAU.x), dz = z - PALAU.z;
  if (dz > S.back || dz < S.front - S.run || dx > S.half + S.run) return 0;
  return S.h * (1 - Math.max(dx - S.half, S.front - dz, 0) / S.run);
}

/** Boxes that keep walkers out of the walls, in slices along the building. */
export function palauWalls(): { x0: number; x1: number; z0: number; z1: number }[] {
  const out: { x0: number; x1: number; z0: number; z1: number }[] = [], { x, z, a, b } = PALAU;
  const slice = (x0: number, x1: number, z0: number, z1: number) => out.push({ x0: x + x0, x1: x + x1, z0: z + z0, z1: z + z1 });
  // The oval behind the doors.
  const from = PALAU_DOORS.z, n = 14;
  for (let i = 0; i < n; i++) {
    const p = from + ((b - from) * i) / n, q = from + ((b - from) * (i + 1)) / n;
    const w = a * Math.sqrt(1 - (p * q < 0 ? 0 : Math.min(Math.abs(p), Math.abs(q)) / b) ** 2);
    slice(-w, w, p, q);
  }
  // Behind the wall on the left, and between the free end of the one on the right and the oval.
  const [[lx, lz], [mx, mz]] = PALAU_WINGS.left, [[rx, rz], [sx, sz]] = PALAU_WINGS.right, k = 7;
  for (let i = 0; i < k; i++) {
    const p = i / k, q = (i + 1) / k;
    slice(lx + (mx - lx) * p, lx + (mx - lx) * q + 0.02, lz + (mz - lz) * p, -6);
    slice(rx + (sx - rx) * q, rx + 0.3, rz + (sz - rz) * p, rz + (sz - rz) * q + 0.02);
  }
  return out;
}
