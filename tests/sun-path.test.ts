import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HOURS, firstHour, moonAt, nextHour, sunAt } from '../src/scripts/walk/sunPath.ts';

const height = ([, y]: number[]) => (Math.asin(y) * 180) / Math.PI;

describe('the path of the sun', () => {
  it('comes up over the sea, stands south at noon and goes down behind Barcelona', () => {
    for (let h = 0; h < 24; h += 0.5) assert.ok(Math.abs(Math.hypot(...sunAt(h)) - 1) < 1e-9);
    const [x6, y6, z6] = sunAt(6), [x12, y12, z12] = sunAt(12), [x18, y18, z18] = sunAt(18);
    assert.ok(x6 < 0 && z6 < 0 && Math.abs(y6) < 1e-9, 'east: over the sea, toward Montgat');
    assert.ok(x12 > 0 && z12 < 0 && Math.abs(height([x12, y12, z12]) - 48.55) < 0.01, 'south: over the sea, toward Barcelona');
    assert.ok(x18 > 0 && z18 > 0 && Math.abs(y18) < 1e-9, 'west: inland, toward Barcelona');
  });

  it('turns the shadows by day, and keeps every hour a sky stays at above the horizon', () => {
    const bearing = (h: number) => { const [x, , z] = sunAt(h); return Math.atan2(z, x); };
    assert.ok(bearing(HOURS.day.to) - bearing(HOURS.day.from) > 1.4, 'a good quarter turn');
    for (const mode of ['day', 'sunset', 'rain', 'night'] as const) for (const h of [HOURS[mode].from, HOURS[mode].to]) {
      const up = height(mode === 'night' ? moonAt(h) : sunAt(h));
      assert.ok(up > (mode === 'sunset' ? 6 : 20), `${mode} at ${h}: ${up.toFixed(0)} degrees`);
    }
  });

  it('passes in minutes and stops at the last hour of each sky', () => {
    assert.ok(nextHour('day', HOURS.day.from, 60) > HOURS.day.from);
    let h = HOURS.day.from;
    for (let i = 0; i < 3600; i++) h = nextHour('day', h, 1);
    assert.equal(h, HOURS.day.to);
    assert.equal(nextHour('rain', HOURS.rain.from, 60), HOURS.rain.from);
    assert.equal(firstHour('day', 'rain'), HOURS.rain.from, 'the sun comes back out in the afternoon');
    assert.equal(firstHour('day', 'night'), HOURS.day.from);
  });
});
