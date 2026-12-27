import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { standing } from '../src/scripts/walk/sideWalls.ts';
import { onPompeuRoad } from '../src/scripts/walk/pompeuGeom.ts';
import { LAYRET_ASPHALT } from '../src/scripts/walk/layretGeom.ts';
import { ARCADE_OUT, ARCADE_PILLAR, BAR_RAIL, MASTS, SAUSAGE_BAR, VILA_BENCHES, VILA_BINS, VILA_BOLLARDS, VILA_ORANGES, VILA_ROAD, VILA_ROAD_HALF, VILA_SIGNAL, vilaRoadZ } from '../src/scripts/walk/vilaGeom.ts';

interface Front { face: string; kind?: string; sign?: string }
interface Block { x0: number; x1: number; z0: number; z1: number; floors: number; faces: string[]; landmark?: number; instead?: Block[]; front?: Front | Front[] }
const districts = (JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { districts: { id: string; blocks: Block[] }[] }).districts;
const plaza = standing(districts.find((d) => d.id === 'plaza')!.blocks), town = standing(districts.find((d) => d.id === 'town')!.blocks);
const fronts = (b: Block) => (b.front ? [b.front].flat() : []);

test('the middle of Plaça de la Vila is left open', () => {
  const things = [...VILA_BENCHES.map((b) => [b.x, b.z]), ...VILA_BINS, ...VILA_ORANGES, VILA_SIGNAL, ...VILA_BOLLARDS] as [number, number][];
  for (const [x, z] of things) assert.ok(!(Math.abs(x) < 11 && z > 136 && z < 155), `something stands in the open square at ${x}, ${z}`);
  assert.equal(MASTS.length, 4);
});

test('nothing on the square stands inside a house or on the road', () => {
  const r = 0.3, all = [...VILA_BENCHES.map((b) => [b.x, b.z]), ...VILA_BINS, ...VILA_ORANGES, ...MASTS, VILA_SIGNAL, ...VILA_BOLLARDS] as [number, number][];
  for (const [x, z] of all) {
    for (const b of [...plaza, ...town]) assert.ok(!(x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r), `${x}, ${z} is in the house at ${b.x0}, ${b.z0}`);
    assert.ok(!onPompeuRoad(x, z, 0.1), `${x}, ${z} is on Pompeu Fabra's streets`);
    if (x > -45) assert.ok(Math.abs(z - vilaRoadZ(x)) > VILA_ROAD_HALF + 0.1 || x > VILA_ROAD[0][0], `${x}, ${z} is on the road`);
  }
});

test('the road runs on into Carrer de Francesc Layret', () => {
  assert.equal(VILA_ROAD[0][0], LAYRET_ASPHALT[LAYRET_ASPHALT.length - 1][0]);
  for (const [a, c] of VILA_ROAD) for (const b of plaza) assert.ok(!(a > b.x0 && a < b.x1 && c + VILA_ROAD_HALF > b.z0 && c - VILA_ROAD_HALF < b.z1), `the road runs through the house at ${b.x0}, ${b.z0}`);
});

test('the square has its bank, its arcade, its hall and the bar on the corner, each facing it', () => {
  const kinds = [...plaza, ...town].flatMap((b) => fronts(b).filter((f) => f.kind).map((f) => ({ b, f })));
  const at = (kind: string) => kinds.filter((k) => k.f.kind === kind);
  assert.ok(at('bank').some(({ b, f }) => b.x0 === 20 && f.face === '-x'));
  assert.ok(at('modern').some(({ b, f }) => b.x1 === -20 && f.face === '+x'));
  assert.ok(at('hall').some(({ b, f }) => b.z0 === 161 && f.face === '-z'));
  const bar = at('bar')[0].b;
  assert.deepEqual([bar.x1, bar.z1], [SAUSAGE_BAR.x1, SAUSAGE_BAR.z]);
  assert.ok(SAUSAGE_BAR.x0 > bar.x0 && BAR_RAIL.z > SAUSAGE_BAR.z + 0.8);
  for (const { b, f } of [...plaza, ...town].flatMap((b) => fronts(b).map((f) => ({ b, f })))) assert.ok(b.faces.includes(f.face), `the house at ${b.x0}, ${b.z0} has a front on a side it does not show`);
});

test('the houses on the square meet with no gap or overlap', () => {
  const side = plaza.filter((b) => b.x1 === -20 && b.z0 < 155).sort((p, q) => p.z0 - q.z0);
  assert.equal(side[0].z0, 101);
  assert.equal(side[side.length - 1].z1, 155);
  for (let i = 1; i < side.length; i++) assert.equal(side[i].z0, side[i - 1].z1);
  const corner = plaza.filter((b) => b.x0 >= -20 && b.x1 <= -12 && b.z0 >= 161);
  assert.equal(corner.reduce((a, b) => a + (b.x1 - b.x0) * (b.z1 - b.z0), 0).toFixed(3), (8 * 12).toFixed(3));
});

test('a way is left behind the arcade\'s pillars', () => {
  assert.ok(ARCADE_PILLAR.out - ARCADE_PILLAR.half >= 1);
  assert.ok(ARCADE_PILLAR.out + ARCADE_PILLAR.half <= ARCADE_OUT);
});
