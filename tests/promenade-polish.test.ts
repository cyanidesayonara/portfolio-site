import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BEACH_BAR,
  onBeachBarDeck,
  ANIS_SQUARE,
  ANIS_SQUARE_BENCH,
  ANIS_SQUARE_TREES,
  DUCKBOARD_RAMPS,
  DUCKBOARD_WIDTH,
  DUCKBOARD_Z0,
  DUCKBOARD_Z1,
  PROM_BOARDWALK_TREES,
  PROM_COURT,
  COURT_LOOP,
} from '../src/scripts/walk/promenadeGeom.ts';

const seafront = JSON.parse(
  fs.readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'),
);

describe('Badalona promenade polish clearances', () => {
  it('places Plaça de l Anís del Mono cleanly between Fàbrica del Mono and the pier blocks', () => {
    const sf = seafront.districts.find((d: { id: string }) => d.id === 'seafront');
    const dist = sf.landmarks.find((l: { id: string }) => l.id === 'distillery');
    const pierBlock = sf.blocks.find((b: { x0: number }) => b.x0 === 232);
    assert.ok(ANIS_SQUARE.x0 > dist.x1, 'square starts past Fàbrica del Mono');
    assert.ok(ANIS_SQUARE.x1 < pierBlock.x0, 'square ends before the apartment block past the pier');
    for (const t of ANIS_SQUARE_TREES) {
      assert.ok(t.x > ANIS_SQUARE.x0 + 1 && t.x < ANIS_SQUARE.x1 - 1, `tree x ${t.x} inside square`);
      assert.ok(t.z > ANIS_SQUARE.z0 + 1 && t.z < ANIS_SQUARE.z1 - 0.9, `tree z ${t.z} inside square`);
      assert.ok(Math.hypot(t.x - ANIS_SQUARE_BENCH.x, t.z - ANIS_SQUARE_BENCH.z) >= 2.2, 'tree clears square bench');
    }
  });

  it('keeps every port-side boardwalk tree clear of ramps, spot masts, benches, pier apron, and walkway', () => {
    const ramps: number[] = seafront.ramps;
    const pierX = (seafront.pier.x0 + seafront.pier.x1) / 2;
    const masts = [118, 130, 154, 178, 198, 214, 244, 268, 290, 314, 338];
    const benches = [120, 144, 168, 192, 216, 252, 276, 300, 324];

    for (const t of PROM_BOARDWALK_TREES) {
      assert.ok(t.z <= -17.0 && t.z >= -18.5, `tree (${t.x}, ${t.z}) sits in seaward boardwalk edge`);
      for (const rx of ramps) {
        assert.ok(Math.abs(t.x - rx) >= 3.5, `tree at x ${t.x} clears beach ramp ${rx}`);
      }
      for (const mx of masts) {
        assert.ok(Math.hypot(t.x - mx, t.z - -18.8) >= 2.0, `tree at (${t.x}, ${t.z}) clears spot mast ${mx}`);
      }
      for (const bx of benches) {
        assert.ok(Math.hypot(t.x - bx, t.z - -18.2) >= 2.4, `tree at (${t.x}, ${t.z}) clears bench ${bx}`);
      }
      assert.ok(Math.abs(t.x - pierX) >= 7.0, `tree at x ${t.x} clears Pont del Petroli apron`);
    }
    // Trees stay spaced apart so none overlap
    for (let i = 0; i < PROM_BOARDWALK_TREES.length; i++) {
      for (let j = i + 1; j < PROM_BOARDWALK_TREES.length; j++) {
        const a = PROM_BOARDWALK_TREES[i], b = PROM_BOARDWALK_TREES[j];
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 3.2, `trees ${i} and ${j} keep >= 3.2 m spacing`);
      }
    }
  });

  it('aligns beach duckboards with actual ramps and keeps them clear of the pipicà, showers, and xiringuitos', () => {
    const ramps: number[] = seafront.ramps;
    const pipica = seafront.pipica;
    const xiringuitos = [-140, 142, 201, 326];
    for (const rx of DUCKBOARD_RAMPS) {
      assert.ok(ramps.includes(rx), `duckboard ${rx} matches an actual ramp`);
      // Clear of beach pipicà enclosure
      assert.ok(rx + DUCKBOARD_WIDTH / 2 < pipica.x0 || rx - DUCKBOARD_WIDTH / 2 > pipica.x1, `duckboard ${rx} clears pipicà`);
      // Clear of xiringuito beach bars
      for (const bx of xiringuitos) {
        assert.ok(Math.abs(rx - bx) >= 6.0, `duckboard ${rx} clears xiringuito at ${bx}`);
      }
    }
    assert.ok(DUCKBOARD_Z1 < DUCKBOARD_Z0 && DUCKBOARD_Z1 >= -34, 'duckboards stay on dry sand');
    assert.ok(COURT_LOOP.x1 < 186.5 && PROM_COURT.x0 > COURT_LOOP.x0 + COURT_LOOP.width && PROM_COURT.x1 < COURT_LOOP.x1 - COURT_LOOP.width, 'the court lies inside its loop of road, clear of Fàbrica del Mono');
  });

  it('lets Millie walk the whole deck of the beach bar, with no invisible wall partway across', () => {
    const { x, z, half } = BEACH_BAR;
    assert.ok(onBeachBarDeck(x - half, z + half) && !onBeachBarDeck(x - half - 0.1, z) && !onBeachBarDeck(x, z + half + 0.1), 'the deck is as wide as it is drawn');
    // On the open deck in front of the stools the audited colliders must leave the planks free.
    const solids: number[][] = JSON.parse(fs.readFileSync(new URL('../src/scripts/walk/data/solids.json', import.meta.url), 'utf8'));
    const blocking = solids.filter(([x0, x1, z0, z1]) => x1 > x - half && x0 < x + half && z1 > z + 0.2 && z0 < z + half + 0.2);
    assert.deepEqual(blocking, []);
  });
});
