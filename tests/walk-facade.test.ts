import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CORNICE_OVERHANG, corniceSpan, REVEAL_DEPTH, revealQuads } from '../src/scripts/walk/facadeTrim.ts';

/*
  Guards against facade z-fighting in the shared block builder (layout.ts emitFacade):
  a top cornice may only wrap past a corner that is itself a facade, so two blocks that
  abut on the same face plane never get overlapping, coplanar cornices in different colors.
*/

type Face = '+x' | '-x' | '+z' | '-z';
interface Block { x0: number; x1: number; z0: number; z1: number; floors: number; baseY?: number; faces: Face[] }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as {
  districts: { id: string; blocks?: Block[] }[];
};

describe('facade cornice span', () => {
  it('stays flush with the face when neither end is a facade corner', () => {
    assert.deepEqual(corniceSpan(['-z'], '-z', -30, -20), [-30, -20]);
    assert.deepEqual(corniceSpan(['+x', '-x'], '+x', 10, 24), [10, 24]);
  });

  it('wraps past each end that is a facade corner', () => {
    assert.deepEqual(corniceSpan(['-z', '-x'], '-z', -30, -20), [-30 - CORNICE_OVERHANG, -20]);
    assert.deepEqual(corniceSpan(['-z', '+x'], '-z', -30, -20), [-30, -20 + CORNICE_OVERHANG]);
    assert.deepEqual(corniceSpan(['+x', '-z', '+z'], '+x', 10, 24), [10 - CORNICE_OVERHANG, 24 + CORNICE_OVERHANG]);
  });

  it('never overlaps between layout blocks that share a face plane and height', () => {
    const spans: { key: string; lo: number; hi: number; id: string }[] = [];
    for (const d of layout.districts) {
      (d.blocks ?? []).forEach((b, i) => {
        for (const f of b.faces) {
          const along = f === '+z' || f === '-z';
          const fixed = f === '+z' ? b.z1 : f === '-z' ? b.z0 : f === '+x' ? b.x1 : b.x0;
          const [lo, hi] = corniceSpan(b.faces, f, along ? b.x0 : b.z0, along ? b.x1 : b.z1);
          spans.push({ key: `${f}@${fixed}/${b.floors}/${b.baseY ?? 0}`, lo, hi, id: `${d.id} block ${i}` });
        }
      });
    }
    for (let i = 0; i < spans.length; i++) {
      for (let j = i + 1; j < spans.length; j++) {
        const a = spans[i], b = spans[j];
        if (a.key !== b.key) continue;
        const overlap = Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo);
        assert.ok(overlap <= 1e-6, `${a.id} and ${b.id} cornices overlap by ${overlap.toFixed(2)} m on ${a.key}`);
      }
    }
  });
});

describe('Window reveal geometry', () => {
  const quads = revealQuads();
  const sub = (a: number[], b: number[]) => a.map((v, i) => v - b[i]);
  const cross = (u: number[], v: number[]) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const dot = (u: number[], v: number[]) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];

  it('winds every triangle toward its normal, so no face is culled from outside', () => {
    for (const { verts: [a, b, c, e], normal } of quads) {
      for (const [p, q, r] of [[a, b, c], [a, c, e]]) {
        assert.ok(dot(cross(sub(q, p), sub(r, p)), normal) > 0, `inverted: ${JSON.stringify([p, q, r])}`);
      }
    }
  });

  it('stays between the wall and its front, and leaves the 1.1 x 2.0 m opening clear', () => {
    for (const { verts } of quads) {
      for (const [x, y, z] of verts) {
        assert.ok(z >= 0 && z <= REVEAL_DEPTH + 1e-9);
        assert.ok(Math.abs(x) >= 0.55 - 1e-9 || Math.abs(y) >= 1.0 - 1e-9, `blocks the opening at ${x}, ${y}`);
      }
    }
  });

  it('has no face against the wall (z = 0, facing in)', () => {
    assert.equal(quads.filter((q) => q.normal[2] < 0).length, 0);
    assert.equal(quads.length, 12);
  });
});
