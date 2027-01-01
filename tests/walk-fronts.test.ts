import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRONTS, FRONT_SIZE, TRADE_FRONT, type FrontSpot } from '../src/scripts/walk/frontsGeom.ts';
import { TRADES } from '../src/scripts/walk/shopTrades.ts';
import { standing } from '../src/scripts/walk/sideWalls.ts';
import { CEMETERY } from '../src/scripts/walk/montgatSideGeom.ts';
import { POMPEU_ARMCHAIR } from '../src/scripts/walk/pompeuGeom.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/scripts/walk/data/${f}`, import.meta.url), 'utf8'));
const layout = read('seafront.json');
const spots: FrontSpot[] = read('fronts.json');
const reach = ([k, x, z, ry]: FrontSpot) => {
  const [hx, hz] = FRONT_SIZE[FRONTS[k]], turned = Math.abs(Math.sin(ry)) > 0.5, ex = turned ? hz : hx, ez = turned ? hx : hz;
  return { x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez };
};
type Box = ReturnType<typeof reach>;
const apart = (a: Box, b: Box) => a.x1 <= b.x0 + 1e-6 || a.x0 >= b.x1 - 1e-6 || a.z1 <= b.z0 + 1e-6 || a.z0 >= b.z1 - 1e-6;

describe('things left out in front of the houses', () => {
  it('stand against a wall, never inside one, in a district with blocks', () => {
    assert.ok(spots.length > 60);
    const ids = new Set(layout.districts.filter((d: { blocks: unknown[] }) => d.blocks.length).map((d: { id: string }) => d.id));
    const walls: Box[] = layout.districts.flatMap((d: { blocks: [] }) => standing(d.blocks));
    for (const s of spots) {
      assert.ok(ids.has(s[4]), s[4]);
      const b = reach(s);
      assert.ok(walls.every((w) => apart(b, w)), `${s} is inside a building`);
    }
  });
  it('do not stand in each other or in a parked scooter', () => {
    const boxes = spots.map(reach);
    boxes.forEach((b, i) => boxes.slice(i + 1).forEach((o) => assert.ok(apart(b, o))));
    for (const [, x, z] of read('clutter.json')) for (const b of boxes) assert.ok(x < b.x0 - 0.3 || x > b.x1 + 0.3 || z < b.z0 - 0.3 || z > b.z1 + 0.3, `${x},${z}`);
  });
  it('keep away from the memorial armchair and the old cemetery', () => {
    for (const [, x, z] of spots) {
      assert.ok(Math.hypot(x - POMPEU_ARMCHAIR.x, z - POMPEU_ARMCHAIR.z) > 4.5);
      assert.ok(x < CEMETERY.x0 - 4 || x > CEMETERY.x1 + 4 || z < CEMETERY.z0 - 5 || z > CEMETERY.z1 + 4);
    }
  });
  it('every trade that puts something out has a thing to put out', () => {
    for (const [trade, kind] of Object.entries(TRADE_FRONT)) { assert.ok((TRADES as readonly string[]).includes(trade)); assert.ok(FRONTS.includes(kind)); }
  });
});
