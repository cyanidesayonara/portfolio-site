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

describe('/walk v2 Stage 3 town grid & Montgat side', () => {
  const gY = TOWN_MAP_V2.manifest.groundY;
  const grid = makeGrid(TOWN_MAP_V2);
  const byId = new Map(TOWN_MAP_V2.districts.map((d) => [d.id, d]));

  it('validates TOWN_MAP_V2 cleanly across all 7 districts', () => {
    assert.equal(TOWN_MAP_V2.districts.length, 7);
    for (const id of ['seafront', 'rambla', 'town', 'plaza', 'fabrica', 'santpau', 'cansolei']) {
      assert.ok(byId.has(id), `missing district ${id}`);
    }
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('includes key anchors for town, plaza, La Fàbrica, Sant Pau and Can Solei', () => {
    const hasAnchor = (dId: string, aId: string) => byId.get(dId)!.anchors.some((a) => a.id === aId);
    assert.ok(hasAnchor('town', 'carrer-del-mar'));
    assert.ok(hasAnchor('plaza', 'market'));
    assert.ok(hasAnchor('plaza', 'metro-pompeu-fabra'));
    assert.ok(hasAnchor('plaza', 'baetulo'));
    assert.ok(hasAnchor('fabrica', 'fabrica-chimney'));
    assert.ok(hasAnchor('santpau', 'sant-pau'));
    assert.ok(hasAnchor('santpau', 'placeta'));
    assert.ok(hasAnchor('cansolei', 'companys'));
    assert.ok(hasAnchor('cansolei', 'villa'));
    assert.ok(hasAnchor('cansolei', 'masia'));
  });

  it('lets Millie walk around all four sides of every town, plaza, fabrica, santpau, and cansolei parcel', () => {
    for (const id of ['town', 'plaza', 'fabrica', 'santpau', 'cansolei']) {
      const d = byId.get(id)!;
      for (const p of d.parcels) {
        assert.equal(p.walkAround, true, `${id}/${p.id} should be walkAround`);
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
          assert.deepEqual(pt, before, `blocked walking around ${id}/${p.id} at (${before.x}, ${before.z})`);
        }
      }
    }
  });

  it('provides raised sidewalks on Carrer Major and Avinguda del President Companys', () => {
    assert.equal(sampleFloorV2(TOWN_MAP_V2, 0, 254, gY), gY);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 0, 249, gY) - (gY + 0.14)) < 1e-6);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 0, 259, gY) - (gY + 0.14)) < 1e-6);

    assert.equal(sampleFloorV2(TOWN_MAP_V2, -260, 288, gY), gY);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, -260, 283.5, gY) - (gY + 0.14)) < 1e-6);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, -260, 292.5, gY) - (gY + 0.14)) < 1e-6);
  });
});
