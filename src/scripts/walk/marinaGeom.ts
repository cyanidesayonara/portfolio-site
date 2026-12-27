/*
  Pure floor, surface, and area predicates for Phase 6 (The Marina & Breakwater).
  Kept free of Three.js imports so node --test can exercise geometry math directly.
*/

export const MARINA_GROUND_Y = 0.12;
export const MARINA_WATER_Y = -1.6;
export const PONTOON_Y = -0.95;
/** The stairs up to the pier: two flights of `n` steps with a landing between. */
export const PIER_STEP = { high: 0.165, deep: 0.36, n: 7, landing: 1.4 } as const;
/** The pier is a walk on the roof of the restaurants and boat shops along the harbor. */
export const BREAKWATER_Y = MARINA_GROUND_Y + PIER_STEP.high * PIER_STEP.n * 2;

export const MARINA_PIPICA = {
  x0: -158,
  x1: -144,
  z0: -14,
  z1: -4,
  gateZ0: -10.2,
  gateZ1: -7.8,
};

export const PONTOON_A = { x0: -126, x1: -122, z0: -58, z1: -22, rampZ1: -18 };
export const PONTOON_B = { x0: -152, x1: -148, z0: -58, z1: -22, rampZ1: -18 };
export const BREAKWATER = {
  x0: -200,
  x1: -192,
  z0: -104,
  z1: -26 - PIER_STEP.deep * PIER_STEP.n * 2 - PIER_STEP.landing,
  rampZ1: -26,
  armX1: -56,
  armZ0: -104,
  armZ1: -96,
};
/** How high the stairs up to the pier are at `z`. */
export function pierStairY(z: number): number {
  const run = PIER_STEP.deep * PIER_STEP.n, rise = PIER_STEP.high * PIER_STEP.n, d = BREAKWATER.rampZ1 - z;
  return MARINA_GROUND_Y + rise * (Math.max(0, Math.min(1, d / run)) + Math.max(0, Math.min(1, (d - run - PIER_STEP.landing) / run)));
}
/** The harbor's quay below the pier's walk, and the stairs down to it from Moll de Llevant. */
export const HARBOR_STEPS = { z0: -26, n: 6, deep: 0.36, high: 0.17, z1: -26 - 6 * 0.36 } as const;
export const HARBOR = { x0: BREAKWATER.x1, x1: -180, z0: BREAKWATER.armZ1, z1: HARBOR_STEPS.z0, y: MARINA_GROUND_Y - HARBOR_STEPS.n * HARBOR_STEPS.high } as const;
/** The harbor's street along the water: a ramp down beside the stairs to `ramp`, and a turnaround round a tree at its end. */
export const HARBOR_ROAD = { x0: -185, x1: -181, ramp: -34, z0: -88 } as const;
export const TURNAROUND = { x: -185.3, z: -89.2, r: 2.9, island: 1.1, out: 4.2 } as const;
/** On the land side it goes on over Moll de Llevant and round to the little roundabout behind the hotel, where Carrer d'Eduard Maristany comes in. */
export const PORT_STREET = { x0: -206.8, x1: HARBOR_ROAD.x1, z0: -1.8, z1: 3.05 } as const;
/** The zebra on the way to the footbridge. */
export const HARBOR_ZEBRA = { z: -6 } as const;
/** The tunnel under the walk, by which cars get from the boat yard to that street. */
export const TUNNEL = { z0: -54, z1: -49, top: 1.95 } as const;
export const harborStepY = (x: number, z: number): number => {
  const end = x > HARBOR_ROAD.x0 ? HARBOR_ROAD.ramp : HARBOR_STEPS.z1;
  return MARINA_GROUND_Y - (MARINA_GROUND_Y - HARBOR.y) * Math.max(0, Math.min(1, (HARBOR_STEPS.z0 - z) / (HARBOR_STEPS.z0 - end)));
};
export const onHarborQuay = (x: number, z: number) => x > HARBOR.x0 && x <= HARBOR.x1 && z >= HARBOR.z0 && z < HARBOR.z1;
/** The row under the walk, from the stairs out: restaurants and boat shops (made-up names). `door` is the bay with the door. */
export interface HarborShop { name: string; sub: string; color: string; kind: 'food' | 'shop'; z0: number; z1: number; door: number }
const ROW: Omit<HarborShop, 'z0' | 'z1'>[] = [
  { name: 'La Barca Torta', sub: 'Peix · Tapes', color: '#2a5aa8', kind: 'food', door: 1 },
  { name: 'El Pop Ballarí', sub: 'Arrossos · Peix', color: '#2a6f8f', kind: 'food', door: 2 },
  { name: 'La Gamba Despistada', sub: 'Marisc · Tapes', color: '#c8503a', kind: 'food', door: 1 },
  { name: 'Nàutica Mal de Mar', sub: 'Cordes · Veles · Pintura', color: '#2f5a3a', kind: 'shop', door: 0 },
  { name: 'Busseig Peix Gros', sub: 'Escola · Ampolles', color: '#1f7f7a', kind: 'shop', door: 3 },
  { name: 'Motors Glu-Glu', sub: 'Reparació de barques', color: '#8a5a2a', kind: 'shop', door: 0 },
];
/** Two of them before the tunnel, the rest after it. */
const ends = (i: number) => (i < 2 ? -32.9 - i * 8.05 : TUNNEL.z0 - (i - 2) * 9.5);
export const HARBOR_SHOPS: readonly HarborShop[] = ROW.map((s, i) => ({ ...s, z0: ends(i), z1: i === 1 ? TUNNEL.z1 : i === 0 ? ends(1) : ends(i) - 9.5 }));
/** Tables under the restaurants' awnings (x, z, turn, chair color). */
export const HARBOR_TABLES: readonly (readonly [number, number, number, number])[] = HARBOR_SHOPS.filter((s) => s.kind === 'food').flatMap((s) =>
  [0.18, 0.42, 0.82].map((d, i) => [BREAKWATER.x1 + 2.3, s.z0 - d * (s.z0 - s.z1), Math.PI / 2 + (i % 2) * 0.3, 0x2f6f9f] as const));
