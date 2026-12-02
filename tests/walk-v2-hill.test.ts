import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import { validateTownMapV2 } from '../src/scripts/walk/v2/schema.ts';
import { findAnchorV2 } from '../src/scripts/walk/v2/anchors.ts';
import { sampleFloorV2, sampleWaterV2 } from '../src/scripts/walk/v2/worldPhysics.ts';
import { TRIP_STATUE } from '../src/scripts/walk/schoolTripLogic.ts';
import { SENGLARS_START_Z, SENGLARS_END_Z } from '../src/scripts/walk/senglarsLogic.ts';
import { hillLayoutV2, straySpotsV2 } from '../src/scripts/walk/v2/hillLayout.ts';

describe('/walk v2 Dalt de la Vila', () => {
  it('keeps the TownMapV2 schema valid with the new hill anchors', () => {
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('places the new hill anchors on dry land and outside all parcels', () => {
    const ids = ['school-trip', 'senglars', 'fountain-hill', 'pipica3-bowl'];
    const hill = TOWN_MAP_V2.districts.find((d) => d.id === 'hill');
    assert.ok(hill);
    for (const id of ids) {
      const a = findAnchorV2(TOWN_MAP_V2, id);
      assert.ok(a, `missing anchor ${id}`);
      assert.equal(sampleWaterV2(TOWN_MAP_V2, a.x, a.z, 0), null, `anchor ${id} is in water`);
      for (const p of hill.parcels) {
        const inside: boolean = a.x >= p.x0 && a.x <= p.x1 && a.z >= p.z0 && a.z <= p.z1;
        assert.equal(inside, false, `anchor ${id} overlaps parcel ${p.id}`);
      }
    }
  });

  it('maps school trip onto mid-terrace (5.2 m) and senglars onto the hill climb', () => {
    const L = hillLayoutV2(TOWN_MAP_V2);
    const statueX = TRIP_STATUE.x + L.tripOffset.dx;
    const statueZ = TRIP_STATUE.z + L.tripOffset.dz;
    assert.equal(sampleFloorV2(TOWN_MAP_V2, statueX, statueZ, 6), L.midY);

    const yTop = L.senglarsFloor!(0, SENGLARS_START_Z);
    const yBot = L.senglarsFloor!(0, SENGLARS_END_Z);
    assert.ok(yTop > yBot, `expected senglars start (${yTop}) higher than end (${yBot})`);
  });

  it('places all 4 stray cats on dry land inside hill bounds', () => {
    const hill = TOWN_MAP_V2.districts.find((d) => d.id === 'hill')!;
    const spots = straySpotsV2();
    assert.equal(spots.length, 4);
    for (const s of spots) {
      assert.ok(s.x >= hill.bounds.x0 && s.x <= hill.bounds.x1 && s.z >= hill.bounds.z0 && s.z <= hill.bounds.z1);
      assert.equal(sampleWaterV2(TOWN_MAP_V2, s.x, s.z, 10), null);
    }
  });
});
