import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { RONDA_PIPICA, RONDA_SKATE, inRondaPark } from '../src/scripts/walk/rondaGeom.ts';
import { CROSSING, ROAD, ROUNDABOUT, onRoad } from '../src/scripts/walk/avenueGeom.ts';
import { PALAU, PALAU_DOORS, PALAU_STEPS, palauStep, palauWalls } from '../src/scripts/walk/palauGeom.ts';
import { SCOOTER_HIT_R, SCOOTER_LANES } from '../src/scripts/walk/rondaLogic.ts';
import { RONDA_APPROACH_PLANTERS, RONDA_BLEACHER, RONDA_PATHS, RONDA_PAVED_TREES } from '../src/scripts/walk/rondaLandmarksGeom.ts';
import { SANTPAU_PIPICA, SANTPAU_PLACETA, SANTPAU_STREET } from '../src/scripts/walk/santpauGeom.ts';
import { BOTTLE_END_Z } from '../src/scripts/walk/santpauLogic.ts';
import { SANTPAU_BOLLARDS, SANTPAU_ORANGES, SANTPAU_PERGOLA, SANTPAU_SEAT_R, SANTPAU_SEAT_TREE, SANTPAU_TABLE } from '../src/scripts/walk/santpauLandmarksGeom.ts';
import { MONTGAT_LIFEBUOYS, MONTGAT_RIPRAP, MONTGAT_RIPRAP_TOP } from '../src/scripts/walk/montgatLandmarksGeom.ts';
import {
  CS_BANDSTAND, CS_BENCHES, CS_BRIDGE, CS_CASTLE, CS_CLOCK, CS_FLOWER_BEDS, CS_GROTTO, CS_LAKE, CS_LAMPS, CS_MASIA, CS_PALMS, CS_PARK,
  CS_PATHS, CS_PLANES, CS_PLAYGROUND, CS_ROUND_BEDS, CS_ROUND_BED_R, CS_SQUARE, CS_TABLES, CS_TORRE, CS_WALL, CS_WATER_TOWER, csLakeBoxes, csLakeOutline, csLakeSpan,
} from '../src/scripts/walk/canSoleiGeom.ts';

type R = { x0: number; x1: number; z0: number; z1: number };
const touch = (a: R, b: R) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.z0 <= b.z1 && b.z0 <= a.z1;
const seafront = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { ramps: number[] };

