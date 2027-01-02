import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GATE_TAUT,
  classifyGate,
  ropeAcrossPath,
  gateJumpY,
  gateDuckScale,
  writeRopeShadow,
  ropeShadowIndex,
} from '../src/scripts/walk/leashGate.ts';

function straightRope(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, n = 6): Float32Array {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    a[i * 3] = x0 + (x1 - x0) * t;
    a[i * 3 + 1] = y0 + (y1 - y0) * t;
    a[i * 3 + 2] = z0 + (z1 - z0) * t;
  }
  return a;
}

describe('leash gate (2a)', () => {
  it('classifies skater height bands into ignore, jump, stop, and duck', () => {
    assert.equal(classifyGate('skater', 0.08), 'ignore');
    assert.equal(classifyGate('skater', 0.55), 'jump');
    assert.equal(classifyGate('skater', 0.90), 'stop');
    assert.equal(classifyGate('skater', 1.20), 'duck');
  });

  it('classifies blader, scooter, and bike height bands', () => {
    assert.equal(classifyGate('blader', 0.50), 'jump');
    assert.equal(classifyGate('blader', 0.80), 'stop');
    assert.equal(classifyGate('blader', 1.10), 'duck');

    assert.equal(classifyGate('scooter', 0.40), 'jump');
    assert.equal(classifyGate('scooter', 0.70), 'stop');
    assert.equal(classifyGate('scooter', 1.30), 'duck');

    assert.equal(classifyGate('bike', 0.25), 'jump');
    assert.equal(classifyGate('bike', 0.60), 'stop');
    assert.equal(classifyGate('bike', 1.30), 'duck');
  });

  it('ignores slack or off-leash ropes', () => {
    const rope = straightRope(3, 0.5, -2, 3, 0.9, 2);
    assert.equal(ropeAcrossPath(rope, 6, GATE_TAUT - 0.05, false, 0, 0, 1, 0, 0, 5), null);
    assert.equal(ropeAcrossPath(rope, 6, 0.95, true, 0, 0, 1, 0, 0, 5), null);
  });

  it('measures forward distance and interpolated rope height at the crossing', () => {
    // Rope from z=-2 (y=0.4) to z=2 (y=1.2) at x=3. Crossing at z=0 should be y=0.8.
    const rope = straightRope(3, 0.4, -2, 3, 1.2, 2);
    const hit = ropeAcrossPath(rope, 6, 0.9, false, 0, 0, 1, 0, 0.1, 5);
    assert.ok(hit);
    assert.ok(Math.abs(hit.dist - 3) < 1e-4);
    assert.ok(Math.abs(hit.height - 0.7) < 1e-4);
    assert.ok(Math.abs(hit.x - 3) < 1e-4);
    assert.ok(Math.abs(hit.z) < 1e-4);
  });

  it('returns null when the rope is behind the rider or out of range', () => {
    const behind = straightRope(-2, 0.6, -2, -2, 0.6, 2);
    assert.equal(ropeAcrossPath(behind, 6, 0.9, false, 0, 0, 1, 0, 0, 5), null);

    const far = straightRope(8, 0.6, -2, 8, 0.6, 2);
    assert.equal(ropeAcrossPath(far, 6, 0.9, false, 0, 0, 1, 0, 0, 5), null);

    const offside = straightRope(3, 0.6, 2, 3, 0.6, 5);
    assert.equal(ropeAcrossPath(offside, 6, 0.9, false, 0, 0, 1, 0, 0, 5), null);
  });

  it('computes smooth jump arcs, duck scales, and ground shadow ribbons', () => {
    assert.equal(gateJumpY(0, 0.8), 0);
    assert.ok(Math.abs(gateJumpY(0.5, 0.8) - 0.8) < 1e-6);
    assert.equal(gateJumpY(1, 0.8), 0);

    assert.equal(gateDuckScale(0), 1);
    assert.ok(Math.abs(gateDuckScale(0.5) - 0.68) < 1e-6);
    assert.equal(gateDuckScale(1), 1);

    const center = straightRope(0, 1.0, 0, 4, 1.0, 0, 4);
    const tops = new Float32Array([0.1, 0.1, 0.1, 0.1]);
    const out = new Float32Array(4 * 6);
    writeRopeShadow(center, tops, 4, 0.05, out);
    assert.ok(Math.abs(out[1] - 0.116) < 1e-5);
    assert.ok(Math.abs(out[2] - (-0.05)) < 1e-5);
    assert.ok(Math.abs(out[5] - 0.05) < 1e-5);
    assert.equal(ropeShadowIndex(4).length, 18);
  });
});
