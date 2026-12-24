import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PANOT, panotGrooveDistance, panotHeight } from '../src/scripts/walk/panot.ts';

describe('panot de flor pattern', () => {
  it('places the central ring at centerRadius and keeps its hollow clear of petals', () => {
    const dOnRing = panotGrooveDistance(0.5 + PANOT.centerRadius, 0.5);
    assert.ok(dOnRing < 1e-6, `expected 0 on center ring, got ${dOnRing}`);

    // Inside the central hollow, even along a diagonal where a petal circle would cross,
    // only the central ring contributes.
    const dCenter = panotGrooveDistance(0.5, 0.5);
    assert.ok(Math.abs(dCenter - PANOT.centerRadius) < 1e-6);
    assert.ok(panotHeight(0.5, 0.5) > 0.99);
  });

  it('places four symmetric petal rings on the diagonals', () => {
    const o = PANOT.petalOffset;
    const r = PANOT.petalRadius;
    const step = r / Math.SQRT2;
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const u = 0.5 + sx * (o + step);
      const v = 0.5 + sy * (o + step);
      assert.ok(panotGrooveDistance(u, v) < 1e-6, `expected 0 on petal (${sx},${sy})`);
      assert.ok(panotHeight(u, v) < 0.5, `expected recessed groove on petal (${sx},${sy})`);
    }
  });

  it('is symmetric across both axes and diagonals', () => {
    const samples: [number, number][] = [[0.23, 0.41], [0.18, 0.77], [0.62, 0.55], [0.05, 0.5]];
    for (const [u, v] of samples) {
      const h = panotHeight(u, v);
      assert.ok(Math.abs(h - panotHeight(1 - u, v)) < 1e-6);
      assert.ok(Math.abs(h - panotHeight(u, 1 - v)) < 1e-6);
      assert.ok(Math.abs(h - panotHeight(v, u)) < 1e-6);
    }
  });

  it('cuts joints deeper than flower grooves and keeps raised corners at 1', () => {
    const joint = panotHeight(0.001, 0.5);
    const groove = panotHeight(0.5 + PANOT.centerRadius, 0.5);
    const face = panotHeight(0.12, 0.5);
    assert.ok(joint < groove, `expected joint (${joint}) < groove (${groove})`);
    assert.ok(groove < face, `expected groove (${groove}) < face (${face})`);
    assert.ok(face > 0.99);
  });
});
