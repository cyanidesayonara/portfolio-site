/*
  The seafront level, laid out from photos of a real Catalan coastal town.
  Meters; +Y up; the sea lies toward −Z so the default camera looks out to it.

    z 100 .. 34   town: Carrer del Mar (narrow, dark flagstones, steel arches)
                  with side streets at z 50–56, 68–74 and 86–92 that hide quests
    z  34 .. 14   the Rambla: a wide slab boulevard, two rows of date palms,
                  cast-iron lanterns, café terraces under square umbrellas
    z  14 ..  4   the R1 railway at grade, fenced, crossed by a sunken underpass
    z   4 .. −10  the seafront promenade (light concrete, spotlight masts); past x 96 the
                  strip of buildings stands at z −10 .. −4 (the boardwalk is its
                  promenade), then a footpath and the two-lane Carrer d'Eduard
                  Maristany up to the tracks
    z −10 .. −20  the promenade with the project pavilions: concrete, then a strip of wooden
                  boardwalk along the sand (z −16 .. −20)
    z −20 .. −60  the beach, then the sea; the old oil pier runs out at x 226, in front
                  of the old distillery (+x is southwest, toward the city)

  Borders: works at the street ends, rock breakwaters, the railway fences and
  deep water.
*/
import * as THREE from 'three';
import { patchRoad, patchGround } from './wear';
import { layLitter } from './litter';
import { manholesAlong } from './litterSpots';
import { CEMETERY } from './montgatSideGeom';
import { makePosterColumn } from './posterColumn';
import { patchSea, patchSwash, patchBeachSand, setBeachShape } from './waterShaders';
import { patchPavement, patchPlaster, patchSlats, patchWindowGlass } from './facadeShaders';
import { grassTufts, makeShrub } from './foliage';
import type { Obstacle } from './leash';
import solids from './data/solids.json';
import { bakeStatic, bakeSteps, collapseRig, drain } from './bake';
import { DirectBuilder } from './meshbuilder';
import { makeCitySkyline, makeInlandHills, makeSantRocHorizon } from './horizon';
import { PLAZA, makePlazaDistrict } from './plaza';
import { makePompeuDistrict } from './pompeuFabra';
import { DIMONI_POS } from './dimoniLogic';
import { buildBeachGarden } from './beachGarden';
import { buildPortRise } from './portRise';
import { RISE, RISE_H, RISE_MAST, SAND_END, inRise, riseHeight } from './portRiseGeom';
import { avenueAsphalt } from './avenue';
import { AVENUE_HALF, AVENUE_Z } from './avenueGeom';
import { makeXemeneiesShell, xemBeacons } from './xemeneies';
import { layRoads } from './streetRoads';
import { CIRCUITS, EDGE_END, FRONT_STREET, LAYRET_WEST, PONENT, TRACK_LANE, trafficDrop, clampEdgeStreet, clampTownStreets, inEdgeStreet, inLayretWest, inTownStreets } from './townRoadsGeom';
import { makePujolDistrict } from './pujol';
import { MAST, PUJOL_MASTS, clampPujol, inPujol } from './pujolGeom';
import { POMPEU_ARMCHAIR, POMPEU_LAMPS, POMPEU_LAMP_H, clampPompeu, inPompeu, lampHead, terrace } from './pompeuGeom';
import { HILL, hillFloor, inHillPipica, makeChurchLandmark, makeHillDistrict } from './hill';
import { CIUTAT_DRINK, CIUTAT_LAMPS, clampCiutatRomana, inCiutatRomana } from './ciutatRomanaGeom';
import { MARINA, makeMarinaDistrict, marinaFloor } from './marina';
import { GORG, inGorgPipica, makeGorgDistrict } from './gorg';
import { RONDA, makeRondaDistrict } from './ronda';
import { MARINA_CLAMP } from './marinaGeom';
import { GORG_DX } from './marinaOffset';
import { SANTPAU, inSantPauPipica, makeSantPauDistrict } from './santpau';
import { PATI, PATI_STATUE, PATI_CROSSING, PATI_GROUND_Y, RAILWAY_WIRE, DOG_PARKS, lawnColumns, lawnY, patiFloor, onPatiSteel, onPatiSpan, patiWaypoint } from './patiDeVelaGeom';
import { buildPontVermell } from './pontVermell';
import { buildUnderpass } from './underpass';
import { UNDERPASSES, UNDER_Y, pavedSpans, underpassAt, underpassFloor } from './underpassGeom';
import { BEND, CAR_PARK, RAMBLA_HOLE, clampRoad, overRoad, roadFloor } from './seaRoadGeom';
import { buildSeaRoad } from './seaRoad';
import { buildHotelMarinada } from './hotelMarinada';
import { HOTEL_BOUNDS, ESPLANADE_X0, COASTAL_TREES, HOTEL_PALM_XS, HOTEL_PALM_ZS } from './hotelGeom';
import { FURGONETA_BOUNDS, FURGONETA_WHEELS, FURGONETA_WHEEL_R } from './furgonetaGeom';
import {
  ANIS_SQUARE,
  ANIS_SQUARE_BENCH,
  ANIS_SQUARE_TREES,
  DUCKBOARD_RAMPS,
  DUCKBOARD_WIDTH,
  DUCKBOARD_Z0,
  DUCKBOARD_Z1,
  PROM_BOARDWALK_TREES,
  COURT_BUS,
  COURT_LOOP,
  PROM_COURT,
  BEACH_BAR,
  onBeachBarDeck,
} from './promenadeGeom';
import {
  CLUB_PALMS,
  MARISTANY_WEST_BOLLARDS,
  onBoatSlipway,
} from './swimClubGeom';
import { buildBeachBoatYard, buildEstacioExtras, buildSwimClub } from './swimClub';
import { WEST_RAMBLA_PALMS } from './ramblaHeritageGeom';
import { buildLeapfrog, buildRamblaPergolas, buildRocaIPiMonument } from './ramblaHeritage';
import { HILL_DX } from './hillOffset';
import { GORG_CLAMP } from './gorgGeom';
import { FABRICA, inFabricaPipica, makeFabricaDistrict } from './fabrica';
import { FABRICA_BOUNDS, RAMBLA_EAST, clampFabrica } from './fabricaGeom';
import { drawSelfieMural } from './streetArt';
import { makeDimoni } from './dimoni';
import { makeTownEdge } from './townEdges';
import { SEAFRONT_LAYOUT, buildDistrictBlocksSteps, buildDistrictStandin, winGeo } from './layout';
import { makeBlocksDistrict } from './blocksDistrict';
import { makeFarPortDistrict } from './farPort';
import { makeFarBeachDistrict } from './farBeach';
import { makeChimneysDistrict } from './chimneysDistrict';
import { FAR, FAR_BOWL, FAR_DRINK, FAR_LAMPS, FAR_PATHS, FAR_QUAY, FAR_INDUSTRIA, JETTY_LANE, YARD2, clampFarCoast, inFarCoast } from './farCoastGeom';
import { standing } from './sideWalls';
import { LAYRET, LAYRET_LAMPS, LAYRET_LAMP_ARM, LAYRET_LAMP_H } from './layretGeom';
import { makeMarSigns, makeStreetArch } from './carrerMar';
import { MASTS } from './vilaGeom';
import { makeMetroEntrance } from './metro';
import { MUSEUM } from './museumGeom';
import { CG_FOUNTAIN, CG_LAMPS, cgWorld } from './casagemesGeom';
import { makeCotonificiDistricts } from './cotonifici';
import { COT_LAMPS, COT_PATHS, COT_STRIP_LAMPS, PONENT_WALK, clampCotonifici, inCotonifici } from './cotonificiGeom';
import { PEP_VENTURA, clampPepVentura, inPepVentura, makePepVenturaDistrict } from './pepVentura';
import { makeCar } from './vehicles';
import { makeGasDistricts } from './placaGas';
import { GAS_LAMPS, GAS_PATHS, STRIP_LAMPS, clampGas, inGas } from './placaGasGeom';
import { GORG_NORD, clampGorgNord, makeGorgNordDistrict } from './gorgNord';
import { makeC31District, makeMagicaDistrict } from './c31';
import { makeC31SideDistricts } from './c31Side';
import { C31_SIDE_PATHS, MALDA_FOUNTAIN, SIDE_LAMPS, VERGE_LAMPS, clampC31Side, inC31Side } from './c31SideGeom';
import { CAN_SOLEI, clampCanSolei, clampSantPau, inCanSolei, makeCanSoleiDistrict } from './canSolei';
import { apronHalfW, clampToRing, onApron, onPier as onPierAt, onPierDeck, onPierRing, pierDeckY as pierDeckYAt } from './pierGeom';
import { ColliderGrid, inBounds, makeFollowerDistrict, type District } from './world';
import {
  M, box, cyl, rod, sphere, shadowed,
  makeBench, makeBollard, makeBin, makeContainers, makeKiosk, makeBeachUmbrella, makeTowel,
  makeLifeguardTower, makeHeras, makeFountain, makePlaneTree,
  makeWaterBowl, makeHurdle, makeSandMound, makeMonkeyStatue, makeCafeSet, cafeChairs,
} from './models';
import { brick } from './brickwork';
import { makePlatformKit, makeStationHouse, STATION } from './stationHouse';
import { makeArcade, makeCatBed, type ArcadeParts } from './arcade';
import { GAMES as ARCADE_GAMES, CAT_SCREEN, CLAW, FIXTURES, footprint, HALL, PRIZES } from './arcadeGames';
import { makeRadioStation, RADIO_STATION } from './radioStation';
import { buildMontgatExtras } from './montgatLandmarks';
import { MONTGAT_PED_PATH } from './montgatLandmarksGeom';
import { makeTarradellasDistricts } from './tarradellas';
import { INLAND_Z, PONENT_DALT_LAMPS, TAR_FOUNTAIN, TAR_LAMPS, TAR_PATHS, clampInland, inInland, inTarPipica } from './tarradellasGeom';
import { CASAGEMES_LAMPS, FRONT_LAMPS, FRONT_PATHS, GAVINES_LAMPS, GUASCH_FOUNTAIN, MERCADER_LAMPS, MONTGAT_SIDE_PATHS, PROM_LAMPS, clampMontgatSide, inMontgatSide } from './montgatSideGeom';
import { makeMontgatSideDistricts } from './montgatSide';
import { buildKiteHouse } from './murals';
import pedRoutes from './data/ped-routes.json';
import { EXCAVATOR_ROUNDS, makeExcavator } from './yardProps';
import {
  makeLanternPost, makeSpotMast, makeTerrace, terraceChairs, makeTamarisk, makeDatePalm, makeChimney, 
  makeBunting, makeBeaconMast, makeBeachBar, makeSmallSquarePalm, makeCoastalTree, railFenceGeometry, makeFingerpost, makeParkedBike, makeBikeStation,
} from './props';
import type { ToppleSpec } from './toppleLogic';
import {
  sidewalkTextures, sandTextures, deckTextures, plasterTextures, asphaltTextures, ballastTextures, grassTextures, lampHaloTexture, signTexture, rng,
  slabTexture, smoothConcreteTexture, flagstoneTexture, slateTexture, concreteTexture, wallPanelTextures, tileFloorTextures, underpassMural, paintTexture,
} from './textures';

export interface BoxCollider { x0: number; x1: number; z0: number; z1: number; top: number; minY?: number; kind: string; face?: [number, number]; district?: string }
export interface CircleCollider {
  x: number; z: number; r: number; top: number; minY?: number; maxY?: number;
  kind: string; canPee: boolean; canWhirl: boolean; marked: boolean; obstacle?: Obstacle; district?: string;
}
export interface Stop { id: string; label: string; kind: string; href: string; color: string; x: number; z: number; r: number; /** Metro stops: which entrance (layout `metros` id). */ station?: string }
export interface Mound { x: number; z: number; name: string; dug: boolean; mesh: THREE.Object3D; loot: THREE.Object3D }
export type Surface = 'paving' | 'sand' | 'water' | 'deck';

export const GROUND_Y = 0.12;
export const RAMBLA_Y = GROUND_Y;
export const WATER_Y = -1.6;
const SAND_Y = -0.4;
export const TRAIN_Y = GROUND_Y + 0.35;
export const TRAIN_Z = 9;
const CUT = { x: 3, tunnelX: 2.85, rambla0: 22, rambla1: 14, sea0: 4, sea1: -4, floor: -2.7 };
/** Landward edge of the boardwalk's planks. */
const DECK_Z = -16;
/**
 * Seams where the resident seafront and Rambla meet their streamed neighbors. The map
 * re-orientation (docs/superpowers/specs/2026-11-28-walk-reorientation-design.md) moves
 * these, so every ground strip, rail, groin and fingerpost on a seam reads them from here.
 */
const EDGE = {
  /** The Rambla and the promenade run on northeast toward Montgat to end rails here. */
  west: -312,
  /** The western rock groin; the beach sand starts here. */
  groinW: -302,
  /** The short quay at the promenade's -x end ends and the boardwalk starts. */
  quayE: -92,
  /** The central strip's safety clamp (and where the Rambla's +x stretch starts). */
  clamp: 91.5,
  /** The fingerpost at the mouth of Avinguda de la Fàbrica. */
  fabricaPost: 94,
  /** The Rambla runs on past Avinguda de la Fàbrica into Canal i Galeria (gorg.ts). */
  ramblaE: 432,
  /** The promenade and the beach run on past the old pier to the port, at the breakwater's root. */
  promE: 438,
  /** The beach sand's far edge, under the spit of rocks at the port's end. */
  sandE: SAND_END,
  /** Where the railway, its fences and catenary run out on the +x side, past the port. */
  trackE: 560,
  /** ... and on the -x side, toward Montgat. */
  trackW: -340,
} as const;
/** Harbor basin water inside the port's breakwater (marina.ts), kept apart from the open sea. */
const HARBOR_WATER = { x0: 472, x1: YARD2.x1 - 3, z0: -40.02, z1: -12 } as const;
const RAMPS = SEAFRONT_LAYOUT.ramps;
const ARCADE = SEAFRONT_LAYOUT.districts.find((d) => d.id === 'seafront')!.pavilions.find((p) => p.id === 'arcade')!;
/** On the arcade's floor, which runs out over the sand. Its edge counts, or it would pass for a wall. */
const onArcade = (x: number, z: number, m = 0.09) => Math.abs(x - ARCADE.x) < ARCADE.w / 2 + m && z > ARCADE.z0 - m && z < ARCADE.z1 + m;
/** Beach showers at the foot of the main promenade's ramps (life.ts sends rinsers to them). */
const SHOWERS = RAMPS.filter((x) => x > -96 && x < 80).map((rx) => ({ x: rx + (onArcade(rx - 3.4, -22.2, 1) ? 3.4 : -3.4), z: -22.2 }));
/** Sant Pau i Prim, the old streets on the Montgat side (blocksDistrict.ts), and where its streets end inland. */
const SANTPAU_BOUNDS = SEAFRONT_LAYOUT.districts.find((d) => d.id === 'santpau')!.bounds;
/** Far end of the yard behind the market square's houses (a gap at its corner leads on to Carrer Major). */
const BACK_YARD_Z1 = 139;
const SANTPAU_STREET_END = 125.6;
const PIER = SEAFRONT_LAYOUT.pier;
/** The pier's center line. */
const PIER_X = (PIER.x0 + PIER.x1) / 2;
const seafrontLandmark = (id: string) => {
  const lm = SEAFRONT_LAYOUT.districts.find((d) => d.id === 'seafront')?.landmarks.find((l) => l.id === id);
  if (!lm) throw new Error(`walk layout: no seafront landmark "${id}"`);
  return lm;
};
/** The old anise distillery (Fàbrica del Mono in the game) and its chimney, near the old pier's root. */
const SEAFRONT_DISTILLERY = seafrontLandmark('distillery');
const SEAFRONT_CHIMNEY = seafrontLandmark('chimney');
/** The swimming zone, fenced by a buoy line: x0..x1 along the beach, out to z. */
export const SWIM = SEAFRONT_LAYOUT.swim;
export const PIPICA = SEAFRONT_LAYOUT.pipica;

const SHORE_Z = -24 - (SAND_Y - WATER_Y) / 0.035; // -58.2857, where sandFloor crosses WATER_Y
const sandFloor = (z: number) =>
  z > -24 ? SAND_Y : z >= SHORE_Z ? SAND_Y - (-24 - z) * 0.035 : WATER_Y - (SHORE_Z - z) * 0.095;
const pierDeckY = (z: number) => pierDeckYAt(PIER, z, GROUND_Y);

// ---- Instancing collector -------------------------------------------------------------
/** A stop on a pedestrian path; a third value marks a mere corner on the way, where nobody stops. */
export type PedPoint = [number, number, number?];

class Instancer {
  private sets = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; mats: THREE.Matrix4[]; cast: boolean }>();
  /** Geometry and material may be factories: they only run for the first instance of a key. */
  add(key: string, geo: THREE.BufferGeometry | (() => THREE.BufferGeometry), mat: THREE.Material | (() => THREE.Material), m: THREE.Matrix4, cast = true) {
    let s = this.sets.get(key);
    if (!s) { s = { geo: typeof geo === 'function' ? geo() : geo, mat: typeof mat === 'function' ? mat() : mat, mats: [], cast }; this.sets.set(key, s); }
    s.mats.push(m.clone());
  }
  /** One InstancedMesh per key and per target (district) that `assign` picks by position. */
  build(assign: (x: number, z: number) => THREE.Object3D) {
    const p = new THREE.Vector3();
    this.sets.forEach((s) => {
      const byTarget = new Map<THREE.Object3D, THREE.Matrix4[]>();
      for (const m of s.mats) {
        p.setFromMatrixPosition(m);
        const t = assign(p.x, p.z);
        let list = byTarget.get(t);
        if (!list) { list = []; byTarget.set(t, list); }
        list.push(m);
      }
      byTarget.forEach((mats, target) => {
        const im = new THREE.InstancedMesh(s.geo, s.mat, mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, m));
        im.computeBoundingSphere();
        im.castShadow = s.cast;
        im.receiveShadow = true;
        target.add(im);
      });
    });
  }
}
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
const mtx = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) =>
  tmpM.compose(tmpP.set(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), tmpS.set(sx, sy, sz));

