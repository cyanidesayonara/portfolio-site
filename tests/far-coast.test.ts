import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BRIDGE_LENGTH, BRIDGE_LINE, FAR, FAR_LAMPS, FAR_PATHS, LINK, bridgeAt, bridgeY, clampFarCoast, farGround, linkLift } from '../src/scripts/walk/farCoastGeom.ts';

/* The coast past the port, out to the three chimneys (farCoastGeom.ts). */
describe('far coast', () => {
  it('lets one walk every path, and keeps lamps on dry ground', () => {
    for (const p of FAR_PATHS) for (const [x, z] of p) {
      if (x < FAR.x0) continue;
      const c = clampFarCoast(x, z);
      assert.ok(Math.hypot(c.x - x, c.z - z) < 0.01, `(${x}, ${z}) is pushed to (${c.x}, ${c.z})`);
      if (z < 4) assert.notEqual(farGround(x, z, 0.12, 0.12, -1.6).kind, 'water');
    }
    for (const [x, z] of FAR_LAMPS) assert.notEqual(farGround(x, z, 0.12, 0.12, -1.6).kind, 'water', `lamp at (${x}, ${z})`);
  });

  it('carries the bridge from the ground over the railway and back down', () => {
    assert.equal(bridgeY(0), 0);
    assert.ok(Math.abs(bridgeY(BRIDGE_LENGTH)) < 1e-9);
    for (const z of [4, 9, 14]) assert.ok(bridgeAt(LINK.x, z)! > 7, 'room for a train');
    for (let i = 1, s = 0; i < BRIDGE_LINE.length; i++) {
      const l = Math.hypot(BRIDGE_LINE[i][0] - BRIDGE_LINE[i - 1][0], BRIDGE_LINE[i][1] - BRIDGE_LINE[i - 1][1]);
      assert.ok(Math.abs(bridgeY(s + l) - bridgeY(s)) < l * 0.22, 'never too steep to walk');
      s += l;
    }
  });

  it('keeps who is under the bridge under it, and who is on it on it', () => {
    assert.equal(farGround(LINK.x, -6, 0.12, 0.12, -1.6).y, 0.12);
    assert.ok(farGround(LINK.x, -6, 7.5, 0.12, -1.6).y > 5);
    assert.equal(linkLift(LINK.x, -6.3, 0), 0);
    assert.ok(linkLift(LINK.x, -6.3, 1) > 5);
    const c = clampFarCoast(LINK.x + 9, 9, 7.4);
    assert.ok(Math.abs(c.x - LINK.x) < LINK.half);
  });
});
