import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  MONTGAT_DECK_BENCHES,
  MONTGAT_DUNE_PLANTERS,
  MONTGAT_LIFEBUOYS,
  MONTGAT_PED_PATH,
  MONTGAT_PINES,
  MONTGAT_ROPE_RAIL,
  MONTGAT_SHOWER_SCREENS,
  MONTGAT_SIGN,
  MONTGAT_TAMARISK_PITS,
  MONTGAT_WEST_PERGOLA,
  MONTGAT_WOOD_CURB_SPANS,
} from '../src/scripts/walk/montgatLandmarksGeom.ts';

const seafront = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { ramps: number[] };

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function minDistToPath(px: number, pz: number, pts: readonly (readonly number[])[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    best = Math.min(best, distToSegment(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  }
  return best;
}

describe('Montgat coastal wood strip (Platja de la Barca Maria)', () => {
  const existingMontgat: [string, number, number, number][] = [
    ...MONTGAT_LIFEBUOYS.map(([x, z], i): [string, number, number, number] => [`buoy${i}`, x, z, 0.5]),
    ['sign', MONTGAT_SIGN.x, MONTGAT_SIGN.z, 1.0],
    ...MONTGAT_TAMARISK_PITS.map(([x, z], i): [string, number, number, number] => [`tamarisk${i}`, x, z, 0.9]),
    ['pingpong0', -142, -15, 1.5],
    ['pingpong1', -130, -15, 1.5],
    ['bikeRack', -113, -12.8, 1.6],
  ];

  it('keeps the wood curb spans clear of the outdoor gym and ping-pong tables', () => {
    for (const [x0, x1] of MONTGAT_WOOD_CURB_SPANS) {
      assert.ok(x0 < x1 && x0 >= -204 && x1 <= -92);
      // Clear of outdoor gym pad (-176..-160)
      assert.ok(x1 <= -176 || x0 >= -160, `curb span ${x0}..${x1} clears outdoor gym`);
      // Clear of ping-pong tables (-143.4..-140.6, -131.4..-128.6)
      assert.ok(x1 <= -143.6 || x0 >= -140.4, `curb span ${x0}..${x1} clears ping-pong 0`);
      assert.ok(x1 <= -131.6 || x0 >= -128.4, `curb span ${x0}..${x1} clears ping-pong 1`);
    }
  });

  it('keeps coastal pines, deck benches, rope rail, pergola and dune planters clear of ramps, gym, showers and ped path', () => {
    const items: [string, number, number, number][] = [
      ...MONTGAT_DECK_BENCHES.map(([x, z], i): [string, number, number, number] => [`deckBench${i}`, x, z, 1.35]),
      ...MONTGAT_PINES.map(([x, z], i): [string, number, number, number] => [`coastPine${i}`, x, z, 0.95]),
      ...MONTGAT_DUNE_PLANTERS.map(([x, z], i): [string, number, number, number] => [`dunePlanter${i}`, x, z, 1.35]),
    ];

    for (const [name, x, z, rad] of items) {
      assert.ok(x - rad > -203.8 && x + rad < -92.5, `${name} within Montgat stretch`);
      assert.ok(z > -19.8 && z < -3.5, `${name} stays clear of sea wall and cycle lane`);
      // Clear of beach ramps at -184, -152, -120
      for (const rx of seafront.ramps) {
        if (rx < -90 && z < -15.5) {
          assert.ok(Math.abs(x - rx) > rad + 1.6, `${name} (${x},${z}) clears ramp ${rx}`);
        }
      }
      // Clear of outdoor gym pad (-176..-160, -18.2..-12.8)
      const inGym = x + rad > -176.2 && x - rad < -159.8 && z + rad > -18.4 && z - rad < -12.6;
      assert.ok(!inGym, `${name} (${x},${z}) clears outdoor gym pad`);
      assert.ok(minDistToPath(x, z, MONTGAT_PED_PATH) > rad + 0.8, `${name} clears Montgat ped path`);
      for (const [ex, exX, exZ, exR] of existingMontgat) {
        assert.ok(Math.hypot(x - exX, z - exZ) > rad + exR - 0.15, `${name} (${x},${z}) clears existing ${ex} (${exX},${exZ})`);
      }
    }

    // Rope rail sits cleanly along the storm-rock wall between ramp -184 and ramp -152, seaward of the outdoor gym.
    assert.ok(MONTGAT_ROPE_RAIL.x0 > -184 + 3.5 && MONTGAT_ROPE_RAIL.x1 < -152 - 3.5);
    assert.ok(MONTGAT_ROPE_RAIL.z < -18.8 && MONTGAT_ROPE_RAIL.z > -20.0);

    // West pergola stays clear of the Montgat sign, pines and pedestrian path.
    assert.ok(MONTGAT_WEST_PERGOLA.x0 > -203 && MONTGAT_WEST_PERGOLA.x1 < MONTGAT_SIGN.x - 4);
    assert.ok(MONTGAT_WEST_PERGOLA.z0 > -12 && MONTGAT_WEST_PERGOLA.z1 < -6.5);

    // Shower wind-break screens sit at the exact Montgat beach showers, west of the ramps.
    for (const [sx, sz] of MONTGAT_SHOWER_SCREENS) {
      assert.ok(sz < -21 && sx < -120);
      for (const rx of seafront.ramps) assert.ok(Math.abs(sx - rx) > 2.0, `shower screen (${sx}) clears ramp ${rx}`);
    }
  });
});
