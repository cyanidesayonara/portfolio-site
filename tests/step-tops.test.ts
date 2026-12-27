import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STEP_FLIGHTS, stepTop } from '../src/scripts/walk/stepTops.ts';
import { layOver } from '../src/scripts/walk/ropeTube.ts';
import { patiFloor } from '../src/scripts/walk/patiDeVelaGeom.ts';
import { UNDERPASSES, underpassFloor } from '../src/scripts/walk/underpassGeom.ts';
import { rondaFloor } from '../src/scripts/walk/rondaGeom.ts';
import { RONDA_DX, RONDA_DZ } from '../src/scripts/walk/marinaOffset.ts';
import { PALAU, PALAU_STEPS } from '../src/scripts/walk/palauGeom.ts';

const G = 0.12;

describe('the tops of the steps', () => {
  it('stand at most one riser over the slope that walkers follow, and never under it', () => {
    for (const f of STEP_FLIGHTS) {
      const riser = f.n ? (f.y1 - f.y0) / f.n : 0, tops = new Set<number>();
      for (let t = 0.003; t < 1; t += 0.004) {
        const at = f.from + (f.to - f.from) * t, floor = f.y0 + (f.y1 - f.y0) * t;
        const x = f.along === 'x' ? at : (f.x0 + f.x1) / 2, z = f.along === 'z' ? at : (f.z0 + f.z1) / 2, top = stepTop(x, z, floor);
        assert.ok(top >= floor && top <= floor + riser + 0.06, `${x.toFixed(1)}, ${z.toFixed(1)}: ${top} over ${floor}`);
        if (top > floor) tops.add(Math.round(top * 1e4));
      }
      if (f.n) assert.equal(tops.size, f.n, 'one height for each step');
    }
  });

  it('fit the floors of the footbridge, the underpasses and the Palau', () => {
    assert.ok(stepTop(218.7, 2.7, patiFloor(218.7, 2.7, 3)!) - patiFloor(218.7, 2.7, 3)! < 0.25);
    assert.equal(stepTop(222, 2.7, G), G, 'somebody under the footbridge is not on its stairs');
    const u = UNDERPASSES.find((p) => p.road)!;
    assert.equal(stepTop(u.x, (u.sea0 + u.rambla1) / 2, G), G, 'nor on the street over the tunnel');
    const floor = underpassFloor(u.x, 18, 0, G)!;
    assert.ok(stepTop(u.x, 18, floor) >= floor);
    const z = PALAU.z + PALAU_STEPS.front - 1, high = rondaFloor(PALAU.x, z), top = stepTop(PALAU.x + RONDA_DX, z + RONDA_DZ, high);
    assert.ok(top > high && top - high < PALAU_STEPS.h / PALAU_STEPS.n + 1e-6);
  });

  it('carry the rope over their edges, and leave its ends in the hand and at the collar', () => {
    const n = 21, line = new Float32Array(n * 3), tops = new Float32Array(n), step = (x: number) => Math.floor(x / 0.5) * 0.2;
    for (let i = 0; i < n; i++) { line[i * 3] = i * 0.1; line[i * 3 + 1] = i * 0.04 - 0.1; tops[i] = step(i * 0.1 + 1e-6); }
    const ends = [line[1], line[n * 3 - 2]];
    layOver(line, n, tops);
    assert.deepEqual([line[1], line[n * 3 - 2]], ends);
    for (let i = 1; i < n - 2; i++) for (let k = 0; k <= 1; k += 0.1) {
      assert.ok(line[i * 3 + 1] * (1 - k) + line[i * 3 + 4] * k > step((i + k) * 0.1) + 0.015, `clear at ${((i + k) * 0.1).toFixed(2)}`);
    }
  });
});
