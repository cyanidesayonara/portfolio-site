import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AVENUE_HALF, AVENUE_Z, ROUNDABOUT, onStreet } from '../src/scripts/walk/avenueGeom.ts';
import { COAST_HALF, COAST_WORLD } from '../src/scripts/walk/coastGeom.ts';
import { SIDE, SIDE_ROAD, besideC31, inTrench } from '../src/scripts/walk/c31Geom.ts';
import { onFarRoad } from '../src/scripts/walk/farCoastGeom.ts';
import { RONDA_DX, AVENUE_DZ } from '../src/scripts/walk/marinaOffset.ts';
import { PARKED, onPompeuRoad } from '../src/scripts/walk/pompeuGeom.ts';
import { CUT, onPujolRoad } from '../src/scripts/walk/pujolGeom.ts';
import { BEACH_POSTS, BEND_PALMS, CAR_PARK, PARKED_BY_BEACH, SEA_ROAD, SIDES, roadAt, roadDrop } from '../src/scripts/walk/seaRoadGeom.ts';
import { standing } from '../src/scripts/walk/sideWalls.ts';
import { C31_ROADS, CIRCUITS, HARBOR_END, HARBOR_ROADS, JUNCTIONS, ROAD_CARS, SANT_PAU, TOWN_ROADS, ZEBRAS, clampEdgeStreet, clampTownStreets, inEdgeStreet, inTownStreets, onTownRoad, trafficDrop } from '../src/scripts/walk/townRoadsGeom.ts';
import { TownTraffic, WAY_LENGTHS, outOfVehicle, wayAt, type TownCar } from '../src/scripts/walk/townTraffic.ts';
import { VILA_ROAD, VILA_ROAD_HALF } from '../src/scripts/walk/vilaGeom.ts';

interface Rect { x0: number; x1: number; z0: number; z1: number }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { districts: { id: string; blocks: Rect[] }[] };
const houses = layout.districts.flatMap((d) => standing(d.blocks as never) as unknown as Rect[]);

const near = (line: readonly (readonly [number, number])[], x: number, z: number) => Math.min(...line.slice(1).map(([bx, bz], i) => {
  const [ax, az] = line[i], l = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l));
  return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z);
}));
/** Is (x, z) on some roadway, half a car's width inside it? */
const onRoadway = (x: number, z: number) => near(SIDE_ROAD, x, z) < 2.5 || C31_ROADS.some((r) => r.along === 'z' && x > r.x0 && x < r.x1 && z >= r.z1 && z < besideC31(x, SIDE.road)) || inTrench(x, z) || onTownRoad(x, z, -0.4) || onFarRoad(x, z, -0.4) || onPompeuRoad(x, z) || onPujolRoad(x, z)
  || (Math.abs(z - AVENUE_Z) < AVENUE_HALF - 0.6 && x > 40.4) || onStreet(x - RONDA_DX, z - AVENUE_DZ, -0.6)
  || near(VILA_ROAD, x, z) < VILA_ROAD_HALF - 0.4 || (x > 16 && x < 44 && z > 156.8 && z < 163.2) || (z > 21 && z < 30.5 && x < -318)
  || (x > 85.9 && x < CAR_PARK.x1 && z > CAR_PARK.z0 && z < 2.6)
  || HARBOR_ROADS.some((r) => x > r.x0 - 0.4 && x < r.x1 + 0.4 && z > r.z0 + 0.4 && z < r.z1 - 0.4) || near(COAST_WORLD, x, z) < COAST_HALF - 0.6 || Math.hypot(x - HARBOR_END.x, z - HARBOR_END.z) < HARBOR_END.out - 0.9 || Math.abs(roadAt(x, z)?.lat ?? 9) < SEA_ROAD.half - 0.7;

