import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GORG_CANAL,
  GORG_GALLERY,
  GORG_T4,
  GORG_GROUND_Y,
  GORG_WATER_Y,
  gorgFloor,
  gorgSurface,
  inGorgCourt,
  inGorgPipica,
  onGorgBridge,
} from '../src/scripts/walk/gorgGeom.ts';
import { CANAL_STREET } from '../src/scripts/walk/townRoadsGeom.ts';
import { CIRCUITS } from '../src/scripts/walk/townRoadsGeom.ts';
import { RONDA_DX, AVENUE_DZ } from '../src/scripts/walk/marinaOffset.ts';
import { ROUNDABOUT } from '../src/scripts/walk/avenueGeom.ts';
import { TRAM, TRAM_CROSSING, TRAM_PLATFORM, TRAM_SHELTER, TRAM_STRIP } from '../src/scripts/walk/tramGeom.ts';
import { TramState, CartRushState, CART_LANES } from '../src/scripts/walk/gorgLogic.ts';

const distToBounds = (b: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) =>
  Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

describe('Gorg (Canal i Galeria) geometry and streaming bounds', () => {
  it('computes floor heights and surfaces across canal, white bridge, court, and pipica 5', () => {
    assert.equal(onGorgBridge(-170, 44), true);
    assert.equal(onGorgBridge(-170, 24), false);
    assert.equal(onGorgBridge(-170, 66), false);
    assert.equal(gorgFloor(-170, 44), GORG_GROUND_Y);
    assert.equal(gorgSurface(-170, 44), 'paving');

    // Deep canal water on both sides of it
    for (const z of [24, 66]) {
      assert.ok(gorgFloor(-170, z) < GORG_WATER_Y);
      assert.equal(gorgSurface(-170, z), 'water');
    }

    // Fifth pipicà & streetball court
    assert.equal(inGorgPipica(-149, 26), true);
    assert.equal(inGorgPipica(-140, 26), false);
    assert.equal(gorgSurface(-149, 26), 'sand');

    assert.equal(inGorgCourt(-135, 64), true);
    assert.equal(inGorgCourt(-150, 64), false);
    assert.equal(gorgSurface(-183, 64), 'paving');
    // Carrer de la Indústria runs over it with a pavement on each side.
    const b = GORG_CANAL.bridge, road = CANAL_STREET;
    assert.ok(road.z - road.half - b.z0 > 1.8 && b.z1 - road.z - road.half > 1.8);
    assert.ok(GORG_GALLERY.z0 > b.z1 && GORG_T4.z1 < b.z0, 'clear of the Galeria and the strip kept for the T4');
  });

  it('keeps gorg beyond warm distance at spawn and unloads the hill from the far side of gorg', () => {
    const raw = JSON.parse(
      readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'),
    ) as { districts: { id: string; bounds: { x0: number; x1: number; z0: number; z1: number } }[] };
    const gorg = raw.districts.find((d) => d.id === 'gorg');
    const hill = raw.districts.find((d) => d.id === 'hill');
    assert.ok(gorg && hill);

    assert.ok(distToBounds(gorg.bounds, -22, -3.4) > 80);
    // Gorg sits inland of the port at +x, the hill toward -x: it fully unloads (Streamer.unloadAt = 170).
    assert.ok(distToBounds(hill.bounds, 340, 64) > 170);
  });
});

describe('Gorg TramState & CartRushState', () => {
  it('tram departs its last stop, runs off toward Barcelona, and brakes smoothly for Millie on tracks', () => {
    const t = new TramState();
    let departed = false;
    for (let i = 0; i < 60; i++) {
      const ev = t.step(0.1, { x: 0, z: 0 });
      if (ev.departed) departed = true;
    }
    assert.equal(departed, true);
    assert.ok(t.x > TRAM.stopX + 1);

    // Put Millie right ahead of the eastbound tram on the track
    const aheadX = t.x + 4;
    const braked = t.step(0.1, { x: aheadX, z: t.z });
    assert.equal(braked.brakedForDog, true);
  });

  it('the tram stops beside the roundabout, between the two lanes of cars, and leaves the zebra free', () => {
    assert.equal(TRAM.x0, TRAM.stopX);
    const nose = TRAM.stopX - TRAM.halfLen, tail = TRAM.stopX + TRAM.halfLen;
    assert.ok(nose > TRAM.bufferX + 0.3 && TRAM.bufferX > TRAM_STRIP.x0, 'short of the buffer');
    assert.ok(TRAM_STRIP.x0 > ROUNDABOUT.x + ROUNDABOUT.walk && nose < ROUNDABOUT.x + 20, 'beside the roundabout');
    assert.ok(tail < TRAM_CROSSING.x0 - 1, 'clear of the zebra');
    assert.ok(TRAM.z - 1.2 > TRAM_STRIP.z0 && TRAM.z + 1.2 < TRAM_PLATFORM.z0 + 0.01 && TRAM_SHELTER.z0 - TRAM_PLATFORM.z0 > 0.9, 'room on the platform');
    // No car drives on the strip.
    for (const c of CIRCUITS) for (const leg of c.legs) for (const [wx, wz] of leg) {
      const x = wx - RONDA_DX, z = wz - AVENUE_DZ;
      assert.ok(x < TRAM_STRIP.x0 || z < TRAM_STRIP.z0 - 1.2 || z > TRAM_STRIP.z1 + 1.2, `${c.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }

    const t = new TramState();
    let minX = Infinity;
    let maxX = -Infinity;
    let arrived = 0;
    let lastDepart = -Infinity;
    const dt = 0.05;
    for (let i = 0; i < 12000; i++) {
      const ev = t.step(dt, { x: 0, z: 0 });
      minX = Math.min(minX, t.x);
      maxX = Math.max(maxX, t.x);
      if (ev.arrived) {
        arrived++;
        // Turned around at the terminus during the dwell.
        assert.equal(t.dir, 1);
      }
      if (ev.departed) {
        const now = i * dt;
        // One dwell per visit: no second departure right after the first.
        assert.ok(now - lastDepart > 0.5, `double departure at ${now.toFixed(2)} s`);
        lastDepart = now;
      }
    }
    assert.ok(minX >= TRAM.stopX - 0.01, `tram center reached ${minX}`);
    assert.ok(maxX > TRAM.x1 - 0.01 && maxX + TRAM.halfLen < TRAM_STRIP.x1, `tram center reached ${maxX}`);
    assert.ok(arrived >= 5, `only ${arrived} arrivals`);
  });

  it('cart rush triggers on Galeria esplanade, hits stationary targets, and escapes when sidestepped or fleeing south', () => {
    const c = new CartRushState();
    const dog = { x: -183.0, z: 62.0 };
    assert.equal(c.canTrigger(dog, false), true);
    c.start(dog.x);
    assert.equal(c.active, true);
    assert.equal(c.phase, 'warning');

    let hitEv: { x: number; z: number } | null = null;
    for (let i = 0; i < 120 && !hitEv; i++) {
      hitEv = c.step(0.05, dog).hit;
    }
    assert.ok(hitEv !== null);
    assert.equal(Math.abs(hitEv.x - CART_LANES[1]) < 0.01, true);
    assert.equal(c.active, false);

    // Clear cooldown, restart via bark, and sidestep east into safety
    while (c.cooldown > 0) c.step(1.0, { x: 0, z: 0 });
    assert.equal(c.tryBarkStart({ x: -183, z: 62 }, false), true);
    const escaped = c.step(0.05, { x: -176.2, z: 62.0 });
    assert.equal(escaped.escaped, true);
    assert.equal(c.survivedOnce, true);
  });
});
