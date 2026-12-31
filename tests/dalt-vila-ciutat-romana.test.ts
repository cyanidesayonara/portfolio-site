import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { BASE_Y, HILL_DX, TOP_Y } from '../src/scripts/walk/hillOffset.ts';
import {
  CIUTAT_BENCHES,
  CIUTAT_DRINK,
  CIUTAT_LAMPS,
  CIUTAT_PED_PATHS,
  CIUTAT_RIDERS,
  CIUTAT_SQUARE,
  CIUTAT_STELE,
  CIUTAT_TREES,
  CIUTAT_Y,
  ROSES_BUS_POST,
  ROSES_PARKED,
  ROSES_ROAD,
  ROSES_TREES,
  SANT_FELIP,
  SANT_JOSEP_ROSES,
  ciutatRomanaFloor,
  clampCiutatRomana,
  inCiutatRomana,
  rosesFloorX,
  santFelipFloorX,
} from '../src/scripts/walk/ciutatRomanaGeom.ts';
import { HILL_ROMAN_THEATER } from '../src/scripts/walk/hillLandmarksGeom.ts';
import { DALT_VILA_KINDS, isDaltVilaFront } from '../src/scripts/walk/daltVilaFronts.ts';
import { clampTownStreets, inTownStreets } from '../src/scripts/walk/townRoadsGeom.ts';
import { standing } from '../src/scripts/walk/sideWalls.ts';