test('every circuit is a closed way on the roads, clear of the houses and of what is parked', () => {
  CIRCUITS.forEach((c, w) => {
    for (let s = 0; s < WAY_LENGTHS[w]; s += 0.5) {
      const { x, z } = wayAt(w, s), at = `${c.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`;
      assert.ok(onRoadway(x, z) || onRoadway(x + 0.5, z) || onRoadway(x - 0.5, z) || onRoadway(x, z + 0.5) || onRoadway(x, z - 0.5), `${at} is off the road`);
      if (roadDrop(x, z) < 0.1) assert.ok(!houses.some((h) => x > h.x0 - 0.9 && x < h.x1 + 0.9 && z > h.z0 - 0.9 && z < h.z1 + 0.9), `${at} scrapes a house`);
      for (const p of [...ROAD_CARS, ...PARKED]) assert.ok(Math.hypot(x - p.x, z - p.z) > 1.8, `${at} scrapes a parked car`);
      for (const [px, pz] of BEACH_POSTS) assert.ok(Math.hypot(px - x, pz - z) > 1.1, `${at}: a post`);
      for (const [px, pz] of BEND_PALMS) assert.ok(Math.hypot(px - x, pz - z) > 2.2, `${at}: a palm`);
      for (const [px, pz] of PARKED_BY_BEACH) assert.ok(Math.abs(px - x) > 1.75 || Math.abs(pz - z) > 2.9, `${at}: a car by the beach`);
      assert.ok(Math.hypot(x - ROUNDABOUT.x - RONDA_DX, z - ROUNDABOUT.z - AVENUE_DZ) > ROUNDABOUT.island + 1.4, `${at} clips the island`);
    }
    // Only out in the haze does a way start again somewhere else.
    c.legs.forEach((l, i) => {
      const [ax, az] = l[l.length - 1], [bx, bz] = c.legs[(i + 1) % c.legs.length][0];
      if (Math.hypot(ax - bx, az - bz) > 1) for (const [x, z] of [[ax, az], [bx, bz]]) assert.ok(x < -400 || x > 1100 || (inTrench(x, z) && (x < -335 || x > 559)) || (x > 550 && z > 100), `${c.id} jumps at ${x}, ${z}`);
    });
  });
});

test('every roadway is driven on, and none runs through a house', () => {
  for (const r of TOWN_ROADS) {
    assert.ok(!houses.some((h) => h.x0 < r.x1 - 0.05 && h.x1 > r.x0 + 0.05 && h.z0 < r.z1 - 0.05 && h.z1 > r.z0 + 0.05), `a house on the road ${JSON.stringify(r)}`);
    // Along its whole length, but for the last few meters where it turns into another.
    const down = r.along === 'z', a = (down ? r.z0 : r.x0) + 4, b = (down ? r.z1 : r.x1) - 4;
    for (let q = a; q < b; q += 6) assert.ok(CIRCUITS.some((_, w) => {
      for (let s = 0; s < WAY_LENGTHS[w]; s += 2) { const { x, z } = wayAt(w, s); if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && Math.abs((down ? z : x) - q) < 3) return true; }
      return false;
    }), `nobody drives by ${down ? `x ${(r.x0 + r.x1) / 2}, z ${q}` : `x ${q}, z ${(r.z0 + r.z1) / 2}`}`);
  }
});

const corners = (v: TownCar) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => {
  const l = a * v.half, w = b * (v.kind === 'bus' ? 1.1 : 0.86);
  return [v.x + v.dx * l - v.dz * w, v.z + v.dz * l + v.dx * w];
});
/** Do the two overlap? They do unless a line along one of their sides parts them. */
const touch = (a: TownCar, b: TownCar) => [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]].every(([x, z]) => {
  const [p, q] = [a, b].map((v) => corners(v).map((c) => c[0] * x + c[1] * z));
  return Math.min(...p) < Math.max(...q) && Math.min(...q) < Math.max(...p);
});

test('the traffic runs for ten minutes without a jam or a bump', () => {
  const t = new TownTraffic(), still = t.cars.map(() => 0), gone = t.cars.map(() => 0);
  for (let i = 0; i < 30 * 600; i++) {
    const was = t.cars.map((v) => v.s);
    t.step(1 / 30);
    t.cars.forEach((v, j) => { gone[j] += (v.s - was[j] + WAY_LENGTHS[v.way]) % WAY_LENGTHS[v.way]; });
    if (i % 5) continue;
    t.cars.forEach((v, j) => {
      still[j] = v.now < 0.05 ? still[j] + 1 / 6 : 0;
      assert.ok(still[j] < 75, `a ${v.kind} is stuck at ${v.x.toFixed(0)}, ${v.z.toFixed(0)}`);
      for (let k = 0; k < j; k++) {
        const o = t.cars[k];
        if (Math.hypot(o.x - v.x, o.z - v.z) < 9 && Math.abs(trafficDrop(o.x, o.z, o.dz) - trafficDrop(v.x, v.z, v.dz)) < 3) assert.ok(!touch(v, o), `${(i / 30).toFixed(1)} s: two of them touch at ${v.x.toFixed(0)}, ${v.z.toFixed(0)}`);
      }
    });
  }
  t.cars.forEach((v, j) => assert.ok(gone[j] > 900, `${CIRCUITS[v.way].id} got only ${gone[j].toFixed(0)} m`));
});

