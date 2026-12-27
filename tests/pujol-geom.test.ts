import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CUT, PUJOL, PUJOL_BENCHES, PUJOL_BINS, PUJOL_CONTAINERS, PUJOL_KIOSK, PUJOL_LANE, PUJOL_MASTS, PUJOL_PARKED, PUJOL_PATHS, PUJOL_PLANES, PUJOL_ROAD, PUJOL_SCOOTERS,
  PUJOL_SIGNALS, PUJOL_TABLES, PUJOL_WAY_SIGN, PUJOL_YOUNG, PUJOL_ZEBRAS, SHELTER, SHELTERS, SIDE_LANE, SIDE_STREETS, clampPujol, cutDrop, inCut, inPujol, onPujolRoad,
} from '../src/scripts/walk/pujolGeom.ts';
import { standing } from '../src/scripts/walk/sideWalls.ts';
import { RingTraffic, laneAt, laneDrop, LANE_LEN } from '../src/scripts/walk/pompeuTraffic.ts';

interface Rect { x0: number; x1: number; z0: number; z1: number }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { districts: { blocks: (Rect & { faces: string[]; instead?: Rect[] })[] }[] };
const blocks = layout.districts.flatMap((d) => standing(d.blocks as never[])) as (Rect & { faces: string[] })[];
const things: [string, number, number, number, number][] = [
  ...PUJOL_PLANES.map(([x, z]) => ['plane', x, z, 0.65, 0.65] as [string, number, number, number, number]),
  ...PUJOL_YOUNG.map(([x, z]) => ['young tree', x, z, 0.5, 0.5] as [string, number, number, number, number]),
  ...PUJOL_MASTS.map(([x, z]) => ['mast', x, z, 0.15, 0.15] as [string, number, number, number, number]),
  ...PUJOL_BENCHES.map(([x, z]) => ['bench', x, z, 0.35, 0.95] as [string, number, number, number, number]),
  ...PUJOL_BINS.map(([x, z]) => ['bin', x, z, 0.24, 0.24] as [string, number, number, number, number]),
  ...PUJOL_TABLES.map(([x, z]) => ['table', x, z, 0.75, 0.75] as [string, number, number, number, number]),
  ...PUJOL_SIGNALS.map(([x, z]) => ['traffic light', x, z, 0.1, 0.1] as [string, number, number, number, number]),
  ...SHELTERS.map(([x, z]) => ['shelter', x, z, SHELTER.deep / 2, SHELTER.len / 2] as [string, number, number, number, number]),
  ['kiosk', PUJOL_KIOSK.x, PUJOL_KIOSK.z, PUJOL_KIOSK.half, PUJOL_KIOSK.half * 1.5], ['sign', PUJOL_WAY_SIGN.x, PUJOL_WAY_SIGN.z, 0.1, 0.1],
];

test('no house stands in Avinguda d\'en Martí Pujol, and houses line both of its sides', () => {
  for (const b of blocks) {
    if (b.z1 <= PUJOL.z0 || b.z0 >= PUJOL.z1) continue;
    assert.ok(b.x1 <= PUJOL.x0 || b.x0 >= PUJOL.x1, `a house at ${b.x0}, ${b.z0} stands in the avenue`);
    for (const s of SIDE_STREETS) assert.ok(b.x1 <= PUJOL.x1 || b.x0 >= 70 || b.z1 <= s.z0 || b.z0 >= s.z1, `a house at ${b.x0}, ${b.z0} closes a side street`);
  }
  for (let z = PUJOL.z0 + 0.5; z < PUJOL.z1; z += 0.5) {
    if (!SIDE_STREETS.some((s) => z > s.z0 && z < s.z1)) assert.ok(blocks.some((b) => b.x0 === PUJOL.x1 && z > b.z0 - 0.01 && z < b.z1 + 0.01 && b.faces.includes('-x')), `a gap on the Barcelona side at ${z}`);
  }
});

test('what stands on the pavements is out of the road and the cut, and nothing stands in anything else', () => {
  for (const [i, [what, x, z, hx, hz]] of things.entries()) {
    assert.ok(x - hx > PUJOL.x0 && x + hx < PUJOL.x1, `${what} at ${x}, ${z} is in a house`);
    for (const sx of [-hx, hx]) for (const sz of [-hz, hz]) {
      assert.ok(!onPujolRoad(x + sx, z + sz), `${what} at ${x}, ${z} is in the road`);
      assert.ok(!inCut(x + sx, z + sz, 0.1), `${what} at ${x}, ${z} is over the cut`);
    }
    for (const [w2, x2, z2, hx2, hz2] of things.slice(i + 1)) assert.ok(Math.abs(x - x2) >= hx + hx2 || Math.abs(z - z2) >= hz + hz2, `${what} at ${x}, ${z} stands in the ${w2} at ${x2}, ${z2}`);
  }
});

