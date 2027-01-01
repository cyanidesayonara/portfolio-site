/*
  Between the avenue and the Palau, after the ICGC map and aerial: Plaça del President Tarradellas with
  its strips of trees by the avenue and its pine grove, Carrer de Pau Claris up from the roundabout,
  the flats and gardens round Carrer de Joaquim Ruyra, Carrer de Josep Maria de Sagarra, and
  Avinguda d'Alfons XIII along the far side of it all. Carrer de Ponent runs on inland beside it.
  World coordinates, and free of Three.js so node --test can read them. Roadways: townRoadsGeom.ts and
  avenueGeom.ts; houses and paving: the layout data.
*/
interface Rect { x0: number; x1: number; z0: number; z1: number }
type Spot = readonly [number, number];
type Bench = readonly [number, number, number];

/** From the seaward pavement of the avenue to the far pavement of Avinguda d'Alfons XIII. */
export const TAR = { x0: 432, x1: 548, z0: 214, z1: 289 } as const;
/** Plaça del President Tarradellas, between the houses on Carrer de Ponent and Carrer de Pau Claris. */
export const TAR_SQUARE = { x0: 445, x1: 471, z0: 239, z1: 275 } as const;
/** Carrer de Ponent from the avenue up to Avinguda d'Alfons XIII, houses to houses. */
export const PONENT_DALT = { x0: 421.5, x1: 434, z0: 239, z1: 289 } as const;

/** Four strips of trees across the front of the square, with the way in from the crossing down the middle: middle x, z0..z1. */
export const TAR_STRIPS: readonly (Rect & { x: number })[] = [448.2, 452.4, 462.4, 466.6].map((x) => ({ x, x0: x - 0.7, x1: x + 0.7, z0: 246, z1: 256 }));
export const TAR_STRIP_TREES: readonly Spot[] = TAR_STRIPS.flatMap(({ x }) => [[x, 248.4], [x, 253.6]] as const);

/** Moves what #263 built on the avenue's other side as it stood, in the avenue's old frame, to one of the two groves. */
const west = (x: number, z: number): Spot => [x + 645.7, z + 151.8], east = (x: number, z: number): Spot => [x + 619.5, z + 130.8];
const rect = (at: typeof west, x0: number, x1: number, z0: number, z1: number): Rect => { const [a, c] = at(x0, z0), [b, d] = at(x1, z1); return { x0: a, x1: b, z0: c, z1: d }; };
/** Compacted-earth floors: the grove at the square's inland end, and the garden across Carrer de Pau Claris. */
export const TAR_PADS: readonly Rect[] = [rect(west, -199.5, -175, 109.6, 123.8), rect(east, -137.5, -108, 110.2, 128.4)];
/** Umbrella stone pines: [x, z, height]. */
export const TAR_PINES: readonly (readonly [number, number, number])[] = [
  ...([[-198.0, 114.2, 7.6], [-191.5, 111.8, 8.1], [-181.0, 111.5, 7.5], [-176.8, 117.2, 7.8], [-179.0, 120.2, 7.2]] as const).map(([x, z, h]) => [...west(x, z), h] as const),
  ...([[-135.5, 113.5, 7.5], [-125.0, 112.2, 8.0], [-113.5, 112.5, 7.6], [-110.5, 120.5, 7.9], [-114.0, 127.8, 7.3], [-121.5, 121.5, 7.7]] as const).map(([x, z, h]) => [...east(x, z), h] as const),
];
/** Index into TAR_PINES of the one with a limestone ring seat round it, and the seat's radius. */
export const TAR_SEAT_PINE = 1, TAR_SEAT_R = 1.45;
/** Stone chess table with four stools. */
export const TAR_TABLE: Spot = west(-186.5, 111.5);
export const TAR_FOUNTAIN: Spot = west(-174.6, 112);
export const TAR_PERGOLA: Rect = rect(east, -118.2, -112.2, 116.2, 119.4);
export const TAR_PICNIC: readonly Spot[] = [east(-132.5, 121.5), east(-117.5, 124.8)];
/** Low stone beds of rosemary and lavender, along z. */
export const TAR_BEDS: readonly Spot[] = [east(-136, 119), east(-108.6, 116.5)];
/** Long planters, along x. */
export const TAR_PLANTERS: readonly Spot[] = [west(-184, 121.5), east(-134, 125.5), east(-124, 125.5), [440.5, 212.2]];
export const TAR_HOOPS: readonly (readonly [number, number, number])[] = [[...east(-137.5, 129.5), 4]];
/** Benches: x, z, turn. One at turn 0 looks inland. */
export const TAR_BENCHES: readonly Bench[] = [
  [...west(-179, 114.2), Math.PI], [...west(-195.2, 111.2), 0], [...west(-195, 118), Math.PI],
  [...east(-115.2, 117), 0], [...east(-115.2, 118.6), Math.PI],
  [453.7, 251, Math.PI / 2], [461.1, 251, -Math.PI / 2], [446.4, 207.4, 0], [527.1, 268.5, Math.PI / 2],
];
/** Plane trees in curbs: in the grove, in the garden, by the dogs' pen and on the avenue's seaward pavement. */
export const TAR_PLANES: readonly Spot[] = [west(-188, 116.5), east(-128, 118), east(-130, 129.5), [500.2, 263.8], [500.4, 273.4], [436.8, 211.6], [447.4, 212.4]];
/** Street trees on Avinguda d'Alfons XIII and up Carrer de Ponent. */
export const TAR_STREET_TREES: readonly Spot[] = [...[437, 445, 465, 486, 494, 508, 522, 537.5, 545.5].map((x) => [x, 278.6] as const), ...[243.6, 254, 264.4].map((z) => [431.4, z] as const)];
export const PONENT_DALT_TREES: readonly Spot[] = [[423.8, 262], [423.8, 276.6]];

