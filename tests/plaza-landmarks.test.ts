import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BAETULO_HYPOCAUST,
  BAETULO_PIT,
  BAETULO_POOL,
} from '../src/scripts/walk/plazaLandmarksGeom.ts';

test('Baetulo Roman pool and hypocaust sit strictly inside the excavated pit and do not overlap', () => {
  assert.ok(BAETULO_POOL.x0 > BAETULO_PIT.x0 + 1 && BAETULO_POOL.x1 < BAETULO_PIT.x1 - 1);
  assert.ok(BAETULO_POOL.z0 > BAETULO_PIT.z0 + 1 && BAETULO_POOL.z1 < BAETULO_PIT.z1 - 1);
  assert.ok(BAETULO_HYPOCAUST.x0 > BAETULO_PIT.x0 + 1 && BAETULO_HYPOCAUST.x1 < BAETULO_PIT.x1 - 1);
  assert.ok(BAETULO_HYPOCAUST.z0 > BAETULO_PIT.z0 + 1 && BAETULO_HYPOCAUST.z1 < BAETULO_PIT.z1 - 1);
  // Disjoint horizontally: hypocaust is in the NW room, pool is in the E courtyard.
  assert.ok(BAETULO_HYPOCAUST.x1 < BAETULO_POOL.x0);
});
