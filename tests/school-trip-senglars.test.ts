import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SchoolTripState, TRIP_AREA, TRIP_EDGES, TRIP_MAX_LOST, TRIP_SLOTS, TRIP_TALK, TRIP_HERD_R,
} from '../src/scripts/walk/schoolTripLogic.ts';
import {
  SenglarsState,
  SENGLARS_COOLDOWN,
  SENGLARS_LANES,
} from '../src/scripts/walk/senglarsLogic.ts';

function stepUntil(fn: () => boolean, maxSteps = 200): boolean {
  for (let i = 0; i < maxSteps; i++) {
    if (fn()) return true;
  }
  return false;
}

describe('School trip at the Museu', () => {
  const DT = 0.05;
  /** A sheepdog who runs to the nearest wanderer (teleporting, at most `reach` m a tick) and barks. */
  const playTrip = (trip: SchoolTripState, reach: number, barks: boolean) => {
    const dog = { x: 9, z: 200 };
    const seen = { won: false, failed: false, lost: 0, herded: 0 };
    for (let i = 0; i < (TRIP_TALK + 10) / DT && trip.talking; i++) {
      const w = trip.kids.find((k) => k.mode === 'wander');
      if (w) {
        const dx = w.x - dog.x, dz = w.z - dog.z, d = Math.hypot(dx, dz);
        const mv = Math.min(d, reach);
        if (d > 0) { dog.x += (dx / d) * mv; dog.z += (dz / d) * mv; }
        if (barks) seen.herded += trip.bark(dog).length;
      }
      const ev = trip.step(DT, dog);
      if (ev.lost !== undefined) seen.lost++;
      if (ev.won) seen.won = true;
      if (ev.failed) seen.failed = true;
    }
    return seen;
  };

  it('starts idle with every kid in their slot', () => {
    const trip = new SchoolTripState(1);
    assert.equal(trip.active, false);
    trip.kids.forEach((k, i) => { assert.equal(k.x, TRIP_SLOTS[i].x); assert.equal(k.mode, 'listen'); });
    trip.start();
    assert.equal(trip.talking, true);
  });

  it('sends kids off toward the terrace edges, and every edge is on the terrace', () => {
    for (const e of TRIP_EDGES) {
      assert.ok(e.x >= TRIP_AREA.x0 && e.x <= TRIP_AREA.x1 && e.z >= TRIP_AREA.z0 && e.z <= TRIP_AREA.z1, e.label);
    }
    const trip = new SchoolTripState(2);
    trip.start();
    let wandered = -1;
    for (let i = 0; i < 200 && wandered < 0; i++) {
      const ev = trip.step(DT, { x: 9, z: 200 });
      if (ev.wandered !== undefined) wandered = ev.wandered;
    }
    assert.ok(wandered >= 0, 'a kid wanders off within the first seconds');
    assert.equal(trip.kids[wandered].mode, 'wander');
  });

  it('a bark only sends back kids in reach', () => {
    const trip = new SchoolTripState(3);
    trip.start();
    let i = 0;
    while (!trip.kids.some((k) => k.mode === 'wander') && i++ < 400) trip.step(DT, { x: 9, z: 200 });
    const w = trip.kids.find((k) => k.mode === 'wander')!;
    assert.deepEqual(trip.bark({ x: w.x + TRIP_HERD_R + 1, z: w.z }), []);
    assert.equal(trip.bark({ x: w.x + 1, z: w.z }).length, 1);
    assert.equal(w.mode, 'return');
  });

  it('wins when Millie keeps heading the wanderers off', () => {
    const trip = new SchoolTripState(4);
    trip.start();
    const r = playTrip(trip, 0.3, true); // 6 m/s
    assert.equal(r.won, true);
    assert.ok(r.lost < TRIP_MAX_LOST);
    assert.ok(r.herded >= 4);
    assert.equal(trip.wonOnce, true);
  });

  it('is called off after three kids reach the edge when nobody herds them', () => {
    const trip = new SchoolTripState(5);
    trip.start();
    const r = playTrip(trip, 0, false);
    assert.equal(r.failed, true);
    assert.equal(r.lost, TRIP_MAX_LOST);
    assert.equal(trip.wonOnce, false);
  });

  it('can still be won at a leashed walking pace', () => {
    const trip = new SchoolTripState(6);
    trip.start();
    const r = playTrip(trip, 3.0 * DT, true);
    assert.equal(r.won, true, `lost ${r.lost}`);
  });

  it('calls the trip off when Millie leaves the terrace', () => {
    const trip = new SchoolTripState(7);
    trip.start();
    const ev = trip.step(DT, { x: TRIP_AREA.x0 - TRIP_AREA.slack - 1, z: 200 });
    assert.equal(ev.quit, true);
    assert.equal(trip.state, 'idle');
  });
});

describe('SenglarsState (Chase #2 — wild boars downhill on Dalt de la Vila)', () => {
  it('triggers on lower hillside climb, warns, charges downhill along lanes, and hits on collision', () => {
    const s = new SenglarsState();
    const midDog = { x: 0, y: 2.66, z: 187.0 };
    assert.equal(s.canTrigger(midDog, true), false);
    assert.equal(s.canTrigger(midDog, false), true);

    s.start(midDog.x);
    assert.equal(s.active, true);
    assert.equal(s.phase, 'warning');
    assert.equal(s.wave, 1);

    const started = stepUntil(() => s.step(0.05, midDog).startedCharge, 40);
    assert.equal(started, true);
    assert.equal(s.phase, 'charging');

    // Boar on lane closest to dog.x (x = 0) rushes downhill and bumps stationary Millie.
    let hitEv: { x: number; z: number } | null = null;
    for (let i = 0; i < 60 && !hitEv; i++) {
      hitEv = s.step(0.05, midDog).hit;
    }
    assert.ok(hitEv !== null);
    assert.equal(Math.abs(hitEv.x - 0) < 0.01, true);
    assert.equal(s.active, false);
    assert.equal(s.cooldown, SENGLARS_COOLDOWN);
  });

  it('escapes cleanly when reaching bottom terrace or surviving both waves cleanly', () => {
    const s = new SenglarsState();
    s.start(-2.2);
    const outRun = s.step(0.05, { x: 0, y: 0.2, z: 175.8 });
    assert.equal(outRun.escaped, true);
    assert.equal(s.survivedOnce, true);

    // Clear cooldown and dodge both waves on the far edge of the climb.
    while (s.cooldown > 0) s.step(1.0, { x: 0, y: 2.66, z: 187.0 });
    assert.equal(s.tryBarkStart({ x: 3.6, y: 2.66, z: 187.0 }, false), true);

    const safeSpot = { x: 3.8, y: 2.66, z: 187.0 };
    assert.ok(SENGLARS_LANES.every((lx) => Math.abs(lx - safeSpot.x) > 1.2));

    let escapedAll = false;
    let sawWave2 = false;
    for (let i = 0; i < 300 && !escapedAll; i++) {
      const ev = s.step(0.05, safeSpot);
      if (ev.nextWave) sawWave2 = true;
      if (ev.escaped) escapedAll = true;
    }
    assert.equal(sawWave2, true);
    assert.equal(escapedAll, true);
    assert.equal(s.survivedOnce, true);
  });
});
