/*
  Pure dimensions and interior anchors for the dopepod radio station on La Rambla.
  Zero Three.js or DOM imports so layout tests can validate clearances directly.
*/
export const RADIO_STATION = {
  width: 7.2,
  depth: 4.2,
  height: 3.65,
  canopy: 0.92,
  /** Studio window horizontal center in local x (left/center of the front face). */
  windowX: -0.9,
  /** Where the hosts sit, and how far each is turned from the street toward the other. */
  hosts: [{ x: -2.15, z: -2.08, turn: 0.55 }, { x: 0.35, z: -2.08, turn: -0.55 }],
  /** Live dopepod wall screen position and size in local coordinates. Low enough that the
   *  street camera, looking down through the window, sees its top edge under the window head. */
  screen: { x: -0.9, y: 1.68, z: -2.6, w: 2.4, h: 1.5 },
} as const;
