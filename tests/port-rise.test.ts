import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  RISE, RISE_BENCH, RISE_BENCHES, RISE_DECK, RISE_FLAG, RISE_H, RISE_MAST, RISE_TREES, SLOPE, SPIT, STEPS, SAND_END, clip, inRise, riseEdge, riseHeight, slopeAt, slopeZ, spitAt, stepX, type Pt,
} from '../src/scripts/walk/portRiseGeom.ts';
import { BREAKWATER, YARD, YARD_BOATS, YARD_CARS, inYard, marinaFloor, onBreakwater, onMarinaQuay } from '../src/scripts/walk/marinaGeom.ts';
import { MARINA_DX } from '../src/scripts/walk/marinaOffset.ts';

const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { districts: { landmarks: { id: string; x0: number; x1: number; z0: number; z1: number }[] }[] };
const marks = layout.districts.flatMap((d) => d.landmarks);

test('the rise by the port: a flat square on the beach side, steps toward the port, a plain slope toward the sea', () => {
  for (let z = -20.1; z > -43; z -= 0.5) for (let x = 410.5; x < STEPS.x0 - 0.6; x += 0.5) if (inRise(x, z)) assert.equal(riseHeight(x, z), 0, `${x}, ${z}`);
  assert.equal(riseHeight(430, -20), 0, 'level with the square at its foot');
  // Nothing is steeper than the steps, whichever way somebody walks.
  for (let z = -20; z > -45; z -= 0.2) for (let x = 411; x < 437.6; x += 0.2) {
    const h = riseHeight(x, z);
    assert.ok(Math.abs(riseHeight(x + 0.2, z) - h) < 0.04 && Math.abs(riseHeight(x, z - 0.2) - h) < 0.04, `${x}, ${z}`);
  }
  // Up the steps from the small square, and up the slope from the big one, to the same top.
  assert.ok(riseHeight(STEPS.x0 + 2, -40) > 0.2 && riseHeight(STEPS.x0 + 2, -40) < slopeAt(-40));
  assert.equal(riseHeight(436, -30), slopeAt(-30));
  assert.ok(Math.abs(slopeZ(slopeAt(-30)) + 30) < 1e-9 && slopeAt(SLOPE.z1) === RISE_H && stepX(STEPS.n) < 435);
  for (const [x, z] of [RISE_FLAG, RISE_MAST] as Pt[]) assert.ok(inRise(x, z) && riseHeight(x, z) > RISE_H - 0.3);
});

test('nothing on the rise stands in anything else', () => {
  const things = [...RISE_TREES, RISE_FLAG, RISE_MAST];
  things.forEach((a, i) => { for (const b of things.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.9, `${a} and ${b}`); });
  for (const [x, z] of RISE_TREES) {
    assert.ok(inRise(x, z) && x > RISE_DECK.x1 + 0.8);
    for (const [bx, bz, ry] of RISE_BENCHES) assert.ok(Math.abs((x - bx) * Math.cos(ry) - (z - bz) * Math.sin(ry)) > 1.5 || Math.abs((x - bx) * Math.sin(ry) + (z - bz) * Math.cos(ry)) > 0.6, `a bench at ${bx}, ${bz} in the tree at ${x}, ${z}`);
  }
  for (const l of marks) assert.ok(l.x0 > 438 || l.x1 < 410 || l.z1 < -46 || l.z0 > -20, `${l.id} stands in the rise`);
  assert.ok(!marks.some((l) => l.id === 'crane'));
  const area = (p: readonly Pt[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  assert.ok(Math.abs(area(clip(RISE, (x) => x - 422)) + area(clip(RISE, (x) => 422 - x)) - area(RISE)) < 1e-6);
});

test('every bench faces the sea, on the square or on the slope but never on the steps', () => {
  for (const [x, z, ry] of RISE_BENCHES) {
    assert.ok(Math.abs(ry) < 0.3);
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      const a = (s * RISE_BENCH.len) / 2, b = (e * RISE_BENCH.deep) / 2, px = x + a * Math.cos(ry) + b * Math.sin(ry), pz = z - a * Math.sin(ry) + b * Math.cos(ry);
      assert.ok(inRise(px, pz) && px > RISE_DECK.x1, `${px}, ${pz}`);
      assert.ok(px < STEPS.x0 - 0.6 ? riseHeight(px, pz) === 0 : riseHeight(px, pz) === slopeAt(pz) && riseHeight(px - 0.8, pz) === slopeAt(pz), `${px}, ${pz} is on the steps`);
    }
  }
});

test('a spit of rocks ends the beach, and the sand stops under it', () => {
  for (let z = SPIT.a[1]; z > SPIT.b[1]; z -= 0.5) {
    const { x, w } = spitAt(z);
    assert.ok(w >= SPIT.w[0] && w <= SPIT.w[1] && x - w > 402);
    // Rocks from the beach's side to the square's edge, or past the end of the sand.
    if (z < -44) assert.ok(z < -60 || x + w > SAND_END - 1.6, `${z}`); else assert.ok(x + w > riseEdge(z) - 0.8 || z > -38, `${z}`);
  }
});

test('the boat yard: a sudden drop between the rise and the pier, with room for what stands in it', () => {
  assert.equal(YARD.x0 + MARINA_DX, 438);
  assert.equal(BREAKWATER.x0, YARD.x1);
  assert.ok(RISE_H + 0.12 - YARD.y > 3, 'a story down from the top of the rise');
  assert.equal(marinaFloor(-207, -40), YARD.y);
  assert.ok(!onMarinaQuay(-207, -40) && !onBreakwater(-207, -40) && onBreakwater(-196, -40));
  const spots = [
    ...YARD_BOATS.map(([x, z]) => ({ x0: x - 2.9, x1: x + 3.8, z0: z - 1.1, z1: z + 1.1 })),
    ...YARD_CARS.map(([x, z]) => ({ x0: x - 0.86, x1: x + 0.86, z0: z - 2.05, z1: z + 2.05 })),
  ];
  spots.forEach((a, i) => {
    assert.ok(inYard(a.x0, a.z0) && inYard(a.x1, a.z1), JSON.stringify(a));
    for (const b of spots.slice(i + 1)) assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0, `${JSON.stringify(a)} and ${JSON.stringify(b)}`);
  });
});
