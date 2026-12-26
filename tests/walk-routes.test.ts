import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { standing } from '../src/scripts/walk/sideWalls.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/scripts/walk/data/${f}`, import.meta.url), 'utf8'));
const routes: { from: [number, number][]; line: [number, number, number?][] }[] = read('ped-routes.json');
const blocks: { x0: number; x1: number; z0: number; z1: number }[] = read('seafront.json').districts.flatMap((d: { blocks: [] }) => standing(d.blocks));

describe('routed pedestrian paths', () => {
  it('keep every stop of the path they replace', () => {
    assert.ok(routes.length > 0);
    for (const { from, line } of routes) assert.equal(line.filter((p) => !p[2]).length, from.length);
  });
  it('never cross a building', () => {
    for (const { line } of routes) for (let k = 0; k + 1 < line.length; k++) {
      const [a, b] = [line[k], line[k + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25) || 1;
      for (let i = 0; i <= n; i++) {
        const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n;
        assert.ok(!blocks.some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1), `${x.toFixed(1)},${z.toFixed(1)}`);
      }
    }
  });
});
