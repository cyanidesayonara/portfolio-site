import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PadReader, codeFor, isPlaystation, padButton, stick, type PadState } from '../src/scripts/walk/gamepad.ts';

const pad = (pressed: number[] = [], axes = [0, 0, 0, 0]): PadState => ({
  id: 'test', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
});

describe('gamepad', () => {
  it('ignores a stick at rest and still reaches full speed', () => {
    assert.deepEqual(stick(0.1, -0.12), { x: 0, y: 0 });
    assert.ok(stick(0.2, 0).x < 0.05);
    assert.equal(stick(1, 0).x, 1);
    assert.ok(Math.hypot(stick(0.8, 0.8).x, stick(0.8, 0.8).y) <= 1 + 1e-9);
  });

  it('presses once and lets go once', () => {
    const r = new PadReader();
    assert.deepEqual(r.read(pad([0]), 'walk').down, ['Space']);
    assert.deepEqual(r.read(pad([0]), 'walk').down, []);
    assert.deepEqual(r.read(pad(), 'walk').up, ['Space']);
    assert.deepEqual(r.read(pad(), 'walk').up, []);
  });

  it('lets go of the key it pressed even after a panel has opened', () => {
    const r = new PadReader();
    r.read(pad([0]), 'walk');
    assert.deepEqual(r.read(pad(), 'wall').up, ['Space']);
  });

  it('keeps running while either run button is held', () => {
    const r = new PadReader();
    assert.deepEqual(r.read(pad([5]), 'walk').down, ['ShiftLeft']);
    assert.deepEqual(r.read(pad([5, 7]), 'walk').down, []);
    assert.deepEqual(r.read(pad([7]), 'walk').up, []);
    assert.deepEqual(r.read(pad(), 'walk').up, ['ShiftLeft']);
  });

  it('names each prompt after the button that does it', () => {
    const labels = ['A', 'B', 'X', 'Y', 'LB'];
    for (const [key, code] of [['Space', 'Space'], ['X', 'KeyX'], ['E', 'KeyE'], ['Q', 'KeyQ'], ['G', 'KeyG']]) {
      assert.equal(codeFor(labels.indexOf(padButton(key, false)), 'walk'), code);
    }
    assert.equal(padButton('X', true), '○');
    assert.ok(isPlaystation('DualSense Wireless Controller (Vendor: 054c)') && !isPlaystation('Xbox Wireless Controller'));
  });
});
