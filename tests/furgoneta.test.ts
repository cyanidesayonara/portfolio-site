import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FURGONETA_BARK_RANGE,
  FURGONETA_BOUNDS,
  FURGONETA_COOLDOWN,
  FURGONETA_SPOT,
  FURGONETA_WAKES,
  FURGONETA_WHEELS,
  createFurgonetaState,
  furgonetaEyeDir,
  stepFurgoneta,
  tryHonkFurgoneta,
} from '../src/scripts/walk/furgonetaGeom.ts';
import { RAMBLA_LAWN, lawnColumns } from '../src/scripts/walk/patiDeVelaGeom.ts';

describe('FUR-GONETA placement and clearances', () => {
  it('stands clear of the stepped Rambla dog park wall, palm pit, fountain, and north buildings', () => {
    const wallHalf = 0.13;
    for (const [x0, x1, z1] of lawnColumns(RAMBLA_LAWN)) {
      if (x1 + wallHalf <= FURGONETA_BOUNDS.x0 || x0 - wallHalf >= FURGONETA_BOUNDS.x1) continue;
      assert.ok(
        FURGONETA_BOUNDS.z0 - (z1 + wallHalf) >= 0.7,
        `van too close to Rambla dog park wall at x ${x0}..${x1}: gap ${(FURGONETA_BOUNDS.z0 - (z1 + wallHalf)).toFixed(2)} m`,
      );
    }
    // North Rambla palm pit at (228, 31), 1.5 x 1.5 m -> z 30.25..31.75
    assert.ok(30.25 - FURGONETA_BOUNDS.z1 >= 0.7, 'van clears north Rambla palm pit');
    // Rambla drinking fountain at (234, 29), radius ~0.45 m
    assert.ok(234 - 0.45 - FURGONETA_BOUNDS.x1 >= 1.5, 'van clears Rambla fountain at (234, 29)');
    // North Rambla building line at z 34
    assert.ok(34 - FURGONETA_BOUNDS.z1 >= 4.0, 'van leaves wide passage along north Rambla buildings');
  });

  it('places all four markable wheels strictly inside the solid collider box', () => {
    assert.equal(FURGONETA_WHEELS.length, 4);
    for (const w of FURGONETA_WHEELS) {
      assert.ok(w.x > FURGONETA_BOUNDS.x0 && w.x < FURGONETA_BOUNDS.x1, `wheel x ${w.x} inside collider`);
      assert.ok(w.z > FURGONETA_BOUNDS.z0 && w.z < FURGONETA_BOUNDS.z1, `wheel z ${w.z} inside collider`);
    }
    assert.ok(Math.hypot(FURGONETA_SPOT.x - 229, FURGONETA_SPOT.z - 28.6) < 1.0, 'parked near x 229, z 28.6');
  });
});

describe('FUR-GONETA behavior', () => {
  it('sleeps outside 9 m, wakes smoothly inside 9 m, and returns to sleep when dog leaves', () => {
    const st = createFurgonetaState();
    let f = stepFurgoneta(st, 0.5, 1.0, FURGONETA_WAKES + 2);
    assert.equal(f.awake, 0);
    assert.equal(f.pupilVisible, false);

    for (let i = 0; i < 10; i++) f = stepFurgoneta(st, 0.1, 2.0 + i * 0.1, 4.0);
    assert.equal(f.awake, 1);
    assert.equal(f.pupilVisible, true);

    for (let i = 0; i < 12; i++) f = stepFurgoneta(st, 0.1, 10.0 + i * 0.1, FURGONETA_WAKES + 3);
    assert.equal(f.awake, 0);
  });

  it('honks once on a nearby bark, ignores far barks, respects cooldown, and pays firstTime only once', () => {
    const st = createFurgonetaState();
    assert.deepEqual(tryHonkFurgoneta(st, 5.0, FURGONETA_BARK_RANGE + 1.5), { triggered: false, firstTime: false });
    assert.deepEqual(tryHonkFurgoneta(st, 5.0, 3.0), { triggered: true, firstTime: true });
    assert.equal(st.honks, 1);

    // Cooldown prevents immediate re-trigger
    assert.deepEqual(tryHonkFurgoneta(st, 5.0 + FURGONETA_COOLDOWN * 0.5, 2.0), { triggered: false, firstTime: false });
    // After cooldown: honks again, without re-awarding firstTime
    assert.deepEqual(tryHonkFurgoneta(st, 5.0 + FURGONETA_COOLDOWN + 0.1, 2.0), { triggered: true, firstTime: false });
    assert.equal(st.honks, 2);

    // Forced poke (tire mark) works after cooldown
    assert.deepEqual(tryHonkFurgoneta(st, 10.0, 20.0, true), { triggered: true, firstTime: false });
    assert.equal(st.honks, 3);
  });

  it('clamps pupil look direction to the front hemisphere and flashes headlamps while honking', () => {
    const behind = furgonetaEyeDir(0.5, 0.1, -5.0);
    assert.ok(behind.z > 0.3, 'pupils stay on front of eyeballs when dog is behind van');
    const len = Math.hypot(behind.x, behind.y, behind.z);
    assert.ok(Math.abs(len - 1) < 1e-6, 'eye direction is unit-length');

    const st = createFurgonetaState();
    tryHonkFurgoneta(st, 10.0, 3.0);
    const loud = stepFurgoneta(st, 0.05, 10.05, 3.0);
    assert.equal(loud.loud, true);
    assert.equal(loud.flash, true);
    assert.equal(loud.shut, 0);
  });
});
