import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PATI, PATI_LAWN, PATI_BRIDGE, PATI_STAIRS, PATI_GROUND_Y, patiFloor, onPatiSteel, stairY,
} from '../src/scripts/walk/patiDeVelaGeom.ts';

const G = PATI_GROUND_Y;
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

describe('Plaça del Pati de Vela', () => {
  it('sits in the strip, open to the boardwalk, with the lawn and stair inside it', () => {
    assert.ok(PATI.z0 <= -10 + 1e-9 && PATI.z1 <= -4 + 1e-9);
    assert.ok(PATI_LAWN.x0 >= PATI.x0 && PATI_LAWN.x1 <= PATI.x1 && PATI_LAWN.z0 >= PATI.z0 && PATI_LAWN.z1 <= PATI.z1);
    const s = PATI_STAIRS[0];
    assert.ok(s.x0 >= PATI.x0 && s.x1 <= PATI.x1 && s.z0 >= PATI.z0 && s.z1 <= PATI.z1);
  });

  it('the lawn rises from the square toward its back wall', () => {
    const mx = (PATI_LAWN.x0 + PATI_LAWN.x1) / 2;
    assert.ok(near(patiFloor(mx, PATI_LAWN.z0, G)!, G));
    assert.ok(near(patiFloor(mx, PATI_LAWN.z1, G)!, G + PATI_LAWN.rise));
    const mid = patiFloor(mx, (PATI_LAWN.z0 + PATI_LAWN.z1) / 2, G)!;
    assert.ok(mid > G && mid < G + PATI_LAWN.rise);
  });

  it('each stair climbs from the ground to the deck in steps a walker can take', () => {
    for (const s of PATI_STAIRS) {
      const z = (s.z0 + s.z1) / 2;
      assert.ok(near(stairY(s, s.x0), G));
      assert.ok(near(stairY(s, s.x1), PATI_BRIDGE.y));
      // Walking up a few centimetres at a time, each step stays under the game's 0.35 m step-up.
      let y = G;
      for (let x = s.x0; x <= s.x1; x += 0.05) {
        const f = patiFloor(x, z, y)!;
        assert.ok(f - y <= 0.35, `step at x ${x}`);
        y = f;
      }
      assert.ok(near(y, PATI_BRIDGE.y) || PATI_BRIDGE.y - y < 0.05);
    }
  });

  it('the deck carries walkers up top, and walkers below stay on the ground', () => {
    const x = (PATI_BRIDGE.x0 + PATI_BRIDGE.x1) / 2;
    for (const z of [-1, 1, 9, 13]) {
      assert.equal(patiFloor(x, z, PATI_BRIDGE.y), PATI_BRIDGE.y, `on the deck at z ${z}`);
      assert.equal(patiFloor(x, z, G), null, `under the deck at z ${z}`);
      assert.equal(onPatiSteel(x, z, PATI_BRIDGE.y), true);
      assert.equal(onPatiSteel(x, z, G), false);
    }
  });

  it('crosses the whole railway, landing on the square and on the Rambla', () => {
    assert.ok(PATI_BRIDGE.z0 < -4 && PATI_BRIDGE.z1 > 14.5, 'from the square over both fences to the Rambla');
    assert.ok(PATI_BRIDGE.y - G > 5.8 + 0.5, 'clears the catenary');
    assert.ok(PATI_STAIRS[1].z0 > 14.3, 'the Rambla stair is clear of the fence');
  });
});
