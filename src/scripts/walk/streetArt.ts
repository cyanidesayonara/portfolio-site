/*
  Street art: large murals for bare side walls and small graffiti pieces for walls and roller
  shutters. Everything is drawn here, about this game's own world, with no real artists, crews
  or brands. Like the shop signs, each kind is one atlas, one material and one instanced mesh;
  the picture number rides in the instance scale (shopTrades.ts `encode`).
*/
import * as THREE from 'three';
import { NOISE, patch } from './facadeShaders';
import type { InstanceSink } from './layout';
import { encode } from './shopTrades';
import { MURALS, MURAL_H, MURAL_W, PIECES, PIECE_H, PIECE_W } from './sideWalls';

type G = CanvasRenderingContext2D;
type P2 = [number, number];
const TAU = Math.PI * 2;
const disc = (g: G, x: number, y: number, r: number, c?: string) => { if (c) g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const oval = (g: G, x: number, y: number, rx: number, ry: number, a = 0, c?: string) => { if (c) g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
/** Smooth closed shape through points (midpoint quadratics). */
const blob = (g: G, pts: P2[], c: string) => {
  const m = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(...m(pts[pts.length - 1], pts[0]));
  pts.forEach((p, i) => g.quadraticCurveTo(...p, ...m(p, pts[(i + 1) % pts.length])));
  g.fill();
};
const curve = (g: G, w: number, c: string, d: string) => {
  g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D(d));
};
const fish = (g: G, x: number, y: number, s: number, dir: 1 | -1, body: string, back: string) => {
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  blob(g, [[-34, 0], [-10, -13], [20, -11], [40, 0], [20, 11], [-10, 13]], body);
  blob(g, [[-32, -2], [-10, -13], [20, -11], [38, -1], [10, -4]], back);
  blob(g, [[-28, 0], [-50, -15], [-44, 0], [-50, 15]], back);
  disc(g, 27, -2, 3, '#101820');
  g.strokeStyle = back; g.lineWidth = 1.6; g.beginPath(); g.arc(12, 0, 9, -1, 1); g.stroke();
  g.restore();
};

/** Murals on a 640 x 480 canvas, in MURALS order (sideWalls.ts). */
const MURAL_ART: ((g: G) => void)[] = [
  // Millie, with a leash that will not go straight.
  (g) => {
    g.fillStyle = '#ef7c5a'; g.fillRect(0, 0, 640, 480);
    disc(g, 372, 214, 178, '#f8d9a0');
    curve(g, 15, '#c8202c', 'M-10 392 C120 300 190 470 128 430 C60 380 170 300 250 392');
    blob(g, [[196, 480], [214, 372], [262, 300], [276, 214], [330, 150], [404, 140], [446, 170], [540, 214], [566, 236], [552, 262], [470, 274], [416, 292], [392, 350], [420, 430], [440, 520], [190, 520]], '#17181f');
    blob(g, [[338, 160], [300, 150], [246, 196], [232, 268], [262, 286], [306, 246], [350, 204]], '#2b2e3b'); // ear
    disc(g, 556, 232, 13, '#05060a');
    oval(g, 432, 196, 13, 10, 0.2, '#e8b04a'); disc(g, 435, 196, 6, '#05060a'); disc(g, 438, 193, 2.4, '#fff');
    curve(g, 4, '#3a3e4e', 'M548 256 C510 262 480 258 456 246');
    curve(g, 24, '#c8202c', 'M258 330 C300 366 350 376 396 352');
    curve(g, 15, '#c8202c', 'M250 392 C290 440 320 400 326 372');
    disc(g, 334, 384, 13, '#f3c74b');
    for (const [x, y] of [[80, 90], [150, 60], [92, 180], [586, 70], [600, 396]]) disc(g, x, y, 11, '#f8d9a0');
  },
  // Tofu, watching from behind a wall.
  (g) => {
    g.fillStyle = '#1f7a80'; g.fillRect(0, 0, 640, 480);
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#2a8d90' : '#1f7a80'; g.beginPath(); g.moveTo(320, 330); g.arc(320, 330, 620, Math.PI + i * 0.35, Math.PI + (i + 1) * 0.35); g.fill(); }
    blob(g, [[176, 250], [178, 96], [208, 104], [282, 168], [360, 168], [434, 104], [464, 96], [466, 250], [476, 340], [400, 420], [240, 420], [166, 340]], '#f5efe6');
    blob(g, [[176, 250], [178, 96], [208, 104], [282, 168], [270, 236], [214, 270]], '#8a8380');
    blob(g, [[378, 172], [434, 104], [464, 96], [466, 250], [440, 246], [400, 214]], '#e0b48c');
    blob(g, [[196, 176], [198, 130], [240, 170]], '#eaa6a4'); blob(g, [[446, 176], [444, 130], [402, 170]], '#eaa6a4');
    for (const x of [256, 386]) { oval(g, x, 284, 35, 31, 0, '#23201f'); oval(g, x, 284, 31, 27, 0, '#b4bb58'); oval(g, x, 284, 9, 24, 0, '#111'); disc(g, x + 7, 273, 6, '#fff'); }
    blob(g, [[306, 326], [336, 326], [321, 344]], '#e58f92');
    curve(g, 4, '#5a4a48', 'M321 340 C318 360 296 362 288 352 M321 340 C324 360 346 362 354 352');
    curve(g, 3, '#f5efe6', 'M220 334 L110 318 M220 346 L112 354 M424 334 L532 318 M424 346 L530 354');
    g.fillStyle = '#d4207a'; g.fillRect(0, 392, 640, 88);
    g.fillStyle = '#b01763'; for (let r = 0; r < 3; r++) for (let x = -40; x < 640; x += 80) g.fillRect(x + (r % 2) * 40 + 2, 394 + r * 30, 76, 26);
    oval(g, 226, 398, 36, 25, 0, '#f5efe6'); oval(g, 414, 398, 36, 25, 0, '#f5efe6');
    curve(g, 3, '#b9aca2', 'M216 404 L216 418 M236 404 L236 418 M404 404 L404 418 M424 404 L424 418');
  },
  // One sardine going the other way.
  (g) => {
    g.fillStyle = '#123a5e'; g.fillRect(0, 0, 640, 480);
    for (let i = 0; i < 6; i++) { let d = `M-20 ${60 + i * 80}`; for (let x = 0; x < 9; x++) d += ` q40 -26 80 0`; curve(g, 5, i % 2 ? '#1c5480' : '#18486f', d); }
    let n = 0;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const x = 62 + c * 130 + (r % 2) * 40, y = 64 + r * 88;
      if (n++ === 12) fish(g, x, y, 1.45, 1, '#f58a3c', '#c3502a');
      else fish(g, x, y, 1.25, -1, '#cfdde2', '#5b86a0');
    }
  },
  // The old pier at sunset.
  (g) => {
    ['#3a2a5c', '#7a3a6c', '#c8506a', '#ee7f55', '#f7b25e', '#fbd98a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 52, 640, 54); });
    disc(g, 440, 286, 74, '#fff0b8');
    g.fillStyle = '#1d5a7a'; g.fillRect(0, 306, 640, 174);
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f7b25e' : '#fbd98a'; g.fillRect(440 - 84 + i * 9, 316 + i * 20, 168 - i * 18, 8); }
    g.fillStyle = '#1a1830';
    g.beginPath(); g.moveTo(0, 236); g.lineTo(640, 268); g.lineTo(640, 278); g.lineTo(0, 262); g.fill();
    for (let i = 0; i < 9; i++) { const x = 30 + i * 74, w = 15 - i, y = 250 + i * 2; g.fillRect(x, y, w, 190 - i * 14); g.fillRect(x - 6, 430 - i * 13, w + 12, 7); }
    for (let i = 0; i < 26; i++) g.fillRect(i * 25, 206 + i * 2, 3, 34);
    curve(g, 4, '#1a1830', 'M0 206 L640 254');
    for (const [x, y, s] of [[160, 90, 1], [240, 130, 0.7], [520, 110, 0.9]]) curve(g, 6 * s, '#fff0b8', `M${x - 34 * s} ${y - 8 * s} q17 ${-16 * s} 34 ${8 * s} q17 ${-24 * s} 34 ${-8 * s}`);
  },
  // Tiles.
  (g) => {
    const C = ['#e8573f', '#f4b73f', '#1f8a8c', '#23395b', '#f3e8d2'];
    g.fillStyle = C[4]; g.fillRect(0, 0, 640, 480);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) {
      const k = (x * 7 + y * 11 + x * y * 3) % 12, a = C[k % 5], b = C[(k + 1 + (x + y) % 3) % 5];
      g.save(); g.translate(x * 80 + 40, y * 80 + 40); g.rotate((k % 4) * Math.PI / 2);
      g.fillStyle = a; g.fillRect(-40, -40, 80, 80); g.fillStyle = a === b ? C[(k + 2) % 5] : b;
      g.beginPath();
      if (k < 4) { g.moveTo(-40, -40); g.arc(-40, -40, 80, 0, Math.PI / 2); }
      else if (k < 7) { g.arc(0, 0, 40, 0, TAU); g.fill(); g.fillStyle = a; g.beginPath(); g.arc(0, 0, 18, 0, TAU); }
      else if (k < 10) { g.moveTo(-40, 40); g.lineTo(40, -40); g.lineTo(40, 40); }
      else for (const [px, py] of [[-20, -20], [20, -20], [20, 20], [-20, 20]]) { g.moveTo(px + 20, py); g.arc(px, py, 20, 0, TAU); }
      g.fill(); g.restore();
    }
  },
  // A branch of lemons.
  (g) => {
    g.fillStyle = '#f0c8bd'; g.fillRect(0, 0, 640, 480);
    curve(g, 14, '#6a4a34', 'M-10 60 C140 60 280 120 400 90 S600 40 660 70');
    curve(g, 8, '#6a4a34', 'M170 72 C190 130 180 170 176 200 M350 98 C360 160 352 190 350 214 M520 66 C528 110 520 130 516 150');
    const leaf = (x: number, y: number, a: number, s: number, c: string) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); blob(g, [[0, 0], [40, -34], [104, -22], [136, 0], [104, 22], [40, 34]], c); curve(g, 3, '#1f4a36', 'M6 0 L124 0'); g.restore(); };
    ([[60, 62, 1.2, 1, '#2f6b4c'], [60, 60, -0.7, 0.8, '#3f8459'], [176, 120, 2.5, 0.9, '#3f8459'], [250, 96, 1, 1, '#2f6b4c'], [300, 104, -0.8, 0.9, '#2f6b4c'], [356, 140, 0.4, 1, '#3f8459'], [440, 84, -0.6, 0.9, '#3f8459'], [440, 84, 1.3, 1.1, '#2f6b4c'], [560, 62, 1.2, 1.1, '#2f6b4c'], [180, 150, 0.5, 0.7, '#2f6b4c']] as [number, number, number, number, string][]).forEach((l) => leaf(...l));
    for (const [x, y, s] of [[172, 290, 1.1], [350, 316, 1.25], [516, 236, 1]]) {
      g.save(); g.translate(x, y); g.scale(s, s); g.rotate(0.12);
      blob(g, [[-8, -92], [8, -92], [34, -74], [66, -20], [56, 46], [16, 78], [6, 98], [-6, 98], [-16, 78], [-56, 46], [-66, -20], [-34, -74]], '#f4c21f');
      blob(g, [[30, -60], [62, -14], [52, 44], [14, 74], [34, 20]], '#dd9a14');
      oval(g, -26, -28, 11, 22, 0.4, '#fdeb9a'); g.restore();
    }
  },
];

