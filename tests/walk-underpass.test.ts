import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UNDERPASSES, UNDERPASS_FLOOR, inUnderpass, pavedSpans, underpassAt, underpassFloor } from '../src/scripts/walk/underpassGeom.ts';
import { BEACH_BAY, RAMBLA_HOLE } from '../src/scripts/walk/seaRoadGeom.ts';

const G = 0.12;
/** Walk along the middle from one end to the other, as a pair of feet would. */
const walk = (x: number, from: number, to: number) => {
  let y = G, steepest = 0;
  for (let z = from; Math.abs(z - to) > 0.01; z += Math.sign(to - from) * 0.05) {
    const next = underpassFloor(x, z, y, G) ?? G;
    steepest = Math.max(steepest, Math.abs(next - y));
    y = next;
  }
  return { y, steepest };
};

describe('the underpasses', () => {
  it('lead down and up again without a drop, both ways', () => {
    for (const u of UNDERPASSES) for (const [a, b] of [[24, -14], [-14, 24]]) {
      const w = walk(u.x, a, b);
      assert.ok(w.steepest < 0.1, `${u.id}: a step of ${w.steepest}`);
      assert.equal(w.y, G, `${u.id} ends below ground`);
    }
  });

  it('leave the ground above them whole', () => {
    const u = UNDERPASSES.find((p) => p.road)!;
    for (let z = u.sea0 + 0.1; z < u.rambla1; z += 0.5) {
      assert.equal(underpassFloor(u.x, z, G, G), undefined);
      assert.equal(underpassFloor(u.x, z, UNDERPASS_FLOOR, G), UNDERPASS_FLOOR);
      assert.equal(inUnderpass(u.x, z, G), undefined);
    }
  });

  it('keep clear of houses, and of each other', () => {
    const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'));
    const blocks: { x0: number; x1: number; z0: number; z1: number }[] = layout.districts.flatMap((d: { blocks: unknown[] }) => d.blocks);
    for (const u of UNDERPASSES) {
      for (const b of blocks) assert.ok(b.x1 <= u.x - u.seaHalf || b.x0 >= u.x + u.seaHalf || b.z1 <= u.sea1 || b.z0 >= u.sea0, `${u.id} comes up inside a house`);
      for (const v of UNDERPASSES) if (v !== u) assert.ok(Math.abs(u.x - v.x) > 10);
    }
  });

  it('pave everything except the open steps', () => {
    for (const [z0, z1] of [[14, 22], [-4, 4], [-10, -4]]) {
      const spans = pavedSpans(-204, 258, z0, z1);
      for (let x = -203.9; x < 258; x += 0.37) {
        const z = (z0 + z1) / 2, open = (!!underpassAt(x, z) && underpassFloor(x, z, G, G) !== undefined) || [BEACH_BAY, RAMBLA_HOLE].some((h) => x > h.x0 && x < h.x1 && z1 > h.z0 && z0 < h.z1);
        assert.equal(spans.some(([a, b]) => x > a && x < b), !open, `x ${x}, z ${z}`);
      }
    }
  });
});
