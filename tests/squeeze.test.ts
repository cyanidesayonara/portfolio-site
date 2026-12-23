import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Squeeze } from '../src/scripts/walk/squeeze.ts';

const DT = 1 / 60;
const run = (s: Squeeze, n: number, trying: boolean, pressed: boolean, touching = pressed) => { for (let i = 0; i < n; i++) s.step(DT, trying, pressed, touching); };

describe('squeezing past her human', () => {
  it('takes a moment of being wedged', () => {
    const s = new Squeeze();
    run(s, 15, true, true);
    assert.equal(s.on, false);
    run(s, 15, true, true);
    assert.equal(s.on, true);
  });
  it('never starts from just bumping into them, or while standing still', () => {
    const s = new Squeeze();
    run(s, 120, true, false, true);
    run(s, 120, false, true);
    for (let i = 0; i < 20; i++) { run(s, 10, true, true); run(s, 1, true, false); }
    assert.equal(s.on, false);
  });
  it('ends as soon as she is clear of them', () => {
    const s = new Squeeze();
    run(s, 40, true, true);
    run(s, 5, true, false, true);
    assert.equal(s.on, true);
    run(s, 1, true, false, false);
    assert.equal(s.on, false);
  });
});
