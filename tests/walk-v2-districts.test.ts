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

describe('/walk v2 Stage 4 full 17-district world', () => {
  const gY = TOWN_MAP_V2.manifest.groundY;
  const grid = makeGrid(TOWN_MAP_V2);
  const byId = new Map(TOWN_MAP_V2.districts.map((d) => [d.id, d]));

  it('validates all 17 districts across the 960 m x 740 m world', () => {
    assert.equal(TOWN_MAP_V2.districts.length, 17);
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('puts all three L2 metro stations on the same z = 269 inland line in west-to-east order', () => {
    const pompeu = byId.get('plaza')!.anchors.find((a) => a.id === 'metro-pompeu-fabra')!;
    const pep = byId.get('pepventura')!.anchors.find((a) => a.id === 'metro-pep-ventura')!;
    const gorg = byId.get('gorgnord')!.anchors.find((a) => a.id === 'metro-gorg')!;
    assert.equal(pompeu.z, 269);
    assert.equal(pep.z, 269);
    assert.equal(gorg.z, 269);
    assert.ok(pompeu.x < pep.x && pep.x < gorg.x);
  });

  it('climbs Dalt de la Vila monotonically from base to Museu terrace to Església square', () => {
    const baseY = sampleFloorV2(TOWN_MAP_V2, -98, 295, gY);
    const midRampY = sampleFloorV2(TOWN_MAP_V2, -98, 322, 2.5);
    const terraceY = sampleFloorV2(TOWN_MAP_V2, -98, 350, 5.2);
    const topRampY = sampleFloorV2(TOWN_MAP_V2, -97, 379, 7.8);
    const squareY = sampleFloorV2(TOWN_MAP_V2, -95, 412, 10.4);
    assert.equal(baseY, 0.12);
    assert.ok(midRampY > baseY && midRampY < terraceY);
    assert.equal(terraceY, 5.2);
    assert.ok(topRampY > terraceY && topRampY < squareY);
    assert.equal(squareY, 10.4);
    const home = byId.get('hill')!.anchors.find((a) => a.id === 'home')!;
    assert.equal(home.label, 'Home');
  });

  it('lets Millie walk around all four sides of every walkAround parcel in all 17 districts', () => {
    for (const d of TOWN_MAP_V2.districts) {
      for (const p of d.parcels) {
        if (!p.walkAround) continue;
        const y = p.baseY ?? gY;
        const cx = (p.x0 + p.x1) / 2;
        const cz = (p.z0 + p.z1) / 2;
        for (const pt of [
          { x: p.x0 - 0.8, z: cz },
          { x: p.x1 + 0.8, z: cz },
          { x: cx, z: p.z0 - 0.8 },
          { x: cx, z: p.z1 + 0.8 },
        ]) {
          const before = { ...pt };
          collideFreeWalkV2(grid, TOWN_MAP_V2, pt, 0.3, y);
          assert.deepEqual(pt, before, `blocked walking around ${d.id}/${p.id} at (${before.x}, ${before.z})`);
        }
      }
    }
  });
});
