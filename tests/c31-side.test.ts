import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BRIDGES, C31, C31_LINE, SIDE, SIDE_ROAD, SIDE_X0, besideC31, deckOf, inTrench } from '../src/scripts/walk/c31Geom.ts';
import {
  BADALONA_COURT, C31_SIDE_PATHS, CAR_PARK31, CROSS_STREET, FIELD, GRADES, LICHANG_LAWNS, LICHANG_SEATS, LICHANG_STAGE, MALDA_FOUNTAIN, MALDA_SEAT, MOUTHS, PARK_CARS, QUIET_CARS, RUINS, SANT_PAU_CHURCH, SCHOOL_COURT31,
  SCHOOL_SAND, SCHOOL_YARDS, SIDE_AREAS, SIDE_BENCHES, SIDE_BINS, SIDE_LAMPS, SIDE_PINES, SIDE_PLATES, SIDE_POSTS, SIDE_STREETS, SIDE_TREES, SIDE_Z0, VERGE_LAMPS, VERGE_TREES, WEYLER_GREEN, clampC31Side, fieldEnd, frontZ,
  inC31Side,
} from '../src/scripts/walk/c31SideGeom.ts';
import { clampCanSolei, inCanSolei } from '../src/scripts/walk/canSoleiGeom.ts';
import { standing } from '../src/scripts/walk/sideWalls.ts';
import { C31_ROADS, CIRCUITS, ROAD_CARS, STREET_ZEBRAS, clampTownStreets, inTownStreets } from '../src/scripts/walk/townRoadsGeom.ts';

interface Rect { x0: number; x1: number; z0: number; z1: number }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { mapBounds: Rect; districts: { id: string; bounds: Rect; blocks: Rect[] }[] };
const own = layout.districts.filter((d) => d.id in SIDE_AREAS);
const houses = own.flatMap((d) => standing(d.blocks as never[]) as Rect[]);
const around = [...houses, ...layout.districts.filter((d) => ['collipujol', 'conquista', 'pepventuranord', 'cervantes', 'ponentdalt'].includes(d.id)).flatMap((d) => standing(d.blocks as never[]) as Rect[])];
const over = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-6 && a.x1 > b.x0 + 1e-6 && a.z0 < b.z1 - 1e-6 && a.z1 > b.z0 + 1e-6;
const from = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
const inside = (r: Rect, x: number, z: number, m = 0) => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m;
/** How far (x, z) is from the middle of the street along the motorway. */
const fromSideRoad = (x: number, z: number) => Math.min(...SIDE_ROAD.map(([a, b]) => Math.hypot(a - x, b - z)));

type Thing = [string, number, number, number];
const all = (name: string, spots: readonly (readonly [number, number, ...number[]])[], r: number): Thing[] => spots.map(([x, z], i): Thing => [`${name} ${i}`, x, z, r]);
const THINGS: Thing[] = [
  ...all('tree', [...SIDE_TREES, ...VERGE_TREES], 0.5), ...all('pine', SIDE_PINES, 0.6), ...all('lamp', [...SIDE_LAMPS, ...VERGE_LAMPS], 0.35), ...all('bench', SIDE_BENCHES, 0.5), ...all('bin', SIDE_BINS, 0.3),
  ...all('post', SIDE_POSTS, 0.15), ['fountain', MALDA_FOUNTAIN[0], MALDA_FOUNTAIN[1], 0.3], ['church', SANT_PAU_CHURCH.x, SANT_PAU_CHURCH.z, SANT_PAU_CHURCH.r + 0.4],
];

test('the C-31 runs where it really does at a third of the scale', () => {
  // Meters along the promenade and inland of it, off the ICGC map (docs/superpowers/specs/2026-12-27-walk-one-third-scale.md).
  const z = (x: number) => besideC31(x, 0);
  assert.ok(z(-250) < 272 && z(300) > 358, 'far inland at the Barcelona end, close behind the hill at the other');
  for (let i = 1; i < C31_LINE.length; i++) assert.ok(C31_LINE[i][1] - C31_LINE[i - 1][1] > -1e-6, 'it only ever bends one way');
  assert.ok(layout.mapBounds.z1 > z(500) + C31.half + 48);
});

