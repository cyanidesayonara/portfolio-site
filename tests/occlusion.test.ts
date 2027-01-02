import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INSET, Occlusion, lineMeets, occludersFor } from '../src/scripts/walk/occlusion.ts';

const block = (x0: number, x1: number, z0: number, z1: number, y1 = 16, district = 'town', y0 = 0) => ({ x0, x1, z0, z1, y0, y1, district });
/** Middle first, then the eight corners, as detailCull.ts passes them. */
function box(x: number, y: number, z: number, h = 1) {
  const c = [x, y, z];
  for (let i = 0; i < 8; i++) c.push(x + (i & 1 ? h : -h), y + (i & 2 ? h : -h), z + (i & 4 ? h : -h));
  return c;
}
const eye = { x: 0, y: 3, z: 0 }, all = () => true;
const look = (blocks: ReturnType<typeof block>[], keepClear: typeof eye | null = null, shown: (d: string) => boolean = all) => {
  const o = new Occlusion(occludersFor(blocks));
  o.aim(eye, keepClear, shown);
  return o;
};

describe('what the blocks hide', () => {
  it('hides what is wholly behind a block, and nothing that shows past or over it', () => {
    const o = look([block(-10, 10, 20, 30)]);
    assert.ok(o.hides(box(0, 1, 50)));
    assert.ok(!o.hides(box(0, 1, 10)), 'in front');
    assert.ok(!o.hides(box(40, 1, 50)), 'beside');
    assert.ok(!o.hides(box(24, 1, 52, 3)), 'half out from behind the corner');
    assert.ok(!o.hides(box(0, 60, 50)), 'above the roof');
  });

  it('joins blocks that touch, up to the lower roof, but not across a street', () => {
    const wide = box(0, 6, 50, 5);
    assert.ok(look([block(-20, 0, 20, 30), block(0, 20, 20, 30, 13)]).hides(wide));
    assert.ok(!look([block(-20, -2, 20, 30), block(2, 20, 20, 30)]).hides(wide));
    const joined = occludersFor([block(-20, 0, 20, 30), block(0, 20, 20, 30, 13)]).find((q) => q.x0 < -10 && q.x1 > 10)!;
    assert.equal(joined.y1, 13 - INSET);
  });

  it('ignores blocks that may be see-through or are not on screen', () => {
    const b = [block(-10, 10, 20, 30)], thing = box(0, 1, 50);
    assert.ok(!look(b, { x: 0, y: 1, z: 40 }).hides(thing), 'the camera looks through it at Millie');
    assert.ok(!look([block(-10, 10, 3, 30)]).hides(thing), 'right against the camera');
    assert.ok(!look(b, null, () => false).hides(thing), 'its district is hidden');
    const o = look(b);
    o.off();
    assert.ok(!o.hides(thing));
  });

  it('never calls a point hidden that a line of sight reaches', () => {
    let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 40; n++) {
      const blocks = Array.from({ length: 6 }, () => { const x = r() * 120 - 60, z = 12 + r() * 60; return block(x, x + 8 + r() * 20, z, z + 8 + r() * 12, 8 + r() * 14); });
      const o = look(blocks);
      for (let k = 0; k < 60; k++) {
        const h = 0.5 + r() * 4, c = [r() * 160 - 80, r() * 14, 20 + r() * 90];
        if (!o.hides(box(c[0], c[1], c[2], h))) continue;
        for (let q = 0; q < 20; q++) {
          const p = c.map((v) => v + (r() * 2 - 1) * h);
          assert.ok(blocks.some((b) => lineMeets({ ...b, districts: [] }, eye.x, eye.y, eye.z, p[0], p[1], p[2])));
        }
      }
    }
  });

  it('skips occluders outside the view frustum when one is given', () => {
    const o = new Occlusion(occludersFor([block(-10, 10, 20, 30)]));
    const rejectsAll = { intersectsBox: () => false };
    const acceptsAll = { intersectsBox: () => true };
    o.aim(eye, null, all, rejectsAll);
    assert.ok(!o.hides(box(0, 1, 50)));
    o.aim(eye, null, all, acceptsAll);
    assert.ok(o.hides(box(0, 1, 50)));
  });
});
