import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_MAP_V2 } from '../src/scripts/walk/v2/mapData.ts';
import { validateTownMapV2 } from '../src/scripts/walk/v2/schema.ts';
import { sampleWaterV2 } from '../src/scripts/walk/v2/worldPhysics.ts';
import { PIPICA_GATE_HALF_W, pipicaAtV2, pipicasV2 } from '../src/scripts/walk/v2/pipicaLayout.ts';

const inRect = (r: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number, pad = 0) =>
  x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad;

describe('/walk v2 pipicàs', () => {
  const parks = pipicasV2(TOWN_MAP_V2);

  it('keeps the schema valid', () => {
    assert.deepEqual(validateTownMapV2(TOWN_MAP_V2), []);
  });

  it('fences every pipicà anchor, each with a gate on its own side', () => {
    const anchors = TOWN_MAP_V2.districts.flatMap((d) => d.anchors.filter((a) => a.kind === 'pipica'));
    assert.equal(anchors.length, 8);
    assert.equal(parks.length, anchors.length);
    for (const a of anchors) {
      const p = parks.find((q) => q.id === a.id);
      assert.ok(p, `no park for ${a.id}`);
      assert.equal(p.side, a.meta?.gate, `${a.id} gate side`);
      assert.ok(inRect(p.rect, a.x, a.z), `${a.id} anchor lies outside its park`);
    }
  });

  it('leaves exactly one gate-wide gap in each fence', () => {
    for (const p of parks) {
      const perimeter = 2 * (p.rect.x1 - p.rect.x0) + 2 * (p.rect.z1 - p.rect.z0);
      const fenced = p.fence.reduce((s, [ax, az, bx, bz]) => s + Math.hypot(bx - ax, bz - az), 0);
      assert.ok(Math.abs(perimeter - fenced - PIPICA_GATE_HALF_W * 2) < 1e-6, `${p.id}: fenced ${fenced} of ${perimeter}`);
    }
  });

  it('puts the gate exit and the bench on dry, open ground outside the fence', () => {
    for (const p of parks) {
      const d = TOWN_MAP_V2.districts.find((q) => q.id === p.district)!;
      for (const [what, pt] of [['exit', p.outside], ['bench', p.bench]] as const) {
        assert.equal(pipicaAtV2(parks, pt.x, pt.z), -1, `${p.id} ${what} is inside a park`);
        assert.ok(inRect(d.bounds, pt.x, pt.z), `${p.id} ${what} leaves its district`);
        assert.equal(sampleWaterV2(TOWN_MAP_V2, pt.x, pt.z, 20), null, `${p.id} ${what} is in water`);
        for (const parcel of d.parcels) {
          assert.ok(!inRect(parcel, pt.x, pt.z, 1.5), `${p.id} ${what} is up against parcel ${parcel.id}`);
        }
      }
    }
  });

  it('keeps the water bowls and hurdles inside the fence, clear of the rails', () => {
    for (const d of TOWN_MAP_V2.districts) {
      for (const a of d.anchors) {
        if (!(a.kind === 'hurdle' || a.meta?.bowl)) continue;
        const i = pipicaAtV2(parks, a.x, a.z);
        assert.ok(i >= 0, `${a.id} is outside every park`);
        const r = parks[i].rect;
        const edge = Math.min(a.x - r.x0, r.x1 - a.x, a.z - r.z0, r.z1 - a.z);
        assert.ok(edge >= 0.6, `${a.id} is ${edge.toFixed(2)} m from the fence`);
      }
    }
  });

  it('tells inside from just outside the fence', () => {
    const p = parks.find((q) => q.id === 'pipica7')!;
    assert.equal(pipicaAtV2(parks, (p.rect.x0 + p.rect.x1) / 2, (p.rect.z0 + p.rect.z1) / 2) >= 0, true);
    assert.equal(pipicaAtV2(parks, p.rect.x0 - 0.2, p.gate.z), -1);
    assert.equal(pipicaAtV2(parks, p.outside.x, p.outside.z), -1);
  });
});
