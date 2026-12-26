import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EGGS, blockTop, standing } from '../src/scripts/walk/sideWalls.ts';
import { KITE_HOUSE, KITE_WALLS, KITE_WALL_Z, WALL_MURALS, underMural } from '../src/scripts/walk/muralsGeom.ts';
import { UNDERPASSES } from '../src/scripts/walk/underpassGeom.ts';

const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'));

describe('the big murals', () => {
  it('each fit on one wall, below its top', () => {
    for (const m of WALL_MURALS) {
      const along = m.face[1] === 'z';
      const blocks = standing(layout.districts.find((d: any) => d.id === m.district).blocks) as any[];
      const on = blocks.find((b) => {
        const at = m.face === '+z' ? b.z1 : m.face === '-z' ? b.z0 : m.face === '+x' ? b.x1 : b.x0;
        return at === m.at && m.s0 >= (along ? b.x0 : b.z0) && m.s1 <= (along ? b.x1 : b.z1);
      });
      assert.ok(on, `${m.id} hangs in the air`);
      assert.ok(m.y1 < 0.12 + blockTop(on), `${m.id} is taller than its wall`);
      // On a street front the first balconies start at 4.2 m.
      if (on.faces.includes(m.face)) assert.ok(m.y1 < 4.1 && !on.groundFloor, `${m.id} covers a shop`);
    }
  });
  it('clear their own wall only, and no Easter egg', () => {
    const m = WALL_MURALS.find((w) => w.id === 'pier')!, mid = (m.s0 + m.s1) / 2;
    assert.ok(underMural(m.face, m.at, mid, 1, 1, 3));
    assert.ok(!underMural(m.face, m.at, mid, 1, m.y1 + 0.1, m.y1 + 2));
    assert.ok(!underMural('-z', m.at, mid, 1, 1, 3));
    assert.ok(!underMural(m.face, m.at + 1, mid, 1, 1, 3));
    for (const e of EGGS) assert.ok(!(e.face[1] === 'z' ? underMural(e.face, e.z, e.x, 1.5, 0, 6) : underMural(e.face, e.x, e.z, 1.5, 0, 6)), `egg ${e.k}`);
  });
  it('run the kite string along one unbroken wall, clear of the steps and the railway fence', () => {
    let x: number = KITE_HOUSE.x0;
    for (const w of KITE_WALLS) { assert.equal(w.x1, x); x = w.x0; assert.ok(w.h > 2.3, 'too low for the line of people'); }
    assert.ok(KITE_HOUSE.z1 < 3.8 && KITE_WALL_Z > KITE_HOUSE.z0);
    for (const u of UNDERPASSES) assert.ok(u.x + 6 < x || u.x - 6 > KITE_HOUSE.x1, u.id);
  });
});