/** The monkey taking a selfie (level.ts), on a 1280 x 512 canvas; balconies cover the top fifth. */
export function drawSelfieMural(g: G) {
  g.fillStyle = '#f6b23c'; g.fillRect(0, 0, 1280, 512);
  for (let i = 0; i < 14; i += 2) { g.fillStyle = '#f9c65f'; g.beginPath(); g.moveTo(560, 330); g.arc(560, 330, 1000, Math.PI + i * 0.2244, Math.PI + (i + 1) * 0.2244); g.fill(); }
  blob(g, [[-60, 380], [180, 340], [420, 400], [700, 350], [980, 400], [1340, 340], [1340, 620], [-60, 620]], '#1f9c94');
  blob(g, [[-60, 440], [240, 420], [520, 460], [860, 420], [1340, 450], [1340, 620], [-60, 620]], '#157d7c');
  const fur = '#6d4527', dark = '#4b2d18', skin = '#efc99a';
  blob(g, [[380, 560], [396, 420], [470, 350], [600, 350], [690, 410], [716, 560]], fur);
  blob(g, [[470, 560], [476, 450], [546, 412], [620, 450], [626, 560]], skin);
  curve(g, 56, fur, 'M650 424 C740 470 800 400 838 300'); // the arm that holds the phone
  for (const x of [404, 684]) { disc(g, x, 258, 46, fur); disc(g, x, 258, 27, skin); }
  oval(g, 544, 248, 134, 126, 0, fur);
  blob(g, [[544, 176], [598, 148], [656, 190], [640, 256], [664, 306], [620, 364], [544, 376], [468, 364], [424, 306], [448, 256], [432, 190], [490, 148]], skin);
  for (const x of [500, 592]) { oval(g, x, 226, 23, 27, 0, '#fff'); disc(g, x + 8, 226, 14, '#22150d'); disc(g, x + 13, 220, 5, '#fff'); curve(g, 8, dark, `M${x - 24} 188 q24 -16 48 0`); }
  disc(g, 534, 272, 5, dark); disc(g, 558, 272, 5, dark);
  blob(g, [[470, 296], [546, 312], [622, 296], [598, 350], [546, 362], [494, 350]], dark);
  blob(g, [[482, 303], [546, 316], [610, 303], [598, 322], [546, 332], [494, 322]], '#fff');
  g.save(); g.translate(852, 252); g.rotate(-0.16);
  g.fillStyle = '#1b2030'; g.beginPath(); g.roundRect(-40, -72, 80, 144, 14); g.fill();
  g.fillStyle = '#bfe6f5'; g.beginPath(); g.roundRect(-32, -60, 64, 120, 6); g.fill();
  disc(g, 0, 4, 22, fur); oval(g, 0, 8, 15, 14, 0, skin); disc(g, -6, 3, 3, '#22150d'); disc(g, 6, 3, 3, '#22150d'); curve(g, 3, dark, 'M-7 12 q7 7 14 0');
  g.restore();
  for (const y of [268, 290, 312]) oval(g, 826, y, 17, 10, 0.1, fur);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = "900 104px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', sans-serif";
  g.save(); g.translate(1092, 300); g.rotate(-0.08); g.strokeStyle = '#1b2030'; g.lineWidth = 22; g.strokeText('SELFIE', 0, 0, 330); g.fillStyle = '#fff4dc'; g.fillText('SELFIE', 0, 0, 330); g.restore();
  const leaf = (x: number, y: number, a: number, c: string) => { g.save(); g.translate(x, y); g.rotate(a); blob(g, [[0, 0], [60, -40], [170, -30], [230, 0], [170, 30], [60, 40]], c); curve(g, 4, '#0f5f55', 'M10 0 L214 0'); g.restore(); };
  leaf(40, 500, -1.1, '#2f8f5b'); leaf(50, 500, -0.5, '#3fae6c'); leaf(30, 500, -1.7, '#3fae6c'); leaf(240, 520, -1.35, '#2f8f5b'); leaf(250, 520, -0.7, '#3fae6c');
}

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

