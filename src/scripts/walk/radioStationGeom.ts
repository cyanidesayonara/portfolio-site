/*
  Where things are in dopepod's studio, from the middle of the booth's front (boothHouses.ts).
  No three.js here, so the tests can read it.
*/
export const RADIO_STATION = {
  /** The studio window. */
  window: { x0: -3.1, x1: 1.6, y0: 0.74, y1: 3.0 },
  /** The live wall screen, low enough that the street camera, looking down through the window, sees its top edge. */
  screen: { x: -0.75, y: 1.72, z: -2.94, w: 2.5, h: 1.5625 },
  desk: { x: -0.75, z: -1.32, w: 3.0, d: 1.0, y: 0.96 },
  /** Where the hosts sit, and how far each is turned from the street toward the other. */
  hosts: [{ x: -2.05, z: -2.1, turn: 0.55 }, { x: 0.55, z: -2.1, turn: -0.55 }],
  /** The two round loudspeakers on the front. */
  speakers: { x: [-4.05, 4.15], y: 1.95, r: 0.6 },
  door: 2.72,
} as const;
