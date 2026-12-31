import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALFONS, AVENUE_HALF, AVENUE_Z, CROSSING, ROUNDABOUT, onStreet } from '../src/scripts/walk/avenueGeom.ts';
import { GN_LINK, GN_SQUARE } from '../src/scripts/walk/gorgNordGeom.ts';
import { AVENUE_DZ, RONDA_DX, RONDA_DZ } from '../src/scripts/walk/marinaOffset.ts';
import { SCOOTER_HIT_R, SCOOTER_LANES } from '../src/scripts/walk/rondaLogic.ts';
import { standing } from '../src/scripts/walk/sideWalls.ts';
import {
  INLAND_Z, PONENT_DALT, PONENT_DALT_LAMPS, PONENT_DALT_TREES, TAR, TAR_BEDS, TAR_BENCHES, TAR_BOWL, TAR_DECK, TAR_FINGERPOST, TAR_FOUNTAIN, TAR_HOOPS, TAR_LAMPS, TAR_PADS, TAR_PATHS, TAR_PEN_BENCH,
  TAR_PERGOLA, TAR_PICNIC, TAR_PINES, TAR_PIPICA, TAR_PLANES, TAR_PLANTERS, TAR_SEAT_PINE, TAR_SEAT_R, TAR_SIGN, TAR_SQUARE, TAR_STREET_TREES, TAR_STRIPS, TAR_TABLE, clampInland, inInland, inTarPipica,
} from '../src/scripts/walk/tarradellasGeom.ts';
import { INLAND_ROADS, PONENT, SAGARRA, STREET_ZEBRAS } from '../src/scripts/walk/townRoadsGeom.ts';

interface Rect { x0: number; x1: number; z0: number; z1: number }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as {
  pipica6: Rect & { gateZ0: number; gateZ1: number }; metros: (Rect & { id: string })[];
  districts: { id: string; bounds: Rect; blocks: Rect[]; landmarks: (Rect & { id: string })[] }[];
};
const houses = layout.districts.filter((d) => ['gorgnord', 'tarradellas', 'ponentdalt', 'cervantes', 'cotonifici'].includes(d.id)).flatMap((d) => standing(d.blocks as never[]) as Rect[]);
const over = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-6 && a.x1 > b.x0 + 1e-6 && a.z0 < b.z1 - 1e-6 && a.z1 > b.z0 + 1e-6;
const from = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));

/** Everything that stands here: what, where, and how far round its middle it takes up room. */
const THINGS: [string, number, number, number][] = [
  ...TAR_PINES.map(([x, z], i): [string, number, number, number] => [`pine ${i}`, x, z, i === TAR_SEAT_PINE ? TAR_SEAT_R + 0.1 : 0.85]),
  ...TAR_PLANES.map(([x, z], i): [string, number, number, number] => [`plane tree ${i}`, x, z, 0.8]),
  ...[...TAR_STREET_TREES, ...PONENT_DALT_TREES].map(([x, z], i): [string, number, number, number] => [`street tree ${i}`, x, z, 0.5]),
  ...[...TAR_LAMPS, ...PONENT_DALT_LAMPS].map(([x, z], i): [string, number, number, number] => [`lamp ${i}`, x, z, 0.35]),
  ...TAR_BENCHES.map(([x, z], i): [string, number, number, number] => [`bench ${i}`, x, z, 0.6]),
  ...TAR_PICNIC.map(([x, z], i): [string, number, number, number] => [`picnic table ${i}`, x, z, 1.1]),
  ...TAR_BEDS.map(([x, z], i): [string, number, number, number] => [`bed ${i}`, x, z, 1.2]),
  ...TAR_PLANTERS.map(([x, z], i): [string, number, number, number] => [`planter ${i}`, x, z, 1.4]),
  ...TAR_HOOPS.map(([x, z, n], i): [string, number, number, number] => [`hoops ${i}`, x + (n - 1) * 0.4, z, 1.3]),
  ['chess table', TAR_TABLE[0], TAR_TABLE[1], 1.2], ['fountain', TAR_FOUNTAIN[0], TAR_FOUNTAIN[1], 0.3], ['fingerpost', TAR_FINGERPOST[0], TAR_FINGERPOST[1], 0.2],
  ['way sign', TAR_SIGN[0], TAR_SIGN[1], 0.9], ['skateboard', TAR_DECK[0], TAR_DECK[1], 0.8], ['pen bench', TAR_PEN_BENCH.x + 0.4, TAR_PEN_BENCH.z, 0.6],
];