test('both pavements stay wide enough to walk, and the parking keeps off the zebras', () => {
  for (const [what, x, z, hx] of things) assert.ok(x < 50 ? x - hx - PUJOL.x0 > 0.5 : PUJOL.x1 - x - hx > 1.8, `${what} at ${x}, ${z} blocks the pavement`);
  const bays: [number, number][] = [...PUJOL_PARKED.map(([, z]) => [z, 2.05] as [number, number]), ...PUJOL_CONTAINERS.map((z) => [z, 0.75] as [number, number])];
  for (const q of PUJOL_ZEBRAS) for (const [z, h] of bays) assert.ok(Math.abs(z - q) > h + 1.6, `something parked on the zebra at ${q}`);
  for (const [i, a] of PUJOL_PARKED.entries()) {
    assert.ok(Math.abs(a[0] - PUJOL_ROAD.x) - 0.86 > PUJOL_ROAD.half - PUJOL_ROAD.bay - 0.1, 'a parked car sticks out into the lane');
    for (const b of PUJOL_PARKED.slice(i + 1)) assert.ok(a[0] !== b[0] || Math.abs(a[1] - b[1]) > 4.4, 'two parked cars touch');
    if (a[0] < PUJOL_ROAD.x) for (const z of PUJOL_CONTAINERS) assert.ok(Math.abs(a[1] - z) > 2.9, 'a car stands in the containers');
  }
  assert.ok(PUJOL_SCOOTERS.length > 30);
  for (const z of PUJOL_SCOOTERS) assert.ok(z > SIDE_LANE.z0 + 0.4 && z < CUT.z1 - 2);
});

test('the cut goes down smoothly to a mouth a bus fits through, and the lanes stay inside it', () => {
  assert.equal(cutDrop(CUT.z1), 0);
  assert.equal(cutDrop(CUT.z0), CUT.depth);
  let was = 0;
  for (let z = CUT.z1; z >= CUT.z0; z -= 0.25) { const d = cutDrop(z); assert.ok(d >= was - 1e-9 && (d - was) / 0.25 < 0.17, `too steep at ${z}`); was = d; }
  assert.ok(CUT.depth - 0.8 > 2.95, 'no headroom for the bus');
  for (const [x, z] of PUJOL_LANE) if (z < CUT.z1 - 1) assert.ok(x - 1.25 > CUT.x0 && x + 1.25 < CUT.x1, `the lane scrapes a wall at ${x}, ${z}`);
  let low = 0;
  for (let s = 0; s < LANE_LEN; s += 0.5) {
    const { x, z } = laneAt(s);
    if (z < 158 && x < 57) assert.ok(onPujolRoad(x, z) || inCut(x, z) || (z <= CUT.z0 && laneDrop(x, z) === CUT.depth), `the lane leaves the road at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    low = Math.max(low, laneDrop(x, z));
  }
  assert.equal(low, CUT.depth);
});

test('drivers stop for somebody on the avenue\'s zebras, and pass under whoever stands on the deck', () => {
  const t = new RingTraffic();
  for (const [me, passes] of [[{ x: 51.4, z: 132 }, false], [{ x: 49.3, z: 50 }, true]] as const) {
    t.reset();
    let passed = 0;
    for (let i = 0; i < 60 * 55; i++) {
      const was = t.cars.map((c) => c.z);
      t.step(1 / 60, [me]);
      passed += t.cars.filter((c, k) => was[k] >= me.z && c.z < me.z && Math.abs(c.x - me.x) < 4).length;
    }
    assert.equal(passed > 0, passes, `${me.x}, ${me.z}`);
  }
});

test('Millie cannot walk down the cut, and nothing else throws her about', () => {
  for (let x = PUJOL.x0; x <= PUJOL.x1; x += 0.35) for (let z = PUJOL.z0 + 0.2; z < 155.3; z += 0.35) {
    assert.ok(inPujol(x, z));
    const c = clampPujol(x, z);
    if (!inCut(x, z)) assert.deepEqual(c, { x, z }); else { assert.ok(!inCut(c.x, c.z)); assert.ok(Math.hypot(c.x - x, c.z - z) < 4); }
  }
  // Along the houses, a step into the wall comes straight back out.
  for (let z = PUJOL.z0 + 0.6; z < 154.6; z += 0.3) { const c = clampPujol(PUJOL.x1 + 0.2, z); assert.ok(Math.hypot(c.x - PUJOL.x1 - 0.2, c.z - z) < 0.3); }
});

test('the walkers\' rounds keep out of the cut and off the road but at the zebras', () => {
  for (const path of PUJOL_PATHS) for (let i = 1; i < path.length; i++) {
    const [[ax, az], [bx, bz]] = [path[i - 1], path[i]], n = Math.ceil(Math.hypot(bx - ax, bz - az) * 4);
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
      assert.ok(!inCut(x, z, 0.3), `${x.toFixed(1)}, ${z.toFixed(1)} is in the cut`);
      assert.ok(!onPujolRoad(x, z) || PUJOL_ZEBRAS.some((q) => Math.abs(q - z) < 1.5) || z < CUT.z0, `${x.toFixed(1)}, ${z.toFixed(1)} is in the road`);
    }
  }
});
