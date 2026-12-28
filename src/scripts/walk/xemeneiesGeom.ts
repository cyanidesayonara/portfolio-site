/*
  Les Tres Xemeneies, the old power station of Sant Adrià de Besòs at the far end of the coast: a turbine hall
  beside the sea, three rounded concrete towers behind it, and a chimney on each. Its place and plan are from
  aerial pictures, its heights from a view of it along the beach: bodies 83 m, chimneys 200 m with a step in to
  a thin pipe at 177 m, a hall 171 m long and 23 m high.

  Distances in the walk are a third of the real ones but its houses are as high as real houses, so at a third
  it would stand no higher than a block of flats beside it. It is built at 0.55 instead (`XEM_SCALE`).
  World coordinates, and free of three.js so node --test can read them.
*/
export const XEM_SCALE = 0.55;
const m = (real: number) => Math.round(real * XEM_SCALE * 10) / 10;

/** The turbine hall: its outside, how high, and how thick its walls. */
export const XEM_HALL = { x0: 756, x1: 850, z0: -67, z1: -48.2, h: m(23.6), wall: 0.9 } as const;
/** Six bays with a joint between them. */
export const XEM_BAYS = 6;
export const XEM_BAY = (XEM_HALL.x1 - XEM_HALL.x0) / XEM_BAYS;

/** The towers: middle of each, half their width along the row and half their depth across it, and how high the bodies are. */
export const XEM_TOWERS: readonly number[] = [770.4, 803, 835.6];
export const XEM_BODY = { z: -32.6, w: 7.7, d: 11.4, h: m(83.6), /** Where the rounded shells begin, either side of the middle. */ flat: 4.8, /** Half the slot between the two shells. */ slot: 2.7 } as const;
/** The slot through each tower: the side toward the sea holds the old pipes, the other is open from end to end. */
export const XEM_PASS = { z0: XEM_BODY.z + 0.3, z1: XEM_BODY.z + XEM_BODY.slot, h: 15.6 } as const;
/** The chimneys: [height, radius], from the roof of the body up. */
export const XEM_CHIMNEY: readonly (readonly [number, number])[] = [
  [XEM_BODY.h - 0.2, 3.35], [XEM_BODY.h + 2, 3.1], [m(110), 2.75], [m(140), 2.3], [m(177), 1.75],
  [m(177), 1.98], [m(177) + 0.9, 1.98], [m(177) + 0.9, 0.98], [m(200), 0.9],
];
export const XEM_TOP = m(200);
/** Heights of the red lights on each chimney. */
export const XEM_BEACONS: readonly number[] = [m(200) + 0.3, m(177) + 1.2, m(130)];

/** Doorways one can walk in by, in the hall's long walls (x) and its two ends (z). */
export const XEM_DOORS = {
  sea: [XEM_HALL.x0 + XEM_BAY * 1.5, XEM_HALL.x0 + XEM_BAY * 4.5].map((x) => ({ x0: x - 3, x1: x + 3 })),
  land: [786.7, 819.3].map((x) => ({ x0: x - 2.4, x1: x + 2.4 })),
  ends: { z0: -61.6, z1: -53.6 },
  h: 6.4, endH: 8.6,
} as const;

/** The fenced ground of the power station; the gates in its fence are on the side of town and by the sea. */
export const XEM_SITE = { x0: 748, x1: 858, z0: -84, z1: -10.6 } as const;

export interface XemBox { x0: number; x1: number; z0: number; z1: number; top: number }
/** What stops a walker: the hall's walls but for the doorways, its columns, and the towers but for the slot. */
export function xemSolids(): XemBox[] {
  const H = XEM_HALL, w = H.wall, out: XemBox[] = [];
  const run = (doors: readonly { x0: number; x1: number }[], z0: number, z1: number) => {
    let x: number = H.x0;
    for (const d of [...doors, { x0: H.x1, x1: H.x1 }]) { out.push({ x0: x, x1: d.x0, z0, z1, top: H.h }); x = d.x1; }
  };
  run(XEM_DOORS.sea, H.z0, H.z0 + w);
  run(XEM_DOORS.land, H.z1 - w, H.z1);
  for (const x of [H.x0, H.x1 - w]) for (const [z0, z1] of [[H.z0, XEM_DOORS.ends.z0], [XEM_DOORS.ends.z1, H.z1]]) out.push({ x0: x, x1: x + w, z0, z1, top: H.h });
  const B = XEM_BODY;
  for (const x of XEM_TOWERS) {
    // The rounded ends are three boxes each, from the wide middle to the narrow tip.
    for (const s of [-1, 1]) {
      const from = s < 0 ? XEM_PASS.z0 : XEM_PASS.z1, steps: [number, number][] = [[B.flat + 1.6, 1], [B.flat + 4, 0.84], [B.d - 0.7, 0.56]];
      for (const [to, k] of steps) { const z = B.z + s * to; out.push({ x0: x - B.w * k, x1: x + B.w * k, z0: Math.min(from, z), z1: Math.max(from, z), top: B.h }); }
    }
  }
  return out;
}
/** Is (x, z) under the hall's roof? */
export const inXemHall = (x: number, z: number): boolean => x > XEM_HALL.x0 && x < XEM_HALL.x1 && z > XEM_HALL.z0 && z < XEM_HALL.z1;
