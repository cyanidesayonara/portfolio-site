import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import { validateTownMapV2 } from '../src/scripts/walk/v2/schema.ts';
import { findAnchorV2 } from '../src/scripts/walk/v2/anchors.ts';
import { sampleFloorV2, sampleWaterV2 } from '../src/scripts/walk/v2/worldPhysics.ts';
import { rondaLayoutV2 } from '../src/scripts/walk/v2/rondaLayout.ts';
import { TrafficState, ScooterRushState } from '../src/scripts/walk/rondaLogic.ts';

describe('/walk v2 Ronda i Parc', () => {
  it('keeps the TownMapV2 schema valid with ronda surfaces and anchors', () => {
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('places all ronda anchors on dry surfaces and above the trench', () => {
    const ids = [
      'ronda-bridge', 'pipica6', 'pipica6-bowl', 'fountain-ronda',
      'ronda-skater', 'ronda-deck', 'ronda-timid', 'ronda-fetcher', 'ronda-ball',
    ];
    for (const id of ids) {
      const a = findAnchorV2(TOWN_MAP_V2, id);
      assert.ok(a, `missing anchor ${id}`);
      assert.equal(sampleWaterV2(TOWN_MAP_V2, a.x, a.z, 0.35), null, `anchor ${id} is in water`);
      assert.ok(sampleFloorV2(TOWN_MAP_V2, a.x, a.z, 0.35) >= 0.12, `anchor ${id} fell into trench`);
    }
  });

  it('samples pont-vianants, trench, park, skate pad, and pipica6 elevations cleanly', () => {
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 487, 389, 0.35) - 0.35) < 0.01);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 450, 389, -4.0) - (-4.0)) < 0.01);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 513, 428, 0.12) - 0.12) < 0.01);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 453, 440, 0.12) - 0.12) < 0.01);
  });

  it('loops TrafficState vehicles across v2 trench lanes', () => {
    const L = rondaLayoutV2(TOWN_MAP_V2);
    const traffic = new TrafficState(L.traffic);
    assert.equal(traffic.vehicles.length, 6);
    for (const v of traffic.vehicles) {
      assert.ok(v.x >= L.traffic.x0 && v.x <= L.traffic.x1);
      assert.ok(L.traffic.laneZ.includes(v.z));
    }
    let totalPassed = 0;
    for (let i = 0; i < 400; i++) {
      totalPassed += traffic.step(0.1).passed;
    }
    assert.ok(totalPassed > 0);
  });

  it('triggers, warns, and resolves ScooterRushState on v2 overpass coordinates', () => {
    const L = rondaLayoutV2(TOWN_MAP_V2);
    const rush = new ScooterRushState(L.scooters);
    assert.equal(rush.canTrigger({ x: 487, z: 375 }, false), true);
    rush.start(487);
    assert.equal(rush.active, true);

    let started = false;
    for (let i = 0; i < 40 && !started; i++) {
      if (rush.step(0.05, { x: 487, z: 385 }).startedRush) started = true;
    }
    assert.equal(started, true);

    const esc = rush.step(0.05, { x: 487, z: L.scooters.safeNorthZ + 1 });
    assert.equal(esc.escaped, true);
    assert.equal(rush.survivedOnce, true);
  });
});
