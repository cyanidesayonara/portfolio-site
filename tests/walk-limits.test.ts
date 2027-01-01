import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CS_AVENUE, CS_PASSAGE, clampCanSolei, clampSantPau, inCanSolei } from '../src/scripts/walk/canSoleiGeom.ts';
import { CAN_MERCADER, GAVINES, GUASCH, RIVERO, clampMontgatSide, inMontgatSide } from '../src/scripts/walk/montgatSideGeom.ts';
import { EDGE_STREET, clampEdgeStreet, inEdgeStreet } from '../src/scripts/walk/townRoadsGeom.ts';
import { PV_STREET, clampPepVentura, inPepVentura } from '../src/scripts/walk/pepVenturaGeom.ts';

/** The limits as level.ts applies them around Sant Pau i Prim and on toward Montgat. */
const limit = (x: number, z: number) => (inEdgeStreet(x, z) ? clampEdgeStreet(x, z) : inMontgatSide(x, z) ? clampMontgatSide(x, z) : inCanSolei(x, z) ? clampCanSolei(x, z) : clampSantPau(x, z, -203.6, 125.6));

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
    for (let x = EDGE_STREET.x0 + 0.5; x < GAVINES.x1; x += 0.5) near(x, CS_AVENUE.z0 - 0.4 - step);
    // Into the houses between Carrer de Prim and Can Mercader, beside Carrer de Rivero too.
    for (let z = 36; z < 171; z += 0.25) near(CAN_MERCADER.x1 - 0.4 + step, z);
    for (let x = -203; x < -105; x += 0.5) near(x, 125.6 + step);
  });
  it('leave the passage open', () => assert.deepEqual(limit(-122, 150), { x: -122, z: 150 }));
  it('let one walk on toward Montgat', () => {
    const open: [number, number][] = [[RIVERO.x1 - 1, 80], [CAN_MERCADER.x1, 80], [-210, 100], [-233, 111], [-254, 171], [-254, 173], [-274, 100], [-288, 50], [GUASCH.x0, 97], [GUASCH.x0 - 1, 97], [-320, 97], [-320, 172], [-165, 177], [-119, 250], [-210, 214], [-219, 214]];
    for (const [x, z] of open) assert.deepEqual(limit(x, z), { x, z }, `${x},${z}`);
  });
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
    assert.deepEqual(clampPepVentura(313, 33.7), { x: 313, z: 33.7 });
    assert.deepEqual(clampPepVentura(PV_STREET.x0, 80), { x: PV_STREET.x0 + 0.4, z: 80 });
  });
});
