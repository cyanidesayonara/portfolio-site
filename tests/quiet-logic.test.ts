import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DigSpotsState, QuietState, QUIET_STILL, WaitingState } from '../src/scripts/walk/quietLogic.ts';

const DT = 1 / 60;

describe('QuietState (the pigeon feeder, the anglers)', () => {
  it('is earned by keeping still inside the ring for the whole time', () => {
    const q = new QuietState(3, 6, 12);
    let earned = false;
    for (let i = 0; i < 6 * 60 + 2 && !earned; i++) earned = q.step(DT, 2, 0);
    assert.equal(earned, true);
    assert.equal(q.done, true);
    assert.equal(q.frac, 1);
  });

  it('does not count moving or standing outside the ring, and fades when Millie leaves', () => {
    const q = new QuietState(3, 6, 12);
    for (let i = 0; i < 120; i++) q.step(DT, 2, QUIET_STILL + 0.5);
    for (let i = 0; i < 120; i++) q.step(DT, 4, 0);
    assert.equal(q.t, 0);
    for (let i = 0; i < 120; i++) q.step(DT, 2, 0);
    const before = q.t;
    for (let i = 0; i < 30; i++) q.step(DT, 8, 0);
    assert.ok(q.t < before);
  });

  it('throws progress away on a bark nearby, but not on one far off', () => {
    const q = new QuietState(3, 6, 12);
    for (let i = 0; i < 180; i++) q.step(DT, 2, 0);
    assert.equal(q.bark(20), false);
    assert.ok(q.t > 2.9);
    assert.equal(q.bark(5), true);
    assert.equal(q.t, 0);
  });
});

describe('DigSpotsState (the sandcastle moat)', () => {
  it('digs each spot once, only within reach, and is done when all are dug', () => {
    const d = new DigSpotsState([{ x: 0, z: 1.7 }, { x: -1.5, z: -0.85 }, { x: 1.5, z: -0.85 }]);
    assert.equal(d.dig(0, 0), -1);
    assert.equal(d.dig(0.2, 1.5), 0);
    assert.equal(d.dig(0.2, 1.5), -1);
    assert.equal(d.count, 1);
    d.dig(-1.4, -0.9);
    assert.equal(d.done, false);
    d.dig(1.6, -0.8);
    assert.equal(d.done, true);
  });

  it('digs wherever it says there is something to dig, the nearest spot first', () => {
    const d = new DigSpotsState([{ x: 0, z: 0 }, { x: 2, z: 0 }]);
    assert.equal(d.near(1.2, 0), 1);
    for (let x = -2; x < 4; x += 0.1) {
      const e = new DigSpotsState(d.spots);
      assert.equal(e.near(x, 0), e.dig(x, 0));
    }
  });
});

describe('WaitingState (the commuter at the metro)', () => {
  it('waits only once asked, leaves when patience runs out, and comes back later', () => {
    const w = new WaitingState(2, 1);
    for (let i = 0; i < 300; i++) assert.equal(w.step(DT), null);
    w.ask();
    let ev: string | null = null;
    let i = 0;
    for (; i < 400 && !ev; i++) ev = w.step(DT);
    assert.equal(ev, 'left');
    assert.ok(Math.abs(i * DT - 2) < 0.05);
    assert.equal(w.here, false);
    w.ask(); // nobody to ask while they are away
    ev = null;
    for (i = 0; i < 400 && !ev; i++) ev = w.step(DT);
    assert.equal(ev, 'back');
    assert.equal(w.here, true);
    assert.equal(w.left, null);
  });
});
