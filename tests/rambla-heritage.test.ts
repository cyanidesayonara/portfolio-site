import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PERGOLA_SIZE,
  RAMBLA_PERGOLAS,
  ROCA_I_PI,
  WEST_RAMBLA_PALMS,
} from '../src/scripts/walk/ramblaHeritageGeom.ts';

test('Monument a Roca i Pi and flanking benches stay clear of La Rambla ped lanes and terraces', () => {
  // Middle ped lane runs near z 23.57 at x -46; north ped lane runs near z 28.60.
  assert.ok(ROCA_I_PI.z - ROCA_I_PI.curbHalf - 0.24 >= 24.7, 'monument too close to middle ped lane');
  assert.ok(ROCA_I_PI.z + ROCA_I_PI.curbHalf <= 27.5, 'monument too close to north ped lane');
  // Existing Rambla terraces sit at x -62 and x -30.
  assert.ok(ROCA_I_PI.x > -58 && ROCA_I_PI.x < -34);
  for (const b of ROCA_I_PI.benches) {
    assert.ok(Math.abs(b.x - ROCA_I_PI.x) >= 3.5, 'bench too close to monument curb');
    assert.ok(b.z - 0.92 >= 24.8 && b.z + 0.92 <= 27.6, 'bench encroaches on ped lanes');
  }
});

test('West Rambla north-row palms sit cleanly between Carrer de Prim (-167) and Sant Pau (-123)', () => {
  assert.equal(WEST_RAMBLA_PALMS.length, 4);
  for (const p of WEST_RAMBLA_PALMS) {
    assert.equal(p.z, 31);
    assert.ok(p.x >= -158 && p.x <= -130, `palm at x ${p.x} too close to street mouth`);
  }
});

test('Rambla white café pergolas stay clear of south and middle ped lanes and existing kiosks/terraces', () => {
  const hd = PERGOLA_SIZE.d / 2;
  const hw = PERGOLA_SIZE.w / 2;
  const existingTerraces = [-182, -176, -108, -102, -68, -62, -30, -24, -18];
  for (const p of RAMBLA_PERGOLAS) {
    // South ped lane is ~z 18.9, middle ped lane is ~z 23.9.
    assert.ok(p.z - hd >= 20.0, `pergola at x ${p.x} too close to south ped lane`);
    assert.ok(p.z + hd <= 22.8, `pergola at x ${p.x} too close to middle ped lane`);
    // Clear of yellow kiosk at (-126, 24) and drinking fountain at (-140, 18).
    assert.ok(Math.hypot(p.x - -126, p.z - 24) >= 12);
    assert.ok(Math.hypot(p.x - -140, p.z - 18) >= 4.0);
    for (const tx of existingTerraces) {
      assert.ok(Math.abs(p.x - tx) >= hw + 2.5, `pergola at x ${p.x} too close to terrace x ${tx}`);
    }
  }
});
