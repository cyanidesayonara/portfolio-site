/*
  Pure geometry for the old pier (Pont del Petroli), kept free of Three.js so node --test can
  exercise it. The pier runs straight out to sea from the boardwalk:

  - the apron: a paved funnel from the boardwalk's seaward edge (z = apron) narrowing to the
    gate at root, at promenade level, between two low retaining walls;
  - the deck: x0..x1, rising from root to high by rise, then level out to end;
  - the ring: the rebuilt end platform, an annulus (rIn..rOut) around (center x, cz) at high,
    with the deck running into its landward side.
*/

export interface PierDef {
  x0: number; x1: number; apron: number; root: number; rise: number; end: number; high: number;
  ring: { cz: number; rOut: number; rIn: number };
}

/** Half the apron's width at the boardwalk; it narrows to the deck's half width at the gate. */
export const APRON_HALF_W = 6;
/** How far the deck reaches into the ring (it is straight, the ring is round). */
const RING_OVERLAP = 0.3;

export const pierX = (P: PierDef) => (P.x0 + P.x1) / 2;

/** The apron's half width at z (between the boardwalk edge and the gate), or 0 outside it. */
export function apronHalfW(P: PierDef, z: number): number {
  if (z > P.apron || z < P.root) return 0;
  const t = (z - P.root) / (P.apron - P.root);
  return (P.x1 - P.x0) / 2 + t * (APRON_HALF_W - (P.x1 - P.x0) / 2);
}

export const onApron = (P: PierDef, x: number, z: number) => {
  const h = apronHalfW(P, z);
  return h > 0 && Math.abs(x - pierX(P)) <= h;
};

export const onPierDeck = (P: PierDef, x: number, z: number) =>
  x >= P.x0 && x <= P.x1 && z <= P.root && z >= P.end - RING_OVERLAP;

export const ringDist = (P: PierDef, x: number, z: number) => Math.hypot(x - pierX(P), z - P.ring.cz);

export const onPierRing = (P: PierDef, x: number, z: number) => {
  const d = ringDist(P, x, z);
  return d >= P.ring.rIn && d <= P.ring.rOut;
};

/** Anywhere a walker can stand on the pier: apron, deck or ring. */
export const onPier = (P: PierDef, x: number, z: number) => onApron(P, x, z) || onPierDeck(P, x, z) || onPierRing(P, x, z);

/** The deck's walking height at z (promenade level up to the gate, then the climb, then level). */
export function pierDeckY(P: PierDef, z: number, groundY: number): number {
  if (z > P.root) return groundY;
  if (z > P.rise) return groundY + ((P.root - z) / (P.root - P.rise)) * (P.high - groundY);
  return P.high;
}

/**
 * Keep a walker up on the ring inside its rails: off the outer edge (except where the deck comes
 * in) and out of the central opening. Returns the corrected point, or null when nothing changed.
 */
export function clampToRing(P: PierDef, x: number, z: number, margin = 0.35): { x: number; z: number } | null {
  const cx = pierX(P), { cz, rOut, rIn } = P.ring;
  const dx = x - cx, dz = z - cz;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return { x: cx + rIn + margin, z };
  const half = (P.x1 - P.x0) / 2;
  const inMouth = dz > 0 && Math.abs(dx) < half - margin;
  if (d > rOut - margin && !inMouth) {
    const k = (rOut - margin) / d;
    return { x: cx + dx * k, z: cz + dz * k };
  }
  if (d < rIn + margin) {
    const k = (rIn + margin) / d;
    return { x: cx + dx * k, z: cz + dz * k };
  }
  return null;
}
