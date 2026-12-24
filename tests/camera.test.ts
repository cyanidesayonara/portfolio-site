import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { followRecenterRate, easeYawToward, nextControlYaw, easeBoom, FOLLOW_RECENTER, CONTROL_EASE } from '../src/scripts/walk/camera.ts';

const deg = (d: number) => (d * Math.PI) / 180;

describe('Follow camera rules', () => {
  it('recenters at full rate when Millie runs straight away from the camera', () => {
    assert.equal(followRecenterRate(0), FOLLOW_RECENTER);
  });

  it('keeps brief sidesteps steady at 75 degrees and beyond', () => {
    assert.ok(followRecenterRate(deg(30), 0) < FOLLOW_RECENTER && followRecenterRate(deg(30), 0) > 0);
    assert.ok(followRecenterRate(deg(60), 0) < followRecenterRate(deg(30), 0));
    for (const d of [75, 90, 135, 180, -90, -180]) assert.equal(followRecenterRate(deg(d), 0), 0, `${d} degrees`);
  });

  it('swings behind Millie when walking steadily sideways or turning back toward town', () => {
    // Brief sidestep stays put; sustained sideways walk swings behind her.
    assert.equal(followRecenterRate(deg(90), 0.1), 0);
    assert.ok(followRecenterRate(deg(90), 0.8) > 0.8, 'sideways steady walk swings behind');
    // Turning 180 degrees waits slightly longer (~0.55 s) then swings round.
    assert.equal(followRecenterRate(deg(180), 0.4), 0);
    assert.ok(followRecenterRate(deg(180), 1.1) > 1.0, 'reverse steady walk swings round');
  });

  it('treats angles the same however many turns they carry', () => {
    assert.ok(Math.abs(followRecenterRate(deg(20) + 4 * Math.PI) - followRecenterRate(deg(20))) < 1e-9);
  });

  it('eases the controls toward the camera at a bounded rate, the short way round', () => {
    const dt = 1 / 60;
    const next = easeYawToward(0, deg(90), dt);
    assert.ok(Math.abs(next - CONTROL_EASE * dt) < 1e-9);
    const wrapped = easeYawToward(deg(170), deg(-170), dt);
    assert.ok(wrapped > deg(170), 'goes on through 180 instead of back through 0');
    assert.equal(easeYawToward(0.5, 0.5 + 1e-4, dt), 0.5 + 1e-4, 'snaps once close');
  });

  it('holding a sideways key swings the camera behind Millie without curving her path (no feedback loop)', () => {
    let cam = 0;
    let ctrl = 0;
    const dt = 1 / 60;
    const heading = deg(90); // walking straight east from initial south-facing camera
    for (let i = 0; i < 180; i++) {
      const steady = (i + 1) * dt;
      const rate = followRecenterRate(heading - cam, steady);
      cam += Math.min(1, dt * rate) * (heading - cam);
      ctrl = nextControlYaw({
        controlYaw: ctrl, cameraYaw: cam, moveHeld: true,
        forwardInput: false, manualOrbit: false, snap: false, dt,
      });
    }
    assert.equal(ctrl, 0, 'control yaw stays locked while sideways key is held');
    assert.ok(cam > deg(75), `camera swings behind walking direction (got ${(cam * 180 / Math.PI).toFixed(1)} deg)`);
    // Releasing the key or pushing forward snaps control yaw to the new camera direction.
    const afterRelease = nextControlYaw({
      controlYaw: ctrl, cameraYaw: cam, moveHeld: false,
      forwardInput: false, manualOrbit: false, snap: false, dt,
    });
    assert.equal(afterRelease, cam);
  });

  it('tracks manual camera orbit immediately even while walking sideways', () => {
    const dt = 1 / 60;
    const next = nextControlYaw({
      controlYaw: 0, cameraYaw: deg(45), moveHeld: true,
      forwardInput: false, manualOrbit: true, snap: false, dt,
    });
    assert.ok(next > CONTROL_EASE * dt, 'manual orbit steers faster than passive ease');
  });

  it('eases the camera boom in and out instead of snapping when a wall comes between', () => {
    const dt = 1 / 60;
    // A wall cuts the safe length from 6.5 m to 2 m: no single frame moves the camera more than 0.4 m.
    let b = 6.5, maxStep = 0;
    for (let i = 0; i < 60; i++) { const n = easeBoom(b, 2, dt); maxStep = Math.max(maxStep, Math.abs(n - b)); b = n; }
    assert.ok(maxStep < 0.4, `step ${maxStep}`);
    assert.ok(b < 2.3, 'gets in close within a second');
    // Once clear it goes back out more slowly than it came in.
    const out1 = easeBoom(2, 6.5, dt) - 2, in1 = 6.5 - easeBoom(6.5, 2, dt);
    assert.ok(out1 < in1);
    // A lift rises quickly and settles slowly.
    assert.ok(easeBoom(0, 2, dt, true) - 0 > 2 - easeBoom(2, 0, dt, true));
  });
});