test('one drives on the right on the motorway, and each bridge clears it from lip to lip', () => {
  const ways = CIRCUITS.filter((c) => c.id.startsWith('c31'));
  assert.equal(ways.length, 2);
  for (const c of ways) for (const leg of c.legs) {
    const dx = leg[leg.length - 1][0] - leg[0][0];
    for (const [x, z] of leg) {
      assert.ok(inTrench(x, z), `${c.id} at ${x}, ${z}`);
      assert.ok((z - besideC31(x, 0)) * dx > 0, 'toward Barcelona on the inland side, toward Montgat on the sea side');
    }
  }
  for (const b of BRIDGES) { const d = deckOf(b); for (const x of [d.x0, d.x1]) assert.ok(d.z0 <= besideC31(x, -C31.half) && d.z1 >= besideC31(x, C31.half), b.id); }
});

test('the districts cover the strip from Companys to Carrer de Ponent without a gap', () => {
  let x = SIDE_X0;
  for (const [id, a] of Object.entries(SIDE_AREAS)) {
    const b = own.find((d) => d.id === id)!.bounds;
    assert.deepEqual(b, { ...a }, id);
    assert.equal(a.x0, x);
    assert.ok(a.z1 > besideC31(a.x1 - 1, C31.half + 20), `${id} holds its stretch of the motorway and the far houses' fronts`);
    x = a.x1;
  }
  assert.equal(x, layout.districts.find((d) => d.id === 'ponentdalt')!.bounds.x0);
});

test('the streets and squares are free of houses, and no two houses stand in each other', () => {
  const S = SIDE_STREETS, to = (x: number) => frontZ(x), open: [string, Rect][] = [
    ...Object.entries(S).filter(([k]) => !['santJoan', 'collPujol', 'batlloria', 'sagunt', 'conquista', 'saragossa', 'oriol'].includes(k)).map(([k, s]): [string, Rect] => [k, { ...s, z0: SIDE_Z0, z1: to(s.x0) }]),
    ...(['oriol', 'santJoan', 'conquista', 'sagunt'] as const).map((k): [string, Rect] => [k, { ...S[k], z0: SIDE_Z0, z1: CROSS_STREET.z1 }]),
    ...(['collPujol', 'batlloria', 'saragossa'] as const).map((k): [string, Rect] => [k, { ...S[k], z0: CROSS_STREET.z0, z1: to(S[k].x0) }]),
    ['cross street', CROSS_STREET], ['court', BADALONA_COURT], ['school court', SCHOOL_COURT31], ...SCHOOL_YARDS.map((r, i): [string, Rect] => [`yard ${i}`, r]), ['field', { ...FIELD, z1: fieldEnd(FIELD.x0) }], ['car park', CAR_PARK31], ['green', WEYLER_GREEN],
    ...C31_ROADS.map((r, i): [string, Rect] => [`road ${i}`, r]),
  ];
  houses.forEach((h, i) => {
    const at = `a house at x ${h.x0}..${h.x1}, z ${h.z0}..${h.z1}`;
    for (const [name, r] of open) assert.ok(!over(h, r), `${at} stands in ${name}`);
    houses.slice(0, i).forEach((o) => assert.ok(!over(h, o), `${at} stands in x ${o.x0}..${o.x1}, z ${o.z0}..${o.z1}`));
    for (const x of [h.x0, h.x1]) assert.ok(h.z1 <= frontZ(x) + 0.05 || h.z1 <= frontZ(h.x0) + 0.05, `${at} stands on the pavement`);
    for (let x = h.x0; x <= h.x1; x += 1) assert.ok(h.z1 < besideC31(x, SIDE.curbA) - 1.8, `${at} leaves no pavement`);
  });
});

