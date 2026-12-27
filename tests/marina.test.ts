import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BREAKWATER,
  BREAKWATER_Y,
  HARBOR,
  HARBOR_ROAD,
  HARBOR_SHOPS,
  HARBOR_STEPS,
  HARBOR_TABLES,
  HARBOR_TREES,
  TUNNEL,
  TURNAROUND,
  YARD,
  YARD_CARS,
  harborStepY,
  onHarborQuay,
  MARINA_GROUND_Y,
  MARINA_WATER_Y,
  PONTOON_Y,
  inMarinaPipica,
  marinaFloor,
  marinaSurface,
  onBreakwater,
  onPontoon,
} from '../src/scripts/walk/marinaGeom.ts';

const distToBounds = (b: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) =>
  Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

describe('Marina & Breakwater geometry and streaming bounds', () => {
  it('computes floor heights across quays, sloped pontoons, breakwater ramp, and canal bridge', () => {
    assert.equal(marinaFloor(-130, -10), MARINA_GROUND_Y);
    assert.equal(marinaFloor(-196, -15), MARINA_GROUND_Y);
    assert.equal(marinaFloor(-169, -6), MARINA_GROUND_Y); // canal footbridge
    assert.ok(marinaFloor(-169, -15) < MARINA_WATER_Y); // canal inlet off the bridge

    // Pontoon A gangway ramps smoothly from North Quay down to PONTOON_Y
    assert.equal(onPontoon(-124, -40), 'A');
    assert.equal(onPontoon(-150, -40), 'B');
    const midGangwayY = marinaFloor(-124, -20);
    assert.ok(Math.abs(midGangwayY - (MARINA_GROUND_Y + PONTOON_Y) / 2) < 1e-6);
    assert.equal(marinaFloor(-124, -46), PONTOON_Y);
    assert.equal(marinaFloor(-150, -46), PONTOON_Y);

    // Two flights of stairs with a landing lead up to the pier's walk, level from there to the lighthouse
    assert.equal(onBreakwater(-162, -100), true);
    assert.equal(marinaFloor(-196, BREAKWATER.rampZ1), MARINA_GROUND_Y);
    assert.ok(Math.abs(marinaFloor(-196, (BREAKWATER.rampZ1 + BREAKWATER.z1) / 2) - (MARINA_GROUND_Y + BREAKWATER_Y) / 2) < 1e-6);
    assert.ok(Math.abs(marinaFloor(-196, BREAKWATER.z1 + 1e-9) - BREAKWATER_Y) < 1e-6);
    assert.equal(marinaFloor(-196, -70), BREAKWATER_Y);
    // The other stairs lead down to the harbor's quay, a story below the walk
    assert.ok(Math.abs(marinaFloor(-186, HARBOR_STEPS.z0 - 1e-9) - MARINA_GROUND_Y) < 1e-6);
    assert.equal(marinaFloor(-186, -60), HARBOR.y);
    assert.ok(BREAKWATER_Y - HARBOR.y > 3.2 && HARBOR.y > MARINA_WATER_Y + 0.5);
    assert.equal(marinaFloor(-162, -100), BREAKWATER_Y);
  });

  it('fits the restaurants and shops under the walk, with their tables and trees on the quay', () => {
    HARBOR_SHOPS.forEach((s, i) => assert.ok(s.z0 < BREAKWATER.z1 && s.z1 > HARBOR.z0 && (!i || s.z0 === HARBOR_SHOPS[i - 1].z1 || (HARBOR_SHOPS[i - 1].z1 === TUNNEL.z1 && s.z0 === TUNNEL.z0)), s.name));
    assert.equal(new Set(HARBOR_SHOPS.map((s) => s.name)).size, HARBOR_SHOPS.length);
    for (const [x, z] of [...HARBOR_TABLES, ...HARBOR_TREES]) assert.ok(onHarborQuay(x, z) && z < HARBOR_STEPS.z1 - 1, `${x}, ${z}`);
    for (const [x, z] of HARBOR_TREES) for (const [tx, tz] of HARBOR_TABLES) assert.ok(Math.hypot(x - tx, z - tz) > 1.8);
  });

  it('has a street along the harbor, clear of what stands there, down to a turnaround round a tree', () => {
    const R = HARBOR_ROAD, T = TURNAROUND;
    assert.ok(R.x0 >= HARBOR.x0 && R.x1 < HARBOR.x1 && T.x - T.out > HARBOR.x0 && T.x + T.out < HARBOR.x1 && T.z - T.out > HARBOR.z0);
    for (const [x, z] of [...HARBOR_TABLES, ...HARBOR_TREES]) {
      const d = Math.hypot(x - T.x, z - T.z);
      assert.ok(d === 0 || (d > T.out + 0.2 && !(x > R.x0 - 0.6 && x < R.x1 + 0.6 && z > R.z0)), `${x}, ${z}`);
      assert.ok(z > BREAKWATER.z1 || z < TUNNEL.z0 || z > TUNNEL.z1 || x < HARBOR.x0, `${x}, ${z} stands before the tunnel`);
    }
    // The ramp starts level with the quay above and ends level with the one below.
    assert.equal(harborStepY(R.x1, -26), 0.12);
    assert.ok(Math.abs(harborStepY(R.x1, R.ramp) - HARBOR.y) < 1e-9 && harborStepY(R.x1, -30) > HARBOR.y + 0.4 && Math.abs(harborStepY(HARBOR.x0 + 1, -30) - HARBOR.y) < 1e-9);
  });

  it('has a tunnel under the walk, from the boat yard to that street', () => {
    const z = (TUNNEL.z0 + TUNNEL.z1) / 2;
    for (let x = BREAKWATER.x0; x <= BREAKWATER.x1; x += 0.5) {
      assert.equal(marinaFloor(x, z), BREAKWATER_Y);
      assert.equal(marinaFloor(x, z, BREAKWATER_Y), BREAKWATER_Y);
      assert.ok(marinaFloor(x, z, YARD.y) >= YARD.y && marinaFloor(x, z, YARD.y) <= HARBOR.y + 1e-9);
      assert.equal(marinaFloor(x, TUNNEL.z1 + 1, YARD.y), BREAKWATER_Y);
    }
    assert.ok(TUNNEL.top - HARBOR.y > 2.7 && TUNNEL.top < BREAKWATER_Y);
    for (const [x, cz] of YARD_CARS) assert.ok(x < -204 || cz - 2.1 > TUNNEL.z1 || cz + 2.1 < TUNNEL.z0, 'a parked car before the tunnel');
  });

  it('reports expected surface types and fourth pipicà bounds', () => {
    assert.equal(inMarinaPipica(-151, -9), true);
    assert.equal(inMarinaPipica(-141, -9), false);
    assert.equal(marinaSurface(-151, -9), 'sand');
    assert.equal(marinaSurface(-124, -40), 'deck');
    assert.equal(marinaSurface(-169, -6), 'deck');
    assert.equal(marinaSurface(-196, -12), 'paving');
    assert.equal(marinaSurface(-162, -100), 'paving');
    assert.equal(marinaSurface(-140, -40), 'water');
  });

  it('keeps marina beyond warm distance at spawn and unloads hill when exploring the marina', () => {
    const raw = JSON.parse(
      readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'),
    ) as { districts: { id: string; bounds: { x0: number; x1: number; z0: number; z1: number } }[] };
    const marina = raw.districts.find((d) => d.id === 'marina');
    const hill = raw.districts.find((d) => d.id === 'hill');
    assert.ok(marina && hill);

    // Start point on promenade (-22, -3.4) -> marina is > 80 m away (not warmed on load).
    assert.ok(distToBounds(marina.bounds, -22, -3.4) > 80);
    // Inside Marina (-190, -60) -> Dalt de la Vila hill is > 170 m away (unloads via Streamer).
    assert.ok(distToBounds(hill.bounds, -190, -60) > 170);
  });
});
