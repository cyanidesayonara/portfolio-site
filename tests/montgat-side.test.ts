import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CS_CLOCK, CS_PARK, CS_PATHS } from '../src/scripts/walk/canSoleiGeom.ts';
import { CG_AT, CG_SQUARE } from '../src/scripts/walk/casagemesGeom.ts';
import {
  CAN_MERCADER, CASAGEMES, CASAGEMES_BENCHES, CASAGEMES_LAMPS, CEMETERY, CYPRESSES, FRONT_BENCHES, FRONT_LAMPS, FRONT_PALMS, FRONT_PATHS, FRONT_RAMPS, FRONT_SIGN, FRONT_TERRACES, GAVINES, GAVINES_BENCHES,
  GAVINES_LAMPS, GAVINES_TREES, GUASCH, GUASCH_FOUNTAIN, GUASCH_PLAY, GUASCH_SAND, GUASCH_TREES, MERCADER_BENCHES, MERCADER_COURT, MERCADER_FLOOR, MERCADER_LAMPS, MERCADER_LAWN, MERCADER_PINES,
  MERCADER_PLANTER, MERCADER_TREES, MONTGAT_SIDE_PATHS, NICHES, PARK_FENCE, PAVELLO, POSTS, PROM_BENCHES, PROM_LAMPS, PROM_PALMS, PROM_TAMARISKS, TORREBADAL_TREES,
} from '../src/scripts/walk/montgatSideGeom.ts';
import { standing } from '../src/scripts/walk/sideWalls.ts';
import { EDGE_END, EDGE_STREET, MONTGAT_ROADS, ROAD_CARS, STREET_ZEBRAS } from '../src/scripts/walk/townRoadsGeom.ts';

interface Rect { x0: number; x1: number; z0: number; z1: number }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as {
  ramps: number[]; mapBounds: Rect; districts: { id: string; bounds: Rect; streets: { width: number; points: [number, number][] }[]; blocks: Rect[] }[];
};
const own = layout.districts.filter((d) => ['plcasagemes', 'canmercader', 'gavines'].includes(d.id));
const houses = [...own, layout.districts.find((d) => d.id === 'santpau')!].flatMap((d) => standing(d.blocks as never[]) as Rect[]);
const over = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-6 && a.x1 > b.x0 + 1e-6 && a.z0 < b.z1 - 1e-6 && a.z1 > b.z0 + 1e-6;
const from = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
const inside = (r: Rect, x: number, z: number, m = 0) => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m;
const wall: Rect = CEMETERY;

/** What stands on the streets and squares: what, where, and how far round its middle it takes up room. */
type Thing = [string, number, number, number];
const all = (name: string, spots: readonly (readonly [number, number, ...number[]])[], r: number): Thing[] => spots.map(([x, z], i): Thing => [`${name} ${i}`, x, z, r]);
const THINGS: Thing[] = [
  ...all('tree', [...GUASCH_TREES, ...MERCADER_TREES, ...GAVINES_TREES], 0.5), ...all('pine', MERCADER_PINES, 0.6), ...all('street tree', TORREBADAL_TREES, 0.55),
  ...all('lamp', [...CASAGEMES_LAMPS, ...MERCADER_LAMPS, ...GAVINES_LAMPS], 0.35), ...all('bench', [...CASAGEMES_BENCHES, ...MERCADER_BENCHES, ...GAVINES_BENCHES], 0.5),
  ...Object.entries(GUASCH_PLAY).map(([k, p]): Thing => [k, p.x, p.z, k === 'swings' ? 2.7 : k === 'tower' ? 1.3 : 0.4]), ['fountain', GUASCH_FOUNTAIN[0], GUASCH_FOUNTAIN[1], 0.3],
];

test('Can Solei and Plaça de Casagemes stand where they really do, and moved whole', () => {
  // Meters along the promenade and inland of it, off the ICGC map; a third of that in the walk.
  const real = (along: number, inland: number) => 62 + (along + 0.289 * inland) / 3;
  assert.ok(Math.abs(CS_CLOCK.x - real(-1203, 476)) < 8, `the clock tower is at x ${CS_CLOCK.x}, and really at ${real(-1203, 476).toFixed(0)}`);
  assert.ok(CG_AT.x > -290 && CG_AT.x < -270);
  assert.equal(CS_PARK.x1 - CS_PARK.x0, 118, 'the park is as long as it was');
  assert.equal(CG_SQUARE.x1 - CG_SQUARE.x0, 20);
  assert.ok(layout.mapBounds.x0 === EDGE_END.x0 && layout.mapBounds.x1 - layout.mapBounds.x0 > 830);
});

