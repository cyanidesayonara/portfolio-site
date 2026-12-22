import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CS_AVENUE, CS_PASSAGE, clampCanSolei, clampSantPau, inCanSolei } from '../src/scripts/walk/canSoleiGeom.ts';

/** The limits as level.ts applies them around Sant Pau i Prim. */
const limit = (x: number, z: number) => (inCanSolei(x, z) ? clampCanSolei(x, z) : clampSantPau(x, z, -203.6, 125.6));

describe('walking limits around Sant Pau i Prim', () => {
  it('never move a walker further than a step from the edge they crossed', () => {
    const step = 0.35;
    const near = (x: number, z: number) => {
      const c = limit(x, z);
      assert.ok(Math.hypot(c.x - x, c.z - z) < 1, `${x},${z} goes to ${c.x},${c.z}`);
    };
    // Both walls of the passage, all the way along.
    for (let z = 127; z < CS_PASSAGE.z1; z += 0.25) { near(CS_PASSAGE.x0 + 0.4 - step, z); near(CS_PASSAGE.x1 - 0.4 + step, z); }
    // The avenue's near edge, and the ends of the old streets.
    for (let x = CS_AVENUE.x0 + 1; x < CS_AVENUE.x1; x += 0.5) near(x, CS_AVENUE.z0 - 0.4 - step);
    for (let x = -203; x < -105; x += 0.5) near(x, 125.6 + step);
  });
  it('leave the passage open', () => assert.deepEqual(limit(-122, 150), { x: -122, z: 150 }));
});
