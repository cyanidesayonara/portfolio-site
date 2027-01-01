/*
  The C-31 and the street beside it, after the ICGC map and aerial. Behind Parc de Can Solei the motorway runs
  where it did; from there it draws away from the sea, 75 m behind Dalt de la Vila's far side, and goes on
  straight between the Palau and Màgica. It lies in a trench. On the town's side a street with trees goes
  along it, from Avinguda del President Companys to Carrer de Pau Claris.
  World coordinates, and free of Three.js so node --test can read them. The builder: c31.ts.
*/
import { offsetLine, smoothLine, type Pt } from './avenueGeom.ts';

/** The middle of the motorway from portal to portal. It runs toward +x, so what lies inland of it is at a positive offset. */
export const C31_LINE: readonly Pt[] = smoothLine([[-336, 271], [-190, 271], [168, 359], [560, 359]], 40);
/** Half the width between the trench's walls, how far down its floor is, and the middle of each lane: toward Montgat on the sea side, toward Barcelona on the other. */
export const C31 = { half: 7, drop: 4, x0: -336, x1: 560, lanes: [-5, -1.9, 1.9, 5] } as const;
/** Offsets on the town's side: the houses' fronts, the street's two curbs and its middle, the verge with the railing on the trench's lip, and as far as one can walk. */
export const SIDE = { front: -22, curbA: -18.9, road: -16, curbB: -13.1, verge: -10, walk: -7.9 } as const;
/** On the far side: a street and the first row of houses there. Nobody walks there. */
export const FAR_SIDE = { road0: 10, road1: 19, front: 23, end: 48 } as const;

/** z at `x` on the line `off` meters beside the motorway's middle. */
export function besideC31(x: number, off: number): number {
  const at = (v: number) => {
    const l = C31_LINE;
    if (v <= l[0][0]) return { z: l[0][1], k: 0 };
    // Nearly even steps in x: a guess, then a step or two.
    let i = Math.min(l.length - 2, Math.max(0, Math.floor(((v - l[0][0]) / (l[l.length - 1][0] - l[0][0])) * (l.length - 1))));
    while (i > 0 && l[i][0] > v) i--;
    while (i < l.length - 2 && l[i + 1][0] <= v) i++;
    const k = (l[i + 1][1] - l[i][1]) / (l[i + 1][0] - l[i][0]);
    return { z: l[i][1] + k * (v - l[i][0]), k };
  };
  const { z, k } = at(x);
  return z + off * Math.hypot(1, k);
}

/** Where the street ends toward Montgat: at the top of Avinguda del President Companys. */
export const SIDE_X0 = -127;
/** The middle of its roadway, from there to Carrer de Pau Claris. */
export const SIDE_ROAD: readonly Pt[] = offsetLine(C31_LINE, SIDE.road).filter(([x]) => x > -106 && x < 476.2);
/** Its two lanes as they are driven: toward Montgat and toward Barcelona, from `a` to `b`. */
export const sideLane = (to: 'montgat' | 'barcelona', a: number, b: number): Pt[] => {
  const l = offsetLine(SIDE_ROAD, to === 'montgat' ? -1.45 : 1.45).filter(([x]) => x > Math.min(a, b) && x < Math.max(a, b));
  return to === 'montgat' ? l.reverse() : l;
};

/** What crosses the trench: a footbridge behind the school, Carrer del General Weyler, and Carrer de Pau Claris on its way up to Màgica. One can walk out on the first two, as far as the fence at their far end. */
export const BRIDGES: readonly { id: 'foot' | 'weyler' | 'claris'; x: number; half: number; walk: boolean }[] = [
  { id: 'foot', x: -49.5, half: 1.6, walk: true }, { id: 'weyler', x: 345, half: 3.5, walk: true }, { id: 'claris', x: 476, half: 5.6, walk: false },
];
/** The deck of a bridge, lip to lip, and the fence across its far end. */
export const deckOf = (b: { x: number; half: number }) => ({ x0: b.x - b.half, x1: b.x + b.half, z0: besideC31(b.x - b.half, -C31.half - 0.3), z1: besideC31(b.x + b.half, C31.half + 0.3) });
export const FENCE_Z = 1.6;

/** Is (x, z) down in the trench, for somebody at the height of its floor? */
export const inTrench = (x: number, z: number): boolean => z > 260 && x > C31.x0 - 8 && x < C31.x1 + 8 && Math.abs(z - besideC31(Math.max(C31.x0, Math.min(C31.x1, x)), 0)) < 7.1;
