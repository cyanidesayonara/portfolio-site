/*
  What people wear and how they are built (pure, tested). makePerson() in models.ts asks here:

  - `figureFor()`: thin, heavy, broad or pear-shaped. A figure is a few numbers that stretch the
    skin round each bone (`boneShape()`), so everyone still shares the same meshes, and nobody
    costs more to draw.
  - `dressFor()`: dresses, skirts, hoodies, hats, bags and prints for the townsfolk in everyday
    clothes. Uniforms, quest people and Millie's human keep what their look says.
  - `packPrint()`: a pattern and its second color in one number per vertex, which the cloth shader
    draws (chPrint in characterShaders.ts).

  Everything follows from one number per person, so nobody changes clothes between two frames.
*/

/** Repeatable, 0 to 1: the `k`th fact about person `who`. */
export const fact = (who: number, k: number) => { const n = Math.sin(who * 12.9898 + k * 78.233) * 43758.5453; return n - Math.floor(n); };
export const oneOf = <T,>(list: readonly T[], f: number): T => list[Math.min(list.length - 1, Math.floor(f * list.length))];

// ---- Figure -------------------------------------------------------------------------------

export interface Figure {
  /** -1 (thin) to 1.5 (heavy); 0 is the body as it is modeled. */
  girth: number;
  /** -1 (broad shoulders, narrow hips) to 1 (the other way round). */
  pear: number;
  /** How far the belly stands out at the waist (m). */
  belly: number;
}
export const PLAIN_FIGURE: Figure = { girth: 0, pear: 0, belly: 0 };

/** `build` as in BodySpec. Older people are more often stout. */
export function figureFor(who: number, build: 'f' | 'm' | 'k', elder: boolean): Figure {
  const a = fact(who, 21.1), b = fact(who, 22.7), c = fact(who, 23.9);
  if (build === 'k') return { girth: (a - 0.5) * 0.9, pear: 0, belly: 0 };
  // Most are near the middle; some are thin and a few are heavy.
  const g = (a + b) / 2 * 2.3 - 1 + (elder ? 0.25 : 0) + (c > 0.86 ? 0.55 : 0);
  const girth = Math.max(-1, Math.min(1.5, g));
  const pear = (c * 2 - 1) * 0.6 + (build === 'f' ? 0.3 : -0.3);
  return { girth, pear, belly: Math.max(0, girth) * (build === 'm' ? 0.058 : 0.032) };
}

/** Stretch the skin of one bone: across (z), front to back (x), and a forward lean of `belly` at height `at` that fades to nothing at `to`. */
export interface BoneShape { x: number; z: number; belly: number; at: number; to: number }
const shape = (x: number, z: number, belly = 0, at = 0, to = 1): BoneShape => ({ x, z, belly, at, to });

export type BoneKind = 'hips' | 'torso' | 'thigh' | 'shin' | 'upper' | 'fore' | 'other';
/** In the joint's own space (meters from the joint, y up the body). */
export function boneShape(f: Figure, bone: BoneKind): BoneShape {
  const up = Math.max(0, f.girth), down = Math.min(0, f.girth);
  switch (bone) {
    // The torso joint is at the waist and the shoulders half a meter above it.
    case 'torso': return shape(1 + up * 0.17 + down * 0.1, 1 + up * 0.15 + down * 0.09 - f.pear * 0.035, f.belly, 0, 0.42);
    // The hips joint is 8 cm under the waist; the belly hangs to just above the legs.
    case 'hips': return shape(1 + up * 0.17 + down * 0.1, 1 + up * 0.15 + down * 0.07 + f.pear * 0.055, f.belly, 0.08, -0.1);
    case 'thigh': return shape(1 + up * 0.17 + down * 0.11, 1 + up * 0.17 + down * 0.11 + Math.max(0, f.pear) * 0.04);
    case 'shin': return shape(1 + up * 0.11 + down * 0.07, 1 + up * 0.11 + down * 0.07);
    case 'upper': return shape(1 + up * 0.2 + down * 0.11, 1 + up * 0.2 + down * 0.11);
    case 'fore': return shape(1 + up * 0.1 + down * 0.05, 1 + up * 0.1 + down * 0.05);
    default: return shape(1, 1);
  }
}
/** That as a matrix (column-major, for a bone's inverse bind matrix), for a bone that hangs off its joint by nothing. */
export function shapeMatrix(s: BoneShape): number[] {
  // x' = x * s.x + belly * (y - to) / (at - to); beyond `to` the lean runs on, small and the other way.
  const k = s.belly ? s.belly / (s.at - s.to) : 0;
  return [s.x, 0, 0, 0, k, 1, 0, 0, 0, 0, s.z, 0, -k * s.to, 0, 0, 1];
}

