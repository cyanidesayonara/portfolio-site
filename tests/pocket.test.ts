import test from 'node:test';
import assert from 'node:assert/strict';
import { shutIn, wayOut, type Ground } from '../src/scripts/walk/pocket.ts';

type Box = { x0: number; x1: number; z0: number; z1: number; top: number };
const world = (boxes: Box[]): Ground => ({
  floor: () => 0,
  collide: (p, r, y) => {
    for (const b of boxes) {
      if (y > b.top) continue;
      const cx = Math.max(b.x0, Math.min(b.x1, p.x)), cz = Math.max(b.z0, Math.min(b.z1, p.z));
      const d = Math.hypot(p.x - cx, p.z - cz);
      if (d < r) p.x += r - d + 0.1;
    }
  },
});
const pen = (top: number, gap = 0): Box[] => [
  { x0: -2, x1: 2, z0: -2.1, z1: -2, top }, { x0: -2, x1: 2, z0: 2, z1: 2.1, top },
  { x0: -2.1, x1: -2, z0: -2.1, z1: 2.1, top }, { x0: 2, x1: 2.1, z0: -2.1 + gap, z1: 2.1, top },
];

test('open ground is not shut in', () => assert.equal(shutIn(world([]), 0, 0, 0, 0.3), false));
test('four high fences shut her in, and the way out is outside them', () => {
  const g = world(pen(1.5));
  assert.equal(shutIn(g, 0, 0, 0, 0.3), true);
  const out = wayOut(g, 0, 0, 0, 0.3)!;
  assert.ok(Math.max(Math.abs(out.x), Math.abs(out.z)) > 2.1);
});
test('a gate or a fence low enough to jump is a way out', () => {
  assert.equal(shutIn(world(pen(1.5, 1.6)), 0, 0, 0, 0.3), false);
  assert.equal(shutIn(world(pen(0.5)), 0, 0, 0, 0.3), false);
});
