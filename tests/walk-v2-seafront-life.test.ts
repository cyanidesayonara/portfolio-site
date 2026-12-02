import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import { anchorsByKindV2 } from '../src/scripts/walk/v2/anchors.ts';
import { sampleFloorV2, sampleSurfaceV2, sampleWaterV2 } from '../src/scripts/walk/v2/worldPhysics.ts';
import type { LifeLayout } from '../src/scripts/walk/life.ts';
import lifeJson from '../src/scripts/walk/v2/data/life.json' with { type: 'json' };

const lifeLayout = lifeJson as LifeLayout;

const map = TOWN_MAP_V2;
const STEP_UP = 0.35;

describe('/walk v2 shoreline', () => {
  it('runs the beach down into the sea with no step taller than a curb', () => {
    for (const x of [-200, -20, 60, 300]) {
      let prev = sampleFloorV2(map, x, -36, 0);
      for (let z = -36; z >= -130; z -= 0.5) {
        const y = sampleFloorV2(map, x, z, prev);
        assert.ok(Math.abs(y - prev) <= STEP_UP, `step of ${(y - prev).toFixed(2)} m at x ${x}, z ${z}`);
        prev = y;
      }
    }
  });

  it('is dry sand above the waterline and swimming depth a few meters out', () => {
    assert.equal(sampleSurfaceV2(map, 0, -60, 0), 'sand');
    assert.equal(sampleWaterV2(map, 0, -60, 0), null);
    const surface = sampleWaterV2(map, 0, -100, 0);
    assert.equal(surface, map.manifest.seaLevel);
    const depth = surface! - sampleFloorV2(map, 0, -100, 0);
    assert.ok(depth > 0.78, `only ${depth.toFixed(2)} m deep where the swimmers are`);
    const shallow = map.manifest.seaLevel - sampleFloorV2(map, 0, -86, 0);
    assert.ok(shallow < 0.42, 'the water at the waterline is already too deep to wade');
  });

  it('keeps the pipicà lawn just above the sloping sand', () => {
    for (const z of [-37, -45, -53]) {
      const grass = sampleFloorV2(map, 108, z, 0);
      const sand = sampleFloorV2(map, 90, z, 0);
      assert.ok(grass - sand >= 0 && grass - sand < 0.1, `lawn ${(grass - sand).toFixed(2)} m above the sand at z ${z}`);
    }
  });
});

describe('/walk v2 seafront life layout', () => {
  const dry = (x: number, z: number) => sampleWaterV2(map, x, z, 0) === null;

  it('keeps walkers, joggers, the seller, palas, seats and tag on dry land', () => {
    const pts: [number, number][] = [
      ...lifeLayout.dogPaths.flat(), ...lifeLayout.joggerPaths.flat(), ...lifeLayout.sellerPath,
      ...lifeLayout.palas.map((p) => [p.x, p.z] as [number, number]),
      ...lifeLayout.seats.map((p) => [p.x, p.z] as [number, number]),
      [lifeLayout.tag.x, lifeLayout.tag.z],
    ];
    for (const [x, z] of pts) assert.ok(dry(x, z), `(${x}, ${z}) is in the water`);
  });

  it('puts the swimmers and the paddle boarder in the sea', () => {
    const { swimArea: a, sup } = lifeLayout;
    for (const [x, z] of [[a.x0, a.z0], [a.x1, a.z1], [sup.x0, sup.z], [sup.x1, sup.z]]) {
      assert.ok(!dry(x, z), `(${x}, ${z}) is not water`);
    }
  });

  it('places fountains on dry land, one of them the pipicà bowl', () => {
    const fountains = anchorsByKindV2(map, 'fountain');
    assert.ok(fountains.length >= 5);
    for (const f of fountains) assert.ok(dry(f.x, f.z), `${f.id} is in the water`);
    assert.ok(fountains.some((f) => f.meta?.bowl), 'no pipicà water bowl');
  });
});
