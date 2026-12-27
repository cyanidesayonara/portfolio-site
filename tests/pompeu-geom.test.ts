import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { standing } from '../src/scripts/walk/sideWalls.ts';
import {
  AVENUE_PLANES, CAGE, EAST_H, GALLERY, EAST_SAND, PARKED, POMPEU_ARMCHAIR, POMPEU_BAR, POMPEU_BENCHES, POMPEU_BOUNDS, POMPEU_CANOPY, POMPEU_COURT, POMPEU_LAMPS,
  POMPEU_PALMS, POMPEU_PATHS, POMPEU_PIT, POMPEU_PLANES, POMPEU_ROUNDABOUT, POMPEU_SWINGS, POMPEU_TABLES, POMPEU_ZEBRAS, RING, SHIP, SHIP_BRIDGE,
  SHIP_RAIL, SHIP_SLIDE, WEST_H, WEST_SAND, WEST_WALL, WHITE_WALL_W, alongWall, clampPompeu, eastSlope, fromPit, inPoly, inPompeu, inPompeuSand, onPompeuRoad,
  onShip, pompeuRise, terrace, westSlope, type Pt,
} from '../src/scripts/walk/pompeuGeom.ts';
import { clampPepVentura, inPepVentura } from '../src/scripts/walk/pepVenturaGeom.ts';
import { LANE_LEN, RingTraffic, laneAt } from '../src/scripts/walk/pompeuTraffic.ts';

const segDist = (x: number, z: number, [ax, az]: Pt, [bx, bz]: Pt) => {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
  return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
};
const lineDist = (x: number, z: number, l: readonly Pt[]) => Math.min(...l.slice(1).map((b, i) => segDist(x, z, l[i], b)));
interface Rect { x0: number; x1: number; z0: number; z1: number }
const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as {
  metros: { x0: number; x1: number; z0: number; z1: number }[];
  districts: { blocks: (Rect & { instead?: Rect[] })[] }[];
};
const METRO = layout.metros[0];
const inMetro = (x: number, z: number, pad: number) => x > METRO.x0 - pad && x < METRO.x1 + pad && z > METRO.z0 - pad && z < METRO.z1 + pad;
const trees: readonly Pt[] = [...POMPEU_PLANES, ...AVENUE_PLANES, ...POMPEU_PALMS.map(([x, z]) => [x, z] as Pt)];

test('streets run all the way round Plaça de Pompeu Fabra, with no house in them or in the square', () => {
  const [a, b] = [RING[0], RING[RING.length - 1]];
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01, 'the ring closes');
  for (const [x, z] of [[71, 163.6], [51.1, 180], [111, 197.2], [157, 183]]) assert.ok(onPompeuRoad(x, z), `no street at ${x}, ${z}`);
  for (const k of layout.districts.flatMap((d) => standing(d.blocks))) {
    for (const [x, z] of RING) assert.ok(x < k.x0 - 2.6 || x > k.x1 + 2.6 || z < k.z0 - 2.6 || z > k.z1 + 2.6, `a house at ${k.x0}, ${k.z0} stands in the street`);
    assert.ok(k.x1 <= 53.6 || k.x0 >= 159 || k.z1 <= 163 || k.z0 >= 200, `a house at ${k.x0}, ${k.z0} stands in the square`);
  }
});