test('the streets are free of houses, and no two houses stand in each other', () => {
  const open: Rect[] = [...MONTGAT_ROADS, CG_SQUARE, GUASCH, MERCADER_COURT, MERCADER_LAWN, ...MERCADER_FLOOR, wall, CS_PARK, EDGE_STREET];
  houses.forEach((h, i) => {
    const at = `a house at x ${h.x0}..${h.x1}, z ${h.z0}..${h.z1}`;
    for (const r of open) assert.ok(!over(h, r), `${at} stands in x ${r.x0}..${r.x1}, z ${r.z0}..${r.z1}`);
    for (const d of own) for (const s of d.streets) {
      const [[ax, az], [bx, bz]] = s.points, w = s.width / 2, r = ax === bx ? { x0: ax - w, x1: ax + w, z0: Math.min(az, bz), z1: Math.max(az, bz) } : { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: az - w, z1: az + w };
      assert.ok(!over(h, r), `${at} stands in a street of ${d.id}`);
    }
    houses.slice(0, i).forEach((o) => assert.ok(!over(h, o), `${at} stands in another`));
  });
});

test('there are streets and houses all the way, not empty paving', () => {
  for (const a of [CASAGEMES, CAN_MERCADER]) {
    const built = houses.reduce((s, h) => s + Math.max(0, Math.min(h.x1, a.x1) - Math.max(h.x0, a.x0)) * Math.max(0, Math.min(h.z1, a.z1) - Math.max(h.z0, a.z0)), 0);
    assert.ok(built / ((a.x1 - a.x0) * (a.z1 - a.z0)) > 0.3, `${(built / ((a.x1 - a.x0) * (a.z1 - a.z0))).toFixed(2)} of it is built on`);
  }
  assert.ok(houses.some((h) => h.x0 === PAVELLO.x0 && h.x1 === PAVELLO.x1 && h.z1 === PAVELLO.z1), 'the sports hall');
});

test('what stands on the pavements leaves the roads, the crossings and the walks free', () => {
  THINGS.forEach(([name, x, z, r], i) => {
    const at = `${name} at ${x.toFixed(1)}, ${z.toFixed(1)}`;
    assert.ok([CASAGEMES, CAN_MERCADER, GAVINES].some((a) => inside(a, x, z)), `${at} is outside`);
    for (const q of MONTGAT_ROADS) assert.ok(from(q, x, z) > r, `${at} is in the road`);
    for (const h of [...houses, wall, CG_SQUARE]) assert.ok(from(h, x, z) > r - (name.startsWith('lamp') ? 0.05 : 0), `${at} is in x ${h.x0}..${h.x1}, z ${h.z0}..${h.z1}`);
    for (const q of STREET_ZEBRAS) assert.ok(Math.abs(x - q.x) > 1.2 + r || Math.abs(z - q.z) > 7, `${at} is before a zebra`);
    assert.ok(from(MERCADER_COURT, x, z) > r, `${at} is on the ball court`);
    for (const [other, ox, oz, o] of THINGS.slice(0, i)) assert.ok(Math.hypot(x - ox, z - oz) > r + o, `${at} stands in ${other}`);
    assert.ok(Math.abs(x - MERCADER_PLANTER.x) > MERCADER_PLANTER.wid / 2 + r || Math.abs(z - MERCADER_PLANTER.z) > MERCADER_PLANTER.len / 2 + r, `${at} is in the planter`);
  });
  for (const [x, z] of GUASCH_TREES) assert.ok(inside(GUASCH_SAND, x, z, 0.8));
  for (const [x, z] of MERCADER_PINES) assert.ok(inside(MERCADER_LAWN, x, z, 0.8));
  for (const c of ROAD_CARS.filter((q) => q.x < 0)) {
    const r = MONTGAT_ROADS.find((s) => s.along === 'z' && inside(s, c.x, c.z))!;
    assert.ok(r && Math.max(r.x1 - c.x, c.x - r.x0) - 0.86 > 2.2, 'room to drive past');
    for (const s of MONTGAT_ROADS) if (s.along === 'x' && c.x > s.x0 && c.x < s.x1) assert.ok(c.z + 2.05 < s.z0 || c.z - 2.05 > s.z1, `a car at ${c.x}, ${c.z} on the corner`);
  }
});

