import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { standing } from '../src/scripts/walk/sideWalls.ts';
import { onPompeuRoad } from '../src/scripts/walk/pompeuGeom.ts';

import { VILA_BOLLARDS, VILA_ROAD_HALF } from '../src/scripts/walk/vilaGeom.ts';
import {
  ASPHALT_X, BUS_POST, FLORIST_POTS, GREEN_POSTS, LAYRET, LAYRET_ASPHALT, LAYRET_KIOSK, LAYRET_LAMPS, LAYRET_LAMP_ARM, LAYRET_LANES, LAYRET_PATHS, LAYRET_SIGNALS, LAYRET_SIGNS,
  LAYRET_VAN, LAYRET_WIDE, LAYRET_Z, LAYRET_ZEBRA, RAINBOW,
} from '../src/scripts/walk/layretGeom.ts';

interface Block { x0: number; x1: number; z0: number; z1: number; faces: string[]; instead?: Block[]; front?: unknown }
const blocks = (JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { districts: { id: string; blocks: Block[] }[] }).districts.flatMap((d) => standing(d.blocks));
const inland = blocks.filter((b) => b.z0 === (b.x0 < ASPHALT_X - 0.5 ? LAYRET.z1 : LAYRET_WIDE.front) && b.x0 >= LAYRET.x0 && b.x1 <= LAYRET.x1).sort((a, b) => a.x0 - b.x0);

test('the inland side is one row of houses, open only at the two side streets and the kiosk\'s corner', () => {
  assert.equal(inland[0].x0, LAYRET.x0);
  for (let i = 1; i < inland.length; i++) {
    const a = inland[i - 1].x1, b = inland[i].x0;
    assert.ok(a === b || LAYRET_LANES.some((l) => l.x0 === a && l.x1 === b), `a gap from ${a} to ${b}`);
  }
  for (const b of inland) assert.ok(b.front && b.faces.includes('-z'));
  assert.ok(inland[inland.length - 1].x1 < LAYRET_KIOSK.x - LAYRET_KIOSK.half);
  // The side streets end at a house, not in the open.
  for (const l of LAYRET_LANES) assert.ok(blocks.some((b) => b.z0 === 173 && b.x0 <= l.x0 && b.x1 >= l.x1), `nothing closes the side street at ${l.x0}`);
});

/** Where the road is `x` along the street: its middle and half its width. */
const road = (x: number) => (x < ASPHALT_X ? { z: LAYRET_Z, half: VILA_ROAD_HALF } : LAYRET_WIDE);

test('two lanes a car fits in with room to spare, and pavements two people can pass on', () => {
  assert.ok(LAYRET_WIDE.half >= 3);
  assert.ok(LAYRET_WIDE.z - LAYRET_WIDE.half - LAYRET.z0 >= 2);
  assert.ok(LAYRET_WIDE.front - LAYRET_WIDE.z - LAYRET_WIDE.half >= 2);
  // The van keeps to its own lane.
  assert.ok(LAYRET_VAN.z - 0.86 > LAYRET_WIDE.z + 0.4 && LAYRET_VAN.z + 0.86 < LAYRET_WIDE.z + LAYRET_WIDE.half - 0.4);
});

test('nothing on the street stands in the road, in a house, or in the way of the walkers', () => {
  const posts: (readonly [number, number])[] = [...GREEN_POSTS, ...LAYRET_LAMPS.map(([x, z]) => [x, z] as const), BUS_POST, LAYRET_SIGNS, ...LAYRET_SIGNALS, ...FLORIST_POTS, ...VILA_BOLLARDS.filter(([x]) => x > LAYRET.x0)];
  for (const [x, z] of posts) {
    assert.ok(Math.abs(z - road(x).z) > road(x).half + 0.05 || x < 0, `${x}, ${z} is in the road`);
    assert.ok(!onPompeuRoad(x, z, 0.1), `${x}, ${z} is in the avenue`);
    for (const b of blocks) assert.ok(!(x > b.x0 - 0.1 && x < b.x1 + 0.1 && z > b.z0 - 0.1 && z < b.z1 + 0.1), `${x}, ${z} is in a house`);
    for (const p of LAYRET_PATHS) for (let i = 1; i < p.length; i++) {
      const [a, c] = [p[i - 1], p[i]], t = Math.max(0, Math.min(1, ((x - a[0]) * (c[0] - a[0]) + (z - a[1]) * (c[1] - a[1])) / ((c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2)));
      assert.ok(Math.hypot(x - a[0] - (c[0] - a[0]) * t, z - a[1] - (c[1] - a[1]) * t) > 0.45, `${x}, ${z} is in the walkers' way`);
    }
  }
  for (const [x, z, s] of LAYRET_LAMPS) assert.ok(Math.abs(z + s * LAYRET_LAMP_ARM - road(x).z) < road(x).half, `the lamp at ${x} does not hang over the road`);
});

test('the zebras and the van are on the asphalt, clear of each other, and it runs into the avenue', () => {
  const [end, start] = [LAYRET_ASPHALT[0], LAYRET_ASPHALT[LAYRET_ASPHALT.length - 1]];
  assert.ok(onPompeuRoad(end[0], end[1]));
  for (const s of [LAYRET_ZEBRA, RAINBOW]) assert.ok(s.x - s.w / 2 > start[0] && s.x + s.w / 2 < end[0]);
  for (const s of [LAYRET_ZEBRA, RAINBOW]) assert.ok(Math.abs(LAYRET_VAN.x - s.x) > 2.05 + s.w / 2);
});
