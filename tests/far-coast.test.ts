import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BRIDGE_LENGTH, BRIDGE_LINE, FAR, FAR_LAMPS, FAR_PATHS, LINK, beachY, bridgeAt, bridgeY, clampFarCoast, farGround, linkLift } from '../src/scripts/walk/farCoastGeom.ts';
import { EchoState, FAR_QUESTS, inXemSlot } from '../src/scripts/walk/farCoastLogic.ts';
import { XEM_HALL, XEM_PASS, XEM_TOWERS } from '../src/scripts/walk/xemeneiesGeom.ts';

/* The coast past the port, out to the three chimneys (farCoastGeom.ts, farCoastLogic.ts). */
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

  it('lets one beach run into the next without a step', () => {
    for (let z = -100; z < -56; z += 2) for (let x = 660; x < 700; x += 0.25) {
      assert.ok(Math.abs(beachY(x + 0.25, z, 0.12, -1.6) - beachY(x, z, 0.12, -1.6)) < 0.04, `(${x}, ${z}) has no step`);
    }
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

  it('places every far-coast quest anchor and ambient path on walkable dry ground', () => {
    const pts: [number, number][] = [
      [FAR_QUESTS.rower.x, FAR_QUESTS.rower.z],
      [FAR_QUESTS.cap.x, FAR_QUESTS.cap.z],
      [FAR_QUESTS.owner.x, FAR_QUESTS.owner.z],
      [FAR_QUESTS.kiko.x, FAR_QUESTS.kiko.z],
      ...FAR_QUESTS.digSpots.map((s): [number, number] => [s.x, s.z]),
      [FAR_QUESTS.recordist.x, FAR_QUESTS.recordist.z],
      [FAR_QUESTS.bencher.x, FAR_QUESTS.bencher.z],
      ...FAR_QUESTS.volley.map((s): [number, number] => [s.x, s.z]),
      ...FAR_QUESTS.dogPaths.lluna,
      ...FAR_QUESTS.dogPaths.toby,
      ...FAR_QUESTS.joggerPath,
    ];
    for (const [x, z] of pts) {
      const c = clampFarCoast(x, z);
      assert.ok(Math.hypot(c.x - x, c.z - z) < 0.01, `quest/life spot (${x}, ${z}) is pushed to (${c.x}, ${c.z})`);
      assert.notEqual(farGround(x, z, 0.12, 0.12, -1.6).kind, 'water', `spot (${x}, ${z}) is in water`);
    }
  });

  it('records echoes inside the turbine hall and tower slots', () => {
    const e = new EchoState();
    assert.equal(e.bark(650, -49), null);
    assert.equal(e.done, false);
    const hallX = (XEM_HALL.x0 + XEM_HALL.x1) / 2, hallZ = (XEM_HALL.z0 + XEM_HALL.z1) / 2;
    assert.equal(e.bark(hallX, hallZ), 'hall');
    assert.equal(e.bark(hallX, hallZ), null);
    assert.equal(e.done, false);
    const slotZ = (XEM_PASS.z0 + XEM_PASS.z1) / 2;
    assert.equal(inXemSlot(XEM_TOWERS[1], slotZ), true);
    assert.equal(e.bark(XEM_TOWERS[1], slotZ), 'slot');
    assert.equal(e.done, true);
  });
});
