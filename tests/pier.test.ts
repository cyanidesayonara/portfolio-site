import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { apronHalfW, clampToRing, onApron, onPier, onPierDeck, onPierRing, pierDeckY, pierX, ringDist, type PierDef } from '../src/scripts/walk/pierGeom.ts';
import { maskToRects } from '../src/scripts/walk/letterBlocks.ts';

const layout = JSON.parse(readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8')) as { pier: PierDef; mapBounds: { z0: number } };
const P = layout.pier;
const G = 0.12;

describe('old pier geometry (Pont del Petroli)', () => {
  it('narrows the apron from the boardwalk to the gate', () => {
    assert.equal(apronHalfW(P, P.apron), 6);
    assert.equal(apronHalfW(P, P.root), (P.x1 - P.x0) / 2);
    assert.equal(apronHalfW(P, P.apron + 1), 0);
    assert.ok(onApron(P, pierX(P) + 5.5, P.apron - 0.2));
    assert.ok(!onApron(P, pierX(P) + 5.5, P.root + 0.5), 'the funnel is narrow by the gate');
  });

  it('climbs from promenade level at the gate to the deck height and stays level', () => {
    assert.equal(pierDeckY(P, P.root + 1, G), G);
    assert.equal(pierDeckY(P, P.rise - 1, G), P.high);
    const mid = pierDeckY(P, (P.root + P.rise) / 2, G);
    assert.ok(mid > G && mid < P.high);
  });

  it('joins the deck to the ring and keeps the ring inside the map', () => {
    assert.ok(onPierDeck(P, pierX(P), P.end));
    assert.ok(onPierRing(P, pierX(P), P.end - 0.2), 'the deck runs straight into the ring');
    assert.ok(!onPier(P, pierX(P), P.ring.cz), 'the ring has an opening in the middle');
    assert.ok(P.ring.cz - P.ring.rOut > layout.mapBounds.z0);
  });

  it('keeps walkers on the ring inside its rails, except at the deck mouth', () => {
    const out = clampToRing(P, pierX(P) + P.ring.rOut, P.ring.cz)!;
    assert.ok(out && ringDist(P, out.x, out.z) < P.ring.rOut - 0.3);
    const hole = clampToRing(P, pierX(P) + 1, P.ring.cz)!;
    assert.ok(hole && ringDist(P, hole.x, hole.z) > P.ring.rIn + 0.3);
    assert.equal(clampToRing(P, pierX(P), P.ring.cz + P.ring.rOut - 0.1), null, 'the deck comes in here');
    assert.equal(clampToRing(P, pierX(P) + (P.ring.rIn + P.ring.rOut) / 2, P.ring.cz), null);
  });
});

describe('solid lettering', () => {
  it('covers every set pixel exactly once and merges matching runs downward', () => {
    const w = 6, h = 4;
    // An "L" and a separate bar.
    const rows = ['X...XX', 'X...XX', 'X.....', 'XXX...'];
    const mask = rows.flatMap((r) => [...r].map((c) => (c === 'X' ? 1 : 0)));
    const rects = maskToRects(mask, w, h);
    const cover = new Array(w * h).fill(0);
    for (const r of rects) for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) cover[y * w + x]++;
    assert.deepEqual(cover, mask);
    assert.equal(rects.length, 3, 'the stem, the foot and the bar');
  });
});
