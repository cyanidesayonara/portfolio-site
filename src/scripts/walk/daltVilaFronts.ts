/*
  Architectural heritage fronts for Dalt de la Vila and the Center, after Pobles de Catalunya
  descriptions in polr-series/data/badalona/landmarks.md:
  - La Rectoria (rectoria): 1685 parish rectory beside Església de Santa Maria — warm ocher stucco,
    stone-voussoir arched portal, wrought-iron central balcony with tiled underside, stone-framed
    windows and terracotta eave.
  - Can Rocasalva (rocasalva): 18th-century Catalan masia beside Santa Maria — cream plaster,
    round-arched stone doorway, stone-framed upper windows, wrought-iron ground grilles and tiled gable.
  - Centre Cultural El Carme (elcarme): contemporary cultural center on Carrer de Francesc Layret
    opposite the Museu — stacked, offset white louver-slatted boxes over recessed dark glass bands.

  Drawn for `emitStreetFront` (carrerMar.ts) using the district's vertex-colored builder and
  instanced windows, adding zero extra draw calls.
*/
import type { FrontTools } from './carrerMar';

export const DALT_VILA_KINDS = ['rectoria', 'rocasalva', 'elcarme'] as const;
export type DaltVilaKind = (typeof DALT_VILA_KINDS)[number];
export const isDaltVilaFront = (k: string | undefined): k is DaltVilaKind => DALT_VILA_KINDS.includes(k as DaltVilaKind);

const shade = (c: number, k: number) =>
  [16, 8, 0].reduce((o, sh) => o | (Math.min(255, Math.round(((c >> sh) & 255) * k)) << sh), 0);

/** A round stone-voussoir arch head built from stepped slices. */
function stoneArch(
  b: FrontTools['put'], s: number, y: number, half: number, frame: number, out: number, stone: number, fill: number,
) {
  const n = 14, rOut = half + frame;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2;
    const wOut = rOut * Math.sqrt(Math.max(0, 1 - tm * tm));
    const col = i % 2 === 0 ? stone : shade(stone, 0.94);
    b(s - wOut, s + wOut, y + t0 * rOut, y + t1 * rOut, 0, out, col);
    const yIn = tm * rOut;
    if (yIn < half) {
      const wIn = half * Math.sqrt(Math.max(0, 1 - (yIn / half) ** 2));
      b(s - wIn, s + wIn, y + t0 * rOut, y + t1 * rOut, out, out + 0.025, fill);
    }
  }
}

/** Wrought-iron balcony with tiled ceramic underside and iron pickets. */
function catalanBalcony(
  b: FrontTools['put'], s0: number, s1: number, y: number, depth: number, slabCol: number, tileCol: number, ironCol: number,
) {
  b(s0, s1, y - 0.14, y, 0, depth, slabCol);
  // Tiled ceramic underside strip (rajola catalana)
  b(s0 + 0.06, s1 - 0.06, y - 0.18, y - 0.14, 0.06, depth - 0.06, tileCol);
  for (const s of [s0 + 0.18, s1 - 0.18]) b(s - 0.07, s + 0.07, y - 0.34, y - 0.14, 0, depth - 0.1, shade(slabCol, 0.88));
  b(s0 + 0.02, s1 - 0.02, y + 0.88, y + 0.94, depth - 0.07, depth - 0.01, ironCol);
  b(s0 + 0.02, s1 - 0.02, y + 0.04, y + 0.09, depth - 0.06, depth - 0.02, ironCol);
  for (const s of [s0 + 0.02, s1 - 0.06]) {
    b(s, s + 0.04, y + 0.88, y + 0.94, 0.02, depth - 0.02, ironCol);
    b(s, s + 0.04, y, y + 0.92, depth - 0.06, depth - 0.02, ironCol);
  }
  const span = s1 - s0 - 0.16, count = Math.max(4, Math.round(span / 0.16));
  for (let i = 1; i < count; i++) {
    const s = s0 + 0.08 + (span * i) / count;
    b(s - 0.014, s + 0.014, y + 0.04, y + 0.9, depth - 0.055, depth - 0.025, ironCol);
  }
}

