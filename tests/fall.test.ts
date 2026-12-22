import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FALL_TIME, fallMix } from '../src/scripts/walk/fall.ts';

describe('a fall', () => {
  it('goes from standing to the ground and back, without jumps', () => {
    let last = fallMix(0), flat = 0;
    assert.equal(last.stand, 1);
    for (let t = 0; t <= FALL_TIME; t += 1 / 60) {
      const m = fallMix(t);
      assert.ok(Math.abs(m.stand + m.down + m.kneel - 1) < 1e-9);
      for (const k of ['stand', 'down', 'kneel', 'phone'] as const) assert.ok(m[k] >= 0 && m[k] <= 1 && Math.abs(m[k] - last[k]) < 0.12, `${k} at ${t.toFixed(2)}`);
      if (m.down > 0.95) flat += 1 / 60;
      last = m;
    }
    assert.ok(flat > 0.8 && flat < 1.4);
    assert.ok(fallMix(FALL_TIME).stand > 0.999 && fallMix(FALL_TIME).phone < 1e-9);
  });
});
