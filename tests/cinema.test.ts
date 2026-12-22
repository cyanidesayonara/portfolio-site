import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cinema, DIP, HANDOVER, IDLE_AFTER, INTRO, SHOT, introView, shotsFor, type View } from '../src/scripts/walk/cinema.ts';

const dog = { x: -22, y: 0, z: -3.4 };
const game: View = { px: -22, py: 6.4, pz: 7, lx: -22, ly: 1, lz: -10, fov: 1 };
const close = (a: View, b: View, eps = 1e-6) => (Object.keys(a) as (keyof View)[]).every((k) => Math.abs(a[k] - b[k]) < eps);
const open = () => true;

test('the opening flight lands exactly on the game camera, without jumps', () => {
  assert.ok(close(introView(dog, game, 1), game));
  const c = new Cinema(open);
  c.startIntro();
  let prev = c.update(0.001, dog, game, true)!, end = prev;
  for (let t = 0; t < INTRO + 0.1; t += 1 / 60) {
    const v = c.update(1 / 60, dog, game, true);
    if (!v) break;
    assert.ok(Math.hypot(v.px - prev.px, v.py - prev.py, v.pz - prev.pz) < 0.6, 'smooth');
    prev = end = v;
  }
  assert.equal(c.mode, 'off');
  assert.ok(close(end, game, 0.05));
});

test('input during the flight eases back to the game camera', () => {
  const c = new Cinema(open);
  c.startIntro();
  for (let i = 0; i < 120; i++) c.update(1 / 60, dog, game, true);
  c.wake();
  assert.equal(c.mode, 'handover');
  for (let i = 0; i < Math.ceil(HANDOVER * 60) + 1; i++) c.update(1 / 60, dog, game, true);
  assert.equal(c.mode, 'off');
  assert.equal(c.update(1 / 60, dog, game, true), null);
});

test('idle views start only after a quiet while, and never when the game is busy', () => {
  const busy = new Cinema(open);
  for (let t = 0; t < IDLE_AFTER * 2; t += 0.5) assert.equal(busy.update(0.5, dog, game, false), null);
  const c = new Cinema(open);
  for (let t = 0; t < IDLE_AFTER - 1; t += 0.5) c.update(0.5, dog, game, true);
  assert.equal(c.mode, 'off');
  c.wake();
  for (let t = 0; t < IDLE_AFTER - 1; t += 0.5) c.update(0.5, dog, game, true);
  assert.equal(c.mode, 'off', 'input restarts the wait');
  for (let t = 0; t < 2; t += 0.5) c.update(0.5, dog, game, true);
  assert.equal(c.mode, 'scenic');
});

test('idle views cut in the dark and go round', () => {
  const c = new Cinema(open);
  c.startScenic();
  let prev: View | null = null, cuts = 0;
  for (let t = 0; t < DIP + SHOT * 5; t += 1 / 30) {
    const v = c.update(1 / 30, dog, game, true);
    if (v && prev && Math.hypot(v.px - prev.px, v.pz - prev.pz) > 1) { cuts++; assert.ok(c.dark > 0.9, `dark at a cut: ${c.dark}`); }
    if (v) prev = v;
  }
  assert.ok(cuts >= 3);
});

test('walled-in places give up quietly, and away from the seafront the views follow Millie', () => {
  const c = new Cinema(() => false);
  c.startScenic();
  for (let i = 0; i < 90; i++) assert.equal(c.update(1 / 30, dog, game, true), null);
  assert.equal(c.mode, 'off');
  assert.ok(shotsFor({ x: 0, y: 0, z: 120 }).every((s) => ['portrait', 'crane'].includes(s.id)));
});
