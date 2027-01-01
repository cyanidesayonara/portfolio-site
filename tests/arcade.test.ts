import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CABINET, CAT_SCREEN, FIXTURES, footprint, GAMES, HALL, PRIZES, RESERVED } from '../src/scripts/walk/arcadeGames.ts';

const seafront = JSON.parse(fs.readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'));
const pavilions = seafront.districts.find((d: { id: string }) => d.id === 'seafront').pavilions as { id: string; x: number; w: number; z0: number; z1: number }[];
const arcade = pavilions.find((p) => p.id === 'arcade')!;

test('every game at the arcade has a page to open and a picture to show', () => {
  assert.equal(new Set(GAMES.map((g) => g.id)).size, GAMES.length);
  for (const g of GAMES) {
    assert.ok(fs.existsSync(new URL(`../src/content${g.href}.md`, import.meta.url)), `${g.id}: no page at ${g.href}`);
    if (g.image) assert.ok(fs.existsSync(new URL(`../public${g.image}`, import.meta.url)), `${g.id}: no ${g.image}`);
  }
});

test('what stands at the arcade has room, and the arcade has room between its neighbors', () => {
  const things = [...GAMES.map((g) => ({ id: g.id, x: g.x, w: g.wide ? CAT_SCREEN.w + 0.5 : CABINET })), ...RESERVED.map((x, i) => ({ id: `reserved ${i + 1}`, x, w: CABINET }))].sort((a, b) => a.x - b.x);
  things.forEach((t, i) => {
    assert.ok(Math.abs(t.x) + t.w / 2 < arcade.w / 2 - 0.25, `${t.id} is through the wall`);
    if (i) assert.ok(t.x - t.w / 2 - (things[i - 1].x + things[i - 1].w / 2) > 0.07, `${t.id} is in ${things[i - 1].id}`);
  });
  assert.ok(Math.abs(arcade.w - HALL.w) < 1e-9 && Math.abs(arcade.z1 - arcade.z0 - HALL.d) < 1e-9, 'the tent and its floor differ in size');
  for (const p of pavilions) if (p !== arcade) assert.ok(Math.abs(p.x - arcade.x) > (p.w + arcade.w) / 2 + 1, `no way through between the arcade and ${p.id}`);
});

test('the rest of the arcade stands clear of the walls, of each other and of whoever plays at the back', () => {
  const rects = [...FIXTURES.map((f) => ({ id: f.id, ...footprint(f) })), { id: 'prizes', ...PRIZES }];
  const players = [...GAMES, ...RESERVED.map((x) => ({ id: 'a game to come', x }))].map((g) => ({ id: `in front of ${g.id}`, x0: g.x - 0.9, x1: g.x + 0.9, z0: HALL.line, z1: HALL.line + 2 }));
  rects.forEach((a, i) => {
    assert.ok(a.x0 > -HALL.w / 2 + 0.05 && a.x1 < HALL.w / 2 - 0.05 && a.z1 < -0.3 && a.z0 > HALL.line, `${a.id} is through the canvas`);
    for (const b of [...rects.slice(i + 1), ...players]) assert.ok(a.x0 >= b.x1 || a.x1 <= b.x0 || a.z0 >= b.z1 || a.z1 <= b.z0, `${a.id} is in ${b.id}`);
  });
  // Room for two and a dog round every table.
  const tables = FIXTURES.filter((f) => f.table).map((f) => ({ id: f.id, ...footprint(f) }));
  for (const a of tables) for (const b of rects) if (a.id !== b.id) assert.ok(Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.z0 - b.z1, b.z0 - a.z1)) > 1.2, `no way between ${a.id} and ${b.id}`);
});

test('a way down to the beach on each side of the arcade', () => {
  const ramps = seafront.ramps as number[], x0 = arcade.x - arcade.w / 2, x1 = arcade.x + arcade.w / 2;
  for (const rx of ramps) assert.ok(rx + 1.5 < x0 || rx - 1.5 > x1, `the ramp at ${rx} is under the arcade`);
  assert.ok(ramps.some((rx) => rx < x0 && x0 - rx < 5) && ramps.some((rx) => rx > x1 && rx - x1 < 5));
});
