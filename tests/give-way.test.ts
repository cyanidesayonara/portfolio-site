import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sidestepAround } from '../src/scripts/walk/giveWay.ts';

describe('giveWay / sidestepAround', () => {
  it('steers a head-on rollerblader smoothly past spawn without stalling or oscillating', () => {
    const dog = { x: -22, z: -3.4 };
    const human = { x: -21.4, z: -1.2 };
    const blader = { x: -26, z: -3.3, heading: 0 };
    const dt = 1 / 60;
    let minDogDist = Infinity;
    let minHumanDist = Infinity;
    let backwardsSteps = 0;

    for (let i = 0; i < 300; i++) {
      const prevX = blader.x;
      // Simulate walkPath toward (-8, -3.3) at 2.2 m/s + giveWay(dt * 2.2, 1.8).
      const dx = -8 - blader.x;
      const dz = -3.3 - blader.z;
      const d = Math.hypot(dx, dz);
      const step = Math.min(d, 2.2 * dt);
      blader.x += (dx / d) * step;
      blader.z += (dz / d) * step;
      blader.heading = Math.atan2(dz, dx);

      sidestepAround(blader, [dog, human], dt * 2.2, 1.8);

      if (blader.x < prevX - 0.002) backwardsSteps++;
      minDogDist = Math.min(minDogDist, Math.hypot(blader.x - dog.x, blader.z - dog.z));
      minHumanDist = Math.min(minHumanDist, Math.hypot(blader.x - human.x, blader.z - human.z));
    }

    assert.ok(blader.x > -18, `blader should pass well beyond spawn (-22), got x=${blader.x.toFixed(2)}`);
    assert.ok(backwardsSteps <= 3, `blader should not oscillate backwards, got ${backwardsSteps} backward frames`);
    assert.ok(minDogDist > 0.75, `blader should keep clear of Millie, minDist=${minDogDist.toFixed(2)}`);
    assert.ok(minHumanDist > 0.75, `blader should keep clear of human, minDist=${minHumanDist.toFixed(2)}`);
  });
});