describe('Palau i Parc details', () => {
  it('joins every park path to another path or the skate pad, on the lawn', () => {
    RONDA_PATHS.forEach((p, i) => {
      const others = [...RONDA_PATHS.filter((_, k) => k !== i), RONDA_SKATE];
      assert.ok(others.some((o) => touch(p, o)), `path ${i} leads somewhere`);
      for (const x of [p.x0 + 0.1, p.x1 - 0.1]) for (const z of [p.z0 + 0.1, p.z1 - 0.1]) assert.ok(inRondaPark(x, z), `path ${i} corner (${x}, ${z}) is on the lawn`);
    });
  });

  it('starts the paths at the crossing and reaches the steps of the Palau', () => {
    assert.ok(RONDA_PATHS.some((p) => p.z0 < CROSSING.z1 + 0.5 && p.x0 >= CROSSING.x0 && p.x1 <= CROSSING.x1));
    assert.ok(RONDA_PATHS.some((p) => p.x0 < PALAU.x - PALAU_STEPS.half && p.x1 > PALAU.x + PALAU_STEPS.half && Math.abs(p.z1 - (PALAU.z + PALAU_STEPS.front - PALAU_STEPS.run)) < 0.6));
  });

  it('keeps the pipicà on the approach, its gate open to the pavement', () => {
    const P = RONDA_PIPICA;
    assert.ok(P.z1 < ROAD.z0 && P.z0 > 108 && P.x0 > ROAD.x0);
    for (const [x, z] of [...RONDA_APPROACH_PLANTERS, ...RONDA_PAVED_TREES]) assert.ok(x > P.x1 + 1 || z > P.z1 + 1, `(${x}, ${z}) is out of the pipicà`);
    for (const [x, z] of RONDA_APPROACH_PLANTERS) assert.ok(x > P.x1 + 8 || z - 0.6 > P.gateZ1 + 1.5);
  });

  it('climbs the Palau steps evenly to the doors, and nowhere else', () => {
    const { x, z } = PALAU, S = PALAU_STEPS;
    assert.equal(palauStep(x, z + S.front), S.h);
    assert.equal(palauStep(x, z + PALAU_DOORS.z), S.h);
    assert.ok(Math.abs(palauStep(x, z + S.front - S.run / 2) - S.h / 2) < 1e-9);
    assert.ok(Math.abs(palauStep(x + S.half + S.run / 2, z + S.front + 1) - S.h / 2) < 1e-9);
    for (const [px, pz] of [[x, z + S.front - S.run - 0.1], [x + S.half + S.run + 0.1, z - 15], [x, z], [-165, 160]]) assert.equal(palauStep(px, pz), 0);
    // The walls leave the landing open up to the doors, and close the rest.
    const inWall = (px: number, pz: number) => palauWalls().some((b) => px > b.x0 && px < b.x1 && pz > b.z0 && pz < b.z1);
    for (let dx = -4.6; dx <= 4.6; dx += 0.4) for (let dz = -22; dz < -12.3; dz += 0.4) assert.ok(!inWall(x + dx, z + dz), `(${dx}, ${dz}) is open`);
    for (const [dx, dz] of [[0, 0], [0, 14], [-13, 0], [13, 0], [9, -12], [-8, -12], [12, -12]]) assert.ok(inWall(x + dx, z + dz), `(${dx}, ${dz}) is closed`);
    for (const b of palauWalls()) assert.ok(b.x0 > -218 && b.z1 < 193.5 && b.x1 < -186.9);
  });

  it('keeps the approach planters off the scooters\' run-up, and everything off the road', () => {
    for (const [x, z] of [...RONDA_APPROACH_PLANTERS, ...RONDA_PAVED_TREES]) {
      assert.ok(!onRoad(x, z) && Math.hypot(x - ROUNDABOUT.x, z - ROUNDABOUT.z) > ROUNDABOUT.walk + 0.8, `(${x}, ${z}) is off the road`);
      assert.ok(x > CROSSING.x1 || x < CROSSING.x0 || z < 120, `(${x}, ${z}) leaves the way to the crossing open`);
    }
    for (const [x] of RONDA_APPROACH_PLANTERS) for (const lane of SCOOTER_LANES) assert.ok(Math.abs(x - lane) > 2.1 + SCOOTER_HIT_R);
    for (const lane of SCOOTER_LANES) assert.ok(lane > CROSSING.x0 - 3 && lane < CROSSING.x1 + 3);
    assert.ok(CROSSING.x1 + 3 < ROUNDABOUT.x - ROUNDABOUT.r, 'the crossing is clear of the roundabout');
    assert.ok(RONDA_BLEACHER.x0 > RONDA_SKATE.x1, 'seating stands beside the skate pad, not on it');
  });
});