/** The sixth off-leash pen, after `pipica6` in the layout data, its bowl, and where Millie's human waits. */
export const TAR_PIPICA = { x0: 483, x1: 497, z0: 262, z1: 276, gateZ0: 266.5, gateZ1: 269.5 } as const;
export const TAR_BOWL = { x: 490, z: 264.5 } as const;
export const TAR_PEN_BENCH = { x: 501.3, z: 268 } as const;
export const inTarPipica = (x: number, z: number): boolean => x > TAR_PIPICA.x0 && x < TAR_PIPICA.x1 && z > TAR_PIPICA.z0 && z < TAR_PIPICA.z1;

/** Signs: the fingerpost by the crossing, and the way sign on the square's corner. */
export const TAR_FINGERPOST: Spot = [469.8, 241], TAR_SIGN: Spot = [448.6, 241.2];
/** Where the runaway skateboard lies, in the middle of the square. */
export const TAR_DECK: Spot = [457, 258.8];
export const TAR_LAMPS: readonly Spot[] = [
  [434.8, 207.2], [453.6, 207.2], [446.2, 243.6], [470.2, 244.4], [446.2, 259.4], [470.2, 259.4],
  [486.8, 243.4], [505, 240.2], [499.4, 261], [527.9, 259.6], [450, 278.6], [482.4, 278.6], [501, 278.6], [541.5, 278.6],
];
export const PONENT_DALT_LAMPS: readonly Spot[] = [[423.9, 269]];

/** Walks for the townspeople. */
export const TAR_PATHS: [number, number][][] = [
  [[443, 214.8], [457, 215], [457, 242], [457, 259], [456.8, 263.4], [455.4, 268.3], [456.5, 276.4], [457, 288], [456.5, 276.4], [455.4, 268.3], [456.8, 263.4], [457, 259], [457, 242], [457, 215]],
  [[436, 276.4], [456, 276.4], [472, 276.8], [483, 277], [504, 276.8], [526, 276.6], [546, 276.4], [526, 276.6], [504, 276.8], [483, 277], [472, 276.8], [456, 276.4]],
  [[422.5, 240], [422.5, 258], [422.5, 282], [422.5, 258]],
  [[527, 240], [527, 261.4], [512.5, 260.6], [502, 260.4], [512.5, 260.6], [527, 261.4]],
];

const M = 0.4;
/** Walkers come in from Rambla del Gorg over this line: the houses along its square end here, short of the avenue. */
export const INLAND_Z = 206;
/** As far as this counts: to the street along the motorway behind the Palau and its park (c31SideGeom.ts). Fences keep walkers to Carrer de Pau Claris. */
const END_Z = 337.2;
/** Is (x, z) on the avenue's seaward pavement or anywhere inland of it, as far as the park's fences? Carrer de Ponent counts from the avenue's inland pavement on. */
export const inInland = (x: number, z: number): boolean => (x > TAR.x0 - M && z > INLAND_Z && z <= END_Z) || (x > PONENT_DALT.x0 - M && x <= TAR.x0 && z >= PONENT_DALT.z0 && z < PONENT_DALT.z1 + 0.6);
/** Keep a walker there; houses and fences have solids of their own. */
export function clampInland(x: number, z: number): { x: number; z: number } {
  if (x < TAR.x0 && z >= PONENT_DALT.z0 && z < PONENT_DALT.z1 + 0.6) return { x: Math.max(PONENT_DALT.x0 + M, x), z: Math.min(PONENT_DALT.z1 - 0.2, z) };
  return { x: Math.max(TAR.x0, Math.min(TAR.x1 - 0.5, x)), z: Math.max(INLAND_Z, z) };
}
