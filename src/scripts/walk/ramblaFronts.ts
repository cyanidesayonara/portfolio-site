/*
  Heritage house fronts along Badalona's La Rambla (x -59..-20, z 34), after Pobles de Catalunya
  descriptions in polr-series/data/badalona/landmarks.md:
  - Casa Matamala (matamala): pink plaster, white floral frieze bands and a wavy white parapet.
  - Escola del Mar (escolaMar): cream facade with round-headed windows, stone balustrade and a
    raised rounded parapet, facing Monument a Roca i Pi.
  - Cor de Marina (corMarina): cream house with a long first-floor balcony, attic frieze windows
    and a round stone pediment.
  - Casa Manuel Gispert (gispert): yellow front with green wrought-iron balconies and a curled gable.
  - Casa Carles Costa Borràs (costaBorras): patterned cream upper front over a cream-and-gray
    striped ground floor.
  - Ca l'Escanyaralets (escanyaralets): carved limestone front with paired round arches on two floors.

  Drawn for `emitStreetFront` (carrerMar.ts) using the district's vertex-colored builder and
  instanced windows, so all six houses add zero draw calls of their own. Every shop name is made up;
  Escola del Mar is a real public school and landmark.
*/
import type { FrontTools } from './carrerMar';

export const RAMBLA_KINDS = ['escolaMar', 'matamala', 'corMarina', 'gispert', 'costaBorras', 'escanyaralets'] as const;
export type RamblaKind = (typeof RAMBLA_KINDS)[number];
export const isRamblaFront = (k: string | undefined): k is RamblaKind => RAMBLA_KINDS.includes(k as RamblaKind);

const shade = (c: number, k: number) =>
  [16, 8, 0].reduce((o, sh) => o | (Math.min(255, Math.round(((c >> sh) & 255) * k)) << sh), 0);

/** A smooth round arch head built from stepped horizontal slices. */
function roundArch(
  b: FrontTools['put'], s: number, y: number, half: number, frame: number, out: number, stone: number, fill: number,
) {
  const n = 14, rOut = half + frame;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2;
    const wOut = rOut * Math.sqrt(Math.max(0, 1 - tm * tm));
    b(s - wOut, s + wOut, y + t0 * rOut, y + t1 * rOut, 0, out, stone);
    const yIn = tm * rOut;
    if (yIn < half) {
      const wIn = half * Math.sqrt(Math.max(0, 1 - (yIn / half) ** 2));
      b(s - wIn, s + wIn, y + t0 * rOut, y + t1 * rOut, out, out + 0.025, fill);
    }
  }
}

