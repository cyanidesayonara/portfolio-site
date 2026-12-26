import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EGGS, MURALS, PIECES, blockTop, eggAt, standing, sideWalls, windowY } from '../src/scripts/walk/sideWalls.ts';

const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'));
const blocks = layout.districts.flatMap((d: { blocks: unknown[] }) => standing(d.blocks as never[])) as any[];
const block = (o: object) => ({ x0: 0, x1: 20, z0: 0, z1: 20, floors: 4, faces: ['-z'], groundFloor: true, ...o }) as never;

describe('side walls', () => {
  it('leave street fronts alone and never put a window inside a building', () => {
    let n = 0;
    for (const b of blocks) {
      for (const c of sideWalls(b, blocks, true).cells) {
        n++;
        assert.ok(!b.faces.includes(c.face));
        if (c.floor < 0) continue;
        const along = c.face[1] === 'z', out = 0.3 * (c.face[0] === '+' ? 1 : -1);
        const fixed = c.face === '+z' ? b.z1 : c.face === '-z' ? b.z0 : c.face === '+x' ? b.x1 : b.x0;
        const [x, z] = along ? [c.s, fixed + out] : [fixed + out, c.s];
        const y = (b.baseY ?? 0) + windowY(c.floor);
        for (const o of blocks) assert.ok(!(o !== b && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && blockTop(o) > y));
      }
    }
    assert.ok(n > 300, `${n} cells`);
  });
  it('give every Easter egg one wall of the right kind', () => {
    const found: number[] = [];
    for (const d of layout.districts) for (const b of standing(d.blocks as never[]) as any[]) for (const c of sideWalls(b, blocks, b.groundFloor && d.id !== 'hill').cells) {
      if (c.kind !== 'mural' && c.kind !== 'piece') continue;
      const fixed = c.face === '+z' ? b.z1 : c.face === '-z' ? b.z0 : c.face === '+x' ? b.x1 : b.x0;
      const k = c.face[1] === 'z' ? eggAt(c.face, c.s, fixed) : eggAt(c.face, fixed, c.s);
      if (k === undefined) continue;
      assert.ok(c.kind === 'mural' ? k >= MURALS && k < 10 : k >= PIECES && k < 38, `${c.kind} ${k}`);
      found.push(k);
    }
    assert.deepEqual(found.sort((a, b) => a - b), EGGS.map((e) => e.k).sort((a, b) => a - b));
  });
  it('show only above a lower neighbor', () => {
    const b = block({ faces: ['-z', '+z', '-x'] }), low = block({ x0: 20, x1: 40, floors: 1 });
    const { cells, pipes } = sideWalls(b, [b, low], true);
    assert.ok(cells.length > 0 && cells.every((c) => c.floor >= 1), JSON.stringify(cells[0]));
    assert.equal(pipes.length, 0);
  });
});
