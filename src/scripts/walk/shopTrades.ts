/*
  What the generated ground floors sell (no three.js here, so tests can load it).
  A bay's trade and sign travel to the shaders in its instance matrix: `encode` stretches one
  thin axis by a few percent and the shader reads the number back, so every shop front in a
  district shares one draw call. All names are made up or plain trade words.
*/
export const TRADES = [
  'bakery', 'fruit', 'books', 'clothes', 'bar', 'hair',
  'pharmacy', 'hardware', 'fish', 'flowers', 'pets', 'grocery',
] as const;
export type Trade = (typeof TRADES)[number];

export interface ShopSign { title: string; bg: string; fg: string; serif?: boolean }

/** Three signs per trade, in TRADES order. */
export const SHOP_SIGNS: Record<Trade, [ShopSign, ShopSign, ShopSign]> = {
  bakery: [
    { title: 'Pa amb Potes', bg: '#6b3f22', fg: '#f6e3bd', serif: true },
    { title: 'Forn Mitja Molla', bg: '#f1dfbb', fg: '#6a3517' },
    { title: 'La Crosta Tova', bg: '#a8432c', fg: '#fff3de', serif: true },
  ],
  fruit: [
    { title: 'La Pera Llimonera', bg: '#2f6b3c', fg: '#f4f0c8' },
    { title: 'Cal Pebrot Content', bg: '#f3efe0', fg: '#2c6a35', serif: true },
    { title: 'Tomàquets i Cia', bg: '#b8372b', fg: '#fff5e6' },
  ],
  books: [
    { title: 'Llibres i Lladrucs', bg: '#1f3350', fg: '#efe3c4', serif: true },
    { title: 'El Lloro Lector', bg: '#efe8d6', fg: '#24324a', serif: true },
    { title: 'Paper Mullat', bg: '#7a2f3c', fg: '#f6ead6', serif: true },
  ],
  clothes: [
    { title: 'Fil per Randa', bg: '#f5f2ec', fg: '#23232a' },
    { title: 'Roba Mal Plegada', bg: '#24242c', fg: '#f3eee4', serif: true },
    { title: 'Mitjons Solitaris', bg: '#c9596f', fg: '#fff6ef' },
  ],
  bar: [
    { title: 'Bar Got Mig Ple', bg: '#8c2a22', fg: '#ffe9bf' },
    { title: "L'Oliva Rodona", bg: '#3f4a27', fg: '#f3e9c4', serif: true },
    { title: 'Bar Cadira Coixa', bg: '#17324a', fg: '#ffd98a' },
  ],
  hair: [
    { title: 'Cabells Esverats', bg: '#e9e4f0', fg: '#4b2f63' },
    { title: 'Serrells Torts', bg: '#1d1d22', fg: '#f2c6cf' },
    { title: 'Pèl i Mig', bg: '#2d7f86', fg: '#f2faf7' },
  ],
  pharmacy: [
    { title: 'Farmàcia', bg: '#f4f7f3', fg: '#1f7d45' },
    { title: 'Farmàcia', bg: '#1f7d45', fg: '#f4f7f3' },
    { title: 'Farmàcia', bg: '#dfe9e2', fg: '#17583a', serif: true },
  ],
  hardware: [
    { title: 'El Cargol Sobrer', bg: '#d99a1f', fg: '#26221c' },
    { title: 'Claus i Panys', bg: '#33383f', fg: '#f0b73a' },
    { title: 'Quatre Claus Tortes', bg: '#eee6d3', fg: '#8a3a1c' },
  ],
  fish: [
    { title: 'La Sardina Dreta', bg: '#1d5480', fg: '#eef6f8' },
    { title: 'Peix que Neda', bg: '#e8f1f3', fg: '#1b4b72' },
    { title: 'Cal Verat', bg: '#167d86', fg: '#f3faf5', serif: true },
  ],
  flowers: [
    { title: 'La Flor Despentinada', bg: '#efe9dc', fg: '#8a3560', serif: true },
    { title: 'Tests i Pètals', bg: '#3b5b3a', fg: '#f6dfe4', serif: true },
    { title: 'Cactus Amables', bg: '#d5785a', fg: '#fff4e3' },
  ],
  pets: [
    { title: 'Os i Pilota', bg: '#e8a63a', fg: '#2a2430' },
    { title: 'Bigotis i Cues', bg: '#29424f', fg: '#f5dfae' },
    { title: 'Corretges Curtes', bg: '#c3422f', fg: '#fff2dc' },
  ],
  grocery: [
    { title: 'Queviures Cal Pot', bg: '#f2e6c6', fg: '#7a2b1e', serif: true },
    { title: 'El Rebost Ple', bg: '#5c3a24', fg: '#f4e2bd', serif: true },
    { title: 'Llaunes i Pots', bg: '#2a5d8f', fg: '#fff3d3' },
  ],
};
/** Paper notices taped to closed shutters, in the atlas after the shop signs. */
export const NOTICES: ShopSign[] = [
  { title: 'ES LLOGA', bg: '#e8702a', fg: '#fff8ea' },
  { title: 'Tornem al setembre', bg: '#f6f3ea', fg: '#2a3350' },
];
export const SIGN_LIST: ShopSign[] = [...TRADES.flatMap((t) => SHOP_SIGNS[t]), ...NOTICES];
export const signIndex = (trade: number, variant: number) => trade * 3 + variant;

const STEP = 64;
/** Stretch for a whole number; the shader's `facDecode` (shopfronts.ts) is `decode` in GLSL. */
export const encode = (k: number) => 1 + k / STEP;
export const decode = (scale: number) => Math.round((scale - 1) * STEP);

/** A steady 0..1 value for a spot, separate from the level's random stream. */
export function spotHash(x: number, z: number, salt = 0) {
  const v = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453;
  return v - Math.floor(v);
}
/**
  Trade of a face's `bay`: steps of 5 through 12 trades, so 12 bays in a row all differ. A trade
  in `taken` (a hand-placed shop on the block) is swapped for the one 6 on, never a neighbor's.
*/
export const tradeAt = (seed: number, bay: number, taken: Trade[] = []) => {
  const t = (Math.floor(seed * TRADES.length) + bay * 5) % TRADES.length;
  return taken.includes(TRADES[t]) ? (t + 6) % TRADES.length : t;
};
