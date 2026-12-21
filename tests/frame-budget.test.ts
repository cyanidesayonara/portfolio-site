import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FrameBudget } from '../src/scripts/walk/frameBudget.ts';

const feed = (b: FrameBudget, ms: number, n: number) => {
  let hits = 0;
  for (let i = 0; i < n; i++) if (b.push(ms)) hits++;
  return hits;
};

describe('Post-processing frame budget', () => {
  it('never steps down while frames stay under the limit', () => {
    const b = new FrameBudget(10, 50, 24);
    assert.equal(feed(b, 16.7, 1000), 0);
  });

  it('steps down once per window of slow frames, after the warmup', () => {
    const b = new FrameBudget(10, 50, 24);
    assert.equal(feed(b, 33, 59), 0); // 10 warmup + 49 counted
    assert.equal(b.push(33), true); // the 50th counted frame
    assert.equal(feed(b, 33, 49), 0);
    assert.equal(b.push(33), true);
  });

  it('ignores slow frames during the warmup', () => {
    const b = new FrameBudget(100, 50, 24);
    assert.equal(feed(b, 80, 100), 0);
    assert.equal(feed(b, 16, 50), 0);
  });

  it('treats long hitches as noise, not GPU load', () => {
    const b = new FrameBudget(0, 50, 24);
    for (let i = 0; i < 49; i++) b.push(i % 7 === 0 ? 600 : 16);
    assert.equal(feed(b, 16, 20), 0);
  });

  it('starts over after a reset', () => {
    const b = new FrameBudget(5, 20, 24);
    feed(b, 40, 15);
    b.reset();
    assert.equal(feed(b, 40, 24), 0);
    assert.equal(b.push(40), true);
  });
});
