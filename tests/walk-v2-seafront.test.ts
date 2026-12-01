import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateTownMapV2 } from '../src/scripts/walk/v2/schema.ts';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import {
  barrierBoxesV2, collideFreeWalkV2, sampleFloorV2, type BoxLike, type ColliderSource,
} from '../src/scripts/walk/v2/worldPhysics.ts';

function makeGrid(map: typeof TOWN_MAP_V2): ColliderSource {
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

describe('/walk v2 Stage 2 seafront & Rambla', () => {
  const gY = TOWN_MAP_V2.manifest.groundY;
  const grid = makeGrid(TOWN_MAP_V2);
  const seafront = TOWN_MAP_V2.districts.find((d) => d.id === 'seafront')!;
  const rambla = TOWN_MAP_V2.districts.find((d) => d.id === 'rambla')!;

  it('validates TOWN_MAP_V2 cleanly', () => {
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('includes all 8 boardwalk booths and key landmarks', () => {
    const booths = seafront.anchors.filter((a) => a.kind === 'booth');
    assert.equal(booths.length, 8);
    for (const id of ['distillery', 'pier', 'pati-de-vela', 'hotel', 'pipica']) {
      assert.ok(seafront.anchors.some((a) => a.id === id), `missing seafront anchor ${id}`);
    }
    assert.ok(rambla.anchors.some((a) => a.id === 'station'));
    assert.equal(seafront.crossings.length, 4);
  });

  it('lets Millie walk around all four sides of every seafront and Rambla parcel', () => {
    for (const d of [seafront, rambla]) {
      for (const p of d.parcels) {
        assert.equal(p.walkAround, true, `${p.id} should be walkAround`);
        const cx = (p.x0 + p.x1) / 2;
        const cz = (p.z0 + p.z1) / 2;
        for (const pt of [
          { x: p.x0 - 0.8, z: cz },
          { x: p.x1 + 0.8, z: cz },
          { x: cx, z: p.z0 - 0.8 },
          { x: cx, z: p.z1 + 0.8 },
        ]) {
          const before = { ...pt };
          collideFreeWalkV2(grid, TOWN_MAP_V2, pt, 0.3, gY);
          assert.deepEqual(pt, before, `blocked walking around ${p.id} at (${before.x}, ${before.z})`);
        }
      }
    }
  });

  it('provides continuous streets and raised sidewalks on both sides of the R1 tracks', () => {
    for (const x of [-250, -40, 240, 320]) {
      assert.equal(sampleFloorV2(TOWN_MAP_V2, x, 12, gY), gY);
      assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, x, 7.5, gY) - (gY + 0.14)) < 1e-6);
      assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, x, 16.5, gY) - (gY + 0.14)) < 1e-6);

      assert.equal(sampleFloorV2(TOWN_MAP_V2, x, 36, gY), gY);
      assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, x, 31.5, gY) - (gY + 0.14)) < 1e-6);
      assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, x, 40.5, gY) - (gY + 0.14)) < 1e-6);
    }
    assert.equal(sampleFloorV2(TOWN_MAP_V2, 0, 18, gY), -2.6);
    assert.equal(sampleFloorV2(TOWN_MAP_V2, -201, 18, gY), -2.6);
    assert.equal(sampleFloorV2(TOWN_MAP_V2, 352, 22, 6.4), 6.4);
  });
});