// ---- Prints -------------------------------------------------------------------------------

/** Patterns the cloth shader knows. The last four are for legs. */
export const PRINTS = {
  plain: 0, breton: 1, hoops: 2, gingham: 3, pinstripe: 4, flowers: 5, sun: 6, bars: 7, chestBand: 8, open: 9, zip: 10, raglan: 11, flannel: 12, dots: 13,
  denim: 20, sideStripe: 21, chinos: 22, pleats: 23,
} as const;
export type Print = keyof typeof PRINTS;

/** The print and its second color (5 bits a channel), as one number that fits a float. 0 is plain cloth. */
export function packPrint(print: Print, second = 0xffffff): number {
  const five = (v: number) => (v & 255) >> 3;
  return print === 'plain' ? 0 : 1 + PRINTS[print] + 32 * (five(second >> 16) * 1024 + five(second >> 8) * 32 + five(second));
}

// ---- Clothes ------------------------------------------------------------------------------

export interface Outfit {
  top?: number;
  topPrint?: [Print, number];
  trousers?: number;
  legPrint?: [Print, number];
  legs?: 'trousers' | 'shorts' | 'skirt' | 'long skirt';
  cut?: 'tank' | 'tee' | 'long' | 'hoodie';
  hat?: 'cap' | 'straw' | 'scarf';
  hatColor?: number;
  pack?: 'back' | 'cross';
  packColor?: number;
  shoes?: number;
}

const DENIMS = [0x4a6384, 0x35496a, 0x6b86a4, 0x2a3448, 0x8fa6bb];
const NEUTRALS = [0x40455c, 0x2a2f3d, 0x6b5a48, 0xa8967a, 0x55604a, 0x8a8478, 0x1f2126, 0xcfc4ae];
const SHOES = [0xf2ede0, 0xf2ede0, 0x2a2b30, 0x7a4f32, 0xd8d2c4, 0xa03a3a, 0x3d5a80, 0xe8e4da];
const CLOTH = [0xeeebe2, 0x1f2a44, 0xb8452f, 0xd9a441, 0x3f6b5c, 0x8fb3c9, 0x2b2b30, 0xd7b8a6, 0x6d3b47];
const PACKS = [0x2b2b30, 0x3d5a80, 0x7a5a3a, 0xb8452f, 0x55604a, 0xd9a441];
const light = (c: number) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 > 118;
/** A second color that shows on the first. */
const against = (c: number, f: number) => oneOf(light(c) ? [0x1f2a44, 0x2b2b30, 0xb8452f, 0x3f6b5c, 0x6d3b47] : [0xeeebe2, 0xeeebe2, 0xd9a441, 0x8fb3c9, 0xd7b8a6], f);

export interface DressAsk { build: 'f' | 'm' | 'k'; elder: boolean; top: number; trousers?: number; deep: boolean; shorts?: boolean; sleeves?: 'short' | 'long'; hat?: boolean; /** Out walking: may wear a hat or carry a bag. */ about?: boolean; /** Running or on skates. */ sport?: boolean }

