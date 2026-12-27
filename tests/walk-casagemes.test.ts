import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { standing } from '../src/scripts/walk/sideWalls.ts';
import { CG_BENCHES, CG_FOUNTAIN, CG_LAMPS, CG_PLAY, CG_ROUND, CG_SQUARE, CG_TREES, cgWorld, clampCasagemes } from '../src/scripts/walk/casagemesGeom.ts';
import { clampSantPau } from '../src/scripts/walk/canSoleiGeom.ts';
import { PRIM_STREET } from '../src/scripts/walk/santpauGeom.ts';

interface Rect { x0: number; x1: number; z0: number; z1: number }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'));
type Block = Rect & { instead?: Block[] };
const districts = layout.districts as { id: string; blocks: Block[] }[];

describe('blocks that give way to others', () => {
  it('keep them inside their own ground, without overlaps', () => {
    let n = 0;
    for (const d of districts) {
      // A big hall may take the ground of two such blocks (the market does), never anyone else's.
      const ground = d.blocks.filter((b) => b.instead), stand = standing(d.blocks);
      for (const q of ground.flatMap((b) => b.instead!)) {
        n++;
        for (const x of [q.x0, q.x1]) for (const z of [q.z0, q.z1]) {
          // Carrer de Francesc Layret and what is behind it, on open ground where Plaça de Pompeu Fabra used to start.
          if ((d.id === 'plaza' || d.id === 'hill') && q.x0 >= -20 && q.x1 <= 39 && q.z0 >= 161) continue;
          // The far side of Avinguda d'en Martí Pujol, on what were the yards behind the town and the plaza.
          if ((d.id === 'town' || d.id === 'plaza') && q.x0 >= 62 && q.x1 <= 78 && q.z1 > 60 && q.z1 <= 139) continue;
          assert.ok(ground.some((b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1), `${d.id} ${q.x0},${q.z0}`);
        }
        for (const o of stand) if (o !== q) assert.ok(o.x0 >= q.x1 || o.x1 <= q.x0 || o.z0 >= q.z1 || o.z1 <= q.z0, `${d.id} ${q.x0},${q.z0} overlaps`);
      }
    }
    assert.ok(n >= 8);
  });
});

describe('Casagemes square', () => {
  const blocks = districts.flatMap((d) => standing(d.blocks)), S = CG_SQUARE;
  it('lies in a gap between houses, off Carrer de Prim', () => {
    for (const b of blocks) assert.ok(b.x0 >= S.x1 || b.x1 <= S.x0 || b.z0 >= S.z1 || b.z1 <= S.z0);
    assert.equal(S.x1, PRIM_STREET.x0);
    const far = cgWorld(CG_ROUND.a, CG_ROUND.b), near = cgWorld(-CG_ROUND.a, 0);
    assert.ok(far.x > S.x0 && far.z < S.z1 && near.x < S.x1 && near.z > S.z0);
  });
  it('keeps its furniture inside and clear of the fountain', () => {
    const spots = [...CG_TREES.map(([x, z]) => [x, z]), ...CG_BENCHES.map(([x, z]) => [x, z]), ...CG_LAMPS, [CG_PLAY.slide.x, CG_PLAY.slide.z], [CG_PLAY.rider.x, CG_PLAY.rider.z]];
    for (const [i, [x, z]] of spots.entries()) {
      const at = cgWorld(x, z);
      assert.ok(at.x > S.x0 + 0.5 && at.x < S.x1 - 0.5 && at.z > S.z0 + 0.5 && at.z < S.z1 - 0.5, `${x},${z}`);
      assert.ok(Math.hypot(x - CG_FOUNTAIN.x, z - CG_FOUNTAIN.z) > CG_FOUNTAIN.r + 1, `${x},${z} by the fountain`);
      for (const [u, v] of spots.slice(i + 1)) assert.ok(Math.hypot(x - u, z - v) > 1.8, `${x},${z} by ${u},${v}`);
    }
  });
  it('is walked into from the street and never lets go into the houses', () => {
    const at = (x: number, z: number) => clampSantPau(x, z, -203.6, 125.6);
    assert.deepEqual(at(-180, 50), { x: -180, z: 50 });
    assert.deepEqual(at(-191, 50), { x: S.x0 + 0.4, z: 50 });
    assert.deepEqual(at(-180, 43.8), { x: -180, z: S.z0 + 0.4 });
    assert.deepEqual(at(-170.3, 66.2), { x: S.x1, z: 66.2 }, 'round the corner, back to the street');
    assert.deepEqual(at(-166, 55), { x: -166, z: 55 }, 'the street is left alone');
    assert.equal(clampCasagemes(-166, 55), undefined);
  });
});
