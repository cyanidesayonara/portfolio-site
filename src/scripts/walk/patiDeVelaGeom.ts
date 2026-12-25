/*
  Walkable shapes for Plaça del Pati de Vela on the seafront strip (Santtu's walk-through note):
  the square between Pizzeria Vesuvi and Antiga Fàbrica, a dog park on a sloped lawn there and
  another on the Rambla side, and between them Pont Vermell, the red footbridge of 1912 over
  the railway, with two stairs at each end going down either way along the tracks. Pure numbers, no Three.js, so node --test
  can check the heights.
*/

/** Promenade, street and Rambla level (level.ts GROUND_Y). */
export const PATI_GROUND_Y = 0.12;
/** The square, between the pizzeria's block (to x 211) and Antiga Fàbrica (from x 237.5). */
export const PATI = { x0: 211, x1: 237.4, z0: -10, z1: -4 };
/**
 * A dog park (Santtu's note): a wedge of grass, level with the paving at its front (z0) and rising
 * toward its walls. The 2025 aerial photo (ICGC) shows one on each side of the bridge, triangles
 * about as long as the bridge's own stairs with a stepped long side, so each column here (`ends`,
 * its back edge) is a step shorter than the last. How high they are and which way they slope is a
 * guess.
 */
export type DogPark = { x0: number; z0: number; step: number; depth: number; rise: number; ends: readonly number[] };
/** On the square, its high back toward the street. */
export const PATI_LAWN: DogPark = { x0: 211.6, z0: -9.8, step: 2.9, depth: 5.35, rise: 1.1, ends: [-4.45, -4.45, -5.4, -6.3, -7.2, -8] };
/** On the Rambla, its high back toward the buildings. */
export const RAMBLA_LAWN: DogPark = { x0: 215.8, z0: 22.2, step: 3.2, depth: 8, rise: 1.2, ends: [30.2, 28.9, 27.6, 26.4, 25.2, 24.2] };
export const DOG_PARKS: readonly DogPark[] = [PATI_LAWN, RAMBLA_LAWN];
/** A lawn's columns, [x0, x1, back edge]. */
export const lawnColumns = (l: DogPark) => l.ends.map((z1, i) => [l.x0 + i * l.step, l.x0 + (i + 1) * l.step, z1] as const);
export const lawnY = (l: DogPark, z: number) => PATI_GROUND_Y + Math.max(0, Math.min(1, (z - l.z0) / l.depth)) * l.rise;
const onLawn = (l: DogPark, x: number, z: number) => {
  const i = Math.floor((x - l.x0) / l.step);
  return z >= l.z0 && i >= 0 && i < l.ends.length && z <= l.ends[i];
};
/** The bronze statue on its tall plinth, in front of the stair. */
export const PATI_STATUE = { x: 233.4, z: -8.0, plinth: 3.2 };
/** Pont Vermell's walkable deck, low over the trains like the real one (the wire is at RAILWAY_WIRE). */
export const PATI_BRIDGE = { x0: 226.25, x1: 228.15, z0: 2.02, z1: 15.98, y: PATI_GROUND_Y + 5.2 };
/** Height of the contact wire over the ground: it has to pass under the bridge. */
export const RAILWAY_WIRE = 4.85;
const CX = (PATI_BRIDGE.x0 + PATI_BRIDGE.x1) / 2;
/** A flight along the tracks: up from its foot, a landing half way, and on up to `top`, level from there to the deck. */
const FLIGHT = { top: 1.2, run: 4.05, landing: 1.0 };
const REACH = FLIGHT.top + FLIGHT.run * 2 + FLIGHT.landing;
export type PatiStair = { x0: number; x1: number; z0: number; z1: number; /** The foot, and which way is up (+1 toward +x). */ foot: number; up: 1 | -1; end: 0 | 1 };
const flights = (z0: number, z1: number, end: 0 | 1): PatiStair[] => [
  { x0: CX - REACH, x1: PATI_BRIDGE.x0, z0, z1, foot: CX - REACH, up: 1, end },
  { x0: PATI_BRIDGE.x1, x1: CX + REACH, z0, z1, foot: CX + REACH, up: -1, end },
];
/** Four stairs, two at each end going down either way along the tracks: beside the street, and on the Rambla. */
export const PATI_STAIRS: readonly PatiStair[] = [...flights(2.02, 3.42, 0), ...flights(14.58, 15.98, 1)];
/** Where the bridge crosses the fences and tracks (their colliders are lowered here). */
export const PATI_CROSSING = { x0: PATI_BRIDGE.x0 - 0.2, x1: PATI_BRIDGE.x1 + 0.2 };

const inRect = (r: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) =>
  x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

