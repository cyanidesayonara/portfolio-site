import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import { validateTownMapV2 } from '../src/scripts/walk/v2/schema.ts';
import { findAnchorV2 } from '../src/scripts/walk/v2/anchors.ts';
import { sampleWaterV2 } from '../src/scripts/walk/v2/worldPhysics.ts';
import { fabricaLayoutV2 } from '../src/scripts/walk/v2/fabricaLayout.ts';
import { BinRushState, ShutterState } from '../src/scripts/walk/fabricaLogic.ts';

describe('/walk v2 La Fàbrica', () => {
  it('keeps the TownMapV2 schema valid with fabrica anchors', () => {
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('places all new fabrica anchors on dry land and outside all parcels', () => {
    const ids = [
      'fabrica-ave', 'fabrica-chimney', 'pipica7', 'pipica7-bowl', 'fountain-fabrica',
      'fabrica-baker', 'fabrica-bread', 'fabrica-kid', 'fabrica-ball', 'fabrica-shop', 'fabrica-shopkeeper',
    ];
    const fab = TOWN_MAP_V2.districts.find((d) => d.id === 'fabrica');
    assert.ok(fab);
    for (const id of ids) {
      const a = findAnchorV2(TOWN_MAP_V2, id);
      assert.ok(a, `missing anchor ${id}`);
      assert.equal(sampleWaterV2(TOWN_MAP_V2, a.x, a.z, 0.12), null, `anchor ${id} is in water`);
      for (const p of fab.parcels) {
        const inside: boolean = a.x >= p.x0 && a.x <= p.x1 && a.z >= p.z0 && a.z <= p.z1;
        assert.equal(inside, false, `anchor ${id} overlaps parcel ${p.id}`);
      }
    }
  });

  it('runs BinRushState on v2 Avinguda de la Fàbrica and survives in the center strip', () => {
    const L = fabricaLayoutV2(TOWN_MAP_V2);
    const rush = new BinRushState(L.bins);
    assert.equal(rush.canTrigger({ x: L.bins.avenue.midX, z: 132 }, false), true);
    rush.start(L.bins.avenue.midX);
    assert.equal(rush.active, true);

    let survived = false;
    for (let i = 0; i < 800 && !survived; i++) {
      const ev = rush.step(0.05, { x: L.bins.avenue.midX, z: 120 });
      if (ev.survived) survived = true;
    }
    assert.equal(survived, true);
    assert.equal(rush.survivedOnce, true);
  });

  it('handles ShutterState notice, closing, and bark save', () => {
    const s = new ShutterState();
    assert.equal(s.notice(5), true);
    assert.equal(s.phase, 'closing');
    s.step(1.0);
    assert.equal(s.bark(4), true);
    assert.equal(s.phase, 'saved');
  });
});
