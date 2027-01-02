import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SLINGSHOT_MAX_AIM_RAD,
  SLINGSHOT_MAX_SPEED,
  SLINGSHOT_MIN_COIL,
  SLINGSHOT_MIN_SPEED,
  SLINGSHOT_MIN_TAUT,
  SlingshotState,
  slingshotAimDir,
  slingshotBaseDir,
} from '../src/scripts/walk/leashSlingshot.ts';

describe('leash slingshot (2b)', () => {
  const pole = { x: 4, z: 0, r: 0.12 };

  it('requires sufficient coil and tautness before becoming ready', () => {
    const s = new SlingshotState();
    assert.equal(s.step({ pole, coil: SLINGSHOT_MIN_COIL - 0.2, taut: 0.8, plantHeld: true, steerX: 0, steerZ: 0, dogX: 0, dogZ: 0, blocked: false }, 0.2), null);
    assert.equal(s.ready, false);
    assert.equal(s.charging, false);

    assert.equal(s.step({ pole, coil: 1.5, taut: SLINGSHOT_MIN_TAUT - 0.1, plantHeld: true, steerX: 0, steerZ: 0, dogX: 0, dogZ: 0, blocked: false }, 0.2), null);
    assert.equal(s.ready, false);
    assert.equal(s.charging, false);
  });

  it('charges while planted around a post and launches on release', () => {
    const s = new SlingshotState();
    for (let i = 0; i < 6; i++) {
      const hit = s.step({ pole, coil: 1.8, taut: 0.85, plantHeld: true, steerX: 0, steerZ: 0, dogX: 0, dogZ: 0, blocked: false }, 0.1);
      assert.equal(hit, null);
    }
    assert.equal(s.charging, true);
    assert.ok(s.charge > 0.4 && s.charge <= 1);

    const launch = s.step({ pole, coil: 1.8, taut: 0.85, plantHeld: false, steerX: 0, steerZ: 0, dogX: 0, dogZ: 0, blocked: false }, 0.016);
    assert.ok(launch);
    assert.ok(launch.speed >= SLINGSHOT_MIN_SPEED && launch.speed <= SLINGSHOT_MAX_SPEED);
    assert.ok(launch.dx > 0.8);
    assert.ok(s.flightT > 0);
    assert.ok(s.cooldown > 0);
    assert.equal(s.charging, false);
  });

  it('does not launch if released before minimum charge or if blocked', () => {
    const s = new SlingshotState();
    s.step({ pole, coil: 1.4, taut: 0.8, plantHeld: true, steerX: 0, steerZ: 0, dogX: 0, dogZ: 0, blocked: false }, 0.05);
    assert.equal(s.step({ pole, coil: 1.4, taut: 0.8, plantHeld: false, steerX: 0, steerZ: 0, dogX: 0, dogZ: 0, blocked: false }, 0.016), null);

    // Charge fully, then become blocked (e.g., whirl started) -> cancels cleanly.
    s.step({ pole, coil: 2.0, taut: 0.9, plantHeld: true, steerX: 0, steerZ: 0, dogX: 0, dogZ: 0, blocked: false }, 0.8);
    assert.equal(s.step({ pole, coil: 2.0, taut: 0.9, plantHeld: false, steerX: 0, steerZ: 0, dogX: 0, dogZ: 0, blocked: true }, 0.016), null);
  });

  it('clamps player aim steering within +/- SLINGSHOT_MAX_AIM_RAD of the tangent', () => {
    const base = slingshotBaseDir(0, 0, 4, 0, 1.5);
    const baseA = Math.atan2(base.dz, base.dx);
    // Try steering 180 deg opposite -> should clamp to SLINGSHOT_MAX_AIM_RAD.
    const aimed = slingshotAimDir(base.dx, base.dz, -1, 0.2);
    const aimedA = Math.atan2(aimed.dz, aimed.dx);
    let diff = aimedA - baseA;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    assert.ok(Math.abs(Math.abs(diff) - SLINGSHOT_MAX_AIM_RAD) < 1e-4);
  });
});