export function dressFor(who: number, ask: DressAsk): Outfit {
  const f = (k: number) => fact(who, 40 + k * 1.37), o: Outfit = {};
  const { build, elder, top } = ask, woman = build === 'f';
  if (ask.sport) {
    o.legs = ask.shorts || f(1) < 0.5 ? 'shorts' : 'trousers';
    o.trousers = oneOf([0x1f2126, 0x2a2f3d, 0x1f2a44, 0x55604a], f(2));
    o.legPrint = ['sideStripe', oneOf([top, 0xeeebe2, 0xeeebe2], f(3))];
    o.cut = f(4) < (woman ? 0.5 : 0.25) ? 'tank' : f(4) < 0.85 ? 'tee' : 'hoodie';
    o.topPrint = [o.cut === 'hoodie' ? 'zip' : oneOf(['plain', 'raglan', 'chestBand', 'plain', 'bars'] as const, f(5)), against(top, f(6))];
    o.shoes = oneOf(SHOES, f(7));
    return o;
  }

  // Legs.
  const l = f(1);
  if (ask.shorts) o.legs = 'shorts';
  else if (woman && l < 0.3) o.legs = l < 0.1 || (elder && l < 0.2) ? 'long skirt' : 'skirt';
  else if (l > (elder ? 0.93 : woman ? 0.84 : 0.72)) o.legs = 'shorts';
  else o.legs = 'trousers';
  const skirt = o.legs === 'skirt' || o.legs === 'long skirt', dress = skirt && f(2) < 0.55;
  if (!ask.shorts) {
    if (!skirt && f(3) < (elder ? 0.25 : 0.55)) { o.trousers = oneOf(DENIMS, f(4)); o.legPrint = ['denim', 0xffffff]; }
    else { o.trousers = skirt ? oneOf([...CLOTH, 0x4a6384, 0x6b5a48], f(4)) : oneOf(NEUTRALS, f(4)); o.legPrint = skirt ? (f(5) < 0.35 ? ['flowers', against(o.trousers, f(6))] : ['pleats', 0]) : ['chinos', 0]; }
  }

  // Top.
  const t = f(7);
  o.cut = ask.sleeves === 'long' ? 'long' : ask.sleeves === 'short' ? 'tee'
    : t < (elder ? 0.03 : woman ? 0.18 : 0.06) ? 'tank' : t < 0.62 ? 'tee' : t < (elder ? 0.97 : 0.86) ? 'long' : 'hoodie';
  if (dress && o.cut === 'hoodie') o.cut = 'tee';
  const second = against(top, f(8)), p = f(9);
  const choice: Print = dress ? oneOf(['flowers', 'plain', 'dots', 'breton', 'flowers', 'plain'] as const, p)
    : o.cut === 'hoodie' ? oneOf(['zip', 'zip', 'open', 'plain', 'sun'] as const, p)
    : o.cut === 'long' ? oneOf(elder ? ['gingham', 'pinstripe', 'plain', 'plain', 'open', 'flowers'] as const : ['breton', 'flannel', 'open', 'plain', 'pinstripe', 'plain', 'raglan', 'open'] as const, p)
    : o.cut === 'tank' ? oneOf(['plain', 'breton', 'plain', 'flowers', 'sun'] as const, p)
    : oneOf(elder ? ['gingham', 'pinstripe', 'plain', 'plain', 'flowers', 'plain'] as const : ['breton', 'sun', 'bars', 'plain', 'hoops', 'plain', 'chestBand', 'raglan', 'plain', 'gingham', 'dots'] as const, p);
  // Flowers are mostly for women here, and a man's Hawaiian shirt is a rarer sight.
  const print: Print = choice === 'flowers' && !woman && f(10) < 0.6 ? 'plain' : choice;
  o.topPrint = [print, second];
  if (dress) { o.trousers = top; o.legPrint = [print === 'plain' ? 'pleats' : print, second]; }

  o.shoes = oneOf(SHOES, f(11));
  // On the head, and on the back.
  const h = f(12);
  if (woman && !ask.hat && ask.deep && h > 0.8) { o.hat = 'scarf'; o.hatColor = oneOf(CLOTH, f(13)); if (o.cut !== 'hoodie') o.cut = 'long'; if (o.legs !== 'trousers') o.legs = 'long skirt'; }
  else if (ask.about && !ask.hat && h < 0.17) { o.hat = h < (woman ? 0.05 : 0.11) ? 'cap' : 'straw'; o.hatColor = o.hat === 'straw' ? 0xd8bf8a : oneOf(CLOTH, f(13)); }
  const b = f(14);
  if (ask.about && b < 0.34) { o.pack = b < 0.18 ? 'back' : 'cross'; o.packColor = oneOf(PACKS, f(15)); }
  return o;
}
