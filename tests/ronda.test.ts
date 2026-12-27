import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RONDA_GROUND_Y, inRondaPark, inRondaPipica, inRondaSkate, onRondaCrossing, rondaFloor, rondaSurface } from '../src/scripts/walk/rondaGeom.ts';
import { ROUNDABOUT } from '../src/scripts/walk/avenueGeom.ts';
import { ScooterRushState, SCOOTER_LANES } from '../src/scripts/walk/rondaLogic.ts';

const distToBounds = (b: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) =>
  Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

describe('Ronda / Parc geometry and streaming bounds', () => {
  it('is level across the avenue and its crossing, and knows its surfaces', () => {
    for (const [x, z] of [[-195, 140], [-200, 140], [-120, 146], [-165, 126], [-176, 170]]) assert.equal(rondaFloor(x, z), RONDA_GROUND_Y);
    assert.equal(onRondaCrossing(-195, 140), true);
    assert.equal(onRondaCrossing(-176, 140), false);

    // Sixth pipicà seaward of the avenue, skate pad inland of it
    assert.equal(inRondaPipica(-210, 120), true);
    assert.equal(inRondaPipica(-195, 120), false);
    assert.equal(rondaSurface(-210, 120), 'sand');

    assert.equal(inRondaSkate(-158, 166), true);
    assert.equal(rondaSurface(-158, 166), 'paving');

    assert.equal(inRondaPark(-180, 170), true);
    assert.equal(rondaSurface(-180, 170), 'paving');

    assert.equal(inRondaPark(ROUNDABOUT.x, 170), false, 'the street to Màgica is not lawn');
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

describe('Ronda ScooterRushState', () => {
  it('scooter rush triggers on the south approach, hits stationary targets, and escapes when sidestepped', () => {
    const c = new ScooterRushState();
    const dog = { x: -195.0, z: 128.0 };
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
    assert.equal(c.tryBarkStart({ x: -195, z: 128 }, false), true);
    const escaped = c.step(0.05, { x: -212.0, z: 128.0 });
    assert.equal(escaped.escaped, true);
    assert.equal(c.survivedOnce, true);
  });
});