test('nothing that stands in the square is in a road, on the metro stairs or through a wall', () => {
  const spots: readonly (readonly [string, number, number, number])[] = [
    ...trees.map(([x, z]) => ['tree', x, z, 0.3] as const), ...POMPEU_LAMPS.map(([x, z]) => ['lamp', x, z, 0.2] as const),
    ...POMPEU_BENCHES.map(([x, z]) => ['bench', x, z, 0.5] as const), ...POMPEU_TABLES.map(([x, z]) => ['table', x, z, 0.9] as const),
    ['armchair', POMPEU_ARMCHAIR.x, POMPEU_ARMCHAIR.z, 0.8], ['sign', POMPEU_ARMCHAIR.sign.x, POMPEU_ARMCHAIR.sign.z, 0.35],
    ['bar', POMPEU_BAR.x, POMPEU_BAR.z, 1.6], ['swings', POMPEU_SWINGS.x, POMPEU_SWINGS.z, 1.2], ['roundabout', POMPEU_ROUNDABOUT.x, POMPEU_ROUNDABOUT.z, POMPEU_ROUNDABOUT.r],
  ];
  const white: Pt[] = [alongWall(0, WHITE_WALL_W / 2), alongWall(1, WHITE_WALL_W / 2)], C = POMPEU_COURT, h = C.hedge;
  for (const [what, x, z, r] of spots) {
    assert.ok(!onPompeuRoad(x, z, r), `${what} at ${x}, ${z} stands in the road`);
    assert.ok(!inMetro(x, z, r + 0.3), `${what} at ${x}, ${z} stands on the metro stairs`);
    assert.ok(lineDist(x, z, WEST_WALL) > r + 0.13 && lineDist(x, z, white) > r + WHITE_WALL_W / 2, `${what} at ${x}, ${z} stands in a wall`);
    assert.ok(x < C.x0 - h - r || x > C.x1 + h + r || z < C.z0 - h - r || z > C.z1 + h + r, `${what} at ${x}, ${z} stands in the court`);
    if (what !== 'table') assert.ok(!onShip(x, z), `${what} at ${x}, ${z} stands on the ship`);
  }
});

