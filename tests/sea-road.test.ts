import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BEACH_LINE, COVER, RAMBLA_HOLE, SEA_ROAD, WALLED, clampRoad, inRoad, overRoad, roadAt, roadDrop, roadFloor,
} from '../src/scripts/walk/seaRoadGeom.ts';
import { CUT } from '../src/scripts/walk/pujolGeom.ts';
import { UNDERPASSES } from '../src/scripts/walk/underpassGeom.ts';

const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { districts: { pavilions: { x: number; w: number; z0: number; z1: number }[]; landmarks: { id: string; x0: number; x1: number; z0: number; z1: number }[] }[] };
/** Down the middle of the walk beside the road, from the avenue to the beach. */
const WALK: [number, number][] = (() => {
  const p: [number, number][] = [], lat = SEA_ROAD.half + SEA_ROAD.walk / 2;
  for (let z = CUT.z1 + 1; z > COVER.sea; z -= 0.1) p.push([SEA_ROAD.x + lat, z]);
  for (let i = 0; i + 1 < BEACH_LINE.length; i++) {
    const [[ax, az], [bx, bz]] = [BEACH_LINE[i], BEACH_LINE[i + 1]], l = Math.hypot(bx - ax, bz - az);
    for (let k = 0; k < 5; k++) p.push([ax + ((bx - ax) * k) / 5 - ((bz - az) / l) * lat, az + ((bz - az) * k) / 5 + ((bx - ax) / l) * lat]);
  }
  return p;
})();
/** Go along a line as a pair of feet would. */
const go = (line: readonly [number, number][]) => {
  let y = 0, low = 0, steepest = 0;
  for (const [x, z] of line) {
    const c = clampRoad(x, z, y);
    if (c) { assert.ok(Math.hypot(c.x - x, c.z - z) < 0.01, `pushed aside at ${x.toFixed(1)}, ${z.toFixed(1)}`); assert.ok(c.down); }
    const next = roadFloor(x, z, y) ?? 0;
    steepest = Math.max(steepest, Math.abs(next - y));
    y = next; low = Math.min(low, y);
  }
  return { y, low, steepest };
};

test('the road leads from the avenue down to the beach and up again, both ways', () => {
  for (const line of [WALK, [...WALK].reverse()]) {
    const w = go(line);
    assert.equal(w.y, 0);
    assert.ok(w.low < -CUT.depth + 0.2, `only ${w.low} deep`);
    assert.ok(w.steepest < 0.08, `a step of ${w.steepest}`);
  }
});

test('whoever walks La Rambla or the promenade passes over the tunnel, and nobody falls into the holes', () => {
  for (let x = 40; x < 72; x += 0.3) for (let z = -10; z < CUT.z1; z += 0.3) {
    const r = roadAt(x, z);
    if (!r || r.drop < WALLED) continue;
    if (r.covered) { assert.equal(roadFloor(x, z, 0), undefined); assert.equal(clampRoad(x, z, 0), undefined); assert.equal(inRoad(x, z, 0), undefined); assert.ok(inRoad(x, z, -r.drop)); continue; }
    const out = clampRoad(x, z, 0)!, at = roadAt(out.x, out.z);
    assert.ok(!out.down && (!at || at.covered || at.drop < WALLED), `${x.toFixed(1)}, ${z.toFixed(1)} lands at ${out.x.toFixed(1)}, ${out.z.toFixed(1)}`);
    assert.ok(Math.hypot(out.x - x, out.z - z) < 4.3);
    // And down there the walls hold.
    const c = clampRoad(x, z, -r.drop)!, d = roadAt(c.x, c.z);
    assert.ok(c.down && d && Math.hypot(c.x - x, c.z - z) < 0.4);
  }
});

test('the tunnel has headroom, a gentle climb, and clears the other underpasses, the pavilions and the station', () => {
  for (let z = COVER.sea; z < COVER.town; z += 0.5) assert.ok(roadDrop(SEA_ROAD.x, z) + COVER.ceiling > 2.2, `too low at ${z}`);
  let was = roadDrop(...BEACH_LINE[0] as [number, number]);
  for (let i = 1; i < BEACH_LINE.length; i++) { const [[ax, az], [bx, bz]] = [BEACH_LINE[i - 1], BEACH_LINE[i]], d = roadDrop(bx, bz); assert.ok((was - d) / Math.hypot(bx - ax, bz - az) < 0.15); was = d; }
  assert.equal(was, 0);
  for (const u of UNDERPASSES) assert.ok(!overRoad(u.x - u.half, u.x + u.half, u.sea1, u.rambla0));
  for (const d of layout.districts) for (const p of d.pavilions) for (let x = p.x - p.w / 2 - 1; x < p.x + p.w / 2 + 1; x += 0.5) assert.ok((roadAt(x, p.z1 + 2.6)?.drop ?? 0) < 0.01, 'no way past in front of a pavilion');
  const s = layout.districts.flatMap((d) => d.landmarks).find((l) => l.id === 'station')!;
  assert.ok(s.x0 - 0.25 > RAMBLA_HOLE.x1 + 5, 'the station stands over the road');
});