/** Pieces on a 512 x 256 canvas with a clear background, in PIECES order (sideWalls.ts). */
const PIECE_ART: ((g: G) => void)[] = [
  throwUp('MILLIE', '#ffd23e', '#f0682f', '#20162e', '#f6efe0'),
  throwUp('TOFU', '#ff8fc0', '#d4207a', '#2a1030', '#fbe9f1'),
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
  // Stencils: paw prints, and a dog carried off by balloons.
  (g) => { g.fillStyle = '#1a1c22'; for (let i = 0; i < 6; i++) paw(g, 56 + i * 80, 128 + (i % 2 ? 40 : -34), 1.15, 1.35); },
  (g) => {
    for (const [x, y, c] of [[214, 50, '#d8302f'], [262, 38, '#d8302f'], [304, 58, '#d8302f']] as const) { oval(g, x, y, 24, 29, 0, c); curve(g, 2.5, '#1a1c22', `M${x} ${y + 29} Q${x} 110 256 146`); }
    blob(g, [[196, 176], [226, 154], [290, 154], [312, 130], [338, 128], [366, 144], [338, 154], [322, 176], [316, 226], [304, 226], [298, 190], [224, 190], [214, 228], [202, 228], [204, 192]], '#1a1c22');
    curve(g, 7, '#1a1c22', 'M204 172 C176 166 172 146 160 142'); blob(g, [[312, 132], [302, 160], [316, 164], [326, 138]], '#3a3d47');
  },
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
  sprayed('#16181d', 'M70 160 C90 60 130 60 128 150 C150 70 190 60 184 160 C210 120 230 110 236 150 M262 80 L254 168 M300 80 L290 168 M330 120 L326 168 M330 88 l1 1 M360 140 C410 130 400 100 376 112 C346 140 370 180 424 156 M60 196 C200 176 330 214 450 186'),
  sprayed('#c4262e', 'M84 84 L190 74 M138 80 C130 130 132 150 124 178 M196 132 C160 160 200 196 222 158 C230 130 206 116 196 132 M304 70 C262 60 262 120 254 184 M240 126 L290 120 M314 124 C310 170 330 180 350 150 L360 120 M360 120 C356 160 366 178 392 168 M96 206 L410 192'),
  sprayed('#2456a8', 'M96 176 L92 80 C170 66 160 118 100 124 C184 118 172 186 96 176 M214 80 L208 180 C290 184 296 82 214 80 M320 182 L326 78 L390 178 L398 74 M424 180 l1 1'),
  // A wave of paint: three rough bands.
  (g) => { (['#e8573f', '#f4b73f', '#1f8a8c'] as const).forEach((c, i) => curve(g, 27, c, `M30 ${92 + i * 34} C110 ${20 + i * 34} 160 ${20 + i * 34} 230 ${92 + i * 34} S380 ${164 + i * 34} 480 ${84 + i * 34}`)); },
];

