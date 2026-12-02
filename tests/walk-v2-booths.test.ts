import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import { anchorsByKindV2 } from '../src/scripts/walk/v2/anchors.ts';
import { INTERACTIVE_BOOTHS, boothLayout } from '../src/scripts/walk/v2/boothLayout.ts';

describe('/walk v2 boardwalk booth layout', () => {
  const booths = anchorsByKindV2(TOWN_MAP_V2, 'booth').map((a) => ({ a, L: boothLayout(a) }));

  it('has a booth for each of the four panels that open in place', () => {
    for (const id of INTERACTIVE_BOOTHS) assert.ok(booths.some((b) => b.a.id === id), `no ${id} booth`);
  });

  it('keeps every screen and door on its own pavilion front, apart from each other', () => {
    for (const { a, L } of booths) {
      const s = L.screen;
      assert.ok(s.x - s.w / 2 > L.x0 && s.x + s.w / 2 < L.x1, `${a.id} screen overhangs its pavilion`);
      assert.ok(s.y - s.h / 2 > 0, `${a.id} screen dips below the ground`);
      assert.ok(s.z > L.z1, `${a.id} screen is behind the front face`);
      if (L.door) {
        assert.ok(L.door.x - L.door.w / 2 > L.x0 && L.door.x + L.door.w / 2 < L.x1, `${a.id} door overhangs its pavilion`);
        assert.ok(L.door.x - L.door.w / 2 > s.x + s.w / 2, `${a.id} door overlaps its screen`);
      }
    }
  });

  it('puts each use spot in front of its own booth and out of reach of the others', () => {
    const interactive = booths.filter((b) => (INTERACTIVE_BOOTHS as readonly string[]).includes(b.a.id));
    for (const { a, L } of interactive) {
      assert.ok(L.use.z > L.z1 + 0.5, `${a.id} use spot is not in front of the booth`);
      for (const o of interactive) {
        if (o.a.id === a.id) continue;
        const d = Math.hypot(L.use.x - o.L.use.x, L.use.z - o.L.use.z);
        assert.ok(d > L.use.r + o.L.use.r, `${a.id} and ${o.a.id} use spots overlap`);
      }
    }
  });
});
