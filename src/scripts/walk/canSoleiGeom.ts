/*
  Pure geometry for the Montgat side behind Sant Pau i Prim (district `cansolei`, roadmap
  Phase D): the passage that carries Carrer de Sant Pau on north through the last block,
  Carrer de Sant Bru, and Parc de Can Solei i Ca l'Arnús beyond it. Free of
  Three.js so node --test can exercise it.
*/
import { SIDE_X0 } from './c31Geom.ts';
import { CAN_MERCADER, GAVINES } from './montgatSideGeom.ts';
import { EDGE_STREET, LAYRET_WEST } from './townRoadsGeom.ts';

/** Carrer de Sant Pau's continuation through the top block of Sant Pau i Prim. */
export const CS_PASSAGE = { x0: -126, x1: -118, z0: 126, z1: 172 } as const;
/** Carrer de Prim's own stretch beside it. */
export const PRIM_PASSAGE = { x0: -170, x1: -162, z0: 126, z1: 172 } as const;
const PASSAGES = [CS_PASSAGE, PRIM_PASSAGE] as const;
/** Carrer de Sant Bru, road and sidewalks, in front of the park. It runs on past it as far as the hill (montgatSideGeom.ts). */
export const CS_AVENUE = { x0: -336, x1: -218, z0: 172, z1: 182 } as const;
/** The park, from the street's far sidewalk back to the C-31's verge. */
export const CS_PARK = { x0: -336, x1: -218, z0: 182, z1: 254 } as const;
/*
  The park's layout follows the ICGC 2025 aerial photo, turned to the walk's axes and squeezed to
  fit: the lake with its castle at the inland end on the Barcelona side (+x), the Torre Arnús on
  the Montgat side (-x), Can Solei beside an open sandy square, and two avenues of plane trees
  that meet in a T. The buildings are shaped from photos.
*/
interface Rect { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }

/** The lake: an uneven oval, given by where its shores are at each z. */
export const CS_LAKE = { x: -254, z: 237.2, rx: 12, rz: 11.6 } as const;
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
export const CS_CASTLE = { x: -248.5, z: 240.2, half: 2.7 } as const;
/** The rockwork with the grotto and the cascade, on the inland shore. */
export const CS_GROTTO: Rect = { x0: -258.6, x1: -248.2, z0: 248.6, z1: 253.6 };
export const CS_TORRE: Rect = { x0: -320, x1: -306, z0: 230, z1: 244 };
export const CS_MASIA: Rect = { x0: -280, x1: -262, z0: 190, z1: 204 };
export const CS_CLOCK = { x: -297, z: 242, half: 1.75 } as const;
/** The brick water tower between the lake and the Torre Arnús: its middle, and the radius to its corners. */
export const CS_WATER_TOWER = { x: -277.5, z: 246.6, r: 2.3 } as const;
export const CS_BANDSTAND = { x: -288, z: 235.4, r: 2.3 } as const;
export const CS_PLAYGROUND: Rect = { x0: -298, x1: -288, z0: 191, z1: 201 };
/** The open sandy square beside Can Solei, and its two round palm beds. */
export const CS_SQUARE: Rect = { x0: -259, x1: -238, z0: 188, z1: 206.6 };
export const CS_ROUND_BEDS: readonly [number, number][] = [[-253, 193.6], [-245.2, 201]];
export const CS_ROUND_BED_R = 1.7;
/** The low wall with bougainvillea along the square's inland side. */
export const CS_WALL: Rect = { x0: -259, x1: -243.5, z0: 206.8, z1: 207.2 };

/** Compacted-earth paths. */
export const CS_PATHS: readonly Rect[] = [
  { x0: -234, x1: -226, z0: 182, z1: 229.7 },
  { x0: -324, x1: -218, z0: 211, z1: 217 },
  { x0: -312, x1: -304, z0: 186.2, z1: 221 },
  { x0: -312, x1: -234, z0: 186.2, z1: 188.8 },
  { x0: -324, x1: -302, z0: 221, z1: 229.7 },
  { x0: -302, x1: CS_BRIDGE.x0 + 0.3, z0: 226.5, z1: 229.7 },
  { x0: CS_BRIDGE.x1 - 0.3, x1: -234, z0: 226.5, z1: 229.7 },
  { x0: -239.2, x1: -236.6, z0: 229.7, z1: 241.8 },
  { x0: -289.2, x1: -286.8, z0: 229.7, z1: 233.4 },
];

