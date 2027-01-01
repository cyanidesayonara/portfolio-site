/*
  Portable town layout loader and procedural district builders (Phase 2).
  JSON layout files (data/*.json) are the single source of truth for district
  bounds, zones, streets, building blocks, pavilions, landmarks and POIs,
  shared by the 3D builders, colliders, stand-ins and minimap.
*/
import { emitStreetFront, frontParapet, frontsOf, type StreetFront } from './carrerMar';
import * as THREE from 'three';
import seafrontRaw from './data/seafront.json';
import { M } from './models';
import { vcMaterial } from './bake';
import { makeFarBlocks } from './farBlocks';
import { DirectBuilder } from './meshbuilder';
import type { BoxCollider } from './level';
import { corniceSpan, REVEAL_DEPTH, revealQuads } from './facadeTrim';
import { patchSlats, terratMaterial } from './facadeShaders';
import { emitGroundBay, emitWallAdvert, noBack } from './shopfronts';
import { SIGN_LIST, NOTICES, spotHash, type Trade } from './shopTrades';
import { MURALS, MURAL_H, MURAL_W, PIECES, blockTop, eggAt, sideWalls, standing, windowY } from './sideWalls';
import { underMural } from './muralsGeom';
import { emitArt } from './streetArt';
import { rng } from './textures';
import type { OccluderBlock } from './occlusion';
import { emitClutter, emitWashing } from './clutter';
import { emitFronts } from './fronts';
import { balconyFlagGeo, balconyFlagMat } from './flags';

export type Face = '+x' | '-x' | '+z' | '-z';
export type FacadeStyle = 'catalan' | 'rambla' | 'industrial';

