import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BAETULO_HYPOCAUST,
  BAETULO_PIT,
  BAETULO_POOL,
  POMPEU_EXTRAS,
  POMPEU_PERGOLAS,
  POMPEU_SPLASH_PAD,
  POMPEU_TREE_SPOTS,
} from '../src/scripts/walk/plazaLandmarksGeom.ts';

test('Baetulo Roman pool and hypocaust sit strictly inside the excavated pit and do not overlap', () => {
  assert.ok(BAETULO_POOL.x0 > BAETULO_PIT.x0 + 1 && BAETULO_POOL.x1 < BAETULO_PIT.x1 - 1);
  assert.ok(BAETULO_POOL.z0 > BAETULO_PIT.z0 + 1 && BAETULO_POOL.z1 < BAETULO_PIT.z1 - 1);
  assert.ok(BAETULO_HYPOCAUST.x0 > BAETULO_PIT.x0 + 1 && BAETULO_HYPOCAUST.x1 < BAETULO_PIT.x1 - 1);
  assert.ok(BAETULO_HYPOCAUST.z0 > BAETULO_PIT.z0 + 1 && BAETULO_HYPOCAUST.z1 < BAETULO_PIT.z1 - 1);
  // Disjoint horizontally: hypocaust is in the NW room, pool is in the E courtyard.
  assert.ok(BAETULO_HYPOCAUST.x1 < BAETULO_POOL.x0);
});

test('Plaça de Pompeu Fabra civic pergolas, bike hoops and map totem stay clear of the ped loop and Metro stairwell', () => {
  // Ped loop in plaza.ts: [20, 158.2] -> [20, 176] -> [36, 184] -> [44, 176] -> [44, 158.4]
  const segDist = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
  };
  const segs: [number, number, number, number][] = [
    [20, 158.2, 20, 176],
    [20, 176, 36, 184],
    [36, 184, 44, 176],
    [44, 176, 44, 158.4],
  ];
  // Pergola posts must stay clear of all ped loop segments.
  for (const p of POMPEU_PERGOLAS) {
    const postZs = [p.z0 + 0.2, (p.z0 + p.z1) / 2, p.z1 - 0.2];
    for (const pz of postZs) {
      for (const px of [p.x0 + 0.14, p.x1 - 0.14]) {
        for (const [ax, az, bx, bz] of segs) {
          const d = segDist(px, pz, ax, az, bx, bz);
          assert.ok(d >= 1.2, `pergola post (${px}, ${pz}) only ${d.toFixed(2)} m from ped loop`);
        }
      }
    }
  }
  // Bike hoops and map totem stay west of the Metro stairwell (x 35..40.6, z 166.8..169.2) and clear of ped loop.
  for (const hx of POMPEU_EXTRAS.bikeHoops) {
    assert.ok(hx <= 34.4, `bike hoop x ${hx} overlaps Metro stairwell`);
    for (const [ax, az, bx, bz] of segs) {
      assert.ok(segDist(hx, POMPEU_EXTRAS.bikeHoopZ, ax, az, bx, bz) >= 2.0);
    }
  }
  const { x: mx, z: mz } = POMPEU_EXTRAS.mapTotem;
  for (const [ax, az, bx, bz] of segs) {
    assert.ok(segDist(mx, mz, ax, az, bx, bz) >= 3.0, 'map totem too close to ped loop');
  }
  // Flush splash pad stays strictly between Metro stairwell (z 169.2) and drinking fountain (z 179).
  assert.ok(POMPEU_SPLASH_PAD.z - POMPEU_SPLASH_PAD.r > 170.0);
  assert.ok(POMPEU_SPLASH_PAD.z + POMPEU_SPLASH_PAD.r < 177.5);
  assert.equal(POMPEU_TREE_SPOTS.length, 10);
});
