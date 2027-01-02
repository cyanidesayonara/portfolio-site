import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createLazyLife } from '../src/scripts/walk/lazyLife.ts';

describe('lazy district life', () => {
  it('stays unbuilt while far away and builds once on approach', () => {
    let built = 0;
    const restored: string[][] = [];
    const lazy = createLazyLife(
      { x: 300, z: 0 },
      120,
      () => {
        built++;
        return { restore: (keys: Set<string>) => restored.push([...keys]) };
      },
    );
    lazy.restore(new Set(['marina:buoy']));
    assert.equal(lazy.live, null);
    assert.equal(lazy.wake(0, 0), null);
    assert.equal(built, 0);

    const inst = lazy.wake(200, 0);
    assert.ok(inst !== null);
    assert.equal(built, 1);
    assert.deepEqual(restored, [['marina:buoy']]);
    // Subsequent wakes reuse the same instance.
    assert.equal(lazy.wake(200, 0), inst);
    assert.equal(built, 1);
  });

  it('supports immediate ensure() and forwards restore() once live', () => {
    const restored: string[][] = [];
    const lazy = createLazyLife({ x: 500, z: 0 }, 100, () => ({
      restore: (keys: Set<string>) => restored.push([...keys]),
    }));
    lazy.ensure();
    lazy.restore(new Set(['hill:bell']));
    assert.deepEqual(restored, [['hill:bell']]);
  });
});
