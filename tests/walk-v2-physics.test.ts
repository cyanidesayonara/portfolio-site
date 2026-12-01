import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateTownMapV2 } from '../src/scripts/walk/v2/schema.ts';
import { VERTICAL_SLICE_V2 } from '../src/scripts/walk/v2/verticalSlice.ts';
import {
  barrierBoxesV2, collideFreeWalkV2, sampleFloorV2, sampleSurfaceV2, type BoxLike, type ColliderSource,
} from '../src/scripts/walk/v2/worldPhysics.ts';

function makeTestGrid(map: typeof VERTICAL_SLICE_V2): ColliderSource {
  const boxes: BoxLike[] = [];
  const gY = map.manifest.groundY;
  for (const d of map.districts) {
    for (const p of d.parcels) {
      const baseY = p.baseY ?? gY;
      boxes.push({ x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1, minY: baseY, top: baseY + p.floors * 3.1 + 1.1, kind: 'building', district: d.id });
    }
    boxes.push(...barrierBoxesV2(d.id, d.barriers, gY));
  }
  return {
    boxesNear: (x, z, r) => boxes.filter((b) => b.x1 >= x - r && b.x0 <= x + r && b.z1 >= z - r && b.z0 <= z + r),
    circlesNear: () => [],
  };
}

describe('/walk v2 vertical slice & free-walk physics', () => {
  const gY = VERTICAL_SLICE_V2.manifest.groundY;
  const grid = makeTestGrid(VERTICAL_SLICE_V2);

  it('validates VERTICAL_SLICE_V2 cleanly', () => {
    assert.deepEqual(validateTownMapV2(VERTICAL_SLICE_V2), []);
  });

  it('samples raised sidewalks with curb step-up on both sides of Carrer d\'Eduard Maristany', () => {
    assert.equal(sampleFloorV2(VERTICAL_SLICE_V2, -20, 12, gY), gY);
    assert.ok(Math.abs(sampleFloorV2(VERTICAL_SLICE_V2, -20, 7.5, gY) - (gY + 0.14)) < 1e-6);
    assert.ok(Math.abs(sampleFloorV2(VERTICAL_SLICE_V2, -20, 16.5, gY) - (gY + 0.14)) < 1e-6);
  });

  it('provides streets and sidewalks on the inland side of the R1 tracks', () => {
    assert.equal(sampleFloorV2(VERTICAL_SLICE_V2, 20, 36, gY), gY);
    assert.ok(Math.abs(sampleFloorV2(VERTICAL_SLICE_V2, 20, 31.5, gY) - (gY + 0.14)) < 1e-6);
    assert.ok(Math.abs(sampleFloorV2(VERTICAL_SLICE_V2, 20, 40.5, gY) - (gY + 0.14)) < 1e-6);
  });

  it('lets Millie walk freely around all four sides of walk-around parcels', () => {
    for (const d of VERTICAL_SLICE_V2.districts) {
      for (const p of d.parcels) {
        if (!p.walkAround) continue;
        const cx = (p.x0 + p.x1) / 2;
        const cz = (p.z0 + p.z1) / 2;
        for (const pt of [
          { x: p.x0 - 0.8, z: cz },
          { x: p.x1 + 0.8, z: cz },
          { x: cx, z: p.z0 - 0.8 },
          { x: cx, z: p.z1 + 0.8 },
        ]) {
          const before = { ...pt };
          collideFreeWalkV2(grid, VERTICAL_SLICE_V2, pt, 0.3, gY);
          assert.deepEqual(pt, before, `blocked walking around ${p.id} at (${before.x}, ${before.z})`);
        }
        // Inside the parcel should push out
        const inside = { x: cx, z: cz };
        collideFreeWalkV2(grid, VERTICAL_SLICE_V2, inside, 0.3, gY);
        assert.notDeepEqual(inside, { x: cx, z: cz });
      }
    }
  });

  it('blocks crossing the railway fence while allowing the central underpass', () => {
    const fenced = { x: 20, z: 18.5 };
    collideFreeWalkV2(grid, VERTICAL_SLICE_V2, fenced, 0.3, gY);
    assert.notEqual(fenced.z, 18.5, 'railway fence must push walker out');

    const underpassPt = { x: 0, z: 18.5 };
    collideFreeWalkV2(grid, VERTICAL_SLICE_V2, underpassPt, 0.3, -2.6);
    assert.deepEqual(underpassPt, { x: 0, z: 18.5 });
    assert.equal(sampleFloorV2(VERTICAL_SLICE_V2, 0, 18, gY), -2.6);
  });

  it('carries elevated walkers on the footbridge while keeping ground walkers below', () => {
    assert.equal(sampleFloorV2(VERTICAL_SLICE_V2, 58, 22, 6.2), 6.2);
    assert.equal(sampleSurfaceV2(VERTICAL_SLICE_V2, 58, 22, 6.2), 'deck');
    assert.equal(sampleFloorV2(VERTICAL_SLICE_V2, 58, 22, gY), 0.05);
  });
});
