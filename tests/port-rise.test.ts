import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  RISE, RISE_BENCHES, RISE_DECK, RISE_FLAG, RISE_H, RISE_MAST, RISE_TREES, SLOPE, STEPS, clip, inRise, riseHeight, slopeAt, slopeZ, stepX, type Pt,
} from '../src/scripts/walk/portRiseGeom.ts';

const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { districts: { landmarks: { id: string; x0: number; x1: number; z0: number; z1: number }[] }[] };
const marks = layout.districts.flatMap((d) => d.landmarks);

test('the rise by the port: a flat square on the beach side, steps toward the port, a plain slope toward the sea', () => {
  for (let z = -20.1; z > -43; z -= 0.5) for (let x = 330.5; x < STEPS.x0 - 0.6; x += 0.5) if (inRise(x, z)) assert.equal(riseHeight(x, z), 0, `${x}, ${z}`);
  assert.equal(riseHeight(350, -20), 0, 'level with the square at its foot');
  // Nothing is steeper than the steps, whichever way somebody walks.
  for (let z = -20; z > -45; z -= 0.2) for (let x = 331; x < 357.6; x += 0.2) {
    const h = riseHeight(x, z);
    assert.ok(Math.abs(riseHeight(x + 0.2, z) - h) < 0.04 && Math.abs(riseHeight(x, z - 0.2) - h) < 0.04, `${x}, ${z}`);
  }
  // Up the steps from the small square, and up the slope from the big one, to the same top.
  assert.ok(riseHeight(STEPS.x0 + 2, -40) > 0.2 && riseHeight(STEPS.x0 + 2, -40) < slopeAt(-40));
  assert.equal(riseHeight(356, -30), slopeAt(-30));
  assert.ok(Math.abs(slopeZ(slopeAt(-30)) + 30) < 1e-9 && slopeAt(SLOPE.z1) === RISE_H && stepX(STEPS.n) < 355);
  for (const [x, z] of [RISE_FLAG, RISE_MAST] as Pt[]) assert.ok(inRise(x, z) && riseHeight(x, z) > RISE_H - 0.3);
});

test('nothing on the rise stands in anything else', () => {
  const things = [...RISE_TREES, RISE_FLAG, RISE_MAST];
  things.forEach((a, i) => { for (const b of things.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.9, `${a} and ${b}`); });
  for (const [x, z] of RISE_TREES) {
    assert.ok(inRise(x, z) && x > RISE_DECK.x1 + 0.8);
    for (const [bx, bz, ry] of RISE_BENCHES) assert.ok(Math.abs((x - bx) * Math.cos(ry) - (z - bz) * Math.sin(ry)) > 1.5 || Math.abs((x - bx) * Math.sin(ry) + (z - bz) * Math.cos(ry)) > 0.6, `a bench at ${bx}, ${bz} in the tree at ${x}, ${z}`);
  }
  for (const l of marks) assert.ok(l.x0 > 358 || l.x1 < 330 || l.z1 < -46 || l.z0 > -20, `${l.id} stands in the rise`);
  assert.ok(!marks.some((l) => l.id === 'crane'));
  const area = (p: readonly Pt[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  assert.ok(Math.abs(area(clip(RISE, (x) => x - 342)) + area(clip(RISE, (x) => 342 - x)) - area(RISE)) < 1e-6);
});