const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'));
type Block = { x0: number; x1: number; z0: number; z1: number; baseY?: number; front?: unknown; instead?: Block[] };
const districts = layout.districts as { id: string; blocks: Block[]; pois: { id: string; x: number; z: number }[] }[];
const hillDistrict = districts.find((d) => d.id === 'hill')!;
const plazaDistrict = districts.find((d) => d.id === 'plaza')!;
const hillBlocks = standing(hillDistrict.blocks as never[]) as Block[];
const plazaBlocks = standing(plazaDistrict.blocks as never[]) as Block[];

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function minDistToPaths(px: number, pz: number, paths: readonly (readonly [number, number][])[]): number {
  let best = Infinity;
  for (const pts of paths) {
    for (let i = 0; i < pts.length - 1; i++) {
      best = Math.min(best, distToSegment(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
    }
  }
  return best;
}

describe('Plaça de la Ciutat Romana and Carrer de Sant Josep i de Rosés', () => {
  it('provides continuous elevation from Plaça de l\'Església down to Avinguda d\'en Martí Pujol', () => {
    assert.ok(Math.abs(santFelipFloorX(SANT_FELIP.x0) - TOP_Y) < 1e-6);
    assert.ok(Math.abs(santFelipFloorX(SANT_FELIP.x1) - CIUTAT_Y) < 1e-6);
    assert.ok(Math.abs(rosesFloorX(SANT_JOSEP_ROSES.x0) - CIUTAT_Y) < 1e-6);
    assert.ok(Math.abs(rosesFloorX(ROSES_ROAD.slopeX0) - CIUTAT_Y) < 1e-6);
    assert.ok(Math.abs(rosesFloorX(ROSES_ROAD.slopeX1) - BASE_Y) < 1e-6);
    assert.ok(Math.abs(rosesFloorX(SANT_JOSEP_ROSES.x1) - BASE_Y) < 1e-6);

    // Check continuity across every 0.25 m step along the full walking loop.
    let prev = ciutatRomanaFloor(-38, 228.5)!;
    for (let x = -37.75; x <= 39.4; x += 0.25) {
      const z = x < -20 ? 228.5 : 231.0;
      const y = ciutatRomanaFloor(x, z);
      assert.ok(y !== null, `floor defined at (${x}, ${z})`);
      assert.ok(Math.abs(y - prev) < 0.12, `smooth grade at x=${x}: ${prev} -> ${y}`);
      prev = y;
    }
  });

  it('hands off walkers seamlessly at both ends with no invisible walls', () => {
    // West seam: Plaça de l'Església <-> Carrer de Sant Felip i de Rosés (x -38, z 225.2..231.8)
    for (const z of [225.5, 228.5, 231.5]) {
      for (let x = -38.05; x <= -36.5; x += 0.1) {
        assert.ok(inCiutatRomana(x, z), `inCiutatRomana at (${x}, ${z})`);
        const c = clampCiutatRomana(x, z);
        assert.ok(Math.hypot(c.x - x, c.z - z) < 1e-6, `unblocked at west seam (${x}, ${z})`);
      }
    }
    // East seam: Carrer de Sant Josep i de Rosés <-> Avinguda d'en Martí Pujol (x 39.4, z 229.2..236.8)
    for (const z of [229.5, 233.0, 236.5]) {
      for (let x = 38.0; x <= 41.0; x += 0.1) {
        if (inCiutatRomana(x, z)) {
          const c = clampCiutatRomana(x, z);
          assert.ok(Math.hypot(c.x - x, c.z - z) < 1e-6, `ciutat clamp unblocked at (${x}, ${z})`);
        } else {
          assert.ok(inTownStreets(x, z), `townStreets takes over at (${x}, ${z})`);
          const c = clampTownStreets(x, z);
          assert.ok(Math.hypot(c.x - x, c.z - z) < 1e-6, `townStreets unblocked at (${x}, ${z})`);
        }
      }
    }
  });

  it('keeps every standing hill block completely outside the carved street, lane and square', () => {
    const openSpaces = [SANT_FELIP, CIUTAT_SQUARE, SANT_JOSEP_ROSES];
    for (const b of hillBlocks) {
      for (const s of openSpaces) {
        const overlaps = b.x0 < s.x1 - 1e-6 && b.x1 > s.x0 + 1e-6 && b.z0 < s.z1 - 1e-6 && b.z1 > s.z0 + 1e-6;
        assert.ok(!overlaps, `block (${b.x0}..${b.x1}, ${b.z0}..${b.z1}) overlaps open space (${s.x0}..${s.x1}, ${s.z0}..${s.z1})`);
      }
    }
  });

  it('keeps plaza and street furnishings clear of buildings, pedestrian loops and each other', () => {
    const spots: [string, number, number][] = [
      ...CIUTAT_TREES.map(([x, z], i): [string, number, number] => [`sqTree${i}`, x, z]),
      ...CIUTAT_BENCHES.map(([x, z], i): [string, number, number] => [`bench${i}`, x, z]),
      ['drink', CIUTAT_DRINK.x, CIUTAT_DRINK.z],
      ['stele', CIUTAT_STELE.x, CIUTAT_STELE.z],
      ...CIUTAT_RIDERS.map(([x, z], i): [string, number, number] => [`rider${i}`, x, z]),
      ...ROSES_TREES.map(([x, z], i): [string, number, number] => [`stTree${i}`, x, z]),
      ['busPost', ROSES_BUS_POST.x, ROSES_BUS_POST.z],
    ];
    for (let i = 0; i < spots.length; i++) {
      const [name, x, z] = spots[i];
      assert.ok(inCiutatRomana(x, z), `${name} (${x},${z}) is inside the corridor`);
      assert.ok(minDistToPaths(x, z, CIUTAT_PED_PATHS) > 1.0, `${name} (${x},${z}) clear of pedestrian paths`);
      for (let j = i + 1; j < spots.length; j++) {
        const [oname, ox, oz] = spots[j];
        assert.ok(Math.hypot(x - ox, z - oz) > 1.8, `${name} too close to ${oname}`);
      }
    }
    for (const lamp of CIUTAT_LAMPS) {
      assert.ok(inCiutatRomana(lamp[0], lamp[1]), `lamp (${lamp[0]},${lamp[1]}) inside corridor`);
    }
    for (const car of ROSES_PARKED) {
      assert.ok(car.z > ROSES_ROAD.z0 + 1.5 && car.z < ROSES_ROAD.z1 - 0.5, `parked car at ${car.x} on north curb`);
    }
  });
});

describe('Dalt de la Vila and Center heritage landmarks', () => {
  it('places Restes del teatre romà on the unwalkable lower-east grass slope clear of stairs, Torre Vella and cypress', () => {
    const T = HILL_ROMAN_THEATER;
    // Clear of east stairs (local x 12..16), blocks[1] (local z <= 184), Torre Vella (local z >= 196) and cypress [18, 186].
    for (let i = 0; i <= 12; i++) {
      const a = T.a0 + (i / 12) * (T.a1 - T.a0);
      const px = T.cx + Math.cos(a) * T.rOuter;
      const pz = T.cz + Math.sin(a) * T.rOuter;
      assert.ok(px > 17.5, `theater point (${px.toFixed(1)},${pz.toFixed(1)}) clear of east stairs`);
      assert.ok(pz > 184.5 && pz < 195.5, `theater point (${px.toFixed(1)},${pz.toFixed(1)}) between lower block and Torre Vella`);
      assert.ok(Math.hypot(px - 18, pz - 186) > 2.2, `theater point clear of cypress`);
    }
  });

  it('wires La Rectoria, Can Rocasalva and Centre Cultural El Carme in seafront.json and leaves the generic home door untouched', () => {
    const kinds = new Set<string>();
    for (const b of [...hillBlocks, ...plazaBlocks]) {
      const fronts = Array.isArray(b.front) ? b.front : b.front ? [b.front] : [];
      for (const f of fronts as { kind?: string }[]) {
        if (isDaltVilaFront(f.kind)) kinds.add(f.kind);
      }
    }
    for (const k of DALT_VILA_KINDS) assert.ok(kinds.has(k), `missing heritage front kind: ${k}`);

    // Generic hilltop home door stays isolated at world (-85.4, 227.5).
    const home = hillDistrict.pois.find((p) => p.id === 'home')!;
    assert.ok(Math.abs(home.x - (-23.4 + HILL_DX)) < 0.2);
    assert.ok(!inCiutatRomana(home.x, home.z));
  });
});
