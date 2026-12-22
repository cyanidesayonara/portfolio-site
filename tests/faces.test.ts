import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FaceMotion, TRIM, faceFor, packPair, unpackPair, type FaceCue } from '../src/scripts/walk/faces.ts';

describe('faces', () => {
  it('carries two numbers in one bone offset, even far from the origin', () => {
    for (let a = -1; a <= 1; a += 0.13) for (let b = -1; b <= 1; b += 0.17) {
      const v = Math.fround(packPair(a, b) + 280) - 280;
      const [x, y] = unpackPair(v);
      assert.ok(Math.abs(x - a) < 0.017 && Math.abs(y - b) < 0.017, `${a}, ${b} came back as ${x}, ${y}`);
    }
  });
  it('gives the same person the same face, and different people different ones', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const f = faceFor(i, (['f', 'm', 'k'] as const)[i % 3], [0x2a1d14, 0x8a8a8a, 0xb08850][i % 4 % 3], i % 9 === 0);
      assert.deepEqual(f, faceFor(i, (['f', 'm', 'k'] as const)[i % 3], [0x2a1d14, 0x8a8a8a, 0xb08850][i % 4 % 3], i % 9 === 0));
      seen.add(JSON.stringify(f));
      assert.ok(f.age >= 0 && f.age <= 1);
      if (i % 3 !== 1) assert.ok(f.trim === TRIM.none || f.trim >= TRIM.lipstick, 'only men get beards');
      if (i % 3 === 2) assert.equal(f.age, 0);
    }
    assert.equal(seen.size, 200);
  });
  it('blinks, sleeps, talks and smiles within bounds', () => {
    let n = 0;
    const face = new FaceMotion(() => (n = (n * 16807 + 11) % 2147483647) / 2147483647);
    const cue: FaceCue = { dt: 1 / 60, t: 0, yaw: 0, pitch: 0, smile: 0.5, surprise: 0, asleep: false, talking: false };
    const run = (sec: number, change: Partial<FaceCue>) => {
      let blinks = 0, shut = false, most = 0;
      for (let i = 0; i < sec * 60; i++) {
        face.step({ ...cue, ...change, t: i / 60 });
        for (const v of [face.blink, face.open, face.brow]) assert.ok(v >= 0 && v <= 1.01);
        for (const v of [face.yaw, face.pitch, face.smile]) assert.ok(Math.abs(v) <= 1.01);
        if (face.blink > 0.5 && !shut) blinks++;
        shut = face.blink > 0.5;
        most = Math.max(most, face.open);
      }
      return { blinks, most };
    };
    const calm = run(30, {});
    assert.ok(calm.blinks >= 4 && calm.blinks <= 20, `${calm.blinks} blinks in 30 s`);
    assert.ok(calm.most < 0.05);
    assert.ok(run(3, { talking: true }).most > 0.5);
    run(3, { asleep: true });
    assert.ok(face.blink > 0.95);
  });
});
