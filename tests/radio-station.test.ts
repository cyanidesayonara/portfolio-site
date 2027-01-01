import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RADIO_STATION as R } from '../src/scripts/walk/radioStationGeom.ts';

interface Pav { id: string; x: number; w: number; z0: number; z1: number }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as {
  ramps: number[];
  districts: { id: string; pavilions?: Pav[] }[];
};

describe('the booths along the promenade', () => {
  const row = layout.districts.find((d) => d.id === 'seafront')!.pavilions!;

  it('has every pavilion of the town, dopepod too, in one line', () => {
    for (const d of layout.districts) if (d.id !== 'seafront') assert.equal(d.pavilions?.length ?? 0, 0, `${d.id} has a pavilion of its own`);
    assert.deepEqual(row.map((p) => p.id).sort(), ['about', 'arcade', 'blog', 'coriolis', 'dopepod', 'how', 'stemma']);
    for (const p of row) if (p.id !== 'arcade') assert.deepEqual([p.z0, p.z1], [-19.4, -12.4], `${p.id} is out of line`);
  });

  it('leaves a way through between neighbors, and the ramps to the beach open', () => {
    const line = [...row].sort((a, b) => a.x - b.x);
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      assert.ok(b.x - b.w / 2 - (a.x + a.w / 2) >= 1.5, `no way through between ${a.id} and ${b.id}`);
    }
    for (const p of row) for (const rx of layout.ramps) assert.ok(Math.abs(rx - p.x) >= p.w / 2 + 1.5, `${p.id} stands on the ramp at ${rx}`);
  });
});

describe("dopepod's studio", () => {
  const pod = layout.districts.flatMap((d) => d.pavilions ?? []).find((p) => p.id === 'dopepod')!;

  it('fits its front: loudspeaker, window, door and loudspeaker', () => {
    const [a, b] = R.speakers.x, r = R.speakers.r * 1.04, edge = pod.w / 2 - 0.2, door = 0.72;
    assert.ok(a - r > -edge && a + r < R.window.x0 && R.window.x1 < R.door - door && R.door + door < b - r && b + r < edge);
  });

  it('shows its live screen, desk and hosts through the window', () => {
    const { x0, x1 } = R.window, { x, w, z } = R.screen;
    assert.ok(x - w / 2 > x0 && x + w / 2 < x1 && z > -3.1);
    for (const h of R.hosts) {
      assert.ok(h.x > x0 && h.x < x1);
      assert.ok(h.z < R.desk.z - R.desk.d / 2 - 0.2 && h.z > z + 0.5, 'a chair is in the desk or the wall');
    }
  });
});
