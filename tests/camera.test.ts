import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { followRecenterRate, easeYawToward, easeBoom, FOLLOW_RECENTER, CONTROL_EASE } from '../src/scripts/walk/camera.ts';

const deg = (d: number) => (d * Math.PI) / 180;

describe('Follow camera rules', () => {
  it('recenters at full rate when Millie runs straight away from the camera', () => {
    assert.equal(followRecenterRate(0), FOLLOW_RECENTER);
  });

  it('fades the recentering as she turns, and stops it when she runs sideways or back', () => {
    assert.ok(followRecenterRate(deg(30)) < FOLLOW_RECENTER && followRecenterRate(deg(30)) > 0);
    assert.ok(followRecenterRate(deg(60)) < followRecenterRate(deg(30)));
    for (const d of [75, 90, 135, 180, -90, -180]) assert.equal(followRecenterRate(deg(d)), 0, `${d} degrees`);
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

  it('holding a sideways key cannot spin the camera (no feedback loop)', () => {
    // Millie runs at 90 degrees to the camera while a sideways key is held: the camera stays put.
    let cam = 0;
    const dt = 1 / 60;
    for (let i = 0; i < 240; i++) {
      const heading = cam + deg(90);
      cam += Math.min(1, dt * followRecenterRate(heading - cam)) * (heading - cam);
    }
    assert.equal(cam, 0);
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
