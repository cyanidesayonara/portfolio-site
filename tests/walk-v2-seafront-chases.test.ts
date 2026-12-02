import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import { validateTownMapV2 } from '../src/scripts/walk/v2/schema.ts';
import { findAnchorV2 } from '../src/scripts/walk/v2/anchors.ts';
import { sampleWaterV2 } from '../src/scripts/walk/v2/worldPhysics.ts';
import { DimoniState, DIMONI_MAX_PLAYER_HITS } from '../src/scripts/walk/dimoniLogic.ts';
import { TabalersState, TABALERS_BEAT_DUR } from '../src/scripts/walk/tabalersLogic.ts';
import { dimoniLayoutV2, tabalersLayoutV2, seafrontEventsLayoutV2 } from '../src/scripts/walk/v2/seafrontEventsLayout.ts';

describe('/walk v2 seafront chases & set-piece anchors', () => {
  it('keeps the TownMapV2 schema valid with the new anchors', () => {
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('places all 5 seafront event anchors on dry land and outside all parcels', () => {
    const ids = ['dimoni', 'fish-bucket', 'correfoc', 'tabalers', 'sweeper'];
    for (const id of ids) {
      const a = findAnchorV2(TOWN_MAP_V2, id);
      assert.ok(a, `missing anchor ${id}`);
      assert.equal(sampleWaterV2(TOWN_MAP_V2, a.x, a.z, 0), null, `anchor ${id} is in water`);
      const dist = TOWN_MAP_V2.districts.find((d) => d.id === a.districtId);
      assert.ok(dist, `missing district for ${id}`);
      for (const p of dist.parcels) {
        const inside: boolean = a.x >= p.x0 && a.x <= p.x1 && a.z >= p.z0 && a.z <= p.z1;
        assert.equal(inside, false, `anchor ${id} overlaps parcel ${p.id}`);
      }
    }
  });

  it('places El Dimoni close enough to the waterline that Millie stays soaked to douse it', () => {
    const layout = dimoniLayoutV2(TOWN_MAP_V2);
    const distFromShore = Math.abs(layout.pos.z - (-85)) - 9.5;
    const travelSec = distFromShore / 3.0;
    const wetLeft = 1.0 - travelSec * 0.25;
    assert.ok(wetLeft >= 0.35, `expected wetLeft >= 0.35, got ${wetLeft.toFixed(2)}`);
  });

  it('runs El Dimoni Gegant phases, counter-barks, and boardwalk flee in v2 coordinates', () => {
    const layout = dimoniLayoutV2(TOWN_MAP_V2);
    const dimoni = new DimoniState(layout);
    dimoni.start();
    assert.equal(dimoni.state, 'active');

    assert.equal(dimoni.tryDouse(layout.pos.x + 2, layout.pos.z, 0), 'dry');
    assert.equal(dimoni.tryDouse(layout.pos.x + 2, layout.pos.z, 1), 'hit');
    assert.equal(dimoni.phase, 2);

    const devils = [{ x: layout.pos.x + 4.5, z: layout.pos.z }];
    dimoni.step(1.2, { x: layout.pos.x + 4, z: layout.pos.z }, []);
    assert.equal(dimoni.tryDevilCounter(layout.pos.x + 3.5, layout.pos.z, devils), 'hit');
    assert.equal(dimoni.phase, 3);

    assert.equal(dimoni.tryDouse(layout.pos.x, layout.pos.z + 5, 0.8), 'defeated');
    assert.equal(dimoni.state, 'defeated');

    dimoni.start();
    const fled = dimoni.step(0.05, { x: layout.pos.x, z: -28 }, []);
    assert.equal(fled.fled, true);
    assert.equal(dimoni.state, 'dormant');

    const dm = new DimoniState(layout);
    dm.start();
    for (let h = 1; h <= DIMONI_MAX_PLAYER_HITS; h++) {
      dm.hitsCooldown = 0;
      const ev = dm.step(0.02, { x: layout.pos.x, z: layout.pos.z }, [{ x: layout.pos.x, z: layout.pos.z }]);
      assert.equal(ev.playerHit, 'devil');
      if (h === DIMONI_MAX_PLAYER_HITS) assert.equal(ev.bossWon, true);
    }
    assert.equal(dm.state, 'victory');
  });

  it('runs Rambla Tabalers patrol, downbeat spook, and bark calm in v2 coordinates', () => {
    const layout = tabalersLayoutV2(TOWN_MAP_V2);
    const squad = new TabalersState(layout);
    assert.equal(squad.x, layout.startX);
    assert.equal(squad.z, layout.z);

    let spooked = false;
    for (let i = 0; i < 30; i++) {
      const ev = squad.step(TABALERS_BEAT_DUR / 10, { x: squad.x, z: squad.z }, false);
      if (ev.spooked) spooked = true;
    }
    assert.ok(squad.x >= layout.x0 && squad.x <= layout.x1);
    assert.ok(spooked, 'expected downbeat near squad to spook un-braved Millie');

    assert.equal(squad.tryBarkBrave(squad.x + 2, squad.z), 'calmed');
    for (let i = 0; i < 20; i++) {
      const ev = squad.step(TABALERS_BEAT_DUR / 10, { x: squad.x, z: squad.z }, false);
      assert.equal(ev.spooked, false);
    }
  });

  it('derives consistent bike lane and chase bounds', () => {
    const ev = seafrontEventsLayoutV2(TOWN_MAP_V2);
    assert.ok(ev.bikeLane.xMin < ev.bikeLane.xMax);
    assert.ok(ev.sweeper.z0 < ev.sweeper.z1);
    assert.ok(ev.correfoc.x1 < ev.correfoc.x0);
    assert.ok(ev.fishBucket.diveBounds.z0 < ev.fishBucket.diveBounds.z1);
  });
});