test('Gorg and the Palau stand where they really do, and the finished squares moved whole', () => {
  // Meters inland of the promenade, off the ICGC map; a third of that in the walk.
  const real = (inland: number) => 17 + inland / 3;
  const palau = layout.districts.find((d) => d.id === 'ronda')!.landmarks.find((l) => l.id === 'palau')!;
  assert.ok(Math.abs((palau.z0 + palau.z1) / 2 - real(913)) < 8, `the Palau is at z ${(palau.z0 + palau.z1) / 2}, and really at ${real(913).toFixed(0)}`);
  assert.equal(RONDA_DZ - AVENUE_DZ, 53);
  assert.equal(GN_SQUARE.z1 - GN_SQUARE.z0, 38, 'the metro square is as deep as it was');
  const gorg = layout.metros.find((m) => m.id === 'gorg')!;
  assert.ok(gorg.z0 > GN_SQUARE.z0 && gorg.z1 < GN_SQUARE.z1);
});

test('the streets here are free of houses, and no two houses stand in each other', () => {
  const roads: Rect[] = [...INLAND_ROADS, { x0: TAR.x0, x1: 560, z0: AVENUE_Z - AVENUE_HALF, z1: AVENUE_Z + AVENUE_HALF }, TAR_SQUARE, PONENT_DALT, TAR_PIPICA, GN_SQUARE, GN_LINK, ...TAR_PADS];
  houses.forEach((h, i) => {
    const at = `a house at x ${h.x0}..${h.x1}, z ${h.z0}..${h.z1}`;
    for (const r of roads) assert.ok(!over(h, r), `${at} stands in x ${r.x0}..${r.x1}, z ${r.z0}..${r.z1}`);
    for (let x = h.x0; x <= h.x1; x += 1) for (let z = h.z0; z <= h.z1; z += 1) assert.ok(!onStreet(x - RONDA_DX, z - AVENUE_DZ, 1.5), `${at} stands on a street at ${x}, ${z}`);
    houses.slice(0, i).forEach((o) => assert.ok(!over(h, o), `${at} stands in another`));
  });
});

test('what stands on the pavements and in the square leaves the roads, the crossings and the way in free', () => {
  THINGS.forEach(([name, x, z, r], i) => {
    const at = `${name} at ${x.toFixed(1)}, ${z.toFixed(1)}`, lx = x - RONDA_DX, lz = z - AVENUE_DZ;
    assert.ok(!onStreet(lx, lz, r + 0.1), `${at} is in the road`);
    for (const q of INLAND_ROADS) assert.ok(from(q, x, z) > r + 0.1, `${at} is in the road`);
    for (const h of houses) assert.ok(from(h, x, z) > r + 0.1, `${at} is in a house`);
    for (const s of TAR_STRIPS) assert.ok(from(s, x, z) > (name.startsWith('bench') ? 0.35 : r), `${at} is in a strip of trees`);
    if (!name.startsWith('pen')) assert.ok(from(TAR_PIPICA, x, z) > r + 0.2, `${at} is in the pen`);
    // The gate, both zebras to the Palau and the crossing with its scooters.
    assert.ok(from({ x0: TAR_PIPICA.x1, x1: TAR_PIPICA.x1 + 2.5, z0: TAR_PIPICA.gateZ0, z1: TAR_PIPICA.gateZ1 }, x, z) > (name === 'pen bench' ? 0.3 : r), `${at} is before the gate`);
    for (const q of STREET_ZEBRAS) if (q.z === ALFONS.z) assert.ok(Math.abs(x - q.x) > 1.4 + r || Math.abs(z - q.z) > 8, `${at} is before a zebra`);
    assert.ok(lx + r < CROSSING.x0 || lx - r > CROSSING.x1 || Math.abs(z - AVENUE_Z) > 14, `${at} is before the crossing`);
    if (Math.abs(z - AVENUE_Z) < 13) for (const lane of SCOOTER_LANES) assert.ok(Math.abs(lx - lane) > r + SCOOTER_HIT_R, `${at} is in the scooters' way`);
    assert.ok(Math.hypot(lx - ROUNDABOUT.x, lz - ROUNDABOUT.z) > ROUNDABOUT.r + r + 1, `${at} is in the roundabout`);
    for (const [other, ox, oz, o] of THINGS.slice(0, i)) {
      if (name.startsWith('bench') && other.startsWith('bench')) continue;
      assert.ok(Math.hypot(x - ox, z - oz) > r + o, `${at} stands in ${other}`);
    }
  });
  for (const px of [TAR_PERGOLA.x0, TAR_PERGOLA.x1]) for (const pz of [TAR_PERGOLA.z0, TAR_PERGOLA.z1]) for (const [x, z] of TAR_PINES) assert.ok(Math.hypot(px - x, pz - z) > 1.5, 'the pergola is clear of the pines');
});

