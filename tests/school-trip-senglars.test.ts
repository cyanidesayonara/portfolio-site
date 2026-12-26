import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SchoolTripState, TRIP_AREA, TRIP_EDGES, TRIP_MAX_LOST, TRIP_SLOTS, TRIP_TALK, TRIP_HERD_R,
} from '../src/scripts/walk/schoolTripLogic.ts';
import {
  SenglarsState, SENGLARS_COOLDOWN, SENGLARS_BERTH, SENGLARS_END_Z, SENGLARS_SIDE_X,
} from '../src/scripts/walk/senglarsLogic.ts';

describe('School trip at the Museu', () => {
  const DT = 0.05;
  /** A sheepdog who runs to the nearest wanderer (teleporting, at most `reach` m a tick) and barks. */
  const playTrip = (trip: SchoolTripState, reach: number, barks: boolean) => {
    const dog = { x: 3, z: 162 };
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

  it('sends kids off toward the edges of the museum corner, and every edge is on it', () => {
    for (const e of TRIP_EDGES) {
      assert.ok(e.x >= TRIP_AREA.x0 && e.x <= TRIP_AREA.x1 && e.z >= TRIP_AREA.z0 && e.z <= TRIP_AREA.z1, e.label);
    }
    const trip = new SchoolTripState(2);
    trip.start();
    let wandered = -1;
    for (let i = 0; i < 200 && wandered < 0; i++) {
      const ev = trip.step(DT, { x: 3, z: 162 });
      if (ev.wandered !== undefined) wandered = ev.wandered;
    }
    assert.ok(wandered >= 0, 'a kid wanders off within the first seconds');
    assert.equal(trip.kids[wandered].mode, 'wander');
  });

  it('a bark only sends back kids in reach', () => {
    const trip = new SchoolTripState(3);
    trip.start();
    let i = 0;
    while (!trip.kids.some((k) => k.mode === 'wander') && i++ < 400) trip.step(DT, { x: 3, z: 162 });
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

  it('calls the trip off when Millie leaves the museum', () => {
    const trip = new SchoolTripState(7);
    trip.start();
    const ev = trip.step(DT, { x: TRIP_AREA.x0 - TRIP_AREA.slack - 1, z: 164 });
    assert.equal(ev.quit, true);
    assert.equal(trip.state, 'idle');
  });
});

describe('Senglars on the climb (a sow and her young)', () => {
  const onClimb = { x: 0, y: 2.66, z: 187.0 };
  const run = (st: SenglarsState, dog: { x: number; y: number; z: number }, max = 600) => {
    const seen = { appeared: false, provoked: null as null | string, hit: false, passed: false };
    for (let i = 0; i < max && st.active; i++) {
      const ev = st.step(0.05, dog);
      if (ev.appeared) seen.appeared = true;
      if (ev.provoked) seen.provoked = ev.provoked;
      if (ev.hit) seen.hit = true;
      if (ev.passed) seen.passed = true;
    }
    return seen;
  };

  it('starts on the climb only, not during another threat, and keeps to the side away from Millie', () => {
    const st = new SenglarsState();
    assert.equal(st.canTrigger(onClimb, true), false);
    assert.equal(st.canTrigger({ x: 0, y: 0.1, z: 175 }, false), false);
    assert.equal(st.canTrigger(onClimb, false), true);
    st.start(3);
    assert.equal(st.lane, -SENGLARS_SIDE_X);
    st.reset();
    st.start(-3);
    assert.equal(st.lane, SENGLARS_SIDE_X);
  });

  it('passes peacefully when Millie stands well aside (the goal)', () => {
    const st = new SenglarsState();
    st.start(3.9);
    const r = run(st, { x: 3.9, y: 2.66, z: 187 });
    assert.equal(r.appeared, true);
    assert.equal(r.provoked, null);
    assert.equal(r.passed, true);
    assert.equal(st.survivedOnce, true);
    assert.equal(st.cooldown, SENGLARS_COOLDOWN);
  });

  it('charges when Millie stays in their way, and the charge can bump her', () => {
    const st = new SenglarsState();
    st.start(0);
    const r = run(st, { x: st.lane, y: 2.66, z: 187 });
    assert.equal(r.provoked, 'close');
    assert.equal(r.hit, true);
    assert.equal(r.passed, false);
    assert.equal(st.survivedOnce, false);
  });

  it('a bark at them provokes the sow, even from outside the ring', () => {
    const st = new SenglarsState();
    st.start(3.9);
    for (let i = 0; i < 100; i++) st.step(0.05, { x: 3.9, y: 2.66, z: 187 });
    const d = Math.hypot(3.9 - st.sow.x, 187 - st.sow.z);
    assert.ok(d > SENGLARS_BERTH);
    assert.equal(st.bark({ x: 3.9, z: 187 }), true);
    assert.equal(st.phase, 'charging');
    const r = run(st, { x: 3.9, y: 2.66, z: 187 });
    assert.equal(r.passed, false);
    assert.equal(st.survivedOnce, false);
  });

  it('they walk all the way down to the bottom of the climb', () => {
    const st = new SenglarsState();
    st.start(3.9);
    run(st, { x: 3.9, y: 2.66, z: 187 });
    assert.ok(st.boars.every((b) => b.z <= SENGLARS_END_Z + 0.01));
  });
});
