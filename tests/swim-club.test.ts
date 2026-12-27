import assert from 'node:assert/strict';
import test from 'node:test';
import { RAMBLA_HOLE } from '../src/scripts/walk/seaRoadGeom.ts';
import {
  BEACH_BOATS,
  BOAT_SLIPWAY,
  CLUB_PALMS,
  ESTACIO_EXTRAS,
  MARISTANY_WEST_BOLLARDS,
  SWIM_CLUB,
  onBoatSlipway,
} from '../src/scripts/walk/swimClubGeom.ts';

test('Club Natació del Mar stays on the boardwalk and clear of the x 64 ramp and ped diagonal', () => {
  // Clear of the ramps down to the sand on either side, and of the walkers on the promenade.
  for (const x of [16.5, 38.5]) assert.ok(x < SWIM_CLUB.x0 - 1 || x > SWIM_CLUB.x1 + 1, `the ramp at ${x}`);
  assert.ok(SWIM_CLUB.z0 >= -19.6 && SWIM_CLUB.z1 <= -11.5);
  // The pool lies on the Montgat side, clear of the hall.
  assert.ok(SWIM_CLUB.pool.x0 > SWIM_CLUB.x0 && SWIM_CLUB.pool.x1 < SWIM_CLUB.hallX0);
  assert.ok(SWIM_CLUB.pool.z0 > SWIM_CLUB.z0 && SWIM_CLUB.pool.z1 < SWIM_CLUB.z1);
});

test('Patí de Vela beach boat yard and slipway stay clear of pipicà, the x 112 ramp and shoreline', () => {
  assert.ok(BOAT_SLIPWAY.x0 > 80 && BOAT_SLIPWAY.x1 < 110);
  assert.equal(onBoatSlipway(95.0, -30.0), true);
  assert.equal(onBoatSlipway(82.0, -30.0), false);
  for (const b of BEACH_BOATS) {
    // Clear of beach pipicà and the x 112 ramp/duckboard.
    assert.ok(b.x >= 82.0 && b.x <= 108.5, `boat at x ${b.x} outside yard bounds`);
    assert.ok(b.z <= -24.5 && b.z >= -36.0, `boat at z ${b.z} outside dry sand yard`);
    // Clear of the wooden boat-launch slipway.
    const halfW = b.kind === 'pati' ? 0.95 : 0.45;
    assert.ok(
      b.x + halfW < BOAT_SLIPWAY.x0 || b.x - halfW > BOAT_SLIPWAY.x1,
      `boat at x ${b.x} overlaps boat slipway`,
    );
  }
});

test('Club palms, Eduard Maristany bollards and Estació extras stay clear of pedestrian lanes', () => {
  for (const cp of CLUB_PALMS) {
    assert.ok(cp.x > SWIM_CLUB.x1 + 2 && cp.x < 100);
    assert.ok(cp.z <= -17.5 && cp.z >= -19.2);
  }
  assert.equal(MARISTANY_WEST_BOLLARDS.length, 3);
  for (const bp of MARISTANY_WEST_BOLLARDS) {
    assert.ok(bp.z > -1.8 && bp.z < 3.05);
  }
  // The totem, the hoops and the gate stand between the hole over the road to the beach and the station.
  const E = ESTACIO_EXTRAS;
  for (const x of [E.totem.x - 0.34, E.totem.x + 0.34, E.hoops.x - 0.4, E.hoops.x + 0.4, E.gate.x0, E.gate.x1]) assert.ok(x > RAMBLA_HOLE.x1 + 0.3 && x < 57.75, `x ${x}`);
  assert.ok(E.totem.z - E.gate.z > 2.4 && E.hoops.z[0] - E.gate.z > 1);
  for (const p of E.planters) assert.ok(p.z - 0.5 > 24.5 && p.z + 0.5 < 27);
});
