import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { CROSSING, ROAD, ROUNDABOUT, onStreet } from '../src/scripts/walk/avenueGeom.ts';
import { RONDA_PIPICA } from '../src/scripts/walk/rondaGeom.ts';
import { SCOOTER_HIT_R, SCOOTER_LANES } from '../src/scripts/walk/rondaLogic.ts';
import {
  RONDA_APPROACH_PLANTERS,
  RONDA_PAVED_TREES,
  RONDA_SIGN,
  TARRADELLAS_BENCHES,
  TARRADELLAS_FOUNTAIN,
  TARRADELLAS_HOOPS,
  TARRADELLAS_PADS,
  TARRADELLAS_PERGOLA,
  TARRADELLAS_PICNIC_TABLES,
  TARRADELLAS_PINES,
  TARRADELLAS_PLANTERS,
  TARRADELLAS_SEAT_PINE,
  TARRADELLAS_SEAT_R,
  TARRADELLAS_TABLE,
} from '../src/scripts/walk/rondaLandmarksGeom.ts';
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

describe('Plaça del President Tarradellas pine-grove square opposite the Palau', () => {
  const approachPedPath = [[-165, 110], [-172, 122], [-194, 128], [-194, 151]] as const;
  const existingApproach: [string, number, number, number][] = [
    ...RONDA_PAVED_TREES.map(([x, z], i): [string, number, number, number] => [`tree${i}`, x, z, 0.9]),
    ...RONDA_APPROACH_PLANTERS.map(([x, z], i): [string, number, number, number] => [`planter${i}`, x, z, 2.2]),
    ['sign', RONDA_SIGN.x, RONDA_SIGN.z, 1.0],
    ['fingerpost', -165, 112.5, 0.8],
    ['deckPos', -170, 118.5, 1.4],
    ['timid', -195, 130.6, 1.8],
    ['pipicaBench', -184.25, 119.0, 1.1],
    ['benchW', -195, 118, 1.1],
    ['benchE', -157, 114, 1.1],
    ['lamp0', -120, 116, 0.8],
    ['lamp1', -143.4, 118, 0.8],
    ['lamp2', -165, 116, 0.8],
    ['lamp3', -184, 116, 0.8],
    ['lamp4', -200, 111.5, 0.8],
    ['lamp5', -165, 128, 0.8],
  ];

  it('keeps all sauló pads seaward of Avinguda d\'Alfons XIII and off roads', () => {
    for (const p of TARRADELLAS_PADS) {
      assert.ok(p.z0 > 108.5 && p.z1 < ROAD.z0 - 2.5, `pad z (${p.z0}..${p.z1}) stays on approach`);
      assert.ok(p.x0 > RONDA_PIPICA.x1 + 2 && p.x1 < -105, `pad x (${p.x0}..${p.x1}) stays clear of pipicà and fence`);
      for (const x of [p.x0, p.x1]) {
        for (const z of [p.z0, p.z1]) {
          assert.ok(!onStreet(x, z, 1.0), `pad corner (${x}, ${z}) is off street`);
        }
      }
    }
  });

  it('keeps umbrella stone pines, ring seat, table, pergola, benches, fountain and hoops clear of streets, scooter lanes, quests and existing props', () => {
    const spots: [string, number, number, number][] = [
      ...TARRADELLAS_PINES.map(([x, z], i): [string, number, number, number] => [
        `pine${i}`, x, z, i === TARRADELLAS_SEAT_PINE ? TARRADELLAS_SEAT_R + 0.1 : 0.9,
      ]),
      ['table', TARRADELLAS_TABLE.x, TARRADELLAS_TABLE.z, 1.2],
      ['fountain', TARRADELLAS_FOUNTAIN.x, TARRADELLAS_FOUNTAIN.z, 0.4],
      ...TARRADELLAS_BENCHES.map(([x, z], i): [string, number, number, number] => [`bench${i}`, x, z, 0.95]),
      ...TARRADELLAS_PICNIC_TABLES.map(([x, z], i): [string, number, number, number] => [`picnic${i}`, x, z, 1.15]),
      ...TARRADELLAS_PLANTERS.map(([x, z], i): [string, number, number, number] => [`pl${i}`, x, z, 1.75]),
      ['hoops', TARRADELLAS_HOOPS.x + ((TARRADELLAS_HOOPS.n - 1) * 0.8) / 2, TARRADELLAS_HOOPS.z, 1.4],
    ];

    for (const [name, x, z, rad] of spots) {
      assert.ok(x - rad > RONDA_PIPICA.x1 + 0.6 && x + rad < -104.8, `${name} inside approach x`);
      assert.ok(z - rad > 108.6 && z + rad < ROAD.z0 - 1.2, `${name} inside approach z`);
      assert.ok(!onStreet(x, z, 1.6), `${name} (${x},${z}) is off every street and roundabout`);
      assert.ok(Math.hypot(x - ROUNDABOUT.x, z - ROUNDABOUT.z) > ROUNDABOUT.walk + rad + 0.3, `${name} clear of roundabout walk`);
      // Stay clear of scooter lanes near the crossing (z >= 119.5).
      if (z >= 119.5) {
        for (const lane of SCOOTER_LANES) {
          assert.ok(Math.abs(x - lane) > rad + SCOOTER_HIT_R + 0.5, `${name} clear of scooter lane ${lane}`);
        }
        assert.ok(x < CROSSING.x0 - rad || x > CROSSING.x1 + rad, `${name} leaves crossing approach open`);
      }
      assert.ok(minDistToPath(x, z, approachPedPath) > rad + 0.5, `${name} clear of approach pedestrian path`);
      for (const [ex, exX, exZ, exR] of existingApproach) {
        assert.ok(Math.hypot(x - exX, z - exZ) > rad + exR - 0.15, `${name} (${x},${z}) clear of existing ${ex} (${exX},${exZ})`);
      }
    }

    // Pergola posts clear of pines and benches inside it have room to walk around.
    for (const px of [TARRADELLAS_PERGOLA.x0 + 0.14, TARRADELLAS_PERGOLA.x1 - 0.14]) {
      for (const pz of [TARRADELLAS_PERGOLA.z0 + 0.2, TARRADELLAS_PERGOLA.z1 - 0.2]) {
        assert.ok(!onStreet(px, pz, 2.0), `pergola post (${px},${pz}) off street`);
        for (const [i, [tx, tz]] of TARRADELLAS_PINES.entries()) {
          assert.ok(Math.hypot(px - tx, pz - tz) > 2.2, `pergola post clear of pine ${i}`);
        }
      }
    }

    // Pairwise spacing among new furniture (skip benches intentionally tucked inside the pergola).
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const [a, ax, az, ar] = spots[i];
        const [b, bx, bz, br] = spots[j];
        if (a.startsWith('bench') && b.startsWith('bench') && ax === bx) {
          assert.ok(Math.abs(az - bz) >= 1.4, 'paired pergola benches stay spaced');
          continue;
        }
        assert.ok(Math.hypot(ax - bx, az - bz) > ar + br + 0.35, `${a} and ${b} stay apart`);
      }
    }
  });
});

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
