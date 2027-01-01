import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildSurface, reach2, type Prim, type Surface } from '../src/scripts/walk/bodyMesh.ts';
import { loadTestPeople } from './people.ts';
import { BIND_ARM, SHOULDER, JOINTS, PARTS, PART_SURFACE, humanBody, packFace, type BodySpec } from '../src/scripts/walk/humans.ts';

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

loadTestPeople();

describe('people', () => {
  const specs: BodySpec[] = [
    { build: 'f', shorts: false, longSleeves: true, hair: 'ponytail' },
    { build: 'm', shorts: true, longSleeves: false, hair: 'short' },
    { build: 'k', shorts: true, longSleeves: false, hair: 'long' },
  ];
  for (const spec of specs) it(`builds a sound body (${spec.build}, ${spec.hair})`, () => {
    const b = humanBody(spec, false), joints = new Set<number>(Object.values(JOINTS)), n = b.position.length / 3;
    assert.ok(volume(b) > 0);
    assert.ok(weightsAddUp(b));
    assert.equal(b.part.length, n);
    assert.ok(b.position.every(Number.isFinite) && b.normal.every(Number.isFinite));
    assert.ok(b.skinIndex.every((j) => joints.has(j)));
    assert.ok(b.index.every((i) => i < n));
    assert.ok(b.part.every((p) => PART_SURFACE[p] !== undefined));
    let lo = 9, hi = -9;
    for (let i = 1; i < b.position.length; i += 3) { lo = Math.min(lo, b.position[i]); hi = Math.max(hi, b.position[i]); }
    assert.ok(Math.abs(lo) < 0.012, `feet at ${lo}`);
    assert.ok(hi > 1.9 && hi < 2, `head at ${hi}`);
    for (const p of [PARTS.skin, PARTS.top, PARTS.trousers, PARTS.hair, PARTS.shoe, PARTS.sole]) assert.ok(b.part.includes(p), `part ${p}`);
  });
  it('keeps swimwear off the arms', () => {
    const b = humanBody({ build: 'f', shorts: true, longSleeves: false, hair: 'bald', swim: 'one' }, false);
    for (let v = 0; v < b.part.length; v++) if (b.part[v] === PARTS.top) {
      let onArm = 0;
      for (let k = 0; k < 4; k++) if (b.skinIndex[v * 4 + k] >= JOINTS.armL && b.skinIndex[v * 4 + k] <= JOINTS.foreR) onArm += b.skinWeight[v * 4 + k];
      assert.ok(onArm < 0.75, `cloth on an arm at ${Array.from(b.position.slice(v * 3, v * 3 + 3), (n) => n.toFixed(2))}`);
    }
  });
  it('gives every haircut a sound shape that stays on the head', () => {
    for (const hair of ['short', 'crop', 'curly', 'long', 'bob', 'ponytail', 'bun'] as const) {
      const b = humanBody({ build: 'f', shorts: false, longSleeves: true, hair }, true);
      let n = 0;
      for (let v = 0; v < b.part.length; v++) if (b.part[v] === PARTS.hair) {
        n++;
        const [x, y, z] = b.position.slice(v * 3, v * 3 + 3);
        assert.ok(Math.abs(z) < 0.16 && x > -0.25 && x < 0.13 && y > 1.45 && y < 1.96, `${hair}: hair at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`);
        const bone = b.skinIndex[v * 4];
        assert.ok(bone === JOINTS.head || bone === JOINTS.hairTie, `${hair}: hair held by joint ${bone}`);
      }
      assert.ok(n > 500, `${hair}: ${n} points`);
    }
  });
  it('has an open hand on every body, near or far', () => {
    for (const fine of [true, false]) for (const swim of [undefined, 'two'] as const) {
      const b = humanBody({ build: 'f', shorts: false, longSleeves: false, hair: 'bald', ...(swim ? { swim } : {}) }, fine);
      // The knuckles of an open hand are far wider than the stub it once was.
      const c = Math.cos(BIND_ARM), n = Math.sin(BIND_ARM), xs: number[] = [];
      for (let v = 0; v < b.part.length; v++) {
        const [x, y, z] = b.position.slice(v * 3, v * 3 + 3);
        const down = -(y - 1.5) * c + (z - SHOULDER) * n;
        if (z > 0 && down > 0.68 && down < 0.692) xs.push(x);
      }
      xs.sort((p, q) => p - q);
      assert.ok(xs.length > 12 && xs[xs.length - 1] - xs[0] > 0.06, `fine ${fine}: hand ${(xs[xs.length - 1] - xs[0]).toFixed(3)} wide`);
    }
  });
  it('packs a face into a number a float holds exactly', () => {
    const codes = [packFace(0xffffff, 4, 'k', true), packFace(0, 0, 'f', false), packFace(0x6b4026, 2, 'm', false)];
    for (const c of codes) { assert.equal(Math.fround(c), c); assert.ok(c >= 1); }
    assert.equal(new Set(codes).size, 3);
  });
  it('shapes each build and outfit once', () => assert.equal(humanBody(specs[0], false), humanBody({ ...specs[0] }, false)));
});
