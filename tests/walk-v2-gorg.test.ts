import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import { validateTownMapV2 } from '../src/scripts/walk/v2/schema.ts';
import { findAnchorV2 } from '../src/scripts/walk/v2/anchors.ts';
import { sampleFloorV2, sampleWaterV2 } from '../src/scripts/walk/v2/worldPhysics.ts';
import { gorgLayoutV2 } from '../src/scripts/walk/v2/gorgLayout.ts';
import { TramState, CartRushState } from '../src/scripts/walk/gorgLogic.ts';

describe('/walk v2 Canal i Galeria (Gorg)', () => {
  it('keeps the TownMapV2 schema valid with gorg surfaces and anchors', () => {
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('places all gorg anchors on dry surfaces and outside galeria and pavello', () => {
    const ids = [
      'canal', 'galeria', 'pavello', 'pipica5', 'pipica5-bowl', 'fountain-gorg',
      'gorg-shopper', 'gorg-bag', 'gorg-baller', 'gorg-hoop', 'gorg-commuter',
    ];
    const gorg = TOWN_MAP_V2.districts.find((d) => d.id === 'gorg');
    assert.ok(gorg);
    for (const id of ids) {
      const a = findAnchorV2(TOWN_MAP_V2, id);
      assert.ok(a, `missing anchor ${id}`);
      if (id !== 'galeria' && id !== 'pavello') {
        assert.equal(sampleWaterV2(TOWN_MAP_V2, a.x, a.z, a.y ?? 0.12), null, `anchor ${id} is in water`);
        for (const p of gorg.parcels) {
          const inside: boolean = a.x >= p.x0 && a.x <= p.x1 && a.z >= p.z0 && a.z <= p.z1;
          assert.equal(inside, false, `anchor ${id} overlaps parcel ${p.id}`);
        }
      }
    }
  });

  it('keeps bridges, court, pipica5, and tramway walkable and dry', () => {
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 484, 55, 0.6) - 0.6) < 0.01);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 484, 115, 0.6) - 0.6) < 0.01);
    assert.equal(sampleWaterV2(TOWN_MAP_V2, 484, 55, 0.6), null);
    assert.equal(sampleWaterV2(TOWN_MAP_V2, 484, 115, 0.6), null);
    assert.equal(sampleWaterV2(TOWN_MAP_V2, 484, 85, 0.12), -1.6);
    assert.equal(sampleWaterV2(TOWN_MAP_V2, 530, 101, 0.12), null);
    assert.equal(sampleWaterV2(TOWN_MAP_V2, 517, 53, 0.12), null);
  });

  it('runs TramState through dwell, departure, turnaround, and return at v2 coordinates', () => {
    const L = gorgLayoutV2(TOWN_MAP_V2);
    const tram = new TramState(L.tram);
    assert.equal(tram.x, L.tram.stopX);
    let departed = false;
    let arrived = false;
    for (let i = 0; i < 800; i++) {
      const ev = tram.step(0.05, { x: 484, z: 55 });
      if (ev.departed) departed = true;
      if (ev.arrived && departed) {
        arrived = true;
        break;
      }
    }
    assert.equal(departed, true);
    assert.equal(arrived, true);
  });

  it('runs CartRushState on the Galeria esplanade without overlapping galeria or canal', () => {
    const L = gorgLayoutV2(TOWN_MAP_V2);
    const gorg = TOWN_MAP_V2.districts.find((d) => d.id === 'gorg')!;
    const galeria = gorg.parcels.find((p) => p.id === 'galeria')!;
    const canal = gorg.surfaces.find((s) => s.id === 'gorg-canal')!;
    for (const lx of L.carts.lanes) {
      assert.ok(lx > galeria.x1 && lx < canal.x0, `lane ${lx} outside esplanade`);
    }

    const rush = new CartRushState(L.carts);
    assert.equal(rush.canTrigger({ x: L.carts.lanes[1], z: 112 }, false), true);
    rush.start(L.carts.lanes[1]);
    assert.equal(rush.active, true);
    const ev = rush.step(0.1, { x: L.carts.safeEastX + 0.5, z: 112 });
    assert.equal(ev.escaped, true);
    assert.equal(rush.survivedOnce, true);
  });
});
