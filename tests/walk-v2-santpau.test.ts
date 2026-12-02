import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import { validateTownMapV2 } from '../src/scripts/walk/v2/schema.ts';
import { findAnchorV2 } from '../src/scripts/walk/v2/anchors.ts';
import { sampleWaterV2 } from '../src/scripts/walk/v2/worldPhysics.ts';
import { santpauLayoutV2 } from '../src/scripts/walk/v2/santpauLayout.ts';
import { BottleRushState, EsmoletState, ListenState } from '../src/scripts/walk/santpauLogic.ts';

describe('/walk v2 Sant Pau i Prim', () => {
  it('keeps the TownMapV2 schema valid with santpau anchors', () => {
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('places all santpau anchors on dry land and outside all parcels', () => {
    const ids = [
      'sant-pau', 'prim', 'placeta', 'pipica8', 'pipica8-bowl', 'fountain-santpau',
      'santpau-neighbor', 'santpau-sheet', 'santpau-musician', 'santpau-esmolet',
    ];
    const sp = TOWN_MAP_V2.districts.find((d) => d.id === 'santpau');
    assert.ok(sp);
    for (const id of ids) {
      const a = findAnchorV2(TOWN_MAP_V2, id);
      assert.ok(a, `missing anchor ${id}`);
      assert.equal(sampleWaterV2(TOWN_MAP_V2, a.x, a.z, 0.12), null, `anchor ${id} is in water`);
      for (const p of sp.parcels) {
        const inside: boolean = a.x >= p.x0 && a.x <= p.x1 && a.z >= p.z0 && a.z <= p.z1;
        assert.equal(inside, false, `anchor ${id} overlaps parcel ${p.id}`);
      }
    }
  });

  it('runs BottleRushState on v2 Carrer de Sant Pau and survives in the center strip', () => {
    const L = santpauLayoutV2(TOWN_MAP_V2);
    const rush = new BottleRushState(L.bottles);
    assert.equal(rush.canTrigger({ x: L.bottles.street.midX, z: 175 }, false), true);
    rush.start(L.bottles.street.midX);
    assert.equal(rush.active, true);

    let survived = false;
    for (let i = 0; i < 1200 && !survived; i++) {
      const ev = rush.step(0.05, { x: L.bottles.street.midX, z: 170 });
      if (ev.survived) survived = true;
    }
    assert.equal(survived, true);
    assert.equal(rush.survivedOnce, true);
  });

  it('handles EsmoletState whistle + bark and ListenState still listen', () => {
    const e = new EsmoletState();
    assert.equal(e.whistling, true);
    assert.equal(e.bark(4), true);
    assert.equal(e.answered, true);

    const l = new ListenState();
    let done = false;
    for (let i = 0; i < 100 && !done; i++) {
      if (l.step(0.1, 1.5, 0.1)) done = true;
    }
    assert.equal(done, true);
  });
});
