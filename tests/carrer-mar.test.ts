import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { standing } from '../src/scripts/walk/sideWalls.ts';

interface House { x0: number; x1: number; z0: number; z1: number; floors: number; color: string; faces: string[]; instead?: House[]; front?: { face: string; sign?: string; blade?: string; top: string; windows: string } }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { districts: { id: string; blocks: House[] }[] };
// The houses between Carrer del Mar and its back streets; past x 20 they look on to Avinguda d'en Martí Pujol.
const town = layout.districts.find((d) => d.id === 'town')!.blocks.filter((b) => b.x0 >= -20 && b.x1 <= 20);
// A corner house can have two fronts; the first is the one on this street.
const houses = standing(town).filter((b) => b.front).map((b) => ({ ...b, front: [b.front!].flat()[0] }));

test('the houses on Carrer del Mar fill the ground of the blocks they stand on, with no gap or overlap', () => {
  const old = town.filter((b) => b.instead?.some((k) => k.front));
  assert.equal(old.length, 8);
  for (const b of old) {
    const row = [...b.instead!].sort((p, q) => p.z0 - q.z0);
    assert.equal(row[0].z0, b.z0);
    assert.equal(row[row.length - 1].z1, b.z1);
    for (const [i, k] of row.entries()) {
      assert.deepEqual([k.x0, k.x1], [b.x0, b.x1]);
      if (i) assert.equal(k.z0, row[i - 1].z1, `a gap or an overlap at z ${k.z0}`);
      assert.ok(k.z1 - k.z0 >= 3.9 && k.z1 - k.z0 <= 6.6, `the house at ${k.x0}, ${k.z0} is not a narrow town house`);
      assert.ok(k.faces.includes([k.front!].flat()[0].face), `the house at ${k.x0}, ${k.z0} does not face the street`);
      // The side streets keep their fronts at the corners.
      if (i === 0) assert.ok(k.faces.includes('-z'));
      if (i === row.length - 1) assert.ok(k.faces.includes('+z'));
    }
  }
});

test('no two neighbors on Carrer del Mar look the same, and every shop has a name of its own', () => {
  for (const side of [houses.filter((b) => b.x0 < 0), houses.filter((b) => b.x0 > 0)]) {
    side.sort((p, q) => p.z0 - q.z0);
    for (let i = 1; i < side.length; i++) assert.notEqual(side[i].color, side[i - 1].color);
    assert.ok(new Set(side.map((b) => b.floors)).size >= 3, 'the roofline is flat');
  }
  const names = houses.map((b) => b.front!.sign).filter(Boolean);
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.length >= houses.length - 3, 'too many shutters are down');
});