/** Height along a stair: how far x is from the foot, less the level landing half way. */
export const stairY = (s: PatiStair, x: number) => {
  const d = (x - s.foot) * s.up, { run, landing } = FLIGHT;
  const climbed = d < run ? d : d < run + landing ? run : d - landing;
  return PATI_GROUND_Y + Math.max(0, Math.min(1, climbed / (run * 2))) * (PATI_BRIDGE.y - PATI_GROUND_Y);
};
/** Where the profile of a stair bends, from the foot to the deck: distances from the bridge's middle and heights over the ground. */
export const PATI_PROFILE: readonly (readonly [number, number])[] = [
  [REACH, 0], [REACH - FLIGHT.run, 2.6], [FLIGHT.top + FLIGHT.run, 2.6], [FLIGHT.top, 5.2],
];

/**
 * The floor here for someone at height y, or null where Plaça del Pati de Vela adds nothing.
 * The deck and the stairs only carry someone already near their height, so walkers under the
 * bridge (on the footpath, the street or the Rambla) stay on the ground.
 */
export function patiFloor(x: number, z: number, y: number): number | null {
  if (inRect(PATI_BRIDGE, x, z) && y > PATI_BRIDGE.y - 0.9) return PATI_BRIDGE.y;
  for (const s of PATI_STAIRS) {
    if (!inRect(s, x, z)) continue;
    const sy = stairY(s, x);
    if (y > sy - 0.9) return sy;
  }
  for (const l of DOG_PARKS) if (onLawn(l, x, z)) return lawnY(l, z);
  return null;
}

/** True on the bridge or its stairs (at their height), where the railway's bounds do not apply. */
export function onPatiSteel(x: number, z: number, y: number): boolean {
  if (inRect(PATI_BRIDGE, x, z) && y > PATI_BRIDGE.y - 0.9) return true;
  return PATI_STAIRS.some((s) => inRect(s, x, z) && y > stairY(s, x) - 0.9 && stairY(s, x) > PATI_GROUND_Y + 0.3);
}

/** True on the iron span itself, for the footstep sound: the stairs are masonry. */
export const onPatiSpan = (x: number, z: number, y: number) =>
  inRect(PATI_BRIDGE, x, z) && z > PATI_STAIRS[0].z1 && z < PATI_STAIRS[2].z0 && y > PATI_BRIDGE.y - 0.9;

type Body = { x: number; y: number; z: number };
const stairZ = (s: PatiStair) => (s.z0 + s.z1) / 2;
const onStairAt = (s: PatiStair, p: Body) => inRect(s, p.x, p.z) && p.y > stairY(s, p.x) - 0.9;
const onDeckAt = (p: Body) => inRect(PATI_BRIDGE, p.x, p.z) && p.y > PATI_BRIDGE.y - 0.9;
const footDist = (s: PatiStair, p: Body) => Math.hypot(p.x - s.foot, p.z - stairZ(s));
const nearestStair = (p: Body) => PATI_STAIRS.reduce((a, b) => (footDist(b, p) < footDist(a, p) ? b : a));
/** Where on the deck a stair joins it, and just past its foot on the ground. */
const junction = (s: PatiStair) => ({ x: CX, z: stairZ(s) });
const pastFoot = (s: PatiStair) => ({ x: s.foot - 0.6 * s.up, z: stairZ(s) });

/**
 * Where the human should walk next to follow Millie across the footbridge, or null to head
 * straight for her. The human otherwise aims directly at the dog, and on the bridge that line
 * cuts the corner between a stair and the deck and runs into the walls; this keeps them on the
 * stairs' and the deck's centerlines through the turns.
 */
export function patiWaypoint(human: Body, dog: Body): { x: number; z: number } | null {
  const hs = PATI_STAIRS.find((s) => onStairAt(s, human)), ds = PATI_STAIRS.find((s) => onStairAt(s, dog));
  const hDeck = onDeckAt(human), dDeck = onDeckAt(dog);
  if (!hs && !hDeck && !ds && !dDeck) return null;
  // The stair Millie is on, or (if she is on the ground) the one whose foot is nearest her.
  const dogStair = ds ?? (dDeck ? null : nearestStair(dog));
  if (hs) {
    if (ds === hs) return null;
    // Millie went back down this stair, or down the other one at this end before the human was
    // half way up: down it. Otherwise climb on and step out onto the deck.
    const down = !ds && dogStair && (dogStair === hs || (dogStair.end === hs.end && human.y < PATI_GROUND_Y + 2.5));
    return down ? pastFoot(hs) : junction(hs);
  }
  if (hDeck) {
    if (!dogStair) return null;
    // Walk the deck to that stair's top, then turn onto it and head down its middle.
    const j = junction(dogStair);
    return Math.abs(human.z - j.z) > 0.35 ? j : pastFoot(dogStair);
  }
  // On the ground with Millie up on the bridge: round to the foot of her stair, or of the nearest.
  const s = ds && footDist(ds, human) <= 12 ? ds : nearestStair(human);
  const along = (human.x - s.foot) * s.up;
  if (Math.abs(human.z - stairZ(s)) < 0.45 && along > -1.2 && along < REACH) return junction(s);
  return footDist(s, human) > 12 ? null : pastFoot(s);
}
