/*
  Pure data and small quest state machines for the coast past the port out to
  Les Tres Xemeneies (farCoastLife.ts). Free of Three.js so node --test can drive them.
*/
import { XEM_BODY, XEM_PASS, XEM_TOWERS, inXemHall } from './xemeneiesGeom.ts';

export interface Spot { x: number; z: number }

/** Quest and ambient-life anchors in world coordinates. */
export const FAR_QUESTS = {
  /** Rower outside Rem Boga-boga on the jetty. */
  rower: { x: 481.3, z: -26.2 },
  /** The rower's blue-and-white cap, dropped out on Pontoon 2 in the second basin. */
  cap: { x: 524.7, z: -60 },
  /** Dog owner on a Platja de la Mora promenade bench, with their dog Kiko beside them. */
  owner: { x: 676, z: -52.05 },
  kiko: { x: 678.2, z: -53.2 },
  /** Three sand spots where Kiko buried his ball (dry sand seaward of the park). */
  digSpots: [{ x: 679, z: -66 }, { x: 682.2, z: -67.5 }, { x: 685.2, z: -66 }] as readonly Spot[],
  /** Sound recordist inside the Les Tres Xemeneies turbine hall (between plinths 1 and 2). */
  recordist: { x: 788, z: -57 },
  /** Promenade bench sitter looking out to sea. */
  bencher: { x: 628, z: -52.05 },
  /** Beach volleyball pair on either side of the net at x 662, z -68..-76. */
  volley: [{ x: 658.5, z: -72 }, { x: 665.5, z: -72 }] as readonly [Spot, Spot],
  /** Dog walkers on the jetty and along the Platja de la Mora promenade. */
  dogPaths: {
    lluna: [[483, -18], [483, -48], [483, -76]] as [number, number][],
    toby: [[612, -49.5], [668, -49.5], [732, -49.5]] as [number, number][],
  },
  /** Jogger along the Platja de la Mora promenade. */
  joggerPath: [[608, -50.8], [674, -50.8], [740, -50.8]] as [number, number][],
} as const;

/** Is (x, z) inside the walkable open slot of any of the three towers? */
export function inXemSlot(x: number, z: number): boolean {
  if (z < XEM_PASS.z0 - 0.3 || z > XEM_PASS.z1 + 0.3) return false;
  return XEM_TOWERS.some((tx) => Math.abs(x - tx) <= XEM_BODY.w + 0.2);
}

/**
 * Echo quest at Les Tres Xemeneies: bark once inside the turbine hall and once
 * inside any of the three towers' walkable slots.
 */
export class EchoState {
  hall = false;
  slot = false;

  get done(): boolean {
    return this.hall && this.slot;
  }

  /** Record a bark at (x, z). Returns which echo was newly heard, or null. */
  bark(x: number, z: number): 'hall' | 'slot' | null {
    if (this.done) return null;
    if (!this.hall && inXemHall(x, z)) {
      this.hall = true;
      return 'hall';
    }
    if (!this.slot && inXemSlot(x, z)) {
      this.slot = true;
      return 'slot';
    }
    return null;
  }

  finish(): void {
    this.hall = true;
    this.slot = true;
  }
}