export function emitDaltVilaFront(kind: DaltVilaKind, T: FrontTools) {
  const { put: b, glass, a0, a1, h, floors, color } = T;
  const W = a1 - a0, mid = (a0 + a1) / 2;
  const stone = 0xd6cbb6, darkStone = 0xb5a88f, timber = 0x563926, darkTimber = 0x3b2619;
  const iron = 0x262c34, tile = 0xa95638, tileBlue = 0x3e6288, dark = 0x222830;

  if (kind === 'rectoria') {
    // 1685 warm ocher parish rectory beside Església de Santa Maria.
    b(a0, a1, 0, 0.72, 0, 0.16, darkStone);
    // Stone corner quoins
    for (let y = 0.72; y < h - 0.4; y += 0.62) {
      const alt = Math.floor(y / 0.62) % 2 === 0;
      const wq = alt ? 0.48 : 0.32;
      b(a0, a0 + wq, y, y + 0.56, 0, 0.12, stone);
      b(a1 - wq, a1, y, y + 0.56, 0, 0.12, stone);
    }
    // Central stone-voussoir arched portal (1685)
    const ph = 0.95;
    b(mid - ph - 0.28, mid - ph, 0.02, 2.15, 0, 0.18, stone);
    b(mid + ph, mid + ph + 0.28, 0.02, 2.15, 0, 0.18, stone);
    b(mid - ph, mid + ph, 0.02, 2.15, 0.02, 0.12, timber);
    b(mid - 0.03, mid + 0.03, 0.02, 2.15, 0.12, 0.16, darkTimber);
    stoneArch(b, mid, 2.15, ph, 0.28, 0.18, stone, darkTimber);
    // Carved stone keystone above arch
    b(mid - 0.16, mid + 0.16, 2.15 + ph + 0.04, 2.15 + ph + 0.38, 0.18, 0.25, shade(stone, 1.04));

    // Ground-floor stone-framed grated side windows
    const sideOffset = Math.min(2.6, W * 0.32);
    for (const s of [mid - sideOffset, mid + sideOffset]) {
      b(s - 0.64, s + 0.64, 1.15, 2.75, 0, 0.13, stone);
      b(s - 0.72, s + 0.72, 1.0, 1.18, 0, 0.2, darkStone);
      b(s - 0.46, s + 0.46, 1.25, 2.62, 0.13, 0.15, dark);
      glass(s, 1.94, 0.72, 0.62, 0.16);
      for (let g = -0.36; g <= 0.37; g += 0.18) b(s + g - 0.015, s + g + 0.015, 1.25, 2.62, 0.17, 0.21, iron);
      for (const gy of [1.62, 2.25]) b(s - 0.46, s + 0.46, gy - 0.015, gy + 0.015, 0.17, 0.21, iron);
    }

    // Upper floors: central wrought-iron balcony with ceramic tiled underside + stone-framed bays
    const cols = [mid - sideOffset, mid, mid + sideOffset];
    for (let fl = 0; fl < floors; fl++) {
      const lo = 4.2 + fl * 3.05, y = lo + 1.55;
      for (const [ci, s] of cols.entries()) {
        const isMid = ci === 1;
        const hw = isMid ? 0.62 : 0.52;
        const wBot = isMid && fl === 0 ? lo + 0.06 : lo + 0.52;
        b(s - hw - 0.16, s + hw + 0.16, wBot, y + 0.96, 0, 0.12, stone);
        b(s - hw - 0.24, s + hw + 0.24, y + 0.96, y + 1.14, 0, 0.18, stone);
        b(s - hw, s + hw, wBot + 0.08, y + 0.88, 0.12, 0.14, dark);
        glass(s, (wBot + y + 0.88) / 2, hw * 1.45, (y + 0.8 - wBot) / 2, 0.15);
        // Wooden shutters flanking side windows
        if (!isMid) {
          for (const e of [-1, 1]) {
            b(s + e * (hw + 0.24) - 0.22, s + e * (hw + 0.24) + 0.22, wBot + 0.08, y + 0.88, 0.08, 0.16, 0x2f5a3a);
          }
        }
        if (isMid && fl === 0) {
          catalanBalcony(b, s - 1.18, s + 1.18, lo + 0.06, 0.72, stone, tileBlue, iron);
        } else if (fl === 0) {
          catalanBalcony(b, s - 0.78, s + 0.78, lo + 0.06, 0.52, stone, tileBlue, iron);
        } else {
          b(s - hw - 0.22, s + hw + 0.22, wBot - 0.12, wBot + 0.04, 0, 0.22, darkStone);
        }
      }
    }

    // Terracotta sloped eave cornice
    b(a0, a1, h - 0.42, h - 0.16, 0, 0.24, stone);
    for (let i = 0; i < 3; i++) {
      b(a0, a1, h - 0.04 - i * 0.08, h + 0.08 - i * 0.08, i ? i * 0.22 - 0.02 : -0.1, 0.22 + i * 0.22, tile);
    }
    return;
  }

  if (kind === 'rocasalva') {
    // 18th-century Catalan masia (Can Rocasalva) in warm cream plaster with stone portal & iron grilles.
    b(a0, a1, 0, 0.85, 0, 0.16, darkStone);
    // Corner ashlar blocks
    for (let y = 0.85; y < h - 0.4; y += 0.68) {
      const wq = Math.floor(y / 0.68) % 2 === 0 ? 0.52 : 0.34;
      b(a0, a0 + wq, y, y + 0.6, 0, 0.12, stone);
      b(a1 - wq, a1, y, y + 0.6, 0, 0.12, stone);
    }
    // Round-arched Catalan farmhouse stone doorway (offset slightly like a rural masia)
    const ph = 1.05;
    b(mid - ph - 0.32, mid - ph, 0.02, 2.05, 0, 0.2, stone);
    b(mid + ph, mid + ph + 0.32, 0.02, 2.05, 0, 0.2, stone);
    b(mid - ph, mid + ph, 0.02, 2.05, 0.02, 0.12, timber);
    for (const s of [mid - 0.45, mid, mid + 0.45]) b(s - 0.025, s + 0.025, 0.04, 2.05, 0.12, 0.15, darkTimber);
    stoneArch(b, mid, 2.05, ph, 0.32, 0.2, stone, darkTimber);

    // Wrought-iron barred masia windows on the ground floor
    const sideOff = Math.min(3.5, W * 0.31);
    for (const s of [mid - sideOff, mid + sideOff]) {
      b(s - 0.78, s + 0.78, 1.08, 2.72, 0, 0.14, stone);
      b(s - 0.88, s + 0.88, 0.92, 1.1, 0, 0.24, darkStone);
      b(s - 0.58, s + 0.58, 1.18, 2.58, 0.14, 0.16, dark);
      glass(s, 1.88, 0.92, 0.62, 0.17);
      // Heavy protruding Catalan iron cage grille
      for (let g = -0.48; g <= 0.49; g += 0.19) b(s + g - 0.018, s + g + 0.018, 1.12, 2.6, 0.22, 0.26, iron);
      for (const gy of [1.4, 1.88, 2.36]) {
        b(s - 0.56, s + 0.56, gy - 0.02, gy + 0.02, 0.22, 0.26, iron);
        for (const ex of [-0.54, 0.54]) b(s + ex - 0.02, s + ex + 0.02, gy - 0.02, gy + 0.02, 0.12, 0.24, iron);
      }
    }

    // Upper masia bays with thick carved stone lintels & sills
    const nCols = W > 10 ? 3 : 2;
    const cols = nCols === 3 ? [mid - sideOff, mid, mid + sideOff] : [mid - W * 0.24, mid + W * 0.24];
    for (let fl = 0; fl < floors; fl++) {
      const lo = 4.2 + fl * 3.05, y = lo + 1.5;
      const isAttic = fl === floors - 1 && floors >= 2;
      for (const [ci, s] of cols.entries()) {
        const hw = isAttic ? 0.44 : (ci === 1 && nCols === 3 ? 0.62 : 0.54);
        const hh = isAttic ? 0.52 : 0.86;
        b(s - hw - 0.18, s + hw + 0.18, y - hh - 0.14, y + hh + 0.18, 0, 0.14, stone);
        b(s - hw - 0.26, s + hw + 0.26, y - hh - 0.2, y - hh - 0.06, 0, 0.24, darkStone);
        b(s - hw - 0.26, s + hw + 0.26, y + hh + 0.14, y + hh + 0.3, 0, 0.22, stone);
        b(s - hw, s + hw, y - hh, y + hh, 0.14, 0.16, dark);
        glass(s, y, hw * 1.48, hh * 0.86, 0.17);
        if (!isAttic && fl === 0 && ci === 1) {
          catalanBalcony(b, s - 1.05, s + 1.05, lo + 0.08, 0.58, stone, tile, iron);
        }
      }
    }

    // Two-slope Catalan masia stepped terracotta gable silhouette
    const gableH = 1.65, steps = 9;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      const span = (W / 2) * (1 - t0 * 0.92);
      b(mid - span, mid + span, h + t0 * gableH, h + t1 * gableH, -0.05, 0.14, color);
      // Terracotta roof verge tiles capping the gable edges
      b(mid - span - 0.12, mid - span + 0.26, h + t0 * gableH, h + t1 * gableH + 0.12, 0.12, 0.34, tile);
      b(mid + span - 0.26, mid + span + 0.12, h + t0 * gableH, h + t1 * gableH + 0.12, 0.12, 0.34, tile);
    }
    b(a0, a1, h - 0.12, h + 0.04, 0, 0.3, tile);
    return;
  }

  // ---- Centre Cultural El Carme (elcarme): stacked offset white louver-slatted boxes over dark glass ----
  const white = 0xf4f3ef, offWhite = 0xe6e5df, slatShadow = 0xd2d3ce, mullion = 0x353b42;
  // Recessed dark charcoal-glass ground atrium
  b(a0, a1, 0, 4.15, 0, 0.05, 0x22272e);
  b(a0, a1, 0, 0.35, 0, 0.18, 0x6f7276);
  const gBays = Math.max(3, Math.round(W / 2.8));
  const gp = (W - 0.8) / gBays;
  for (let i = 0; i <= gBays; i++) {
    const s = a0 + 0.4 + i * gp;
    b(s - 0.08, s + 0.08, 0.35, 4.1, 0.05, 0.26, mullion);
  }
  for (let i = 0; i < gBays; i++) {
    const s = a0 + 0.4 + (i + 0.5) * gp;
    glass(s, 2.25, (gp - 0.24) / 1.1, 1.55, 0.08);
  }
  // Crisp white entrance canopy projecting over the Francesc Layret sidewalk (clears ground sign at y 3.7)
  b(a0 + 0.4, a1 - 0.4, 4.08, 4.36, 0, 0.78, white);
  b(a0 + 0.4, a1 - 0.4, 4.04, 4.09, 0.1, 0.74, slatShadow);

  // Stacked, horizontally shifted contemporary louver boxes (3 distinct sculptural tiers)
  const tiers: { xOff0: number; xOff1: number; y0: number; y1: number; proj: number; col: number }[] = [
    { xOff0: 0.25, xOff1: -1.45, y0: 4.2, y1: 7.55, proj: 0.58, col: white },
    { xOff0: 1.55, xOff1: -0.15, y0: 7.55, y1: 10.9, proj: 0.78, col: offWhite },
    { xOff0: 0.1, xOff1: -0.85, y0: 10.9, y1: Math.max(14.3, h + 0.5), proj: 0.52, col: white },
  ];
  for (const tier of tiers) {
    const s0 = a0 + tier.xOff0, s1 = a1 + tier.xOff1;
    // Recessed dark glass backing behind each slatted box
    b(s0 + 0.16, s1 - 0.16, tier.y0 + 0.14, tier.y1 - 0.14, 0, tier.proj - 0.18, 0x262d36);
    const nWin = Math.max(2, Math.round((s1 - s0) / 3.1));
    const wp = (s1 - s0 - 0.8) / nWin;
    for (let i = 0; i < nWin; i++) {
      glass(s0 + 0.4 + (i + 0.5) * wp, (tier.y0 + tier.y1) / 2, (wp - 0.32) / 1.1, (tier.y1 - tier.y0 - 0.9) / 2, tier.proj - 0.16);
    }
    // Crisp white outer box frame (top, bottom, left, right edges)
    b(s0, s1, tier.y0, tier.y0 + 0.24, 0, tier.proj, tier.col);
    b(s0, s1, tier.y1 - 0.26, tier.y1, 0, tier.proj, tier.col);
    b(s0, s0 + 0.28, tier.y0, tier.y1, 0, tier.proj, tier.col);
    b(s1 - 0.28, s1, tier.y0, tier.y1, 0, tier.proj, tier.col);
    // Signature horizontal white brise-soleil louver slats wrapping each twisted volume
    for (let y = tier.y0 + 0.42; y < tier.y1 - 0.32; y += 0.28) {
      b(s0 + 0.24, s1 - 0.24, y, y + 0.085, tier.proj - 0.1, tier.proj + 0.04, tier.col);
      b(s0 + 0.26, s1 - 0.26, y - 0.03, y, tier.proj - 0.12, tier.proj - 0.02, slatShadow);
    }
  }
  // Subtle recessed dark-gray shadow gap on the stepped-back corners
  b(a0, a1, 4.2, h, 0, 0.04, 0x3b4048);
}
