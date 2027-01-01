import assert from 'node:assert/strict';
import { test } from 'node:test';
import { litterSpots, manholesAlong, type LitterEnv, type LitterSpot } from '../src/scripts/walk/litterSpots.ts';
import { CIRCUITS } from '../src/scripts/walk/townRoadsGeom.ts';
import { drawWear } from '../src/scripts/walk/wear.ts';

const run = (g: Generator<void, LitterSpot[], void>) => { for (;;) { const r = g.next(); if (r.done) return r.value; } };

// One house in the middle of a square, with a step up at x 40 and a pond past z 40.
const house = { x0: 10, x1: 30, z0: 10, z1: 24 };
const env: LitterEnv = {
  bounds: { x0: 0, x1: 60, z0: 0, z1: 60 },
  paved: (_x, z) => z < 40,
  // A lawn along one side.
  hard: (x) => x > 8,
  floor: (x) => (x > 40 ? 0.5 : 0.12),
  free: (x, z, r) => !(x > house.x0 - r && x < house.x1 + r && z > house.z0 - r && z < house.z1 + r),
  walls: [house], trees: [{ x: 5, z: 30 }], manholes: [[35, 20], [35, 50]],
};

test('litter lies on paved, free and level ground of its own district', () => {
  const spots = run(litterSpots(env));
  assert.ok(spots.length > 60);
  for (const s of spots) {
    assert.ok(s.x >= 0 && s.x < 60 && s.z >= 0 && s.z < 40, `${s.kind} at ${s.x}, ${s.z}`);
    assert.equal(s.y, env.floor(s.x, s.z));
    if (!s.up) assert.ok(env.free(s.x, s.z, 0), `${s.kind} is inside the house`);
    const half = Math.min(s.w, s.h) / 2;
    if (s.kind !== 'grime' && !s.up) assert.ok(s.x - half > 40 || s.x + half <= 40.001, `${s.kind} hangs over the step`);
  }
  for (const s of spots) if (['cover', 'grate', 'manhole', 'butts'].includes(s.kind)) assert.ok(s.x > 8, `${s.kind} on the lawn`);
  assert.deepEqual(spots.filter((s) => s.kind === 'manhole').map((s) => [s.x, s.z]), [[35, 20]]);
});

test('grime runs round the whole foot of a wall, darkest against it', () => {
  const grime = run(litterSpots(env)).filter((s) => s.kind === 'grime');
  assert.ok(Math.abs(grime.reduce((l, s) => l + s.w, 0) - 2 * (20 + 14)) < 0.01);
  for (const s of grime) {
    // The picture's top is at local -z: it has to point away from the house.
    const x = s.x - Math.sin(s.ry) * 0.5, z = s.z - Math.cos(s.ry) * 0.5;
    assert.ok(env.free(x, z, 0.8), `grime at ${s.x}, ${s.z} faces the wall`);
  }
});

test('the same district always gets the same litter', () => {
  assert.deepEqual(run(litterSpots(env)), run(litterSpots(env)));
});

test('manholes follow the cars and keep their distance', () => {
  const spots = manholesAlong(CIRCUITS.flatMap((c) => c.legs));
  assert.ok(spots.length > 80);
  spots.forEach(([x, z], i) => { for (const [a, b] of spots.slice(0, i)) assert.ok(Math.hypot(a - x, b - z) > 13); });
});

test('the wear texture has something of everything and nothing too much, and tiles', () => {
  const n = 256, px = new Uint8Array(n * n * 4);
  for (const _ of drawWear(px, n));
  const mean = [0, 1, 2, 3].map((c) => { let s = 0; for (let i = c; i < px.length; i += 4) s += px[i]; return s / (n * n) / 255; });
  assert.ok(mean[0] > 0.42 && mean[0] < 0.58, `blotches ${mean[0]}`);
  for (const [c, lo, hi] of [[1, 0.03, 0.35], [2, 0.005, 0.1], [3, 0.01, 0.12]]) assert.ok(mean[c] > lo && mean[c] < hi, `channel ${c}: ${mean[c]}`);
  // Across the seam the blotches change no more than they do anywhere else.
  const step = (x0: number, x1: number) => { let s = 0; for (let y = 0; y < n; y++) s += Math.abs(px[(y * n + x0) * 4] - px[(y * n + x1) * 4]); return s / n; };
  assert.ok(step(n - 1, 0) < 2.5 * step(100, 101) + 4);
});
