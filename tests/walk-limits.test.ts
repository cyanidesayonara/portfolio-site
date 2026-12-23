import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CS_AVENUE, CS_PASSAGE, clampCanSolei, clampSantPau, inCanSolei } from '../src/scripts/walk/canSoleiGeom.ts';
import { PV_STREET, clampPepVentura, inPepVentura } from '../src/scripts/walk/pepVenturaGeom.ts';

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

describe('walking limits at the mouth of the street to Pep Ventura', () => {
  it('put someone against the wall beside it back out, not round the corner', () => {
    for (const x of [PV_STREET.x0 - 0.39, PV_STREET.x0, PV_STREET.x1, PV_STREET.x1 + 0.39]) {
      const z = 33.68;
      assert.ok(inPepVentura(x, z));
      assert.deepEqual(clampPepVentura(x, z), { x, z: 33.6 });
    }
  });
  it('leave the street open, and keep its walls', () => {
    assert.deepEqual(clampPepVentura(213, 33.7), { x: 213, z: 33.7 });
    assert.deepEqual(clampPepVentura(PV_STREET.x0, 60), { x: PV_STREET.x0 + 0.4, z: 60 });
  });
});
