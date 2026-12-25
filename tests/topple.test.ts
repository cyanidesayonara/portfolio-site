import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TOPPLE_MAX_TILT,
  TOPPLE_RIGHT_AFTER,
  TOPPLE_RIGHT_DIST,
  TOPPLE_RIGHT_DUR,
  TOPPLE_SPEED,
  createToppleItem,
  nudgeFromTopple,
  stepTopple,
  tryBumpTopple,
} from '../src/scripts/walk/toppleLogic.ts';

describe('Zoomies bump-and-topple physics', () => {
  it('never topples a prop at normal walking speed and nudges gently while upright', () => {
    const cone = createToppleItem({ id: 'c1', kind: 'cone', x: 10, y: 0.12, z: -12 });
    const hit = tryBumpTopple(cone, 9.7, -12, 3.0, 0);
    assert.equal(hit, false);
    assert.equal(cone.state, 'up');
    assert.equal(cone.topples, 0);
    const dog = { x: 9.8, z: -12 };
    assert.equal(nudgeFromTopple(cone, dog, 0.28), true);
    assert.ok(10 - dog.x >= cone.radius + 0.28 - 1e-6, 'upright prop keeps slow dog outside its radius');
  });

  it('topples a cone at zoomies speed, settles flat, and ignores out-of-range zoomies', () => {
    const far = createToppleItem({ id: 'c-far', kind: 'cone', x: 10, y: 0.12, z: -12 });
    assert.equal(tryBumpTopple(far, 7.0, -12, 5.6, 0), false);

    const cone = createToppleItem({ id: 'c1', kind: 'cone', x: 10, y: 0.12, z: -12 });
    assert.equal(tryBumpTopple(cone, 9.7, -12, 5.6, 0), true);
    assert.equal(cone.state, 'falling');
    assert.equal(cone.topples, 1);

    for (let i = 0; i < 180; i++) stepTopple(cone, 1 / 60, 14, -12);
    assert.equal(cone.state, 'down');
    assert.ok(Math.abs(cone.tilt - TOPPLE_MAX_TILT) < 0.02);
    assert.ok(cone.x > cone.homeX + 0.3, 'cone slides forward along Millie run direction');
  });

  it('slides lighter cones farther than heavier terracotta pots', () => {
    const cone = createToppleItem({ id: 'c', kind: 'cone', x: 0, y: 0.12, z: 0 });
    const pot = createToppleItem({ id: 'p', kind: 'pot', x: 0, y: 0.12, z: 0 });
    tryBumpTopple(cone, -0.3, 0, TOPPLE_SPEED + 1.2, 0);
    tryBumpTopple(pot, -0.3, 0, TOPPLE_SPEED + 1.2, 0);
    for (let i = 0; i < 180; i++) {
      stepTopple(cone, 1 / 60, 10, 0);
      stepTopple(pot, 1 / 60, 10, 0);
    }
    assert.ok(cone.x > pot.x, `cone (${cone.x.toFixed(2)} m) slides farther than pot (${pot.x.toFixed(2)} m)`);
  });

  it('waits until Millie leaves before righting itself smoothly back upright', () => {
    const board = createToppleItem({ id: 'b1', kind: 'board', x: 20, y: 0.12, z: 18 });
    tryBumpTopple(board, 19.6, 18, 5.4, 0);
    for (let i = 0; i < 180; i++) stepTopple(board, 1 / 60, 21, 18);
    assert.equal(board.state, 'down');

    // Still close after 15 s -> stays down so it does not pop up under Millie
    for (let i = 0; i < 15; i++) stepTopple(board, 1.0, 21, 18);
    assert.equal(board.state, 'down');

    // Move Millie outside TOPPLE_RIGHT_DIST -> begins righting and returns home upright
    stepTopple(board, 0.1, 20 + TOPPLE_RIGHT_DIST + 2, 18);
    assert.equal(board.state, 'righting');
    for (let i = 0; i < Math.ceil(TOPPLE_RIGHT_DUR * 60) + 5; i++) {
      stepTopple(board, 1 / 60, 30, 18);
    }
    assert.equal(board.state, 'up');
    assert.equal(board.tilt, 0);
    assert.ok(Math.abs(board.x - board.homeX) < 1e-6);
    assert.ok(Math.abs(board.z - board.homeZ) < 1e-6);
  });
});