/** Trees between the terraces and the water, small palms and round ones in turn. */
export const HARBOR_TREES: readonly (readonly [number, number, 'palm' | 'round'])[] = [
  [-186.2, -37, 'palm'], [-186.2, -45, 'round'], [-186.2, -58.6, 'palm'], [-186.2, -68, 'round'], [-186.2, -78, 'palm'], [TURNAROUND.x, TURNAROUND.z, 'round'],
];
/** The sunken boat yard between the rise at the end of the promenade and the pier (boatYard.ts). A tunnel under the walk leads out of it. */
export const YARD = { x0: -214, x1: BREAKWATER.x0, z0: -60, z1: -26, y: -1.15 } as const;
export const inYard = (x: number, z: number) => x > YARD.x0 && x < YARD.x1 && z > YARD.z0 && z < YARD.z1;
/** The boats laid up in it (x, z, turn, color, kind) and the cars (x, z, paint, turn). */
export const YARD_BOATS: readonly (readonly [number, number, number, number, 'sail' | 'fisher'])[] = [
  [-210.2, -28.2, -Math.PI / 2, 0x2a5aa8, 'fisher'],
  [-210.2, -31.4, -Math.PI / 2, 0xc83e32, 'sail'],
  [-210, -34.6, -Math.PI / 2, 0x1fc9b7, 'fisher'],
  [-210.2, -37.8, -Math.PI / 2, 0x3d73c7, 'sail'],
  [-210.1, -43.6, -Math.PI / 2, 0xe8b42c, 'fisher'],
  [-210.2, -46.8, -Math.PI / 2, 0x5f7a5a, 'sail'],
];
/** Along the pier's wall, out of the way of the tunnel, and at the sea end. */
export const YARD_CARS: readonly (readonly [number, number, number, number])[] = [
  [-201.1, -30.5, 0, Math.PI / 2], [-201.1, -40.5, 4, Math.PI / 2], [-201.1, -45.5, 2, -Math.PI / 2], [-211.7, -57.4, 1, Math.PI / 2], [-206.5, -57.4, 5, -Math.PI / 2],
];
/** Where the safety clamp keeps Millie in the marina (beyond the promenade's seam). */
export const MARINA_CLAMP = { x0: -222, z0: -108, z1: 3.6 } as const;

