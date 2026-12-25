import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  HOTEL_BOUNDS,
  ESPLANADE_X0,
  COASTAL_TREES,
  HOTEL_PALM_XS,
  HOTEL_PALM_ZS,
  PORT_ROUNDABOUT,
  BOAT_YARD_HULLS,
} from '../src/scripts/walk/hotelGeom.ts';
import { KICK_AREA, KICK_GOAL, KICK_SPOT } from '../src/scripts/walk/kickaboutLogic.ts';
import { MARINA_DX } from '../src/scripts/walk/marinaOffset.ts';

const layout = JSON.parse(
  readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'),
) as {
  ramps: number[];
  districts: {
    id: string;
    bounds: { x0: number; x1: number; z0: number; z1: number };
    blocks?: { x0: number; x1: number; z0: number; z1: number }[];
  }[];
};

describe('Hotel Marinada and Port Badalona squares', () => {
  const seafront = layout.districts.find((d) => d.id === 'seafront')!;
  const marina = layout.districts.find((d) => d.id === 'marina')!;
  const antigaFabrica = seafront.blocks!.find((b) => b.x0 === 237.5)!;

  it('keeps Hotel Marinada on the seafront strip with a walkable passage past Antiga Fàbrica and clear of the street behind it', () => {
    assert.ok(HOTEL_BOUNDS.x0 >= antigaFabrica.x1 + 1.2, 'walkable passage between Antiga Fàbrica and Hotel Marinada');
    assert.ok(HOTEL_BOUNDS.x1 <= seafront.bounds.x1, 'stays inside the seafront district');
    assert.ok(HOTEL_BOUNDS.z1 <= -3.0, 'leaves footpath and street room behind the hotel before Carrer d\'Eduard Maristany');
    assert.ok(HOTEL_BOUNDS.podiumH < HOTEL_BOUNDS.gapH && HOTEL_BOUNDS.gapH < HOTEL_BOUNDS.towerTop && HOTEL_BOUNDS.towerTop < HOTEL_BOUNDS.crownTop);
  });

  it('keeps coastal trees clear of the beach ramp at x 240 and leaves a wide sunlit corridor in front of the blocks', () => {
    const ramp = layout.ramps.find((rx) => rx > ESPLANADE_X0 && rx < HOTEL_BOUNDS.x0)!;
    assert.equal(ramp, 240);
    for (const [tx, tz] of COASTAL_TREES) {
      assert.ok(tx > ESPLANADE_X0 && tx < HOTEL_BOUNDS.x0, `coastal tree (${tx}, ${tz}) stays on the pale esplanade`);
      assert.ok(tz <= -14.5 && tz >= -19.2, `coastal tree (${tx}, ${tz}) leaves >4 m open corridor along z -10`);
      assert.ok(Math.abs(tx - ramp) > 2.2, `coastal tree (${tx}, ${tz}) stays clear of beach ramp at x ${ramp}`);
    }
  });

  it('keeps the yellow palm grid in front of Hotel Marinada walkable and outside the hotel footprint', () => {
    for (const px of HOTEL_PALM_XS) {
      assert.ok(px > HOTEL_BOUNDS.x0 && px < seafront.bounds.x1);
      for (const pz of HOTEL_PALM_ZS) {
        assert.ok(pz < HOTEL_BOUNDS.z0 - 1.5, `palm (${px}, ${pz}) leaves promenade clearance in front of the hotel entrance`);
        assert.ok(pz > -19.5);
      }
    }
  });

  it('places the roundabout behind Hotel Marinada inside the port street band and keeps dry-docked hulls clear of the kickabout pitch', () => {
    const rwX = PORT_ROUNDABOUT.x + MARINA_DX;
    assert.ok(rwX > HOTEL_BOUNDS.x1, 'roundabout sits just harbor-side of Hotel Marinada');
    assert.ok(PORT_ROUNDABOUT.z - PORT_ROUNDABOUT.islandR > -1.0 && PORT_ROUNDABOUT.z + PORT_ROUNDABOUT.islandR < 3.0);
    assert.ok(PORT_ROUNDABOUT.x0 >= marina.bounds.x0 - MARINA_DX);

    for (const h of BOAT_YARD_HULLS) {
      assert.ok(h.z + h.halfD < KICK_AREA.z0, `hull at (${h.x}, ${h.z}) stays seaward of KICK_AREA`);
      assert.ok(Math.hypot(h.x - KICK_SPOT.x, h.z - KICK_SPOT.z) > 10);
      assert.ok(Math.hypot(h.x - KICK_GOAL.x, h.z - (KICK_GOAL.z0 + KICK_GOAL.z1) / 2) > 10);
    }
  });
});
