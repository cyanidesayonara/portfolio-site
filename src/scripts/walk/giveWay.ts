/*
  Lateral sidestepping for ambient pathers (roller skaters, skateboarder,
  joggers, dog walkers, strolling couples) so someone approaching Millie and
  her human head-on glides smoothly around them instead of pushing straight
  back along their own path and oscillating.
*/

export interface XZ {
  x: number;
  z: number;
}

export function sidestepAround(
  w: { x: number; z: number; heading?: number },
  obstacles: readonly XZ[],
  dt: number,
  r = 1.0,
): void {
  const h = w.heading ?? 0;
  const fx = Math.cos(h), fz = Math.sin(h);
  const lx = -fz, lz = fx;
  let mx = 0, mz = 0;
  for (const o of obstacles) { mx += o.x; mz += o.z; }
  if (obstacles.length) { mx /= obstacles.length; mz /= obstacles.length; }
  const pairLat = (w.x - mx) * lx + (w.z - mz) * lz;
  const pairSide = pairLat >= 0 ? 1 : -1;

  for (const p of obstacles) {
    const ox = w.x - p.x, oz = w.z - p.z;
    const od = Math.hypot(ox, oz);
    if (od >= r || od <= 1e-4) continue;
    const along = ox * fx + oz * fz;
    const lat = ox * lx + oz * lz;
    const push = ((r - od) / r + 0.35) * dt * 2.1;
    if (along < 0.25) {
      const side = Math.abs(lat) > 0.25 ? Math.sign(lat) : pairSide;
      w.x += lx * side * push;
      w.z += lz * side * push;
    }
    const minSep = Math.min(r * 0.55, 0.85);
    if (od < minSep) {
      const sep = (minSep - od) * Math.min(1, dt * 8);
      w.x += (ox / od) * sep;
      w.z += (oz / od) * sep;
    }
  }
}