/**
  Plane trees: both avenues, the street side and the lake's shore. Nothing small stands past
  x -324, where the bake's 36 m grid would start another column of draw calls for it.
*/
export const CS_PLANES: readonly [number, number][] = [
  ...[194, 200.8, 207.6].flatMap((z): [number, number][] => [[-236.4, z], [-223.4, z]]), [-223.4, 187.2], [-236.4, 184.4],
  ...[-244, -253.5, -263, -272.5, -282, -291.5, -320].map((x): [number, number] => [x, 219]),
  ...[-248.5, -258, -267.5, -277, -286.5, -296, -316.5].map((x): [number, number] => [x, 209]),
  ...[-315.5, -298, -284, -257].map((x): [number, number] => [x, 184.4]),
  [-271, 235], [-268.5, 247.5], [-234.5, 246], [-285, 243],
];
export const CS_PALMS: readonly [number, number][] = [[-269, 240.8], [-244.4, 250.4], [-263.4, 250.6], [-322.4, 246], [-302.5, 233]];
/** Benches: position and the way they face. */
export const CS_BENCHES: readonly [number, number, number][] = [
  [-236.2, 190.6, Math.PI / 2], [-236.2, 204.2, Math.PI / 2], [-242.5, 225.8, 0], [-270, 225.8, 0], [-283.5, 234.6, -Math.PI / 2], [-314, 206, Math.PI / 2],
];
export const CS_LAMPS: readonly [number, number][] = [[-225, 190.6], [-225, 204.2], [-225, 224], [-239.9, 233], [-277.2, 218.2], [-303.2, 219], [-276, 230.6], [-313, 190]];
export const CS_TABLES: readonly [number, number][] = [[-321, 196], [-320, 203.5], [-284, 223.4], [-292, 248.6]];
export const CS_FLOWER_BEDS: readonly [number, number][] = [[-245.5, 223], [-276, 223.6], [-296.6, 233.6]];

const M = 0.4;

/** The passage that x is in, or whose walls it brushes. */
const nearPassage = (x: number) => PASSAGES.find((p) => x > p.x0 - 1 && x < p.x1 + 1);
/** From the street at the edge of town to Can Mercader, where the streets and squares between the houses come out on Carrer de Sant Bru. */
const onOpenSide = (x: number) => x > EDGE_STREET.x0 + M - 0.01 && x < CAN_MERCADER.x1 - M + 0.01;
/** Where Dalt de la Vila's wall ends the streets beside the park. */
const HILL_WALL = GAVINES.x1;
/** Avinguda del President Companys goes on inland past the park's line, toward the motorway (c31SideGeom.ts). */
const onCompanys = (x: number) => x >= SIDE_X0 + M + 0.3 && x <= HILL_WALL - M;

/**
  In Carrer de Sant Bru, the park, or the streets beside it (all that is inland of Sant Pau i Prim)? A step over the
  street's near edge still counts, so it is undone there and not by the old streets' limits.
*/
export const inCanSolei = (x: number, z: number) => x < HILL_WALL && x > CS_PARK.x0 - 2 && z < CS_PARK.z1 + 2
  && z > CS_AVENUE.z0 - (nearPassage(x) || onOpenSide(x) ? M : 2);

/** Keep a walker there. */
export function clampCanSolei(x: number, z: number): { x: number; z: number } {
  return {
    x: Math.max(CS_PARK.x0 + M, Math.min(HILL_WALL - M, x)),
    z: Math.max(CS_AVENUE.z0 - (onOpenSide(x) ? 1 : M), onCompanys(x) ? z : Math.min(CS_PARK.z1 - M, z)),
  };
}

/** Within Carrer de Sant Pau's or Carrer de Prim's line, where a walker may go on north past the old streets' end. */
export const inSantPauPassage = (x: number) => PASSAGES.some((p) => x > p.x0 + M && x < p.x1 - M);

/**
  Keep a walker in the old streets of Sant Pau i Prim, whose streets end at `endZ`, or in the
  passage that runs on from there. A step into the passage's wall is undone sideways.
*/
export function clampSantPau(x: number, z: number, minX: number, endZ: number): { x: number; z: number } {
  const p = nearPassage(x), out = p === CS_PASSAGE && z > LAYRET_WEST.z0 + M && z < LAYRET_WEST.z1 - M;
  if (z > endZ + 0.4 && p) return { x: Math.max(p.x0 + M, out ? x : Math.min(p.x1 - M, x)), z: Math.min(z, p.z1) };
  return { x: Math.max(minX, x), z: Math.min(z, inSantPauPassage(x) ? CS_PASSAGE.z1 : endZ) };
}
