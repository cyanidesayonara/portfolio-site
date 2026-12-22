/*
  A way out of places with no way out. The town has gaps between a fence and a wall that nobody
  should ever be in, but a hard pull or a lucky jump can put Millie in one. If she has gone nowhere
  for a while, look for a path away from her; when there is none, find the nearest open ground.
*/
export interface Ground {
  floor: (x: number, z: number, y: number) => number;
  /** Pushes a body of radius r out of whatever is solid at that height. */
  collide: (p: { x: number; z: number }, r: number, feetY: number) => void;
}

/** Grid step of the search (m). Finer than any gap she fits through. */
const STEP = 0.4;
/** She is not shut in if she can get this far from where she is (m). */
export const AWAY = 16;
/** What she can jump over or up onto (m): her jump rises 1.2. */
const HOP = 1.15;

const free = (g: Ground, x: number, z: number, y: number, r: number) => {
  const p = { x, z };
  g.collide(p, r, y + HOP);
  return Math.abs(p.x - x) < 0.05 && Math.abs(p.z - z) < 0.05;
};

/** Whether everything she can reach from (x, z) lies within AWAY of it. */
export function shutIn(g: Ground, x: number, z: number, y: number, r: number): boolean {
  const seen = new Set<number>([0]), todo: [number, number, number][] = [[0, 0, y]];
  while (todo.length) {
    const [i, k, f] = todo.pop()!;
    for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const ni = i + a, nk = k + b, id = ni * 1000 + nk;
      if (seen.has(id)) continue;
      const nx = x + ni * STEP, nz = z + nk * STEP, nf = g.floor(nx, nz, f + 0.3);
      if (nf > f + HOP || !free(g, nx, nz, Math.max(f, nf), r)) continue;
      if (Math.hypot(ni, nk) * STEP > AWAY) return false;
      seen.add(id);
      todo.push([ni, nk, nf]);
    }
  }
  return true;
}

/** The nearest spot at about her height that she can walk away from, or null. */
export function wayOut(g: Ground, x: number, z: number, y: number, r: number): { x: number; z: number } | null {
  for (let d = 0.8; d <= 14; d += 0.6) {
    const n = Math.ceil((Math.PI * 2 * d) / 1.2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      const f = g.floor(px, pz, y + 0.3), p = { x: px, z: pz };
      if (Math.abs(f - y) > 1.5) continue;
      g.collide(p, r + 0.2, f);
      if (Math.hypot(p.x - px, p.z - pz) > 0.01) continue;
      if (!shutIn(g, px, pz, f, r)) return p;
    }
  }
  return null;
}