describe('Sant Pau i Prim details', () => {
  it('keeps the Placeta furniture in the square, outside the pipicà and apart', () => {
    const seat = SANTPAU_ORANGES[SANTPAU_SEAT_TREE];
    const spots: [number, number, number][] = [
      ...SANTPAU_ORANGES.map(([x, z], i): [number, number, number] => [x, z, i === SANTPAU_SEAT_TREE ? SANTPAU_SEAT_R : 0.3]),
      [SANTPAU_TABLE.x, SANTPAU_TABLE.z, 1.2],
    ];
    for (const [x, z, r] of spots) {
      assert.ok(x - r > SANTPAU_PIPICA.x1 + 1.5 && x + r < SANTPAU_PLACETA.x1 && z - r > SANTPAU_PLACETA.z0 && z + r < SANTPAU_PLACETA.z1);
    }
    assert.ok(Math.hypot(SANTPAU_TABLE.x - seat[0], SANTPAU_TABLE.z - seat[1]) > SANTPAU_SEAT_R + 1.2 + 0.9, 'room to walk between the table and the round seat');
    // The accordion player (-133, 74.6) stays in the open, with room to sit by him.
    assert.ok(SANTPAU_PERGOLA.x1 < -133 - 1.5);
    assert.ok(Math.hypot(-133 - seat[0], 74.6 - seat[1]) > SANTPAU_SEAT_R + 3);
  });

  it('stands bollards before the runoff ends and leaves the middle of both streets open', () => {
    for (const [, z] of SANTPAU_BOLLARDS) assert.ok(z < BOTTLE_END_Z - 1);
    for (const [x] of SANTPAU_BOLLARDS) assert.ok(Math.abs(x - SANTPAU_STREET.midX) > 1.5 && Math.abs(x + 167) > 1.5, `bollard ${x} clear of the walkers' line`);
  });
});

describe('Montgat end of the promenade', () => {
  it('keeps the rocks clear of ramps, showers and duckboards, and under the view of the sea', () => {
    for (const p of MONTGAT_RIPRAP) {
      for (const rx of seafront.ramps) assert.ok(rx + 1.5 < p.x0 - 1.5 || rx - 1.5 > p.x1 + 1.5, `rocks clear ramp ${rx}`);
      for (const sx of [-155.4, -123.4]) assert.ok(sx + 1 < p.x0 || sx - 1 > p.x1, `rocks clear shower ${sx}`);
      assert.ok(p.z1 < -20.1, 'rocks stand seaward of the wall');
    }
    assert.ok(MONTGAT_RIPRAP_TOP < 0.6);
    for (const [x] of MONTGAT_LIFEBUOYS) assert.ok(seafront.ramps.some((rx) => Math.abs(x - rx) > 1.8 && Math.abs(x - rx) < 3.5), 'a lifebuoy beside each ramp, not on it');
  });
});

