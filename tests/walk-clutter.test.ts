import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { standing } from '../src/scripts/walk/sideWalls.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/scripts/walk/data/${f}`, import.meta.url), 'utf8'));
const layout = read('seafront.json');
const spots: [number, number, number, number, number, string][] = read('clutter.json');

describe('parked scooters and containers', () => {
  it('belong to a district with blocks and stand clear of every building', () => {
    assert.ok(spots.length > 40);
    const ids = new Set(layout.districts.filter((d: { blocks: unknown[] }) => d.blocks.length).map((d: { id: string }) => d.id));
    for (const [kind, x, z, ry, , id] of spots) {
      assert.ok(ids.has(id), id);
      const turned = Math.abs(Math.sin(ry)) > 0.5, a = kind ? 0.72 : 0.95, b = kind ? 0.62 : 0.34;
      const [ex, ez] = turned ? [b, a] : [a, b];
      for (const d of layout.districts) for (const q of standing(d.blocks) as { x0: number; x1: number; z0: number; z1: number }[]) {
        assert.ok(x + ex <= q.x0 || x - ex >= q.x1 || z + ez <= q.z0 || z - ez >= q.z1, `${x},${z} is inside a building`);
      }
    }
  });
  it('do not overlap', () => {
    spots.forEach((s, i) => spots.slice(i + 1).forEach((o) => assert.ok(Math.hypot(s[1] - o[1], s[2] - o[2]) > 1.4)));
  });
});