test('drivers stop for somebody on a zebra or in the road, honk at whoever stays in the road, and drive under whoever is up on the deck', () => {
  for (const [me, passes] of [
    [{ x: 51.4, z: 132, y: 0 }, false], [{ x: 48.6, z: 45, y: 0 }, true], [{ x: 48.6, z: 45, y: -CUT.depth }, false], [{ x: SEA_ROAD.x + SIDES.right - 0.5, z: 45, y: -CUT.depth }, true],
  ] as const) {
    const t = new TownTraffic();
    let passed = 0, honks = 0;
    for (let i = 0; i < 30 * 90; i++) {
      const was = t.cars.map((c) => c.z);
      if (t.step(1 / 30, [me])) honks++;
      passed += t.cars.filter((c, k) => was[k] >= me.z && c.z < me.z && Math.abs(c.x - me.x) < 4).length;
      if (!passes && i > 60) for (const v of t.cars) for (const k of [-1, 0, 1]) assert.ok(Math.hypot(v.x + v.dx * v.half * k - me.x, v.z + v.dz * v.half * k - me.z) > 0.9, 'nobody drives over them');
    }
    assert.equal(passed > 0, passes, `${me.x}, ${me.z}, ${me.y}`);
    // At a zebra they wait their turn; in the middle of the road somebody gets the horn.
    assert.ok(honks < 60 && (me.y === 0 || passes || honks > 0), `${honks} honks`);
  }
});

test('nobody drives into Carrer de Sant Pau while it is shut', () => {
  const t = new TownTraffic(), s = SANT_PAU.street, inside = () => t.cars.filter((v) => v.x > s.x0 && v.x < s.x1 && v.z > s.z0 + 3 && v.z < s.z1).length;
  let came = 0;
  for (let i = 0; i < 30 * 200; i++) { t.step(1 / 30); came = Math.max(came, inside()); }
  assert.ok(came > 0, 'cars use the street');
  for (let i = 0; i < 30 * 60; i++) t.step(1 / 30, [], [SANT_PAU.gate]);
  assert.equal(inside(), 0);
  for (let i = 0; i < 30 * 60; i++) { t.step(1 / 30, [], [SANT_PAU.gate]); assert.equal(inside(), 0); }
  assert.ok(JUNCTIONS.length > 20 && ZEBRAS.length > 10);
});

test('whoever walks into a car is put out at its nearest side', () => {
  const v = { ...new TownTraffic().cars.find((c) => c.kind === 'car')!, x: 0, z: 0, dx: 0, dz: 1 };
  assert.equal(outOfVehicle(v, { x: 3, z: 0 }, 0.3), null);
  const side = outOfVehicle(v, { x: 0.8, z: 0.5 }, 0.3)!, nose = outOfVehicle(v, { x: 0.1, z: v.half + 0.1 }, 0.3)!;
  assert.ok(Math.abs(side.x - 1.22) < 1e-9 && side.z === 0.5);
  assert.ok(Math.abs(nose.z - v.half - 0.3) < 1e-9 && Math.abs(nose.x - 0.1) < 1e-9);
});

test('the streets hold whoever walks in them, and never throw anybody far', () => {
  for (const [inside, clamp, area] of [[inTownStreets, clampTownStreets, { x0: 39, x1: 433, z0: 103, z1: 240 }], [inEdgeStreet, clampEdgeStreet, { x0: -338, x1: -311, z0: 13, z1: 172 }]] as const) {
    for (let x = area.x0; x < area.x1; x += 0.9) for (let z = area.z0; z < area.z1; z += 0.9) {
      if (!inside(x, z)) continue;
      const c = clamp(x, z), d = clamp(c.x, c.z);
      assert.ok(Math.hypot(d.x - c.x, d.z - c.z) < 1e-6, `${x}, ${z}`);
    }
  }
});
