import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CAT_SCREEN, CLAW, GAMES } from '../src/scripts/walk/arcadeGames.ts';

const seafront = JSON.parse(fs.readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'));
const pavilions = seafront.districts.find((d: { id: string }) => d.id === 'seafront').pavilions as { id: string; x: number; w: number }[];
const arcade = pavilions.find((p) => p.id === 'arcade')!;

test('every game at the arcade has a page to open and a picture to show', () => {
  assert.equal(new Set(GAMES.map((g) => g.id)).size, GAMES.length);
  for (const g of GAMES) {
    assert.ok(fs.existsSync(new URL(`../src/content${g.href}.md`, import.meta.url)), `${g.id}: no page at ${g.href}`);
    if (g.image) assert.ok(fs.existsSync(new URL(`../public${g.image}`, import.meta.url)), `${g.id}: no ${g.image}`);
  }
});

test('what stands at the arcade has room, and the arcade has room between its neighbors', () => {
  const things = [...GAMES.map((g) => ({ id: g.id, x: g.x, w: g.wide ? CAT_SCREEN.w + 0.5 : 1.76 })), { id: 'claw', x: CLAW.x, w: 1.3 }].sort((a, b) => a.x - b.x);
  things.forEach((t, i) => {
    assert.ok(Math.abs(t.x) + t.w / 2 < arcade.w / 2 - 0.25, `${t.id} is through the wall`);
    if (i) assert.ok(t.x - t.w / 2 - (things[i - 1].x + things[i - 1].w / 2) > 0.08, `${t.id} is in ${things[i - 1].id}`);
  });
  for (const p of pavilions) if (p !== arcade) assert.ok(Math.abs(p.x - arcade.x) > (p.w + arcade.w) / 2 + 1, `no way through between the arcade and ${p.id}`);
});
