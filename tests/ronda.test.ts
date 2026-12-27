import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RONDA_GROUND_Y, inRondaPark, inRondaPipica, inRondaSkate, onRondaCrossing, rondaFloor, rondaSurface } from '../src/scripts/walk/rondaGeom.ts';
import { CROSSING, CROSSINGS, ROUNDABOUT, ROUTES, onStreet, routeAt } from '../src/scripts/walk/avenueGeom.ts';
import { TrafficState, outOfVehicle, ScooterRushState, SCOOTER_LANES } from '../src/scripts/walk/rondaLogic.ts';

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

describe('Ronda TrafficState & ScooterRushState', () => {
  it('joins the three arms and the street to the sea, all of it on the road and clear of the island', () => {
    const arms = ['montgat', 'barcelona', 'magica'] as const;
    for (const a of [...arms, 'sea'] as const) for (const b of arms) if (a !== b) assert.ok(ROUTES.some((r) => r.from === a && r.to === b), `${a} to ${b}`);
    for (const r of ROUTES) {
      for (const [x, z] of r.pts) {
        assert.ok(onStreet(x, z, -0.8), `${r.from} to ${r.to} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
        assert.ok(Math.hypot(x - ROUNDABOUT.x, z - ROUNDABOUT.z) > ROUNDABOUT.island + 1.5, `${r.from} to ${r.to} clips the island`);
      }
      assert.ok(r.crossings.length > 0);
      if (r.to === 'sea') { assert.equal(r.enter, 0, 'off the avenue before the roundabout'); continue; }
      // Round the island counterclockwise, seen from above: driving toward +x, it is on the left (-z).
      const q = routeAt(r, (r.enter + r.leave) / 2), rx = q.x - ROUNDABOUT.x, rz = q.z - ROUNDABOUT.z;
      assert.ok(rx * q.dz - rz * q.dx < 0, `${r.from} to ${r.to} goes round the right way`);
      assert.ok(r.enter < r.leave && (r.from === 'sea') === (r.join > 0));
    }
  });

  it('runs for ten minutes through every street without a jam or a bump', () => {
    const t = new TrafficState(), ways = new Set<string>(), still = t.vehicles.map(() => 0);
    type V = (typeof t.vehicles)[number];
    const corners = (v: V) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => {
      const l = a * v.half, w = b * (v.kind === 'bus' ? 1.1 : 0.86);
      return [v.x + v.dx * l - v.dz * w, v.z + v.dz * l + v.dx * w];
    });
    /** Do the two overlap? They do unless a line along one of their sides parts them. */
    const touch = (a: V, b: V) => [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]].every(([x, z]) => {
      const [p, q] = [a, b].map((v) => corners(v).map((c) => c[0] * x + c[1] * z));
      return Math.min(...p) < Math.max(...q) && Math.min(...q) < Math.max(...p);
    });
    let passed = 0;
    for (let i = 0; i < 30 * 600; i++) {
      passed += t.step(1 / 30).passed;
      if (i % 3) continue;
      t.vehicles.forEach((v, j) => {
        ways.add(ROUTES[v.route].to);
        still[j] = v.now < 0.05 ? still[j] + 0.1 : 0;
        assert.ok(still[j] < 12, `a ${v.kind} is stuck at ${v.x.toFixed(0)}, ${v.z.toFixed(0)}`);
        for (let k = 0; k < j; k++) {
          const o = t.vehicles[k];
          if (Math.hypot(o.x - v.x, o.z - v.z) < 9) assert.ok(!touch(v, o), `${i / 30} s: two of them touch at ${v.x.toFixed(0)}, ${v.z.toFixed(0)}`);
        }
      });
    }
    assert.ok(passed > 30, `${passed} went through`);
    assert.equal(ways.size, 4);
  });

  it('stops before the crossing while somebody is on it, and goes again after', () => {
    const t = new TrafficState();
    for (let i = 0; i < 2400; i++) {
      t.step(1 / 60, [{ x: -195, z: 131 }]);
      if (i > 300) for (const v of t.vehicles) if (Math.abs(v.z - ROUNDABOUT.z) < 7) assert.ok(v.x + Math.abs(v.dx) * v.half < CROSSING.x0 || v.x - Math.abs(v.dx) * v.half > CROSSING.x1, `a ${v.kind} is on the crossing`);
    }
    const waits = t.vehicles.filter((v) => v.now === 0);
    assert.ok(waits.length > 0, 'somebody waits');
    const at = waits.map((v) => v.s);
    for (let i = 0; i < 1500; i++) t.step(1 / 60);
    assert.ok(waits.every((v, i) => v.s !== at[i]), 'and drives on');
  });

  it('stops for a dog standing in the road, and honks after a while', () => {
    const r = ROUTES[0], q = routeAt(r, r.leave + 36), t = new TrafficState(), dog = { x: q.x, z: q.z };
    let honks = 0;
    for (let i = 0; i < 60 * 90; i++) {
      if (t.step(1 / 60, [dog]).honk) honks++;
      if (i > 200) for (const v of t.vehicles) for (const k of [-1, 0, 1]) assert.ok(Math.hypot(v.x + v.dx * v.half * k - dog.x, v.z + v.dz * v.half * k - dog.z) > 0.9, 'nobody drives over her');
    }
    assert.ok(honks > 0 && honks < 60, `${honks} honks`);
    assert.equal(CROSSINGS.length, 4);
  });

  it('puts whoever walks into a car out at its nearest side', () => {
    const v = { ...new TrafficState().vehicles[2], x: 0, z: 0, dx: 0, dz: 1 };
    assert.equal(outOfVehicle(v, { x: 3, z: 0 }, 0.3), null);
    const side = outOfVehicle(v, { x: 0.8, z: 0.5 }, 0.3)!, nose = outOfVehicle(v, { x: 0.1, z: v.half + 0.1 }, 0.3)!;
    assert.ok(Math.abs(side.x - 1.22) < 1e-9 && side.z === 0.5);
    assert.ok(Math.abs(nose.z - v.half - 0.3) < 1e-9 && Math.abs(nose.x - 0.1) < 1e-9);
  });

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
