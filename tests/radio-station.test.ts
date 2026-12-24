import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RADIO_STATION } from '../src/scripts/walk/radioStationGeom.ts';

interface Pav { id: string; x: number; w: number; z0: number; z1: number }
interface Dist { id: string; bounds: { x0: number; x1: number; z0: number; z1: number }; pavilions?: Pav[] }

const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as {
  districts: Dist[];
};

describe('dopepod Rambla radio station placement', () => {
  const seafront = layout.districts.find((d) => d.id === 'seafront')!;
  const rambla = layout.districts.find((d) => d.id === 'rambla')!;
  const pod = rambla.pavilions?.find((p) => p.id === 'dopepod');

  it('lives in the rambla district and no longer on the boardwalk', () => {
    assert.ok(pod, 'expected dopepod pavilion in rambla district');
    assert.equal(seafront.pavilions?.some((p) => p.id === 'dopepod'), false);
    assert.ok(Math.abs(pod.w - RADIO_STATION.width) < 1e-6);
    assert.ok(Math.abs((pod.z1 - pod.z0) - RADIO_STATION.depth) < 1e-6);
  });

  it('clears the railway fence, underpass, terraces and Rambla pedestrian line', () => {
    assert.ok(pod);
    const x0 = pod.x - pod.w / 2;
    const x1 = pod.x + pod.w / 2;
    // South of the railway fence verge (z = 14.2) and north of the underpass parapet (x = -3.3).
    assert.ok(pod.z0 >= 14.4, `too close to railway fence: z0=${pod.z0}`);
    assert.ok(x1 < -5.5, `too close to underpass: x1=${x1}`);
    // Clear of the café terrace at tx = -18, table extending to x = -17.2.
    assert.ok(x0 > -16.5, `too close to west terrace: x0=${x0}`);
    // Clear of the diagonal Rambla pedestrian path [-6, 23.4] -> [-30, 18.6] across its full width.
    for (const x of [x0, pod.x, x1]) {
      const pathZ = 23.4 - ((x - -6) / (-30 - -6)) * (23.4 - 18.6);
      assert.ok(pathZ - pod.z1 > 2.0, `pedestrian path at x=${x} (z=${pathZ.toFixed(2)}) too close to z1=${pod.z1}`);
    }
  });

  it('keeps the live studio wall screen strictly inside the studio footprint', () => {
    const s = RADIO_STATION.screen;
    assert.ok(s.x - s.w / 2 > -RADIO_STATION.width / 2);
    assert.ok(s.x + s.w / 2 < RADIO_STATION.width / 2);
    assert.ok(s.z < -0.5 && s.z > -RADIO_STATION.depth + 0.5);
  });

  it('does not overlap any other pavilion in seafront.json', () => {
    const all = layout.districts.flatMap((d) => d.pavilions ?? []);
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        const overlapX = a.x - a.w / 2 < b.x + b.w / 2 && a.x + a.w / 2 > b.x - b.w / 2;
        const overlapZ = a.z0 < b.z1 && a.z1 > b.z0;
        assert.ok(!(overlapX && overlapZ), `pavilions ${a.id} and ${b.id} overlap`);
      }
    }
  });
});
