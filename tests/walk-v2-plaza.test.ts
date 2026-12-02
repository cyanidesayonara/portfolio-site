import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import { validateTownMapV2 } from '../src/scripts/walk/v2/schema.ts';
import { findAnchorV2 } from '../src/scripts/walk/v2/anchors.ts';
import { sampleWaterV2 } from '../src/scripts/walk/v2/worldPhysics.ts';
import { CastellersState } from '../src/scripts/walk/castellersLogic.ts';
import { plazaLayoutV2 } from '../src/scripts/walk/v2/plazaLayout.ts';

describe('/walk v2 Plaça del Mercat', () => {
  it('keeps the TownMapV2 schema valid with the plaza anchors', () => {
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('places all new plaza anchors on dry land and outside all parcels', () => {
    const ids = ['castellers', 'butcher', 'kiosk', 'grandpa', 'terrace', 'fountain-plaza', 'pipica2-bowl'];
    const plaza = TOWN_MAP_V2.districts.find((d) => d.id === 'plaza');
    assert.ok(plaza);
    for (const id of ids) {
      const a = findAnchorV2(TOWN_MAP_V2, id);
      assert.ok(a, `missing anchor ${id}`);
      assert.equal(sampleWaterV2(TOWN_MAP_V2, a.x, a.z, 0), null, `anchor ${id} is in water`);
      for (const p of plaza.parcels) {
        const inside: boolean = a.x >= p.x0 && a.x <= p.x1 && a.z >= p.z0 && a.z <= p.z1;
        assert.equal(inside, false, `anchor ${id} overlaps parcel ${p.id}`);
      }
    }
  });

  it('keeps tables, regular, grab spot, and alleyX in valid open spaces', () => {
    const L = plazaLayoutV2(TOWN_MAP_V2);
    for (const [tx, tz] of L.tables) {
      assert.ok(tx > L.terrace.x0 && tx < L.terrace.x1, `table x ${tx} outside terrace`);
      assert.ok(tz > L.terrace.z0 && tz < L.terrace.z1, `table z ${tz} outside terrace`);
    }
    assert.ok(L.regular.x > L.pipica.x0 && L.regular.x < L.pipica.x1);
    assert.ok(L.regular.z > L.pipica.z0 && L.regular.z < L.pipica.z1);
    assert.ok(L.grab.z < L.stall.z0, 'grab spot should be in front of the butcher stall');
    assert.ok(L.alleyX > L.market.x1 && L.alleyX < 44, 'alleyX should sit in the open east/west alley');
  });

  it('runs CastellersState at v2 coordinates (build, cheer on aleta, topple on double-bark)', () => {
    const L = plazaLayoutV2(TOWN_MAP_V2);
    const c = new CastellersState(L.castellers);
    const near = { x: L.castellers.x - 3, z: L.castellers.z };
    for (let i = 0; i < 400 && c.state !== 'aleta'; i++) c.step(0.05, near);
    assert.equal(c.state, 'aleta');
    assert.equal(c.bark(near.x, near.z), 'cheer');
    assert.equal(c.crownedOnce, true);

    const c2 = new CastellersState(L.castellers);
    for (let i = 0; i < 100 && c2.state !== 'rising'; i++) c2.step(0.05, near);
    assert.equal(c2.bark(near.x, near.z), 'wobble');
    assert.equal(c2.bark(near.x, near.z), 'toppled');
  });
});