test('the pen is the one in the layout data, with its bowl inside and its bench outside', () => {
  assert.deepEqual({ ...TAR_PIPICA }, (({ x0, x1, z0, z1, gateZ0, gateZ1 }) => ({ x0, x1, z0, z1, gateZ0, gateZ1 }))(layout.pipica6));
  assert.ok(inTarPipica(TAR_BOWL.x, TAR_BOWL.z) && !inTarPipica(TAR_PEN_BENCH.x, TAR_PEN_BENCH.z));
  assert.ok(TAR_PIPICA.x1 - TAR_PIPICA.x0 >= 14 && TAR_PIPICA.z1 - TAR_PIPICA.z0 >= 14, 'as big as it was');
});

test('walkers get about here and are never thrown', () => {
  // Every spot in it stays put, and one just outside goes back in by a step.
  for (let x = 400; x < 556; x += 1.3) for (let z = 204; z < 338; z += 1.3) {
    if (!inInland(x, z)) continue;
    const c = clampInland(x, z);
    assert.ok(Math.hypot(c.x - x, c.z - z) < 12, `thrown from ${x}, ${z}`);
    assert.deepEqual(clampInland(c.x, c.z), c);
  }
  assert.deepEqual(clampInland(488, INLAND_Z + 1), { x: 488, z: INLAND_Z + 1 });
  assert.deepEqual(clampInland(PONENT.x, 260), { x: PONENT.x, z: 260 });
  for (const [k, path] of TAR_PATHS.entries()) path.forEach(([ax, az], i) => {
    const [bx, bz] = path[(i + 1) % path.length], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
    for (let j = 0; j <= n; j++) {
      const x = ax + ((bx - ax) * j) / n, z = az + ((bz - az) * j) / n, at = `walk ${k} at ${x.toFixed(1)}, ${z.toFixed(1)}`;
      assert.ok(inInland(x, z), `${at} is out of bounds`);
      for (const h of houses) assert.ok(from(h, x, z) > 0.4, `${at} is in a house`);
      for (const [name, tx, tz, r] of THINGS) if (name !== 'skateboard') assert.ok(Math.hypot(tx - x, tz - z) > Math.min(r, 0.6) + 0.25, `${at} goes through ${name}`);
    }
  });
});

test('Sagarra and Carrer de Ponent both lead up to Avinguda d\'Alfons XIII', () => {
  for (const x of [SAGARRA.x, PONENT.x]) {
    const r = INLAND_ROADS.find((q) => q.along === 'z' && x > q.x0 && x < q.x1)!;
    assert.ok(r.z0 <= AVENUE_Z + AVENUE_HALF && r.z1 >= ALFONS.z);
  }
});
