import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildSurface, reach2, type Prim, type Surface } from '../src/scripts/walk/bodyMesh.ts';
import { JOINTS, PARTS, PART_SURFACE, humanBody, packFace, type BodySpec } from '../src/scripts/walk/humans.ts';

/** Enclosed volume: positive when the faces look outward. */
function volume(s: Surface) {
  const p = s.position;
  let v = 0;
  for (let i = 0; i < s.index.length; i += 3) {
    const [a, b, c] = [s.index[i] * 3, s.index[i + 1] * 3, s.index[i + 2] * 3];
    v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return v / 6;
}
const weightsAddUp = (s: Surface) => {
  for (let i = 0; i < s.skinWeight.length; i += 4) {
    const w = s.skinWeight[i] + s.skinWeight[i + 1] + s.skinWeight[i + 2] + s.skinWeight[i + 3];
    if (Math.abs(w - 1) > 1e-4) return false;
  }
  return true;
};

describe('bodies from capsules', () => {
  const ball: Prim[] = [{ bone: 0, a: [0, 0, 0], b: [0, 0, 0], ra: 0.1, rb: 0.1, k: 0.01, sz: 1 }];
  it('closes a ball at the right size, facing out', () => {
    const s = buildSurface(ball, { step: 0.012 });
    const want = (4 / 3) * Math.PI * 0.001;
    assert.ok(Math.abs(volume(s) - want) < want * 0.06, `volume ${volume(s)} for ${want}`);
    assert.ok(weightsAddUp(s));
  });
  it('bends a limb to reach its target', () => {
    const r = reach2(0.3, 0.25, 0.2, -0.4, 1);
    assert.ok(Math.abs(Math.cos(r.first) * 0.3 + Math.cos(r.second) * 0.25 - 0.2) < 1e-6);
    assert.ok(Math.abs(Math.sin(r.first) * 0.3 + Math.sin(r.second) * 0.25 + 0.4) < 1e-6);
  });
});

describe('people', () => {
  const specs: BodySpec[] = [
    { build: 'f', shorts: false, longSleeves: true, hair: 'ponytail' },
    { build: 'm', shorts: true, longSleeves: false, hair: 'short' },
    { build: 'k', shorts: true, longSleeves: false, hair: 'long' },
  ];
  for (const spec of specs) it(`builds a sound body (${spec.build}, ${spec.hair})`, () => {
    const b = humanBody(spec, false), joints = Object.keys(JOINTS).length, n = b.position.length / 3;
    assert.ok(volume(b) > 0);
    assert.ok(weightsAddUp(b));
    assert.equal(b.part.length, n);
    assert.ok(b.position.every(Number.isFinite) && b.normal.every(Number.isFinite));
    assert.ok(b.skinIndex.every((j) => j < joints));
    assert.ok(b.index.every((i) => i < n));
    assert.ok(b.part.every((p) => PART_SURFACE[p] !== undefined));
    let lo = 9, hi = -9;
    for (let i = 1; i < b.position.length; i += 3) { lo = Math.min(lo, b.position[i]); hi = Math.max(hi, b.position[i]); }
    assert.ok(Math.abs(lo) < 0.012, `feet at ${lo}`);
    assert.ok(hi > 1.9 && hi < 2, `head at ${hi}`);
    for (const p of [PARTS.skin, PARTS.top, PARTS.trousers, PARTS.hair, PARTS.shoe, PARTS.sole]) assert.ok(b.part.includes(p), `part ${p}`);
  });
  it('packs a face into a number a float holds exactly', () => {
    const codes = [packFace(0xffffff, 4, 'k', true), packFace(0, 0, 'f', false), packFace(0x6b4026, 2, 'm', false)];
    for (const c of codes) { assert.equal(Math.fround(c), c); assert.ok(c >= 1); }
    assert.equal(new Set(codes).size, 3);
  });
  it('shapes each build and outfit once', () => assert.equal(humanBody(specs[0], false), humanBody({ ...specs[0] }, false)));
});