/** A projecting balcony slab with vertical iron balusters and top handrail. */
function ironBalcony(
  b: FrontTools['put'], s0: number, s1: number, y: number, depth: number, slabCol: number, ironCol: number,
) {
  b(s0, s1, y - 0.14, y, 0, depth, slabCol);
  // Subtle corbels underneath
  for (const s of [s0 + 0.16, s1 - 0.16]) b(s - 0.08, s + 0.08, y - 0.34, y - 0.14, 0, depth - 0.08, shade(slabCol, 0.88));
  // Top and bottom rail + side returns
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

/** A stone balustrade along the roofline. */
function stoneBalustrade(b: FrontTools['put'], s0: number, s1: number, y: number, stone: number, cap: number) {
  b(s0, s1, y, y + 0.14, -0.1, 0.24, cap);
  b(s0, s1, y + 0.76, y + 0.92, -0.12, 0.26, cap);
  for (let s = s0 + 0.16; s < s1 - 0.16; s += 0.3) {
    b(s - 0.06, s + 0.06, y + 0.14, y + 0.76, -0.02, 0.14, stone);
    b(s - 0.08, s + 0.08, y + 0.36, y + 0.54, -0.04, 0.16, stone);
  }
}

/** White relief floral band for Casa Matamala. */
function floralBand(b: FrontTools['put'], a0: number, a1: number, y0: number, y1: number, white: number, accent: number) {
  const ym = (y0 + y1) / 2;
  b(a0, a1, y0, y1, 0, 0.14, white);
  b(a0, a1, y0, y0 + 0.06, 0.12, 0.2, shade(white, 0.93));
  b(a0, a1, y1 - 0.06, y1, 0.12, 0.2, shade(white, 0.93));
  for (let s = a0 + 0.35; s < a1 - 0.25; s += 0.62) {
    b(s - 0.12, s + 0.12, ym - 0.1, ym + 0.1, 0.14, 0.21, white);
    b(s - 0.05, s + 0.05, ym - 0.05, ym + 0.05, 0.21, 0.24, accent);
  }
}

export function emitRamblaFront(kind: RamblaKind, T: FrontTools, base: number) {
  const { put: b, glass, bay, a0, a1, h, floors, color } = T;
  const W = a1 - a0, mid = (a0 + a1) / 2;
  const dark = 0x232930, iron = 0x2b3138, white = 0xf4efe4, pale = 0xe9e2d2;
  const bays = (n: number, pad: number, fn: (s: number, p: number, i: number) => void) => {
    const p = (W - pad * 2) / n;
    for (let i = 0; i < n; i++) fn(a0 + pad + p * (i + 0.5), p, i);
  };

  if (kind === 'escolaMar') {
    // Cream landmark corner house: arched ground openings, round-headed windows, stone balustrade and rounded parapet.
    const stone = 0xdfd5be, darkCream = shade(color, 0.88), shutter = 0x2f5a3a;
    b(a0, a1, 0, 0.65, 0, 0.16, shade(stone, 0.88));
    // Rusticated ground-floor courses
    for (let y = 0.65; y < 3.9; y += 0.48) b(a0, a1, y - 0.016, y + 0.016, 0, 0.06, darkCream);
    // Clean fascia strip for the "Escola del Mar" board
    b(a0 + 0.15, a1 - 0.15, 2.96, 3.95, 0, 0.14, base);
    b(a0, a1, 3.95, 4.24, 0, 0.34, stone);

    // Three tall ground-floor openings under round arches (central double door + side windows)
    bays(3, 0.45, (s, p, i) => {
      const hw = Math.min(0.68, p / 2 - 0.38);
      if (i === 1) {
        b(s - hw - 0.15, s + hw + 0.15, 0, 2.08, 0, 0.16, stone);
        b(s - hw, s + hw, 0.05, 2.08, 0.06, 0.12, 0x5c3e2b);
        b(s - 0.025, s + 0.025, 0.05, 2.08, 0.12, 0.16, 0x3b2618);
        roundArch(b, s, 2.08, hw, 0.15, 0.16, stone, 0x283440);
      } else {
        b(s - hw - 0.13, s + hw + 0.13, 0.65, 2.02, 0, 0.15, stone);
        b(s - hw - 0.18, s + hw + 0.18, 0.56, 0.72, 0, 0.28, stone);
        glass(s, 1.38, (hw * 2 - 0.08) / 1.1, 0.64, 0.16);
        roundArch(b, s, 2.02, hw, 0.13, 0.15, stone, 0x2c3b48);
      }
    });

    // Upper floors: round-headed windows with shutters and first-floor iron balconies
    for (let fl = 0; fl < floors; fl++) {
      const lo = 4.2 + fl * 3.05;
      b(a0, a1, lo - 0.04, lo + 0.12, 0, 0.24, stone);
      bays(3, 0.45, (s) => {
        const hw = 0.56;
        b(s - hw - 0.14, s + hw + 0.14, lo + 0.45, lo + 2.05, 0, 0.14, stone);
        glass(s, lo + 1.28, 0.96, 0.76, 0.15);
        roundArch(b, s, lo + 2.0, hw, 0.14, 0.14, stone, 0x2b3946);
        // Dark green shutters either side
        for (const e of [-1, 1]) b(s + e * (hw + 0.26) - 0.16, s + e * (hw + 0.26) + 0.16, lo + 0.5, lo + 2.05, 0.04, 0.12, shutter);
        if (fl === 0) ironBalcony(b, s - 0.9, s + 0.9, lo + 0.14, 0.62, stone, iron);
        else b(s - hw - 0.2, s + hw + 0.2, lo + 0.34, lo + 0.48, 0, 0.28, stone);
      });
    }

    // Classical cornice, stone balustrade and raised rounded central parapet
    b(a0 - 0.04, a1 + 0.04, h - 0.32, h - 0.04, 0, 0.48, stone);
    b(a0, a1, h - 0.46, h - 0.32, 0, 0.3, darkCream);
    const crestHalf = Math.min(2.3, W * 0.28);
    stoneBalustrade(b, a0 + 0.18, mid - crestHalf, h - 0.04, color, stone);
    stoneBalustrade(b, mid + crestHalf, a1 - 0.18, h - 0.04, color, stone);
    for (const s of [a0 + 0.18, mid - crestHalf, mid + crestHalf, a1 - 0.18]) {
      b(s - 0.18, s + 0.18, h - 0.04, h + 1.04, -0.14, 0.28, stone);
    }
    // Rounded central parapet crest
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps, y0 = h - 0.04 + (i / steps) * 1.75, y1 = h - 0.04 + ((i + 1) / steps) * 1.75;
      const w = crestHalf * (0.25 + 0.75 * Math.sqrt(Math.max(0, 1 - t * t)));
      b(mid - w, mid + w, y0, y1, -0.12, 0.22, color);
      b(mid - w - 0.08, mid - w + 0.08, y0, y1 + 0.05, -0.14, 0.28, stone);
      b(mid + w - 0.08, mid + w + 0.08, y0, y1 + 0.05, -0.14, 0.28, stone);
    }
    b(mid - 0.6, mid + 0.6, h + 1.66, h + 1.82, -0.14, 0.3, stone);
    // Raised central round medallion
    roundArch(b, mid, h + 0.75, 0.32, 0.1, 0.28, stone, darkCream);
  } else if (kind === 'matamala') {
    // Pink house with crisp white floral bands and a wavy white Modernista parapet.
    const sage = 0xb9c7b2;
    b(a0, a1, 0, 0.62, 0, 0.16, pale);
    // Ground floor: tall door + two arched shop/café windows
    b(a0 + 0.08, a1 - 0.08, 0.62, 3.72, 0, 0.06, color);
    bays(3, 0.4, (s, p, i) => {
      if (i === 0) {
        b(s - 0.85, s + 0.85, 0, 3.1, 0, 0.14, white);
        bay('door', s, 1.5, undefined, 0.13);
      } else {
        b(s - p / 2 + 0.24, s + p / 2 - 0.24, 0.62, 3.0, 0, 0.14, white);
        glass(s, 1.8, (p - 0.72) / 1.1, 1.05, 0.15);
        b(s - p / 2 + 0.2, s + p / 2 - 0.2, 0.54, 0.7, 0, 0.24, white);
      }
    });
    // Signature white floral relief bands at every floor line
    floralBand(b, a0, a1, 3.72, 4.22, white, sage);
    for (let fl = 0; fl < floors; fl++) {
      const lo = 4.2 + fl * 3.05;
      bays(3, 0.45, (s) => {
        b(s - 0.72, s + 0.72, lo + 0.22, lo + 2.38, 0, 0.14, white);
        glass(s, lo + 1.32, 1.0, 0.96, 0.15);
        // Sculpted white floral lintel keystone
        b(s - 0.88, s + 0.88, lo + 2.34, lo + 2.54, 0.04, 0.24, white);
        b(s - 0.2, s + 0.2, lo + 2.48, lo + 2.66, 0.1, 0.28, white);
        ironBalcony(b, s - 0.95, s + 0.95, lo + 0.18, 0.68, white, iron);
      });
      floralBand(b, a0, a1, lo + 2.68, lo + 3.08, white, sage);
    }
    // Wavy white Modernista parapet crowning the roofline
    b(a0 - 0.02, a1 + 0.02, h - 0.2, h + 0.15, -0.08, 0.34, white);
    const segs = 28, ds = W / segs;
    for (let i = 0; i < segs; i++) {
      const s0 = a0 + i * ds, s1 = s0 + ds, t = (i + 0.5) / segs;
      const wave = 0.55 + 0.72 * Math.sin(t * Math.PI) + 0.28 * Math.cos((t - 0.5) * Math.PI * 4);
      const topY = h + 0.15 + wave;
      b(s0, s1 + 0.01, h + 0.15, topY, -0.1, 0.22, white);
      b(s0, s1 + 0.01, topY, topY + 0.14, -0.14, 0.32, shade(white, 0.94));
    }
    // Three white medallions tucked into the wave peaks
    for (const f of [0.22, 0.5, 0.78]) {
      const sx = a0 + W * f, sy = h + (f === 0.5 ? 0.9 : 0.68);
      b(sx - 0.22, sx + 0.22, sy - 0.22, sy + 0.22, 0.2, 0.28, white);
      b(sx - 0.1, sx + 0.1, sy - 0.1, sy + 0.1, 0.26, 0.31, color);
    }
  } else if (kind === 'corMarina') {
    // Cream house with a long continuous first-floor balcony, attic frieze windows and a round pediment.
    const stone = 0xdfd6c2;
    b(a0 + 0.06, a1 - 0.06, 2.8, 3.95, 0, 0.16, base);
    b(a0 + 0.06, a0 + 0.38, 0, 2.8, 0, 0.14, base);
    b(a1 - 1.72, a1 - 0.06, 0, 2.8, 0, 0.14, base);
    bay('shop', a0 + (W - 1.4) / 2, (W - 2.1) / 0.82, 'bar', 0);
    bay('door', a1 - 0.9, 1.5, undefined, 0.13);
    b(a0, a1, 3.95, 4.18, 0, 0.28, stone);

    // Main floors below the attic frieze: first floor has the long continuous balcony
    const mainFloors = Math.max(1, floors - 1);
    for (let fl = 0; fl < mainFloors; fl++) {
      const lo = 4.2 + fl * 3.05;
      bays(2, 0.45, (s) => {
        b(s - 0.68, s + 0.68, lo + 0.2, lo + 2.25, 0, 0.12, stone);
        glass(s, lo + 1.25, 0.98, 0.95, 0.14);
        b(s - 0.82, s + 0.82, lo + 2.25, lo + 2.42, 0, 0.22, stone);
        if (fl > 0) ironBalcony(b, s - 0.82, s + 0.82, lo + 0.16, 0.48, stone, iron);
      });
      if (fl === 0) ironBalcony(b, a0 + 0.18, a1 - 0.18, lo + 0.16, 0.82, stone, iron);
    }

    // Attic frieze floor with a row of five horizontal frieze windows below the cornice
    const atticLo = 4.2 + mainFloors * 3.05;
    const fy0 = atticLo + 0.85, fy1 = atticLo + 1.72;
    b(a0, a1, atticLo - 0.04, atticLo + 0.16, 0, 0.28, stone);
    bays(5, 0.25, (s, p) => {
      b(s - p / 2 + 0.12, s + p / 2 - 0.12, fy0, fy1, 0, 0.1, dark);
      glass(s, (fy0 + fy1) / 2, (p - 0.28) / 1.1, 0.34, 0.11);
      b(s - p / 2 - 0.06, s - p / 2 + 0.06, atticLo + 0.16, h - 0.42, 0, 0.18, stone);
    });
    b(a1 - 0.31, a1 - 0.19, atticLo + 0.16, h - 0.42, 0, 0.18, stone);
    // Cornice + round central stone pediment
    b(a0 - 0.04, a1 + 0.04, h - 0.42, h - 0.1, 0, 0.48, stone);
    b(a0, a1, h - 0.1, h + 0.35, -0.1, 0.22, color);
    const pr = Math.min(1.85, W * 0.34);
    for (let i = 0; i < 14; i++) {
      const t = (i + 0.5) / 14, y0 = h + 0.1 + (i / 14) * pr * 0.82, y1 = h + 0.1 + ((i + 1) / 14) * pr * 0.82;
      const w = pr * Math.sqrt(Math.max(0, 1 - t * t));
      b(mid - w, mid + w, y0, y1, -0.12, 0.22, color);
      b(mid - w - 0.12, mid - w + 0.08, y0, y1 + 0.05, -0.12, 0.32, white);
      b(mid + w - 0.08, mid + w + 0.12, y0, y1 + 0.05, -0.12, 0.32, white);
    }
    b(mid - 0.45, mid + 0.45, h + 0.1 + pr * 0.8, h + 0.24 + pr * 0.8, -0.12, 0.34, white);
  } else if (kind === 'gispert') {
    // Yellow front with green wrought-iron balconies and a curled Modernista gable.
    const green = 0x2a5c44, greenDark = 0x1e4532;
    b(a0 + 0.06, a1 - 0.06, 2.8, 3.95, 0, 0.16, base);
    b(a0 + 0.06, a0 + 1.65, 0, 2.8, 0, 0.14, base);
    b(a1 - 0.36, a1 - 0.06, 0, 2.8, 0, 0.14, base);
    bay('door', a0 + 0.88, 1.5, undefined, 0.13);
    bay('shop', a0 + 1.65 + (W - 2.0) / 2, (W - 2.1) / 0.82, 'bakery', 0);
    b(a0, a1, 3.95, 4.18, 0, 0.26, pale);

    for (let fl = 0; fl < floors; fl++) {
      const lo = 4.2 + fl * 3.05;
      bays(2, 0.38, (s) => {
        b(s - 0.66, s + 0.66, lo + 0.2, lo + 2.28, 0, 0.12, pale);
        glass(s, lo + 1.25, 0.96, 0.96, 0.14);
        b(s - 0.78, s + 0.78, lo + 2.26, lo + 2.46, 0, 0.22, pale);
        for (const e of [-1, 1]) b(s + e * 0.84 - 0.15, s + e * 0.84 + 0.15, lo + 0.25, lo + 2.22, 0.04, 0.11, greenDark);
        ironBalcony(b, s - 0.94, s + 0.94, lo + 0.16, 0.74, pale, green);
      });
    }

    // Curled Modernista gable with volute scrolls
    b(a0 - 0.03, a1 + 0.03, h - 0.34, h - 0.08, 0, 0.4, pale);
    const segs = 16, gw = W * 0.46;
    for (let i = 0; i < segs; i++) {
      const t = i / segs, t1 = (i + 1) / segs;
      // S-curve scroll profile tapering to a curved finial
      const profile = Math.pow(1 - t, 0.65) + 0.12 * Math.sin(t * Math.PI * 2);
      const w = Math.max(0.28, gw * profile);
      const y0 = h - 0.08 + t * 1.68, y1 = h - 0.08 + t1 * 1.68;
      b(mid - w, mid + w, y0, y1, -0.1, 0.22, color);
      b(mid - w - 0.12, mid - w + 0.08, y0, y1 + 0.04, -0.12, 0.3, pale);
      b(mid + w - 0.08, mid + w + 0.12, y0, y1 + 0.04, -0.12, 0.3, pale);
    }
    // Corner scroll volutes and central crest
    for (const e of [-1, 1]) {
      const sx = mid + e * (gw + 0.16);
      b(sx - 0.22, sx + 0.22, h - 0.08, h + 0.46, -0.1, 0.32, pale);
      b(sx - 0.14, sx + 0.14, h + 0.46, h + 0.64, -0.06, 0.28, green);
    }
    b(mid - 0.34, mid + 0.34, h + 1.56, h + 1.8, -0.1, 0.34, pale);
    b(mid - 0.16, mid + 0.16, h + 0.55, h + 1.05, 0.2, 0.28, green);
  } else if (kind === 'costaBorras') {
    // Patterned cream front over a cream-and-gray striped ground floor.
    const stripeGray = 0x8e9396, stripeCream = 0xf0eae0, motif = 0xb8b2a6;
    const shop0 = a0 + 0.42, shop1 = a1 - 1.65;
    // Striped ground floor framing the shop window and flat door
    const stripes = 11, sh = 4.0 / stripes;
    for (let i = 0; i < stripes; i++) {
      const y0 = i * sh, y1 = (i + 1) * sh;
      const col = i % 2 === 0 ? stripeGray : stripeCream;
      const out = i % 2 === 0 ? 0.14 : 0.11;
      if (y0 >= 2.75) {
        b(a0, a1, y0, y1, 0, out, col);
      } else {
        b(a0, shop0, y0, y1, 0, out, col);
        b(shop1, a1, y0, y1, 0, out, col);
      }
    }
    // Shop bay and side door framed inside the striped stone base
    bay('shop', (shop0 + shop1) / 2, (shop1 - shop0) / 0.82, 'books', 0);
    bay('door', a1 - 0.86, 1.45, undefined, 0.13);
    b(a0, a1, 3.96, 4.2, 0, 0.3, stripeGray);

    // Upper floors: patterned vertical geometric panels + crisp windows
    for (let fl = 0; fl < floors; fl++) {
      const lo = 4.2 + fl * 3.05;
      // Decorative horizontal string and patterned spandrel checkers
      b(a0, a1, lo + 2.55, lo + 2.82, 0, 0.1, motif);
      for (let s = a0 + 0.28; s < a1 - 0.28; s += 0.48) {
        b(s - 0.12, s + 0.12, lo + 2.6, lo + 2.78, 0.08, 0.15, white);
      }
      // Vertical patterned pilasters along edges and middle
      for (const s of [a0 + 0.2, mid, a1 - 0.2]) {
        b(s - 0.14, s + 0.14, lo + 0.1, lo + 2.55, 0, 0.1, motif);
        for (let y = lo + 0.35; y < lo + 2.35; y += 0.45) b(s - 0.07, s + 0.07, y - 0.1, y + 0.1, 0.1, 0.14, stripeGray);
      }
      bays(2, 0.35, (s) => {
        b(s - 0.64, s + 0.64, lo + 0.22, lo + 2.22, 0, 0.11, stripeGray);
        glass(s, lo + 1.24, 0.94, 0.92, 0.13);
        ironBalcony(b, s - 0.82, s + 0.82, lo + 0.16, 0.56, stripeCream, iron);
      });
    }
    // Stepped cream-and-gray modernist parapet
    b(a0 - 0.02, a1 + 0.02, h - 0.3, h - 0.04, 0, 0.4, stripeGray);
    b(a0, a1, h - 0.04, h + 0.62, -0.08, 0.22, stripeCream);
    b(mid - W * 0.28, mid + W * 0.28, h + 0.62, h + 1.05, -0.08, 0.24, stripeCream);
    for (let s = a0 + 0.2; s < a1 - 0.2; s += 0.65) b(s - 0.16, s + 0.16, h + 0.15, h + 0.42, 0.2, 0.26, stripeGray);
    b(a0 - 0.02, a1 + 0.02, h + 0.58, h + 0.7, -0.1, 0.28, stripeGray);
    b(mid - W * 0.3, mid + W * 0.3, h + 1.02, h + 1.16, -0.1, 0.3, stripeGray);
  } else {
    // escanyaralets: Carved limestone front with paired round arches on two floors.
    const stone = 0xd6c7a8, stoneDark = 0xbba986, stoneLight = 0xe8dec6;
    b(a0, a1, 0, h + 0.55, 0, 0.05, stone);
    // Horizontal ashlar stone joints across the whole facade
    for (let y = 0.55; y < h; y += 0.55) b(a0, a1, y - 0.015, y + 0.015, 0.05, 0.065, stoneDark);
    b(a0, a1, 0, 0.6, 0, 0.18, stoneDark);
    // Ground floor fascia + arched doorway & shop bay
    b(a0 + 0.06, a1 - 0.06, 2.82, 3.95, 0, 0.15, base);
    bay('shop', a0 + (W - 1.5) / 2 + 0.1, (W - 2.15) / 0.82, 'grocery', 0);
    bay('door', a1 - 0.88, 1.48, undefined, 0.13);
    b(a0, a1, 3.95, 4.24, 0, 0.32, stoneLight);

    // Upper floors: two pairs of carved round arches per floor, separated by slender colonnettes
    for (let fl = 0; fl < floors; fl++) {
      const lo = 4.2 + fl * 3.05;
      b(a0, a1, lo + 0.2, lo + 0.38, 0, 0.3, stoneLight);
      bays(2, 0.3, (pairCenter, pairW) => {
        const halfBay = Math.min(0.46, pairW / 4 - 0.14);
        const colW = 0.14;
        // Outer piers + slender central colonnette with capital and base
        for (const ox of [-halfBay * 2 - colW, 0, halfBay * 2 + colW]) {
          const sx = pairCenter + ox;
          const pw = ox === 0 ? 0.08 : 0.14;
          b(sx - pw, sx + pw, lo + 0.38, lo + 1.98, 0.05, 0.24, stoneLight);
          b(sx - pw - 0.06, sx + pw + 0.06, lo + 1.9, lo + 2.04, 0.05, 0.29, stoneDark);
          b(sx - pw - 0.05, sx + pw + 0.05, lo + 0.38, lo + 0.5, 0.05, 0.28, stoneDark);
        }
        // Twin arches of the pair
        for (const e of [-1, 1]) {
          const ax = pairCenter + e * (halfBay + colW / 2);
          glass(ax, lo + 1.2, (halfBay * 1.9) / 1.1, 0.72, 0.12);
          roundArch(b, ax, lo + 1.98, halfBay, 0.12, 0.22, stoneLight, 0x26313d);
        }
        // Carved spandrel hood over the pair
        b(pairCenter - halfBay * 2 - 0.24, pairCenter + halfBay * 2 + 0.24, lo + 2.54, lo + 2.68, 0.05, 0.26, stoneDark);
      });
    }

    // Carved stone cornice on projecting corbels + stone parapet
    b(a0 - 0.04, a1 + 0.04, h - 0.26, h + 0.02, 0, 0.52, stoneLight);
    for (let s = a0 + 0.22; s < a1 - 0.18; s += 0.44) {
      b(s - 0.08, s + 0.08, h - 0.54, h - 0.26, 0.05, 0.36, stoneDark);
    }
    b(a0, a1, h + 0.02, h + 0.62, -0.08, 0.24, stone);
    b(a0 - 0.02, a1 + 0.02, h + 0.58, h + 0.72, -0.1, 0.3, stoneLight);
  }
}