test('the walkers keep clear of the trees, the lamps, the benches and the walls', () => {
  const white: Pt[] = [alongWall(0, WHITE_WALL_W / 2), alongWall(1, WHITE_WALL_W / 2)];
  for (const p of POMPEU_PATHS) {
    for (const [x, z] of [...trees, ...POMPEU_LAMPS.map(([a, b]) => [a, b] as Pt), ...POMPEU_BENCHES.map(([a, b]) => [a, b] as Pt), [POMPEU_ARMCHAIR.x, POMPEU_ARMCHAIR.z] as Pt]) assert.ok(lineDist(x, z, p) > 0.6, `${x}, ${z} is in the walkers' way`);
    for (let i = 1; i < p.length; i++) for (let t = 0; t <= 1; t += 0.02) {
      const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t;
      assert.ok(!inMetro(x, z, 0.3), `a walker crosses the metro stairs at ${x}, ${z}`);
      assert.ok(lineDist(x, z, WEST_WALL) > 0.4 && lineDist(x, z, white) > WHITE_WALL_W / 2 + 0.3, `a walker goes through a wall at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});

test('the terraces rise gently from the streets and the crossing, and only step at their walls', () => {
  const steep = (h: (x: number, z: number) => number, x0: number, x1: number, z0: number, z1: number) => {
    let most = 0;
    for (let x = x0; x < x1; x += 0.4) for (let z = z0; z < z1; z += 0.4) most = Math.max(most, Math.hypot(h(x + 0.05, z) - h(x, z), h(x, z + 0.05) - h(x, z)) / 0.05);
    return most;
  };
  assert.ok(steep(westSlope, 52, 81, 171, 195) < 0.45);
  assert.ok(steep(eastSlope, 91, 132, 174, 195) < 0.5);
  assert.ok(Math.abs(terrace(65, 185) - WEST_H) < 0.02 && Math.abs(terrace(111, 184) - EAST_H) < 0.02);
  // Level with the paving at the crossing, the curb and the far end.
  for (const [x, z] of [[84, 184], [111, 194.6], [132, 184], [53, 184], [71, 176], [101, 176]]) assert.ok(terrace(x, z) < 0.03, `${x}, ${z} stands at ${terrace(x, z)}`);
  // The court is flat.
  const C = POMPEU_COURT;
  for (const x of [C.x0, C.x1]) for (const z of [C.z0, C.z1]) assert.ok(Math.abs(terrace(x, z) - EAST_H) < 0.01, `the court slopes at ${x}, ${z}`);
});

test('Millie can walk from the sand over the ship and down the slide', () => {
  const B = SHIP_BRIDGE, S = SHIP_SLIDE, mid = (B.x0 + B.x1) / 2;
  const way: Pt[] = [];
  for (let z = B.z1 + 1; z > SHIP.cz; z -= 0.1) way.push([mid, z]);
  for (let x = mid; x < S.x1 + 1; x += 0.1) way.push([x, SHIP.cz]);
  let y = 0, top = 0;
  for (const [px, pz] of way) {
    const h = pompeuRise(...(fromPit(px, pz) as [number, number]));
    assert.ok(Math.abs(h - y) < 0.3, `a step of ${(h - y).toFixed(2)} at ${px.toFixed(1)}, ${pz.toFixed(1)}`);
    for (const [cx, cz] of SHIP_RAIL) assert.ok(Math.hypot(cx - px, cz - pz) > 0.07 + 0.29, `the rail at ${cx.toFixed(1)}, ${cz.toFixed(1)} is in her way`);
    y = h; top = Math.max(top, h);
  }
  assert.equal(top, SHIP.deck);
  assert.equal(y, 0);
  // All of her, bridge and slide included, lies in the sandpit.
  for (const [x, z] of [[SHIP.x0, SHIP.cz], [S.x1, SHIP.cz], [mid, B.z1]]) assert.ok(inPoly(POMPEU_PIT, ...(fromPit(x, z) as [number, number])));
});

test('Millie can climb the stairs to the walkway round the court, and go down into the sand by the steps', () => {
  const { x0, x1, z0, z1 } = CAGE, m = GALLERY.w / 2;
  const walk = (way: readonly Pt[], most: number) => {
    let y = pompeuRise(...(way[0] as [number, number])), top = y;
    for (let i = 1; i < way.length; i++) for (let t = 0; t <= 1; t += 0.005) {
      const x = way[i - 1][0] + (way[i][0] - way[i - 1][0]) * t, z = way[i - 1][1] + (way[i][1] - way[i - 1][1]) * t, h = pompeuRise(x, z);
      assert.ok(Math.abs(h - y) < most, `a step of ${(h - y).toFixed(2)} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      y = h; top = Math.max(top, h);
    }
    return top;
  };
  assert.ok(Math.abs(walk([[129, z1 + m], [x0 - m, z1 + m], [x0 - m, z0 - m], [x1 - 0.5, z0 - m]], 0.2) - EAST_H - GALLERY.up) < 0.01);
  walk([[82, 184.6], [61, 184.6]], 0.3);
  // Under the walkway's inner edge the court is the court.
  assert.ok(Math.abs(pompeuRise(x0 + 0.4, 185) - EAST_H) < 0.01);
});

test('the sand can be dug, on both terraces and in the pit, but not under the ship', () => {
  assert.ok(inPompeuSand(63, 180.6) && inPompeuSand(58, 180) && inPompeuSand(98, 189));
  assert.ok(!inPompeuSand(...(fromPit(SHIP.x0 + 3, SHIP.cz) as [number, number])) && !inPompeuSand(84, 180));
  assert.ok(WEST_SAND.length > 3 && EAST_SAND.length > 3 && POMPEU_CANOPY.h > 2.5);
});

test('the clamp keeps Millie on the streets round the square, and never moves her far', () => {
  for (const [x, z] of [[111, 180], [46, 215], [169, 210], [131, 157], [51, 158], [118, 210], [90, 151]]) assert.deepEqual(clampPompeu(x, z), { x, z });
  for (let x = 39.1; x < 177; x += 1.3) for (let z = 155.5; z < 203; z += 1.3) {
    const c = clampPompeu(x, z);
    assert.ok(inPompeu(x, z) && Math.hypot(c.x - x, c.z - z) < 2.2, `${x}, ${z} is thrown to ${c.x}, ${c.z}`);
  }
  assert.ok(!inPompeu(60, 150) && !inPompeu(31, 170));
});

test('cars go round the square, wait for walkers on the zebras, and never touch each other', () => {
  const t = new RingTraffic(), start = t.cars.map((c) => c.s);
  let round = 0;
  for (let i = 0; i < 60 * 40; i++) {
    const was = t.cars[0].s;
    t.step(1 / 60);
    if (t.cars[0].s < was) round++;
    for (const [k, a] of t.cars.entries()) for (const b of t.cars.slice(k + 1)) {
      // In the dark at the avenue's lower end they turn round; nobody sees that.
      if (Math.min(a.z, b.z) < 46) continue;
      const ex = b.x - a.x, ez = b.z - a.z, along = Math.abs(ex * a.dx + ez * a.dz), aside = Math.abs(ez * a.dx - ex * a.dz);
      assert.ok(along > a.half + b.half + 0.5 || aside > 2.35 || Math.hypot(ex, ez) > a.half + b.half + 0.5, `two cars touch at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);
    }
    for (const c of t.cars) for (const p of PARKED) assert.ok(Math.hypot(c.x - p.x, c.z - p.z) > 1.9, 'a car scrapes a parked one');
  }
  assert.ok(t.cars.every((c, i) => Math.abs(c.s - start[i]) > 1) && round <= 2 && LANE_LEN > 250);
  // Somebody on the zebra by the metro: nobody drives over it while they are there.
  const at = POMPEU_ZEBRAS[0], me = { x: at.x, z: at.z };
  t.reset();
  let honked = 0;
  for (let i = 0; i < 60 * 60; i++) {
    if (t.step(1 / 60, [me])) honked++;
    for (const c of t.cars) assert.ok(Math.hypot(c.x - me.x, c.z - me.z) > c.half + 0.6, 'a car reaches the walker');
  }
  assert.ok(t.cars.some((c) => c.now < 0.05), 'somebody is waiting');
  assert.ok(honked < 12);
  const q = laneAt(-3), r = laneAt(LANE_LEN - 3);
  assert.ok(Math.hypot(q.x - r.x, q.z - r.z) < 1e-6);
  assert.ok(POMPEU_BOUNDS.x1 > 164);
});

test('Millie can leave along Carrer de Francesc Layret the way she came, on both sides of the road', () => {
  for (const z of [155.6, 157.4, 160.2, 162.4]) for (let x = 41; x > 38.7; x -= 0.05) {
    if (inPompeu(x, z)) assert.deepEqual(clampPompeu(x, z), { x, z }, `an unseen wall at ${x.toFixed(2)}, ${z}`);
  }
});

test('Plaça de Pompeu Fabra opens into Pep Ventura by both of its squares', () => {
  for (const z of [155.6, 158, 161, 187, 191, 195]) for (let x = 174; x < 180; x += 0.05) {
    const p = { x, z };
    const c = inPompeu(x, z) ? clampPompeu(x, z) : clampPepVentura(x, z);
    assert.ok(Math.hypot(c.x - p.x, c.z - p.z) < 1e-6, `an unseen wall at ${x.toFixed(2)}, ${z}`);
    assert.ok(inPompeu(x, z) || inPepVentura(x, z));
  }
});

test('hugging the houses on the sea side never throws Millie along the street', () => {
  for (let x = 58; x < 76; x += 0.1) for (let z = x < 70.3 ? 155.3 : 149.6; z < 156; z += 0.1) {
    if (!inPompeu(x, z)) { assert.ok(x < 61.7, `${x.toFixed(1)}, ${z.toFixed(1)} belongs to nobody`); continue; }
    const c = clampPompeu(x, z);
    assert.ok(Math.hypot(c.x - x, c.z - z) < 0.45, `${x.toFixed(1)}, ${z.toFixed(1)} is thrown to ${c.x}, ${c.z}`);
  }
});
