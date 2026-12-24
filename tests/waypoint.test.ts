import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EDGE_PAD, MARKER_HALF, placeWaypoint, type ScreenBox, type WaypointSpot } from '../src/scripts/walk/waypoint.ts';

const box = (left: number, top: number, width: number, height: number): ScreenBox => ({ left, top, right: left + width, bottom: top + height });
const hits = (p: WaypointSpot, b: ScreenBox) =>
  p.x + MARKER_HALF.x > b.left && p.x - MARKER_HALF.x < b.right && p.y + MARKER_HALF.y > b.top && p.y - MARKER_HALF.y < b.bottom;

// Measured in the running game with touch controls on.
const SCREENS = {
  portrait: { w: 356, h: 641, boxes: [box(12, 541, 88, 88), box(226, 535, 122, 94), box(250, 140, 100, 100), box(8, 152, 242, 38), box(8, 88, 176, 44), box(148, 481, 62, 36)] },
  landscape: { w: 778, h: 340, boxes: [box(12, 170, 108, 108), box(638, 176, 128, 100), box(672, 48, 96, 96), box(245, 14, 288, 42), box(12, 284, 154, 46), box(358, 192, 62, 36)] },
};

describe('Delivery marker', () => {
  for (const [name, { w, h, boxes }] of Object.entries(SCREENS)) {
    it(`stays clear of the touch controls and cards all the way round (${name})`, () => {
      for (let deg = 0; deg < 360; deg += 3) {
        const a = (deg * Math.PI) / 180;
        const p = placeWaypoint({ inFront: false, x: 0, y: 0, dirX: Math.cos(a), dirY: Math.sin(a) }, w, h, boxes);
        assert.ok(p.offscreen);
        for (const b of boxes) assert.ok(!hits(p, b), `${deg} degrees: marker at ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
        assert.ok(p.x >= EDGE_PAD.x - 1 && p.x <= w - EDGE_PAD.x + 1 && p.y >= EDGE_PAD.top - 1 && p.y <= h - EDGE_PAD.bottom + 1, `${deg} degrees: off the screen`);
      }
    });
  }

  it('sits on the recipient while they are in view', () => {
    assert.deepEqual(placeWaypoint({ inFront: true, x: 200, y: 300, dirX: 0, dirY: 0 }, 800, 600, []), { x: 200, y: 300, offscreen: false, angle: Math.PI / 2 });
  });

  it('moves off a control that covers the recipient, and still points at them', () => {
    const b = box(150, 400, 120, 100);
    const p = placeWaypoint({ inFront: true, x: 200, y: 450, dirX: 0, dirY: 0 }, 800, 600, [b]);
    assert.ok(p.offscreen && !hits(p, b));
    assert.ok(Math.abs(p.angle - Math.atan2(150, -200)) < 1e-9);
  });

  it('shows the marker anyway when there is nowhere clear', () => {
    const p = placeWaypoint({ inFront: false, x: 0, y: 0, dirX: 1, dirY: 0 }, 400, 400, [box(0, 0, 400, 400)]);
    assert.ok(p.offscreen && p.x === 400 - EDGE_PAD.x);
  });
});