export const CANAL = { x0: -178, x1: -162, bridgeZ0: -10, bridgeZ1: -2 };

export const inMarinaPipica = (x: number, z: number) =>
  x > MARINA_PIPICA.x0 && x < MARINA_PIPICA.x1 && z > MARINA_PIPICA.z0 && z < MARINA_PIPICA.z1;

export const onCanalBridge = (x: number, z: number) =>
  x >= CANAL.x0 && x <= CANAL.x1 && z >= CANAL.bridgeZ0 && z <= CANAL.bridgeZ1;

export function onPontoon(x: number, z: number): 'A' | 'B' | null {
  if (x >= PONTOON_A.x0 && x <= PONTOON_A.x1 && z >= PONTOON_A.z0 && z <= PONTOON_A.rampZ1) return 'A';
  if (x >= PONTOON_B.x0 && x <= PONTOON_B.x1 && z >= PONTOON_B.z0 && z <= PONTOON_B.rampZ1) return 'B';
  return null;
}

export function onBreakwater(x: number, z: number): boolean {
  const onStem = x >= BREAKWATER.x0 && x <= BREAKWATER.x1 && z >= BREAKWATER.z0 && z <= BREAKWATER.rampZ1;
  const onArm = x >= BREAKWATER.x0 && x <= BREAKWATER.armX1 && z >= BREAKWATER.armZ0 && z <= BREAKWATER.armZ1;
  return onStem || onArm;
}

export function onMarinaQuay(x: number, z: number): boolean {
  if (x >= -214 && x <= -180 && z >= -26 && z <= -18) return true;
  if (x >= -214 && x <= -104 && z >= -18 && z <= 4) {
    // Canal inlet slices north-south across x [-178, -162], crossed only by the footbridge.
    if (x > CANAL.x0 && x < CANAL.x1) return onCanalBridge(x, z);
    return true;
  }
  return false;
}

const inTunnel = (x: number, z: number) => x >= TUNNEL_X.x0 && x <= TUNNEL_X.x1 && z > TUNNEL.z0 && z < TUNNEL.z1;
const TUNNEL_X = { x0: YARD.x1, x1: HARBOR.x0 };
export const tunnelY = (x: number): number => YARD.y + ((HARBOR.y - YARD.y) * (x - TUNNEL_X.x0)) / (TUNNEL_X.x1 - TUNNEL_X.x0);

/** The ground at (x, z). Under the walk there is a tunnel: `y`, where the feet are, tells which of the two is meant (the walk, when left out). */
export function marinaFloor(x: number, z: number, y = Infinity): number {
  if (y < 1 && inTunnel(x, z)) return tunnelY(x);
  const pont = onPontoon(x, z);
  if (pont) {
    const p = pont === 'A' ? PONTOON_A : PONTOON_B;
    if (z > p.z1) {
      const t = (p.rampZ1 - z) / (p.rampZ1 - p.z1);
      return MARINA_GROUND_Y + t * (PONTOON_Y - MARINA_GROUND_Y);
    }
    return PONTOON_Y;
  }
  if (onBreakwater(x, z)) {
    if (x <= BREAKWATER.x1 && z > BREAKWATER.z1) return pierStairY(z);
    return BREAKWATER_Y;
  }
  if (onMarinaQuay(x, z)) return MARINA_GROUND_Y;
  if (onHarborQuay(x, z)) return harborStepY(x, z);
  if (inYard(x, z)) return YARD.y;
  return MARINA_WATER_Y - 1.2;
}

export function marinaSurface(x: number, z: number): 'paving' | 'sand' | 'deck' | 'water' {
  if (inMarinaPipica(x, z)) return 'sand';
  if (onPontoon(x, z) || onCanalBridge(x, z)) return 'deck';
  if (onBreakwater(x, z) || onMarinaQuay(x, z) || onHarborQuay(x, z) || inYard(x, z)) return 'paving';
  return 'water';
}