test('there are houses all the way, not empty paving', () => {
  for (const [id, a] of Object.entries(SIDE_AREAS)) {
    let built = 0, land = 0;
    for (let x = a.x0 + 0.5; x < a.x1; x++) for (let z = SIDE_Z0 + 0.5; z < frontZ(x); z++) { land++; if (houses.some((h) => inside(h, x, z))) built++; }
    assert.ok(built / land > 0.3, `${(built / land).toFixed(2)} of ${id} is built on`);
  }
});

test('what stands on the pavements leaves the roads, the crossings, the walls and each other free', () => {
  THINGS.forEach(([name, x, z, r], i) => {
    const at = `${name} at ${x.toFixed(1)}, ${z.toFixed(1)}`;
    assert.ok(z < besideC31(x, -C31.half - 0.6), `${at} is over the trench`);
    for (const q of C31_ROADS) assert.ok(from(q, x, z) > r, `${at} is in the road`);
    if (!(name.startsWith('post') && x < 0)) assert.ok(fromSideRoad(x, z) > 2.9 + r, `${at} is in the street along the motorway`);
    for (const h of around) assert.ok(from(h, x, z) > r - (name.startsWith('lamp') ? 0.05 : 0), `${at} is in x ${h.x0}..${h.x1}, z ${h.z0}..${h.z1}`);
    for (const q of STREET_ZEBRAS) if (q.z > 250) assert.ok(q.along === 'x' ? Math.abs(x - q.x) > 1.2 + r || Math.abs(z - q.z) > 5 : Math.abs(z - q.z) > 1.2 + r || Math.abs(x - q.x) > 5, `${at} is before a zebra`);
    for (const c of [BADALONA_COURT, SCHOOL_COURT31, SCHOOL_SAND, CAR_PARK31]) assert.ok(from(c, x, z) > r, `${at} is on a court or in the car park`);
    for (const s of [...LICHANG_SEATS, ...GRADES, ...RUINS]) assert.ok(from(s, x, z) > r, `${at} is in a wall or a seat`);
    for (const b of BRIDGES) assert.ok(z < deckOf(b).z0 - 2.9 || Math.abs(x - b.x) > b.half + r, `${at} is before a bridge`);
    const M = MALDA_SEAT, d = Math.hypot(x - M.x, z - M.z);
    assert.ok(z < M.z - r || d > M.r + M.tiers * M.tread + r, `${at} is in the ring of steps`);
    for (const [other, ox, oz, o] of THINGS.slice(0, i)) assert.ok(Math.hypot(x - ox, z - oz) > r + o, `${at} stands in ${other}`);
  });
  for (const r of LICHANG_LAWNS) assert.ok(r.z1 < LICHANG_STAGE.z - LICHANG_STAGE.r);
  for (const [x, z] of PARK_CARS) assert.ok(inside(CAR_PARK31, x, z, 0.9));
  for (const [i, x] of QUIET_CARS.entries()) assert.ok(x < 39 && (!i || x - QUIET_CARS[i - 1] > 4.4) && CIRCUITS.every((c) => c.legs.every((l) => l.every(([a, b]) => inTrench(a, b) || Math.hypot(a - x, b - besideC31(x, SIDE.road)) > 4))), `a parked car at ${x}`);
  for (const c of ROAD_CARS.filter((q) => q.z > SIDE_Z0)) assert.ok(C31_ROADS.every((s) => s.along === 'z' || !(c.x > s.x0 && c.x < s.x1) || c.z + 2.05 < s.z0 || c.z - 2.05 > s.z1), `a car at ${c.x}, ${c.z} on the corner`);
});

