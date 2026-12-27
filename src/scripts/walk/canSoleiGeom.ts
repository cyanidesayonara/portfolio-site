/*
  Pure geometry for the Montgat side behind Sant Pau i Prim (district `cansolei`, roadmap
  Phase D): the passage that carries Carrer de Sant Pau on north through the last block,
  Avinguda del President Companys, and Parc de Can Solei i Ca l'Arnús beyond it. Free of
  Three.js so node --test can exercise it.
*/
import { clampCasagemes } from './casagemesGeom.ts';
import { EDGE_STREET, LAYRET_WEST } from './townRoadsGeom.ts';

/** Carrer de Sant Pau's continuation through the top block of Sant Pau i Prim. */
export const CS_PASSAGE = { x0: -126, x1: -118, z0: 126, z1: 172 } as const;
/** Carrer de Prim's own stretch beside it. */
export const PRIM_PASSAGE = { x0: -170, x1: -162, z0: 126, z1: 172 } as const;
const PASSAGES = [CS_PASSAGE, PRIM_PASSAGE] as const;
/** Avinguda del President Companys (road and sidewalks). */
export const CS_AVENUE = { x0: -228, x1: -110, z0: 172, z1: 182 } as const;
/** The park, from the avenue's far sidewalk back to the C-31's verge. */
export const CS_PARK = { x0: -228, x1: -110, z0: 182, z1: 254 } as const;
/*
  The park's layout follows the ICGC 2025 aerial photo, turned to the walk's axes and squeezed to
  fit: the lake with its castle at the inland end on the Barcelona side (+x), the Torre Arnús on
  the Montgat side (-x), Can Solei beside an open sandy square, and two avenues of plane trees
  that meet in a T. The buildings are shaped from photos.
*/
interface Rect { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }

/** The lake: an uneven oval, given by where its shores are at each z. */
export const CS_LAKE = { x: -146, z: 237.2, rx: 12, rz: 11.6 } as const;
export function csLakeSpan(z: number): [number, number] | null {
  const t = (z - CS_LAKE.z) / CS_LAKE.rz;
  if (Math.abs(t) >= 1) return null;
  const half = CS_LAKE.rx * Math.sqrt(1 - t * t) * (1 + 0.1 * Math.sin(t * 4.2 + 0.6)), mid = CS_LAKE.x + 1.6 * Math.sin(t * 2.6);
  return [mid - half, mid + half];
}
/** The shore as a closed ring of points, up the -x side and back down the +x side. */
export function csLakeOutline(n = 30): [number, number][] {
  const left: [number, number][] = [], right: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const z = CS_LAKE.z - CS_LAKE.rz * 0.9995 * Math.cos((i / n) * Math.PI), s = csLakeSpan(z)!;
    left.push([s[0], z]);
    right.push([s[1], z]);
  }
  return [...left, ...right.reverse()];
}
/** The iron footbridge over the lake's near end: a flat deck at path level, from shore to shore. */
export const CS_BRIDGE = (() => {
  const z0 = 226.9, z1 = 229.3, a = csLakeSpan(z0)!, b = csLakeSpan(z1)!;
  return { x0: Math.min(a[0], b[0]) - 0.5, x1: Math.max(a[1], b[1]) + 0.5, z0, z1 };
})();
/** What keeps walkers out of the water: strips that follow the shore, open where the bridge crosses. */
export function csLakeBoxes(margin = 0.4): Rect[] {
  const out: Rect[] = [];
  for (const [a, b] of [[CS_LAKE.z - CS_LAKE.rz, CS_BRIDGE.z0], [CS_BRIDGE.z1, CS_LAKE.z + CS_LAKE.rz]]) {
    const n = Math.ceil(b - a);
    for (let i = 0; i < n; i++) {
      const z0 = a + ((b - a) * i) / n, z1 = a + ((b - a) * (i + 1)) / n;
      const spans = [z0, (z0 + z1) / 2, z1].map(csLakeSpan).filter((s): s is [number, number] => !!s);
      out.push({ x0: Math.min(...spans.map((s) => s[0])) - margin, x1: Math.max(...spans.map((s) => s[1])) + margin, z0, z1 });
    }
  }
  return out;
}

/** The castle in the lake: the middle of its square tower, and half its side. */
export const CS_CASTLE = { x: -140.5, z: 240.2, half: 2.7 } as const;
/** The rockwork with the grotto and the cascade, on the inland shore. */
export const CS_GROTTO: Rect = { x0: -150.6, x1: -140.2, z0: 248.6, z1: 253.6 };
export const CS_TORRE: Rect = { x0: -212, x1: -198, z0: 230, z1: 244 };
export const CS_MASIA: Rect = { x0: -172, x1: -154, z0: 190, z1: 204 };
export const CS_CLOCK = { x: -189, z: 242, half: 1.75 } as const;
/** The brick water tower between the lake and the Torre Arnús: its middle, and the radius to its corners. */
export const CS_WATER_TOWER = { x: -169.5, z: 246.6, r: 2.3 } as const;
export const CS_BANDSTAND = { x: -180, z: 235.4, r: 2.3 } as const;
export const CS_PLAYGROUND: Rect = { x0: -190, x1: -180, z0: 191, z1: 201 };
/** The open sandy square beside Can Solei, and its two round palm beds. */
export const CS_SQUARE: Rect = { x0: -151, x1: -130, z0: 188, z1: 206.6 };
export const CS_ROUND_BEDS: readonly [number, number][] = [[-145, 193.6], [-137.2, 201]];
export const CS_ROUND_BED_R = 1.7;
/** The low wall with bougainvillea along the square's inland side. */
export const CS_WALL: Rect = { x0: -151, x1: -135.5, z0: 206.8, z1: 207.2 };

