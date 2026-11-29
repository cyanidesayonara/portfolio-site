import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sampleGaitSpeed, gaitSpeed, isLocoPose, GAIT_SAMPLE_MAX_DT, GAIT_MAX_SPEED } from '../src/scripts/walk/gaitLogic.ts';

/** Feeds a constant-velocity walk through the sampler, the way makePerson.animate does each frame. */
function measure(speed: number, dt: number, frames: number, start = 0): number {
  let v = start;
  for (let i = 0; i < frames; i++) v = sampleGaitSpeed(v, speed * dt, dt);
  return v;
}

describe('Gait speed measurement', () => {
  it('converges on the true ground speed at normal frame rates', () => {
    assert.ok(Math.abs(measure(1.5, 1 / 60, 120) - 1.5) < 1e-3);
    assert.ok(Math.abs(measure(1.5, 1 / 30, 60) - 1.5) < 1e-3);
    // A slid person (sidestep at 1.5 m/s) reads as moving within a few frames.
    assert.ok(measure(1.5, 1 / 60, 15) > 0.15);
  });

  it('measures the same speed regardless of travel direction', () => {
    // Distance is unsigned: walking toward -x must not stall the gait.
    const dt = 1 / 60;
    let vPos = 0, vNeg = 0, xPos = 0, xNeg = 0;
    for (let i = 0; i < 60; i++) {
      const nPos = xPos + 1.2 * dt, nNeg = xNeg - 1.2 * dt;
      vPos = sampleGaitSpeed(vPos, Math.abs(nPos - xPos), dt);
      vNeg = sampleGaitSpeed(vNeg, Math.abs(nNeg - xNeg), dt);
      xPos = nPos; xNeg = nNeg;
    }
    assert.equal(vPos, vNeg);
    assert.ok(vNeg > 1.1);
  });

  it('decays back to zero once the person stops', () => {
    const v = measure(0, 1 / 60, 120, 1.5);
    assert.ok(v < 0.01);
  });

  it('keeps the value when no time passed and forgets it after skipped frames', () => {
    assert.equal(sampleGaitSpeed(1.2, 0.5, 0), 1.2);
    // Animate was skipped (NPC out of view): a long gap must not read as a sprint.
    assert.equal(sampleGaitSpeed(1.2, 0.7, 0.4), 0);
    assert.equal(sampleGaitSpeed(1.2, 0.7, GAIT_SAMPLE_MAX_DT + 0.001), 0);
    // Time ran backward or was never set.
    assert.equal(sampleGaitSpeed(1.2, 0.1, -0.02), 0);
    assert.equal(sampleGaitSpeed(1.2, 0.1, Number.NaN), 0);
  });

  it('ignores teleports and invalid distances', () => {
    assert.equal(sampleGaitSpeed(1.0, (GAIT_MAX_SPEED + 0.5) * 0.016, 0.016), 1.0);
    assert.equal(sampleGaitSpeed(1.0, 30, 0.016), 1.0);
    assert.equal(sampleGaitSpeed(1.0, Number.NaN, 0.016), 1.0);
  });
});

describe('Gait speed selection', () => {
  it('whitelists the walking and standing poses', () => {
    for (const p of ['walk', 'stand', 'phone', 'selfie']) assert.equal(isLocoPose(p), true, p);
    for (const p of ['sit', 'lie', 'fish', 'ride', 'scoot', 'swim', 'whirl', 'stumble']) assert.equal(isLocoPose(p), false, p);
  });

  it('raises the reported speed to the measured one only for walking poses', () => {
    assert.equal(gaitSpeed(0, 1.5, 'walk'), 1.5);
    assert.equal(gaitSpeed(0, 1.5, 'stand'), 1.5);
    assert.equal(gaitSpeed(0, 1.5, 'ride'), 0);
    assert.equal(gaitSpeed(2, 1.5, 'swim'), 2);
  });

  it('keeps reported idle shuffles and faster reported speeds', () => {
    assert.equal(gaitSpeed(0.6, 0, 'walk'), 0.6);
    assert.equal(gaitSpeed(4, 2.5, 'walk'), 4);
  });
});
