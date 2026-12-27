import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GORG_CANAL, GORG_TRAM } from '../src/scripts/walk/gorgGeom.ts';
import {
  GORG_NORD_PERGOLAS,
  GORG_NORD_TOTEM,
  GORG_NORD_TREES,
  GORG_PONTOONS,
  GORG_TRAM_CROSSING,
  GORG_TRAM_TOTEM,
} from '../src/scripts/walk/gorgLandmarksGeom.ts';
import {
  HILL_MIRADOR_EXTRAS,
  HILL_MUSEU_LAPIDARY,
  HILL_PARISH_BOARD,
  HILL_STONE_TERRACES,
  HILL_WELLHEAD,
} from '../src/scripts/walk/hillLandmarksGeom.ts';
import {
  MERCAT_CIVIC_TOTEM,
  MERCAT_FORECOURT_BOLLARDS,
  PV_CIVIC_TOTEM,
  PV_PERGOLAS,
  PV_PLAYGROUND,
  PV_TREE_CURB_SPOTS,
} from '../src/scripts/walk/civicLandmarksGeom.ts';

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function minDistToPath(px: number, pz: number, pts: readonly (readonly number[])[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    best = Math.min(best, distToSegment(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  }
  return best;
}

import { PV_GARDEN } from '../src/scripts/walk/pepVenturaGeom.ts';

describe('Gorg canal, TRAM corridor and Rambla del Gorg upgrades', () => {
  it('keeps pontoons inside the canal basin and clear of both bridges', () => {
    for (const p of GORG_PONTOONS) {
      assert.ok(p.x > GORG_CANAL.x0 && p.x < GORG_CANAL.x1);
      assert.ok(p.z < GORG_CANAL.bridgeS.z0 - 2 || p.z > GORG_CANAL.bridgeS.z1 + 2);
      assert.ok(p.z < GORG_CANAL.bridgeN.z0 - 2 || p.z > GORG_CANAL.bridgeN.z1 + 2);
    }
  });

  it('aligns the flush tram crossing with Gorg pedestrian path and clears Parada Canal', () => {
    assert.ok(GORG_TRAM_CROSSING.x0 > GORG_TRAM.trackX0);
    assert.ok(GORG_TRAM_CROSSING.x1 < GORG_TRAM.trackX1);
    assert.ok(-138 > GORG_TRAM_CROSSING.x0 + 1 && -138 < GORG_TRAM_CROSSING.x1 - 1);
    assert.ok(GORG_TRAM_TOTEM.x < -152.8, 'TRAM totem sits west of shelter');
  });

  it('keeps Rambla del Gorg pergolas and civic totem clear of pedestrian loop and lawns', () => {
    const ped = [[408, 108], [408, 172], [394, 172], [408, 172], [408, 187.6], [408, 172], [422, 172], [408, 172], [408, 108]];
    assert.ok(minDistToPath(GORG_NORD_TOTEM.x, GORG_NORD_TOTEM.z, ped) > 1.2);
    for (const p of GORG_NORD_PERGOLAS) {
      for (const px of [p.x0 + 0.14, p.x1 - 0.14]) {
        for (const pz of [p.z0 + 0.25, p.z1 - 0.25]) {
          assert.ok(minDistToPath(px, pz, ped) > 1.5, `pergola post (${px},${pz}) clear of Gorg Square path`);
        }
      }
    }
    assert.equal(GORG_NORD_TREES.length, 21);
    for (const [x, z] of GORG_NORD_TREES) assert.ok(x < 425, `the tree at (${x}, ${z}) is off Carrer d'Antoni Bori`);
  });
});

describe('Dalt de la Vila hillside and old-town upgrades', () => {
  it('keeps dry-stone terraces on unwalkable slopes clear of the climb, stairs and ramps', () => {
    for (const t of HILL_STONE_TERRACES) {
      assert.ok(t.x1 <= -5.0 || t.x0 >= 5.0, 'terraces clear of central climb and top stairs');
      if (t.z < 196 && t.x0 > 0) assert.ok(t.x1 < 11.6, 'east terraces clear of east stairway');
      if (t.z > 204 && t.x1 < 0) assert.ok(t.x1 < -12.5, 'upper west terrace clear of upper ramp');
    }
  });

  it('keeps mirador, Museu lapidary, wellhead and heritage board clear of paths and generic home door', () => {
    const pedPaths = [
      [[-1.6, 174.5], [-1.6, 186], [-1.6, 199.5], [14, 199.5], [14, 187], [14, 175.2], [1.6, 174.8]],
      [[-9.25, 199.5], [-9.25, 221], [0, 224], [18, 224], [18, 228.5], [-16, 228.5], [-9.25, 222]],
      [[2.0, 200], [2.0, 221.5], [14, 221.5], [19, 227], [0, 227], [-2.0, 221], [-2.0, 200], [11.5, 200]],
    ];
    for (const [x, z] of [
      [HILL_MIRADOR_EXTRAS.plaque.x, HILL_MIRADOR_EXTRAS.plaque.z],
      [HILL_MIRADOR_EXTRAS.telescope.x, HILL_MIRADOR_EXTRAS.telescope.z],
      [HILL_MUSEU_LAPIDARY.x, HILL_MUSEU_LAPIDARY.z],
      [HILL_WELLHEAD.x, HILL_WELLHEAD.z],
      [HILL_PARISH_BOARD.x, HILL_PARISH_BOARD.z],
    ]) {
      for (const path of pedPaths) {
        assert.ok(minDistToPath(x, z, path) > 1.5, `Dalt de la Vila prop (${x},${z}) clear of paths`);
      }
    }
    // Generic home door at (-23.3, 227.5) stays completely isolated and untouched.
    assert.ok(Math.hypot(HILL_PARISH_BOARD.x - (-23.3), HILL_PARISH_BOARD.z - 227.5) > 8.0);
  });
});

describe('Town center civic squares (Mercat & Pep Ventura)', () => {
  it('keeps Plaça del Mercat civic totem and forecourt bollards clear of pedestrian routes', () => {
    const mercatPaths = [
      [[-1.4, 99], [-8, 108], [-9, 120], [-2.5, 136], [-13, 142]],
      [[12.5, 143], [6.5, 137], [8, 124], [7.6, 108], [1.4, 99]],
      [[-8, 133], [0, 135], [5.5, 134], [5.5, 124], [-7, 124]],
    ];
    for (const path of mercatPaths) {
      assert.ok(minDistToPath(MERCAT_CIVIC_TOTEM.x, MERCAT_CIVIC_TOTEM.z, path) > 4.0);
      for (const [bx, bz] of MERCAT_FORECOURT_BOLLARDS) {
        assert.ok(minDistToPath(bx, bz, path) > 1.4, `Mercat bollard (${bx},${bz}) clear of path`);
      }
    }
  });

  it('keeps Pep Ventura pergolas, totem and tree curbs clear of pedestrian loop and playground', () => {
    const pvPed = [[213, 36], [213, 152], [182, 156], [213, 152], [209.4, 176], [209.4, 188.5], [180, 190], [209.4, 188.5], [209.4, 176], [213, 150], [213, 36]];
    assert.ok(minDistToPath(PV_CIVIC_TOTEM.x, PV_CIVIC_TOTEM.z, pvPed) > 1.8);
    for (const p of PV_PERGOLAS) {
      for (const px of [p.x0 + 0.14, p.x1 - 0.14]) {
        for (const pz of [p.z0 + 0.2, p.z1 - 0.2]) {
          assert.ok(minDistToPath(px, pz, pvPed) > 0.9, `Pep Ventura pergola post (${px},${pz}) clear of path`);
        }
      }
    }
    assert.equal(PV_TREE_CURB_SPOTS.length, 4);
    for (const [tx, tz] of PV_TREE_CURB_SPOTS) {
      assert.ok(!(tx >= PV_PLAYGROUND.x0 && tx <= PV_PLAYGROUND.x1 && tz >= PV_PLAYGROUND.z0 && tz <= PV_PLAYGROUND.z1));
      assert.ok(tx > PV_GARDEN.x0 && minDistToPath(tx, tz, pvPed) > 1, `tree (${tx},${tz}) in the garden, off the path`);
    }
  });
});