test('the cemetery keeps to its walls, and its gate is on the square', () => {
  for (const r of NICHES) assert.ok(r.x0 > wall.x0 && r.x1 < wall.x1 && r.z0 > wall.z0 && r.z1 < wall.z1);
  for (const [x, z] of CYPRESSES) {
    assert.ok(inside(wall, x, z, 1));
    assert.ok(Math.abs(x - CEMETERY.gate) > CEMETERY.half, 'the view through the gate is open');
    for (const r of NICHES) assert.ok(from(r, x, z) > 0.8);
  }
});

test('the park is open to Carrer de la Seu d\'Urgell where its wide path comes out', () => {
  const [[, a], [b]] = PARK_FENCE, path = CS_PATHS.find((p) => p.x1 === CS_PARK.x1)!;
  assert.ok(path && a < path.z0 + 0.1 && b > path.z1 - 0.1, `the fence is open from ${a} to ${b}`);
});

test('La Rambla and the promenade are lined with things that leave the streets and the ways down to the sand free', () => {
  const line: Thing[] = [
    ...all('palm', [...FRONT_PALMS, ...PROM_PALMS], 0.5), ...all('lamp', [...FRONT_LAMPS, ...PROM_LAMPS], 0.35), ...all('bench', FRONT_BENCHES, 0.95), ...all('terrace', FRONT_TERRACES, 2),
    ...PROM_BENCHES.map((x, i): Thing => [`block ${i}`, x, -8.6, 1.1]), ...all('tamarisk', PROM_TAMARISKS, 0.5), ['sign', FRONT_SIGN[0], FRONT_SIGN[1], 0.2],
  ];
  line.forEach(([name, x, z, r], i) => {
    const at = `${name} at ${x}, ${z}`;
    assert.ok(x > EDGE_STREET.x1 + r && x < -198, `${at} is outside the new stretch`);
    for (const d of own) for (const s of d.streets) if (s.points[0][1] === 34 && z > 25) assert.ok(Math.abs(x - s.points[0][0]) > s.width / 2 + r, `${at} is before a street`);
    for (const rx of FRONT_RAMPS) assert.ok(z > -7 || Math.abs(x - rx) > 1.5 + r, `${at} is before a ramp`);
    for (const [other, ox, oz, o] of line.slice(0, i)) assert.ok(Math.hypot(x - ox, z - oz) > r + o, `${at} stands in ${other}`);
  });
  for (const x of FRONT_RAMPS) assert.ok(layout.ramps.includes(x));
  for (const path of FRONT_PATHS) path.forEach(([ax, az], i) => {
    const [bx, bz] = path[(i + 1) % path.length], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    for (let j = 0; j <= n; j++) { const x = ax + ((bx - ax) * j) / n, z = az + ((bz - az) * j) / n; for (const [name, tx, tz, r] of line) assert.ok(Math.hypot(tx - x, tz - z) > r + 0.3, `a walk at ${x.toFixed(1)}, ${z.toFixed(1)} goes through ${name}`); }
  });
});

test('the townspeople walk round everything', () => {
  for (const [k, path] of MONTGAT_SIDE_PATHS.entries()) path.forEach(([ax, az], i) => {
    const [bx, bz] = path[(i + 1) % path.length], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
    for (let j = 0; j <= n; j++) {
      const x = ax + ((bx - ax) * j) / n, z = az + ((bz - az) * j) / n, at = `walk ${k} at ${x.toFixed(1)}, ${z.toFixed(1)}`;
      for (const h of [...houses, wall]) assert.ok(from(h, x, z) > 0.4, `${at} is in a house`);
      for (const [name, tx, tz, r] of THINGS) assert.ok(Math.hypot(tx - x, tz - z) > Math.min(r, 0.6) + 0.25, `${at} goes through ${name}`);
      for (const [tx, tz] of POSTS) assert.ok(Math.hypot(tx - x, tz - z) > 0.4, `${at} goes through a post`);
    }
  });
});