export interface BoundsData {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface ZoneDef {
  id: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  mapColor: string;
  /** A ring (annulus) inscribed in the rectangle instead of the rectangle itself, with this inner radius. */
  shape?: 'ring';
  rIn?: number;
}

export interface StreetDef {
  id: string;
  name: string;
  width: number;
  surface: string;
  /** The avenue: pavements either side of its roadway (avenue.ts). */
  road?: boolean;
  points: [number, number][];
}

export interface BlockDef {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  floors: number;
  baseY?: number;
  color: string;
  roofColor: string;
  shutterColor: string;
  facadeStyle: FacadeStyle;
  faces: Face[];
  groundFloor: boolean;
  /**
    Ranges along a face (x for ±z faces, z for ±x faces) where the generated ground
    floor is left plain so a hand-built shop front can go there instead.
  */
  groundFloorSkip?: [number, number][];
  /** Optional list of faces `groundFloorSkip` applies to (defaults to all faces). */
  groundFloorSkipFaces?: Face[];
  /** Like `groundFloorSkip`, for one face: nothing is built there (a mural covers the wall). */
  mural?: { face: Face; range: [number, number] };
  /**
    A hand-built landmark stands here instead (the town hall), solid up to this many meters: only
    the collider, the side walls' windows and the far stand-in are made from the block.
  */
  landmark?: number;
  /** The landmark's front corner is rounded: whoever builds it adds its colliders too. */
  round?: boolean;
  /**
    What really stands on this block's ground: smaller houses, landmarks, a gap for a square. The block
    itself still runs through the generator unseen, so the shared random numbers stay as they were.
    A landmark may reach over into the next block's ground when that one gives way too.
  */
  instead?: BlockDef[];
  /** Added after the others: it draws its own random numbers, so theirs stay as they were. */
  own?: boolean;
  /** Hand-placed signs: the bays behind one sell that trade and get no board of their own. */
  shops?: { face: Face; at: number; trade: Trade }[];
  /** Faces drawn as a Carrer del Mar house instead of by the general rules (carrerMar.ts): one, or two on a corner. */
  front?: StreetFront | StreetFront[];
}

export interface PavilionDef {
  id: string;
  title: string;
  sub: string;
  href: string;
  color: string;
  x: number;
  w: number;
  z0: number;
  z1: number;
  dark?: boolean;
}

export interface LandmarkDef {
  id: string;
  label: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  height: number;
  baseY?: number;
  alwaysVisible?: boolean;
  color: string;
  roofColor: string;
}

export interface PoiDef {
  id: string;
  kind: string;
  label: string;
  x: number;
  z: number;
  color: string;
}

export interface DistrictData {
  id: string;
  label: string;
  bounds: BoundsData;
  streets: StreetDef[];
  blocks: BlockDef[];
  pavilions: PavilionDef[];
  landmarks: LandmarkDef[];
  pois: PoiDef[];
}

export interface TownLayout {
  version: number;
  units: string;
  mapBounds: BoundsData;
  swim: { x0: number; x1: number; z: number; shoreZ: number };
  pipica: { x0: number; x1: number; z0: number; z1: number; gateZ0: number; gateZ1: number };
  pipica3: { x0: number; x1: number; z0: number; z1: number; gateZ0: number; gateZ1: number };
  pipica5?: { x0: number; x1: number; z0: number; z1: number; gateZ0: number; gateZ1: number };
  pipica6?: { x0: number; x1: number; z0: number; z1: number; gateZ0: number; gateZ1: number };
  pipica7?: { x0: number; x1: number; z0: number; z1: number; gateZ0: number; gateZ1: number };
  /**
   * The old pier (Pont del Petroli): an apron from the boardwalk (z = apron) narrowing to the gate
   * at root, the deck rising to high by rise and running out to end, then the ring platform.
   */
  pier: {
    x0: number; x1: number; apron: number; root: number; rise: number; end: number; high: number;
    ring: { cz: number; rOut: number; rIn: number };
  };
  ramps: number[];
  tracks: number[];
  /** The metro entrance: an open stairwell on the Rambla going down toward +x from its head at x0. */
  /** Metro entrances, first the one the 2D street's metro links to. */
  metros: (MetroDef & { id: string; label: string })[];
  zones: ZoneDef[];
  districts: DistrictData[];
}

export interface MetroDef { x0: number; x1: number; z0: number; z1: number; depth: number; line: string; lineColor: string }

export const SEAFRONT_LAYOUT = seafrontRaw as unknown as TownLayout;

export const parseHex = (hex: string) => parseInt(hex.replace('#', ''), 16);

export interface InstanceSink {
  add(
    key: string,
    geo: THREE.BufferGeometry | (() => THREE.BufferGeometry),
    mat: THREE.Material | (() => THREE.Material),
    m: THREE.Matrix4,
    cast?: boolean,
  ): void;
}

export interface BlockBuildCtx {
  groundY: number;
  builder: DirectBuilder;
  wallMat: THREE.MeshStandardMaterial;
  inst: InstanceSink;
  boxes: BoxCollider[];
  litWindowMat: THREE.Material;
  darkWindowMat: THREE.Material;
  ironMat: THREE.Material;
  r: () => number;
  /** Every window in the district gets the pale surround of the drawn fronts: one draw call for all. */
  paleReveals?: boolean;
  /** How far this district's frame is shifted from the town's (hill.ts). */
  dx?: number;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const mtx = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) =>
  tmpM.compose(tmpP.set(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), tmpS.set(sx, sy, sz));

const faceRot = (f: Face) => (f === '+z' ? 0 : f === '+x' ? Math.PI / 2 : f === '-x' ? -Math.PI / 2 : Math.PI);

export const winGeo = noBack(new THREE.BoxGeometry(1.1, 2.0, 0.1));
const shutterGeo = noBack(new THREE.BoxGeometry(0.56, 2.0, 0.06));
const slabGeo = new THREE.BoxGeometry(1.6, 0.12, 0.6);
const corniceGeo = new THREE.BoxGeometry(1, 0.35, 0.45);
const sillGeo = new THREE.BoxGeometry(1.42, 0.10, 0.24);
const planterGeo = new THREE.BoxGeometry(0.95, 0.22, 0.24);
const foliageGeo = new THREE.DodecahedronGeometry(0.24, 0);
const bloomGeo = new THREE.DodecahedronGeometry(0.09, 0);
const acGeo = new THREE.BoxGeometry(0.68, 0.48, 0.28);
const acGrilleGeo = new THREE.BoxGeometry(0.32, 0.32, 0.04);
const persianaGeo = noBack(new THREE.BoxGeometry(1.18, 0.85, 0.05));
const roofChimneyGeo = new THREE.BoxGeometry(0.9, 1.3, 0.7);

function mergeSimple(parts: THREE.BufferGeometry[]) {
  const ps = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  let n = 0;
  for (const p of ps) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const p of ps) {
    pos.set(p.attributes.position.array as Float32Array, o * 3);
    nor.set(p.attributes.normal.array as Float32Array, o * 3);
    if (p.attributes.uv) uv.set(p.attributes.uv.array as Float32Array, o * 2);
    o += p.attributes.position.count;
    p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Window reveal (facadeTrim.ts `revealQuads`): the glass at 0.05 sits back from its front. */
const revealGeo = (() => {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  for (const { verts, normal } of revealQuads()) {
    const [a, b, c, e] = verts;
    for (const v of [a, b, c, a, c, e]) { pos.push(...v); nor.push(...normal); uv.push(0, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
})();

const railGeo = (() => {
  const parts: THREE.BufferGeometry[] = [];
  const top = new THREE.BoxGeometry(1.6, 0.05, 0.05); top.translate(0, 0.95, 0.27); parts.push(top);
  const bot = new THREE.BoxGeometry(1.6, 0.04, 0.04); bot.translate(0, 0.12, 0.27); parts.push(bot);
  for (let i = 0; i <= 8; i++) {
    const b = new THREE.BoxGeometry(0.024, 0.85, 0.024);
    b.translate(-0.76 + i * 0.19, 0.53, 0.27);
    parts.push(b);
  }
  for (const sx of [-0.79, 0.79]) {
    const b = new THREE.BoxGeometry(0.03, 0.85, 0.56);
    b.translate(sx, 0.53, 0);
    parts.push(b);
  }
  return mergeSimple(parts);
})();

const aerialGeo = (() => {
  const parts: THREE.BufferGeometry[] = [];
  const mast = new THREE.BoxGeometry(0.04, 2.2, 0.04); mast.translate(0, 1.1, 0); parts.push(mast);
  const bar1 = new THREE.BoxGeometry(1.1, 0.03, 0.03); bar1.translate(0, 2.05, 0); parts.push(bar1);
  const bar2 = new THREE.BoxGeometry(0.75, 0.03, 0.03); bar2.translate(0, 1.75, 0.22); parts.push(bar2);
  return mergeSimple(parts);
})();

// Named so M()'s cache keeps them apart from same-colored props that must not get slats.
const slatted = new WeakSet<THREE.Material>();
/** Louvered shutter material for a block's shutter color. */
const shutterMat = (hex: number) => {
  const m = M(hex, 0.7, 0, { name: 'fac-shutter' });
  if (!slatted.has(m)) { slatted.add(m); patchSlats(m, 11, 0.42); }
  return m;
};
const sillMat = M(0xc8c0b2, 0.85);
const terracottaMat = M(0xb65a3c, 0.86);
const foliageMat = M(0x3f6e36, 0.9, 0, { flatShading: true });
const bloomMat = M(0xd9384a, 0.75);
const acMat = M(0xe6e4de, 0.65, 0.15);
const acGrilleMat = M(0x30343a, 0.7, 0.3);
const persianaMats = [0x4a6b48, 0x9e5b3b, 0xc8a97e].map((c) => {
  const m = M(c, 0.85, 0, { name: 'fac-persiana' });
  patchSlats(m, 20, 0.3);
  return m;
});
const roofChimneyMat = M(0xb8967c, 0.9);
const pipeGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 6, 1, true);
const pipeMat = M(0x9c968a, 0.7, 0.2);

/** The sides that are not street fronts: plain windows, drainpipes, side doors (sideWalls.ts). */
function emitSides(b: BlockDef, ctx: BlockBuildCtx) {
  const { groundY, inst, litWindowMat, darkWindowMat, dx = 0 } = ctx;
  const y0 = groundY + (b.baseY ?? 0);
  const all = SEAFRONT_LAYOUT.districts.flatMap((d) => standing(d.blocks)).map((o) => (dx ? { ...o, x0: o.x0 + dx, x1: o.x1 + dx } : o));
  // On the hill the ground slopes along these walls, so nothing goes at street level there.
  const { cells, pipes } = sideWalls(b, all, b.groundFloor && !dx);
  const trim = M(new THREE.Color(parseHex(b.color)).multiplyScalar(0.84).getHex(), 0.9);
  const place = (f: Face) => {
    const along = f === '+z' || f === '-z', n = f === '+z' || f === '+x' ? 1 : -1, ry = faceRot(f);
    const fixed = f === '+z' ? b.z1 : f === '-z' ? b.z0 : f === '+x' ? b.x1 : b.x0;
    const P = (s: number, y: number, out: number): [number, number, number] =>
      along ? [s, y, fixed + n * out] : [fixed + n * out, y, s];
    return { P, ry, dir: along ? n : -n };
  };
  for (const c of cells) {
    const { P, ry, dir } = place(c.face);
    const { s, h, h2 } = c;
    // Nothing shows where one of the big murals is painted (murals.ts).
    const [wx, , wz] = P(s, 0, 0), wy0 = y0 + (c.floor < 0 ? 0 : windowY(c.floor) - 1.2), half = c.kind === 'mural' ? MURAL_W / 2 : 1.5;
    if (c.face[1] === 'z' ? underMural(c.face, wz, wx - dx, half, wy0, wy0 + 2.4) : underMural(c.face, wx - dx, wz, half, wy0, wy0 + 2.4)) continue;
    if (c.kind === 'mural' || c.kind === 'piece') {
      const [ex, , ez] = P(s, 0, 0), egg = eggAt(c.face, ex, ez);
      if (c.kind === 'mural') emitArt(inst, 'mural', egg ?? Math.floor(h * MURALS), P(s, y0 + 0.5 + MURAL_H / 2, 0.015), ry);
      else if (egg !== undefined) emitArt(inst, 'piece', egg, P(s, y0 + 0.8, 0.015), ry, 0.55);
      else emitArt(inst, 'piece', Math.floor(h2 * PIECES), P(s, y0 + 1.25, 0.015), ry, 0.9 + h * 0.5);
      continue;
    }
    if (c.floor < 0) {
      const [x, , z] = P(s, 0, 0);
      emitGroundBay(inst, { kind: c.kind === 'door' ? 'door' : 'closed', bay: 0, seed: h, x, z, ry, pitch: Math.min(c.pitch, 3.6), noSign: true },
        (off, y, out, sx = 1, sy = 1, sz = 1) => mtx(...P(s + off * dir, y0 + y, out), ry, sx, sy, sz));
      continue;
    }
    const y = y0 + windowY(c.floor);
    if (c.kind === 'advert') { emitWallAdvert(inst, Math.floor(h2 * (SIGN_LIST.length - NOTICES.length)), mtx, P(s, y, 0), ry); continue; }
    const lit = h2 < 0.45, small = c.kind === 'small';
    const [sx, sy] = small ? [0.55, 0.42] : [1, 0.8];
    const wy = small ? y + 0.35 : y;
    inst.add('reveal', revealGeo, trim, mtx(...P(s, wy, 0), ry, sx, sy, small ? 0.4 : 0.6), false);
    inst.add(lit ? 'winL' : 'winD', winGeo, lit ? litWindowMat : darkWindowMat, mtx(...P(s, wy, 0.03), ry, sx, sy, 1), false);
    if (small) continue;
    inst.add('sill', sillGeo, sillMat, mtx(...P(s, wy - 0.95, 0.12), ry), false);
    if (h < 0.18) {
      const pi = Math.floor(h2 * persianaMats.length);
      inst.add(`pers${pi}`, persianaGeo, persianaMats[pi], mtx(...P(s, wy + 0.36, 0.17), ry), false);
    } else if (h > 0.74) {
      inst.add('ac', acGeo, acMat, mtx(...P(s + 1.2, wy - 0.5, 0.16), ry), false);
      inst.add('acG', acGrilleGeo, acGrilleMat, mtx(...P(s + 1.2, wy - 0.5, 0.30), ry), false);
    }
  }
  const h = blockTop({ floors: b.floors });
  for (const p of pipes) {
    const { P, ry } = place(p.face);
    inst.add('pipe', pipeGeo, pipeMat, mtx(...P(p.s, y0 + h / 2, 0.09), ry, 1, h, 1), false);
  }
}

function emitFacade(b: BlockDef, h: number, ctx: BlockBuildCtx) {
  const { groundY, inst, litWindowMat, darkWindowMat, ironMat, r } = ctx;
  const y0 = groundY + (b.baseY ?? 0);
  const color = parseHex(b.color);
  const shutter = shutterMat(parseHex(b.shutterColor));
  const trim = M(new THREE.Color(color).multiplyScalar(0.84).getHex(), 0.9);
  const industrial = b.facadeStyle === 'industrial';
  const rambla = b.facadeStyle === 'rambla';
  const bayWidth = industrial ? 4.0 : 3.2;

  for (const f of b.faces) {
    const front = frontsOf(b).find((q) => q.face === f);
    if (front) {
      emitStreetFront(b, front, h, ctx, { reveal: revealGeo, win: winGeo, slab: slabGeo, rail: railGeo, shutter: shutterGeo, shutterMat: shutter, mtx });
      continue;
    }
    const along = f === '+z' || f === '-z';
    const a0 = along ? b.x0 : b.z0, a1 = along ? b.x1 : b.z1;
    const fixed = f === '+z' ? b.z1 : f === '-z' ? b.z0 : f === '+x' ? b.x1 : b.x0;
    const n = f === '+z' || f === '+x' ? 1 : -1;
    const ry = faceRot(f);
    const P = (s: number, y: number, out: number): [number, number, number] =>
      along ? [s, y, fixed + n * out] : [fixed + n * out, y, s];
    const len = a1 - a0;
    const cols = Math.max(1, Math.floor(len / bayWidth));
    const pitch = len / cols;

    for (let fl = 0; fl < b.floors; fl++) {
      const y = y0 + 4.2 + fl * 3.05 + 1.15;
      for (let c = 0; c < cols; c++) {
        const s = a0 + pitch * (c + 0.5);
        const lit = r() < 0.5;
        // Cast: the reveal's shadow across the glass is most of what makes the window read as deep.
        inst.add('reveal', revealGeo, trim, mtx(...P(s, y, 0), ry));
        inst.add(lit ? 'winL' : 'winD', winGeo, lit ? litWindowMat : darkWindowMat, mtx(...P(s, y, 0.05), ry), false);
        if (!industrial) {
          const off = r() < 0.6 ? 0.92 : 0.3;
          for (const side of [-1, 1]) {
            inst.add(`sh${shutter.id}`, shutterGeo, shutter, mtx(...P(s + side * (off < 0.5 ? off : 0.98), y, REVEAL_DEPTH + 0.04), ry), false);
          }
          const hasBalcony = rambla ? r() < 0.75 : fl < b.floors - 1 || r() < 0.5;
          if (hasBalcony) {
            inst.add('slab', slabGeo, () => M(0xb4ada0, 0.85), mtx(...P(s, y - 1.08, 0.3), ry));
            // Thin bars: their shadow is a few pixels at most but they were most of the shadow
            // pass's triangles (812 x 156 in the town alone), so they cast none.
            inst.add('rail', railGeo, ironMat, mtx(...P(s, y - 1.08, 0.3), ry), false);
            const wash = spotHash(s + fixed, y, 41);
            const washed = wash < 0.13;
            // Here and there somebody hangs the town's flag out.
            if (wash > 0.972) inst.add('flagB', balconyFlagGeo, balconyFlagMat, mtx(...P(s, y - 0.1, 0.63), ry));
            if (washed) emitWashing(inst, wash / 0.13, ry, (off) => P(s + off, y - 0.11, 0.6));
            if (r() < 0.42) {
              // The washing takes the planter's place; the draws stay, so nothing after this moves.
              const bloom = r() < 0.55;
              if (!washed) {
                inst.add('planter', planterGeo, terracottaMat, mtx(...P(s, y - 0.92, 0.44), ry), false);
                for (const fx of [-0.22, 0.22]) {
                  inst.add('foliage', foliageGeo, foliageMat, mtx(...P(s + fx, y - 0.72, 0.46), ry, 1.5, 0.75, 0.85), false);
                }
                if (bloom) {
                  for (const bx of [-0.26, 0.18]) {
                    inst.add('bloom', bloomGeo, bloomMat, mtx(...P(s + bx, y - 0.64, 0.56), ry), false);
                  }
                }
              }
            }
            if (r() < 0.24) {
              const pi = Math.floor(r() * persianaMats.length);
              inst.add(`pers${pi}`, persianaGeo, persianaMats[pi], mtx(...P(s, y + 0.52, REVEAL_DEPTH + 0.03), ry), false);
            }
          } else {
            inst.add('sill', sillGeo, sillMat, mtx(...P(s, y - 1.2, 0.2), ry), false);
          }
          if (pitch >= 2.8 && r() < 0.22) {
            const acOff = r() < 0.5 ? -1.05 : 1.05;
            inst.add('ac', acGeo, acMat, mtx(...P(s + acOff, y - 0.55, 0.16), ry), false);
            inst.add('acG', acGrilleGeo, acGrilleMat, mtx(...P(s + acOff, y - 0.55, 0.30), ry), false);
          }
        }
      }
    }

    // The cornice wraps only past corners that are themselves facades, so abutting blocks on the
    // same face plane do not get overlapping, coplanar cornices that z-fight in two trim colors.
    const [c0, c1] = corniceSpan(b.faces, f, a0, a1);
    inst.add('cornice', corniceGeo, trim, mtx(...P((c0 + c1) / 2, y0 + h - 0.4, 0.18), ry, c1 - c0, 1, 1));
    inst.add('band', corniceGeo, trim, mtx(...P((a0 + a1) / 2, y0 + 4.15, 0.12), ry, len, 0.6, 0.6));
    if (!b.groundFloor) continue;

    const skipThisFace = !b.groundFloorSkipFaces || b.groundFloorSkipFaces.includes(f);
    for (let c = 0; c < cols; c++) {
      const s = a0 + pitch * (c + 0.5);
      if (skipThisFace && b.groundFloorSkip?.some(([k0, k1]) => s + pitch / 2 > k0 && s - pitch / 2 < k1)) continue;
      // The order of these draws is fixed: everything built later uses the same random stream.
      const kind = r();
      const shop = !industrial && kind < (rambla ? 0.62 : 0.5);
      let awning: number | undefined, blade = false;
      if (shop) {
        if (r() < (rambla ? 0.72 : 0.6)) awning = Math.floor(r() * 5);
        if (r() < 0.35) { blade = true; r(); }
      }
      if (b.mural?.face === f && s + pitch / 2 > b.mural.range[0] && s - pitch / 2 < b.mural.range[1]) continue;
      const named = b.shops?.find((q) => q.face === f && Math.abs(q.at - s) < 1.35 + pitch * 0.41);
      const main = named && Math.abs(named.at - s) <= pitch / 2;
      const [x, , z] = P(s, 0, 0);
      emitGroundBay(inst, {
        kind: shop || main ? 'shop' : kind < 0.85 ? 'closed' : 'door',
        bay: c, seed: spotHash(fixed, a0, 9), x, z, pitch, ry,
        fixed: main ? named.trade : undefined, taken: b.shops?.map((q) => q.trade), noSign: !!named,
        awning, blade: blade && !named,
      }, (off, y, out, sx = 1, sy = 1, sz = 1) => mtx(...P(s + off * (along ? n : -n), y0 + y, out), ry, sx, sy, sz));
    }
  }
}

export function* buildDistrictBlocksSteps(district: DistrictData, ctx: BlockBuildCtx): Generator<string, void, void> {
  const unseen = (b: BlockDef): BlockBuildCtx => ({ ...ctx, builder: new DirectBuilder(b.z0), inst: { add() {} }, boxes: [] });
  for (let i = 0; i < district.blocks.length; i++) {
    const b = district.blocks[i];
    if (b.instead) {
      emitBlock(b, unseen(b));
      // Each stands on its own seeded numbers, never the shared ones.
      for (const q of b.instead) { emitStanding(q, { ...ctx, r: rng(Math.round(Math.abs(q.x0 * 7 + q.z0 * 13)) + 1) }); yield 'Buildings'; }
    } else emitStanding(b, b.own ? { ...ctx, r: rng(Math.round(Math.abs(b.x0 * 7 + b.z0 * 13)) + 1) } : ctx);
    if ((i + 1) % 6 === 0) yield 'Buildings';
  }
  emitClutter(ctx.inst, ctx.boxes, district.id, ctx.groundY);
  yield* emitFronts(ctx.inst, ctx.boxes, district.id, ctx.groundY);

  function emitStanding(b: BlockDef, shown: BlockBuildCtx) {
    const y0 = shown.groundY + (b.baseY ?? 0);
    if (!b.round) shown.boxes.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, top: y0 + 4.2 + b.floors * 3.05 + 0.6, kind: 'building', district: district.id });
    // A landmark's block still runs through the generator, so the shared random numbers behind every
    // other block stay the same; all it makes is thrown away but the side walls' windows.
    emitBlock(b, b.landmark ? { ...unseen(b), r: shown.r } : shown);
    for (const c of shown.boxes) c.district ??= district.id; // A front's pillars.
    emitSides(b, shown); // Uses no random numbers, and a landmark's bare side walls want it too.
  }
}

function emitBlock(b: BlockDef, ctx: BlockBuildCtx) {
  const { builder } = ctx, y0 = ctx.groundY + (b.baseY ?? 0);
  const h = 4.2 + b.floors * 3.05 + 0.6;
  builder.addBuilding(b.x0, y0, b.z0, b.x1, y0 + h, b.z1, parseHex(b.color), parseHex(b.roofColor), ctx.wallMat, {
    roofMat: terratMaterial(),
    parapet: b.front ? frontParapet(frontsOf(b)) : b.facadeStyle === 'industrial' ? 0.5 : 0.95,
  });
  emitFacade(b, h, ctx);
  const bw = b.x1 - b.x0, bd = b.z1 - b.z0;
  if (bw < 6 || bd < 6) return;
  const stacks = 1 + (ctx.r() < 0.45 ? 1 : 0);
  for (let k = 0; k < stacks; k++) {
    const rx = b.x0 + 1.5 + ctx.r() * (bw - 3.0);
    const rz = b.z0 + 1.5 + ctx.r() * (bd - 3.0);
    ctx.inst.add('roofChim', roofChimneyGeo, roofChimneyMat, mtx(rx, y0 + h + 0.65, rz, ctx.r() * Math.PI), false);
  }
  if (b.facadeStyle !== 'industrial' && ctx.r() < 0.65) {
    const ax = b.x0 + 2.0 + ctx.r() * (bw - 4.0);
    const az = b.z0 + 2.0 + ctx.r() * (bd - 4.0);
    ctx.inst.add('aerial', aerialGeo, ctx.ironMat, mtx(ax, y0 + h, az, ctx.r() * Math.PI), false);
  }
}

/** Every apartment block on the map as a solid box, for what it hides (occlusion.ts). Not the glass-fronted single-story shops. */
export const solidBlocks = (l: TownLayout, groundY: number): OccluderBlock[] => l.districts.flatMap((d) => standing(d.blocks).filter((b) => b.floors > 1).map((b) => {
  // A landmark's front has real depth (the town hall's porch), so it hides things from a little further in.
  const open = (f: Face) => (b.landmark && b.faces.includes(f) ? (b.round ? 3.6 : 2.2) : 0);
  return {
    x0: b.x0 + open('-x'), x1: b.x1 - open('+x'), z0: b.z0 + open('-z'), z1: b.z1 - open('+z'),
    // Down into the ground a little, which hides things just as well.
    y0: groundY + (b.baseY ?? 0) - 1.5, y1: groundY + (b.landmark ? (b.baseY ?? 0) + b.landmark : blockTop(b)), district: d.id,
  };
}));

/** Build a single vertex-colored stand-in mesh per district from its layout blocks, pavilions and landmarks. */
export function buildDistrictStandin(d: DistrictData, groundY: number): THREE.Group | undefined {
  const builder = new DirectBuilder(0, 512);
  const vcMat = vcMaterial(THREE.FrontSide, false);

  for (const p of d.pavilions) {
    const h = 3.9;
    const bodyCol = p.dark ? 0x101933 : 0xf4f1ea;
    builder.addBuilding(p.x - p.w / 2, groundY, p.z0, p.x + p.w / 2, groundY + h, p.z1, bodyCol, 0xe9e6df, vcMat);
    builder.addBox(p.x - p.w / 2 - 0.3, groundY + h - 0.3, p.z1 + 1.9, p.x + p.w / 2 + 0.3, groundY + h + 0.25, p.z1 + 2.2, parseHex(p.color), { mat: vcMat, skipBottom: true });
  }
  for (const lm of d.landmarks) {
    if (lm.alwaysVisible) continue;
    const y0 = groundY + (lm.baseY ?? 0);
    builder.addBuilding(lm.x0, y0, lm.z0, lm.x1, y0 + lm.height, lm.z1, parseHex(lm.color), parseHex(lm.roofColor), vcMat);
  }

  const g = new THREE.Group();
  const count = builder.flush(g);
  if (d.blocks.length) {
    g.add(makeFarBlocks(standing(d.blocks).map((b) => ({
      x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: groundY + (b.baseY ?? 0), h: 4.2 + b.floors * 3.05 + 0.6,
      color: parseHex(b.color), roof: parseHex(b.roofColor), faces: b.faces,
    }))));
  }
  if (!count && !d.blocks.length) return undefined;
  g.visible = false;
  return g;
}
