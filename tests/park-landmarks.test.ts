import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { RONDA_BRIDGE, RONDA_PIPICA, RONDA_SKATE, RONDA_TRENCH, inRondaPark, onRondaBridge } from '../src/scripts/walk/rondaGeom.ts';
import { SCOOTER_HIT_R, SCOOTER_LANES } from '../src/scripts/walk/rondaLogic.ts';
import {
  RONDA_APPROACH_PLANTERS, RONDA_BLEACHER, RONDA_BRIDGE_BENCHES, RONDA_BRIDGE_PLANTERS, RONDA_BRIDGE_SIDES, RONDA_GANTRIES,
  RONDA_PATHS, RONDA_PLANTER, RONDA_WALL_LIGHTS,
} from '../src/scripts/walk/rondaLandmarksGeom.ts';
import { SANTPAU_PIPICA, SANTPAU_PLACETA, SANTPAU_STREET } from '../src/scripts/walk/santpauGeom.ts';
import { BOTTLE_END_Z } from '../src/scripts/walk/santpauLogic.ts';
import { SANTPAU_BOLLARDS, SANTPAU_ORANGES, SANTPAU_PERGOLA, SANTPAU_SEAT_R, SANTPAU_SEAT_TREE, SANTPAU_TABLE } from '../src/scripts/walk/santpauLandmarksGeom.ts';
import { MONTGAT_LIFEBUOYS, MONTGAT_RIPRAP, MONTGAT_RIPRAP_TOP } from '../src/scripts/walk/montgatLandmarksGeom.ts';

type R = { x0: number; x1: number; z0: number; z1: number };
const touch = (a: R, b: R) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.z0 <= b.z1 && b.z0 <= a.z1;
const seafront = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { ramps: number[] };

describe('Ronda i Parc details', () => {
  it('joins every park path to another path or the skate pad, on the lawn', () => {
    RONDA_PATHS.forEach((p, i) => {
      const others = [...RONDA_PATHS.filter((_, k) => k !== i), RONDA_SKATE];
      assert.ok(others.some((o) => touch(p, o)), `path ${i} leads somewhere`);
      for (const x of [p.x0 + 0.1, p.x1 - 0.1]) for (const z of [p.z0 + 0.1, p.z1 - 0.1]) assert.ok(inRondaPark(x, z), `path ${i} corner (${x}, ${z}) is on the lawn`);
    });
  });

  it('starts the paths at the footbridge and reaches the pipicà gate', () => {
    assert.ok(RONDA_PATHS.some((p) => p.z0 < RONDA_BRIDGE.z1 + 0.5 && p.x0 > RONDA_BRIDGE.x0 && p.x1 < RONDA_BRIDGE.x1));
    assert.ok(RONDA_PATHS.some((p) => p.x0 === RONDA_PIPICA.x1 && p.z0 <= RONDA_PIPICA.gateZ0 && p.z1 >= RONDA_PIPICA.gateZ1));
  });

  it('keeps the footbridge planters and benches out of the scooter lanes', () => {
    for (const x of RONDA_BRIDGE_SIDES) {
      for (const lane of SCOOTER_LANES) assert.ok(Math.abs(x - lane) - RONDA_PLANTER.wid / 2 > SCOOTER_HIT_R, `x ${x} clear of lane ${lane}`);
      for (const z of [...RONDA_BRIDGE_PLANTERS, ...RONDA_BRIDGE_BENCHES]) assert.ok(onRondaBridge(x, z));
    }
    const all = [...RONDA_BRIDGE_PLANTERS.map((z) => [z, RONDA_PLANTER.len / 2]), ...RONDA_BRIDGE_BENCHES.map((z) => [z, 0.92])].sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < all.length; i++) assert.ok(all[i][0] - all[i][1] >= all[i - 1][0] + all[i - 1][1], 'planters and benches do not overlap');
  });

  it('keeps gantries and wall lights off the footbridge and planters off the scooters\' run-up', () => {
    for (const { x } of RONDA_GANTRIES) assert.ok(x > RONDA_TRENCH.x0 + 2 && x < RONDA_TRENCH.x1 - 2 && (x < RONDA_BRIDGE.x0 - 4 || x > RONDA_BRIDGE.x1 + 4));
    for (const x of RONDA_WALL_LIGHTS) assert.ok(!onRondaBridge(x, 140));
    for (const [x] of RONDA_APPROACH_PLANTERS) for (const lane of SCOOTER_LANES) assert.ok(Math.abs(x - lane) > 2.1 + SCOOTER_HIT_R);
    assert.ok(RONDA_BLEACHER.x0 > RONDA_SKATE.x1, 'seating stands beside the skate pad, not on it');
  });
});

describe('Sant Pau i Prim details', () => {
  it('keeps the Placeta furniture in the square, outside the pipicà and apart', () => {
    const seat = SANTPAU_ORANGES[SANTPAU_SEAT_TREE];
    const spots: [number, number, number][] = [
      ...SANTPAU_ORANGES.map(([x, z], i): [number, number, number] => [x, z, i === SANTPAU_SEAT_TREE ? SANTPAU_SEAT_R : 0.3]),
      [SANTPAU_TABLE.x, SANTPAU_TABLE.z, 1.2],
    ];
    for (const [x, z, r] of spots) {
      assert.ok(x - r > SANTPAU_PIPICA.x1 + 1.5 && x + r < SANTPAU_PLACETA.x1 && z - r > SANTPAU_PLACETA.z0 && z + r < SANTPAU_PLACETA.z1);
    }
    assert.ok(Math.hypot(SANTPAU_TABLE.x - seat[0], SANTPAU_TABLE.z - seat[1]) > SANTPAU_SEAT_R + 1.2 + 0.9, 'room to walk between the table and the round seat');
    // The accordion player (-133, 74.6) stays in the open, with room to sit by him.
    assert.ok(SANTPAU_PERGOLA.x1 < -133 - 1.5);
    assert.ok(Math.hypot(-133 - seat[0], 74.6 - seat[1]) > SANTPAU_SEAT_R + 3);
  });

  it('stands bollards before the runoff ends and leaves the middle of both streets open', () => {
    for (const [, z] of SANTPAU_BOLLARDS) assert.ok(z < BOTTLE_END_Z - 1);
    for (const [x] of SANTPAU_BOLLARDS) assert.ok(Math.abs(x - SANTPAU_STREET.midX) > 1.5 && Math.abs(x + 167) > 1.5, `bollard ${x} clear of the walkers' line`);
  });
});

describe('Montgat end of the promenade', () => {
  it('keeps the rocks clear of ramps, showers and duckboards, and under the view of the sea', () => {
    for (const p of MONTGAT_RIPRAP) {
      for (const rx of seafront.ramps) assert.ok(rx + 1.5 < p.x0 - 1.5 || rx - 1.5 > p.x1 + 1.5, `rocks clear ramp ${rx}`);
      for (const sx of [-155.4, -123.4]) assert.ok(sx + 1 < p.x0 || sx - 1 > p.x1, `rocks clear shower ${sx}`);
      assert.ok(p.z1 < -20.1, 'rocks stand seaward of the wall');
    }
    assert.ok(MONTGAT_RIPRAP_TOP < 0.6);
    for (const [x] of MONTGAT_LIFEBUOYS) assert.ok(seafront.ramps.some((rx) => Math.abs(x - rx) > 1.8 && Math.abs(x - rx) < 3.5), 'a lifebuoy beside each ramp, not on it');
  });
});
