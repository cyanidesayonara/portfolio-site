/*
  The small graffiti for walls and roller shutters: throw-ups, rolled block letters, chrome, tags
  written by hand, stencils, characters, posters, stickers, tiles and a few pets. All made up for this town.
  streetArt.ts puts them in one atlas; the picture number is a place in PIECE_ART.
*/
import { TAU, blob, curve, disc, fish, oval, poly, type G } from './artKit';

/** Fat outlined letters, each one tilted and overlapping the last. */
const throwUp = (text: string, fill: string, shade: string, line: string, glow: string) => (g: G) => {
  const n = text.length, step = Math.min(112, 392 / n), size = Math.min(190, step * 1.95);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = `900 ${size}px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', 'Arial Black', sans-serif`;
  const each = (f: (ch: string, i: number) => void) => [...text].forEach((ch, i) => {
    g.save(); g.translate(256 + (i - (n - 1) / 2) * step, 130 + (i % 2 ? 9 : -9)); g.rotate((i % 2 ? 1 : -1) * 0.09 + (i - n / 2) * 0.02); g.scale(1.12, 1); f(ch, i); g.restore();
  });
  each((c) => { g.strokeStyle = glow; g.lineWidth = 46; g.strokeText(c, 0, 0); });
  g.fillStyle = line; // drips
  for (let i = 0; i < n; i++) { const x = 256 + (i - (n - 1) / 2) * step - 6, y0 = 130 + size * 0.3, l = 24 + ((i * 37) % 28); g.fillRect(x, y0, 4.5, l); disc(g, x + 2.2, y0 + l, 3.6); }
  each((c) => { g.strokeStyle = line; g.lineWidth = 27; g.strokeText(c, 9, 10); g.strokeText(c, 0, 0); });
  each((c) => {
    g.strokeStyle = fill; g.lineWidth = 11; g.strokeText(c, 0, 0);
    const v = g.createLinearGradient(0, -size * 0.4, 0, size * 0.4); v.addColorStop(0.25, fill); v.addColorStop(0.9, shade);
    g.fillStyle = v; g.fillText(c, 0, 0);
  });
  each((_, i) => { oval(g, -size * 0.2, -size * 0.27, size * 0.05, size * 0.028, -0.5, '#fff'); if (i % 2) disc(g, -size * 0.09, -size * 0.33, size * 0.018, '#fff'); });
};
const paw = (g: G, x: number, y: number, s: number, a: number) => {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  oval(g, 0, 10, 19, 15); for (const [px, py] of [[-22, -8], [-8, -21], [8, -21], [22, -8]]) oval(g, px, py, 7, 9);
  g.restore();
};
const sprayed = (c: string, d: string, w = 9) => (g: G) => { g.globalAlpha = 0.22; curve(g, w * 2.4, c, d); g.globalAlpha = 1; curve(g, w, c, d); };