function mergeGeos(parts: THREE.BufferGeometry[]) {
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
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Ground plane with UVs in world meters, optional height function. */
function ground(x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number, segX = 1, segZ = 1, heightFn?: (x: number, z: number) => number) {
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    uv.setXY(i, x / tile, -z / tile);
    if (heightFn) pos.setY(i, heightFn(x, z));
  }
  if (heightFn) geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

const TOWN_Z0 = 33.5;

export interface LevelOpts {
  coriolisTex: THREE.Texture;
  boothScreens?: Record<string, THREE.Texture>;
}

/**
 * Build the level in steps (a generator): it yields between sections so the
 * loader can spread the work over frames. `buildLevel` runs it all at once.
 */
export function* buildLevelSteps(scene: THREE.Scene, opts: LevelOpts) {
  const T0 = performance.now();
  const root = new THREE.Group();
  scene.add(root);
  const inst = new Instancer();
  const boxes: BoxCollider[] = [];
  const circles: CircleCollider[] = [];
  const toppleSpecs: ToppleSpec[] = [];
  const lampSpots: THREE.Vector3[] = [];
  const lampGlass: THREE.MeshStandardMaterial[] = [];
  const wetMats: THREE.MeshStandardMaterial[] = [];
  // Glass over an interior-mapped room (facadeShaders.ts): dielectric, so the sky reflects
  // strongly at grazing angles and the room shows through when seen head-on.
  const litWindowMat = new THREE.MeshStandardMaterial({ color: 0x2c3850, roughness: 0.06, metalness: 0.1, envMapIntensity: 1.6, emissive: 0xffd27a, emissiveIntensity: 0 });
  const darkWindowMat = new THREE.MeshStandardMaterial({ color: 0x2c3850, roughness: 0.06, metalness: 0.1, envMapIntensity: 1.6 });
  patchWindowGlass(litWindowMat);
  patchWindowGlass(darkWindowMat);
  const r = rng(42);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const ironM = M(0x2a2f3d, 0.5, 0.5);

  const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    root.add(o);
    return o;
  };
  const addCircle = (x: number, z: number, rr: number, top: number, kind: string, canPee: boolean, canWhirl: boolean, extra: Partial<CircleCollider> = {}) => {
    const c: CircleCollider = { x, z, r: rr, top, kind, canPee, canWhirl, marked: false, ...extra };
    if (canWhirl || kind === 'palm' || kind === 'tree') c.obstacle = { x, z, r: rr, kind: 'pole' };
    else if (['bench', 'bollard', 'bin', 'fountain', 'umbrella'].includes(kind)) c.obstacle = { x, z, r: rr, kind: 'furniture' };
    circles.push(c);
    return c;
  };
  const addLamp = (lamp: { group: THREE.Group; glass: THREE.MeshStandardMaterial; lightY: number; radius: number; foot?: { r: number; h: number } }, x: number, y: number, z: number, ry = 0, minY?: number) => {
    place(lamp.group, x, y, z, ry);
    lampGlass.push(lamp.glass);
    lampSpots.push(new THREE.Vector3(x, y + lamp.lightY, z));
    addCircle(x, z, lamp.radius, y + 9, 'lamp', true, true, minY !== undefined ? { minY } : {});
    if (lamp.foot) addCircle(x, z, lamp.foot.r, y + lamp.foot.h, 'lampFoot', false, false, minY !== undefined ? { minY } : {});
  };

  const placeExcavator = (x: number, z: number, ry: number) => {
    place(makeExcavator(), x, GROUND_Y, z, ry);
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const [lx, lz, rr, top] of EXCAVATOR_ROUNDS) addCircle(x + lx * c + lz * s, z - lx * s + lz * c, rr, GROUND_Y + top, 'excavator', false, false);
  };

  const stops0: Stop[] = [];
  yield 'Ground materials';
  // ---- Ground materials -------------------------------------------------------------
  const slab = slabTexture();
  const slabMat = new THREE.MeshStandardMaterial({
    map: slab.map, normalMap: slab.normalMap, normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: slab.roughnessMap, roughness: 0.92,
  });
  yield 'Textures';
  const flag = flagstoneTexture();
  const flagMat = new THREE.MeshStandardMaterial({
    map: flag.map, normalMap: flag.normalMap, normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: flag.roughnessMap, roughness: 0.90,
  });
  yield 'Textures';
  // Carrer del Mar and the square it leads to: long dark slabs laid across the street.
  const slate = slateTexture();
  const slateMat = new THREE.MeshStandardMaterial({
    map: slate.map, normalMap: slate.normalMap, normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: slate.roughnessMap, roughness: 0.82,
  });
  yield 'Textures';
  const panot = sidewalkTextures();
  const panotMat = new THREE.MeshStandardMaterial({
    map: panot.map, normalMap: panot.normalMap, normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: panot.roughnessMap, roughness: 0.92,
    // Slightly toned down so the sunlit tiles stay gray instead of blowing out to white.
    color: 0xeee9e0,
  });
  yield 'Textures';
  const conc = concreteTexture();
  const concMat = new THREE.MeshStandardMaterial({
    map: conc.map, normalMap: conc.normalMap, normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: conc.roughnessMap, roughness: 0.92,
  });
  const sandTex = sandTextures();
  const sandMat = patchGround(new THREE.MeshStandardMaterial({
    map: sandTex.map, normalMap: sandTex.normalMap, normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: sandTex.roughnessMap, roughness: 1,
  }), 'sand');
  yield 'Textures';
  const deckTex = deckTextures();
  const deckMat = patchGround(new THREE.MeshStandardMaterial({
    map: deckTex.map, normalMap: deckTex.normalMap, normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: deckTex.roughnessMap, roughness: 0.90, color: 0xb9ab9a,
  }), 'wood');
  // The Rambla and the promenade, on either side of the tracks: big slabs of smooth concrete.
  const smooth = smoothConcreteTexture();
  const ramblaMat = new THREE.MeshStandardMaterial({ map: smooth.map, roughness: 0.52, color: 0xe2dcd0 });
  const promMat = new THREE.MeshStandardMaterial({ map: smooth.map, roughness: 0.48, color: 0xd6d5d0 });
  wetMats.push(slabMat, flagMat, slateMat, panotMat, concMat, ramblaMat, promMat);
  // Break up the tiled paving with world-space wear, stains and rain puddles (facadeShaders.ts).
  patchPavement(slabMat, 'slab');
  patchPavement(flagMat, 'flag');
  patchPavement(slateMat, 'slate');
  patchPavement(panotMat, 'panot');
  patchPavement(concMat, 'conc');
  patchPavement(ramblaMat, 'rambla', { size: [3, 2.5], corner: [0, 14] });
  patchPavement(promMat, 'promenade', { size: [6, 2.8], corner: [CUT.x, -10] });
  // Walkable ground never dissolves near the camera (fade.ts): there is nothing below it but the sky.
  for (const gm of [slabMat, flagMat, slateMat, panotMat, concMat, ramblaMat, promMat, sandMat, deckMat]) gm.userData.noFade = true;
  const plaster = plasterTextures();
  const asphalt = asphaltTextures();
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphalt.map, normalMap: asphalt.normalMap, normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: asphalt.roughnessMap, roughness: 0.92,
  });
  asphaltMat.userData.noFade = true;
  patchRoad(asphaltMat);
  wetMats.push(asphaltMat);
  const grassTex = grassTextures();
  const grassMat = patchGround(new THREE.MeshStandardMaterial({
    map: grassTex.map, normalMap: grassTex.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.95,
  }), 'grass');
  grassMat.userData.noFade = true;
  yield 'Ground';

  // Town: flagstones down Carrer del Mar, four-pad sidewalk tiles in the side streets.
  root.add(ground(-3.5, 3.5, 34, 101, GROUND_Y + 0.002, slateMat, slate.tileMeters));
  root.add(ground(-41, 41, 34, 101, GROUND_Y, panotMat, panot.tileMeters));
  // Behind the town's houses: the back square (-x), and ground under the houses across the avenue (+x).
  root.add(ground(-104, -41, 60, 101, GROUND_Y, panotMat, panot.tileMeters));
  root.add(ground(62, 98, 60, 104.3, GROUND_Y - 0.004, panotMat, panot.tileMeters));
  // The street in front of the houses on the Barcelona side (townRoadsGeom.ts).
  yield* layRoads(root, { groundY: GROUND_Y, ground, addBox: (b) => { boxes.push(b as BoxCollider); } }, { x0: 41, x1: 176, z0: 28, z1: 34 });
  // Carrer del Mar is one flat floor from wall to wall, no curbs and no gutter (photos on Pobles de
  // Catalunya, 2007 to 2024): only small square covers set flush along the middle.
  {
    const lid = M(0x6f6e6b, 0.7, 0.25), rim = M(0x4a4a49, 0.7, 0.3);
    for (const [x, z, w] of [[0.5, 39.6, 0.62], [-0.9, 47.8, 0.44], [0.3, 57.2, 0.62], [1.1, 66.4, 0.44], [-0.4, 74.9, 0.62], [0.7, 84.3, 0.44], [-0.6, 93.1, 0.62]] as const) {
      const a = box(w, 0.006, w, rim), b = box(w - 0.07, 0.008, w - 0.07, lid);
      a.position.set(x, GROUND_Y + 0.006, z); b.position.set(x, GROUND_Y + 0.007, z);
      a.receiveShadow = b.receiveShadow = true;
      root.add(a, b);
    }
  }
  // The Rambla's slabs, the promenade's concrete, the boardwalk's planks.
  // Leave holes where the underpasses' steps go down (underpassGeom.ts).
  root.add(ground(EDGE.west, EDGE.ramblaE, CUT.rambla0, 34, GROUND_Y, ramblaMat, smooth.tileMeters));
  for (const [a, b] of pavedSpans(EDGE.west, EDGE.ramblaE, 14, CUT.rambla0)) root.add(ground(a, b, 14, CUT.rambla0, GROUND_Y, ramblaMat, smooth.tileMeters));
  for (const [a, b] of pavedSpans(EDGE.west, EDGE.promE, -10, CUT.sea1)) root.add(ground(a, b, -10, CUT.sea1, GROUND_Y, promMat, smooth.tileMeters));
  // West of EDGE.quayE the concrete walk stops at DECK_Z so the wooden boardwalk strip runs on toward Montgat.
  root.add(ground(EDGE.west, EDGE.quayE, DECK_Z, -10, GROUND_Y, promMat, smooth.tileMeters));
  for (const [a, b] of pavedSpans(EDGE.west, EDGE.promE, CUT.sea1, 4)) root.add(ground(a, b, CUT.sea1, 4, GROUND_Y, promMat, smooth.tileMeters));
  // Concrete for the landward part of the promenade, wood along the sand all the way from Montgat to the port.
  const seaSteps = Math.min(...UNDERPASSES.map((u) => u.sea1));
  for (const [a, b] of pavedSpans(EDGE.quayE, ESPLANADE_X0, seaSteps, -10)) root.add(ground(a, b, seaSteps, -10, GROUND_Y, promMat, smooth.tileMeters));
  root.add(ground(EDGE.quayE, ESPLANADE_X0, DECK_Z, seaSteps, GROUND_Y, promMat, smooth.tileMeters));
  /** A long low strip along the promenade, left out where the arcade's floor lies over it. */
  const strip = (x0: number, x1: number, h: number, d: number, mat: THREE.Material, y: number, z: number) => {
    for (const [a, b] of [[x0, ARCADE.x - ARCADE.w / 2 - 0.08], [ARCADE.x + ARCADE.w / 2 + 0.08, x1]]) {
      const m = box(b - a, h, d, mat);
      m.position.set((a + b) / 2, y, z);
      m.receiveShadow = true;
      root.add(m);
    }
  };
  strip(EDGE.quayE, ESPLANADE_X0, 0.05, 0.26, M(0xd8c3a5, 0.85), GROUND_Y + 0.025, DECK_Z - 0.02);
  const deck = ground(EDGE.west, ESPLANADE_X0, -20, DECK_Z, GROUND_Y + 0.01, deckMat, 3);
  root.add(deck);
  // Past Plaça del Patí de Vela, the boardwalk opens into a big pale stone esplanade toward the
  // breakwater, with a warm yellow-paved palm square in front of Hotel Marinada (ICGC aerial).
  /** The square's paving runs on up the steps at its sea end (portRise.ts). */
  let riseFloor: THREE.Material = promMat, riseTile = smooth.tileMeters;
  {
    const pale = slabTexture('#dfd8c8', 'rgba(92,86,74,0.34)');
    const paleMat = new THREE.MeshStandardMaterial({
      map: pale.map, normalMap: pale.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: pale.roughnessMap, roughness: 0.9,
    });
    paleMat.userData.noFade = true;
    patchPavement(paleMat, 'port-esplanade');
    riseFloor = paleMat; riseTile = pale.tileMeters;
    const esplanade = ground(ESPLANADE_X0, HOTEL_BOUNDS.x0, -20, -10, GROUND_Y + 0.008, paleMat, pale.tileMeters);
    esplanade.userData.baked = true;
    root.add(esplanade);
    const yell = slabTexture('#e3c782', 'rgba(105,86,52,0.36)');
    const yellMat = new THREE.MeshStandardMaterial({
      map: yell.map, normalMap: yell.normalMap, normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: yell.roughnessMap, roughness: 0.88,
    });
    yellMat.userData.noFade = true;
    patchPavement(yellMat, 'hotel-yellow-sq');
    const yellowSq = ground(HOTEL_BOUNDS.x0, EDGE.promE, -19.8, HOTEL_BOUNDS.z0, GROUND_Y + 0.012, yellMat, yell.tileMeters);
    yellowSq.userData.baked = true;
    root.add(yellowSq);
    const border = box(0.24, 0.03, 10, M(0xcfc6b2, 0.88));
    border.position.set(ESPLANADE_X0, GROUND_Y + 0.016, -15);
    border.receiveShadow = true;
    root.add(border);
  }
  // Beach, under the sea too, from the western rock groin to the spit of rocks before the port.
  root.add(ground(EDGE.groinW, EDGE.sandE, -120, -20, 0, sandMat, 6, 1, 50, (_x, z) => sandFloor(z)));
  // Wet sand and sea-floor caustics on the beach, and the swash that runs up the sand (waterShaders.ts).
  setBeachShape({ x0: EDGE.groinW, x1: EDGE.sandE, shoreZ: SHORE_Z, slope: 0.095 });
  patchBeachSand(sandMat);
  const swashMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, transparent: true, depthWrite: false });
  swashMat.userData.noFade = true;
  patchSwash(swashMat);
  // Vertices every half meter so one lands on SHORE_Z, where the floor's slope changes.
  const swash = ground(EDGE.groinW, EDGE.sandE, SHORE_Z - 1.5, SHORE_Z + 7, 0, swashMat, 4, 1, 17, (_x, z) => sandFloor(z) + 0.015);
  swash.receiveShadow = true;
  swash.userData.always = true;
  root.add(swash);
  // The step down from the boardwalk to the sand: a low white concrete wall with a stone coping lip.
  const stepX1 = RISE[0][0];
  strip(EDGE.west, stepX1, 0.56, 0.4, concMat, GROUND_Y - 0.26, -20.1);
  strip(EDGE.west, stepX1, 0.05, 0.46, M(0xe3ded3, 0.85), GROUND_Y + 0.025, -20.1);
  for (const rx of RAMPS) {
    if (inRise(rx, -21)) continue; // the small square by the port's rise lies over it
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(3.2, 0); shape.lineTo(0, 0.52); shape.closePath();
    const rg = new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: false });
    const rm = new THREE.Mesh(rg, concMat);
    rm.rotation.y = Math.PI / 2;
    rm.position.set(rx - 1.5, SAND_Y, -20.3);
    rm.receiveShadow = true;
    root.add(rm);
  }
  // Wooden beach duckboards (passarel·les) extending from the concrete ramps out onto the dry sand.
  {
    const duckM = M(0xc7b18e, 0.88);
    duckM.userData.noFade = true;
    const hw = DUCKBOARD_WIDTH / 2;
    for (const rx of DUCKBOARD_RAMPS) {
      const strip = ground(rx - hw, rx + hw, DUCKBOARD_Z1, DUCKBOARD_Z0, 0, duckM, 2, 1, 8, (_x, z) => sandFloor(z) + 0.03);
      strip.userData.noFade = true;
      root.add(strip);
      // Side stringer rails for crisp boardwalk definition against the sand.
      for (const sx of [-hw + 0.05, hw - 0.05]) {
        const rail = ground(rx + sx - 0.05, rx + sx + 0.05, DUCKBOARD_Z1, DUCKBOARD_Z0, 0, M(0x9e8462, 0.9), 2, 1, 8, (_x, z) => sandFloor(z) + 0.045);
        rail.userData.noFade = true;
        root.add(rail);
      }
    }
  }

  yield 'The sea';
  // The sea.
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2187ab, roughness: 0.04, metalness: 0, envMapIntensity: 1.25, transparent: true });
  patchSea(waterMat);
  // The sea never dissolves near the camera (fade.ts): there is nothing under it to show.
  waterMat.userData.noFade = true;
  // Sheltered water: the same material (and the same Color, which sky.ts sets) with less swell.
  const calmWater = (swell: number) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.04, metalness: 0, envMapIntensity: 1.25, transparent: true });
    m.color = waterMat.color;
    Object.defineProperty(m, 'envMapIntensity', { get: () => waterMat.envMapIntensity });
    m.userData.noFade = true;
    patchSea(m, swell);
    return m;
  };
  const harborMat = calmWater(0.35), canalMat = calmWater(0.12), pondMat = calmWater(0);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2200, 1000), waterMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(300, WATER_Y, -540); // on past the chimneys
  sea.userData.always = true;
  root.add(sea);
  // Harbor basin water north of z -40 (kept separate from `sea` so there is no coplanar z-fighting).
  const harborWater = new THREE.Mesh(new THREE.PlaneGeometry(HARBOR_WATER.x1 - HARBOR_WATER.x0, HARBOR_WATER.z1 - HARBOR_WATER.z0), harborMat);
  harborWater.rotation.x = -Math.PI / 2;
  harborWater.position.set((HARBOR_WATER.x0 + HARBOR_WATER.x1) / 2, WATER_Y, (HARBOR_WATER.z0 + HARBOR_WATER.z1) / 2);
  harborWater.userData.always = true;
  root.add(harborWater);

  // Distant Mediterranean sailboats gliding off the coast (2 instanced draw calls total).
  const boats = [
    { z: -175, x0: -180, speed: 1.35, dir: 1, scale: 0.92 },
    { z: -210, x0: 90, speed: 1.10, dir: -1, scale: 1.08 },
    { z: -255, x0: -40, speed: 1.55, dir: 1, scale: 1.15 },
    { z: -295, x0: 210, speed: 0.95, dir: -1, scale: 1.25 },
    { z: -340, x0: -230, speed: 1.75, dir: 1, scale: 0.88 },
    { z: -390, x0: 40, speed: 1.20, dir: -1, scale: 1.32 },
  ];
  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    // Mainsail
    -0.1, 0.5, 0,   -1.8, 0.6, 0,   -0.1, 5.4, 0,
    // Jib
    0.1, 0.6, 0,    1.7, 0.5, 0,    0.05, 4.7, 0,
  ], 3));
  sailGeo.computeVertexNormals();
  const sailMesh = new THREE.InstancedMesh(sailGeo, new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.75, side: THREE.DoubleSide }), boats.length);
  const hullMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(3.8, 0.7, 1.3), new THREE.MeshStandardMaterial({ color: 0x1e3557, roughness: 0.6 }), boats.length);
  for (const bm of [sailMesh, hullMesh]) {
    bm.userData.always = true;
    bm.userData.dynamic = true;
    bm.frustumCulled = false;
    bm.castShadow = false;
    root.add(bm);
  }
  // Soaring coastal seagulls wheeling above the beach, pier, and seafront (2 instanced draw calls total).
  const skyGulls = [
    { cx: -25, cz: -55, rx: 32, rz: 18, y: 15.5, speed: 0.19, phase: 0.2, scale: 1.0 },
    { cx: 18, cz: -72, rx: 38, rz: 22, y: 18.0, speed: -0.16, phase: 1.4, scale: 1.08 },
    { cx: 75, cz: -62, rx: 34, rz: 20, y: 16.5, speed: 0.18, phase: 2.7, scale: 0.96 },
    { cx: 170, cz: -85, rx: 42, rz: 26, y: 20.5, speed: -0.15, phase: 3.9, scale: 1.12 },
    { cx: 235, cz: -95, rx: 30, rz: 24, y: 17.5, speed: 0.21, phase: 5.1, scale: 1.02 },
    { cx: 320, cz: -60, rx: 36, rz: 20, y: 19.0, speed: -0.17, phase: 0.8, scale: 0.94 },
    { cx: -70, cz: -80, rx: 40, rz: 22, y: 21.5, speed: 0.14, phase: 4.3, scale: 1.1 },
    { cx: 45, cz: -105, rx: 48, rz: 28, y: 23.0, speed: 0.13, phase: 2.0, scale: 1.15 },
    { cx: 115, cz: -45, rx: 28, rz: 16, y: 14.5, speed: -0.20, phase: 5.7, scale: 0.92 },
    { cx: 226, cz: -128, rx: 26, rz: 22, y: 16.0, speed: 0.22, phase: 3.1, scale: 1.04 },
  ];
  const makeWingGeo = (side: 1 | -1) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0.14,   side * 0.42, 0.04, 0.02,   0, 0, -0.14,
      side * 0.42, 0.04, 0.02,   side * 0.82, -0.02, -0.15,   0, 0, -0.14,
    ], 3));
    geo.computeVertexNormals();
    return geo;
  };
  const gullMat = new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.72, side: THREE.DoubleSide });
  const gullWingL = new THREE.InstancedMesh(makeWingGeo(1), gullMat, skyGulls.length);
  const gullWingR = new THREE.InstancedMesh(makeWingGeo(-1), gullMat, skyGulls.length);
  for (const gm of [gullWingL, gullWingR]) {
    gm.userData.always = true;
    gm.userData.dynamic = true;
    gm.frustumCulled = false;
    gm.castShadow = false;
    root.add(gm);
  }
  const boatM = new THREE.Matrix4();
  const boatPos = new THREE.Vector3();
  const boatQ = new THREE.Quaternion();
  const boatE = new THREE.Euler();
  const boatS = new THREE.Vector3();
  const updateSailboats = (time: number) => {
    const span = 700; // -260 .. 440
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i];
      const raw = b.x0 + b.dir * b.speed * time;
      const x = (((raw + 260) % span) + span) % span - 260;
      const y = WATER_Y + 0.25 + Math.sin(time * 1.1 + i) * 0.08;
      boatPos.set(x, y, b.z);
      boatE.set(Math.sin(time * 0.9 + i) * 0.06, b.dir > 0 ? 0 : Math.PI, 0, 'XYZ');
      boatQ.setFromEuler(boatE);
      boatS.setScalar(b.scale);
      boatM.compose(boatPos, boatQ, boatS);
      hullMesh.setMatrixAt(i, boatM);
      sailMesh.setMatrixAt(i, boatM);
    }
    hullMesh.instanceMatrix.needsUpdate = true;
    sailMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < skyGulls.length; i++) {
      const g = skyGulls[i];
      const a = time * g.speed + g.phase;
      const gx = g.cx + Math.cos(a) * g.rx;
      const gz = g.cz + Math.sin(a) * g.rz;
      const gy = g.y + Math.sin(time * 0.7 + i * 1.3) * 0.9;
      const vx = -Math.sin(a) * g.rx * g.speed;
      const vz = Math.cos(a) * g.rz * g.speed;
      const yaw = Math.atan2(vx, vz);
      const bank = g.speed > 0 ? -0.22 : 0.22;
      const glide = 0.2 + 0.8 * Math.max(0, Math.sin(time * 0.55 + i * 1.9));
      const flap = Math.sin(time * 5.6 + i * 2.1) * 0.42 * glide;
      boatPos.set(gx, gy, gz);
      boatS.setScalar(g.scale);
      boatE.set(0, yaw, bank + flap, 'YXZ');
      boatQ.setFromEuler(boatE);
      boatM.compose(boatPos, boatQ, boatS);
      gullWingL.setMatrixAt(i, boatM);
      boatE.set(0, yaw, bank - flap, 'YXZ');
      boatQ.setFromEuler(boatE);
      boatM.compose(boatPos, boatQ, boatS);
      gullWingR.setMatrixAt(i, boatM);
    }
    gullWingL.instanceMatrix.needsUpdate = true;
    gullWingR.instanceMatrix.needsUpdate = true;
  };
  updateSailboats(0);

  yield 'Buildings';
  // ---- Buildings ----------------------------------------------------------------------
  const plasterMats = new Map<number, THREE.MeshStandardMaterial>();
  const facadeMat = (c: number) => {
    let m = plasterMats.get(c);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: c, map: plaster.map, normalMap: plaster.normalMap, normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: plaster.roughnessMap, roughness: 0.94,
      });
      plasterMats.set(c, m);
    }
    return m;
  };
  const shopGlassMat = new THREE.MeshStandardMaterial({ color: 0x4b647d, roughness: 0.12, metalness: 0.35, envMapIntensity: 1.25, transparent: true, opacity: 0.34 });
  const wallPlasterMat = new THREE.MeshStandardMaterial({
    map: plaster.map, normalMap: plaster.normalMap, normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: plaster.roughnessMap, vertexColors: true, roughness: 0.94,
  });
  patchPlaster(wallPlasterMat);
  const townBuilder = new DirectBuilder(TOWN_Z0);
  const townLayout = SEAFRONT_LAYOUT.districts.find((d) => d.id === 'town')!;
  yield* buildDistrictBlocksSteps(townLayout, {
    groundY: GROUND_Y,
    builder: townBuilder,
    wallMat: wallPlasterMat,
    inst,
    boxes,
    litWindowMat,
    darkWindowMat,
    ironMat: ironM,
    r,
  });
  // The old anise distillery: long low cream halls with red tile roofs and a brick chimney,
  // between the tracks and the promenade near the old pier's root (seafront landmarks in the
  // layout data), with the game's own name for it over the promenade front.
  {
    const dl = SEAFRONT_DISTILLERY;
    const w = dl.x1 - dl.x0, d = dl.z1 - dl.z0;
    const dist = new THREE.Group();
    const distBody = box(w, 7, d, facadeMat(0xe6dcc6));
    distBody.position.set(0, 3.5, 0);
    dist.add(distBody);
    const halls = Math.max(1, Math.round(w / 12));
    for (let i = 0; i < halls; i++) {
      const roofG = new THREE.CylinderGeometry(0.01, d * 0.42, 2.4, 4, 1);
      roofG.rotateY(Math.PI / 4);
      roofG.scale((w / halls) / (d * 0.6), 1, 1);
      const rf = new THREE.Mesh(roofG, M(0xb2563a, 0.9));
      rf.position.set(-w / 2 + (i + 0.5) * (w / halls), 8.2, 0);
      dist.add(rf);
    }
    // Iconic curved green barrel-vault roof hall (visible from the seafront aerial ortho).
    {
      const vaultGeo = new THREE.CylinderGeometry(d * 0.46, d * 0.46, 5.4, 14, 1, false, 0, Math.PI);
      vaultGeo.rotateZ(Math.PI / 2);
      const vault = new THREE.Mesh(vaultGeo, M(0x5a8250, 0.78));
      vault.position.set(1.2, 7.1, 0);
      dist.add(vault);
    }
    // Catalan industrial brick plinth band, pilasters, and arched window surrounds facing the promenade (-z).
    const brickTrim = M(0x9e4d36, 0.88);
    const sillTrim = M(0xd8cdb8, 0.85);
    const distPlinth = box(w + 0.12, 1.05, d + 0.12, brickTrim);
    distPlinth.position.set(0, 0.525, 0);
    dist.add(distPlinth);
    const distCornice = box(w + 0.24, 0.28, d + 0.24, brickTrim);
    distCornice.position.set(0, 6.95, 0);
    dist.add(distCornice);
    for (let x = -w / 2 + 0.8; x <= w / 2 - 0.6; x += 6.8) {
      for (const side of [-1, 1] as const) {
        if (side === 1 && Math.abs(x - (7 - w / 2)) < 2.6) continue;
        const pilaster = box(0.32, 6.8, 0.16, brickTrim);
        pilaster.position.set(x, 3.5, side * (d / 2 + 0.04));
        dist.add(pilaster);
      }
    }
    for (let x = -w / 2 + 2.5; x < w / 2 - 1.5; x += 3.4) {
      for (const side of [-1, 1] as const) {
        // Leave room for the works gate on the street (+z) side.
        if (side === 1 && Math.abs(x - (7 - w / 2)) < 2.6) continue;
        const zFace = side * (d / 2);
        const frame = box(1.72, 2.92, 0.08, brickTrim);
        frame.position.set(x, 3.65, zFace + side * 0.03);
        dist.add(frame);
        const sill = box(1.88, 0.16, 0.22, sillTrim);
        sill.position.set(x, 2.15, zFace + side * 0.08);
        dist.add(sill);
        const win = box(1.4, 2.6, 0.1, darkWindowMat);
        win.position.set(x, 3.6, zFace + side * 0.05);
        dist.add(win);
      }
    }
    shadowed(dist);
    place(dist, (dl.x0 + dl.x1) / 2, GROUND_Y, (dl.z0 + dl.z1) / 2);
    const distSign = new THREE.Mesh(
      new THREE.BoxGeometry(9, 0.95, 0.08),
      new THREE.MeshStandardMaterial({ map: signTexture('Fàbrica del Mono', 'Anís · Destil·leria', '#b2563a', { aspect: 9 / 0.95 }), roughness: 0.6 }),
    );
    place(distSign, (dl.x0 + dl.x1) / 2, GROUND_Y + 5.8, dl.z0 - 0.1);
    // The old works gate on the street side (+z), onto Carrer d'Eduard Maristany.
    const gateWood = M(0x3a2a20, 0.72);
    const gateIron = M(0x2a2f3d, 0.45, 0.55);
    place(box(3.4, 3.2, 0.12, gateWood), dl.x0 + 7, GROUND_Y + 1.6, dl.z1 + 0.06);
    place(box(0.08, 3.2, 0.16, gateIron), dl.x0 + 7, GROUND_Y + 1.6, dl.z1 + 0.08);
    place(box(3.6, 0.18, 0.16, gateIron), dl.x0 + 7, GROUND_Y + 3.16, dl.z1 + 0.08);
    for (const gx of [-1.72, 1.72]) {
      place(box(0.24, 3.3, 0.18, brickTrim), dl.x0 + 7 + gx, GROUND_Y + 1.65, dl.z1 + 0.08);
    }
    for (const hx of [-0.22, 0.22]) {
      place(box(0.06, 0.34, 0.08, M(0xc9a74a, 0.4, 0.7)), dl.x0 + 7 + hx, GROUND_Y + 1.35, dl.z1 + 0.14);
    }
    place(box(4.0, 0.4, 0.16, M(0xb2563a, 0.85)), dl.x0 + 7, GROUND_Y + 3.4, dl.z1 + 0.08);
    boxes.push({ x0: dl.x0, x1: dl.x1, z0: dl.z0, z1: dl.z1, top: 9, kind: 'building' });
    const ch = SEAFRONT_CHIMNEY;
    place(makeChimney(ch.height), (ch.x0 + ch.x1) / 2, GROUND_Y, (ch.z0 + ch.z1) / 2);
  }

  // ---- The strip toward the port (seaward of the tracks) ---------------------------------
  // Clubs, beach bars, two courts, apartment blocks with restaurants below, a tower and an old
  // concrete factory, as on the real seafront past the distillery. Blocks come from the layout
  // data; named fronts are hand-built here. Every business has a made-up name (AGENTS.md rule 6).
  const seafrontLayout = SEAFRONT_LAYOUT.districts.find((d) => d.id === 'seafront')!;
  const seafrontBuilder = new DirectBuilder(-6);
  yield* buildDistrictBlocksSteps(seafrontLayout, {
    groundY: GROUND_Y,
    builder: seafrontBuilder,
    wallMat: wallPlasterMat,
    inst,
    boxes,
    litWindowMat,
    darkWindowMat,
    ironMat: ironM,
    r,
  });
  /** A named shop front on a block's -z (promenade) face: glazing, an awning and a sign board. */
  const namedFront = (x0: number, x1: number, title: string, sub: string, accent: string, tables = 0) => {
    const w = x1 - x0, cx = (x0 + x1) / 2, fz = -10;
    const glass = box(w - 0.6, 2.5, 0.06, shopGlassMat);
    glass.position.set(cx, GROUND_Y + 1.35, fz - 0.03);
    root.add(glass);
    const frame = box(w - 0.3, 0.12, 0.1, M(0x3a3f48, 0.6));
    frame.position.set(cx, GROUND_Y + 2.66, fz - 0.05);
    root.add(frame);
    const aw = box(w - 0.4, 0.06, 1.2, M(new THREE.Color(accent).getHex(), 0.8));
    aw.position.set(cx, GROUND_Y + 3.0, fz - 0.6);
    aw.rotation.x = -0.28;
    root.add(aw);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.5, 0.62, 0.08),
      new THREE.MeshStandardMaterial({ map: signTexture(title, sub, accent, { aspect: (w - 0.5) / 0.62 }), roughness: 0.6 }),
    );
    sign.position.set(cx, GROUND_Y + 3.62, fz - 0.06);
    root.add(sign);
    for (let i = 0; i < tables; i++) {
      const tx = x0 + (w * (i + 0.5)) / tables;
      const chairRy = r() * 3;
      place(makeCafeSet(new THREE.Color(accent).getHex()), tx, GROUND_Y, -11.4, chairRy);
      addCircle(tx, -11.4, 0.5, GROUND_Y + 0.8, 'table', false, false);
      for (const [cx, cz] of cafeChairs(tx, -11.4, chairRy)) addCircle(cx, cz, 0.24, GROUND_Y + 0.87, 'chair', false, false);
    }
  };
  namedFront(120, 127, 'Club de Rem', 'Rem · Caiac', '#2a5aa8');
  namedFront(128.5, 133.5, "L'Esplèndid", 'Bar · Platja', '#3d73c7', 2);
  namedFront(135, 139, 'Mona Beach', 'Cocktails', '#e5487a', 2);
  namedFront(139, 143, 'El Pescaire', 'Peix fresc', '#2f6b4f', 2);
  namedFront(143, 147, 'La Terrasseta', 'Vermut · Tapes', '#b5700a', 2);
  namedFront(276, 280, 'El Mico Feliç', 'Brunch · Cafè', '#8a2f2c', 2);
  namedFront(295, 299, 'Aroma de Sal', 'Arrossos', '#4f6f7a', 2);
  namedFront(301, 304, 'Dolcetta', 'Gelateria', '#e5487a', 1);
  namedFront(306, 310, 'Pizzeria Vesuvi', 'Forn de llenya', '#b5700a', 2);
  r(); r(); // A bar's two tables stood here: the draws stay, so everything built later does too.
  namedFront(357, 364, 'Antiga Fàbrica', 'Futur museu del còmic', '#5a5f66');
  // Footpaths drawn as outlines (x, z): gray sidewalk tiles, and a stone curb along an edge.
  const pave = (points: [number, number][]) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2);
    const P = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / panot.tileMeters, -P.getZ(i) / panot.tileMeters);
    const m = new THREE.Mesh(g, panotMat);
    m.position.y = GROUND_Y + 0.009;
    m.receiveShadow = true;
    root.add(m);
  };
  const paveCurb = (points: [number, number][]) => {
    for (let i = 0; i + 1 < points.length; i++) {
      const [xa, za] = points[i], [xb, zb] = points[i + 1];
      const curb = box(Math.hypot(xb - xa, zb - za) + 0.1, 0.1, 0.18, M(0xc9c4b8, 0.85));
      curb.position.set((xa + xb) / 2, GROUND_Y + 0.05, (za + zb) / 2);
      curb.rotation.y = -Math.atan2(zb - za, xb - xa);
      curb.receiveShadow = true;
      root.add(curb);
    }
  };
  // ---- Carrer d'Eduard Maristany: the street behind the strip ---------------------------------
  // As in the real town, a footpath and a two-lane street run between the strip's buildings and
  // the railway fence (Santtu's walk-through notes: keep it wide open to walk, never squeezed).
  // The strip stands 4 m seaward of the old promenade line to make the room, and the gaps
  // between its blocks lead through. The street ends at the Port Badalona square, past the hotel.
  {
    // It begins where the road from under the tracks comes up (seaRoadGeom.ts).
    const SX0 = BEND.toX, SX1 = EDGE.promE, FOOT0 = -4, FOOT1 = -1.8, ROAD1 = 3.95;
    root.add(ground(SX0, SX1, FOOT1, ROAD1, GROUND_Y + 0.006, asphaltMat, 4));
    // Gentle sweep behind Hotel Marinada into the small roundabout just past the hotel (marina.ts).
    paveCurb([[SX0, FOOT1], [CAR_PARK.x0, FOOT1]]);
    paveCurb([[CAR_PARK.x1, FOOT1], [429.4, FOOT1], [434.0, FOOT1 + 0.15], [SX1 - 0.8, FOOT1 + 0.35]]);
    // A narrow footpath along the railway fence too. It widens under Pont Vermell's stairs, which
    // stand on it (Santtu's note), and the road is a single lane there.
    const RAIL_FOOT = 3.05, WIDE = 0.95, bx0 = 313.6, bx1 = 340.8;
    const railEdge: [number, number][] = [[SX0, RAIL_FOOT], [bx0 - 2, RAIL_FOOT], [bx0, WIDE], [bx1, WIDE], [bx1 + 2, RAIL_FOOT], [SX1 - 1.2, RAIL_FOOT]];
    pave([...railEdge, [SX1, RAIL_FOOT], [SX1, ROAD1 - 0.1], [SX0, ROAD1 - 0.1]]);
    paveCurb(railEdge);
    // A dashed centre line between the two lanes, and solid edge lines.
    const lineM = M(0xf2efe6, 0.8);
    const mid = (FOOT1 + RAIL_FOOT) / 2;
    for (let x = SX0 + 1; x < SX1 - 6.5; x += 5) {
      if (x + 2.6 > bx0 - 3 && x < bx1 + 3) continue;
      const dash = box(2.6, 0.01, 0.12, lineM);
      dash.position.set(x + 1.3, GROUND_Y + 0.012, mid);
      root.add(dash);
    }
    for (const [ex0, ex1, ez] of [[CAR_PARK.x1 + 0.5, 433.5, FOOT1 + 0.3], [SX0 + 0.5, bx0 - 2, RAIL_FOOT - 0.3], [bx0, bx1, WIDE - 0.3], [bx1 + 2, 433.5, RAIL_FOOT - 0.3]]) {
      const edgeLine = box(ex1 - ex0, 0.01, 0.1, lineM);
      edgeLine.position.set((ex0 + ex1) / 2, GROUND_Y + 0.012, ez);
      root.add(edgeLine);
    }
    // Pedestrian crosswalk at the hotel entrance before the roundabout.
    for (let z = FOOT1 + 0.55; z < RAIL_FOOT - 0.35; z += 0.85) {
      const stripe = box(2.0, 0.01, 0.42, lineM);
      stripe.position.set(SX1 - 2.4, GROUND_Y + 0.013, z + 0.2);
      root.add(stripe);
    }
    // Street furniture along Eduard Maristany's footpath so the 150 m corridor feels lived-in
    // while keeping both car lanes and the footpath clear for walking.
    const sb = seafrontBuilder;
    const postCol = 0x2f3644, potCol = 0xb86446, bushCol = 0x4f7f44, woodCol = 0x8a5e3c, binCol = 0x4a5364;
    for (const lx of [127.8, 150, 187, 213, 231, 257.2, 273, 298, 332, 348.4, 375.6, 394.8, 412.6, 428.4]) {
      const lz = FOOT1 - 0.25;
      sb.addBox(lx - 0.07, GROUND_Y, lz - 0.07, lx + 0.07, GROUND_Y + 4.4, lz + 0.07, postCol);
      sb.addBox(lx - 0.06, GROUND_Y + 4.25, lz - 0.06, lx + 0.06, GROUND_Y + 4.4, lz + 0.65, postCol);
      sb.addBox(lx - 0.16, GROUND_Y + 4.18, lz + 0.48, lx + 0.16, GROUND_Y + 4.30, lz + 0.82, 0xfff0c4);
      circles.push({ x: lx, z: lz, r: 0.18, top: GROUND_Y + 4.4, kind: 'lamp', canPee: true, canWhirl: true, marked: false });
    }
    for (const px of [125.6, 140, 191, 210, 235, 247, 261, 282, 303, 334, 344, 355, 369, 384, 402]) {
      const pz = FOOT0 + 0.38;
      sb.addBox(px - 0.42, GROUND_Y, pz - 0.32, px + 0.42, GROUND_Y + 0.52, pz + 0.32, potCol);
      sb.addBox(px - 0.34, GROUND_Y + 0.48, pz - 0.24, px + 0.34, GROUND_Y + 0.92, pz + 0.24, bushCol);
    }
    for (const bx of [148, 186.6, 231.4, 250.6, 257.6]) {
      // Pedestrian bollards framing the wider passage openings onto the promenade.
      const bz = FOOT1 - 0.22;
      sb.addBox(bx - 0.08, GROUND_Y, bz - 0.08, bx + 0.08, GROUND_Y + 0.78, bz + 0.08, postCol);
      circles.push({ x: bx, z: bz, r: 0.14, top: GROUND_Y + 0.8, kind: 'bollard', canPee: true, canWhirl: true, marked: false });
    }
    // Bollards past the car park: from here on the street is for people on foot.
    for (const bp of MARISTANY_WEST_BOLLARDS) {
      sb.addBox(bp.x - 0.08, GROUND_Y, bp.z - 0.08, bp.x + 0.08, GROUND_Y + 0.8, bp.z + 0.08, postCol);
      sb.addBox(bp.x - 0.085, GROUND_Y + 0.62, bp.z - 0.085, bp.x + 0.085, GROUND_Y + 0.7, bp.z + 0.085, 0xf2efe6);
      circles.push({ x: bp.x, z: bp.z, r: 0.14, top: GROUND_Y + 0.82, kind: 'bollard', canPee: true, canWhirl: true, marked: false });
    }
    for (const wx of [134.2, 205, 249, 292, 336.5, 374, 411.4]) {
      const wz = FOOT0 + 0.35;
      sb.addBox(wx - 0.22, GROUND_Y, wz - 0.22, wx + 0.22, GROUND_Y + 0.82, wz + 0.22, binCol);
    }
    // Two street benches tucked against blank wall spans facing the road.
    for (const bx of [199, 241, 286]) {
      const bz = FOOT0 + 0.45;
      sb.addBox(bx - 0.9, GROUND_Y + 0.40, bz - 0.22, bx + 0.9, GROUND_Y + 0.48, bz + 0.22, woodCol);
      sb.addBox(bx - 0.9, GROUND_Y + 0.48, bz - 0.22, bx + 0.9, GROUND_Y + 0.88, bz - 0.14, woodCol);
      sb.addBox(bx - 0.8, GROUND_Y, bz - 0.18, bx - 0.68, GROUND_Y + 0.42, bz + 0.18, postCol);
      sb.addBox(bx + 0.68, GROUND_Y, bz - 0.18, bx + 0.8, GROUND_Y + 0.42, bz + 0.18, postCol);
      boxes.push({ x0: bx - 0.92, x1: bx + 0.92, z0: bz - 0.26, z1: bz + 0.26, top: GROUND_Y + 0.9, kind: 'bench' });
    }
    // Bike rack near Plaça del Pati de Vela.
    for (let i = 0; i < 4; i++) {
      const rx = 307.5 + i * 0.7;
      const rz = FOOT1 - 0.35;
      sb.addBox(rx - 0.04, GROUND_Y, rz - 0.25, rx + 0.04, GROUND_Y + 0.72, rz - 0.18, postCol);
      sb.addBox(rx - 0.04, GROUND_Y, rz + 0.18, rx + 0.04, GROUND_Y + 0.72, rz + 0.25, postCol);
      sb.addBox(rx - 0.04, GROUND_Y + 0.65, rz - 0.25, rx + 0.04, GROUND_Y + 0.72, rz + 0.25, postCol);
    }
  }
  // ---- Plaça del Pati de Vela ------------------------------------------------------------
  // Between Pizzeria Vesuvi and Antiga Fàbrica (Santtu's walk-through note): a square open to the
  // promenade, a dog park on a sloped lawn, a
  // bronze statue on a tall plinth, and behind the street Pont Vermell, the red footbridge over the
  // railway to the Rambla (pontVermell.ts; walkable shapes in patiDeVelaGeom.ts).
  {
    if (Math.abs(PATI_GROUND_Y - GROUND_Y) > 1e-9) throw new Error('patiDeVelaGeom ground level is out of step');
    // Light sandstone paving marks the square off the promenade's pavers.
    const patiSlab = slabTexture('#d9cbb0', 'rgba(95,82,62,0.38)');
    const patiStoneMat = new THREE.MeshStandardMaterial({
      map: patiSlab.map, normalMap: patiSlab.normalMap, normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: patiSlab.roughnessMap, roughness: 0.9,
    });
    patiStoneMat.userData.noFade = true;
    const patiGround = ground(PATI.x0, PATI.x1, PATI.z0, PATI.z1, GROUND_Y + 0.004, patiStoneMat, patiSlab.tileMeters);
    patiGround.userData.baked = true;
    root.add(patiGround);
    const stoneM = M(0xd8d0c0, 0.85);
    // The bronze statue on its tall stone plinth (an unnamed figure), with the square's name plate.
    const st = PATI_STATUE;
    const plinth = box(1.3, st.plinth, 1.3, stoneM);
    plinth.position.set(st.x, GROUND_Y + st.plinth / 2, st.z);
    root.add(plinth);
    const cap = box(1.5, 0.18, 1.5, M(0xc9c1b0, 0.8));
    cap.position.set(st.x, GROUND_Y + st.plinth + 0.09, st.z);
    root.add(cap);
    const bronze = M(0x6e5530, 0.4, 0.75);
    const fig = new THREE.Group();
    for (const s of [-1, 1]) {
      const leg = cyl(0.11, 0.09, 0.9, bronze, 8);
      leg.position.set(0, 0.45, s * 0.13);
      fig.add(leg);
    }
    const coat = cyl(0.2, 0.3, 0.85, bronze, 10);
    coat.position.y = 1.15;
    fig.add(coat);
    const chest = cyl(0.24, 0.2, 0.5, bronze, 10);
    chest.position.y = 1.75;
    fig.add(chest);
    const head = sphere(0.14, bronze, 10, 8);
    head.position.y = 2.15;
    fig.add(head);
    fig.add(rod(new THREE.Vector3(0, 1.9, 0.26), new THREE.Vector3(0.55, 2.35, 0.32), 0.06, bronze, 6));
    fig.add(rod(new THREE.Vector3(0, 1.9, -0.26), new THREE.Vector3(0.05, 1.35, -0.3), 0.06, bronze, 6));
    fig.scale.setScalar(1.15);
    // Facing the promenade (-z).
    place(fig, st.x, GROUND_Y + st.plinth + 0.18, st.z, Math.PI / 2);
    boxes.push({ x0: st.x - 0.75, x1: st.x + 0.75, z0: st.z - 0.75, z1: st.z + 0.75, top: GROUND_Y + st.plinth + 2.8, kind: 'statue' });
    const namePlate = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.34, 0.04),
      new THREE.MeshStandardMaterial({ map: signTexture('Plaça del Pati de Vela', 'Badalona', '#2a5aa8', { aspect: 1.1 / 0.34 }), roughness: 0.6 }),
    );
    place(namePlate, st.x, GROUND_Y + 1.6, st.z - 0.67);

    // Pont Vermell, the red footbridge behind the square.
    buildPontVermell(root, boxes);

    // The two dog parks: sloped lawns held by a wall that steps down along the long edge.
    const parkWall = (x0: number, x1: number, z0: number, z1: number, height: number) => {
      const w = box(x1 - x0, height, z1 - z0, stoneM);
      w.position.set((x0 + x1) / 2, GROUND_Y + height / 2, (z0 + z1) / 2);
      w.castShadow = true;
      root.add(w);
      if (height > 0.3) boxes.push({ x0, x1, z0, z1, top: GROUND_Y + height, kind: 'wall' });
    };
    for (const [k, lawn] of DOG_PARKS.entries()) {
      const cols = lawnColumns(lawn), half = 0.13, h = (z: number) => lawnY(lawn, z) - GROUND_Y + 0.1;
      // A side wall climbs with the grass in short lengths.
      const side = (x: number, z0: number, z1: number) => {
        const n = Math.max(1, Math.round((z1 - z0) / 0.8)), d = (z1 - z0) / n;
        for (let i = 0; i < n; i++) parkWall(x - half, x + half, z0 + i * d, z0 + (i + 1) * d, h(z0 + (i + 1) * d));
      };
      for (const [i, [x0, x1, z1]] of cols.entries()) {
        root.add(ground(x0, x1, lawn.z0, z1, 0, grassMat, 3, 1, 3, (_x, z) => lawnY(lawn, z) + 0.01));
        parkWall(x0 - half, x1 + half, z1 - half, z1 + half, h(z1));
        const next = cols[i + 1]?.[2] ?? lawn.z0;
        if (next < z1) side(x1, next, z1);
      }
      side(lawn.x0, lawn.z0, lawn.ends[0]);
      root.add(grassTufts(17 + k * 6, cols.map(([x0, x1, z1]) => [x0 + 0.1, x1 - 0.1, lawn.z0, z1 - 0.2] as const), (_x, z) => lawnY(lawn, z) + 0.01, 0.6));
      // A few shrubs up against the wall, and a sign at the foot of the grass.
      for (const [i, c] of [0, 2, 3, 5].entries()) {
        const [x0, x1, z1] = cols[c], tx = x0 + (x1 - x0) * (0.3 + 0.13 * i), tz = z1 - 0.7, big = 0.42 + 0.05 * (i % 3);
        const y = lawnY(lawn, tz);
        place(makeShrub(300 + k * 10 + i, big, big * 1.15), tx, y + big * 0.8, tz);
        circles.push({ x: tx, z: tz, r: big * 0.85, top: y + big * 1.8, kind: 'bush', canPee: true, canWhirl: false, marked: false });
      }
      const sx = lawn.x0 + lawn.step * lawn.ends.length + 0.7, sz = lawn.z0 + 0.4;
      place(cyl(0.04, 0.04, 1.6, M(0x2f3644, 0.6, 0.4), 8), sx, GROUND_Y + 0.8, sz);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.3, 0.04),
        new THREE.MeshStandardMaterial({ map: signTexture('Àrea de gossos', 'Gespa · Pipicà', '#3f7a4a', { aspect: 0.72 / 0.3 }), roughness: 0.6 }),
      );
      place(sign, sx, GROUND_Y + 1.5, sz - 0.05, Math.PI);
      circles.push({ x: sx, z: sz, r: 0.12, top: GROUND_Y + 1.7, kind: 'pole', canPee: true, canWhirl: true, marked: false });
    }
    // FUR-GONETA mobile grooming van parked beside the Rambla dog park (visuals + animation in furgoneta.ts).
    boxes.push({ ...FURGONETA_BOUNDS, kind: 'furgoneta' });
    for (const w of FURGONETA_WHEELS) {
      circles.push({ x: w.x, z: w.z, r: FURGONETA_WHEEL_R, top: GROUND_Y + FURGONETA_WHEEL_R * 2, kind: 'furgoneta', canPee: true, canWhirl: false, marked: false });
    }
  }

  // Red-and-white sports court beside Fàbrica del Mono (ICGC aerial ortho: pale concrete court
  // with terracotta-red semi-circular keys, red center circle, and red lines).
  {
    const { x0: CX0, x1: CX1, z0: CZ0, z1: CZ1 } = PROM_COURT;
    const cmx = (CX0 + CX1) / 2, cmz = (CZ0 + CZ1) / 2, cw = CX1 - CX0, cd = CZ1 - CZ0;
    const courtM = M(0xede7db, 0.84);
    courtM.userData.noFade = true;
    const courtGround = ground(CX0, CX1, CZ0, CZ1, GROUND_Y + 0.008, courtM, 4);
    courtGround.userData.noFade = true;
    root.add(courtGround);
    const redPaint = M(0xc84540, 0.78);
    redPaint.userData.noFade = true;
    // The road that loops round it, down from the street and back (promenadeGeom.ts): asphalt between low curbs.
    {
      const L = COURT_LOOP, w = L.width, zi = L.z0 + w, grey = M(0xc9c4b8, 0.85), white = M(0xf2efe6, 0.8);
      for (const [a, b, c, d] of [[L.x0, L.x0 + w, zi, L.z1], [L.x1 - w, L.x1, zi, L.z1], [L.x0, L.x1, L.z0, zi]]) root.add(ground(a, b, c, d, GROUND_Y + 0.0075, asphaltMat, 4));
      const strip = (m: THREE.Material, w2: number, d2: number, h: number, x: number, z: number) => {
        const s = box(w2, h, d2, m);
        s.position.set(x, GROUND_Y + h / 2, z);
        s.receiveShadow = true;
        root.add(s);
      };
      for (const x of [L.x0 - 0.08, L.x1 + 0.08]) strip(grey, 0.16, L.z1 - L.z0 + 0.16, 0.09, x, (L.z0 + L.z1) / 2);
      strip(grey, L.x1 - L.x0, 0.16, 0.09, (L.x0 + L.x1) / 2, L.z0 - 0.08);
      // The bus's box, and where the way back meets the street.
      for (const s of [-1.3, 1.3]) strip(white, 0.1, 9.2, 0.012, COURT_BUS.x + s, COURT_BUS.z);
      for (const z of [-10.98, -1.82]) strip(white, 2.6, 0.1, 0.012, COURT_BUS.x, z);
      for (let k = 0; k < 4; k++) strip(white, 0.36, 0.2, 0.012, L.x1 - w + 0.45 + k * 0.7, L.z1 - 0.3);
      place(makeCar('bus', 0, false), COURT_BUS.x, GROUND_Y + 0.012, COURT_BUS.z, Math.PI / 2);
      boxes.push({ x0: COURT_BUS.x - 1.1, x1: COURT_BUS.x + 1.1, z0: COURT_BUS.z - 4.2, z1: COURT_BUS.z + 4.2, top: GROUND_Y + 2.9, kind: 'car' });
      const stop = new THREE.Group();
      stop.add(rod(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 2.6, 0), 0.04, M(0x4a5364, 0.5, 0.4), 8));
      const flag = box(0.06, 0.42, 0.42, M(0xc23b32, 0.6));
      flag.position.set(0, 2.42, 0.2);
      stop.add(flag);
      place(stop, L.x0 - 0.5, GROUND_Y, -4.4);
      addCircle(L.x0 - 0.5, -4.4, 0.1, GROUND_Y + 2.7, 'pole', true, true);
    }
    // Outer court lines and center line.
    for (const lz of [CZ0 + 0.28, CZ1 - 0.28]) {
      const l = box(cw - 0.56, 0.01, 0.08, redPaint);
      l.position.set(cmx, GROUND_Y + 0.014, lz);
      root.add(l);
    }
    for (const lx of [CX0 + 0.28, CX1 - 0.28, cmx]) {
      const l = box(0.08, 0.01, cd - 0.56, redPaint);
      l.position.set(lx, GROUND_Y + 0.014, cmz);
      root.add(l);
    }
    // Red center disc and two terracotta-red semi-circular keys facing inward.
    const centerDisc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 18), redPaint);
    centerDisc.rotation.x = -Math.PI / 2;
    centerDisc.position.set(cmx, GROUND_Y + 0.015, cmz);
    root.add(centerDisc);
    for (const [kx, startAng] of [[CX0 + 0.28, -Math.PI / 2], [CX1 - 0.28, Math.PI / 2]] as const) {
      const keyArc = new THREE.Mesh(new THREE.CircleGeometry(1.45, 18, startAng, Math.PI), redPaint);
      keyArc.rotation.x = -Math.PI / 2;
      keyArc.position.set(kx, GROUND_Y + 0.015, cmz);
      root.add(keyArc);
    }
    // Low flush concrete curb framing the back and sides (promenade side stays open).
    const curbM = M(0xd2cbc0, 0.88);
    const backCurb = box(cw + 0.2, 0.14, 0.18, curbM);
    backCurb.position.set(cmx, GROUND_Y + 0.07, CZ1 + 0.09);
    root.add(backCurb);
    for (const sx of [CX0 - 0.09, CX1 + 0.09]) {
      const sideCurb = box(0.18, 0.14, cd, curbM);
      sideCurb.position.set(sx, GROUND_Y + 0.07, cmz);
      root.add(sideCurb);
    }
    for (const [hx, dir] of [[CX0 + 0.5, 1], [CX1 - 0.5, -1]] as const) {
      const hz = cmz;
      root.add(rod(new THREE.Vector3(hx, GROUND_Y, hz), new THREE.Vector3(hx, GROUND_Y + 3.3, hz), 0.07, M(0x3a3f48, 0.5, 0.5), 8));
      const board = box(0.06, 1.0, 1.6, M(0xf4f1ea, 0.6));
      board.position.set(hx + dir * 0.35, GROUND_Y + 3.3, hz);
      root.add(board);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 6, 16), M(0xe86a1a, 0.5, 0.4));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(hx + dir * 0.65, GROUND_Y + 3.05, hz);
      root.add(rim);
      addCircle(hx, hz, 0.12, GROUND_Y + 3.6, 'pole', true, true);
    }
  }

  // Plaça de l'Anís del Mono: the warm compacted-sand square with scattered Mediterranean trees
  // between Fàbrica del Mono (x1 = 212) and the Pont del Petroli.
  {
    const { x0, x1, z0, z1 } = ANIS_SQUARE;
    const alberoM = M(0xdac396, 0.94);
    alberoM.userData.noFade = true;
    const sq = ground(x0, x1, z0, z1, GROUND_Y + 0.006, alberoM, 4);
    sq.userData.noFade = true;
    root.add(sq);
    // Low stone border strip framing the gravel square.
    const edgeM = M(0xd2cbc0, 0.88);
    for (const ez of [z0, z1]) {
      const b = box(x1 - x0 + 0.24, 0.03, 0.18, edgeM);
      b.position.set((x0 + x1) / 2, GROUND_Y + 0.015, ez);
      root.add(b);
    }
    for (const ex of [x0, x1]) {
      const b = box(0.18, 0.03, z1 - z0, edgeM);
      b.position.set(ex, GROUND_Y + 0.015, (z0 + z1) / 2);
      root.add(b);
    }
    for (const [i, t] of ANIS_SQUARE_TREES.entries()) {
      const built = t.kind === 'palm' ? makeSmallSquarePalm(620 + i * 19) : makeCoastalTree(660 + i * 23);
      place(built.group, t.x, GROUND_Y, t.z);
      addCircle(t.x, t.z, built.radius, GROUND_Y + 5.2, t.kind === 'palm' ? 'palm' : 'tree', true, false);
    }
    // Sea-facing concrete-and-timber park bench on the inland edge of the square.
    const sb = new THREE.Group();
    const blk = box(2.1, 0.42, 0.56, M(0xd8d2c4, 0.9));
    blk.position.y = 0.21;
    sb.add(blk);
    const seat = box(2.1, 0.06, 0.56, M(0x8c7362, 0.85));
    seat.position.y = 0.45;
    sb.add(seat);
    shadowed(sb);
    place(sb, ANIS_SQUARE_BENCH.x, GROUND_Y, ANIS_SQUARE_BENCH.z);
    boxes.push({
      x0: ANIS_SQUARE_BENCH.x - 1.05, x1: ANIS_SQUARE_BENCH.x + 1.05,
      z0: ANIS_SQUARE_BENCH.z - 0.3, z1: ANIS_SQUARE_BENCH.z + 0.3,
      top: GROUND_Y + 0.48, kind: 'bench',
    });
  }
  // Beach bars on the sand in front of the strip.
  for (const [bx, bz, title, accent] of [[142, -30, 'Xiringuito Candela', 0xe5487a], [201, -31, 'Xiringuito Sol', 0xffb020], [326, -30, 'Xiringuito La Ona', 0x1fc9b7]] as const) {
    const y = sandFloor(bz);
    place(makeBeachBar(title, accent), bx, y, bz);
    boxes.push({ x0: bx - 2.1, x1: bx + 2.1, z0: bz - 1.4, z1: bz + 1.6, top: y + 3, kind: 'building' });
  }

  // Pale steel arches from wall to wall over Carrer del Mar, the round boat signs near its ends, and
  // bunting along the middle stretch and over the side streets (from walking videos).
  root.add(makeMarSigns(standing(townLayout.blocks), GROUND_Y, { boats: [36.8, 97.6] }));
  for (const z of [36.8, 47, 58.5, 66, 76.5, 84.5, 97.6]) place(makeStreetArch(7), 0, GROUND_Y, z);
  for (let z = 57; z < 82; z += 6) {
    root.add(makeBunting(new THREE.Vector3(-3.5, GROUND_Y + 6.2, z), new THREE.Vector3(3.5, GROUND_Y + 6.4, z + 2.5)));
  }
  for (const z of [53, 71, 89]) {
    root.add(makeBunting(new THREE.Vector3(8, GROUND_Y + 5.8, z - 3), new THREE.Vector3(8, GROUND_Y + 5.8, z + 3)));
    root.add(makeBunting(new THREE.Vector3(-8, GROUND_Y + 5.8, z - 3), new THREE.Vector3(-8, GROUND_Y + 5.8, z + 3)));
  }

  yield 'Town furniture and quest props';
  // ---- Town furniture and quest props ----------------------------------------------
  for (const z of [36, 94]) {
    for (const sx of [-2.6, 2.6]) {
      place(makeBollard(), sx, GROUND_Y, z);
      addCircle(sx, z, 0.12, GROUND_Y + 0.85, 'bollard', true, false);
    }
  }
  // Fanal-style lanterns along the side streets (whirlable).
  for (const [x, z] of [[-10, 50.4], [10, 55.6], [-24, 55.6], [24, 50.4], [-12, 73.6], [14, 68.4], [-26, 68.4], [-10, 86.4], [12, 91.6], [26, 86.4]]) {
    addLamp(makeLanternPost(), x, GROUND_Y, z);
  }
  // The back square: plane trees round the sides, benches facing in, a fountain in the middle.
  {
    const x0 = -94, step = 14, spotsX = [0, 1, 2, 3].map((i) => x0 + i * step);
    for (const [i, x] of spotsX.entries()) for (const z of [67, 95]) {
      const t = makePlaneTree(960 + i * 2 + (z > 80 ? 1 : 0));
      place(t.group, x, GROUND_Y, z);
      addCircle(x, z, t.radius, GROUND_Y + 4, 'tree', true, false);
      if (i === 3) continue;
      const bx = x + step / 2;
      place(makeBench(), bx, GROUND_Y, z, z < 80 ? 0 : Math.PI);
      boxes.push({ x0: bx - 0.95, x1: bx + 0.95, z0: z - 0.35, z1: z + 0.35, top: GROUND_Y + 0.5, kind: 'bench' });
    }
    place(makeFountain(), -73, GROUND_Y, 82);
    addCircle(-73, 82, 0.25, GROUND_Y + 1.1, 'fountain', true, false);
    for (const x of [-87, -59]) addLamp(makeLanternPost(), x, GROUND_Y, 81);
  }
  place(makeContainers(), 30, GROUND_Y, 73.2, Math.PI);
  boxes.push({ x0: 22.6, x1: 30.8, z0: 72.4, z1: 74, top: GROUND_Y + 1.6, kind: 'containers' });
  for (const [x, z] of [[-30, 50.6], [28, 86.6], [-3, 55.2], [3, 73.4], [-3, 91.4]]) {
    place(makeBin(), x, GROUND_Y, z);
    addCircle(x, z, 0.25, GROUND_Y + 0.9, 'bin', true, false);
  }
  // A quiet bench in side street B (east) where the kid's ball rolled under.
  place(makeBench(), 24, GROUND_Y, 73.4, Math.PI);
  boxes.push({ x0: 23.1, x1: 24.9, z0: 72.9, z1: 73.9, top: GROUND_Y + 0.5, kind: 'bench', face: [0, -1] });
  // Shop signs for the quest shops.
  const sideSign = (title: string, sub: string, color: string, x: number, z: number, ry: number) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.7, 0.1), new THREE.MeshStandardMaterial({ map: signTexture(title, sub, color, { aspect: 3.4 / 0.7 }) }));
    place(s, x, GROUND_Y + 3.4, z, ry);
  };
  const kidBalcony = box(1.8, 0.14, 0.8, M(0xb4ada0, 0.85));
  kidBalcony.position.set(-14, GROUND_Y + 4.18, 91.6);
  root.add(kidBalcony);
  for (let i = 0; i <= 8; i++) root.add(rod(new THREE.Vector3(-14.85 + i * 0.21, GROUND_Y + 4.25, 91.25), new THREE.Vector3(-14.85 + i * 0.21, GROUND_Y + 5.1, 91.25), 0.012, ironM, 4));
  root.add(rod(new THREE.Vector3(-14.9, GROUND_Y + 5.1, 91.25), new THREE.Vector3(-13.1, GROUND_Y + 5.1, 91.25), 0.025, ironM, 4));
  sideSign('Fruiteria', 'Fruita i verdura', '#8bcb3c', -12, 50.15, 0);
  sideSign('Forn de pa', 'Pa · Coques · Galetes', '#ffb020', 12, 50.15, 0);
  // Monkey-selfie mural in side street B (a nod to the real one nearby).
  const mural = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), new THREE.MeshStandardMaterial({ map: paintTexture(drawSelfieMural, 1280, 512), roughness: 0.9 }));
  place(mural, 15, GROUND_Y + 3.0, 68.06, 0);

  yield 'Borders: works';
  // ---- Borders: works ------------------------------------------------------------------
  const obresLine = (x0: number, z0: number, x1: number, z1: number, cones = true, y = GROUND_Y) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 3.5));
    const ang = Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      place(makeHeras(len / n), x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t, -ang);
    }
    boxes.push({ x0: Math.min(x0, x1) - 0.15, x1: Math.max(x0, x1) + 0.15, z0: Math.min(z0, z1) - 0.15, z1: Math.max(z0, z1) + 0.15, top: 9, kind: 'fence' });
    if (cones) for (let i = 0; i <= n; i += 2) {
      const t = i / n;
      toppleSpecs.push({
        id: `cone-${toppleSpecs.length}`,
        kind: 'cone',
        x: x0 + (x1 - x0) * t - Math.sin(ang) * 0.9,
        y,
        z: z0 + (z1 - z0) * t + Math.cos(ang) * 0.9,
      });
    }
  };
  // Light traffic cones at works edges and the underpass mouth, toppleable at zoomies speed.
  for (const [cx, cz] of [[-2.9, -4.4], [2.9, -4.4]] as const) {
    toppleSpecs.push({ id: `cone-${toppleSpecs.length}`, kind: 'cone', x: cx, y: GROUND_Y, z: cz });
  }
  // (The top of Carrer del Mar is open now: it leads on to Plaça del Mercat, plaza.ts.)
  // Side street B's -x end is open too: it leads into the back square. The +x ends open onto
  // Avinguda d'en Martí Pujol (pujol.ts).
  for (const z of [53, 89]) obresLine(-34, z - 3, -34, z + 3, false);
  placeExcavator(-38, 89, 1.2);
  // The Rambla's -x end runs out into the coast road; its +x end runs on past Avinguda de la Fàbrica (fabrica.ts) and the
  // streets of Carrer del Progrés into Canal i Galeria (gorg.ts), with a fingerpost before the canal.
  // Past that Carrer de Martí i Julià, at the edge of town, leads up to Carrer de Sant Bru; the coast road's pavements are closed.
  for (const [a, b] of [[14.6, 19.6], [31.4, 36.6]]) obresLine(EDGE_END.x0, a, EDGE_END.x0, b, false);
  place(makeFingerpost([
    { title: 'Sant Pau · Prim', sub: 'Carrers vells', color: '#e3b45c', angle: Math.PI / 2 },
    { title: 'Rambla · Centre', sub: 'Metro · Estació', color: '#ffb020', angle: 0 },
  ]), -112, GROUND_Y, 31.6);
  addCircle(-112, 31.6, 0.14, GROUND_Y + 3.2, 'pole', true, true);
  place(makeFingerpost([
    { title: 'Canal · Galeria', sub: 'Passeig · Pista', color: '#1fc9b7', angle: 0 },
    { title: 'Rambla · Centre', sub: 'Metro · Estació', color: '#ffb020', angle: Math.PI },
  ]), EDGE.ramblaE - 8, GROUND_Y, 31.6);
  addCircle(EDGE.ramblaE - 8, 31.6, 0.14, GROUND_Y + 3.2, 'pole', true, true);
  place(makeFingerpost([
    { title: 'Av. de la Fàbrica', sub: 'Forn · Xemeneia', color: '#d98c2b', angle: 0 },
    { title: 'Estació · Centre', sub: 'Metro · Platja', color: '#ffb020', angle: Math.PI },
  ]), EDGE.fabricaPost, GROUND_Y, 28.3);
  addCircle(EDGE.fabricaPost, 28.3, 0.14, GROUND_Y + 3.2, 'pole', true, true);
  // The promenade runs on past the old pier into the port (marina.ts) at the breakwater's root,
  // and northeast toward Montgat to an end rail.
  obresLine(EDGE.west, -19.6, EDGE.west, 3.6);
  {
    place(makeFingerpost([
      { title: 'Port · Espigó', sub: 'Boats · Far', color: '#3d73c7', angle: 0 },
      { title: 'Platja', sub: 'Passeig · Pier', color: '#ffb020', angle: Math.PI },
    ]), 428.4, GROUND_Y, -12.6);
    addCircle(428.4, -12.6, 0.14, GROUND_Y + 3.2, 'pole', true, true);
  }
  // Hotel Marinada at the root of the port (hotelMarinada.ts): a white courtyard podium with
  // timber louvers and green terraces under a tall white tower with angled yacht-sail fins and a
  // blue rooftop infinity pool. In front of it: the big pale open square with darker round trees
  // toward the beach/breakwater, and the warm yellow square with a grid of small palms.
  buildHotelMarinada(root, boxes, { groundY: GROUND_Y, grassMat, deckMat });
  {
    // Loose cluster of darker round coastal trees on the big pale open square (clear of the beach
    // ramp at x 420 and leaving a wide sunlit walk along Antiga Fàbrica at z -14..-10).
    COASTAL_TREES.forEach(([tx, tz], i) => {
      const tree = makeCoastalTree(701 + i * 13);
      place(tree.group, tx, GROUND_Y, tz, i * 1.1);
      addCircle(tx, tz, tree.radius, GROUND_Y + 4.2, 'tree', true, false);
    });
    // Seaward half of the yellow palm square in front of Hotel Marinada: a neat 3 x 3 grid of small
    // palms continuing into marina.ts across x 438.
    let pIdx = 0;
    for (const px of HOTEL_PALM_XS) {
      for (const pz of HOTEL_PALM_ZS) {
        const palm = makeSmallSquarePalm(811 + pIdx * 17);
        place(palm.group, px, GROUND_Y, pz, pIdx * 0.9);
        addCircle(px, pz, palm.radius, GROUND_Y + 2.8, 'tree', true, false);
        pIdx++;
      }
    }
  }
  // ---- The little street on the inland side of Pont Vermell ------------------------------------
  // One lane, down from Carrer de la República Argentina and along the tracks to Carrer de Ponent, with
  // the stairs on a narrow footpath between it and the fence (Santtu's note).
  {
    const LX0 = 311.4, LX1 = 314.6, Z0 = TRACK_LANE.z - TRACK_LANE.half, Z1 = TRACK_LANE.z + TRACK_LANE.half, PX0 = PONENT.x - PONENT.half, PX1 = PONENT.x + PONENT.half;
    pave([[LX0 - 1.4, 14.25], [432, 14.25], [432, 34], [PX1, 34], [PX1, Z0], [LX0, Z0], [LX0, 34], [LX0 - 1.4, 34]]);
    pave([[LX1, Z1], [PX0, Z1], [PX0, 34], [421.5, 34], [421.5, Z1 + 1.1], [LX1 + 1.05, Z1 + 1.1], [LX1 + 1.05, 34], [LX1, 34]]);
    yield* layRoads(root, { groundY: GROUND_Y, ground, addBox: (b) => { boxes.push(b as BoxCollider); } }, { x0: 300, x1: 432, z0: 14, z1: 34 });
    // One way: an arrow on the asphalt each side of the bridge.
    const lineM = M(0xf2efe6, 0.8);
    for (const ax of [324.5, 334.5, 360, 392]) {
      const shaft = box(1.5, 0.01, 0.12, lineM);
      shaft.position.set(ax, GROUND_Y + 0.026, TRACK_LANE.z);
      root.add(shaft);
      const head = new THREE.Mesh(new THREE.CircleGeometry(0.34, 3).rotateX(-Math.PI / 2), lineM);
      head.position.set(ax + 0.9, GROUND_Y + 0.03, TRACK_LANE.z);
      root.add(head);
    }
  }
  placeExcavator(97, 22, -1.4);
  // Rock breakwaters close the beach.
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rockMats = [M(0xb8b4aa, 0.95, 0, { flatShading: true }), M(0x9a968e, 0.95, 0, { flatShading: true }), M(0xc9c4b8, 0.95, 0, { flatShading: true })];
  /**
   * Rows of boulders on the sand, centered on x, from z0 down to z1. `skip` drops a row's
   * meshes; `maxTop` caps how high a rock (center z, size s) may reach. Every rock draws its
   * random numbers whether it is skipped or not, so the shared rng sequence (and with it every
   * district built later) stays the same.
   */
  const rocksAt = (x: number, z0: number, z1: number, wdt = 3, opt?: { skip?: (z: number) => boolean; maxTop?: (z: number, s: number) => number }) => {
    for (let z = z0; z > z1; z -= 1.6) {
      for (let k = 0; k < wdt; k++) {
        const s = 0.9 + r() * 0.9;
        const rx = r() * 3, ry = r() * 3, rz = r() * 3;
        const px = x + (k - (wdt - 1) / 2) * 1.6 + (r() - 0.5);
        const pz = z + (r() - 0.5);
        if (opt?.skip?.(z)) continue;
        let py = Math.max(sandFloor(z), WATER_Y - 0.6) + s * 0.5;
        // A rock scaled (1.2s, s, s) and freely rotated reaches up to 1.2s from its center.
        if (opt?.maxTop) py = Math.min(py, opt.maxTop(pz, s) - 1.2 * s);
        const rock = new THREE.Mesh(rockGeo, rockMats[k % 3]);
        rock.scale.set(s * 1.2, s, s);
        rock.rotation.set(rx, ry, rz);
        rock.position.set(px, py, pz);
        rock.castShadow = true;
        rock.receiveShadow = true;
        root.add(rock);
      }
    }
  };
  // (The +x end of the beach is the spit of rocks by the port's rise, portRise.ts.)
  for (const ex of [EDGE.groinW]) {
    rocksAt(ex, -20.5, -80);
    boxes.push({ x0: ex - 3, x1: ex + 3, z0: -90, z1: -20.3, top: 3, kind: 'rocks' });
  }

  yield 'The Rambla';
  // ---- The Rambla (central + east/west extensions) ------------------------------------
  /**
    La Rambla's palms, lamps and benches were counted out before the town was cut at x 176 and everything
    past it moved to its real distance: `shifted` takes one of their places to where it is now, so the
    shared random numbers are drawn as often as ever. What stands on the new stretch is placaGas.ts's.
  */
  const shifted = (x: number) => (x < 176 ? x : x + 100);
  const ramblaNorthOpen = (x: number) =>
    Math.abs(x) < 5 || (x > -172 && x < -116) || (x > 106 && x < 130) || (x > 205 && x < 221);
  const ramblaSouthOpen = (x: number) =>
    Math.abs(x) < 6 || (x > -17.5 && x < -6) || (x > 36 && x < 58) || (x > 213 && x < 233);
  /** Where an underpass's steps leave no room for what is `w` meters to either side. */
  const inSteps = (x: number, w: number) => UNDERPASSES.some((u) => Math.abs(x - u.x) < u.half + 0.3 + w);
  /** The station, its forecourt, and the hole over the road to the beach. */
  const inFrontOfStation = (x: number) => x > 58 && x < 82;
  const ramblaPits = new THREE.Group();
  ramblaPits.name = 'ramblaPalmPits';
  ramblaPits.userData.owner = 'rambla';
  const pitEarthM = M(0x7c6248, 0.96);
  const pitCurbM = M(0xd8d2c4, 0.86);
  for (const [rowZ, off] of [[31, 0], [16.6, 4]] as const) {
    for (let x = -196 + off; x <= 246; x += 8) {
      if (rowZ > 25 ? ramblaNorthOpen(x) : ramblaSouthOpen(x)) continue;
      const palm = makeDatePalm(Math.floor(x * 13 + rowZ * 7 + 500), 10 + r() * 4);
      if (rowZ < 25 && (inSteps(shifted(x), 1) || inFrontOfStation(x))) continue;
      // The inland row stands on the seaward side of the street in front of the houses.
      const px = shifted(x), pz = rowZ > 25 && px > FRONT_STREET.x0 - 2 ? FRONT_STREET.palms : rowZ;
      place(palm.group, px, GROUND_Y, pz);
      addCircle(px, pz, palm.radius, 14, 'palm', true, false);
      const earth = box(1.48, 0.02, 1.48, pitEarthM);
      earth.position.set(px, GROUND_Y + 0.008, pz);
      earth.receiveShadow = true;
      ramblaPits.add(earth);
      for (const s of [-1, 1] as const) {
        const curbX = box(1.74, 0.055, 0.13, pitCurbM);
        curbX.position.set(px, GROUND_Y + 0.028, pz + s * 0.805);
        curbX.receiveShadow = true;
        ramblaPits.add(curbX);
        const curbZ = box(0.13, 0.055, 1.48, pitCurbM);
        curbZ.position.set(px + s * 0.805, GROUND_Y + 0.028, pz);
        curbZ.receiveShadow = true;
        ramblaPits.add(curbZ);
      }
    }
    yield 'Palms';
  }
  // Fill the bare west Rambla north palm row between Carrer de Prim (-167) and Sant Pau (-123),
  // using deterministic heights so no seeded draws shift.
  for (const [i, wp] of WEST_RAMBLA_PALMS.entries()) {
    const palm = makeDatePalm(1420 + i * 31, wp.h);
    place(palm.group, wp.x, GROUND_Y, wp.z);
    addCircle(wp.x, wp.z, palm.radius, 14, 'palm', true, false);
    const earth = box(1.48, 0.02, 1.48, pitEarthM);
    earth.position.set(wp.x, GROUND_Y + 0.008, wp.z);
    earth.receiveShadow = true;
    ramblaPits.add(earth);
    for (const s of [-1, 1] as const) {
      const curbX = box(1.74, 0.055, 0.13, pitCurbM);
      curbX.position.set(wp.x, GROUND_Y + 0.028, wp.z + s * 0.805);
      curbX.receiveShadow = true;
      ramblaPits.add(curbX);
      const curbZ = box(0.13, 0.055, 1.48, pitCurbM);
      curbZ.position.set(wp.x + s * 0.805, GROUND_Y + 0.028, wp.z);
      curbZ.receiveShadow = true;
      ramblaPits.add(curbZ);
    }
  }
  bakeStatic(ramblaPits, 0, false);
  root.add(ramblaPits);
  for (let x = -188; x <= 244; x += 16) {
    if (ramblaSouthOpen(x)) continue;
    if (!inFrontOfStation(x)) addLamp(makeLanternPost(), shifted(x), GROUND_Y, 15.4);
    // Two together in the middle of every second gap between palms, clear of the tree pits.
    for (const dx of [-6.3, 6.3]) {
      const bx = x + dx;
      if (ramblaSouthOpen(bx) || bx < -196 || bx > 246) continue;
      if (Math.abs(bx - 239) < 2.5) continue; // the foot of Pont Vermell's stairs
      const at = shifted(bx);
      if (inSteps(at, 0.9) || inFrontOfStation(bx)) continue;
      place(makeBench(), at, GROUND_Y, 15.8, Math.PI);
      boxes.push({ x0: at - 0.9, x1: at + 0.9, z0: 15.4, z1: 16.1, top: GROUND_Y + 0.5, kind: 'bench', face: [0, -1] });
    }
  }
  // Café terraces under square cream umbrellas along central and extended Rambla.
  const terraceSeats: { x: number; z: number; ry: number }[] = [];
  for (const tx of [-182, -176, -108, -102, -68, -62, -30, -24, -18, 12, 18, 24, 50, 56, 138, 144, 166, 172, 298, 338]) {
    for (const row of [21, 26.5]) {
      if (r() < 0.25) continue;
      // Keep Estació de Badalona's front doorway forecourt open while preserving seeded draws.
      if (tx === 50 && row === 21) { r(); r(); continue; }
      // Clear of the little street by Pont Vermell.
      const tz = tx === 338 && row === 21 ? 23.2 : row;
      place(makeTerrace(), tx, GROUND_Y, tz);
      addCircle(tx, tz, 0.15, GROUND_Y + 2.4, 'umbrella', true, false);
      addCircle(tx - 0.8, tz - 0.8, 0.45, GROUND_Y + 0.8, 'table', false, false);
      addCircle(tx + 0.8, tz + 0.8, 0.45, GROUND_Y + 0.8, 'table', false, false);
      boxes.push(...terraceChairs(tx, tz, GROUND_Y));
      if (r() < 0.7) terraceSeats.push({ x: tx - 0.8 + 0.6, z: tz - 0.8, ry: Math.PI });
      if (r() < 0.5) terraceSeats.push({ x: tx + 0.8 - 0.6, z: tz + 0.8, ry: 0 });
    }
  }
  // Monument a Roca i Pi (1894) and Badalona's white café shade pergolas along La Rambla.
  buildRocaIPiMonument(root, boxes, { groundY: GROUND_Y, place, addCircle });
  buildLeapfrog(root, boxes, { groundY: GROUND_Y, place, addCircle });
  buildRamblaPergolas(root, boxes, { groundY: GROUND_Y, place, addCircle });
  const fountains = [{ x: -140, z: 18 }, { x: -8, z: 30 }, { x: 30, z: 18 }, { x: 156, z: 26.6 }, { x: 334, z: 29 }, { x: -44, z: -2 }, { x: 30, z: -3 }];
  for (const f of fountains) {
    place(makeFountain(), f.x, GROUND_Y, f.z, Math.PI / 2);
    addCircle(f.x, f.z, 0.25, GROUND_Y + 1.1, 'fountain', true, false);
  }
  for (const [kx, col] of [[86, 0x1fc9b7], [286, 0xe5487a], [-126, 0xffb020]] as const) {
    place(makeKiosk(col), kx, GROUND_Y, 24, -Math.PI / 2);
    boxes.push({ x0: kx - 1, x1: kx + 1, z0: 22.6, z1: 25.4, top: GROUND_Y + 2.8, kind: 'kiosk' });
  }

  yield 'The railway at grade';
  // ---- The railway at grade --------------------------------------------------------------
  const ballastTex = ballastTextures();
  const ballastRepsX = Math.max(1, Math.round((EDGE.trackE - EDGE.trackW) / 3));
  ballastTex.map.repeat.set(ballastRepsX, 3);
  ballastTex.normalMap.repeat.set(ballastRepsX, 3);
  const ballastMat = new THREE.MeshStandardMaterial({
    map: ballastTex.map, normalMap: ballastTex.normalMap, normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.96,
  });
  const ballast = box(EDGE.trackE - EDGE.trackW, 0.18, 9.4, ballastMat);
  ballast.position.set((EDGE.trackE + EDGE.trackW) / 2, GROUND_Y + 0.05, TRAIN_Z);
  ballast.receiveShadow = true;
  // The whole line belongs to the railway's own district: with the Rambla's, it vanished from the port's far end.
  ballast.userData.owner = 'railway';
  root.add(ballast);
  // Gravel out to the fences on both sides, clear of the underpass.
  for (const [x0, x1] of [[EDGE.trackW, -CUT.x], [CUT.x, EDGE.trackE]]) for (const [z0, z1] of [[3.8, 4.5], [13.5, 14.2]]) {
    const verge = ground(x0, x1, z0, z1, GROUND_Y - 0.03, M(0x8d877c, 0.95), 3);
    verge.userData.owner = 'railway';
    root.add(verge);
  }
  for (const tz of [TRAIN_Z - 1.6, TRAIN_Z + 1.6]) {
    for (let x = EDGE.trackW + 2; x < EDGE.trackE - 2; x += 0.75) inst.add('sleeper', () => new THREE.BoxGeometry(0.24, 0.1, 2.5), () => M(0x7a7368, 0.9), mtx(x, GROUND_Y + 0.18, tz), false);
    for (const dz of [-0.72, 0.72]) {
      const rail = box(EDGE.trackE - EDGE.trackW, 0.12, 0.08, M(0x9aa0a8, 0.3, 0.9));
      rail.position.set((EDGE.trackE + EDGE.trackW) / 2, GROUND_Y + 0.28, tz + dz);
      rail.userData.owner = 'railway';
      root.add(rail);
    }
  }
  // Catenary: dark masts with cantilever arms on the Rambla side.
  const mastM = M(0x3a3f48, 0.5, 0.6);
  for (let x = EDGE.trackW + 12; x <= EDGE.trackE - 10; x += 30) {
    root.add(rod(new THREE.Vector3(x, GROUND_Y, 13.2), new THREE.Vector3(x, GROUND_Y + 7, 13.2), 0.14, mastM, 6));
    root.add(rod(new THREE.Vector3(x, GROUND_Y + 6.4, 13.2), new THREE.Vector3(x, GROUND_Y + 6.4, TRAIN_Z - 2.2), 0.06, mastM, 4));
    root.add(rod(new THREE.Vector3(x, GROUND_Y + 7.0, 13.2), new THREE.Vector3(x, GROUND_Y + 6.4, TRAIN_Z - 1), 0.04, mastM, 4));
    for (const tz of [TRAIN_Z - 1.6, TRAIN_Z + 1.6]) root.add(rod(new THREE.Vector3(x, GROUND_Y + 6.4, tz), new THREE.Vector3(x, GROUND_Y + RAILWAY_WIRE, tz), 0.03, mastM, 4));
    const weights = box(0.25, 1.2, 0.25, M(0x5a5f68, 0.6, 0.5));
    weights.position.set(x + 0.3, GROUND_Y + 4.5, 13.2);
    root.add(weights);
  }
  for (const tz of [TRAIN_Z - 1.6, TRAIN_Z + 1.6]) {
    const wire = box(EDGE.trackE - EDGE.trackW, 0.025, 0.025, M(0x3a3a40, 0.5, 0.6));
    wire.position.set((EDGE.trackE + EDGE.trackW) / 2, GROUND_Y + RAILWAY_WIRE, tz);
    wire.userData.owner = 'railway';
    root.add(wire);
  }
  // Fences: low curb with dark vertical bars, both sides, open only at the underpass cut.
  const fenceMat = M(0x1f2a24, 0.5, 0.5);
  // One merged geometry per segment length, shared (the bars are ~60 boxes each).
  const fenceGeos = new Map<number, THREE.BufferGeometry>();
  const fenceGeo = (len: number) => {
    const k = Math.round(len * 100) / 100;
    let g = fenceGeos.get(k);
    if (!g) { g = mergeGeos(railFenceGeometry(k)); fenceGeos.set(k, g); }
    return g;
  };
  for (const fz of [14, 4]) {
    for (const [fx0, fx1] of [[EDGE.trackW + 2, -CUT.x], [CUT.x, EDGE.trackE - 2]]) {
      for (let x = fx0; x < fx1; x += 8) {
        const len = Math.min(8, fx1 - x);
        const m = new THREE.Mesh(fenceGeo(len), fenceMat);
        m.position.set(x + len / 2, GROUND_Y, fz);
        m.castShadow = true;
        root.add(m);
      }
      boxes.push({ x0: fx0, x1: fx1, z0: fz - 0.2, z1: fz + 0.2, top: 9, kind: 'fence' });
    }
  }
  // Keep everything off the tracks themselves.
  boxes.push({ x0: EDGE.trackW + 2, x1: -CUT.x, z0: 4, z1: 14, top: 9, kind: 'tracks' });
  boxes.push({ x0: CUT.x, x1: EDGE.trackE - 2, z0: 4, z1: 14, top: 9, kind: 'tracks' });

  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i];
    if ((b.kind === 'fence' || b.kind === 'tracks') && b.z0 >= 3.7 && b.z1 <= 14.3 && b.x0 < PATI_CROSSING.x0 && b.x1 > PATI_CROSSING.x1) {
      boxes.splice(i, 1,
        { ...b, x1: PATI_CROSSING.x0 },
        { ...b, x0: PATI_CROSSING.x1 },
        { ...b, x0: PATI_CROSSING.x0, x1: PATI_CROSSING.x1, top: GROUND_Y + 2.2 });
    }
  }
  // The other underpasses run below the fences and the tracks.
  for (const u of [...UNDERPASSES.slice(1), { x: (RAMBLA_HOLE.x0 + RAMBLA_HOLE.x1) / 2, half: (RAMBLA_HOLE.x1 - RAMBLA_HOLE.x0) / 2 }]) for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i], x0 = u.x - u.half, x1 = u.x + u.half;
    if ((b.kind === 'fence' || b.kind === 'tracks') && b.z0 >= 3.7 && b.z1 <= 14.3 && b.x0 < x0 && b.x1 > x1) boxes.splice(i, 1, { ...b, x1: x0 }, { ...b, x0: x1 }, { ...b, x0, x1, minY: UNDER_Y });
  }

  yield 'The station: platforms under steel canopies, an oxblood building on the Rambla';
  // ---- The station: platforms under steel canopies, an oxblood building on the Rambla ----
  // On the Barcelona side of where the avenue's road goes under (seaRoadGeom.ts), as in the real town.
  const STATION_X = 66;
  for (const [pz0, pz1] of [[11.3, 13.6], [4.4, 6.7]] as const) {
    const plat = box(48, 0.7, pz1 - pz0, M(0xbcb8ae, 0.9));
    plat.position.set(STATION_X, GROUND_Y + 0.35, (pz0 + pz1) / 2);
    plat.receiveShadow = true;
    root.add(plat);
    const edgeZ = pz0 > 8 ? pz0 + 0.15 : pz1 - 0.15;
    const edge = box(48, 0.012, 0.1, M(0xf2c230, 0.6));
    edge.position.set(STATION_X, GROUND_Y + 0.71, edgeZ);
    root.add(edge);
    const tact = box(48, 0.012, 0.5, M(0x8a8c90, 0.8));
    tact.position.set(STATION_X, GROUND_Y + 0.71, edgeZ + (pz0 > 8 ? 0.45 : -0.45));
    root.add(tact);
    for (let x = STATION_X - 20; x <= STATION_X + 20; x += 8) {
      root.add(rod(new THREE.Vector3(x, GROUND_Y + 0.7, (pz0 + pz1) / 2), new THREE.Vector3(x, GROUND_Y + 4.0, (pz0 + pz1) / 2), 0.09, M(0x8a9098, 0.5, 0.6), 4));
    }
    const canopy = box(44, 0.12, pz1 - pz0 + 1.2, M(0x9aa0a8, 0.5, 0.6));
    canopy.position.set(STATION_X, GROUND_Y + 4.05, (pz0 + pz1) / 2);
    canopy.castShadow = true;
    root.add(canopy);
    const nameSign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.6, 0.08), new THREE.MeshStandardMaterial({ map: signTexture('Estació', 'R1', '#e5302a', { aspect: 3.2 / 0.6 }) }));
    nameSign.position.set(STATION_X + 6, GROUND_Y + 3.3, (pz0 + pz1) / 2);
    root.add(nameSign);
    place(makePlatformKit(), STATION_X, GROUND_Y + 0.7, (pz0 + pz1) / 2, pz0 > 8 ? Math.PI : 0);
  }
  const { w: stW, d: stD, h: stH } = STATION;
  const house = makeStationHouse(brick('#7f2f33', '#8c4a48', 0xf2dcd8), lampGlass[0]);
  // Its light hangs out over the pavement, clear of the wall; the globes by the doors are what glows.
  const stationLight = new THREE.Vector3(STATION_X, GROUND_Y + 3.4, 14.2 + stD + 3.4);
  lampSpots.push(stationLight);
  const station = house.group;
  for (const w of house.windows) inst.add(w.lit ? 'winL' : 'winD', winGeo, w.lit ? litWindowMat : darkWindowMat, mtx(STATION_X + w.x, GROUND_Y + w.y, 14.2 + stD / 2 + w.z, w.ry).scale(new THREE.Vector3(w.w, w.h, 1)), false);
  // Circular station clock mounted on the pediment front.
  const stClockBezel = cyl(0.55, 0.55, 0.1, M(0x2a2f3d, 0.45, 0.55), 18);
  stClockBezel.rotation.x = Math.PI / 2;
  stClockBezel.position.set(0, stH + 1.24, stD / 2 + 0.12);
  station.add(stClockBezel);
  const stClockDial = cyl(0.46, 0.46, 0.08, M(0xf8f5ec, 0.75), 18);
  stClockDial.rotation.x = Math.PI / 2;
  stClockDial.position.set(0, stH + 1.24, stD / 2 + 0.15);
  station.add(stClockDial);
  const stHandM = M(0x1f2228, 0.4, 0.5);
  const stHr = box(0.045, 0.25, 0.03, stHandM);
  stHr.rotation.z = -0.85;
  stHr.position.set(-0.08, stH + 1.3, stD / 2 + 0.2);
  station.add(stHr);
  const stMin = box(0.035, 0.35, 0.03, stHandM);
  stMin.rotation.z = 0.6;
  stMin.position.set(0.09, stH + 1.35, stD / 2 + 0.2);
  station.add(stMin);
  const stSign = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.6, 0.08), new THREE.MeshStandardMaterial({ map: signTexture('Estació', '', '#e5302a', { aspect: 4.6 / 0.6 }) }));
  stSign.position.set(0, 3.72, stD / 2 + 0.26);
  station.add(stSign);
  shadowed(station);
  place(station, STATION_X, GROUND_Y, 14.2 + stD / 2);
  // A little wider than its walls: the stone plinth and the piers stand out from the brick.
  boxes.push({ x0: STATION_X - stW / 2 - 0.25, x1: STATION_X + stW / 2 + 0.25, z0: 14.2, z1: 14.2 + stD + 0.25, top: GROUND_Y + stH, kind: 'building' });
  // Shared bikes beside the station, along the railing.
  const ambigos = makeBikeStation([true, true, false, true, true]);
  const bikesX = STATION_X + 12;
  place(ambigos.group, bikesX, GROUND_Y, 15.5);
  boxes.push({ x0: bikesX - ambigos.half, x1: bikesX + ambigos.half, z0: 14.7, z1: 16.5, top: GROUND_Y + 1, kind: 'bike' });
  addCircle(bikesX + ambigos.totem.x, 15.5 + ambigos.totem.z, ambigos.totem.r, GROUND_Y + ambigos.totem.top, 'pole', true, false);
  buildEstacioExtras(root, boxes, addCircle, GROUND_Y);
  stops0.push({ id: 'station', label: 'Estació', kind: 'Train to 2D street', href: '/?via=train', color: '#e5302a', x: STATION_X, z: 14.2 + stD + 2.2, r: 5.5 });

  // ---- Metro entrances where the real L2 stations are (metro.ts): off Carrer Major, in the square on
  // Carrer del Progrés, and on Rambla del Gorg. Their districts lay the paving around them.
  // The groups stay out of `root` here so the resident split below never hands them to the seafront;
  // they stream with their host district instead (see the metro wrappers after the districts).
  const metroGroups: { id: string; cx: number; cz: number; group: THREE.Group }[] = [];
  const metroArrivals: Record<string, { label: string; dog: { x: number; z: number }; human: { x: number; z: number }; heading: number }> = {};
  for (const def of SEAFRONT_LAYOUT.metros) {
    const metro = makeMetroEntrance(def, GROUND_Y);
    metroGroups.push({ id: def.id, cx: (def.x0 + def.x1) / 2, cz: (def.z0 + def.z1) / 2, group: metro.group });
    boxes.push({ ...metro.rail, kind: 'rail' });
    addCircle(metro.totem.x, metro.totem.z, metro.totem.r, metro.totem.top, 'pole', true, true);
    stops0.push({ id: 'metro', station: def.id, label: 'Metro', kind: 'Metro L2', href: '/?via=metro', color: def.lineColor, x: metro.head.x, z: metro.head.z, r: 2.2 });
    // Arriving: up the stairs, facing the street (-z).
    metroArrivals[def.id] = { label: def.label, dog: { x: metro.head.x - 1.3, z: metro.head.z }, human: { x: metro.head.x + 0.2, z: metro.head.z + 0.5 }, heading: -Math.PI / 2 };
  }

  yield 'The underpass';
  // ---- The underpass ----------------------------------------------------------------------
  const cutY = (z: number) => {
    if (z >= CUT.rambla0 || z <= CUT.sea1) return GROUND_Y;
    if (z > CUT.rambla1) return GROUND_Y + ((CUT.rambla0 - z) / (CUT.rambla0 - CUT.rambla1)) * (CUT.floor - GROUND_Y);
    if (z >= CUT.sea0) return CUT.floor;
    return CUT.floor + ((CUT.sea0 - z) / (CUT.sea0 - CUT.sea1)) * (GROUND_Y - CUT.floor);
  };
  // Sunken approaches: broad shallow steps in PBR stone slabs with a concrete ramp alongside.
  for (const [za, zb] of [[CUT.rambla0, CUT.rambla1], [CUT.sea0, CUT.sea1]] as const) {
    const steps = 14;
    for (let i = 0; i < steps; i++) {
      const z1 = za + ((zb - za) * i) / steps, z2 = za + ((zb - za) * (i + 1)) / steps;
      const yTop = cutY((z1 + z2) / 2);
      const st = box(CUT.x * 2 - 1.6, Math.max(0.05, yTop - CUT.floor + 0.05), Math.abs(z2 - z1), slabMat);
      st.position.set(-0.8, (yTop + CUT.floor) / 2, (z1 + z2) / 2);
      st.receiveShadow = true;
      root.add(st);
    }
    const rampLen = Math.hypot(za - zb, GROUND_Y - CUT.floor);
    const ramp = box(1.5, 0.1, rampLen, concMat);
    ramp.position.set(CUT.x - 0.8, (GROUND_Y + CUT.floor) / 2, (za + zb) / 2);
    // Tilt so the street-level end is up (that's za on the town side, zb on the sea side).
    const highZ = cutY(za) > cutY(zb) ? za : zb;
    ramp.rotation.x = Math.atan2(GROUND_Y - CUT.floor, Math.abs(za - zb)) * (highZ > (za + zb) / 2 ? -1 : 1);
    ramp.receiveShadow = true;
    root.add(ramp);
  }
  // Fingerposts at both ends of the underpass: the way to the projects, the beach and town.
  const W_ = Math.PI, E_ = 0, SEA = -Math.PI / 2, LAND = Math.PI / 2;
  place(makeFingerpost([
    { title: 'Games & Audio', sub: 'Leash · stemma · Cat', color: '#ffb020', angle: W_ },
    { title: 'More & Pipicà', sub: 'Coriolis · About · Blog · How', color: '#1fc9b7', angle: E_ },
    { title: 'Platja', sub: 'Beach · old pier', color: '#3d73c7', angle: SEA },
  ]), -4.3, GROUND_Y, -3.4);
  addCircle(-4.3, -3.4, 0.12, GROUND_Y + 3.5, 'pole', true, true);
  place(makeFingerpost([
    { title: 'dopepod', sub: 'Radio · Podcasts', color: '#d94ca6', angle: W_ },
    { title: 'Platja', sub: 'Projects · beach', color: '#ffb020', angle: SEA + 0.75 }, // into the underpass
    { title: 'Estació', sub: 'Rodalies', color: '#e5302a', angle: E_ },
    { title: 'Carrer del Mar', sub: 'Centre', color: '#2a5aa8', angle: LAND - 0.7 },
  ]), -4.4, GROUND_Y, 22.6);
  addCircle(-4.4, 22.6, 0.12, GROUND_Y + 3.5, 'pole', true, true);
  // PBR concrete retaining walls with a timber-topped parapet.
  for (const [za, zb] of [[CUT.rambla1, CUT.rambla0], [CUT.sea1, CUT.sea0]] as const) {
    for (const sx of [-CUT.x - 0.15, CUT.x + 0.15]) {
      const w = box(0.3, GROUND_Y - CUT.floor + 1.0, zb - za, concMat);
      w.position.set(sx, (CUT.floor + GROUND_Y + 1.0) / 2, (za + zb) / 2);
      w.castShadow = true;
      w.receiveShadow = true;
      root.add(w);
      const cap = box(0.16, 0.08, zb - za, M(0xc9a26b, 0.7));
      cap.position.set(sx, GROUND_Y + 1.02, (za + zb) / 2);
      root.add(cap);
      boxes.push({ x0: sx - 0.15, x1: sx + 0.15, z0: za, z1: zb, top: 9, kind: 'wall' });
    }
    const end = za === CUT.rambla1 ? CUT.rambla0 : CUT.sea1;
    void end;
  }
  // The tunnel under the tracks: stone panels on one wall, bare concrete on the other,
  // a coffered ceiling, beige tiles underfoot and a line of tubes down the middle.
  const tunnel = new THREE.Group();
  root.add(tunnel);
  const tLen = CUT.rambla1 - CUT.sea0, tMid = (CUT.rambla1 + CUT.sea0) / 2, tH = GROUND_Y - 0.25 - CUT.floor;
  const floorTex = tileFloorTextures(), tileTile = tileFloorTextures();
  const fRepX = (CUT.tunnelX * 2) / 1.2, fRepY = tLen / 1.2;
  floorTex.map.repeat.set(fRepX, fRepY);
  floorTex.normalMap.repeat.set(fRepX, fRepY);
  floorTex.roughnessMap.repeat.set(fRepX, fRepY);
  const tFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(CUT.tunnelX * 2, tLen + 0.4),
    new THREE.MeshStandardMaterial({
      map: floorTex.map, normalMap: floorTex.normalMap, normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: floorTex.roughnessMap, roughness: 0.75,
    }),
  );
  tFloor.rotation.x = -Math.PI / 2;
  tFloor.position.set(0, CUT.floor + 0.005, tMid);
  tFloor.receiveShadow = true;
  (tFloor.material as THREE.MeshStandardMaterial).userData.noFade = true;
  tunnel.add(tFloor);
  wetMats.push(tFloor.material as THREE.MeshStandardMaterial);
  const panelTex = wallPanelTextures();
  const pRepX = tLen / 2.4, pRepY = tH / 1.6;
  panelTex.map.repeat.set(pRepX, pRepY);
  panelTex.normalMap.repeat.set(pRepX, pRepY);
  panelTex.roughnessMap.repeat.set(pRepX, pRepY);
  const panelWall = new THREE.Mesh(
    new THREE.PlaneGeometry(tLen, tH),
    new THREE.MeshStandardMaterial({
      map: panelTex.map, normalMap: panelTex.normalMap, normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: panelTex.roughnessMap, roughness: 0.82,
    }),
  );
  panelWall.rotation.y = Math.PI / 2;
  panelWall.position.set(-CUT.tunnelX, CUT.floor + tH / 2, tMid);
  tunnel.add(panelWall);
  const muralWall = new THREE.Mesh(new THREE.PlaneGeometry(tLen, tH), new THREE.MeshStandardMaterial({ map: underpassMural('beach'), roughness: 0.85 }));
  muralWall.rotation.y = -Math.PI / 2;
  muralWall.position.set(CUT.tunnelX - 0.01, CUT.floor + tH * 0.5, tMid);
  tunnel.add(muralWall);
  const concWallTex = concreteTexture('#9e9c96');
  const cRepX = tLen / 3, cRepY = tH / 3;
  const cwMap = concWallTex.map.clone(); cwMap.needsUpdate = true; cwMap.repeat.set(cRepX, cRepY);
  const cwNorm = concWallTex.normalMap.clone(); cwNorm.needsUpdate = true; cwNorm.repeat.set(cRepX, cRepY);
  const cwRough = concWallTex.roughnessMap.clone(); cwRough.needsUpdate = true; cwRough.repeat.set(cRepX, cRepY);
  const concWall = new THREE.Mesh(
    new THREE.PlaneGeometry(tLen, tH),
    new THREE.MeshStandardMaterial({
      map: cwMap, normalMap: cwNorm, normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: cwRough, roughness: 0.94, side: THREE.DoubleSide,
    }),
  );
  concWall.rotation.y = -Math.PI / 2;
  concWall.position.set(CUT.tunnelX, CUT.floor + tH / 2, tMid);
  tunnel.add(concWall);
  const ceil = box(CUT.tunnelX * 2 + 0.6, 0.4, tLen, M(0x8e8c86, 0.95));
  ceil.position.set(0, CUT.floor + tH + 0.2, tMid);
  ceil.castShadow = true;
  tunnel.add(ceil);
  // Stops the sun, which would shine in through the ground beside the walls.
  const shade = box(CUT.tunnelX * 2 + 9, 0.08, tLen, concMat);
  shade.position.set(0, GROUND_Y - 0.2, tMid);
  shade.castShadow = true;
  tunnel.add(shade);
  for (let z = CUT.sea0 + 1; z < CUT.rambla1; z += 1.5) {
    const beam = box(CUT.tunnelX * 2, 0.18, 0.2, M(0x7f7d78, 0.95));
    beam.position.set(0, CUT.floor + tH - 0.09, z);
    tunnel.add(beam);
  }
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf4ff, emissiveIntensity: 1.6 });
  for (let z = CUT.sea0 + 0.8; z < CUT.rambla1 - 0.5; z += 2.2) {
    const tube = box(0.12, 0.06, 1.6, tubeMat);
    tube.position.set(0, CUT.floor + tH - 0.06, z + 0.8);
    tunnel.add(tube);
  }
  // Portal walls between the 6 m cut and the 4 m tunnel.
  for (const pz of [CUT.rambla1, CUT.sea0]) {
    for (const s of [-1, 1]) {
      const pw = box(CUT.x - CUT.tunnelX, GROUND_Y - CUT.floor + 0.3, 0.6, concMat);
      pw.position.set(s * (CUT.tunnelX + (CUT.x - CUT.tunnelX) / 2), (CUT.floor + GROUND_Y + 0.3) / 2, pz);
      root.add(pw);
    }
    const lintel = box(CUT.tunnelX * 2 + 0.2, 0.5, 0.6, concMat);
    lintel.position.set(0, GROUND_Y + 0.05, pz);
    root.add(lintel);
  }
  boxes.push({ x0: -CUT.x, x1: -CUT.tunnelX, z0: CUT.sea0, z1: CUT.rambla1, top: 9, kind: 'wall' });
  boxes.push({ x0: CUT.tunnelX, x1: CUT.x, z0: CUT.sea0, z1: CUT.rambla1, top: 9, kind: 'wall' });
  const underpassLight = new THREE.PointLight(0xeaf4ff, 0, 12, 1.4);
  underpassLight.position.set(0, CUT.floor + tH - 0.4, tMid);
  root.add(underpassLight);
  const passSign = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 0.1), new THREE.MeshStandardMaterial({ map: signTexture('Platja · Pont', '', '#1fc9b7', { aspect: 4.2 / 0.55 }) }));
  passSign.position.set(0, GROUND_Y + 0.62, CUT.rambla1 + 0.31);
  root.add(passSign);
  const passSign2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 0.1), new THREE.MeshStandardMaterial({ map: signTexture('Centre · Carrer del Mar', '', '#ffb020', { aspect: 4.2 / 0.55 }) }));
  passSign2.position.set(0, GROUND_Y + 0.62, CUT.sea0 - 0.31);
  passSign2.rotation.y = Math.PI;
  root.add(passSign2);
  // The others along the line.
  const tunnels: { x: number; inside: THREE.Group }[] = [];
  {
    const tileM = new THREE.MeshStandardMaterial({ map: tileTile.map, normalMap: tileTile.normalMap, roughnessMap: tileTile.roughnessMap, roughness: 0.75 });
    tileM.userData.noFade = true;
    const signs = new Map<string, THREE.Material>();
    const rustMat = concMat.clone();
    rustMat.color.set(0xd4713a);
    const mats = {
      step: slabMat, wall: concMat, floor: tileM, edge: M(0x4b4844, 0.95), tube: tubeMat, rust: rustMat,
      sign: (text: string) => {
        if (!signs.has(text)) signs.set(text, new THREE.MeshStandardMaterial({ map: signTexture(text, '', text === 'Platja' ? '#1fc9b7' : '#ffb020', { aspect: 1 / 0.13 }) }));
        return signs.get(text)!;
      },
    };
    const seaLife = new THREE.MeshStandardMaterial({ map: underpassMural('sealife'), roughness: 0.85 });
    for (const u of UNDERPASSES.slice(1)) {
      const { outside, inside } = buildUnderpass(u, { groundY: GROUND_Y, boxes, mats, mural: u.id === 'sealife' ? seaLife : undefined, signs: ['Platja', 'Centre'] });
      outside.userData.owner = inside.userData.owner = 'railway';
      root.add(outside, inside);
      tunnels.push({ x: u.x, inside });
    }
    tunnels.push(buildSeaRoad(root, { groundY: GROUND_Y, boxes, addCircle, inst, promenade: { mat: promMat, tile: smooth.tileMeters }, rambla: { mat: ramblaMat, tile: smooth.tileMeters } }));
  }

  yield 'The seafront promenade';
  // ---- The seafront promenade ----------------------------------------------------------
  for (let x = -180; x <= 84; x += 24) {
    if (Math.abs(x) < 8) continue;
    // Clear of the road that comes up from the tunnel.
    addLamp(makeSpotMast(), x, GROUND_Y, x === 60 ? 0.3 : x === 84 ? -3.4 : -1.5);
  }
  // Past the end of the boardwalk: masts on the open stretch on either side of the old distillery
  // (its frontage is a narrow lane, kept clear).
  // Along the strip toward the port the masts stand on the promenade's seaward edge, clear of
  // the buildings and terraces.
  for (const x of [118, 130, 154, 178, 198, 214, 244, 268, 290, 314, 336, 358, 382, 406]) addLamp(makeSpotMast(), x, GROUND_Y, -18.8);
  // Extra promenade mast right beside spawn (seaward of Millie so it stays clear of the camera foreground)
  // while keeping a whirl pole within 4 m of spawn as an immediate first-screen hook.
  addLamp(makeSpotMast(), -24.5, GROUND_Y, -4.0);
  addLamp(makeSpotMast(), RISE_MAST[0], GROUND_Y + RISE_H, RISE_MAST[1]);
  // Boardwalk timber planters and benches filling the open gaps between pavilions (clear of the underpass).
  {
    const sb = seafrontBuilder;
    const pot = 0x8f623d, iron = 0x2f3644;
    for (const px of [-7.5, 6.5, -53.75, -77.75]) {
      const pz = -12.6;
      sb.addBox(px - 0.55, GROUND_Y, pz - 0.55, px + 0.55, GROUND_Y + 0.54, pz + 0.55, pot);
      place(makeShrub(Math.round(px), 0.56, 0.42), px, GROUND_Y + 0.86, pz);
      boxes.push({ x0: px - 0.58, x1: px + 0.58, z0: pz - 0.58, z1: pz + 0.58, top: GROUND_Y + 1.05, kind: 'planter' });
    }
    for (const bx of [-5.6, 4.6]) {
      const bz = -12.6;
      sb.addBox(bx - 0.85, GROUND_Y + 0.42, bz - 0.22, bx + 0.85, GROUND_Y + 0.50, bz + 0.22, pot);
      sb.addBox(bx - 0.72, GROUND_Y, bz - 0.18, bx - 0.60, GROUND_Y + 0.42, bz + 0.18, iron);
      sb.addBox(bx + 0.60, GROUND_Y, bz - 0.18, bx + 0.72, GROUND_Y + 0.42, bz + 0.18, iron);
      boxes.push({ x0: bx - 0.88, x1: bx + 0.88, z0: bz - 0.25, z1: bz + 0.25, top: GROUND_Y + 0.52, kind: 'bench' });
    }
  }
  for (let x = -192; x <= EDGE.promE - 4; x += 12) {
    if (Math.abs(x) < 6 || (x > 80 && x < 100) || Math.abs(x - PIER_X) < 6 || x > 426) continue;
    if (RAMPS.some((rx) => Math.abs(x - rx) < 4.5)) continue;
    // Concrete block bench with a wooden seat.
    const b = new THREE.Group();
    const blk = box(2.2, 0.42, 0.6, M(0xd8d2c4, 0.9));
    blk.position.y = 0.21;
    b.add(blk);
    const seat = box(2.2, 0.06, 0.6, M(0x8c7362, 0.85));
    seat.position.y = 0.45;
    b.add(seat);
    shadowed(b);
    // Past x 96 the strip's buildings stand on the old bench line: the benches face the sea
    // from the boardwalk's seaward side instead.
    const bz = x > 96 ? -18.2 : -8.6;
    place(b, x, GROUND_Y, bz);
    boxes.push({ x0: x - 1.1, x1: x + 1.1, z0: bz - 0.3, z1: bz + 0.3, top: GROUND_Y + 0.48, kind: 'bench' });
    if (x > 96) {
      const binX = x + 1.55;
      place(makeBin(), binX, GROUND_Y, bz);
      addCircle(binX, bz, 0.25, GROUND_Y + 0.9, 'bin', true, false);
    }
  }
  // Promenade by the port (ICGC aerial ortho): loose staggered round coastal trees and small
  // palms along the seaward edge of the wooden boardwalk (x 102..334).
  for (const [i, t] of PROM_BOARDWALK_TREES.entries()) {
    const built = t.kind === 'palm' ? makeSmallSquarePalm(720 + i * 29) : makeCoastalTree(780 + i * 31);
    place(built.group, t.x, GROUND_Y, t.z);
    addCircle(t.x, t.z, built.radius, GROUND_Y + 5.2, t.kind === 'palm' ? 'palm' : 'tree', true, false);
  }
  // Club Natació del Mar (maroon clubhouse + outdoor turquoise lap pool), its coastal palm
  // cluster, and the Patí de Vela beach catamaran & kayak yard with wooden launch slipway.
  buildSwimClub(root, boxes, { groundY: GROUND_Y, sandFloor, waterMat });
  for (const [i, cp] of CLUB_PALMS.entries()) {
    const palm = makeDatePalm(940 + i * 23, cp.h);
    place(palm.group, cp.x, GROUND_Y, cp.z);
    addCircle(cp.x, cp.z, palm.radius, cp.h + 1, 'palm', true, false);
  }
  buildBeachBoatYard(root, boxes, sandFloor);
  buildPortRise(root, boxes, { groundY: GROUND_Y, addCircle, floor: riseFloor, tile: riseTile, sand: sandFloor, deck: deckMat, ground });
  buildBeachGarden(root, { groundY: GROUND_Y, ground, boxes, addCircle });
  // The main promenade (x -96..96) gets what the Montgat side has: a line of date palms along
  // its land side (clear of the underpass and of the start view), a litter bin by every
  // bench, and a stainless shower on a duckboard beside each beach ramp.
  {
    const timberM = M(0x9a7554, 0.85);
    const steelM = M(0xc6ccd2, 0.28, 0.82);
    for (const tx of [-90, -78, -66, -54, -42, 18, 30, 42, 54, 66, 78]) {
      // By the rail fence, clear of the dog walkers' and joggers' lines (life.ts).
      const palm = makeDatePalm(Math.floor(tx * 17 + 313), 9 + r() * 3.5);
      if (tx === 78) continue; // where Carrer d'Eduard Maristany now begins
      place(palm.group, tx, GROUND_Y, 3.0);
      addCircle(tx, 3.0, palm.radius, 13, 'palm', true, false);
    }
    for (let x = -84; x <= 72; x += 12) {
      if (Math.abs(x) < 6 || RAMPS.some((rx) => Math.abs(x - rx) < 4.5)) continue;
      const bx = x + 1.65, bz = -8.6;
      place(makeBin(), bx, GROUND_Y, bz, Math.PI);
      addCircle(bx, bz, 0.25, GROUND_Y + 0.9, 'bin', true, false);
    }
    for (const { x: sx, z: sz } of SHOWERS) {
      const sy = sandFloor(sz);
      const duck = box(2.0, 0.08, 1.8, timberM);
      duck.position.set(sx, sy + 0.04, sz);
      duck.receiveShadow = true;
      root.add(duck);
      const col = cyl(0.06, 0.07, 2.35, steelM, 8);
      col.position.set(sx, sy + 1.2, sz);
      col.castShadow = true;
      root.add(col);
      const arm = box(0.06, 0.06, 0.42, steelM);
      arm.position.set(sx, sy + 2.32, sz - 0.18);
      root.add(arm);
      const head = cyl(0.08, 0.04, 0.08, steelM, 8);
      head.position.set(sx, sy + 2.24, sz - 0.36);
      root.add(head);
      const tap = box(0.1, 0.08, 0.1, steelM);
      tap.position.set(sx, sy + 1.05, sz - 0.08);
      root.add(tap);
      addCircle(sx, sz, 0.14, sy + 2.4, 'pole', true, false);
    }
  }
  // Montgat-side seafront promenade (x -196..-96): timber shade pergolas, beach showers,
  // coastal palms, a drinking fountain, and a xiringuito on the sand.
  {
    const timberM = M(0x9a7554, 0.85);
    const steelM = M(0xc6ccd2, 0.28, 0.82);
    for (const px of [-168, -110]) {
      const pz = -4.6;
      for (const [dx, dz] of [[-2.4, -1.4], [2.4, -1.4], [-2.4, 1.4], [2.4, 1.4]] as const) {
        const post = box(0.16, 2.9, 0.16, timberM);
        post.position.set(px + dx, GROUND_Y + 1.45, pz + dz);
        post.castShadow = true;
        root.add(post);
        addCircle(px + dx, pz + dz, 0.14, GROUND_Y + 3, 'pole', true, false);
      }
      for (const dz of [-1.4, 1.4]) {
        const beam = box(5.4, 0.18, 0.16, timberM);
        beam.position.set(px, GROUND_Y + 2.95, pz + dz);
        beam.castShadow = true;
        root.add(beam);
      }
      for (let sx = -2.4; sx <= 2.45; sx += 0.48) {
        const slat = box(0.1, 0.08, 3.2, timberM);
        slat.position.set(px + sx, GROUND_Y + 3.08, pz);
        slat.castShadow = true;
        root.add(slat);
      }
      place(makeBench(), px, GROUND_Y, pz + 0.6, 0);
      boxes.push({ x0: px - 0.9, x1: px + 0.9, z0: pz + 0.25, z1: pz + 0.95, top: GROUND_Y + 0.5, kind: 'bench', face: [0, 1] });
    }
    // Stainless beach shower columns on slatted timber duckboards beside the Montgat ramps
    // (offset to the west of each ramp so its foot stays clear).
    for (const sx of [-155.4, -123.4]) {
      const sz = -22.2;
      const sy = sandFloor(sz);
      const duck = box(2.0, 0.08, 1.8, timberM);
      duck.position.set(sx, sy + 0.04, sz);
      duck.receiveShadow = true;
      root.add(duck);
      const col = cyl(0.06, 0.07, 2.35, steelM, 8);
      col.position.set(sx, sy + 1.2, sz);
      col.castShadow = true;
      root.add(col);
      const arm = box(0.06, 0.06, 0.42, steelM);
      arm.position.set(sx, sy + 2.32, sz - 0.18);
      root.add(arm);
      const head = cyl(0.08, 0.04, 0.08, steelM, 8);
      head.position.set(sx, sy + 2.24, sz - 0.36);
      root.add(head);
      addCircle(sx, sz, 0.14, sy + 2.4, 'pole', true, false);
    }
    for (const tx of [-194, -174, -142, -104]) {
      const palm = makeDatePalm(Math.floor(tx * 11 + 911), 9 + r() * 3.5);
      place(palm.group, tx, GROUND_Y, 1.6);
      addCircle(tx, 1.6, palm.radius, 13, 'palm', true, false);
    }
    place(makeFountain(), -138, GROUND_Y, -2, Math.PI / 2);
    addCircle(-138, -2, 0.25, GROUND_Y + 1.1, 'fountain', true, false);
    fountains.push({ x: -138, z: -2 });
    const xirY = sandFloor(-30);
    place(makeBeachBar('Xiringuito Montgat', 0x3b8eea), -140, xirY, -30);
    boxes.push({ x0: -140 - 2.1, x1: -140 + 2.1, z0: -31.75, z1: -28.4, top: xirY + 3.2, kind: 'bar' });

    // The seaward strip between the walk and the sand (z -12..-19), in the gaps between the beach
    // ramps so they stay clear: an outdoor gym, ping-pong tables, tamarisk groves and a bike rack.
    // The main walk (z -10..4) keeps its full width.
    const sb = seafrontBuilder;
    const Y = GROUND_Y;
    const steel = 0x46637e, padC = 0x3d6b4c, concC = 0x9c978d, netC = 0xe8e4da, tableC = 0x2f6f5a;
    // Outdoor gym on a rubber pad (x -176..-160).
    sb.addBox(-176, Y, -18.2, -160, Y + 0.03, -12.8, padC, { cast: false });
    // Pull-up bars: three heights on four posts.
    for (const px of [-174.6, -173, -171.4, -169.8]) sb.addBox(px - 0.05, Y, -15.55, px + 0.05, Y + 2.3, -15.45, steel);
    for (const [bx0, bx1, by] of [[-174.6, -173, 1.7], [-173, -171.4, 2.0], [-171.4, -169.8, 2.3]] as const) {
      sb.addBox(bx0, Y + by - 0.04, -15.54, bx1, Y + by + 0.04, -15.46, steel);
    }
    boxes.push({ x0: -174.75, x1: -169.65, z0: -15.65, z1: -15.35, top: Y + 2.35, kind: 'rail' });
    // Parallel bars.
    for (const bz of [-15.8, -15.2]) {
      sb.addBox(-167.4, Y + 1.12, bz - 0.04, -165.2, Y + 1.2, bz + 0.04, steel);
      for (const px of [-167.2, -165.4]) sb.addBox(px - 0.04, Y, bz - 0.04, px + 0.04, Y + 1.14, bz + 0.04, steel);
    }
    boxes.push({ x0: -167.5, x1: -165.1, z0: -15.95, z1: -15.05, top: Y + 1.25, kind: 'rail' });
    // Step-up blocks and a sit-up bench.
    for (const [sx, sh] of [[-163.6, 0.25], [-162.8, 0.4], [-162, 0.55]] as const) sb.addBox(sx - 0.35, Y, -16.2, sx + 0.35, Y + sh, -15.2, concC);
    boxes.push({ x0: -163.95, x1: -161.65, z0: -16.2, z1: -15.2, top: Y + 0.55, kind: 'step' });
    sb.addBox(-169, Y + 0.38, -13.9, -167, Y + 0.46, -13.5, steel);
    for (const px of [-168.8, -167.2]) sb.addBox(px - 0.04, Y, -13.75, px + 0.04, Y + 0.4, -13.65, steel);
    boxes.push({ x0: -169.05, x1: -166.95, z0: -13.95, z1: -13.45, top: Y + 0.5, kind: 'bench' });
    // Concrete ping-pong tables (x -146..-126), the kind every Catalan seafront has.
    for (const tx of [-142, -130]) {
      sb.addBox(tx - 1.37, Y + 0.7, -16.26, tx + 1.37, Y + 0.76, -13.74, tableC);
      sb.addBox(tx - 0.02, Y + 0.76, -16.26, tx + 0.02, Y + 0.92, -13.74, netC);
      sb.addBox(tx - 1.37, Y + 0.761, -15.02, tx + 1.37, Y + 0.763, -14.98, netC, { cast: false });
      for (const lx of [tx - 0.9, tx + 0.9]) sb.addBox(lx - 0.18, Y, -15.4, lx + 0.18, Y + 0.7, -14.6, concC);
      boxes.push({ x0: tx - 1.4, x1: tx + 1.4, z0: -16.3, z1: -13.7, top: Y + 0.92, kind: 'table' });
    }
    // Tamarisk groves by the far ramps and a bike rack.
    for (const [tx, tz] of [[-192, -15], [-107, -16.5], [-102, -13.8], [-98, -17.6], [-157, -17.5], [-147.4, -17.6]] as const) {
      const t = makeTamarisk(Math.floor(tx * 7 + tz * 3));
      place(t.group, tx, Y, tz);
      addCircle(tx, tz, t.radius, Y + 4, 'tree', true, false);
    }
    for (let k = 0; k < 5; k++) {
      const hx = -114.4 + k * 0.7;
      sb.addBox(hx - 0.03, Y, -13.2, hx + 0.03, Y + 0.8, -13.14, steel);
      sb.addBox(hx - 0.03, Y + 0.74, -13.2, hx + 0.03, Y + 0.8, -12.4, steel);
      sb.addBox(hx - 0.03, Y, -12.46, hx + 0.03, Y + 0.8, -12.4, steel);
    }
    boxes.push({ x0: -114.5, x1: -111.5, z0: -13.7, z1: -11.9, top: Y + 0.85, kind: 'rail' });
    for (const [bx, col] of [[-113.7, 0x3d73c7], [-112.3, 0xe5302a]] as const) {
      place(makeParkedBike(col), bx, Y, -12.8, Math.PI / 2);
    }
  }
  buildMontgatExtras(root, { groundY: GROUND_Y, sandFloor, addCircle, addBox: (b) => boxes.push(b) });
  buildKiteHouse(root, { groundY: GROUND_Y, addCircle, addBox: (b) => boxes.push(b) });
  // Painted cycle path on the promenade's land side.
  const cycleGlyph = paintTexture((g) => {
    g.strokeStyle = 'rgba(250,248,240,0.85)';
    g.lineWidth = 10;
    for (const cx of [70, 186]) { g.beginPath(); g.arc(cx, 150, 46, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(70, 150); g.lineTo(120, 80); g.lineTo(186, 150); g.moveTo(120, 80); g.lineTo(170, 80); g.lineTo(186, 150); g.stroke();
  });
  const glyphMat = new THREE.MeshBasicMaterial({ map: cycleGlyph, transparent: true, depthWrite: false, color: 0xdddddd });
  // The lane itself: white edge lines and a dashed middle line painted on the slabs, as in the
  // real town, from the Montgat side to where the strip's buildings begin.
  {
    const LANE_Z0 = -6.9, LANE_Z1 = -4.5;
    const lineM = M(0xeeeae0, 0.75);
    // As far as the road that comes up from under the tracks.
    const LANE_X0 = -96, LANE_X1 = 40;
    const dl = SEAFRONT_DISTILLERY;
    const spans = ([[LANE_X0, Math.min(LANE_X1, dl.x0 - 2)], [Math.max(LANE_X0, dl.x1 + 2), LANE_X1]] as [number, number][])
      .filter(([a, b]) => b - a > 2);
    for (const [x0, x1] of spans) {
      for (const lz of [LANE_Z0 + 0.08, LANE_Z1 - 0.08]) {
        const line = box(x1 - x0, 0.004, 0.1, lineM);
        line.position.set((x0 + x1) / 2, GROUND_Y + 0.008, lz);
        line.receiveShadow = true;
        root.add(line);
      }
      for (let x = x0 + 1; x + 1.5 < x1; x += 3) {
        const dash = box(1.5, 0.004, 0.08, lineM);
        dash.position.set(x + 0.75, GROUND_Y + 0.008, (LANE_Z0 + LANE_Z1) / 2);
        dash.receiveShadow = true;
        root.add(dash);
      }
    }
  }
  for (let x = -84; x <= EDGE.promE - 8; x += 28) {
    if (x > SEAFRONT_DISTILLERY.x0 - 2 && x < SEAFRONT_DISTILLERY.x1 + 2) continue;
    if (x > 40 || seafrontLayout.blocks.some((b) => x > b.x0 - 1 && x < b.x1 + 1)) continue;
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), glyphMat);
    gm.rotation.x = -Math.PI / 2;
    gm.position.set(x, GROUND_Y + 0.012, -5.7);
    root.add(gm);
  }

  yield 'Boardwalk pavilions: the projects, the blog and about';
  // ---- Boardwalk pavilions: the projects, the blog and about -------------------------
  const pavilions = seafrontLayout.pavilions;
  const street = pavilions.find((p) => p.id === 'stemma')!, PZ0 = street.z0, PZ1 = street.z1;
  let catScreenMesh: THREE.Mesh | null = null, updateArcade: (time: number) => void = () => {}, arcadeParts!: ArcadeParts;
  // The light pavilions are clad in horizontal timber boards on the sides and back, with a
  // plastered front around the shop window; all of them stand on a concrete plinth under a
  // metal-capped roof whose canopy has a timber soffit.
  // (A texture map keeps it out of the bake's shared vertex-colored material, which would drop the boards.)
  const cladM = new THREE.MeshStandardMaterial({
    color: 0x9c7d62, map: plaster.map, roughnessMap: plaster.roughnessMap, roughness: 0.86,
  });
  patchSlats(cladM, 7, 0.32);
  const soffitM = M(0xb08a64, 0.85);
  const plinthM = M(0x8d8a84, 0.9);
  const copingM = M(0x8a8d92, 0.5, 0.5);
  for (const p of pavilions) {
    if (p.id === 'arcade') continue;
    const g = new THREE.Group();
    const accent = parseInt(p.color.slice(1), 16);
    const depth = PZ1 - PZ0;
    const h = 3.9;
    const body = box(p.w, h, depth, p.dark ? M(0x101933, 0.6) : cladM);
    body.position.set(0, h / 2, 0);
    g.add(body);
    if (!p.dark) {
      const front = box(p.w + 0.04, h - 0.22, 0.08, facadeMat(0xf4f1ea));
      front.position.set(0, (h + 0.22) / 2, depth / 2 - 0.02);
      g.add(front);
    }
    const plinth = box(p.w + 0.1, 0.24, depth + 0.1, plinthM);
    plinth.position.set(0, 0.12, 0);
    g.add(plinth);
    const roofSlab = box(p.w + 0.6, 0.25, depth + 2.2, M(0xe9e6df, 0.8));
    roofSlab.position.set(0, h + 0.12, 1.1);
    g.add(roofSlab);
    const coping = box(p.w + 0.66, 0.07, depth + 2.26, copingM);
    coping.position.set(0, h + 0.27, 1.1);
    g.add(coping);
    const soffit = box(p.w + 0.5, 0.03, 2.15, soffitM);
    soffit.position.set(0, h - 0.015, depth / 2 + 1.08);
    g.add(soffit);
    const fascia = box(p.w + 0.62, 0.5, 0.08, M(accent, 0.6));
    fascia.position.set(0, h - 0.05, (PZ1 - PZ0) / 2 + 2.2);
    g.add(fascia);
    const awningRoll = cyl(0.14, 0.14, p.w + 0.56, M(accent, 0.55), 10);
    awningRoll.rotation.z = Math.PI / 2;
    awningRoll.position.set(0, h - 0.3, (PZ1 - PZ0) / 2 + 2.18);
    g.add(awningRoll);
    // Rounded front pilasters + canopy posts.
    for (const sx of [-(p.w / 2 - 0.08), p.w / 2 - 0.08]) {
      const pil = cyl(0.12, 0.12, h, M(0xe8e1d5, 0.78), 10);
      pil.position.set(sx, h / 2, (PZ1 - PZ0) / 2);
      g.add(pil);
    }
    for (const sx of [-p.w / 2, p.w / 2]) {
      const post = cyl(0.06, 0.06, h, M(0xe9e6df, 0.6, 0.3), 8);
      post.position.set(sx, h / 2, (PZ1 - PZ0) / 2 + 2.1);
      g.add(post);
    }
    if (p.id !== 'coriolis') {
      const winW = p.w * 0.66;
      const winX = -p.w * 0.12;
      const winZ = (PZ1 - PZ0) / 2;
      // Sunlit shop interior display backing, shelves, and small props behind glazing.
      const bay = box(winW - 0.12, 2.46, 0.04, new THREE.MeshStandardMaterial({
        color: 0xfff0d4, emissive: 0x4a3519, emissiveIntensity: 0.42, roughness: 0.88,
      }));
      bay.position.set(winX, 1.45, winZ - 0.04);
      g.add(bay);
      const woodM = M(0x8c6442, 0.78);
      for (const sy of [0.95, 1.75]) {
        const shelf = box(winW - 0.24, 0.07, 0.12, woodM);
        shelf.position.set(winX, sy, winZ + 0.02);
        g.add(shelf);
        for (let k = -2; k <= 2; k++) {
          const itemC = k % 2 === 0 ? accent : (k + 2) % 3 === 0 ? 0xf4f1ea : 0x1fc9b7;
          const item = box(0.24, 0.22 + ((Math.abs(k) + (sy > 1.3 ? 1 : 0)) % 2) * 0.1, 0.1, M(itemC, 0.55));
          item.position.set(winX + k * (winW * 0.16), sy + 0.15, winZ + 0.03);
          g.add(item);
        }
      }
      for (const mx of [winX - winW * 0.48, winX, winX + winW * 0.48]) {
        const mul = box(0.06, 2.55, 0.08, woodM);
        mul.position.set(mx, 1.45, winZ + 0.04);
        g.add(mul);
      }
      const glass = box(winW, 2.6, 0.06, shopGlassMat);
      glass.position.set(winX, 1.45, winZ + 0.04);
      g.add(glass);
      const bTex = opts.boothScreens?.[p.id];
      if (bTex) {
        const sw = p.id === 'stemma' ? 3.04 : p.id === 'blog' ? 3.2 : 3.52;
        const sh = sw / 1.6;
        const sx = p.id === 'stemma' ? -0.3 : -p.w * 0.12;
        const sy = 1.5;
        const sz = (PZ1 - PZ0) / 2 + 0.11;
        const scrFrame = box(sw + 0.16, sh + 0.16, 0.05, M(0x0b1224, 0.45, 0.35));
        scrFrame.position.set(sx, sy, sz - 0.025);
        g.add(scrFrame);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: bTex }));
        scr.position.set(sx, sy, sz + 0.01);
        scr.name = `booth-${p.id}`;
        g.add(scr);
      }
      const door = box(1.2, 2.5, 0.06, M(accent, 0.55));
      door.position.set(p.w * 0.34, 1.3, (PZ1 - PZ0) / 2 + 0.04);
      g.add(door);
      const lintel = box(1.4, 0.12, 0.1, M(accent, 0.3, 0.25));
      lintel.position.set(p.w * 0.34, 2.66, (PZ1 - PZ0) / 2 + 0.07);
      g.add(lintel);
      const mat = box(1.5, 0.015, 0.85, M(accent, 0.88));
      mat.position.set(p.w * 0.34, 0.018, (PZ1 - PZ0) / 2 + 0.55);
      g.add(mat);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(Math.min(p.w * 0.85, 7.5), 0.85, 0.1), new THREE.MeshStandardMaterial({ map: signTexture(p.title, p.sub, p.color, { aspect: Math.min(p.w * 0.85, 7.5) / 0.85 }) }));
      sign.position.set(0, h + 0.75, (PZ1 - PZ0) / 2 + 1.6);
      g.add(sign);
    }
    shadowed(g);
    place(g, p.x, GROUND_Y, (PZ0 + PZ1) / 2);
    boxes.push({ x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0: PZ0, z1: PZ1, top: GROUND_Y + h, kind: 'building' });
    for (const sx of [-p.w / 2, p.w / 2]) addCircle(p.x + sx, PZ1 + 2.1, 0.06, GROUND_Y + h, 'post', true, true);
  }
  // The arcade: every game in one place, in a tent one can walk into (arcade.ts).
  const arcade = ARCADE, arcadeLine = arcade.z1 + HALL.line;
  {
    const built = makeArcade(opts.boothScreens ?? {}, GROUND_Y - SAND_Y);
    place(built.group, arcade.x, GROUND_Y, arcade.z1);
    catScreenMesh = built.catScreen;
    updateArcade = built.update;
    arcadeParts = built.parts;
    const ax0 = arcade.x - arcade.w / 2, ax1 = arcade.x + arcade.w / 2, { z0, z1 } = arcade, high = GROUND_Y + HALL.eave, tall = GROUND_Y + 2.9, t = 0.08;
    const solid = (x0: number, x1: number, a: number, b: number, top: number, kind = 'kiosk') => boxes.push({ x0, x1, z0: a, z1: b, top, kind });
    // The canvas, then the cabinets along the back, whose controls stand out a little.
    solid(ax0 - t, ax1 + t, z0 - t, z0 + t, high, 'wall');
    for (const x of [ax0, ax1]) solid(x - t, x + t, z0, z1 - HALL.open, high, 'wall');
    const nook = arcade.x + CAT_SCREEN.x + CAT_SCREEN.w / 2 + 0.25;
    solid(ax0, nook, z0, arcadeLine + CAT_SCREEN.z + 0.1, tall);
    solid(nook, ax1, z0, arcadeLine + 0.07, tall);
    solid(arcade.x + CLAW.x - 0.65, arcade.x + CLAW.x + 0.65, arcadeLine, arcadeLine + 0.13, tall);
    for (const f of FIXTURES) { const p = footprint(f); solid(arcade.x + p.x0, arcade.x + p.x1, z1 + p.z0, z1 + p.z1, GROUND_Y + f.top, f.table ? 'table' : 'kiosk'); }
    solid(arcade.x + PRIZES.x0, arcade.x + PRIZES.x1, z1 + PRIZES.z0, z1 + PRIZES.z1, GROUND_Y + 2.7);
    for (const x of HALL.posts) addCircle(arcade.x + x, z1, 0.08, high, 'post', true, true);
    for (const game of ARCADE_GAMES) stops0.push({ id: game.id, label: game.label, kind: game.kind, href: game.href, color: game.color, x: arcade.x + game.x, z: arcadeLine + 1.2, r: game.wide ? 1.7 : 1.12 });
  }
  const gameX = (id: string) => arcade.x + ARCADE_GAMES.find((game) => game.id === id)!.x;
  // Start-view boardwalk life: festive bunting, planter pots, cafe sets, and parked bicycles.
  root.add(makeBunting(new THREE.Vector3(-42, GROUND_Y + 3.85, PZ1 + 2.1), new THREE.Vector3(-38.6, GROUND_Y + 3.85, PZ1 + 2.1)));
  for (const [fx, fz, fc] of [
    [-41.6, -10.2, 0xe5487a],
    [-18.6, -10.2, 0xffb020],
    [-38.8, -9.9, 0xffb020],
    [-9.5, -10.2, 0x1fc9b7],
  ] as [number, number, number][]) {
    toppleSpecs.push({ id: `pot-${toppleSpecs.length}`, kind: 'pot', x: fx, y: GROUND_Y, z: fz, ry: fx, color: fc });
  }
  // Freestanding wooden café A-frame menu boards tucked beside promenade and Rambla café fronts.
  for (const [bx, bz, ry, col] of [
    [133.8, -10.45, 0.15, 0x3d73c7],
    [147.4, -10.45, -0.18, 0xb5700a],
    [275.2, -10.45, 0.12, 0x8a2f2c],
    [304.6, -10.45, -0.14, 0xe5487a],
    [-26.5, 32.8, Math.PI + 0.16, 0x2f6b4f],
    [20.5, 32.8, Math.PI - 0.12, 0x2a5aa8],
    [140.5, 33, Math.PI + 0.1, 0xb5700a],
    // Down Carrer del Mar, against the shops.
    [2.75, 37.3, -Math.PI / 2 - 0.12, 0x3d3129],
    [-2.75, 45.4, Math.PI / 2 + 0.14, 0x8a2f2c],
    [2.75, 66.9, -Math.PI / 2 + 0.1, 0x2f6b4f],
    [-2.75, 79.1, Math.PI / 2 - 0.12, 0x2a5aa8],
  ] as const) {
    toppleSpecs.push({ id: `board-${toppleSpecs.length}`, kind: 'board', x: bx, y: GROUND_Y, z: bz, ry, color: col });
  }
  // Light plastic sand buckets on the dry beach sand, toppleable at zoomies speed.
  for (const [bx, bz, col] of [
    [-26, -30, 0xe5487a],
    [-16, -34, 0x1fc9b7],
    [15, -32, 0xffb020],
    [43.6, -29, 0x3d73c7],
    [118, -33, 0xe5487a],
    [216, -30, 0xffb020],
    [318, -31, 0x1fc9b7],
  ] as const) {
    toppleSpecs.push({ id: `bucket-${toppleSpecs.length}`, kind: 'bucket', x: bx, y: sandFloor(bz), z: bz, ry: bx * 0.7, color: col });
  }
  const addCup = (x: number, z: number) => {
    const cup = cyl(0.04, 0.03, 0.1, M(0xf4f1ea, 0.5), 8);
    cup.position.set(x, GROUND_Y + 0.85, z);
    root.add(cup);
  };
  for (const [tx, tz, col] of [[-13.8, -8.8, 0x1fc9b7]] as [number, number, number][]) {
    const chairRy = tx;
    place(makeCafeSet(col), tx, GROUND_Y, tz, chairRy);
    addCircle(tx, tz, 0.5, GROUND_Y + 0.8, 'table', false, false);
    for (const [cx, cz] of cafeChairs(tx, tz, chairRy)) addCircle(cx, cz, 0.24, GROUND_Y + 0.87, 'chair', false, false);
    addCup(tx + 0.1, tz - 0.06);
  }
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 14, Math.PI), M(0x2a2f3d, 0.4, 0.6));
  hoop.position.set(-17.35, GROUND_Y, -8.5);
  root.add(hoop);
  place(makeParkedBike(0xe5302a), -17.8, GROUND_Y, -8.5, 0.35);
  place(makeParkedBike(0x1fc9b7), -16.9, GROUND_Y, -8.5, 0.15);
  boxes.push({ x0: -18.4, x1: -16.3, z0: -9.0, z1: -8.0, top: GROUND_Y + 1.0, kind: 'bike' });
  // About: a little terrace + welcome A-frame board in front of the café.
  const about = pavilions.find((p) => p.id === 'about')!, blog = pavilions.find((p) => p.id === 'blog')!;
  for (const tx of [about.x - 3.5, about.x + 3.5]) {
    const chairRy = r() * 3;
    place(makeCafeSet(0x8bcb3c), tx, GROUND_Y, -9.8, chairRy);
    addCircle(tx, -9.8, 0.5, GROUND_Y + 0.8, 'table', false, false);
    for (const [cx, cz] of cafeChairs(tx, -9.8, chairRy)) addCircle(cx, cz, 0.24, GROUND_Y + 0.87, 'chair', false, false);
    addCup(tx - 0.08, -9.72);
  }
  {
    const aboard = new THREE.Group();
    const frameM = M(0x5e4a3a, 0.85);
    const front = box(0.56, 0.84, 0.04, M(0x1b2436, 0.85));
    front.position.set(0, 0.45, 0.14); front.rotation.x = -0.22;
    const back = box(0.56, 0.84, 0.04, frameM);
    back.position.set(0, 0.45, -0.14); back.rotation.x = 0.22;
    aboard.add(front, back);
    place(shadowed(aboard), about.x - 3.1, GROUND_Y, PZ1 + 1.0, 0.25);
  }
  // An advertising column between the arcade and Coriolis: Leash Fiesta, the Roblox spinoff (its cabinet is in the arcade).
  const column = { x: -40.1, z: -8.6 };
  place(makePosterColumn(), column.x, GROUND_Y, column.z, -0.45);
  addCircle(column.x, column.z, 0.62, GROUND_Y + 3.4, 'pole', true, false);
  // Blog: racks of magazines out front.
  place(makeKiosk(0xe5487a), blog.x, GROUND_Y, -10.6, 0);
  boxes.push({ x0: blog.x - 1.3, x1: blog.x + 1.3, z0: -11.5, z1: -9.7, top: GROUND_Y + 2.8, kind: 'kiosk' });
  // Eat Prey Nap: low straw-yellow play cushion outside for booth Tofu.
  const catX = gameX('eat-prey-nap');
  place(makeCatBed(), catX, GROUND_Y + 0.02, arcadeLine + CAT_SCREEN.z + 0.85);
  // dopepod: small radio station with a studio window on La Rambla (radioStation.ts).
  const ramblaLayout = SEAFRONT_LAYOUT.districts.find((d) => d.id === 'rambla')!;
  const podPav = ramblaLayout.pavilions.find((p) => p.id === 'dopepod')!;
  const radio = makeRadioStation(opts.boothScreens?.dopepod);
  place(radio.group, podPav.x, GROUND_Y, podPav.z1);
  boxes.push({
    x0: podPav.x - podPav.w / 2,
    x1: podPav.x + podPav.w / 2,
    z0: podPav.z0,
    z1: podPav.z1,
    top: GROUND_Y + RADIO_STATION.height,
    kind: 'building',
  });
  for (const sx of [-(podPav.w / 2 - 0.14), podPav.w / 2 - 0.14]) {
    addCircle(podPav.x + sx, podPav.z1 + RADIO_STATION.canopy - 0.14, 0.06, GROUND_Y + RADIO_STATION.height, 'post', true, true);
  }
  toppleSpecs.push({ id: `pot-${toppleSpecs.length}`, kind: 'pot', x: podPav.x - podPav.w / 2 - 0.55, y: GROUND_Y, z: podPav.z1 - 0.1, ry: 0.7, color: 0xd94ca6 });
  stops0.push({
    id: podPav.id,
    label: podPav.title,
    kind: podPav.sub,
    href: podPav.href,
    color: podPav.color,
    x: podPav.x,
    z: podPav.z1 + 1.35,
    r: 3.0,
  });
  // Coriolis: the LED wall on the pavilion's front, facing the promenade.
  const cor = pavilions.find((p) => p.id === 'coriolis')!;
  const wallX = cor.x, wallY = GROUND_Y + 2.3, wallZ = PZ1 + 0.05;
  const bezel = box(4.4, 4.4, 0.25, M(0x07090e, 0.4, 0.5));
  bezel.position.set(wallX, wallY, wallZ + 0.1);
  root.add(bezel);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 4.0), new THREE.MeshBasicMaterial({ map: opts.coriolisTex }));
  screen.position.set(wallX, wallY, wallZ + 0.24);
  root.add(screen);
  const cSign = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.7, 0.1), new THREE.MeshStandardMaterial({ map: signTexture('Coriolis', 'Live 128×128 · X', '#5eea8c', { aspect: 4.0 / 0.7, bg: '#0b1430', fg: '#5eea8c' }) }));
  cSign.position.set(wallX, GROUND_Y + 4.65, PZ1 + 1.6);
  root.add(cSign);
  // stemma: four live level bars in the window and speakers by the door.
  const stem = pavilions.find((p) => p.id === 'stemma')!;
  const stemmaBars: THREE.Mesh[] = [];
  const barCols = [0xe5487a, 0xffb020, 0x1fc9b7, 0x8bcb3c];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1, 0.08), new THREE.MeshStandardMaterial({ color: barCols[i], emissive: barCols[i], emissiveIntensity: 1 }));
    m.position.set(stem.x - 3.65 + i * 0.42, GROUND_Y + 0.6, PZ1 + 0.12);
    m.scale.y = 0.2;
    m.userData.dynamic = true;
    root.add(m);
    stemmaBars.push(m);
  }
  const stemmaCones: THREE.Mesh[] = [];
  for (const sx of [stem.x - 4.4, stem.x + 4.4]) {
    const sp = box(0.7, 1.15, 0.6, M(0x1b1b1f, 0.6));
    sp.position.set(sx, GROUND_Y + 0.58, PZ1 + 0.8);
    root.add(sp);
    const cone = cyl(0.22, 0.22, 0.04, M(0x3a3a40, 0.4, 0.3), 16);
    cone.rotation.x = Math.PI / 2;
    cone.position.set(sx, GROUND_Y + 0.7, PZ1 + 1.11);
    cone.userData.dynamic = true;
    root.add(cone);
    stemmaCones.push(cone);
    boxes.push({ x0: sx - 0.35, x1: sx + 0.35, z0: PZ1 + 0.5, z1: PZ1 + 1.1, top: GROUND_Y + 1.15, kind: 'speaker' });
  }
  {
    const crate = box(0.54, 0.36, 0.44, M(0x8c6442, 0.85));
    crate.position.set(stem.x - 3.3, GROUND_Y + 0.18, PZ1 + 0.85);
    root.add(crate);
    for (let k = 0; k < 4; k++) {
      const sleeve = box(0.04, 0.36, 0.36, M([0x1fc9b7, 0xffb020, 0xe5487a, 0xf4f1ea][k], 0.6));
      sleeve.position.set(stem.x - 3.45 + k * 0.1, GROUND_Y + 0.34, PZ1 + 0.85);
      root.add(sleeve);
    }
  }

  yield 'Beach';
  // ---- Beach ---------------------------------------------------------------------------
  // White tent beach bar (xiringuito).
  const bar = new THREE.Group();
  const tent = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.2, 4, 1, true), M(0xf6f4ef, 0.8, 0, { side: THREE.DoubleSide }));
  tent.rotation.y = Math.PI / 4;
  tent.position.y = 3.6;
  bar.add(tent);
  const valanceM = M(0xeae4d6, 0.85, 0, { side: THREE.DoubleSide });
  const tentSide = 4.6 * Math.SQRT2;
  const tentHalf = tentSide / 2;
  for (const [vx, vz, sx, sz] of [[0, tentHalf, tentSide, 0.04], [0, -tentHalf, tentSide, 0.04], [tentHalf, 0, 0.04, tentSide], [-tentHalf, 0, 0.04, tentSide]]) {
    const val = box(sx, 0.24, sz, valanceM);
    val.position.set(vx, 2.42, vz);
    bar.add(val);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = sx * BEACH_BAR.post, pz = sz * BEACH_BAR.post;
    const post = cyl(0.06, 0.06, 2.6, M(0xe9e6df, 0.6, 0.3), 6);
    post.position.set(px, 1.3, pz);
    bar.add(post);
    addCircle(BEACH_BAR.x + px, BEACH_BAR.z + pz, 0.08, SAND_Y + 2.6, 'pole', false, false);
  }
  const counter = box(4.2, 1.08, 1.0, M(0x8c7362, 0.82));
  counter.position.set(0, 0.54, -1.2);
  bar.add(counter);
  const counterTop = box(4.4, 0.08, 1.18, M(0xd8c3a5, 0.72));
  counterTop.position.set(0, 1.12, -1.2);
  bar.add(counterTop);
  const stoolWood = M(0x7c5a3a, 0.85);
  const stoolSeat = M(0xd8c3a5, 0.8);
  for (const sx of [-1.4, -0.48, 0.48, 1.4]) {
    const seat = cyl(0.18, 0.17, 0.06, stoolSeat, 10);
    seat.position.set(sx, 0.74, -0.32);
    bar.add(seat);
    const stem = cyl(0.035, 0.05, 0.62, stoolWood, 6);
    stem.position.set(sx, 0.42, -0.32);
    bar.add(stem);
  }
  const bottleCols = [0x1fc9b7, 0xffb020, 0x8bcb3c, 0xe5487a, 0x3d73c7];
  for (let i = 0; i < 5; i++) {
    const b = cyl(0.03, 0.04, 0.28, M(bottleCols[i], 0.35, 0.15), 7);
    b.position.set(-1.2 + i * 0.22, 1.3, -1.55);
    bar.add(b);
  }
  const deckB = box(BEACH_BAR.half * 2, BEACH_BAR.deck, BEACH_BAR.half * 2, deckMat);
  deckB.position.y = BEACH_BAR.deck / 2;
  bar.add(deckB);
  shadowed(bar);
  place(bar, BEACH_BAR.x, SAND_Y, BEACH_BAR.z);
  boxes.push({ x0: -8.2, x1: -3.8, z0: -32.8, z1: -31.6, top: SAND_Y + 1.2, kind: 'counter' });
  for (const [tx, tz] of [[-8, -28.5], [-4, -28.5]]) {
    const chairRy = r() * 3;
    place(makeCafeSet(0xf4f1ea), tx, SAND_Y + BEACH_BAR.deck, tz, chairRy);
    addCircle(tx, tz, 0.5, SAND_Y + 0.9, 'table', false, false);
    for (const [cx, cz] of cafeChairs(tx, tz, chairRy)) addCircle(cx, cz, 0.24, SAND_Y + 0.87, 'chair', false, false);
  }
  place(makeLifeguardTower(), 8, sandFloor(-46), -46);
  addCircle(8, -46, 0.8, sandFloor(-46) + 2.2, 'tower', false, false);
  // Tamarisks on the beach by the pavilions.
  for (const [tx, tz] of [[-58, -25], [-54, -31], [-42.8, -27], [-62, -33], [-37, -33]]) {
    const t = makeTamarisk(Math.floor(tx * 3 + tz));
    place(t.group, tx, sandFloor(tz), tz);
    addCircle(tx, tz, t.radius, sandFloor(tz) + 4, 'tree', true, false);
  }
  // Pier-side fish bucket: draws greedy gulls if Millie barks near it.
  const fishBucketPos = { x: PIER.x1 + 7, z: -21.5 };
  {
    const fbY = sandFloor(fishBucketPos.z);
    const fb = new THREE.Group();
    const bucket = cyl(0.24, 0.18, 0.34, M(0x88929e, 0.35, 0.65), 12);
    bucket.position.y = 0.17;
    fb.add(bucket);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 6, 14), M(0x6e7884, 0.3, 0.7));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.34;
    fb.add(rim);
    const fishM = M(0x7ca2bd, 0.28, 0.55);
    for (let i = 0; i < 3; i++) {
      const fish = cyl(0.015, 0.045, 0.24, fishM, 7);
      fish.position.set((i - 1) * 0.07, 0.36, (i % 2 ? 0.04 : -0.04));
      fish.rotation.set(0.35 * (i % 2 ? 1 : -1), i * 0.7, 0.45 - i * 0.38);
      fb.add(fish);
    }
    place(shadowed(fb), fishBucketPos.x, fbY, fishBucketPos.z);
    addCircle(fishBucketPos.x, fishBucketPos.z, 0.3, fbY + 0.45, 'bucket', false, false);
  }
  // Boulder clusters.
  for (const [bx, bz] of [[22, -50], [-24, -52], [54, -48]]) {
    for (let k = 0; k < 4; k++) {
      const s = 0.5 + r() * 0.6;
      const rock = new THREE.Mesh(rockGeo, rockMats[k % 3]);
      rock.scale.set(s * 1.3, s, s);
      rock.position.set(bx + (r() - 0.5) * 2, sandFloor(bz) + s * 0.4, bz + (r() - 0.5) * 2);
      rock.castShadow = true;
      root.add(rock);
    }
    addCircle(bx, bz, 1.4, sandFloor(bz) + 1, 'rock', true, false);
  }
  const umbCols: [number, number][] = [[0xe5487a, 0xf4f1ea], [0xffb020, 0x1fc9b7], [0x3d73c7, 0xf4f1ea], [0x8bcb3c, 0xffb020], [0xd9705a, 0xf4f1ea]];
  const towels = [0xe5487a, 0x1fc9b7, 0xffb020, 0x3d73c7, 0x8bcb3c, 0xf4f1ea];
  const sunbathers: { x: number; z: number; ry: number; tilt: number }[] = [];
  // Towels go home with their owners (game3d.ts), so they stay out of the baked scenery.
  const beachTowels = new THREE.Group();
  // Towels lie along the slope of the sand.
  const sandTilt = (z: number) => -Math.atan((sandFloor(z + 0.8) - sandFloor(z - 0.8)) / 1.6);
  for (const [ux, uz] of [[-20, -34], [-14, -41], [6, -36], [16, -42], [36, -36], [48, -41], [-30, -44], [28, -48], [62, -44], [-70, -40], [-76, -30]]) {
    place(makeBeachUmbrella(...pick(umbCols)), ux, sandFloor(uz), uz);
    addCircle(ux, uz, 0.12, sandFloor(uz) + 2.1, 'umbrella', true, false);
    const tw = makeTowel(pick(towels));
    tw.position.set(ux + 1.2, sandFloor(uz) + 0.01, uz + 0.3);
    tw.rotation.x = sandTilt(uz + 0.3);
    beachTowels.add(tw);
    if (r() < 0.65) {
      tw.rotation.y = r() * 0.4;
      sunbathers.push({ x: ux + 1.2, z: uz + 0.3, ry: tw.rotation.y, tilt: tw.rotation.x });
    }
  }
  // The Montgat end of the beach (x -196..-90). Deterministic (no r() calls) so the random
  // layout after this point is unchanged. The sandcastle (x -150), the quest sunbather
  // (x -124), the anglers (x -176, z -56) and the shoreline keep their room.
  {
    const sb = seafrontBuilder;
    const frameC = 0xf2efe8;
    // Rented sun loungers in pairs under shared umbrellas: one block by the Xiringuito
    // Montgat, one by the far ramp, with a lane left open down from each ramp.
    const loungerBlocks = [
      { x0: -115, z0: -27.5, cols: 4, cushion: 0x2f7fc1, umb: [0x2f7fc1, 0xf4f1ea] as [number, number] },
      { x0: -180, z0: -28.5, cols: 2, cushion: 0xe8a33d, umb: [0xe8a33d, 0xf4f1ea] as [number, number] },
    ];
    for (const L of loungerBlocks) {
      for (let row = 0; row < 2; row++) {
        for (let c = 0; c < L.cols; c++) {
          const ux = L.x0 + c * 4, uz = L.z0 - row * 4.2;
          for (const dx of [-0.85, 0.85]) {
            const lx = ux + dx, y = sandFloor(uz);
            sb.addBox(lx - 0.33, y, uz - 0.95, lx + 0.33, y + 0.3, uz + 0.95, frameC, { cast: false });
            sb.addBox(lx - 0.3, y + 0.3, uz - 0.92, lx + 0.3, y + 0.36, uz + 0.4, L.cushion, { cast: false });
            // Raised backrest at the inland end, stepped up toward the head.
            sb.addBox(lx - 0.3, y + 0.3, uz + 0.4, lx + 0.3, y + 0.52, uz + 0.66, L.cushion);
            sb.addBox(lx - 0.3, y + 0.3, uz + 0.66, lx + 0.3, y + 0.76, uz + 0.92, L.cushion);
            boxes.push({ x0: lx - 0.35, x1: lx + 0.35, z0: uz - 0.97, z1: uz + 0.97, top: y + 0.4, kind: 'lounger' });
          }
          place(makeBeachUmbrella(...L.umb), ux, sandFloor(uz), uz + 0.5);
          addCircle(ux, uz + 0.5, 0.12, sandFloor(uz) + 2.1, 'umbrella', true, false);
        }
      }
    }
    // Beach volleyball court with its net across the middle (x -170..-162, z -48..-32).
    {
      const cx = -166, cz = -40, hw = 4, hl = 8;
      const lineC = 0x3d73c7;
      const line = (x0: number, z0: number, x1: number, z1: number) =>
        sb.addBox(x0, sandFloor((z0 + z1) / 2) - 0.02, z0, x1, sandFloor((z0 + z1) / 2) + 0.03, z1, lineC, { cast: false });
      for (const z of [cz - hl, cz + hl]) line(cx - hw, z - 0.04, cx + hw, z + 0.04);
      // Side lines in short pieces so they follow the beach's slope.
      for (let z = cz - hl; z < cz + hl; z += 2) for (const x of [cx - hw, cx + hw]) line(x - 0.04, z, x + 0.04, z + 2);
      const ny = sandFloor(cz);
      for (const px of [cx - hw - 0.6, cx + hw + 0.6]) {
        sb.addBox(px - 0.06, ny, cz - 0.06, px + 0.06, ny + 2.55, cz + 0.06, 0xd8d2c4);
        addCircle(px, cz, 0.1, ny + 2.6, 'pole', true, false);
      }
      sb.addBox(cx - hw - 0.6, ny + 2.36, cz - 0.015, cx + hw + 0.6, ny + 2.43, cz + 0.015, 0xf4f1ea);
      sb.addBox(cx - hw - 0.55, ny + 1.6, cz - 0.01, cx + hw + 0.55, ny + 2.36, cz + 0.01, 0x2a2f3d, { cast: false });
      sb.addBox(cx - hw - 0.6, ny + 1.55, cz - 0.015, cx + hw + 0.6, ny + 1.6, cz + 0.015, 0xf4f1ea);
    }
    // A timber walkway down the sand from the far ramp to the waterline, in slope-following planks.
    for (let z = -23.6; z > -50; z -= 1.6) {
      const y = sandFloor(z - 0.8);
      sb.addBox(-185.2, y - 0.04, z - 1.55, -182.8, y + 0.05, z, 0x9a7554, { cast: false });
    }
    // A second lifeguard tower for this end of the beach.
    place(makeLifeguardTower(), -112, sandFloor(-46), -46);
    addCircle(-112, -46, 0.8, sandFloor(-46) + 2.2, 'tower', false, false);
    // A few more umbrellas and towels scattered toward the water.
    const extra: [number, number, number][] = [[-92, -38, 0], [-100, -46, 1], [-190, -44, 2], [-136, -44, 3]];
    for (const [ux, uz, k] of extra) {
      place(makeBeachUmbrella(...umbCols[k % umbCols.length]), ux, sandFloor(uz), uz);
      addCircle(ux, uz, 0.12, sandFloor(uz) + 2.1, 'umbrella', true, false);
      const tw = makeTowel(towels[(k * 2 + 1) % towels.length]);
      tw.position.set(ux + 1.2, sandFloor(uz) + 0.01, uz + 0.3);
      tw.rotation.x = sandTilt(uz + 0.3);
      beachTowels.add(tw);
      if (k !== 2) {
        tw.rotation.y = 0.15 * k;
        sunbathers.push({ x: ux + 1.2, z: uz + 0.3, ry: tw.rotation.y, tilt: tw.rotation.x });
      }
    }
  }
  // El Dimoni on its woodpile, behind a crowd-control fence.
  const dimoni = makeDimoni();
  dimoni.figure.userData.dynamic = true;
  collapseRig(dimoni.figure); // its parts never move on their own: one mesh per material
  dimoni.group.scale.setScalar(1.6);
  place(dimoni.group, DIMONI_POS.x, sandFloor(-38), -38, -0.3);
  addCircle(DIMONI_POS.x, -38, 3.6, SAND_Y + 8, 'dimoni', false, false);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const len = 2 * Math.PI * 5.2 / 10;
    place(makeHeras(len), DIMONI_POS.x + Math.cos(a) * 5.2, sandFloor(-38 + Math.sin(a) * 5.2), -38 + Math.sin(a) * 5.2, -a - Math.PI / 2);
  }
  addCircle(DIMONI_POS.x, -38, 5.4, SAND_Y + 2, 'fence', false, false);
  const dimoniGlow = new THREE.PointLight(0xff7a2a, 0, 22, 1.3);
  dimoniGlow.position.set(DIMONI_POS.x, 4, -34);
  root.add(dimoniGlow);
  // Buried finds.
  const mounds: Mound[] = [];
  for (const [mx, mz, name] of [[-16, -27, 'an old one-peseta coin'], [44, -46, 'a pair of sunglasses'], [-68, -36, 'a message in a bottle']] as const) {
    const m = makeSandMound();
    m.userData.dynamic = true;
    m.position.set(mx, sandFloor(mz), mz);
    root.add(m);
    const loot = new THREE.Group();
    const gem = name.includes('coin')
      ? cyl(0.16, 0.16, 0.03, M(0xd8b04a, 0.3, 0.8), 18)
      : name.includes('sunglasses')
        ? box(0.4, 0.12, 0.05, M(0x1b1b1f, 0.2, 0.3))
        : cyl(0.07, 0.07, 0.38, new THREE.MeshStandardMaterial({ color: 0x6fae8a, transparent: true, opacity: 0.7, roughness: 0.1 }), 10);
    if (name.includes('coin')) gem.rotation.x = Math.PI / 2;
    loot.add(gem);
    loot.position.set(mx, sandFloor(mz) + 0.9, mz);
    loot.visible = false;
    loot.userData.dynamic = true;
    root.add(loot);
    mounds.push({ x: mx, z: mz, name, dug: false, mesh: m, loot });
  }

  yield 'Swim zone';
  // ---- Swim zone: an orange buoy line on a floating rope ----------------------------
  {
    const S = SWIM, shoreZ = -60, y = WATER_Y + 0.05;
    const buoyGeo = new THREE.SphereGeometry(0.22, 10, 8);
    const ropeM = M(0xf4f1ea, 0.7);
    const line = (x0: number, z0: number, x1: number, z1: number) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      for (let s = 0, k = 0; s <= len; s += 2.5, k++) {
        const t = s / len;
        inst.add(k % 5 === 0 ? 'buoyY' : 'buoyO', buoyGeo, () => M(k % 5 === 0 ? 0xffc93c : 0xff7a2a, 0.45), mtx(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t), false);
      }
      const rope = box(len, 0.03, 0.03, ropeM);
      rope.position.set((x0 + x1) / 2, y + 0.02, (z0 + z1) / 2);
      rope.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      root.add(rope);
      // Solid for swimmers: Millie can't slip under or over it.
      boxes.push({ x0: Math.min(x0, x1) - 0.2, x1: Math.max(x0, x1) + 0.2, z0: Math.min(z0, z1) - 0.2, z1: Math.max(z0, z1) + 0.2, top: WATER_Y + 1.6, kind: 'buoys' });
    };
    line(S.x0, S.z, S.x1, S.z);
    line(S.x0, shoreZ, S.x0, S.z);
    line(S.x1, shoreZ, S.x1, S.z);
  }

  yield 'Pipicà';
  // ---- Pipicà ---------------------------------------------------------------------------
  const P = PIPICA;
  const pFence = M(0x2f6b4f, 0.55, 0.4);
  const pTop = SAND_Y + 1.3;
  const fenceSeg = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let s = 0; s <= len; s += 0.25) {
      const t = s / len;
      inst.add('pbar', () => new THREE.BoxGeometry(0.03, 1.2, 0.03), pFence, mtx(x0 + (x1 - x0) * t, SAND_Y + 0.6, z0 + (z1 - z0) * t), false);
    }
    const rail = box(len, 0.06, 0.06, pFence);
    rail.position.set((x0 + x1) / 2, pTop - 0.05, (z0 + z1) / 2);
    rail.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    root.add(rail);
    boxes.push({ x0: Math.min(x0, x1) - 0.1, x1: Math.max(x0, x1) + 0.1, z0: Math.min(z0, z1) - 0.1, z1: Math.max(z0, z1) + 0.1, top: pTop, kind: 'fence' });
  };
  fenceSeg(P.x0, P.z0, P.x1, P.z0);
  fenceSeg(P.x0, P.z1, P.x1, P.z1);
  fenceSeg(P.x1, P.z0, P.x1, P.z1);
  fenceSeg(P.x0, P.z0, P.x0, P.gateZ0);
  fenceSeg(P.x0, P.gateZ1, P.x0, P.z1);
  for (const gz of [P.gateZ0, P.gateZ1]) {
    const post = cyl(0.08, 0.08, 1.6, pFence, 8);
    post.position.set(P.x0, SAND_Y + 0.8, gz);
    root.add(post);
  }
  const pSign = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 2.2), new THREE.MeshStandardMaterial({ map: signTexture('Pipicà', 'Off-leash area', '#8bcb3c', { aspect: 2.2 / 0.7 }) }));
  pSign.position.set(P.x0 - 0.1, SAND_Y + 1.75, P.gateZ0 - 1.5);
  root.add(pSign);
  const hurdles: { x: number; z: number; cleared: boolean }[] = [];
  for (const hx of [6, 11, 16].map((k) => P.x0 + k)) {
    place(makeHurdle(), hx, SAND_Y, -30.5);
    hurdles.push({ x: hx, z: -30.5, cleared: false });
    boxes.push({ x0: hx - 0.05, x1: hx + 0.05, z0: -31.1, z1: -29.9, top: SAND_Y + 0.5, kind: 'hurdle' });
  }
  place(makeWaterBowl(), P.x0 + 18, SAND_Y, -24);
  const bowls = [{ x: P.x0 + 18, z: -24 }];
  const humanBench = { x: P.x0 - 2.6, z: -28 };
  place(makeBench(), humanBench.x - 0.35, SAND_Y, humanBench.z, Math.PI / 2);
  // Fill out the seafront Pipicà enclosure: shaded owner bench, weave poles, agility hoop,
  // bag-dispenser waste bin, and coastal shrubs in the far corners (all batched in seafrontBuilder).
  {
    const sb = seafrontBuilder;
    const timber = 0x8f623d, iron = 0x2f3644, redStripe = 0xd6453a, cream = 0xf2ede2;
    // Shaded timber pergola + bench inside the northwest corner of the enclosure.
    const px = P.x0 + 3.2, pz = P.z1 - 2.2;
    for (const [dx, dz] of [[-1.3, -0.7], [1.3, -0.7], [-1.3, 0.7], [1.3, 0.7]]) {
      sb.addBox(px + dx - 0.08, SAND_Y, pz + dz - 0.08, px + dx + 0.08, SAND_Y + 2.35, pz + dz + 0.08, timber);
    }
    for (let s = -1.35; s <= 1.36; s += 0.45) {
      sb.addBox(px + s - 0.05, SAND_Y + 2.32, pz - 0.85, px + s + 0.05, SAND_Y + 2.42, pz + 0.85, timber);
    }
    sb.addBox(px - 0.9, SAND_Y + 0.42, pz - 0.24, px + 0.9, SAND_Y + 0.50, pz + 0.24, timber);
    sb.addBox(px - 0.9, SAND_Y + 0.50, pz + 0.16, px + 0.9, SAND_Y + 0.92, pz + 0.24, timber);
    sb.addBox(px - 0.8, SAND_Y, pz - 0.2, px - 0.68, SAND_Y + 0.44, pz + 0.2, iron);
    sb.addBox(px + 0.68, SAND_Y, pz - 0.2, px + 0.8, SAND_Y + 0.44, pz + 0.2, iron);
    boxes.push({ x0: px - 1.38, x1: px + 1.38, z0: pz - 0.78, z1: pz + 0.78, top: SAND_Y + 2.4, kind: 'bench' });
    // Five striped agility weave poles along the seaward half.
    for (let i = 0; i < 5; i++) {
      const wx = P.x0 + 5.5 + i * 1.45, wz = P.z0 + 2.8;
      sb.addBox(wx - 0.05, SAND_Y, wz - 0.05, wx + 0.05, SAND_Y + 0.55, wz + 0.05, cream);
      sb.addBox(wx - 0.05, SAND_Y + 0.55, wz - 0.05, wx + 0.05, SAND_Y + 1.05, wz + 0.05, i % 2 === 0 ? redStripe : 0x2f6b4f);
      circles.push({ x: wx, z: wz, r: 0.10, top: SAND_Y + 1.05, kind: 'post', canPee: false, canWhirl: true, marked: false });
    }
    // Agility hoop frame near the east end.
    const hx = P.x1 - 3.6, hz = (P.z0 + P.z1) / 2;
    sb.addBox(hx - 0.06, SAND_Y, hz - 0.85, hx + 0.06, SAND_Y + 1.45, hz - 0.73, iron);
    sb.addBox(hx - 0.06, SAND_Y, hz + 0.73, hx + 0.06, SAND_Y + 1.45, hz + 0.85, iron);
    sb.addBox(hx - 0.06, SAND_Y + 1.35, hz - 0.85, hx + 0.06, SAND_Y + 1.47, hz + 0.85, redStripe);
    // Dog waste bin and bag dispenser right inside the gate.
    const gx = P.x0 + 1.0, gz = P.gateZ1 + 0.8;
    sb.addBox(gx - 0.22, SAND_Y, gz - 0.22, gx + 0.22, SAND_Y + 0.92, gz + 0.22, 0x2f6b4f);
    sb.addBox(gx - 0.14, SAND_Y + 0.92, gz - 0.14, gx + 0.14, SAND_Y + 1.18, gz + 0.14, redStripe);
    // Coastal shrubs tucked into the east corners.
    for (const [sx, sz] of [[P.x1 - 1.4, P.z0 + 1.4], [P.x1 - 1.4, P.z1 - 1.4]]) {
      place(makeShrub(Math.round(sz), 0.75, 0.55, 'cypress'), sx, SAND_Y + 0.45, sz);
    }
  }

  yield 'The old pier (Pont del Petroli)';
  // ---- The old pier (Pont del Petroli) ----------------------------------------------------
  // A 1965 oil-tanker pier, now a promenade: straight out to sea, a timber deck on concrete
  // beams, stainless railings and no lamp posts, and since its rebuild a ring platform at the
  // end. At its root a paved funnel (the apron) leads from the boardwalk to the gate, with the
  // bronze monkey on his block beside it (pierGeom.ts holds the walkable shapes).
  const steel = M(0xc9ccd0, 0.3, 0.8);
  const pierConc = M(0xc8c8c2, 0.85);
  const deckTex2 = deckTex.map.clone();
  deckTex2.needsUpdate = true;
  deckTex2.rotation = Math.PI / 2; // planks laid crosswise
  const deckNorm2 = deckTex.normalMap.clone();
  deckNorm2.needsUpdate = true;
  deckNorm2.rotation = Math.PI / 2;
  const deckRough2 = deckTex.roughnessMap.clone();
  deckRough2.needsUpdate = true;
  deckRough2.rotation = Math.PI / 2;
  const pierDeckMat = new THREE.MeshStandardMaterial({
    map: deckTex2, normalMap: deckNorm2, normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: deckRough2, roughness: 0.90, color: 0xc9a982,
  });
  pierDeckMat.userData.noFade = true;
  // Apron: a flared timber funnel between two low retaining walls with pale limestone riprap
  // banked against the sand outside (ICGC 2025 aerial ortho).
  {
    const hw0 = apronHalfW(PIER, PIER.apron), hw1 = apronHalfW(PIER, PIER.root);
    const shape = new THREE.Shape();
    shape.moveTo(PIER_X - hw0, -PIER.apron);
    shape.lineTo(PIER_X + hw0, -PIER.apron);
    shape.lineTo(PIER_X + hw1, -PIER.root);
    shape.lineTo(PIER_X - hw1, -PIER.root);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    }
    geo.rotateX(-Math.PI / 2); // shape y becomes -z, hence the negated z above
    const apron = new THREE.Mesh(geo, deckMat);
    apron.position.y = GROUND_Y + 0.008;
    apron.receiveShadow = true;
    apron.userData.noFade = true;
    root.add(apron);
    // Retaining walls along both slanted edges, standing a little proud of the apron, with pale
    // limestone riprap boulders banked along the beach sand outside each wall.
    const ripRng = rng(9421);
    const ripGeo = new THREE.DodecahedronGeometry(0.62, 0);
    const ripMats = [M(0xd4cec2, 0.92), M(0xc2bbb0, 0.94), M(0xb3aca0, 0.95)];
    for (const s of [-1, 1]) {
      const a = new THREE.Vector3(PIER_X + s * (hw0 + 0.15), 0, PIER.apron);
      const b = new THREE.Vector3(PIER_X + s * (hw1 + 0.15), 0, PIER.root);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const wall = box(0.3, GROUND_Y + 0.35 - (SAND_Y - 0.3), len, pierConc);
      wall.position.set((a.x + b.x) / 2, (GROUND_Y + 0.35 + SAND_Y - 0.3) / 2, (a.z + b.z) / 2);
      wall.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      root.add(wall);
      // Short axis-aligned boxes (one per metre) approximate each slanted wall for collisions.
      const segs = Math.ceil(PIER.apron - PIER.root);
      for (let i = 0; i < segs; i++) {
        const za = PIER.apron + ((PIER.root - PIER.apron) * i) / segs, zb = PIER.apron + ((PIER.root - PIER.apron) * (i + 1)) / segs;
        const xa = PIER_X + s * (apronHalfW(PIER, za) + 0.15), xb = PIER_X + s * (apronHalfW(PIER, zb) + 0.15);
        boxes.push({ x0: Math.min(xa, xb) - 0.15, x1: Math.max(xa, xb) + 0.15, z0: zb, z1: za, top: GROUND_Y + 0.35, kind: 'wall' });
        // Low pale riprap rocks tucked at the outer toe of each wall segment on the sand.
        const rz = (za + zb) / 2;
        const rx = PIER_X + s * (apronHalfW(PIER, rz) + 0.85 + ripRng() * 0.35);
        const rock = new THREE.Mesh(ripGeo, ripMats[i % ripMats.length]);
        rock.scale.set(0.85 + ripRng() * 0.4, 0.48 + ripRng() * 0.2, 0.85 + ripRng() * 0.4);
        rock.position.set(rx, sandFloor(rz) + 0.12, rz);
        rock.rotation.set(ripRng() * 0.4, ripRng() * Math.PI * 2, ripRng() * 0.4);
        rock.castShadow = true;
        rock.receiveShadow = true;
        root.add(rock);
      }
    }
  }
  // Deck: timber planks over two concrete girders, climbing from the gate and then level.
  const pierDeck = ground(PIER.x0 + 0.1, PIER.x1 - 0.1, PIER.end - 0.3, PIER.root, 0, pierDeckMat, 3, 1, 40, (_x, z) => pierDeckY(z) + 0.01);
  root.add(pierDeck);
  const deckEdge = ground(PIER.x0, PIER.x1, PIER.end - 0.3, PIER.root, 0, pierConc, 3, 1, 40, (_x, z) => pierDeckY(z) - 0.35);
  root.add(deckEdge);
  for (const gx of [PIER_X - 0.9, PIER_X + 0.9]) {
    root.add(rod(new THREE.Vector3(gx, GROUND_Y - 0.55, PIER.root), new THREE.Vector3(gx, PIER.high - 0.55, PIER.rise), 0.22, pierConc, 6));
    root.add(rod(new THREE.Vector3(gx, PIER.high - 0.55, PIER.rise), new THREE.Vector3(gx, PIER.high - 0.55, PIER.end), 0.22, pierConc, 6));
  }
  // Bents every 5 m (15 m in reality): a concrete crossbeam on a pair of steel tube piles.
  const bentXs = [PIER_X - 1.3, PIER_X + 1.3];
  for (let z = PIER.root - 2; z > PIER.end + 1; z -= 5) {
    const top = pierDeckY(z) - 0.35;
    const beam = box(PIER.x1 - PIER.x0 + 0.5, 0.45, 0.9, pierConc);
    beam.position.set(PIER_X, top - 0.22, z);
    root.add(beam);
    const foot = Math.min(sandFloor(z), WATER_Y - 1.5);
    for (const bx of bentXs) {
      if (top - 0.45 - foot < 0.15) continue;
      root.add(rod(new THREE.Vector3(bx, foot, z), new THREE.Vector3(bx, top - 0.45, z), 0.2, steel, 8));
      circles.push({ x: bx, z, r: 0.25, top: top - 0.45, maxY: top - 0.9, kind: 'pillar', canPee: true, canWhirl: false, marked: false });
    }
  }
  // Stainless railings: upright posts every 2 m, a round top rail and three thin bars.
  const railPost = new THREE.BoxGeometry(0.05, 1.15, 0.05);
  const ringEdgeZ = PIER.ring.cz + Math.sqrt(PIER.ring.rOut ** 2 - ((PIER.x1 - PIER.x0) / 2) ** 2);
  for (const sx of [PIER.x0 + 0.05, PIER.x1 - 0.05]) {
    for (let z = PIER.root - 0.2; z > ringEdgeZ; z -= 2) {
      inst.add('ppost', railPost, steel, mtx(sx, pierDeckY(z) + 0.57, z), false);
    }
    const zs = [PIER.root - 0.2, PIER.rise, ...Array.from({ length: 8 }, (_, i) => PIER.rise - ((PIER.rise - ringEdgeZ) * (i + 1)) / 8)];
    for (let i = 0; i < zs.length - 1; i++) {
      for (const [h, rr] of [[1.12, 0.03], [0.8, 0.006], [0.5, 0.006], [0.2, 0.006]] as const) {
        root.add(rod(new THREE.Vector3(sx, pierDeckY(zs[i]) + h, zs[i]), new THREE.Vector3(sx, pierDeckY(zs[i + 1]) + h, zs[i + 1]), rr, steel, 5));
      }
    }
    boxes.push({ x0: sx - 0.12, x1: sx + 0.12, z0: ringEdgeZ, z1: PIER.root - 0.1, top: 9, minY: GROUND_Y - 0.1, kind: 'rail' });
  }
  boxes.push({ x0: PIER.x0 - 0.1, x1: PIER.x1 + 0.1, z0: PIER.rise + 2, z1: PIER.root, top: GROUND_Y - 0.15, kind: 'wall' });
  // The gate at the root: two stainless posts with their leaves standing open.
  for (const s of [-1, 1]) {
    const gx = PIER_X + s * ((PIER.x1 - PIER.x0) / 2 + 0.15);
    const gp = box(0.16, 1.5, 0.16, steel);
    gp.position.set(gx, GROUND_Y + 0.75, PIER.root);
    root.add(gp);
    const leaf = box(0.04, 1.2, 1.5, steel);
    leaf.position.set(gx + s * 0.55, GROUND_Y + 0.7, PIER.root + 0.55);
    leaf.rotation.y = s * 0.8;
    root.add(leaf);
  }
  // The ring: a timber annulus on piles, fascia in and out, railings on both edges, and the
  // weather mast (its lamp is the pier's night beacon).
  {
    const { cz, rOut, rIn } = PIER.ring;
    const ringDeck = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 48, 1), pierDeckMat);
    ringDeck.rotation.x = -Math.PI / 2;
    ringDeck.position.set(PIER_X, PIER.high + 0.012, cz);
    ringDeck.receiveShadow = true;
    ringDeck.userData.noFade = true;
    root.add(ringDeck);
    const fasciaMat = M(0xc8c8c2, 0.85, 0, { side: THREE.DoubleSide });
    for (const r of [rOut, rIn]) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.5, 48, 1, true), fasciaMat);
      f.position.set(PIER_X, PIER.high - 0.24, cz);
      root.add(f);
    }
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.3;
      const px = PIER_X + Math.cos(a) * (rIn + rOut) / 2, pz = cz + Math.sin(a) * (rIn + rOut) / 2;
      root.add(rod(new THREE.Vector3(px, sandFloor(pz) - 0.5, pz), new THREE.Vector3(px, PIER.high - 0.45, pz), 0.4, pierConc, 10));
    }
    const half = (PIER.x1 - PIER.x0) / 2;
    for (const [r, outer] of [[rOut - 0.05, true], [rIn + 0.05, false]] as const) {
      // The outer rail leaves a gap where the deck comes in (on the landward, +z side).
      const gap = outer ? Math.asin(Math.min(1, half / r)) : 0;
      const a0 = Math.PI / 2 + gap, span = Math.PI * 2 - 2 * gap;
      const nPosts = Math.max(8, Math.round((span * r) / 2));
      for (let i = 0; i <= nPosts; i++) {
        const a = a0 + (span * i) / nPosts;
        inst.add('ppost', railPost, steel, mtx(PIER_X + Math.cos(a) * r, PIER.high + 0.57, cz + Math.sin(a) * r), false);
      }
      for (const [h, tube] of [[1.12, 0.03], [0.6, 0.01]] as const) {
        const rail = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 5, 64, span), steel);
        // Laid flat (Rx after Rz), the torus's angle t lands at world (cos, sin)(t + rotation.z)
        // in x/z, the same convention as the posts, so the arc starts at a0.
        rail.rotation.x = Math.PI / 2;
        rail.rotation.z = a0;
        rail.position.set(PIER_X, PIER.high + h, cz);
        root.add(rail);
      }
    }
  }
  const beacon = makeBeaconMast();
  const mastA = -Math.PI / 4, mastR = (PIER.ring.rIn + PIER.ring.rOut) / 2 + 1.2;
  const mastPos = { x: PIER_X + Math.cos(mastA) * mastR, z: PIER.ring.cz + Math.sin(mastA) * mastR };
  place(beacon.group, mastPos.x, PIER.high, mastPos.z);
  circles.push({ x: mastPos.x, z: mastPos.z, r: 0.17, top: 9, minY: 0.5, kind: 'lamp', canPee: true, canWhirl: true, marked: false, obstacle: { x: mastPos.x, z: mastPos.z, r: 0.17, kind: 'pole' } });
  // The bronze monkey (Susana Ruiz Blanch, 2012) seated on his concrete block beside the apron,
  // on the Montgat side, a few metres before the gate, with the anise bottle in his left hand. He
  // and his seat face along the shore toward Hotel Marinada (+x), as Santtu knows them.
  const monkeyPos = { x: PIER_X - 2.6, z: -22.6 };
  place(makeMonkeyStatue(), monkeyPos.x, GROUND_Y, monkeyPos.z, Math.PI / 2);
  boxes.push({ x0: monkeyPos.x - 0.4, x1: monkeyPos.x + 0.4, z0: monkeyPos.z - 0.85, z1: monkeyPos.z + 0.85, top: GROUND_Y + 0.5, kind: 'statue' });
  const ringMid = (PIER.ring.rIn + PIER.ring.rOut) / 2;
  // Each by the rail, casting out over it.
  const fishers = [
    { x: PIER.x1 - 0.5, z: -70, ry: 0 },
    { x: PIER.x0 + 0.5, z: -96, ry: Math.PI },
    { x: PIER_X + ringMid + 1.4, z: PIER.ring.cz - 1.5, ry: 0 },
  ];

  yield 'Horizon: the Tres Xemeneies to the southwest, the Serralada inland';
  // ---- Horizon: the Tres Xemeneies to the southwest (+X), the Serralada inland ------
  root.add(makeXemeneiesShell(GROUND_Y, WATER_Y));
  root.add(xemBeacons(GROUND_Y)); // red lights, for the planes
  // Hills inland (+Z) running down to a headland toward Montgat (-X), and the city's skyline
  // far down the coast behind the chimneys (+X, southwest).
  root.add(makeInlandHills(WATER_Y - 12));
  root.add(makeCitySkyline(WATER_Y - 2));
  root.add(makeSantRocHorizon(GROUND_Y - 1));
  const churchLandmark = makeChurchLandmark();
  root.add(churchLandmark);

  const poles: Obstacle[] = circles.filter((c) => c.obstacle).map((c) => c.obstacle!);

  yield 'Stops (doors of the pavilions)';
  // ---- Stops (doors of the pavilions) --------------------------------------------------
  const stops: Stop[] = [
    ...pavilions.filter((p) => p.id !== 'arcade').map((p) => ({
      id: p.id,
      label: p.title,
      kind: p.sub,
      href: p.href,
      color: p.color,
      x: p.id === 'coriolis' ? p.x + p.w / 2 - 0.6 : p.id === 'blog' ? p.x : p.x + p.w * 0.34,
      z: p.id === 'blog' ? -9.0 : PZ1 + 1.2,
      r: p.id === 'blog' ? 2.6 : 2.4,
    })),
    ...stops0,
  ];

  yield 'Floor, surfaces, bounds';
  // ---- Floor, surfaces, bounds ---------------------------------------------------------
  const onPier = (x: number, z: number) => onPierAt(PIER, x, z);
  const seafrontFloor = (x: number, z: number, y: number): number => {
    const pf = patiFloor(x, z, y);
    if (pf !== null) return pf;
    // The apron is solid fill at promenade level; under the climbing deck a wall keeps walkers
    // out, so its low part is always the deck; further out the beach and sea run underneath.
    if (onApron(PIER, x, z)) return GROUND_Y;
    if (onPierDeck(PIER, x, z)) {
      const d = pierDeckY(z);
      if (z > PIER.rise + 2 || y > d - 0.9) return d;
    }
    if (onPierRing(PIER, x, z) && y > PIER.high - 0.9) return PIER.high;
    if (z >= -20) return underpassFloor(x, z, y, GROUND_Y) ?? GROUND_Y;
    if (inRise(x, z)) return GROUND_Y + riseHeight(x, z);
    if (onArcade(x, z)) return GROUND_Y;
    if (onBeachBarDeck(x, z)) return SAND_Y + BEACH_BAR.deck;
    if (x > EDGE.sandE) return Math.min(sandFloor(z), WATER_Y - 1.2); // open water between the spit and the port
    for (const rx of RAMPS) if (Math.abs(x - rx) <= 1.5 && z > -23.2) return GROUND_Y + ((z + 20) / 3.2) * (GROUND_Y - SAND_Y);
    return sandFloor(z);
  };
  const seafrontSurface = (x: number, z: number, y: number): Surface => {
    if (onPatiSpan(x, z, y)) return 'deck';
    if (onApron(PIER, x, z)) return 'deck';
    if ((onPierDeck(PIER, x, z) && y > pierDeckY(z) - 0.9) || (onPierRing(PIER, x, z) && y > PIER.high - 0.9)) return 'deck';
    if (x >= ANIS_SQUARE.x0 && x <= ANIS_SQUARE.x1 && z >= ANIS_SQUARE.z0 && z <= ANIS_SQUARE.z1) return 'sand';
    if (onArcade(x, z)) return 'paving';
    if (z >= -20) return z < DECK_Z && z >= -20 && x >= EDGE.west && x < ESPLANADE_X0 ? 'deck' : 'paving';
    if (inRise(x, z)) return 'paving';
    if (z >= DUCKBOARD_Z1 && z <= DUCKBOARD_Z0 && DUCKBOARD_RAMPS.some((rx) => Math.abs(x - rx) <= DUCKBOARD_WIDTH / 2)) return 'deck';
    if (onBoatSlipway(x, z) || onBeachBarDeck(x, z)) return 'deck';
    return x > EDGE.sandE || sandFloor(z) < WATER_Y ? 'water' : 'sand';
  };
  yield 'Districts';
  // ---- Districts ---------------------------------------------------------------------
  const BIG = 1e5;
  const layoutById = new Map(SEAFRONT_LAYOUT.districts.map((d) => [d.id, d]));
  // The back square's houses hide the seafront and the Rambla completely (the camera hangs back up to 9 m).
  const inBackSquare = (x: number, z: number) => x > -100 && x < -50 && z > 72 && z < 132;
  const districts: District[] = [
    { id: 'seafront', outOfSight: inBackSquare, label: layoutById.get('seafront')!.label, bounds: layoutById.get('seafront')!.bounds, root: new THREE.Group(), floor: seafrontFloor, surface: seafrontSurface, built: true, baked: false, state: 'live' },
    {
      id: 'rambla', outOfSight: inBackSquare, label: layoutById.get('rambla')!.label, bounds: layoutById.get('rambla')!.bounds, root: new THREE.Group(),
      floor: (x, z, y) => patiFloor(x, z, y) ?? underpassFloor(x, z, y, GROUND_Y) ?? GROUND_Y,
      surface: (x, z, y) => (onPatiSpan(x, z, y) ? 'deck' : 'paving'), built: true, baked: false, state: 'live',
    },
    { id: 'town', label: layoutById.get('town')!.label, bounds: layoutById.get('town')!.bounds, root: new THREE.Group(), floor: () => GROUND_Y, surface: () => 'paving', built: true, baked: false, state: 'live' },
    // The tracks past the Rambla's end, and the long rails themselves. After the others, so it owns only what they do not.
    { id: 'railway', outOfSight: inBackSquare, label: 'La Rambla', bounds: { x0: EDGE.trackW, x1: EDGE.trackE, z0: 3.7, z1: 14.3 }, root: new THREE.Group(), floor: (x, z, y) => underpassFloor(x, z, y, GROUND_Y) ?? GROUND_Y, surface: () => 'paving', built: true, baked: false, state: 'live' },
  ];
  // Plaça de Pompeu Fabra (pompeuFabra.ts) lies across the edges of four districts, and answers first for its own ground.
  // So does Avinguda d'en Martí Pujol (pujol.ts), between the town, the plaza and the streets past them.
  let pompeu: District | undefined, pujol: District | undefined;
  // Past the port (farCoastGeom.ts), over the port's and the railway's own bounds.
  let far: District[] = [];
  const farAt = (x: number, z: number) => (far.length && x > FAR.x0 - 0.4 && x < FAR.x1 && z > -106 && inFarCoast(x, z) ? far.find((d) => inBounds(d.bounds, Math.max(FAR.x0, x), z)) : undefined);
  const districtAt = (x: number, z: number): District => farAt(x, z) ?? (pompeu && inBounds(pompeu.bounds, x, z) ? pompeu : pujol && inBounds(pujol.bounds, x, z) ? pujol : districts.find((d) => inBounds(d.bounds, x, z)) ?? districts[0]);
  /**
    The district that owns a thing drawn at a spot. Signs and balconies stand a little outside
    their building, so past the last resident district's edge the nearest one owns them.
  */
  const ownerAt = (x: number, z: number) => {
    const gap = (d: District) => Math.hypot(Math.max(d.bounds.x0 - x, 0, x - d.bounds.x1), Math.max(d.bounds.z0 - z, 0, z - d.bounds.z1));
    return districts.reduce((a, d) => (gap(d) < gap(a) ? d : a));
  };
  const floor = (x: number, z: number, y: number) => {
    const under = roadFloor(x, z, y - GROUND_Y);
    return under === undefined ? districtAt(x, z).floor(x, z, y) : GROUND_Y + under;
  };
  const surface = (x: number, z: number, y: number) => districtAt(x, z).surface(x, z, y);

  // Hand every built object to the district it sits in (by its bounding-box center);
  // the sea, foam and horizon stay in an always-on group.
  const tBuilt = performance.now();
  const horizon = new THREE.Group();
  horizon.name = 'horizon';
  const bb = new THREE.Box3(), bc = new THREE.Vector3();
  for (const o of [...root.children]) {
    // Lights stay always-on: hiding one would change the light count and recompile every material.
    if (o.userData.always || (o as THREE.Light).isLight) { horizon.add(o); continue; }
    const owner = o.userData.owner && districts.find((d) => d.id === o.userData.owner);
    if (owner) { owner.root.add(o); continue; }
    bb.setFromObject(o);
    if (bb.isEmpty()) bc.copy(o.position); else bb.getCenter(bc);
    if (import.meta.env.DEV && !districts.some((d) => inBounds(d.bounds, bc.x, bc.z))) {
      console.warn(`[walk] resident object "${o.name || o.type}" at (${bc.x.toFixed(1)}, ${bc.z.toFixed(1)}) lies outside the resident districts; it falls back to the seafront and hides with it.`);
    }
    ownerAt(bc.x, bc.z).root.add(o);
  }
  for (const d of districts) { d.root.name = d.id; root.add(d.root); }
  root.add(horizon);
  const townFlush = townBuilder.flushSteps(districts[2].root);
  while (!townFlush.next().done) yield 'Buildings';
  const seaFlush = seafrontBuilder.flushSteps(districts[0].root);
  while (!seaFlush.next().done) yield 'Buildings';
  const tSplit = performance.now();
  yield 'Instancing';
  inst.build((x, z) => ownerAt(x, z).root);
  yield 'Horizon';
  // Districts bake later, in steps, nearest first (the Streamer); the horizon is small.
  for (const d of districts) {
    const originZ = Math.abs(d.bounds.z0) < BIG ? d.bounds.z0 : d.bounds.z1;
    d.bake = () => bakeSteps(d.root, originZ);
  }
  bakeStatic(horizon);
  const tBaked = performance.now();

  yield 'Colliders';
  // Colliders into the grid, tagged with their district.
  // What stands over the road to the beach stops nobody down in its tunnel.
  const upStairs = <T extends { minY?: number }>(c: T, x0: number, x1: number, z0: number, z1: number) => { if (c.minY === undefined && overRoad(x0, x1, z0, z1)) c.minY = UNDER_Y; };
  for (const b of boxes) if (b.kind !== 'tracks' && b.x1 - b.x0 < 60) upStairs(b, b.x0, b.x1, b.z0, b.z1);
  for (const c of circles) upStairs(c, c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r);
  const grid = new ColliderGrid(8);
  for (const b of boxes) { b.district = b.district ?? districtAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2).id; grid.addBox(b); }
  for (const c of circles) { c.district = districtAt(c.x, c.z).id; grid.addCircle(c); }
  // Everything else that is drawn at Millie's height: chairs, trunks, rocks, pillars (tools/solid-audit.mjs).
  for (const [x0, x1, z0, z1, top, minY] of solids) grid.addBox({ x0, x1, z0, z1, top, minY, kind: 'solid', district: 'solids' });
  // Plaça del Mercat (plaza.ts): streams in when Millie heads up Carrer del Mar.
  const plazaGlass = makeLanternPost().glass;
  lampGlass.push(plazaGlass);
  for (const [x, z] of [...PLAZA.lamps, ...MASTS]) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 4.4, z));
  const plaza = makePlazaDistrict({
    groundY: GROUND_Y, grid, layout: layoutById.get('plaza')!, ground, newInstancer: () => new Instancer(),
    mats: {
      flag: slateMat, flagTile: slate.tileMeters, panot: panotMat, panotTile: panot.tileMeters,
      wall: wallPlasterMat, litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM, lampGlass: plazaGlass,
    },
  });
  districts.push(plaza);
  root.add(plaza.root);
  fountains.push({ ...PLAZA.drink });
  for (const [x, z, s] of LAYRET_LAMPS) lampSpots.push(new THREE.Vector3(x, GROUND_Y + LAYRET_LAMP_H - 0.6, z + s * LAYRET_LAMP_ARM));
  for (const L of POMPEU_LAMPS) { const [x, z] = lampHead(L); lampSpots.push(new THREE.Vector3(x, GROUND_Y + terrace(L[0], L[1]) + POMPEU_LAMP_H, z)); }
  pompeu = makePompeuDistrict({ groundY: GROUND_Y, grid, ground, metro: SEAFRONT_LAYOUT.metros.find((m) => m.id === 'plaza')!, mats: { panot: panotMat, panotTile: panot.tileMeters, lampGlass: plazaGlass } });
  districts.push(pompeu);
  root.add(pompeu.root);
  for (const [x, z, side] of PUJOL_MASTS) lampSpots.push(new THREE.Vector3(x + side * MAST.arm, GROUND_Y + MAST.h, z));
  pujol = makePujolDistrict({ groundY: GROUND_Y, grid, ground, newInstancer: () => new Instancer(), mats: { panot: panotMat, panotTile: panot.tileMeters, lampGlass: plazaGlass } });
  districts.push(pujol);
  root.add(pujol.root);
  // Dalt de la Vila (hill.ts): streams in beyond Carrer Major.
  const hillGlass = makeLanternPost().glass;
  lampGlass.push(hillGlass);
  for (const [x, z] of HILL.lamps) lampSpots.push(new THREE.Vector3(x, hillFloor(x, z) + 4.4, z));
  for (const [x, z] of CIUTAT_LAMPS) lampSpots.push(new THREE.Vector3(x, hillFloor(x, z) + 4.4, z));
  const hill = makeHillDistrict({
    groundY: GROUND_Y, grid, layout: layoutById.get('hill')!, ground, newInstancer: () => new Instancer(),
    mats: {
      flag: flagMat, flagTile: flag.tileMeters, panot: panotMat, panotTile: panot.tileMeters, sand: sandMat,
      wall: wallPlasterMat, litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM, lampGlass: hillGlass,
    },
  });
  districts.push(hill);
  root.add(hill.root);
  bowls.push({ ...HILL.bowl });
  fountains.push({ ...HILL.drink }, { ...CIUTAT_DRINK });
  // The Marina & Breakwater (marina.ts): streams in west beyond the seafront promenade.
  const marinaGlass = makeLanternPost().glass;
  lampGlass.push(marinaGlass);
  for (const [x, z] of MARINA.lamps) lampSpots.push(new THREE.Vector3(x, marinaFloor(x, z) + 4.4, z));
  for (const [x, z] of MARINA.streetLamps) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 6.5, z - 1));
  const marina = makeMarinaDistrict({
    groundY: GROUND_Y, grid, layout: layoutById.get('marina')!, ground, newInstancer: () => new Instancer(),
    mats: {
      conc: concMat, concTile: conc.tileMeters, panot: panotMat, panotTile: panot.tileMeters,
      deck: deckMat, sand: sandMat, water: canalMat,
      litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM, lampGlass: marinaGlass,
    },
  });
  districts.push(marina);
  root.add(marina.root);
  bowls.push({ ...MARINA.bowl });
  fountains.push({ ...MARINA.drink });
  // On along the coast from the port to Les Tres Xemeneies: three districts (farPort.ts, farBeach.ts, chimneysDistrict.ts).
  {
    const env = {
      groundY: GROUND_Y, waterY: WATER_Y, grid, ground, newInstancer: () => new Instancer(), lampGlass: lampGlass[0],
      mats: { panot: panotMat, panotTile: panot.tileMeters, conc: concMat, concTile: conc.tileMeters, sand: sandMat, deck: deckMat, wall: wallPlasterMat, litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM },
    };
    far = [
      makeFarPortDistrict({ ...env, layout: layoutById.get('farport')! }),
      makeFarBeachDistrict({ ...env, layout: layoutById.get('farbeach')! }),
      makeChimneysDistrict(env),
    ];
    for (const d of far) { districts.push(d); root.add(d.root); }
    for (const [x, z] of FAR_LAMPS) lampSpots.push(x === JETTY_LANE ? new THREE.Vector3(x + 1, GROUND_Y + 6.5, z) : new THREE.Vector3(x, GROUND_Y + 6.5, z + 1));
    bowls.push({ ...FAR_BOWL });
    fountains.push({ ...FAR_DRINK });
  }
  // Canal i Galeria / Gorg (gorg.ts): streams in west beyond the Rambla.
  const gorgGlass = makeLanternPost().glass;
  lampGlass.push(gorgGlass);
  for (const [x, z] of GORG.lamps) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 4.4, z));
  const gorg = makeGorgDistrict({
    groundY: GROUND_Y, grid, layout: layoutById.get('gorg')!, ground, newInstancer: () => new Instancer(),
    mats: {
      conc: concMat, concTile: conc.tileMeters, panot: panotMat, panotTile: panot.tileMeters,
      deck: deckMat, sand: sandMat, water: canalMat, wall: wallPlasterMat,
      litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM, lampGlass: gorgGlass,
    },
  });
  districts.push(gorg);
  root.add(gorg.root);
  bowls.push({ ...GORG.bowl });
  fountains.push({ ...GORG.drink });
  // Palau i Parc (ronda.ts): streams in inland of Avinguda d'Alfons XIII.
  const rondaGlass = makeLanternPost().glass;
  lampGlass.push(rondaGlass);
  for (const [x, z] of RONDA.lamps) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 4.4, z));
  const ronda = makeRondaDistrict({
    groundY: GROUND_Y, grid, layout: layoutById.get('ronda')!, ground, newInstancer: () => new Instancer(),
    mats: {
      conc: concMat, concTile: conc.tileMeters, panot: panotMat, panotTile: panot.tileMeters,
      deck: deckMat, sand: sandMat, water: canalMat,
      litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM, lampGlass: rondaGlass,
    },
  });
  districts.push(ronda);
  root.add(ronda.root);
  bowls.push({ ...RONDA.bowl });
  fountains.push({ ...RONDA.drink }, { x: TAR_FOUNTAIN[0], z: TAR_FOUNTAIN[1] });
  // La Fàbrica (fabrica.ts): streams in past the Rambla's +x end.
  const fabricaGlass = makeLanternPost().glass;
  lampGlass.push(fabricaGlass);
  for (const [x, z] of FABRICA.lamps) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 4.4, z));
  const fabrica = makeFabricaDistrict({
    groundY: GROUND_Y, grid, layout: layoutById.get('fabrica')!, ground, newInstancer: () => new Instancer(),
    mats: {
      flag: flagMat, flagTile: flag.tileMeters, panot: panotMat, panotTile: panot.tileMeters, sand: sandMat,
      wall: wallPlasterMat, litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM, lampGlass: fabricaGlass,
    },
  });
  districts.push(fabrica);
  root.add(fabrica.root);
  // Pep Ventura (id progres): Carrer de la República Argentina from the Rambla up to Plaça dels
  // Països Catalans and its metro entrance, between La Fàbrica and Canal i Galeria (pepVentura.ts).
  const pvGlass = makeLanternPost().glass;
  lampGlass.push(pvGlass);
  const progres = makePepVenturaDistrict({
    groundY: GROUND_Y, grid, layout: layoutById.get('progres')!, ground, newInstancer: () => new Instancer(),
    mats: { panot: panotMat, panotTile: panot.tileMeters, wall: wallPlasterMat, litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM },
    metros: SEAFRONT_LAYOUT.metros.filter((m) => m.id === 'progres'),
    lampGlass: pvGlass,
  });
  districts.push(progres);
  root.add(progres.root);
  // Rambla del Gorg (gorgNord.ts): from the gap in Gorg's north fence up to the Gorg metro square
  // on the avenue.
  const gnGlass = makeLanternPost().glass;
  lampGlass.push(gnGlass);
  const gorgNord = makeGorgNordDistrict({
    groundY: GROUND_Y, grid, layout: layoutById.get('gorgnord')!, ground, newInstancer: () => new Instancer(),
    mats: { panot: panotMat, panotTile: panot.tileMeters, wall: wallPlasterMat, litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM },
    metros: SEAFRONT_LAYOUT.metros.filter((m) => m.id === 'gorg'),
    lampGlass: gnGlass,
  });
  districts.push(gorgNord);
  root.add(gorgNord.root);
  // The inland edge (c31.ts): the C-31 motorway in its trench behind the hill and Pep Ventura, and
  // Màgica, the shopping center beyond Palau i Parc. Scenery: nobody walks there.
  const blocksMats = { panot: panotMat, panotTile: panot.tileMeters, wall: wallPlasterMat, litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM };
  // Across Carrer de Sant Bru from Casagemes: Parc de Can Solei i Ca l'Arnús.
  const csGlass = makeLanternPost().glass;
  lampGlass.push(csGlass);
  const canSolei = makeCanSoleiDistrict({
    groundY: GROUND_Y, grid, layout: layoutById.get('cansolei')!, ground, newInstancer: () => new Instancer(),
    mats: { panot: panotMat, panotTile: panot.tileMeters, wall: wallPlasterMat, litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM },
    lampGlass: csGlass, water: pondMat,
  });
  districts.push(canSolei);
  root.add(canSolei.root);
  const c31Glass = makeLanternPost().glass;
  lampGlass.push(c31Glass);
  for (const make of [makeC31District, makeMagicaDistrict]) {
    const id = make === makeC31District ? 'c31' : 'magica';
    const d = make({ groundY: GROUND_Y, grid, layout: layoutById.get(id)!, ground, newInstancer: () => new Instancer(), mats: blocksMats, lampGlass: c31Glass });
    districts.push(d);
    root.add(d.root);
  }
  // The streets between the avenue's houses and the motorway (c31Side.ts), on their own random numbers.
  for (const [x, z] of [...SIDE_LAMPS, ...VERGE_LAMPS]) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 4.4, z));
  fountains.push({ x: MALDA_FOUNTAIN[0], z: MALDA_FOUNTAIN[1] });
  for (const d of makeC31SideDistricts({
    groundY: GROUND_Y, grid, layout: layoutById.get('santfelip')!, ground, newInstancer: () => new Instancer(), mats: blocksMats,
  }, (id) => layoutById.get(id)!, c31Glass)) {
    districts.push(d);
    root.add(d.root);
  }
  // El Progrés (placaGas.ts): the streets between La Fàbrica and Pep Ventura. It draws its own random numbers.
  const gasGlass = makeLanternPost().glass;
  lampGlass.push(gasGlass);
  for (const [x, z] of [...GAS_LAMPS, ...STRIP_LAMPS]) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 4.4, z));
  fountains.push({ x: 219.9, z: 78.6 });
  for (const d of makeGasDistricts({
    groundY: GROUND_Y, grid, layout: layoutById.get('gas')!, ground, newInstancer: () => new Instancer(), mats: blocksMats,
  }, layoutById.get('conquista')!, gasGlass)) {
    districts.push(d);
    root.add(d.root);
  }
  // Plaça del Cotonifici (cotonifici.ts), between Pep Ventura and Carrer de Ponent, on its own random numbers too.
  const cotGlass = makeLanternPost().glass;
  lampGlass.push(cotGlass);
  for (const [x, z] of [...COT_LAMPS, ...COT_STRIP_LAMPS]) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 4.4, z));
  fountains.push({ x: 401.6, z: 101.2 });
  for (const d of makeCotonificiDistricts({
    groundY: GROUND_Y, grid, layout: layoutById.get('cotonifici')!, ground, newInstancer: () => new Instancer(), mats: blocksMats,
  }, layoutById.get('cervantes')!, cotGlass)) {
    districts.push(d);
    root.add(d.root);
  }
  // Plaça del President Tarradellas (tarradellas.ts), between the avenue and the Palau, on its own random numbers too.
  const tarGlass = makeLanternPost().glass;
  lampGlass.push(tarGlass);
  for (const [x, z] of [...TAR_LAMPS, ...PONENT_DALT_LAMPS]) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 4.4, z));
  for (const d of makeTarradellasDistricts({
    groundY: GROUND_Y, grid, layout: layoutById.get('tarradellas')!, ground, newInstancer: () => new Instancer(), mats: blocksMats,
    lampGlass: tarGlass, sand: sandMat, conc: concMat, concTile: conc.tileMeters,
  }, layoutById.get('ponentdalt')!)) {
    districts.push(d);
    root.add(d.root);
  }
  // The roads in each: through El Raval, the end of the avenue, its crossing by Pep Ventura, and Carrer de Francesc Layret on toward Sant Pau.
  const roadsIn = { raval: { x0: 70, x1: 176, z0: 104, z1: 161 }, collipujol: { x0: 39, x1: 176, z0: 202, z1: 256 }, pepventuranord: { x0: 276, x1: 341.5, z0: 196, z1: 256 }, casagemes: { x0: -104, x1: -70, z0: 155, z1: 162 } };
  for (const id of ['raval', 'collipujol', 'pepventuranord', 'casagemes'] as const) {
    const d = makeBlocksDistrict({
      groundY: GROUND_Y, grid, layout: layoutById.get(id)!, ground, newInstancer: () => new Instancer(), mats: blocksMats,
      *extra(root) {
        // The avenue's near end, up to Avinguda d'en Martí Pujol's far side.
        if (id === 'collipujol') { const a = ground(40.4, 48, AVENUE_Z - AVENUE_HALF, AVENUE_Z + AVENUE_HALF, GROUND_Y + 0.004, avenueAsphalt(), 6); a.userData.baked = true; root.add(a); }
        yield* layRoads(root, { groundY: GROUND_Y, ground, addBox: (b) => grid.addBox({ ...b, district: id }) }, roadsIn[id]);
      },
    });
    districts.push(d);
    root.add(d.root);
  }
  // Past both ends of the map (townEdges.ts): the town, the beach and the railway run on into the haze.
  const edges: District[] = [];
  for (const side of ['west', 'east'] as const) {
    const d = makeTownEdge({
      side, groundY: GROUND_Y, waterY: WATER_Y, railEnd: side === 'west' ? EDGE.trackW : EDGE.trackE, ground,
      paving: panotMat, pavingTile: panot.tileMeters, sand: sandMat, sandFloor, ballast: ballastMat, lampGlass: lampGlass[0], grid,
    });
    edges.push(d);
    root.add(d.root);
  }
  // Sant Pau i Prim (santpau.ts): the old streets northeast of Carrer del Mar, off the Rambla,
  // with the Placeta and a pipicà.
  const santpauGlass = makeLanternPost().glass;
  lampGlass.push(santpauGlass);
  for (const [x, z] of SANTPAU.lamps) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 4.4, z));
  const santpau = makeSantPauDistrict({
    groundY: GROUND_Y, grid, layout: layoutById.get('santpau')!, ground, newInstancer: () => new Instancer(),
    mats: { panot: panotMat, panotTile: panot.tileMeters, wall: wallPlasterMat, litWindow: litWindowMat, darkWindow: darkWindowMat, iron: ironM },
    lampGlass: santpauGlass, sand: sandMat,
  });
  bowls.push({ ...SANTPAU.bowl });
  fountains.push({ ...SANTPAU.drink });
  // Between Carrer de Prim and the park (montgatSide.ts), on its own random numbers; and what lines the Rambla and the promenade in front.
  const msGlass = makeLanternPost().glass;
  lampGlass.push(msGlass);
  for (const [x, z] of [...CASAGEMES_LAMPS, ...MERCADER_LAMPS, ...GAVINES_LAMPS, ...FRONT_LAMPS]) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 4.4, z));
  for (const [x, z] of PROM_LAMPS) lampSpots.push(new THREE.Vector3(x, GROUND_Y + 10.6, z));
  fountains.push({ x: GUASCH_FOUNTAIN[0], z: GUASCH_FOUNTAIN[1] });
  // Plaça de Casagemes: its lamps, and one to drink from at each of the fountain's four basins.
  for (const [x, z] of CG_LAMPS) { const at = cgWorld(x, z); lampSpots.push(new THREE.Vector3(at.x, GROUND_Y + 4.4, at.z)); }
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) fountains.push(cgWorld(CG_FOUNTAIN.x + dx, CG_FOUNTAIN.z + dz));
  for (const d of [santpau, ...makeMontgatSideDistricts({
    groundY: GROUND_Y, grid, layout: layoutById.get('plcasagemes')!, ground, newInstancer: () => new Instancer(), mats: blocksMats,
  }, { mercader: layoutById.get('canmercader')!, gavines: layoutById.get('gavines')! }, msGlass)]) {
    districts.push(d);
    root.add(d.root);
  }
  // The ends reach over the last streets on purpose, to be up in time, so they answer last for a place (`districtAt`).
  districts.push(...edges);
  // Metro entrances stream with the district whose paving they sit in (plaza, progres, gorg), so the
  // stairwell shows exactly when the paving around it does. Each keeps its own world-space group,
  // never the host's root: hosts clear and dispose their root on unload, and gorg's root is shifted
  // by GORG_DX. Appended last, so `districtAt()` still returns the real host (floor, surface,
  // labels, goal areas, collider tags).
  for (const { id, cx, cz, group } of metroGroups) {
    const host = districtAt(cx, cz);
    const md = makeFollowerDistrict(`metro-${id}`, host, group, () => bakeSteps(group, host.bounds.z0, false));
    group.name = md.id;
    root.add(group);
    districts.push(md);
  }
  bowls.push({ ...FABRICA.bowl });
  fountains.push({ ...FABRICA.drink });
  // Stand-ins: colored blocks, pavilions and landmarks built straight from the layout data.
  const standins = new THREE.Group();
  standins.name = 'standins';
  for (const d of districts) {
    const ld = layoutById.get(d.id);
    const s = ld ? buildDistrictStandin(ld, GROUND_Y) : undefined;
    if (!s) continue;
    d.standin = s;
    standins.add(s);
  }
  root.add(standins);
  /** Add a collider after the build (props placed by the game's systems). */
  const addRuntimeCircle = (c: CircleCollider) => { c.district = districtAt(c.x, c.z).id; circles.push(c); grid.addCircle(c); };

  /** Which pipicà (x, z) is in: 0 beach, 1 Hill, 2 Gorg, 3 Ronda, 4 La Fàbrica, 5 Sant Pau i Prim, -1 none. */
  const pipicaAt = (x: number, z: number) => (
    x > P.x0 && x < P.x1 && z > P.z0 && z < P.z1 ? 0
      : inHillPipica(x, z) ? 1
      : inGorgPipica(x, z) ? 2
      : inTarPipica(x, z) ? 3
      : inFabricaPipica(x, z) ? 4
      : inSantPauPipica(x, z) ? 5
      : -1
  );
  const inPipica = (x: number, z: number) => pipicaAt(x, z) >= 0;
  /** Where Millie's human waits while she's off the leash in each pipicà. */
  const pipicaBenches: { x: number; z: number; heading?: number }[] = [
    humanBench,
    { ...HILL.pipicaBench, heading: Math.PI },
    { ...GORG.pipicaBench, heading: Math.PI },
    { ...RONDA.pipicaBench, heading: Math.PI },
    { ...FABRICA.pipicaBench, heading: 0 },
    { ...SANTPAU.pipicaBench, heading: Math.PI },
  ];
  const clampBounds = (p: { x: number; z: number; y: number }) => {
    // Up on the Pati de Vela footbridge (or its stairs) over the railway: the deck's own rails
    // keep walkers on it, and the track band below must not push them off.
    if (onPatiSteel(p.x, p.z, p.y)) return;
    // Down in the road to the beach, or by its walls.
    const road = clampRoad(p.x, p.z, p.y - GROUND_Y);
    if (road) {
      p.x = road.x; p.z = road.z;
      if (road.down) return;
    }
    // Past the port, or past Gorg's end of Carrer de la Indústria, and over the bridge between the two.
    if (inFarCoast(p.x, p.z, p.y - GROUND_Y)) {
      const c = clampFarCoast(p.x, p.z, p.y - GROUND_Y);
      p.x = c.x; p.z = c.z;
      return;
    }
    // Plaça de la Ciutat Romana, Carrer de Sant Josep i de Rosés and Carrer de Sant Felip i de Rosés (Dalt de la Vila east).
    if (inCiutatRomana(p.x, p.z)) {
      const c = clampCiutatRomana(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    // El Raval, Avinguda d'Alfons XIII, the street at the edge of town, and Carrer de Francesc Layret on past the Museu.
    if (inTownStreets(p.x, p.z)) {
      const c = clampTownStreets(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    if (inEdgeStreet(p.x, p.z)) {
      const c = clampEdgeStreet(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    // Casagemes and Can Mercader, between it and Carrer de Prim.
    if (inMontgatSide(p.x, p.z)) {
      const c = clampMontgatSide(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    const layretZ = p.z > LAYRET_WEST.z0 + 0.4 && p.z < LAYRET_WEST.z1 - 0.4;
    if (inLayretWest(p.x, p.z)) {
      p.z = Math.max(LAYRET_WEST.z0 + 0.4, Math.min(LAYRET_WEST.z1 - 0.4, p.z));
      return;
    }
    // Avinguda d'en Martí Pujol, from La Rambla up to the square.
    if (inPujol(p.x, p.z)) {
      const c = clampPujol(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    // Plaça de Pompeu Fabra and the streets round it.
    if (inPompeu(p.x, p.z)) {
      const c = clampPompeu(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    // Carrer de Ponent, whose far pavement is in Gorg's and Rambla del Gorg's bounds.
    if (p.x > PONENT_WALK.x0 && p.x < PONENT_WALK.x1 && p.z > PONENT_WALK.z0 && p.z < PONENT_WALK.z1) {
      const [w0, w1] = PONENT_WALK.walls;
      if (p.x > 431 && (p.z < w0 || p.z > w1)) return;
      const c = clampCotonifici(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    // Canal i Galeria and Palau i Parc, inland of the port (they share its frame).
    if (p.x > GORG.minX - 0.4 && p.z >= GORG_CLAMP.enterZ0 && p.z <= GORG_CLAMP.enterZ1) {
      p.x = Math.min(p.z > FAR_INDUSTRIA.z0 + 0.4 && p.z < FAR_INDUSTRIA.z1 - 0.4 ? FAR.x0 : GORG_CLAMP.x1 + GORG_DX, p.x); // open where Carrer de la Indústria goes on
      p.z = Math.max(GORG_CLAMP.z0, Math.min(GORG_CLAMP.z1, p.z));
      return;
    }
    // Rambla del Gorg, between Gorg and the avenue: up the rambla to the metro square and on. The
    // whole band is handled here (blocks and Gorg's fence keep walkers to the rambla anyway).
    if (p.x > GORG.minX - 0.4 && p.z > GORG_CLAMP.enterZ1 && p.z <= INLAND_Z) {
      const c = clampGorgNord(p.x, p.z);
      // Over Gorg's far edge beside the rambla: straight back when that is nearer than its mouth.
      if (p.z < GORG_CLAMP.enterZ1 + 1.5 && Math.abs(c.x - p.x) > p.z - GORG_CLAMP.enterZ1) { p.z = GORG_CLAMP.enterZ1; return; }
      p.x = c.x; p.z = c.z;
      return;
    }
    // Between the avenue's houses and the C-31, and on the bridges over it.
    if (inC31Side(p.x, p.z)) {
      const c = clampC31Side(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    // Plaça del President Tarradellas, Avinguda d'Alfons XIII and Palau i Parc.
    if (inInland(p.x, p.z)) {
      const c = clampInland(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    // El Progrés, between La Fàbrica and Pep Ventura.
    if (inGas(p.x, p.z)) {
      const c = clampGas(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    // Plaça del Cotonifici and the streets round it, between Pep Ventura and Carrer de Ponent.
    if (inCotonifici(p.x, p.z)) {
      const c = clampCotonifici(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    // Pep Ventura: up Carrer de la República Argentina from the Rambla to the metro square.
    if (inPepVentura(p.x, p.z)) {
      const c = clampPepVentura(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    // La Fàbrica: the avenue and the chimney square inland of the Rambla's +x end.
    if (p.x > EDGE.clamp && p.x < FABRICA_BOUNDS.x1 && p.z > RAMBLA_EAST.z1) {
      // Along the shopfronts before the avenue: straight back out of the wall.
      if (p.x < FABRICA_BOUNDS.x0 + 14 && p.z < RAMBLA_EAST.z1 + 1) { p.z = RAMBLA_EAST.z1; return; }
      const c = clampFabrica(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    // The Rambla's +x stretch, on into Canal i Galeria.
    if (p.x > EDGE.clamp && p.z > 4) {
      if (underpassAt(p.x, p.z)) return; // its own walls keep them in
      p.x = Math.min(RAMBLA_EAST.x1, p.x);
      p.z = Math.max(RAMBLA_EAST.z0, p.x >= FABRICA_BOUNDS.x1 ? Math.min(RAMBLA_EAST.z1, p.z) : p.z);
      return;
    }
    // Carrer del Mar and its side streets; beyond it the plaza, Carrer Major, and Dalt de la Vila.
    // Sant Pau i Prim: the old streets off the Rambla's -x stretch (blocks keep Millie on the streets).
    // Behind it: Carrer de Sant Bru, the streets up to the hill and Parc de Can Solei.
    if (inCanSolei(p.x, p.z)) {
      const c = clampCanSolei(p.x, p.z);
      p.x = c.x; p.z = c.z;
      return;
    }
    if (p.x < SANTPAU_BOUNDS.x1 && p.z > 33.6 && p.z < HILL.z0) {
      const c = clampSantPau(p.x, p.z, SANTPAU_BOUNDS.x0 + 0.4, SANTPAU_STREET_END);
      p.x = c.x; p.z = c.z;
      return;
    }
    // The town's streets, and at their -x end the back square: houses close it off except for
    // side street B, the passage to Sant Pau and the yard behind the market's houses.
    if (p.z > 34 && p.z < PLAZA.z0) return;
    if (p.z >= PLAZA.z0 && p.z < BACK_YARD_Z1 && p.x < -41) { p.x = Math.max(p.z > 133 ? -103.6 : -69.6, p.x); return; }
    if (p.z >= PLAZA.z0 && p.z < HILL.z0) {
      p.x = Math.max(PLAZA.street.x0 + (layretZ ? -0.6 : 0.4), Math.min(PLAZA.street.x1 - 0.4, p.x));
      // North of the street: only the way up to the hill, the corner in front of the museum and,
      // toward Pompeu Fabra, the pavement and side streets of Carrer de Francesc Layret are open.
      if (p.z > PLAZA.street.z1 - 0.4 && (p.x < HILL_DX - 2.9 || p.x > MUSEUM.x - 0.4)) p.z = p.x > LAYRET.x0 ? Math.min(HILL.z0 - 0.4, p.z) : PLAZA.street.z1 - 0.4;
      return;
    }
    if (p.z >= HILL.z0) {
      p.z = Math.min(p.z, HILL.maxZ);
      p.x = Math.max(HILL.minX, Math.min(HILL.maxX, p.x));
      return;
    }
    // The port, from the end of the beach out to its closed far end (marina.ts).
    if (p.z < 4 && p.x > EDGE.promE) {
      p.x = Math.min(p.z < MARINA.armZ1 + 2 ? MARINA.armX1 - 0.4 : MARINA.x1 - (p.z < FAR_QUAY ? 0.5 : 0), p.x); // the pier's arm goes on past there, and the street
      p.z = Math.max(MARINA_CLAMP.z0, Math.min(MARINA_CLAMP.z1, p.z));
      return;
    }
    // The seafront runs on past the old pier to the port; the Rambla stays between the two clamps.
    p.x = Math.max(EDGE.west + (p.z > 14 ? -0.6 : 0.4), Math.min(p.z < 4 ? EDGE.promE : EDGE.clamp, p.x));
    // Up on the pier's ring platform: inside its rails, out of the central opening.
    if (p.y > PIER.high - 0.9 && p.z < PIER.end + 0.5 && Math.abs(p.x - PIER_X) < PIER.ring.rOut + 1) {
      const c = clampToRing(PIER, p.x, p.z);
      if (c) { p.x = c.x; p.z = c.z; }
    }
    // Out to the buoy line inside the swim zone; to the shallows elsewhere.
    // Swimming under the pier's deck is not being on it.
    if (!onPier(p.x, p.z) || p.y < pierDeckY(p.z) - 0.9) p.z = Math.max(p.z, p.x > SWIM.x0 && p.x < SWIM.x1 ? SWIM.z + 0.3 : -64);
  };

  yield 'Paths for pedestrians';
  // ---- Paths for pedestrians -------------------------------------------------------------
  const pedSources: [number, number][][] = [
    [[-1.6, 38], [-1.6, 60], [-1.4, 80], [-1.6, 97]],
    [[1.6, 97], [1.5, 78], [1.6, 58], [1.6, 38]],
    [[-30, 52.8], [-12, 53.2], [12, 52.8], [30, 53.2]],
    [[30, 70.8], [10, 71.2], [-10, 70.8], [-30, 71.2]],
    [[-30, 88.8], [0, 89.2], [30, 88.8]],
    [[-24, 71.4], [-38, 71.6], [-54, 72.4], [-80, 77.6], [-100, 79.2], [-112, 79.6]],
    [[-55.8, 78], [-57, 100], [-55, 131]],
    [[-86, 24], [-40, 23.5], [0, 24.5], [40, 23.5], [66, 23.2], [82, 22], [90, 24]],
    [[90, 19], [80, 21], [42, 21.8], [30, 19.5], [6, 23.4], [-6, 23.4], [-30, 18.6], [-86, 19]],
    [[-86, 29], [-20, 28.4], [20, 29], [46, 28.6]],
    [[-86, -7.6], [-30, -7.4], [10, -7.7], [38, -7.6], [43, -10.8], [62, -11], [84, -11.4], [94, -13.6], [140, -13.8], [196, -13.6], [246, -13.7], [296, -13.6]],
    // Along the pavilion fronts (not through them), clear of the blog kiosk and the pier.
    [[-8, -10.9], [14, -11], [36, -10.9]],
    [[-44, -9.8], [-32, -9.5], [-20.5, -9.8]],
    [[-80, -10.7], [-66, -10.7], [-53, -10.7]],
    [[-80, -54], [0, -55], [80, -54]],
    [[PIER_X, -12], [PIER_X, -60], [PIER_X, PIER.end], [PIER_X + ringMid, PIER.ring.cz], [PIER_X, PIER.ring.cz - ringMid], [PIER_X - ringMid, PIER.ring.cz], [PIER_X, PIER.end]],
    ...PLAZA.pedPaths,
    ...HILL.pedPaths,
    ...MARINA.pedPaths,
    ...GORG.pedPaths,
    ...RONDA.pedPaths,
    ...TAR_PATHS,
    ...FABRICA.pedPaths,
    ...SANTPAU.pedPaths,
    ...PEP_VENTURA.pedPaths,
    ...GAS_PATHS,
    ...COT_PATHS,
    ...GORG_NORD.pedPaths,
    ...CAN_SOLEI.pedPaths,
    ...MONTGAT_SIDE_PATHS,
    ...C31_SIDE_PATHS,
    ...FRONT_PATHS,
    ...FAR_PATHS,
    MONTGAT_PED_PATH,
  ];
  // Where a path would run through scenery, walkers take the way around that tools/ped-routes.mjs found.
  const routes = pedRoutes as unknown as { from: [number, number][]; line: PedPoint[] }[];
  const pedPaths: PedPoint[][] = pedSources.map((src) => routes.find((r) => r.from.length === src.length
    && r.from.every(([x, z], i) => Math.abs(x - src[i][0]) < 0.02 && Math.abs(z - src[i][1]) < 0.02))?.line ?? src);

  // The arcade's own light, under its cloth.
  const hallLights = [-3.6, 3.6].map((x) => new THREE.Vector3(arcade.x + x, GROUND_Y + 4.3, (arcade.z0 + arcade.z1) / 2));
  lampSpots.push(...hallLights);
  const haloPos = new Float32Array(lampSpots.length * 3);
  for (let i = 0; i < lampSpots.length; i++) {
    haloPos[i * 3] = lampSpots[i].x;
    haloPos[i * 3 + 1] = lampSpots[i] === stationLight || hallLights.includes(lampSpots[i]) ? -50 : lampSpots[i].y;
    haloPos[i * 3 + 2] = lampSpots[i].z;
  }
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3));
  const lampHalos = new THREE.Points(
    haloGeo,
    new THREE.PointsMaterial({
      map: lampHaloTexture(),
      color: 0xffd98a,
      size: 3.4,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lampHalos.userData.always = true;
  lampHalos.userData.dynamic = true;
  lampHalos.visible = false;
  root.add(lampHalos);

  // The small things on the ground, last of all: they look at what the rest left free (litterSpots.ts).
  {
    const manholes = manholesAlong(CIRCUITS.flatMap((c) => c.legs)).filter(([x, z]) => trafficDrop(x, z) === 0 && roadFloor(x, z, -3) === undefined);
    // Not round the armchair in memory of Frederic Xifré, nor at the old cemetery, nor on the arcade's carpet.
    const keptClean = (x: number, z: number) => Math.hypot(x - POMPEU_ARMCHAIR.x, z - POMPEU_ARMCHAIR.z) < 4.5
      || onArcade(x, z, 0.3)
      || (x > CEMETERY.x0 - 4 && x < CEMETERY.x1 + 4 && z > CEMETERY.z0 - 5 && z < CEMETERY.z1 + 4);
    // Only where one can walk: past the limits, and over the motorway, there may be nothing underneath.
    const walkable = (x: number, z: number) => {
      const p = { x, z, y: floor(x, z, GROUND_Y + 1) };
      clampBounds(p);
      return Math.hypot(p.x - x, p.z - z) < 0.05;
    };
    const litter = (d: District) => {
      // Some districts reach out to the horizon; only what can be walked matters.
      const B = { x0: Math.max(d.bounds.x0, -340), x1: Math.min(d.bounds.x1, FAR.x1), z0: Math.max(d.bounds.z0, -110), z1: Math.min(d.bounds.z1, 430) };
      if (B.x0 >= B.x1 || B.z0 >= B.z1) return (function* () {})();
      const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, half = Math.max(B.x1 - B.x0, B.z1 - B.z0) / 2;
      const walls = new Set<BoxCollider>(), trees = new Set<CircleCollider>();
      for (const b of grid.boxesNear(cx, cz, half)) if ((b.kind === 'building' || b.kind === 'wall') && b.top > GROUND_Y + 2.2 && b.minY === undefined) walls.add(b);
      for (const c of grid.circlesNear(cx, cz, half)) if (c.kind === 'tree') trees.add(c);
      return layLitter(d.root, {
        bounds: B, walls: [...walls], trees: [...trees], manholes,
        paved: (x, z) => districtAt(x, z) === d && d.surface(x, z, GROUND_Y + 1) === 'paving' && !keptClean(x, z) && walkable(x, z),
        floor: (x, z) => floor(x, z, GROUND_Y + 1),
        free: (x, z, rr) => {
          const y = floor(x, z, GROUND_Y + 1);
          return !grid.boxesNear(x, z, rr).some((b) => b.top > y + 0.05 && (b.minY === undefined || b.minY < y + 1)) && !grid.circlesNear(x, z, rr).some((c) => c.top > y + 0.05 && Math.hypot(c.x - x, c.z - z) < c.r + rr);
        },
      });
    };
    for (const d of districts) {
      if (d.id.startsWith('metro-') || edges.includes(d)) continue;
      const build = d.build;
      if (build) d.build = function* () { yield* build(); yield* litter(d); };
      else for (const _ of litter(d)) yield 'Litter';
    }
  }
  return {
    root, layout: SEAFRONT_LAYOUT, boxes, circles, poles, stops, mounds, lampSpots, lampGlass: [...new Set(lampGlass)], lampHalos, litWindowMat, wetMats,
    floor, surface, inPipica, pipicaAt, pipicaBenches, clampBounds, patiWaypoint, ramps: RAMPS.filter((x) => !inRise(x, -21)), showers: SHOWERS, grid, districts, districtAt, addRuntimeCircle,
    churchLandmark,
    /** Where the build time goes (ms): building props, splitting into districts, instancing + baking. */
    timings: { build: tBuilt - T0, split: tSplit - tBuilt, bake: tBaked - tSplit },
    waterMat, updateSailboats, sea, sunbathers, beachTowels, fishers, hurdles, bowls, fountains, humanBench, terraceSeats,
    toppleSpecs,
    dimoni: { ...dimoni, ...DIMONI_POS, glow: dimoniGlow },
    fishBucket: fishBucketPos,
    pierEnd: { x: PIER_X, z: PIER.ring.cz - ringMid },
    onPier,
    beacon: beacon.lamp,
    coriolis: { x: wallX, y: wallY, z: wallZ, screen },
    stemma: { x: stem.x, z: PZ1 + 1.6 },
    arcade: { x: arcade.x, y: GROUND_Y, z: (arcade.z0 + arcade.z1) / 2, front: arcade.z1, parts: arcadeParts, update: updateArcade, games: new Set(ARCADE_GAMES.map((game) => game.id)) },
    leash: { x: gameX('leash'), z: arcadeLine + 1.2 },
    catScreen: { x: catX, y: GROUND_Y + CAT_SCREEN.y, z: arcadeLine + CAT_SCREEN.z + 0.09, w: CAT_SCREEN.w, h: CAT_SCREEN.h, mesh: catScreenMesh, viewX: catX, viewZ: arcadeLine + 2.0 },
    boothTofuAnchor: { x: catX, z: arcadeLine + CAT_SCREEN.z + 0.85 },
    dopepod: {
      x: podPav.x,
      z: podPav.z1 + 1.35,
      screenX: podPav.x + RADIO_STATION.screen.x,
      screenY: GROUND_Y + RADIO_STATION.screen.y,
      screenZ: podPav.z1 + RADIO_STATION.screen.z,
      onAir: radio.onAirMat,
      beacon: radio.beaconMat,
    },
    stemmaBars,
    stemmaCones,
    underpassLight,
    tunnels,
    // On the promenade between the PoLR and stemma pavilions, clear of the cycle path.
    start: { dog: { x: -22, z: -3.4 }, human: { x: -21.4, z: -1.2 } },
    pedPaths, pedSources,
    birdSpots: {
      pigeons: [[-1.5, 45], [1, 47], [-0.5, 43.5], [8, 53], [-16, 52], [10, 71], [-6, 30], [6, 26], [-2, 24]] as [number, number][],
      gulls: [[-20, -45], [-12, -50], [10, -52], [16, -49], [PIER_X, -70], [PIER_X, -100], [40, -51], [60, -52], [PIER_X, PIER.ring.cz - ringMid]] as [number, number][],
    },
    quests: {
      kid: { x: -14, y: GROUND_Y + 4.25, z: 91.7, ry: Math.PI / 2 },
      ball: { x: 24, z: 72.4 },
      tofu: { spots: [[-29, 70.5], [-17, 72.8], [-2.6, 71.5], [-1.8, 77], [2, 84.5], [2.6, 88.8], [13, 89.6], [20, 86.7]] as [number, number][] },
      crate: { x: -11, z: 50.8, ry: 0 },
      grocer: { x: -13.4, z: 50.9, ry: -Math.PI / 2 },
      baker: { x: 12.5, z: 50.9, ry: -Math.PI / 2 },
      mural: { x: 16, z: 68.8 },
      sweeper: { x: 0, z0: 40, z1: 96 },
    },
    correfoc: { x0: 80, x1: -2, z: 24 },
    station: { x: STATION_X },
    /** The sand runs from here (the -x rock groin) to the spit of rocks before the port. */
    beachX0: EDGE.groinW,
    beachX1: EDGE.sandE,
    /** Arriving by metro at each entrance (layout `metros` ids; the first is the 2D street's link). */
    metros: metroArrivals,
    metroOrder: SEAFRONT_LAYOUT.metros.map((m) => m.id),
  };
}

/** Build the whole level right now. */
export function buildLevel(scene: THREE.Scene, opts: LevelOpts) {
  return drain(buildLevelSteps(scene, opts));
}

/** Count of the build's steps, for a loading bar. */
export const LEVEL_STEPS = 54;

/** Wait for the next frame (or a moment, if the tab is hidden and frames are paused). */
export const nextFrame = () => new Promise<void>((res) => {
  const t = setTimeout(res, 50);
  requestAnimationFrame(() => { clearTimeout(t); res(); });
});

/** Run a generator under a time budget per frame, reporting progress after each slice. */
export async function runSliced<Y, R>(g: Generator<Y, R, void>, onSlice?: (last: Y | undefined) => void, budgetMs = 12): Promise<R> {
  for (;;) {
    const t0 = performance.now();
    let r: IteratorResult<Y, R>;
    let last: Y | undefined;
    do { r = g.next(); if (!r.done) last = r.value; } while (!r.done && performance.now() - t0 < budgetMs);
    if (r.done) return r.value;
    onSlice?.(last);
    await nextFrame();
  }
}

export type Level = ReturnType<typeof buildLevel>;
