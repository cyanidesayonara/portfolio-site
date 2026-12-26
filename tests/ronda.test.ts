import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RONDA_GROUND_Y, inRondaPark, inRondaPipica, inRondaSkate, onRondaCrossing, rondaFloor, rondaSurface } from '../src/scripts/walk/rondaGeom.ts';
import { CROSSING, LANES, ROAD, ROUNDABOUT, laneZ, onRoad } from '../src/scripts/walk/avenueGeom.ts';
import { TrafficState, ScooterRushState, SCOOTER_LANES } from '../src/scripts/walk/rondaLogic.ts';

const distToBounds = (b: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) =>
  Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

describe('Ronda / Parc geometry and streaming bounds', () => {
  it('is level across the avenue and its crossing, and knows its surfaces', () => {
    for (const [x, z] of [[-183, 140], [-200, 140], [-120, 146], [-165, 126]]) assert.equal(rondaFloor(x, z), RONDA_GROUND_Y);
    assert.equal(onRondaCrossing(-183, 140), true);
    assert.equal(onRondaCrossing(-165, 140), false);

    // Sixth pipicà seaward of the avenue, skate pad inland of it
    assert.equal(inRondaPipica(-210, 120), true);
    assert.equal(inRondaPipica(-195, 120), false);
    assert.equal(rondaSurface(-210, 120), 'sand');

    assert.equal(inRondaSkate(-158, 166), true);
    assert.equal(rondaSurface(-158, 166), 'paving');

    assert.equal(inRondaPark(-180, 170), true);
    assert.equal(rondaSurface(-180, 170), 'paving');

    assert.equal(inRondaPark(ROUNDABOUT.x, 151), false, 'the roundabout is not lawn');
  });

  it('keeps ronda beyond warm distance at spawn and unloads the hill from the far side of ronda', () => {
    const raw = JSON.parse(
      readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'),
    ) as { districts: { id: string; bounds: { x0: number; x1: number; z0: number; z1: number } }[] };
    const ronda = raw.districts.find((d) => d.id === 'ronda');
    const hill = raw.districts.find((d) => d.id === 'hill');
    assert.ok(ronda && hill);

    assert.ok(distToBounds(ronda.bounds, -22, -3.4) > 80);
    // Far corner of Ronda, inland of the port at +x: the hill fully unloads (Streamer.unloadAt = 170).
    assert.ok(distToBounds(hill.bounds, 360, 120) > 170);
  });
});

describe('Ronda TrafficState & ScooterRushState', () => {
  it('keeps every lane on the roadway, keeping right, and clear of the island', () => {
    for (const l of LANES) for (let x = -330; x <= 10; x += 0.5) {
      const z = laneZ(l, x), d = Math.hypot(x - ROUNDABOUT.x, z - ROUNDABOUT.z);
      assert.ok(onRoad(x, z), `lane ${l.off} at ${x}`);
      assert.ok(d > ROUNDABOUT.island + 1.2, `lane ${l.off} at ${x} clips the island`);
      // Driving toward +x, right is toward +z.
      assert.ok((z - ROAD.z) * l.dir > 0);
    }
  });

  it('runs the avenue end to end without a car driving into another', () => {
    const t = new TrafficState();
    let passed = 0;
    for (let i = 0; i < 6000; i++) {
      passed += t.step(1 / 60).passed;
      for (const v of t.vehicles) for (const o of t.vehicles) if (o !== v && o.lane === v.lane) assert.ok(Math.abs(o.x - v.x) > o.half + v.half + 0.5, 'bumper to bumper');
    }
    assert.ok(passed > 10, `${passed} went through`);
  });

  it('stops before the crossing while somebody is on it, and goes again after', () => {
    const t = new TrafficState();
    for (let i = 0; i < 3000; i++) {
      // Nobody steps out in front of a car already on the crossing: it drives on off it first.
      t.step(1 / 60, [{ x: -183, z: 131 }]);
      if (i > 300) for (const v of t.vehicles) assert.ok(v.x + v.half < CROSSING.x0 || v.x - v.half > CROSSING.x1, `a ${v.kind} is on the crossing`);
    }
    assert.ok(t.vehicles.some((v) => v.now === 0), 'somebody waits');
    const at = t.vehicles.map((v) => v.x);
    for (let i = 0; i < 300; i++) t.step(1 / 60);
    assert.ok(t.vehicles.every((v, i) => v.x !== at[i]), 'and drives on');
  });

  it('stops for a dog standing in the road, and honks after a while', () => {
    const t = new TrafficState(), dog = { x: -120, z: laneZ(LANES[2], -120) };
    let honks = 0;
    for (let i = 0; i < 2400; i++) {
      if (t.step(1 / 60, [dog]).honk) honks++;
      for (const v of t.vehicles) if (i > 200 && Math.abs(laneZ(LANES[v.lane], dog.x) - dog.z) < 1.5) assert.ok(Math.abs(v.x - dog.x) > v.half, 'nobody drives over her');
    }
    assert.ok(honks > 0 && honks < 8, `${honks} honks`);
  });

  it('scooter rush triggers on the south approach, hits stationary targets, and escapes when sidestepped', () => {
    const c = new ScooterRushState();
    const dog = { x: -183.0, z: 128.0 };
    assert.equal(c.canTrigger(dog, false), true);
    c.start(dog.x);
    assert.equal(c.active, true);
    assert.equal(c.phase, 'warning');

    let hitEv: { x: number; z: number } | null = null;
    for (let i = 0; i < 160 && !hitEv; i++) {
      hitEv = c.step(0.05, dog).hit;
    }
    assert.ok(hitEv !== null);
    assert.equal(Math.abs(hitEv.x - SCOOTER_LANES[1]) < 0.01, true);
    assert.equal(c.active, false);

    while (c.cooldown > 0) c.step(1.0, { x: 0, z: 0 });
    assert.equal(c.tryBarkStart({ x: -183, z: 128 }, false), true);
    const escaped = c.step(0.05, { x: -201.0, z: 128.0 });
    assert.equal(escaped.escaped, true);
    assert.equal(c.survivedOnce, true);
  });
});
