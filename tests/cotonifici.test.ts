import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BRICK_YARD, COT, COT_BANDS, COT_BENCHES, COT_LAMPS, COT_PASSAGE, COT_PATHS, COT_SQUARE, COT_STREETS, COT_STREET_TREES, COT_STRIP_BENCHES, COT_STRIP_LAMPS, COT_STRIP_TREES, COT_TREES,
  DRY_PLOT, PONENT_TREES, PONENT_WALK, SCHOOL_COURT, YARD_TREES, clampCotonifici, inCotonifici,
} from '../src/scripts/walk/cotonificiGeom.ts';
import { C31_ROADS, CENTER_ROADS, PONENT, ROAD_CARS } from '../src/scripts/walk/townRoadsGeom.ts';
import { PV_EAST, PV_STREET, clampPepVentura, inPepVentura } from '../src/scripts/walk/pepVenturaGeom.ts';
import { ESPLANADE_X0 } from '../src/scripts/walk/hotelGeom.ts';
import { SAND_END } from '../src/scripts/walk/portRiseGeom.ts';
import { MARINA_DX } from '../src/scripts/walk/marinaOffset.ts';
import { standing } from '../src/scripts/walk/sideWalls.ts';

interface Rect { x0: number; x1: number; z0: number; z1: number }
interface Placed { id: string; x: number; z: number }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as {
  ramps: number[]; metros: (Rect & { id: string })[]; districts: { id: string; bounds: Rect; blocks: Rect[]; landmarks: (Rect & { id: string })[]; pois: Placed[] }[];
};
const housesOf = (...ids: string[]) => layout.districts.filter((d) => ids.includes(d.id)).flatMap((d) => standing(d.blocks as never[]) as Rect[]);
const houses = housesOf('cotonifici', 'cervantes');
const over = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-6 && a.x1 > b.x0 + 1e-6 && a.z0 < b.z1 - 1e-6 && a.z1 > b.z0 + 1e-6;
const within = (r: Rect, x: number, z: number, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
const STREETS: Rect[] = Object.values(COT_STREETS);
const OPEN: Rect[] = [...STREETS, PONENT_WALK, COT_SQUARE, BRICK_YARD, COT_PASSAGE, SCHOOL_COURT];

test('Pep Ventura, the Palau and the port stand as far apart as they really do', () => {
  // Meters along the coast from the center, off the ICGC map; a third of that in the walk.
  const at = (id: string, mark: string) => { const m = layout.districts.find((d) => d.id === id)!.landmarks.find((l) => l.id === mark)!; return (m.x0 + m.x1) / 2; };
  const real = (along: number) => 62 + along / 3;
  for (const [what, x, along] of [
    ['Carrer de Cervantes', (COT_STREETS.cervantes.x0 + COT_STREETS.cervantes.x1) / 2, 945], ['Plaça del Cotonifici', (COT_SQUARE.x0 + COT_SQUARE.x1) / 2, 1020],
    ['Carrer de Ponent', PONENT.x, 1090], ['the Palau', at('ronda', 'palau'), 1154], ['the start of the port', MARINA_DX - 214, 1130],
  ] as const) assert.ok(Math.abs(x - real(along)) < 6, `${what} is at x ${x}, and really at ${real(along).toFixed(0)}`);
});

test('no house stands in a street or square round Plaça del Cotonifici, or in another house', () => {
  assert.ok(houses.length > 50);
  for (const [i, h] of houses.entries()) {
    for (const s of [...OPEN, DRY_PLOT]) assert.ok(!over(h, s), `a house at x ${h.x0}..${h.x1}, z ${h.z0}..${h.z1}`);
    for (const o of houses.slice(i + 1)) assert.ok(!over(h, o), `houses at ${h.x0}, ${h.z0} and ${o.x0}, ${o.z0}`);
  }
  for (const s of STREETS) assert.ok(Math.min(s.x1 - s.x0, s.z1 - s.z0) >= 6, 'real street widths');
});

test('walkers keep out of the houses and are never thrown along a street', () => {
  for (let x = COT.x0 + 0.05; x < PONENT_WALK.x1; x += 0.55) for (let z = COT.z0 + 0.12; z < COT.z1; z += 0.55) {
    assert.ok(inCotonifici(x, z));
    const c = clampCotonifici(x, z);
    assert.ok(c.z < 34 || !houses.some((h) => within(h, c.x, c.z, 0.2)), `${x.toFixed(1)}, ${z.toFixed(1)} goes to ${c.x}, ${c.z}`);
    // The fenced plot is no house, but nobody gets in there either.
    if (![...houses, DRY_PLOT].some((h) => within(h, x, z, 0.4))) assert.ok(Math.hypot(c.x - x, c.z - z) < 1.1, `${x.toFixed(1)}, ${z.toFixed(1)} is thrown to ${c.x}, ${c.z}`);
    assert.ok(c.z < 34 || c.x < COT.x0 || c.x > COT.x1 || OPEN.some((r) => within(r, c.x, c.z, 1e-6)), `nothing under ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`);
  }
});

test('its cross streets run on into Pep Ventura and Carrer de Ponent without an unseen wall', () => {
  for (const s of [COT_STREETS.industria, COT_STREETS.progres, COT_STREETS.alfons]) for (const z of [s.z0 + 0.6, (s.z0 + s.z1) / 2, s.z1 - 0.6]) for (let x = PV_STREET.x1 + 1; x < PONENT_WALK.x1 - 0.5; x += 0.1) {
    const c = inCotonifici(x, z) ? clampCotonifici(x, z) : clampPepVentura(x, z);
    assert.ok(Math.hypot(c.x - x, c.z - z) < 1e-6 && (inCotonifici(x, z) || inPepVentura(x, z)), `an unseen wall at ${x.toFixed(1)}, ${z}`);
  }
  for (const s of PV_EAST) assert.equal(s.x1, COT.x0);
});

test('nothing stands in the roadways round Plaça del Cotonifici, and the furniture keeps clear of itself', () => {
  const solid: [number, number, number][] = [...COT_TREES, ...YARD_TREES, ...COT_LAMPS, ...PONENT_TREES, ...COT_STRIP_TREES, ...COT_STRIP_LAMPS].map(([x, z]) => [x, z, 0.35]);
  for (const [x, z] of COT_STREET_TREES) solid.push([x, z, 0.6]);
  for (const [x, z] of COT_BENCHES) solid.push([x, z, 0.35]);
  for (const x of COT_STRIP_BENCHES) solid.push([x, 24, 0.35]);
  for (const [x, z, r] of solid) {
    assert.ok(!CENTER_ROADS.some((s) => within(s, x, z, r - 0.05)), `(${x}, ${z}) in the road`);
    assert.ok(!houses.some((h) => within(h, x, z, r - 0.2)), `(${x}, ${z}) in a house`);
  }
  for (const [i, a] of solid.entries()) for (const b of solid.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.1, `${a} and ${b}`);
  for (const c of ROAD_CARS.filter((q) => q.x > COT.x0)) {
    const r = [...CENTER_ROADS, ...C31_ROADS].find((s) => s.along === 'z' && within(s, c.x, c.z))!;
    assert.ok(r && Math.max(r.x1 - c.x, c.x - r.x0) - 0.86 > 2.2, 'room to drive past');
    for (const s of CENTER_ROADS) if (s.along === 'x') assert.ok(!(c.x > s.x0 && c.x < s.x1) || c.z + 2.05 < s.z0 || c.z - 2.05 > s.z1, `a car at ${c.x}, ${c.z} on the corner`);
  }
  for (const b of COT_BANDS) assert.ok(within(COT_SQUARE, b.x0, b.z0) && within(COT_SQUARE, b.x1, b.z1));
});

test('walks round Plaça del Cotonifici keep clear of the houses, the plot and the parked cars', () => {
  for (const line of COT_PATHS) for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25);
    for (let k = 0; k <= n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n;
      assert.ok(![...houses, DRY_PLOT].some((h) => within(h, x, z, 0.2)), `${x.toFixed(1)}, ${z.toFixed(1)}`);
      assert.ok(!ROAD_CARS.some((c) => Math.abs(x - c.x) < 0.95 && Math.abs(z - c.z) < 2.1), `a parked car at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});

test('the seafront is built on and stepped down from all the way to the port', () => {
  const strip = housesOf('seafront').filter((b) => b.z0 === -10).sort((a, b) => a.x0 - b.x0);
  for (let i = 1; i < strip.length; i++) if (strip[i].x0 > 311) assert.ok(strip[i].x0 - strip[i - 1].x1 >= 3 && strip[i].x0 - strip[i - 1].x1 < 40, `the gap at x ${strip[i - 1].x1}`);
  assert.ok(strip[strip.length - 1].x1 <= ESPLANADE_X0);
  const ramps = layout.ramps.filter((x) => x > 280 && x < SAND_END);
  for (let i = 1; i < ramps.length; i++) assert.ok(ramps[i] - ramps[i - 1] <= 30, `no way down to the sand between ${ramps[i - 1]} and ${ramps[i]}`);
});
