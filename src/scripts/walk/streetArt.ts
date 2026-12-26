/*
  Street art: large murals for bare side walls and small graffiti pieces (graffiti.ts) for walls
  and roller shutters. Everything is drawn here, about this game's own world, with no real artists, crews
  or brands. Like the shop signs, each kind is one atlas, one material and one instanced mesh;
  the picture number rides in the instance scale (shopTrades.ts `encode`).
*/
import * as THREE from 'three';
import { NOISE, patch } from './facadeShaders';
import type { InstanceSink } from './layout';
import { encode } from './shopTrades';
import { MURAL_H, MURAL_W, PIECE_H, PIECE_W } from './sideWalls';
import { TAU, blob, curve, disc, fish, oval, poly, type G } from './artKit';
import { PIECE_ART } from './graffiti';

/** Murals on a 640 x 480 canvas: first the MURALS (sideWalls.ts) that turn up all over town, then the rare ones. */
const MURAL_ART: ((g: G) => void)[] = [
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
  // An octopus with the whole harbor in its arms.
  (g) => {
    g.fillStyle = '#f3dcb8'; g.fillRect(0, 0, 640, 480);
    for (let i = 0; i < 5; i++) { let d = `M-20 ${300 + i * 44}`; for (let x = 0; x < 9; x++) d += ' q40 -22 80 0'; curve(g, 26, i % 2 ? '#2f7f95' : '#24667c', d); }
    const c = '#d8503c';
    for (const d of ['M250 250 C160 280 120 380 30 330', 'M280 280 C230 360 200 440 110 440', 'M330 290 C330 370 340 430 300 470', 'M380 280 C430 350 440 430 540 430', 'M400 240 C480 270 520 360 620 300', 'M240 210 C170 190 150 120 80 130', 'M410 200 C480 180 490 100 560 110']) { curve(g, 42, c, d); curve(g, 6, '#f2a08c', d); }
    oval(g, 325, 160, 112, 122, 0, c); oval(g, 290, 100, 26, 16, -0.6, '#ee8d78');
    for (const x of [286, 366]) { disc(g, x, 186, 29, '#fff4dc'); g.fillStyle = '#1b1226'; g.fillRect(x - 19, 180, 38, 12); } curve(g, 8, '#7c2015', 'M304 236 q22 14 44 0');
    blob(g, [[34, 120], [120, 120], [104, 148], [50, 148]], '#23395b'); poly(g, [[74, 114], [74, 40], [116, 114]], '#fff4dc'); blob(g, [[520, 104], [612, 104], [596, 134], [536, 134]], '#1f8a8c'); g.fillStyle = '#fff4dc'; g.fillRect(556, 74, 34, 28);
  },
  // Big flat shapes: sun, sea and shade.
  (g) => {
    g.fillStyle = '#f1e7d2'; g.fillRect(0, 0, 640, 480); g.fillStyle = '#e8573f'; g.fillRect(0, 0, 250, 300); g.fillStyle = '#23395b'; g.fillRect(410, 180, 230, 300);
    disc(g, 250, 190, 130, '#f4b73f'); g.fillStyle = '#1f8a8c'; g.beginPath(); g.arc(410, 480, 190, Math.PI, TAU); g.fill();
    g.fillStyle = '#23395b'; g.beginPath(); g.arc(250, 190, 130, Math.PI / 2, Math.PI * 1.5); g.fill();
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#f1e7d2' : '#e8573f'; g.fillRect(410 + i * 40, 0, 40, 180); }
    for (let i = 0; i < 4; i++) curve(g, 13, '#f1e7d2', `M${430} ${230 + i * 34} q24 -18 48 0 t48 0 t48 0 t48 0`); disc(g, 90, 390, 52, '#f0a3a0');
  },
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
  // Rooftops under a big moon, and the cats that own them.
  (g) => {
    g.fillStyle = '#23305e'; g.fillRect(0, 0, 640, 480); disc(g, 440, 150, 104, '#f3e3b0'); disc(g, 410, 130, 14, '#e2cf95'); disc(g, 474, 186, 20, '#e2cf95');
    for (const [x, y] of [[60, 60], [130, 130], [210, 50], [290, 110], [590, 60], [600, 250], [40, 220]]) disc(g, x, y, 4, '#f3e3b0');
    const roofs: [number, number, number, string][] = [[0, 330, 170, '#c8553d'], [170, 280, 130, '#e8b04a'], [300, 350, 150, '#3f8f8c'], [450, 300, 190, '#d9776b']];
    for (const [x, y, w, c] of roofs) { g.fillStyle = c; g.fillRect(x, y, w, 480 - y); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y, w, 12); g.fillStyle = '#fbe3a0'; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if ((i + j + x / 10) % 3) g.fillRect(x + 26 + i * (w / 2.4), y + 40 + j * 62, 26, 36); }
    const cat = (x: number, y: number, s: number, c: string) => { g.save(); g.translate(x, y); g.scale(s, 1 * Math.abs(s)); blob(g, [[-34, 0], [-36, -46], [-14, -74], [14, -70], [32, -34], [34, 0]], c); disc(g, 4, -88, 25, c); blob(g, [[-20, -92], [-16, -124], [2, -106]], c); blob(g, [[8, -108], [26, -124], [30, -92]], c); curve(g, 10, c, 'M-30 -6 C-70 -4 -70 40 -48 50'); g.restore(); };
    cat(230, 282, 1, '#14141c'); cat(520, 302, -1.25, '#14141c'); cat(90, 332, 0.8, '#f4eee2');
  },
  // Four neighbors out for a walk, no leashes to be seen.
  (g) => {
    g.fillStyle = '#8fd0c4'; g.fillRect(0, 0, 640, 480); g.fillStyle = '#f2d48a'; g.fillRect(0, 360, 640, 120); disc(g, 90, 90, 46, '#f7f1dd');
    const dog = (x: number, y: number, s: number, c: string, d: string, ear: 'up' | 'down', long = 1) => {
      g.save(); g.translate(x, y); g.scale(s, s);
      for (const lx of [-50, -30, 34, 54]) curve(g, 15, lx % 4 ? c : d, `M${lx * long} -46 L${lx * long + (lx % 4 ? 10 : -8)} 0`);
      blob(g, [[-70 * long, -92], [0, -98], [66 * long, -92], [72 * long, -54], [0, -42], [-68 * long, -48]], c);
      const hx = 74 * long; curve(g, 34, c, `M${hx - 14} -78 L${hx + 6} -112`); blob(g, [[hx - 18, -144], [hx + 16, -150], [hx + 60, -126], [hx + 58, -110], [hx + 12, -100], [hx - 16, -112]], c); disc(g, hx + 60, -121, 6, '#15151b'); disc(g, hx + 18, -130, 4.5, '#15151b');
      if (ear === 'up') blob(g, [[hx - 14, -140], [hx - 20, -186], [hx + 10, -148]], d); else blob(g, [[hx - 12, -146], [hx - 26, -104], [hx - 4, -98], [hx + 6, -138]], d);
      curve(g, 11, c, `M${-68 * long} -84 q-34 -14 -34 -46`); g.restore();
    };
    dog(130, 420, 1.0, '#c98a4a', '#8a5a2a', 'up'); dog(330, 400, 0.62, '#f4eee2', '#c8b79a', 'down', 0.8); dog(300, 450, 0.8, '#4b4f63', '#2b2e3b', 'down'); dog(500, 424, 0.72, '#e07a3f', '#a34a1c', 'up', 1.35);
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

function atlas(art: ((g: G) => void)[], w: number, h: number, cols: number) {
  const c = document.createElement('canvas');
  const k = 0.875; // of the size they are drawn at
  c.width = w * k * cols; c.height = h * k * Math.ceil(art.length / cols);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const paint = () => {
    const g = c.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.scale(k, k);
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
          float onShutter = step(63.5, k);
          k -= onShutter * 64.0;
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
    mural: paintMaterial('mural', atlas(MURAL_ART, 640, 480, 2), 2, Math.ceil(MURAL_ART.length / 2)),
    piece: paintMaterial('piece', atlas(PIECE_ART, 512, 256, 4), 4, Math.ceil(PIECE_ART.length / 4)),
    muralGeo: new THREE.PlaneGeometry(MURAL_W, MURAL_H),
    pieceGeo: new THREE.PlaneGeometry(PIECE_W, PIECE_H),
  };
  inst.add(`art-${kind}`, kind === 'mural' ? kit.muralGeo : kit.pieceGeo, kit[kind], place(x, y, z, ry, scale, k + (shutter ? 64 : 0)), false);
}