/** Compacted-earth paths. */
export const CS_PATHS: readonly Rect[] = [
  { x0: -126, x1: -118, z0: 182, z1: 229.7 },
  { x0: -216, x1: -114, z0: 211, z1: 217 },
  { x0: -204, x1: -196, z0: 186.2, z1: 221 },
  { x0: -204, x1: -126, z0: 186.2, z1: 188.8 },
  { x0: -216, x1: -194, z0: 221, z1: 229.7 },
  { x0: -194, x1: CS_BRIDGE.x0 + 0.3, z0: 226.5, z1: 229.7 },
  { x0: CS_BRIDGE.x1 - 0.3, x1: -126, z0: 226.5, z1: 229.7 },
  { x0: -131.2, x1: -128.6, z0: 229.7, z1: 241.8 },
  { x0: -181.2, x1: -178.8, z0: 229.7, z1: 233.4 },
];

/**
  Plane trees: both avenues, the street side and the lake's shore. Nothing small stands past
  x -216, where the bake's 36 m grid would start another column of draw calls for it.
*/
export const CS_PLANES: readonly [number, number][] = [
  ...[194, 200.8, 207.6].flatMap((z): [number, number][] => [[-128.4, z], [-115.4, z]]), [-115.4, 187.2], [-128.4, 184.4],
  ...[-136, -145.5, -155, -164.5, -174, -183.5, -212].map((x): [number, number] => [x, 219]),
  ...[-140.5, -150, -159.5, -169, -178.5, -188, -208.5].map((x): [number, number] => [x, 209]),
  ...[-207.5, -190, -176, -149].map((x): [number, number] => [x, 184.4]),
  [-163, 235], [-160.5, 247.5], [-126.5, 246], [-177, 243],
];
export const CS_PALMS: readonly [number, number][] = [[-161, 240.8], [-136.4, 250.4], [-155.4, 250.6], [-214.4, 246], [-194.5, 233]];
/** Benches: position and the way they face. */
export const CS_BENCHES: readonly [number, number, number][] = [
  [-128.2, 190.6, Math.PI / 2], [-128.2, 204.2, Math.PI / 2], [-134.5, 225.8, 0], [-162, 225.8, 0], [-175.5, 234.6, -Math.PI / 2], [-206, 206, Math.PI / 2],
];
export const CS_LAMPS: readonly [number, number][] = [[-117, 190.6], [-117, 204.2], [-117, 224], [-131.9, 233], [-169.2, 218.2], [-195.2, 219], [-168, 230.6], [-205, 190]];
export const CS_TABLES: readonly [number, number][] = [[-213, 196], [-212, 203.5], [-176, 223.4], [-184, 248.6]];
export const CS_FLOWER_BEDS: readonly [number, number][] = [[-137.5, 223], [-168, 223.6], [-188.6, 233.6]];

const M = 0.4;

/** The passage that x is in, or whose walls it brushes. */
const nearPassage = (x: number) => PASSAGES.find((p) => x > p.x0 - 1 && x < p.x1 + 1);
/** Between the two walls of the street at the edge of town, which comes out on the avenue as well. */
const onEdgeStreet = (x: number) => x > EDGE_STREET.x0 + M - 0.01 && x < EDGE_STREET.x1 - M + 0.01;

/**
  In the avenue or the park (the walkable area north of Sant Pau i Prim)? A step over the
  avenue's near edge still counts, so it is undone there and not by the old streets' limits.
*/
export const inCanSolei = (x: number, z: number) => x < CS_PARK.x1 && x > CS_PARK.x0 - 2 && z < CS_PARK.z1 + 2
  && z > CS_AVENUE.z0 - (nearPassage(x) ? M : 2);

/** Keep a walker in the avenue or the park. */
export function clampCanSolei(x: number, z: number): { x: number; z: number } {
  return {
    x: Math.max(CS_PARK.x0 + M, Math.min(CS_PARK.x1 - M, x)),
    z: Math.max(CS_AVENUE.z0 - (onEdgeStreet(x) ? 1 : M), Math.min(CS_PARK.z1 - M, z)),
  };
}

/** Within Carrer de Sant Pau's or Carrer de Prim's line, where a walker may go on north past the old streets' end. */
export const inSantPauPassage = (x: number) => PASSAGES.some((p) => x > p.x0 + M && x < p.x1 - M);

/**
  Keep a walker in the old streets of Sant Pau i Prim, whose streets end at `endZ`, or in the
  passage that runs on from there, or on the square in Casagemes. A step into the passage's wall is undone sideways.
*/
export function clampSantPau(x: number, z: number, minX: number, endZ: number): { x: number; z: number } {
  const p = nearPassage(x), out = p === CS_PASSAGE && z > LAYRET_WEST.z0 + M && z < LAYRET_WEST.z1 - M;
  if (z > endZ + 0.4 && p) return { x: Math.max(p.x0 + M, out ? x : Math.min(p.x1 - M, x)), z: Math.min(z, p.z1) };
  const square = clampCasagemes(x, z);
  if (square) return square;
  return { x: Math.max(minX, x), z: Math.min(z, inSantPauPassage(x) ? CS_PASSAGE.z1 : endZ) };
}
