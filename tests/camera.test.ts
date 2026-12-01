import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { followRecenterRate, easeYawToward, FOLLOW_RECENTER, CONTROL_EASE } from '../src/scripts/walk/camera.ts';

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
});
