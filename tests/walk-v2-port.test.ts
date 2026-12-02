import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import { validateTownMapV2 } from '../src/scripts/walk/v2/schema.ts';
import { findAnchorV2 } from '../src/scripts/walk/v2/anchors.ts';
import { sampleFloorV2, sampleWaterV2 } from '../src/scripts/walk/v2/worldPhysics.ts';
import { portLayoutV2 } from '../src/scripts/walk/v2/portLayout.ts';
import { KickaboutState } from '../src/scripts/walk/kickaboutLogic.ts';
import { SwellChaseState, onBreakwaterAt } from '../src/scripts/walk/swellLogic.ts';

describe('/walk v2 El Port', () => {
  it('keeps the TownMapV2 schema valid with the port surfaces and anchors', () => {
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('places all port anchors on dry surfaces and outside capitania', () => {
    const ids = [
      'port', 'pipica4', 'pipica4-bowl', 'fountain-port',
      'port-sailor', 'port-buoy', 'port-fisherman', 'port-crates', 'port-kickabout', 'lighthouse',
    ];
    const port = TOWN_MAP_V2.districts.find((d) => d.id === 'port');
    assert.ok(port);
    for (const id of ids) {
      const a = findAnchorV2(TOWN_MAP_V2, id);
      assert.ok(a, `missing anchor ${id}`);
      assert.equal(sampleWaterV2(TOWN_MAP_V2, a.x, a.z, a.y ?? 0.12), null, `anchor ${id} is in water`);
      for (const p of port.parcels) {
        const inside: boolean = a.x >= p.x0 && a.x <= p.x1 && a.z >= p.z0 && a.z <= p.z1;
        assert.equal(inside, false, `anchor ${id} overlaps parcel ${p.id}`);
      }
    }
  });

  it('slopes smoothly up espigo-ramp, down pontoon ramps, and over canal-footbridge', () => {
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 422, -25, 0.12) - 0.12) < 0.01);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 422, -30, 0.36) - 0.36) < 0.02);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 422, -40, 0.6) - 0.6) < 0.01);

    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 555, -29, -0.2) - (-0.215)) < 0.02);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 555, -56, -0.55) - (-0.55)) < 0.01);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 519, -56, -0.55) - (-0.55)) < 0.01);
    assert.ok(Math.abs(sampleFloorV2(TOWN_MAP_V2, 484, -13, 0.8) - 0.8) < 0.01);

    assert.equal(sampleWaterV2(TOWN_MAP_V2, 555, -56, -0.55), null);
    assert.equal(sampleWaterV2(TOWN_MAP_V2, 519, -56, -0.55), null);
    assert.equal(sampleWaterV2(TOWN_MAP_V2, 484, -13, 0.8), null);

    const L = portLayoutV2(TOWN_MAP_V2);
    for (const [bx, bz] of L.boats) {
      assert.equal(sampleWaterV2(TOWN_MAP_V2, bx, bz, L.waterY), L.waterY, `boat at (${bx}, ${bz}) not in water`);
    }
  });

  it('runs KickaboutState at v2 quay coordinates without overlapping capitania', () => {
    const L = portLayoutV2(TOWN_MAP_V2);
    const port = TOWN_MAP_V2.districts.find((d) => d.id === 'port')!;
    const cap = port.parcels.find((p) => p.id === 'capitania')!;
    const overlapX = L.kickabout.area.x1 >= cap.x0 && L.kickabout.area.x0 <= cap.x1;
    const overlapZ = L.kickabout.area.z1 >= cap.z0 && L.kickabout.area.z0 <= cap.z1;
    assert.equal(overlapX && overlapZ, false);

    const k = new KickaboutState(1, L.kickabout);
    k.start();
    let won = false;
    for (let i = 0; i < 600 && !won; i++) {
      const dogZ = k.ball.live ? k.ball.z : (L.kickabout.goal.z0 + L.kickabout.goal.z1) / 2;
      const ev = k.step(0.05, { x: L.kickabout.goal.x, z: dogZ, y: 0 });
      if (ev.won) won = true;
    }
    assert.equal(won, true);
    assert.equal(k.wonOnce, true);
  });

  it('triggers, warns, and resolves SwellChaseState on v2 breakwater coordinates', () => {
    const L = portLayoutV2(TOWN_MAP_V2);
    assert.equal(onBreakwaterAt(422, -100, L.swell), true);
    assert.equal(onBreakwaterAt(504, -156, L.swell), true);
    assert.equal(onBreakwaterAt(453, -13, L.swell), false);

    const s = new SwellChaseState(L.swell);
    assert.equal(s.canTrigger(422, -90, false, false), false);
    assert.equal(s.canTrigger(422, -85, false, false), true);
    s.start(422, -85);
    assert.equal(s.active, true);

    const res = s.step(0.1, { x: 422, z: L.swell.rampZ1 + 1 }, { x: 422, z: L.swell.rampZ1 + 1 });
    assert.equal(res, 'escaped');
  });
});