describe('Parc de Can Solei i Ca l\'Arnús', () => {
  const round = (x: number, z: number, r: number): R => ({ x0: x - r, x1: x + r, z0: z - r, z1: z + r });
  const over = (a: R, b: R) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
  const water = csLakeBoxes(0);
  const lakeBox: R = { x0: Math.min(...water.map((b) => b.x0)), x1: Math.max(...water.map((b) => b.x1)), z0: CS_LAKE.z - CS_LAKE.rz, z1: CS_LAKE.z + CS_LAKE.rz };
  const solids: [string, R][] = [
    ['torre', CS_TORRE], ['can solei', CS_MASIA], ['clock', round(CS_CLOCK.x, CS_CLOCK.z, CS_CLOCK.half)], ['water tower', round(CS_WATER_TOWER.x, CS_WATER_TOWER.z, CS_WATER_TOWER.r)], ['gazebo', round(CS_BANDSTAND.x, CS_BANDSTAND.z, CS_BANDSTAND.r)],
    ['grotto', CS_GROTTO], ['playground', CS_PLAYGROUND], ['wall', CS_WALL], ...CS_ROUND_BEDS.map(([x, z], i): [string, R] => [`palm bed ${i}`, round(x, z, CS_ROUND_BED_R)]),
  ];

  it('keeps everything inside the park and apart', () => {
    for (const [name, b] of [...solids, ['lake', lakeBox] as [string, R]]) assert.ok(b.x0 > CS_PARK.x0 && b.x1 < CS_PARK.x1 && b.z0 >= CS_PARK.z0 && b.z1 <= CS_PARK.z1, name);
    solids.forEach(([a, p], i) => { for (const [b, q] of solids.slice(i + 1)) assert.ok(!over(p, q), `${a} and ${b}`); });
    for (const [name, b] of solids) if (name !== 'grotto') assert.ok(!over(b, lakeBox), `${name} is out of the lake`);
  });

  it('keeps the paths clear of buildings, trees and furniture', () => {
    const small: [string, number, number, number][] = [
      ...CS_PLANES.map(([x, z]): [string, number, number, number] => ['plane', x, z, 0.4]), ...CS_PALMS.map(([x, z]): [string, number, number, number] => ['palm', x, z, 0.3]),
      ...CS_LAMPS.map(([x, z]): [string, number, number, number] => ['lamp', x, z, 0.2]), ...CS_BENCHES.map(([x, z]): [string, number, number, number] => ['bench', x, z, 0.35]),
      ...CS_TABLES.map(([x, z]): [string, number, number, number] => ['table', x, z, 1.1]), ...CS_FLOWER_BEDS.map(([x, z]): [string, number, number, number] => ['flowers', x, z, 1.9]),
    ];
    for (const p of CS_PATHS) {
      for (const [name, b] of solids) if (name !== 'gazebo') assert.ok(!over(p, b), `path clear of ${name}`);
      for (const [name, x, z, r] of small) assert.ok(!over(p, name === 'flowers' ? { x0: x - 1.85, x1: x + 1.85, z0: z - 0.95, z1: z + 0.95 } : round(x, z, r)), `path clear of ${name} at ${x}, ${z}`);
    }
    for (const [name, x, z, r] of small) {
      for (const [b, q] of solids) assert.ok(!over(round(x, z, r), q), `${name} at ${x}, ${z} clear of ${b}`);
      const s = csLakeSpan(z);
      assert.ok(!s || x + r < s[0] || x - r > s[1], `${name} at ${x}, ${z} is on dry land`);
    }
  });

  it('joins every path to another one', () => {
    CS_PATHS.forEach((p, i) => assert.ok([...CS_PATHS.filter((_, k) => k !== i), CS_BRIDGE, CS_SQUARE].some((o) => touch(p, o)), `path ${i}`));
  });

  it('draws the lake as one simple outline with the castle standing in it', () => {
    const ring = csLakeOutline();
    for (const [x, z] of ring) { const s = csLakeSpan(z)!; assert.ok(Math.abs(x - s[0]) < 1e-6 || Math.abs(x - s[1]) < 1e-6); }
    const area = ring.reduce((a, [x, z], i) => { const [u, w] = ring[(i + 1) % ring.length]; return a + x * w - u * z; }, 0) / 2;
    assert.ok(Math.abs(area) > 350 && Math.abs(area) < 520, `area ${area}`);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      const z = CS_CASTLE.z + dz * (CS_CASTLE.half + 0.9), s = csLakeSpan(z)!;
      const x = CS_CASTLE.x + dx * (CS_CASTLE.half + 0.9);
      assert.ok(x > s[0] + 0.8 && x < s[1] - 0.8, `castle corner ${dx}, ${dz} is in the water`);
    }
  });

  it('lets walkers over the footbridge and nowhere else into the lake', () => {
    const boxes = csLakeBoxes();
    for (let z = CS_LAKE.z - CS_LAKE.rz + 0.05; z < CS_LAKE.z + CS_LAKE.rz; z += 0.1) {
      if (z > CS_BRIDGE.z0 && z < CS_BRIDGE.z1) continue;
      const [a, b] = csLakeSpan(z)!;
      for (let k = 0; k <= 10; k++) { const x = a + ((b - a) * k) / 10; assert.ok(boxes.some((q) => x >= q.x0 && x <= q.x1 && z >= q.z0 - 1e-9 && z <= q.z1 + 1e-9), `(${x}, ${z}) is blocked`); }
    }
    assert.ok(boxes.every((b) => b.z1 <= CS_BRIDGE.z0 || b.z0 >= CS_BRIDGE.z1), 'the bridge deck is open');
    for (const x of [CS_BRIDGE.x0, CS_BRIDGE.x1]) assert.ok(CS_PATHS.some((p) => x >= p.x0 && x <= p.x1 && p.z0 < CS_BRIDGE.z0 + 1 && p.z1 > CS_BRIDGE.z1 - 1), `a path meets the bridge at ${x}`);
  });
});