test('every name plate is on a wall', () => {
  for (const p of SIDE_PLATES) {
    const nx = Math.sin(p.ry), nz = Math.cos(p.ry), x = p.x - nx * 0.1, z = p.z - nz * 0.1;
    for (const s of [-0.6, 0.6]) assert.ok(houses.some((h) => from(h, x + Math.abs(nz) * s, z + Math.abs(nx) * s) === 0), `${p.name} at ${p.x}, ${p.z}`);
    assert.ok(!around.some((h) => from(h, p.x + nx * 0.1, p.z + nz * 0.1) === 0), `${p.name} is inside a house`);
  }
});

test('one walks in from the avenue, along the motorway and over its bridges, and not into the trench', () => {
  /** Walks a straight line through the limits, as level.ts puts them in order. */
  const go = (x0: number, z0: number, x1: number, z1: number) => {
    let x = x0, z = z0;
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.1);
    for (let i = 0; i < n; i++) {
      const nx = x + (x1 - x0) / n, nz = z + (z1 - z0) / n;
      const c = inTownStreets(nx, nz) ? clampTownStreets(nx, nz) : inC31Side(nx, nz) ? clampC31Side(nx, nz) : inCanSolei(nx, nz) ? clampCanSolei(nx, nz) : { x: nx, z: nz };
      assert.ok(Math.hypot(c.x - x, c.z - z) < 0.5, `a jump at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      ({ x, z } = c);
    }
    return { x, z };
  };
  for (const [a, b] of MOUTHS) { const x = (a + b) / 2, e = go(x, 234, x, 262); assert.ok(Math.abs(e.z - 262) < 0.2 && Math.abs(e.x - x) < 0.01, `in at ${x}: ${e.x}, ${e.z}`); }
  assert.ok(go(-118, 250, -118, 262).z > 261.5, 'up Companys');
  assert.ok(go(-140, 250, -140, 262).z < 254, 'and not out of the back of the houses beside it');
  for (const b of BRIDGES) {
    const d = deckOf(b), e = go(b.x, d.z0 - 4, b.x, d.z1 + 8);
    if (b.walk) { assert.ok(e.z > d.z1 && e.z < d.z1 + 1.2, `${b.id}: over and no further, ${e.z}`); const s = go(b.x, (d.z0 + d.z1) / 2, b.x + 20, (d.z0 + d.z1) / 2); assert.ok(s.x < d.x1, 'its railing holds'); } else assert.ok(e.z < d.z0, `${b.id} is for cars`);
  }
  for (let x = SIDE_X0 + 1; x < 547; x += 3.7) if (BRIDGES.every((b) => Math.abs(x - b.x) > b.half + 1.5)) { const e = go(x, besideC31(x, -9), x, besideC31(x, 10)); assert.ok(!inTrench(e.x, e.z), `in the trench at ${x}`); }
});

test('the townspeople walk round everything', () => {
  for (const [k, path] of C31_SIDE_PATHS.entries()) path.forEach(([ax, az], i) => {
    const [bx, bz] = path[(i + 1) % path.length], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
    for (let j = 0; j <= n; j++) {
      const x = ax + ((bx - ax) * j) / n, z = az + ((bz - az) * j) / n, at = `walk ${k} at ${x.toFixed(1)}, ${z.toFixed(1)}`;
      for (const h of around) assert.ok(from(h, x, z) > 0.4, `${at} is in a house`);
      for (const [name, tx, tz, r] of THINGS) assert.ok(Math.hypot(tx - x, tz - z) > Math.min(r, name === 'church' ? 99 : 0.6) + 0.2, `${at} goes through ${name}`);
      for (const s of [...LICHANG_SEATS, ...GRADES, ...RUINS]) assert.ok(from(s, x, z) > 0.3, `${at} goes through a wall`);
      assert.ok(!inTrench(x, z) || BRIDGES.some((b) => b.walk && Math.abs(x - b.x) < b.half - 0.3), `${at} is in the trench`);
    }
  });
});
