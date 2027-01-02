/*
  Leash towing (2c): clip a short tow line from Millie's collar to a loose
  object (a cafe chair, a wheeled cart or a small beach boat) and haul it.

  Pure towing physics and trailer steering live here so they can be tested
  without Three.js and shared with PoLR 2.
*/

export type TowKind = 'chair' | 'cart' | 'boat';

export interface TowSpec {
  mass: number;
  /** Ground friction / drag (1/s) on dry surfaces. */
  drag: number;
  /** Drag when floating in water (boats glide, chairs/carts bog down). */
  waterDrag: number;
  /** Tow line rest length (m). */
  ropeLen: number;
  /** Spring stiffness of the tow line when taut. */
  stiffness: number;
  /** How fast the towed prop aligns its heading to the pull direction. */
  turnRate: number;
  /** Collision radius (m). */
  radius: number;
}

export const TOW_SPECS: Record<TowKind, TowSpec> = {
  chair: {
    mass: 1.4,
    drag: 4.5,
    waterDrag: 5.5,
    ropeLen: 1.45,
    stiffness: 22,
    turnRate: 4.5,
    radius: 0.38,
  },
  cart: {
    mass: 2.8,
    drag: 1.9,
    waterDrag: 6.0,
    ropeLen: 1.65,
    stiffness: 26,
    turnRate: 3.2,
    radius: 0.52,
  },
  boat: {
    mass: 4.2,
    drag: 5.4,
    waterDrag: 1.15,
    ropeLen: 1.9,
    stiffness: 28,
    turnRate: 2.4,
    radius: 0.72,
  },
};

export interface TowBody {
  id: string;
  kind: TowKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  hooked: boolean;
  tension: number;
  startX: number;
  startZ: number;
}

export interface DogPuller {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

export const TOW_HOOK_RANGE = 1.75;
export const TOW_DOG_MASS = 2.0;

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createTowBody(id: string, kind: TowKind, x: number, z: number, heading = 0): TowBody {
  return { id, kind, x, z, vx: 0, vz: 0, heading, hooked: false, tension: 0, startX: x, startZ: z };
}

/** Find the closest unhooked towable within TOW_HOOK_RANGE of (x, z). */
export function nearestTowable(items: TowBody[], x: number, z: number): TowBody | null {
  let best: TowBody | null = null;
  let bestD = TOW_HOOK_RANGE;
  for (const item of items) {
    const d = Math.hypot(item.x - x, item.z - z);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best;
}

/**
 * Advance one towable item for `dt` seconds.
 * When hooked and taut, exchanges impulse between Millie and the prop based on
 * relative mass, so heavier props resist at startup while wheeled carts and
 * floating boats carry momentum once moving.
 */
export function stepTowBody(
  item: TowBody,
  dog: DogPuller,
  inWater: boolean,
  dt: number,
): void {
  const spec = TOW_SPECS[item.kind];
  let tension = 0;

  if (item.hooked) {
    const dx = dog.x - item.x;
    const dz = dog.z - item.z;
    const dist = Math.hypot(dx, dz);
    if (dist > spec.ropeLen && dist > 1e-5) {
      const ux = dx / dist;
      const uz = dz / dist;
      const stretch = dist - spec.ropeLen;
      const pullForce = stretch * spec.stiffness;
      const totalMass = TOW_DOG_MASS + spec.mass;
      // Prop accelerates toward Millie; Millie feels counter-pull proportional to prop mass.
      const propAccel = (pullForce / spec.mass) * dt;
      const dogResist = (pullForce / totalMass) * (spec.mass / totalMass) * dt;

      item.vx += ux * propAccel;
      item.vz += uz * propAccel;
      dog.vx -= ux * dogResist;
      dog.vz -= uz * dogResist;

      // Also cap extreme stretch so the tow rope never stretches across the street.
      const maxDist = spec.ropeLen + 0.9;
      if (dist > maxDist) {
        const excess = dist - maxDist;
        const propShare = TOW_DOG_MASS / totalMass;
        item.x += ux * excess * propShare;
        item.z += uz * excess * propShare;
      }

      tension = Math.min(1, stretch / 0.55);
      // Trailer alignment: nose swings toward the pull vector.
      const wantHeading = Math.atan2(uz, ux);
      item.heading += wrapAngle(wantHeading - item.heading) * Math.min(1, dt * spec.turnRate * (0.4 + tension));
    }
  }

  // Surface damping (carts roll smoothly; boats glide in water but drag on sand).
  const drag = inWater ? spec.waterDrag : spec.drag;
  const damp = Math.exp(-drag * dt);
  item.vx *= damp;
  item.vz *= damp;
  if (Math.hypot(item.vx, item.vz) < 0.01) {
    item.vx = 0;
    item.vz = 0;
  }
  item.x += item.vx * dt;
  item.z += item.vz * dt;
  item.tension = tension;
}