function atlas(art: ((g: G) => void)[], w: number, h: number, cols: number) {
  const c = document.createElement('canvas');
  c.width = w * cols; c.height = h * Math.ceil(art.length / cols);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const paint = () => {
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    art.forEach((draw, i) => {
      g.save();
      g.beginPath(); g.rect((i % cols) * w, Math.floor(i / cols) * h, w, h); g.clip();
      g.translate((i % cols) * w, Math.floor(i / cols) * h);
      draw(g);
      g.restore();
    });
    t.needsUpdate = true;
  };
  paint();
  document.fonts?.ready.then(paint).catch(() => {});
  return t;
}

/** Paint on a wall: matt, worn away in patches, and shaded by the slats when it is on a shutter. */
function paintMaterial(key: string, map: THREE.Texture, cols: number, rows: number) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const uArt = { value: map };
  patch(mat, `street-art-${key}`, (s) => {
    s.uniforms.uArt = uArt;
    const vars = 'varying vec2 vAuv; varying vec3 vAw; varying float vAk; varying float vAy;';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${vars}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        {
          mat4 wm = modelMatrix;
          #ifdef USE_INSTANCING
            wm = modelMatrix * instanceMatrix;
          #endif
          vAuv = uv; vAw = (wm * vec4(transformed, 1.0)).xyz;
          vAk = (length(wm[2].xyz) - 1.0) * 64.0;
          vAy = position.y * length(wm[1].xyz);
        }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uArt;\n${vars}\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float k = floor(vAk + 0.5);
          float onShutter = step(31.5, k);
          k -= onShutter * 32.0;
          vec2 sc = vec2(${(1 / cols).toFixed(6)}, ${(1 / rows).toFixed(6)});
          vec2 cell = vec2(mod(k, ${cols}.0), ${rows - 1}.0 - floor(k / ${cols}.0));
          vec4 art = textureGrad(uArt, (cell + clamp(vAuv, 0.004, 0.996)) * sc, dFdx(vAuv) * sc, dFdy(vAuv) * sc);
          vec2 q = vec2(vAw.x + vAw.z, vAw.y);
          float worn = facFbm(q * 1.3) * 0.65 + facNoise(q * 14.0) * 0.35;
          float edge = min(min(vAuv.x, 1.0 - vAuv.x) * ${key === 'mural' ? (MURAL_W).toFixed(1) : '9.0'}, min(vAuv.y, 1.0 - vAuv.y) * ${key === 'mural' ? (MURAL_H).toFixed(1) : '9.0'});
          art.a *= smoothstep(0.0, 0.05, edge - facNoise(q * 3.0) * 0.1);
          art.a *= 1.0 - 0.85 * smoothstep(0.735, 0.79, worn);
          // Sun-bleached, with some of the plaster's own mottling.
          vec3 c = mix(art.rgb, vec3(dot(art.rgb, vec3(0.3, 0.55, 0.15))), 0.04) * (0.74 + 0.24 * facFbm(q * 0.7 + 4.0));
          float sy = (vAy + 1.83) * 11.0, f = fract(sy);
          float slat = mix(mix(0.62, 1.08, smoothstep(0.0, 0.35, f)), 0.92, clamp(fwidth(sy) * 1.5, 0.0, 1.0));
          c *= mix(1.0, slat, onShutter);
          diffuseColor = vec4(c, art.a * 0.95);
        }`);
  });
  return mat;
}

let kit: { mural: THREE.Material; piece: THREE.Material; muralGeo: THREE.BufferGeometry; pieceGeo: THREE.BufferGeometry } | undefined;
const E = new THREE.Euler(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), V = new THREE.Vector3(), S = new THREE.Vector3();
const place = (x: number, y: number, z: number, ry: number, s: number, k: number) =>
  M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(s, s, encode(k)));

/** Paint picture `k` centered at a spot on a wall that faces `ry`. A piece on a shutter shows the slats. */
export function emitArt(inst: InstanceSink, kind: 'mural' | 'piece', k: number, [x, y, z]: readonly [number, number, number], ry: number, scale = 1, shutter = false) {
  kit ??= {
    mural: paintMaterial('mural', atlas(MURAL_ART, 640, 480, 2), 2, Math.ceil(MURALS / 2)),
    piece: paintMaterial('piece', atlas(PIECE_ART, 512, 256, 2), 2, Math.ceil(PIECES / 2)),
    muralGeo: new THREE.PlaneGeometry(MURAL_W, MURAL_H),
    pieceGeo: new THREE.PlaneGeometry(PIECE_W, PIECE_H),
  };
  inst.add(`art-${kind}`, kind === 'mural' ? kit.muralGeo : kit.pieceGeo, kit[kind], place(x, y, z, ry, scale, k + (shutter ? 32 : 0)), false);
}
