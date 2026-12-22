import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CARD_AT, CUT, Ending, verdict } from '../src/scripts/walk/ending.ts';

const door = { x: -86, z: 227.5, y: 10.5 }, dt = 1 / 60;
function run(e: Ending, seconds: number) {
  const events: string[] = [], frames = [];
  for (let t = 0; t < seconds; t += dt) { const r = e.update(dt); if (r.event) events.push(r.event); frames.push(r.frame); }
  return { events, frames };
}

describe('going home', () => {
  it('fades, plays the doorstep, and brings up the card once', () => {
    const e = new Ending(door);
    e.start();
    const { events, frames } = run(e, CUT + CARD_AT + 6);
    assert.deepEqual(events, ['cut', 'card']);
    assert.equal(e.phase, 'card');
    const last = frames.at(-1)!;
    assert.ok(last.dog.inside && last.human.inside && last.door === 0 && last.dark === 0);
  });

  it('only lets anyone through the wall while the door stands open', () => {
    const e = new Ending(door);
    e.start();
    for (const f of run(e, CUT + CARD_AT).frames) for (const a of [f.dog, f.human]) {
      if (a.x < door.x + 0.3 && !a.inside) assert.ok(f.door > 0.95, `door ${f.door} at x ${a.x}`);
    }
  });

  it('moves the pair and the camera without jumps after the cut', () => {
    const e = new Ending(door);
    e.start();
    run(e, CUT + 0.05);
    const f = run(e, CARD_AT + 6).frames;
    for (let i = 1; i < f.length; i++) {
      assert.ok(Math.hypot(f[i].dog.x - f[i - 1].dog.x, f[i].dog.z - f[i - 1].dog.z) < 0.06);
      assert.ok(Math.hypot(f[i].view!.px - f[i - 1].view!.px, f[i].view!.py - f[i - 1].view!.py, f[i].view!.pz - f[i - 1].view!.pz) < 0.12);
    }
  });

  it('can be skipped, left and played again', () => {
    const e = new Ending(door);
    e.start();
    run(e, CUT + 1);
    e.skip();
    assert.deepEqual(run(e, 0.1).events, ['card']);
    e.leave();
    assert.deepEqual(run(e, CUT + 0.1).events, ['out']);
    assert.ok(!e.active);
    e.start();
    assert.ok(e.active);
  });

  it('goes straight to the card with reduced motion', () => {
    const e = new Ending(door, true);
    e.start();
    assert.deepEqual(run(e, CUT + 0.1).events, ['cut', 'card']);
  });

  it('praises by how much of the list is done', () => {
    assert.equal(verdict(41, 41).title, 'Best walk ever');
    assert.notEqual(verdict(30, 41).title, verdict(5, 41).title);
  });
});