/** A hand's letters as pen strokes: [width, path], on a baseline at y 0 with capitals 90 tall. */
const HAND: Record<string, [number, string]> = {
  a: [46, 'M38 -38 C30 -54 4 -50 4 -24 C4 2 30 4 38 -20 M38 -48 L38 -6 Q40 2 48 -2'],
  d: [46, 'M38 -30 C30 -52 4 -46 4 -22 C4 4 32 2 38 -20 M40 -95 L38 -6 Q40 2 48 -2'],
  e: [42, 'M6 -26 C26 -24 40 -34 32 -46 C22 -56 4 -42 4 -22 C4 4 28 4 42 -8'],
  f: [34, 'M36 -88 C20 -100 14 -84 14 -60 L12 4 M0 -50 L32 -52'],
  h: [46, 'M8 -95 L6 0 M6 -28 C14 -52 36 -56 36 -30 L36 -6 Q38 2 46 -2'],
  i: [22, 'M10 -48 L9 -6 Q11 2 18 -2 M11 -70 l1 1'],
  l: [22, 'M12 -95 L9 -8 Q11 2 20 -2'],
  m: [66, 'M6 -48 L6 0 M6 -30 C14 -54 32 -54 32 -28 L32 0 M32 -30 C40 -54 58 -54 58 -28 L58 -4 Q60 2 66 -2'],
  n: [46, 'M6 -48 L6 0 M6 -28 C14 -52 36 -56 36 -30 L36 -6 Q38 2 46 -2'],
  o: [48, 'M24 -50 C-2 -50 0 2 22 2 C46 2 46 -50 24 -50 Q36 -40 50 -46'],
  r: [36, 'M6 -48 L6 0 M6 -26 C10 -46 22 -54 34 -46'],
  s: [40, 'M34 -44 C22 -56 4 -48 8 -34 C12 -24 34 -26 32 -12 C30 4 10 4 2 -6'],
  t: [32, 'M14 -78 L12 -10 Q14 4 28 -2 M0 -50 L30 -52'],
  u: [46, 'M6 -48 L6 -18 C6 6 32 4 36 -18 M37 -48 L36 -6 Q38 2 46 -2'],
  v: [42, 'M4 -48 L20 0 L38 -50'],
  w: [62, 'M4 -48 L16 0 L30 -36 L44 0 L58 -50'],
  T: [50, 'M0 -86 L62 -92 M34 -90 L30 0'],
  M: [84, 'M4 0 L10 -90 L38 -28 L68 -92 L74 0'],
  ' ': [30, ''],
};
/** A word written by hand with one can or marker, `s` in size, leaning and bouncing a little. */
const tag = (text: string, c: string, o: { s?: number; w?: number; lean?: number; tilt?: number; y?: number; spray?: boolean; under?: string } = {}) => (g: G) => {
  const { s = 1.5, w = 7, lean = -0.18, tilt = -0.05, y = 160, spray = true, under } = o;
  const wide = [...text].reduce((n, ch) => n + HAND[ch][0] + 6, 0);
  g.save(); g.translate(256, y); g.rotate(tilt); g.transform(1, 0, lean, 1, 0, 0); g.scale(s, s); g.translate(-wide / 2, 0);
  for (const [halo, a] of (spray ? [[2.6, 0.2], [1, 1]] : [[1, 1]])) {
    g.save(); g.globalAlpha = a;
    [...text].forEach((ch, i) => { g.save(); g.translate(0, ((i * 5) % 7) - 3); if (HAND[ch][1]) curve(g, (w * halo) / s, c, HAND[ch][1]); g.restore(); g.translate(HAND[ch][0] + 6, 0); });
    g.restore();
  }
  if (under) curve(g, w / s, c, under);
  g.restore();
};
const FAT = "'Bricolage Grotesque Variable', 'Bricolage Grotesque', 'Arial Black', sans-serif";
/** Tall square letters rolled on in two colors, the second as a thick shadow to one side. */
const roller = (text: string, front: string, back: string) => (g: G) => {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 176px ${FAT}`; g.lineJoin = 'round';
  g.save(); g.translate(256, 136); g.scale(1, 1.3);
  for (let i = 16; i > 0; i -= 2) { g.fillStyle = back; g.fillText(text, i, i * 0.7, 440); }
  g.strokeStyle = back; g.lineWidth = 9; g.strokeText(text, 0, 0, 440); g.fillStyle = front; g.fillText(text, 0, 0, 440); g.restore();
};
/** Silver letters with a black outline and a hard shine across them. */
const chrome = (text: string) => (g: G) => {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = `italic 900 190px ${FAT}`;
  g.strokeStyle = '#0f1116'; g.lineWidth = 34; g.strokeText(text, 262, 138, 430); g.strokeText(text, 256, 128, 430);
  const v = g.createLinearGradient(0, 60, 0, 196); for (const [t, c] of [[0, '#f4f7fa'], [0.45, '#aeb8c2'], [0.5, '#59636e'], [0.56, '#dfe6ec'], [1, '#8d98a4']] as const) v.addColorStop(t, c);
  g.fillStyle = v; g.fillText(text, 256, 128, 430);
};
/** Bubble letters in outline only, done in ten seconds. */
const hollow = (text: string, c: string) => (g: G) => {
  const step = 400 / text.length; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = `900 176px ${FAT}`;
  [...text].forEach((ch, i) => { g.save(); g.translate(256 + (i - (text.length - 1) / 2) * step, 128 + (i % 2 ? 12 : -8)); g.rotate((i % 2 ? 1 : -1) * 0.12); g.scale(1.15, 1); g.strokeStyle = c; g.lineWidth = 32; g.strokeText(ch, 0, 0); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 18; g.strokeText(ch, 0, 0); g.fillText(ch, 0, 0); g.restore(); });
};
/** Letters built from splinters with arrows flying off, hard to read on purpose. */
const splinters = (g: G) => {
  const bars: [number, number, number, number, number][] = [[70, 200, 120, 40, 34], [120, 40, 168, 196, 32], [92, 142, 176, 120, 22], [196, 204, 214, 48, 34], [214, 52, 286, 86, 28], [286, 86, 220, 126, 26], [230, 122, 304, 204, 30], [318, 46, 352, 196, 34], [352, 196, 408, 46, 32], [398, 60, 452, 118, 24]];
  const run = (w: number, c: string | CanvasGradient, dx = 0, dy = 0) => { g.strokeStyle = c; g.lineCap = 'butt'; g.lineJoin = 'miter'; for (const [x0, y0, x1, y1, t] of bars) { g.lineWidth = t + w; g.beginPath(); g.moveTo(x0 + dx, y0 + dy); g.lineTo(x1 + dx, y1 + dy); g.stroke(); } };
  const arrow = (x: number, y: number, a: number, s: number, c: string) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 0.6, -s * 0.8); g.lineTo(-s * 0.2, 0); g.lineTo(-s * 0.6, s * 0.8); g.fill(); g.restore(); };
  const tips: [number, number, number][] = [[462, 130, 0.8], [58, 214, 2.4], [312, 216, 0.9], [416, 32, -1.1]];
  run(16, '#121520', 8, 9); run(14, '#121520'); for (const [x, y, a] of tips) arrow(x, y, a, 36, '#121520');
  const v = g.createLinearGradient(0, 50, 0, 205); v.addColorStop(0, '#ffd23e'); v.addColorStop(0.5, '#ff6a3d'); v.addColorStop(1, '#e0317c');
  run(0, v); for (const [x, y, a] of tips) arrow(x, y, a, 25, '#ff6a3d');
  run(-26, 'rgba(255,255,255,0.75)', -5, -4);
};
/**
  Pieces on a 512 x 256 canvas with a clear background. The first PIECES (sideWalls.ts) turn up all over
  town; the rest are Easter eggs with one wall each.
*/
export const PIECE_ART: ((g: G) => void)[] = [
  throwUp('BDN', '#5fe0d4', '#1b7fb4', '#0d1c3a', '#f4f0de'),
  throwUp('BUP!', '#f4f1e6', '#a9c3d6', '#14181f', '#e0453a'),
  throwUp('SALT', '#c6ee5a', '#2f9d58', '#10251f', '#f0f3da'),
  throwUp('GUAU', '#c9a2ff', '#6a3fc0', '#1a1030', '#f3ecff'),
  // Two characters: a hungry blob and a nervous bone.
  (g) => {
    blob(g, [[120, 236], [96, 130], [150, 40], [256, 26], [352, 46], [404, 136], [386, 236]], '#12151c');
    blob(g, [[130, 230], [110, 134], [158, 54], [256, 40], [344, 58], [390, 138], [374, 230]], '#ff7a4d');
    for (const x of [206, 298]) { oval(g, x, 108, 31, 36, 0, '#12151c'); oval(g, x, 108, 25, 30, 0, '#fff'); disc(g, x + 9, 116, 11, '#12151c'); }
    blob(g, [[176, 160], [256, 176], [336, 160], [312, 220], [256, 230], [200, 220]], '#12151c');
    g.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(196 + i * 25, 168); g.lineTo(220 + i * 25, 168); g.lineTo(208 + i * 25, 186); g.fill(); }
  },
  (g) => {
    const bone = (c: string, r: number) => { g.fillStyle = c; for (const [x, y] of [[142, 96], [142, 158], [370, 96], [370, 158]]) disc(g, x, y, 38 + r); g.fillRect(142, 96 - r, 228, 62 + r * 2); };
    bone('#1b2230', 9); bone('#f7f0dc', 0);
    for (const x of [226, 286]) { disc(g, x, 116, 15, '#1b2230'); disc(g, x + 4, 111, 5, '#fff'); }
    curve(g, 6, '#1b2230', 'M236 150 q10 -10 20 0 q10 10 20 0');
    oval(g, 326, 92, 6, 11, 0.2, '#4fb4e0');
  },
  // A stencil of paw prints.
  (g) => { g.fillStyle = '#1a1c22'; for (let i = 0; i < 6; i++) paw(g, 56 + i * 80, 128 + (i % 2 ? 40 : -34), 1.15, 1.35); },
  // Pasted posters.
  (g) => {
    const sheet = (x: number, a: number, bg: string, f: () => void) => { g.save(); g.translate(x, 128); g.rotate(a); g.fillStyle = bg; g.fillRect(-72, -102, 144, 204); f(); g.restore(); };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const t = (s: string, y: number, px: number, c: string) => { g.fillStyle = c; g.font = `800 ${px}px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', sans-serif`; g.fillText(s, 0, y, 128); };
    sheet(96, -0.05, '#f6f1e2', () => { t('PERDUDA', -76, 27, '#c3262b'); disc(g, 0, -4, 40, '#e3e04a'); curve(g, 5, '#fbfbe8', 'M-36 -20 Q0 0 -30 26 M36 -26 Q8 -4 34 22'); t('pilota groga', 58, 20, '#23262e'); t('molt estimada', 80, 16, '#23262e'); });
    sheet(256, 0.03, '#f2b134', () => { t('CONCERT', -74, 27, '#1d2340'); t('de lladrucs', -50, 20, '#1d2340'); g.fillStyle = '#1d2340'; paw(g, 0, 12, 1.7, 0); t('a la platja', 78, 20, '#1d2340'); });
    sheet(414, -0.02, '#2b7d82', () => { t('MENYS', -56, 38, '#f6f1e2'); t('PRESSA', -18, 34, '#f6f1e2'); t('MÉS', 24, 38, '#f7c948'); t('PASSEIG', 60, 32, '#f7c948'); });
  },
  // Hearts and a flower.
  (g) => {
    const heart = (x: number, y: number, s: number, c: string) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.moveTo(0, 42); g.bezierCurveTo(-72, -8, -38, -56, 0, -22); g.bezierCurveTo(38, -56, 72, -8, 0, 42); g.fill(); g.restore(); };
    heart(140, 130, 1.7, '#f6efe0'); heart(140, 130, 1.45, '#e0314a'); heart(262, 92, 0.8, '#e0314a'); heart(330, 168, 1.1, '#f08aa0');
    for (let i = 0; i < 7; i++) oval(g, 432 + Math.cos(i * TAU / 7) * 32, 112 + Math.sin(i * TAU / 7) * 32, 21, 15, i * TAU / 7, '#f7c23c');
    disc(g, 432, 112, 17, '#8a3a1c'); curve(g, 8, '#2f7a4c', 'M432 146 C428 180 440 206 434 238 M434 206 q26 -22 38 -14');
  },
  // Tags: quick loops with one can.
  sprayed('#2456a8', 'M96 176 L92 80 C170 66 160 118 100 124 C184 118 172 186 96 176 M214 80 L208 180 C290 184 296 82 214 80 M320 182 L326 78 L390 178 L398 74 M424 180 l1 1'),
  // A wave of paint: three rough bands.
  (g) => { (['#e8573f', '#f4b73f', '#1f8a8c'] as const).forEach((c, i) => curve(g, 27, c, `M30 ${92 + i * 34} C110 ${20 + i * 34} 160 ${20 + i * 34} 230 ${92 + i * 34} S380 ${164 + i * 34} 480 ${84 + i * 34}`)); },
  roller('MAR', '#f3ead2', '#1f6f86'),
  splinters,
  chrome('NIT'),
  hollow('ONA', '#14171d'),
  tag('onada', '#1d4fa3', { s: 1.4, w: 10, under: 'M0 22 q30 -14 60 0 t60 0 t60 0 t60 0' }),
  tag('vent', '#17191e', { s: 1.55, w: 8, lean: -0.35, tilt: -0.12, under: 'M-10 18 L210 6 L190 -4' }),
  tag('sorra', '#d8661c', { s: 1.6, w: 13, lean: 0 }),
  tag('no res', '#7a2f8f', { s: 1.45, w: 6, tilt: 0.05, spray: false }),
  // Stencils in one or two colors.
  (g) => {
    g.fillStyle = '#b3282d'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [s, y, px] of [['PROHIBIT', 62, 70], ['TENIR', 128, 64], ['PRESSA', 194, 78]] as const) { g.font = `900 ${px}px ${FAT}`; g.fillText(s, 256, y, 380); }
    g.globalCompositeOperation = 'destination-out'; for (const x of [150, 214, 300, 366]) g.fillRect(x, 20, 5, 214); // the bridges that hold a stencil together
  },
  (g) => { // A gull making off with a fish.
    blob(g, [[96, 60], [170, 74], [236, 118], [276, 112], [330, 60], [430, 34], [372, 92], [326, 142], [356, 158], [322, 172], [268, 178], [204, 160], [160, 112]], '#1a1c22');
    disc(g, 334, 150, 15, '#1a1c22'); disc(g, 338, 147, 3.5, '#f4f1e6'); blob(g, [[346, 146], [384, 158], [346, 164]], '#f0a02c');
    g.save(); g.translate(394, 182); g.rotate(1.2); fish(g, 0, 0, 0.8, 1, '#5b86a0', '#1a1c22'); g.restore();
  },
  (g) => { // A bicycle with a sail.
    for (const x of [166, 346]) { g.strokeStyle = '#20487a'; g.lineWidth = 9; g.beginPath(); g.arc(x, 178, 50, 0, TAU); g.stroke(); disc(g, x, 178, 7, '#20487a'); }
    curve(g, 9, '#20487a', 'M166 178 L222 108 L312 108 L262 178 Z M222 108 L262 178 M346 178 L306 88 L336 82 M206 98 L236 98');
    poly(g, [[264, 10], [352, 80], [264, 80]], '#e0453a'); poly(g, [[250, 26], [250, 80], [196, 80]], '#e0453a'); curve(g, 6, '#20487a', 'M258 10 L258 108');
  },
  // Characters: an octopus painting, and a moon that cannot keep awake.
  (g) => {
    const O = '#8a3fb0', L = '#1b1226';
    for (const [c, w] of [[L, 38], [O, 24]] as const) for (const d of ['M210 160 C150 170 120 230 70 200', 'M232 176 C210 220 180 236 150 236', 'M262 180 C270 226 300 240 330 234', 'M292 168 C350 200 380 236 430 206', 'M300 146 C370 150 390 110 420 70']) curve(g, w, c, d);
    oval(g, 252, 100, 78, 74, 0, L); oval(g, 252, 100, 69, 65, 0, O);
    for (const x of [226, 280]) { disc(g, x, 108, 18, '#fff'); disc(g, x + 6, 110, 8, L); } curve(g, 6, L, 'M236 142 q18 14 34 0');
    g.save(); g.translate(426, 54); g.rotate(0.3); g.fillStyle = L; g.fillRect(-17, -34, 34, 62); g.fillStyle = '#3fc1b0'; g.fillRect(-12, -22, 24, 45); g.fillStyle = '#f4f1e6'; g.fillRect(-7, -33, 14, 9); g.restore();
    for (const [x, y, r] of [[470, 30, 9], [484, 52, 6], [462, 14, 5], [492, 22, 4]]) disc(g, x, y, r, '#3fc1b0');
  },
  (g) => {
    disc(g, 256, 128, 112, '#1c2750'); disc(g, 256, 128, 102, '#f6d56a'); g.save(); g.beginPath(); g.arc(256, 128, 102, 0, TAU); g.clip(); disc(g, 316, 96, 104, '#24346b'); g.restore();
    curve(g, 6, '#1c2750', 'M184 126 q13 11 26 2 M196 166 q12 10 22 -2'); disc(g, 192, 150, 9, '#ee9a6a');
    for (const [x, y, s] of [[320, 84, 1], [292, 150, 0.6], [344, 140, 0.7]]) curve(g, 5, '#f6d56a', `M${x - 11 * s} ${y} h${22 * s} M${x} ${y - 11 * s} v${22 * s}`);
  },
  // A face in a single line.
  (g) => curve(g, 7, '#1a1c22', 'M60 214 C120 190 150 220 168 180 C176 150 146 130 150 96 C156 40 250 14 306 52 C346 80 330 112 344 132 C356 150 372 154 360 166 C350 174 344 168 346 180 C350 200 340 214 312 210 C286 206 290 232 330 236 C380 240 430 220 470 230 M286 108 C300 96 318 100 322 110 C310 118 296 118 286 108 M274 84 C290 72 312 74 326 84 M330 184 C318 188 306 186 300 182'),
  // Little tiles set in the wall: a sailing boat.
  (g) => {
    const row = ['..........w.....', '.........wwr....', '........www.r...', '.......wwww.rr..', '......wwwww.rrr.', '.....wwwwww.rrrr', '............b...', '...bbbbbbbbbbbbb', '....ybybybybybb.', 'ssassssassssasss', 'assssassssassssa'];
    const C: Record<string, string> = { w: '#f4efe0', r: '#e0453a', b: '#22395f', y: '#f2b83a', s: '#2f8fa8', a: '#8fd3d6' };
    row.forEach((r, y) => [...r].forEach((ch, x) => { if (C[ch]) { g.fillStyle = C[ch]; g.fillRect(92 + x * 20.5, 14 + y * 20.5, 18.5, 18.5); } }));
  },
  // Stickers, overlapping.
  (g) => {
    const st = (x: number, y: number, a: number, w: number, h: number, bg: string, f: () => void, r = 8) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#f6f3ea'; g.beginPath(); g.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, r + 3); g.fill(); g.fillStyle = bg; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.fill(); f(); g.restore(); };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const t = (s: string, y: number, px: number, c: string) => { g.fillStyle = c; g.font = `800 ${px}px ${FAT}`; g.fillText(s, 0, y); };
    st(156, 92, -0.1, 130, 86, '#2f6fc0', () => { t('HOLA, EM DIC', -28, 15, '#fff'); g.fillStyle = '#fff'; g.fillRect(-60, -14, 120, 50); curve(g, 4, '#15171c', 'M-44 16 q10 -26 20 0 t20 0 t20 0 t20 -8'); });
    st(292, 84, 0.12, 84, 84, '#f2c53c', () => { disc(g, 0, 0, 28, '#15171c'); disc(g, 0, 0, 20, '#f2c53c'); disc(g, -8, -5, 4, '#15171c'); disc(g, 8, -5, 4, '#15171c'); curve(g, 4, '#15171c', 'M-10 8 q10 8 20 0'); }, 42);
    st(238, 176, 0.05, 150, 48, '#d23b4b', () => t('MÉS OMBRA', 1, 24, '#fff'));
    st(384, 150, -0.2, 78, 104, '#2f9d74', () => { curve(g, 6, '#f6f3ea', 'M0 40 V-6'); for (const a of [-2.6, -2, -1.57, -1.1, -0.5]) curve(g, 7, '#f6f3ea', `M0 -6 Q${Math.cos(a) * 20} ${-14 + Math.sin(a) * 20} ${Math.cos(a) * 32} ${-2 + Math.sin(a) * 22}`); });
    st(112, 186, 0.22, 62, 62, '#15171c', () => { g.fillStyle = '#f6f3ea'; paw(g, 0, 0, 0.8, 0); });
  },
  // Painted out in a gray that does not match, and tagged again.
  (g) => {
    g.fillStyle = '#b9b6ae'; g.fillRect(34, 48, 430, 158); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#c2bfb7' : '#b1aea6'; g.fillRect(30 + i * 48, 42 + ((i * 13) % 17), 47, 158 + ((i * 7) % 19)); }
    tag('soroll', '#c22f6e', { s: 1.25, w: 9, y: 162, tilt: -0.08 })(g);
  },
  // Easter eggs, one wall each (EGGS in sideWalls.ts): two signatures, then pets.
  tag('Tofu was here', '#b3246a', { s: 0.76, w: 6, y: 150 }),
  tag('Millie was here', '#17191e', { s: 0.67, w: 6, y: 150, tilt: 0.03 }),
  (g) => { // Millie, nose up, with her red leash going its own way.
    curve(g, 10, '#c8202c', 'M214 196 C150 250 110 180 60 206 C20 224 40 150 90 168');
    blob(g, [[188, 256], [196, 190], [222, 150], [232, 92], [268, 52], [312, 50], [336, 66], [396, 80], [416, 96], [404, 114], [352, 122], [322, 134], [312, 168], [330, 256]], '#17181f');
    blob(g, [[268, 60], [240, 58], [210, 92], [208, 138], [232, 146], [258, 118], [280, 84]], '#343847');
    blob(g, [[352, 108], [404, 104], [398, 116], [352, 122]], '#8d8f98');
    disc(g, 410, 94, 9, '#05060a'); disc(g, 330, 82, 9, '#e8b04a'); disc(g, 332, 82, 4.5, '#05060a');
    curve(g, 14, '#c8202c', 'M222 150 C250 178 284 180 314 162'); disc(g, 268, 186, 9, '#f3c74b');
  },
  (g) => { // Tofu, all eyes.
    blob(g, [[152, 130], [150, 26], [172, 28], [222, 68], [290, 68], [340, 28], [362, 26], [360, 130], [350, 196], [304, 236], [208, 236], [162, 196]], '#2a1a24');
    blob(g, [[160, 130], [158, 36], [174, 38], [222, 78], [290, 78], [338, 38], [354, 36], [352, 130], [342, 192], [300, 228], [212, 228], [170, 192]], '#f7f2ea');
    blob(g, [[160, 130], [158, 36], [174, 38], [222, 78], [214, 126], [182, 146]], '#8a8380'); blob(g, [[302, 76], [338, 38], [354, 36], [352, 130], [326, 124]], '#e0b48c');
    for (const x of [214, 298]) { oval(g, x, 142, 25, 23, 0, '#23201f'); oval(g, x, 142, 21, 19, 0, '#b4bb58'); oval(g, x, 142, 8, 17, 0, '#111'); disc(g, x + 5, 135, 4, '#fff'); }
    blob(g, [[246, 172], [266, 172], [256, 184]], '#e58f92'); curve(g, 3.5, '#5a4a48', 'M256 182 C254 196 238 198 232 190 M256 182 C258 196 274 198 280 190');
    curve(g, 3, '#2a1a24', 'M190 176 L108 164 M190 184 L112 192 M322 176 L404 164 M322 184 L400 192');
  },
  (g) => { // A greyhound at full stretch.
    blob(g, [[104, 118], [160, 92], [226, 100], [284, 84], [326, 82], [364, 54], [396, 50], [446, 72], [440, 82], [394, 86], [366, 110], [330, 136], [280, 138], [220, 124], [170, 142], [126, 140]], '#6d5b86');
    blob(g, [[372, 54], [346, 44], [330, 56], [352, 68]], '#4b3d63'); disc(g, 398, 64, 4.5, '#15121c'); disc(g, 446, 76, 5, '#15121c');
    curve(g, 12, '#6d5b86', 'M322 128 C370 140 400 150 446 142 M300 132 C340 166 380 176 418 178 M132 132 C110 160 80 170 40 160 M156 136 C140 176 110 196 66 198');
    curve(g, 7, '#6d5b86', 'M108 120 C80 110 60 84 34 88'); curve(g, 9, '#e8573f', 'M350 96 Q362 104 372 98');
    curve(g, 5, '#1f8a8c', 'M20 222 h90 M150 222 h60 M250 222 h140 M430 222 h50');
  },
  (g) => { // A corgi, from behind, on the way to somewhere better.
    blob(g, [[174, 190], [168, 116], [206, 78], [256, 70], [306, 78], [344, 116], [338, 190], [300, 214], [212, 214]], '#d98a3d');
    blob(g, [[204, 186], [212, 140], [256, 128], [300, 140], [308, 186], [286, 212], [226, 212]], '#f6eede'); disc(g, 256, 128, 14, '#f6eede');
    for (const x of [212, 300]) { g.fillStyle = '#f6eede'; g.beginPath(); g.roundRect(x - 17, 192, 34, 46, 12); g.fill(); curve(g, 3, '#8a5a2a', `M${x - 5} 226 v10 M${x + 5} 226 v10`); }
    blob(g, [[214, 84], [198, 18], [212, 16], [246, 62]], '#d98a3d'); blob(g, [[298, 84], [314, 18], [300, 16], [266, 62]], '#d98a3d');
    curve(g, 5, '#2a5aa8', 'M380 80 q14 -14 0 -28 M398 90 q24 -24 0 -48 M416 100 q34 -34 0 -68');
  },
  (g) => { // A ginger cat asleep, in a loaf.
    blob(g, [[118, 214], [112, 150], [160, 106], [236, 92], [316, 98], [384, 134], [398, 214], [256, 226]], '#e08a3a');
    blob(g, [[128, 176], [126, 118], [142, 104], [166, 122], [196, 122], [220, 104], [236, 118], [234, 176], [204, 204], [158, 204]], '#e99a4c');
    curve(g, 8, '#b65f1e', 'M270 100 q-6 26 4 44 M306 104 q-6 26 4 46 M342 118 q-6 24 4 42 M168 126 v18 M182 124 v22 M196 126 v18');
    curve(g, 4.5, '#3a2416', 'M148 160 q10 9 20 0 M194 160 q10 9 20 0 M181 174 q-7 9 -14 3 M181 174 q7 9 14 3'); blob(g, [[175, 168], [187, 168], [181, 176]], '#d9776b');
    curve(g, 20, '#e08a3a', 'M386 200 C420 226 330 232 280 220'); curve(g, 5, '#3a2416', 'M262 40 h22 l-22 26 h22 M306 14 h16 l-16 18 h16');
  },
  (g) => { // A black cat looking out of a hole in the wall.
    blob(g, [[120, 210], [96, 130], [136, 50], [220, 22], [320, 30], [398, 84], [410, 164], [370, 222], [240, 236]], '#4d4a48'); blob(g, [[136, 202], [114, 130], [148, 62], [222, 36], [314, 44], [382, 92], [394, 160], [358, 210], [240, 222]], '#0f0f13');
    blob(g, [[184, 214], [184, 116], [196, 112], [228, 136], [284, 136], [316, 112], [328, 116], [328, 214], [256, 226]], '#22222b');
    for (const x of [228, 284]) { oval(g, x, 172, 17, 15, 0, '#f1c63c'); oval(g, x, 172, 4.5, 13, 0, '#0f0f13'); } blob(g, [[250, 192], [262, 192], [256, 199]], '#b56a72');
    curve(g, 2.5, '#8c8c98', 'M236 196 L176 190 M236 202 L180 208 M276 196 L336 190 M276 202 L332 208');
  },
  // A dog carried off by balloons, and a cat on a cable.
  (g) => {
    for (const [x, y, c] of [[214, 50, '#d8302f'], [262, 38, '#d8302f'], [304, 58, '#d8302f']] as const) { oval(g, x, y, 24, 29, 0, c); curve(g, 2.5, '#1a1c22', `M${x} ${y + 29} Q${x} 110 256 146`); }
    blob(g, [[196, 176], [226, 154], [290, 154], [312, 130], [338, 128], [366, 144], [338, 154], [322, 176], [316, 226], [304, 226], [298, 190], [224, 190], [214, 228], [202, 228], [204, 192]], '#1a1c22');
    curve(g, 7, '#1a1c22', 'M204 172 C176 166 172 146 160 142'); blob(g, [[312, 132], [302, 160], [316, 164], [326, 138]], '#3a3d47');
  },
  (g) => { // A cat asleep on a cable.
    curve(g, 5, '#1a1c22', 'M10 176 Q256 214 502 168');
    blob(g, [[170, 188], [164, 144], [204, 116], [272, 112], [322, 136], [336, 192], [252, 200]], '#1a1c22');
    disc(g, 330, 164, 31, '#1a1c22'); blob(g, [[304, 148], [306, 116], [330, 138]], '#1a1c22'); blob(g, [[334, 138], [356, 118], [358, 152]], '#1a1c22');
    curve(g, 11, '#1a1c22', 'M178 180 C150 200 146 230 168 236'); curve(g, 3, '#f4f1e6', 'M314 168 q7 6 14 0 M338 168 q7 6 14 0');
    curve(g, 5, '#1a1c22', 'M380 112 h20 l-20 22 h20 M414 74 h26 l-26 28 h26');
  },
];
