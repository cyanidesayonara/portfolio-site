import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { carBody, type Parts } from '../src/scripts/walk/carBody.ts';
import { BUS_RED, BUS_SPEC, DRIVING, FLEET, SPECS, looksOf, pick, type CarType } from '../src/scripts/walk/carModels.ts';

const size = (p: Parts) => {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  let n = 0;
  for (const { pos, nor } of p.list.values()) {
    assert.equal(pos.length, nor.length);
    // A normal without a length is "not a number" on the graphics card, and the bloom spreads that over the whole picture.
    for (let i = 0; i < nor.length; i += 3) assert.ok(Math.abs(Math.hypot(nor[i], nor[i + 1], nor[i + 2]) - 1) < 1e-3, `no normal at ${pos.slice(i, i + 3)}`);
    n += pos.length / 9;
    pos.forEach((v, i) => { assert.ok(Number.isFinite(v) && Number.isFinite(nor[i])); lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  }
  return { lo, hi, triangles: n };
};
const types = Object.keys(SPECS) as CarType[];

describe('cars', () => {
  it('are as large as they say, stand on the road and are the same on both sides', () => {
    for (const t of types) {
      const s = SPECS[t], { lo, hi, triangles } = size(carBody(s, looksOf(t, 'white')));
      assert.ok(Math.abs(hi[0] - s.len / 2) < 0.06 && Math.abs(lo[0] + s.len / 2) < 0.06, `${t} is ${lo[0]} to ${hi[0]} long`);
      assert.ok(hi[2] < s.wide / 2 + 0.2 && hi[2] > s.wide / 2 && Math.abs(hi[2] + lo[2]) < 0.01, `${t} is ${hi[2]} wide`);
      assert.ok(Math.abs(lo[1]) < 0.02, `${t} stands at ${lo[1]}`);
      assert.ok(Math.abs(hi[1] - s.roof) < 0.08, `${t} is ${hi[1]} high`);
      assert.ok(triangles < 3800, `${t} has ${triangles} triangles`);
    }
  });
  it('at the curb all fit a parking bay', () => {
    for (const [t] of FLEET) assert.ok(SPECS[t].len <= 4.1 && SPECS[t].wide <= 1.76, t);
  });
  it('face outward: no side is drawn inside out', () => {
    for (const t of types) for (const { pos, nor } of carBody(SPECS[t], looksOf(t, 'white')).list.values()) for (let i = 0; i < pos.length; i += 9) {
      const a = [0, 1, 2].map((k) => pos[i + 3 + k] - pos[i + k]), b = [0, 1, 2].map((k) => pos[i + 6 + k] - pos[i + k]);
      const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      if (Math.hypot(...c) < 1e-5) continue;
      assert.ok(c[0] * nor[i] + c[1] * nor[i + 1] + c[2] * nor[i + 2] >= -1e-6, `${t} at ${pos.slice(i, i + 3)}`);
    }
  });
  it('any number picks a car, and taxis only drive', () => {
    for (const n of [-7, 0, 5, 1000]) assert.ok(pick(FLEET, n));
    assert.ok(FLEET.every(([t]) => t !== 'taxi' && t !== 'van') && DRIVING.some(([t]) => t === 'taxi'));
  });
  it('the bus too', () => { const { hi, lo } = size(carBody(BUS_SPEC, { paint: BUS_RED, trim: BUS_RED })); assert.ok(hi[0] < 4.26 && lo[1] > -0.02 && hi[1] < 2.95); });
});
