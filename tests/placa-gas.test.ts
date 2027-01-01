import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GAS, GAS_COURTS, GAS_HUT, GAS_LAMPS, GAS_PATHS, GAS_SAND, GAS_SQUARE, GAS_STREETS, GAS_STREET_TREES, GAS_TREES, LLAUNA_FRONT, LLUCH, LLUCH_SAND, LLUCH_TREES,
  PLACA_NOVA, STRIP_LAMPS, STRIP_TREES, clampGas, inGas,
} from '../src/scripts/walk/placaGasGeom.ts';
import { C31_ROADS, CENTER_ROADS, ROAD_CARS } from '../src/scripts/walk/townRoadsGeom.ts';
import { PV_CROSS, PV_NOVA, PV_PLACA, clampPepVentura, inPepVentura } from '../src/scripts/walk/pepVenturaGeom.ts';
import { UNDERPASSES } from '../src/scripts/walk/underpassGeom.ts';
import { standing } from '../src/scripts/walk/sideWalls.ts';

interface Rect { x0: number; x1: number; z0: number; z1: number }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { districts: { id: string; bounds: Rect; blocks: Rect[]; pois: { id: string; x: number; z: number }[] }[] };
const houses = layout.districts.filter((d) => d.id === 'gas' || d.id === 'conquista').flatMap((d) => standing(d.blocks as never[]) as Rect[]);
const over = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-6 && a.x1 > b.x0 + 1e-6 && a.z0 < b.z1 - 1e-6 && a.z1 > b.z0 + 1e-6;
const within = (r: Rect, x: number, z: number, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
const STREETS = Object.values(GAS_STREETS);

test('no house stands in a street or a square of El Progrés, or in another house', () => {
  for (const [i, h] of houses.entries()) {
    for (const s of [...STREETS, LLUCH, GAS_SQUARE, PLACA_NOVA]) assert.ok(!over(h, s), `a house at x ${h.x0}..${h.x1}, z ${h.z0}..${h.z1}`);
    for (const o of houses.slice(i + 1)) assert.ok(!over(h, o));
    for (const s of STREETS) assert.ok(Math.min(s.x1 - s.x0, s.z1 - s.z0) >= 6, 'real street widths');
  }
});

test('Mercat Torner stands in La Conquista behind Plaça Nova', () => {
  const conq = layout.districts.find((d) => d.id === 'conquista')!;
  const poi = conq.pois.find((p) => p.id === 'mercat-torner');
  assert.ok(poi && within(PLACA_NOVA, poi.x, poi.z), 'mercat-torner POI stands in Plaça Nova');
  const mark = (standing(conq.blocks as never[]) as (Rect & { landmark?: number })[]).find((b) => b.landmark);
  assert.ok(mark && mark.x0 === PLACA_NOVA.x0 && mark.x1 === PLACA_NOVA.x1 && mark.z0 === PLACA_NOVA.z1, 'market hall sits behind Plaça Nova');
  assert.deepEqual(clampGas(241, 160), { x: 241, z: 160 }, 'walkers can stand in Plaça Nova');
});

test('walkers keep out of the houses and are never thrown along a street', () => {
  for (let x = GAS.x0 + 0.05; x < GAS.x1 + 1; x += 0.55) for (let z = GAS.z0 + 0.12; z < GAS.z1 + 0.9; z += 0.55) {
    if (!inGas(x, z)) { assert.ok(x > GAS.x1); continue; }
    const c = clampGas(x, z);
    assert.ok(c.z < 33.7 || !houses.some((h) => within(h, c.x, c.z, 0.2)), `${x.toFixed(1)}, ${z.toFixed(1)} goes to ${c.x}, ${c.z}`);
    if (!houses.some((h) => within(h, x, z, 0.4))) assert.ok(Math.hypot(c.x - x, c.z - z) < 1.1, `${x.toFixed(1)}, ${z.toFixed(1)} is thrown to ${c.x}, ${c.z}`);
  }
});

test('there is ground wherever a walker can stand', () => {
  const paved: Rect[] = [...STREETS, LLUCH, GAS_SQUARE, LLAUNA_FRONT, PLACA_NOVA];
  for (let x = GAS.x0 + 0.3; x < GAS.x1; x += 0.35) for (let z = GAS.z0 + 0.2; z < GAS.z1; z += 0.35) {
    const c = clampGas(x, z);
    // The Rambla's own paving reaches z 34.
    assert.ok(c.z < 34 || c.x < GAS.x0 || c.x > GAS.x1 || paved.some((r) => within(r, c.x, c.z)), `nothing under ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`);
  }
});

test('its cross streets run on into Pep Ventura without an unseen wall', () => {
  for (const s of [...PV_CROSS, { ...PV_NOVA, z1: GAS_STREETS.alfons.z1 }, { ...PV_PLACA, z0: GAS_STREETS.macia.z0 }]) for (const z of [s.z0 + 0.6, (s.z0 + s.z1) / 2, s.z1 - 0.6]) for (let x = 272; x < 281; x += 0.1) {
    const c = inGas(x, z) ? clampGas(x, z) : clampPepVentura(x, z);
    assert.ok(Math.hypot(c.x - x, c.z - z) < 1e-6 && (inGas(x, z) || inPepVentura(x, z)), `an unseen wall at ${x.toFixed(1)}, ${z}`);
  }
});

test('nothing stands in the roadways, and the furniture keeps clear of itself', () => {
  const solid: [number, number, number][] = [...GAS_TREES, ...LLUCH_TREES, ...GAS_LAMPS, ...STRIP_TREES, ...STRIP_LAMPS].map(([x, z]) => [x, z, 0.35]);
  for (const [x, z] of GAS_STREET_TREES) solid.push([x, z, 0.6]);
  for (const [x, z, r] of solid) {
    assert.ok(!CENTER_ROADS.some((s) => within(s, x, z, r - 0.05)), `(${x}, ${z}) in the road`);
    assert.ok(!houses.some((h) => within(h, x, z, r - 0.2)), `(${x}, ${z}) in a house`);
    for (const u of UNDERPASSES) assert.ok(z > 27 || Math.abs(x - u.x) > u.half + 1, `(${x}, ${z}) on the way down to the sea`);
  }
  for (const [i, a] of solid.entries()) for (const b of solid.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.3, `${a} and ${b}`);
  for (const c of ROAD_CARS.filter((q) => q.x > 0)) {
    const r = [...CENTER_ROADS, ...C31_ROADS].find((s) => s.along === 'z' && within(s, c.x, c.z))!;
    assert.ok(r && Math.max(r.x1 - c.x, c.x - r.x0) - 0.86 > 2.2, 'room to drive past');
    for (const s of CENTER_ROADS) if (s.along === 'x' && c.x > s.x0 && c.x < s.x1) assert.ok(c.z + 2.05 < s.z0 || c.z - 2.05 > s.z1, `a car at ${c.x}, ${c.z} on the corner`);
  }
  for (const [x, z] of GAS_TREES) assert.ok(within(GAS_SAND, x, z, -0.8));
  for (const [x, z] of LLUCH_TREES) assert.ok(within(LLUCH_SAND, x, z, -0.8));
  assert.ok(GAS_HUT.z1 < GAS_COURTS.z0 && GAS_HUT.z0 > GAS_SAND.z1);
});

test('walks keep clear of the houses, the hut and the parked cars', () => {
  for (const line of GAS_PATHS) for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25);
    for (let k = 0; k <= n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n;
      assert.ok(![...houses, GAS_HUT].some((h) => within(h, x, z, 0.2)), `${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});
