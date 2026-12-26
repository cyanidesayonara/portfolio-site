/*
  The murals in the underpasses (underpassGeom.ts), drawn for this town in the spirit of the real
  ones: cartoon sea life with thick outlines in one, flat shapes of the beach seen from above in
  Carrer del Mar's.
*/
import { TAU, blob, curve, disc, fish, oval, poly, type G, type P2 } from './artKit';

const INK = '#17202e';
const path = (g: G, pts: P2[]) => {
  const m = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  g.beginPath(); g.moveTo(...m(pts[pts.length - 1], pts[0]));
  pts.forEach((p, i) => g.quadraticCurveTo(...p, ...m(p, pts[(i + 1) % pts.length])));
  g.closePath();
};
/** A smooth shape with a thick outline. */
const ink = (g: G, pts: P2[], c: string, w = 6) => { path(g, pts); g.lineWidth = w; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(); g.fillStyle = c; g.fill(); };
const inkDisc = (g: G, x: number, y: number, r: number, c: string, w = 6) => { disc(g, x, y, r + w / 2, INK); disc(g, x, y, r - w / 4, c); };
/** A limb: an outlined thick stroke. */
const limb = (g: G, w: number, c: string, d: string) => { curve(g, w + 6, INK, d); curve(g, w, c, d); };
const eye = (g: G, x: number, y: number, r: number, look = 0.35) => { inkDisc(g, x, y, r, '#fff', 4); disc(g, x + r * look, y + r * 0.1, r * 0.52, INK); disc(g, x + r * (look + 0.2), y - r * 0.15, r * 0.18, '#fff'); };
const at = (g: G, x: number, y: number, s: number, a: number, f: () => void, flip = false) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(flip ? -s : s, s); f(); g.restore(); };
const ribbon = (g: G, y: number, amp: number, len: number, w: number, c: string, x1 = 2600, phase = 0) => {
  g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath();
  for (let x = -20; x <= x1; x += 12) g.lineTo(x, y + Math.sin(x / len + phase) * amp);
  g.stroke();
};
const rng = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

const chubby = (g: G, c: string, lips: string) => {
  ink(g, [[-34, 0], [-62, -26], [-56, 0], [-62, 26]], c, 5);
  ink(g, [[-8, -26], [10, -42], [24, -24]], c, 5);
  ink(g, [[-40, 0], [-14, -30], [26, -28], [46, 0], [26, 28], [-14, 30]], c, 5);
  curve(g, 4, INK, 'M-12 -8 q-9 8 0 16 M-24 -6 q-7 6 0 12'); eye(g, 20, -7, 10); disc(g, 45, 5, 6, lips);
};
const starfish = (g: G, c: string) => {
  g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 15 : 34, a = i * TAU / 10 - TAU / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
  g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = c; g.stroke(); g.fillStyle = c; g.fill();
  disc(g, -7, -3, 3, INK); disc(g, 7, -3, 3, INK); curve(g, 3, INK, 'M-6 6 q6 6 12 0');
};
const crab = (g: G, c: string, shades = false) => {
  curve(g, 6, INK, 'M-26 12 l-20 14 M-20 18 l-12 18 M26 12 l20 14 M20 18 l12 18 M-10 -14 l-6 -20 M10 -14 l6 -20');
  limb(g, 9, c, 'M-28 0 Q-52 -8 -48 -30'); limb(g, 9, c, 'M28 0 Q52 -8 48 -30');
  ink(g, [[-62, -46], [-46, -30], [-34, -48], [-40, -22], [-58, -26]], c, 5); ink(g, [[62, -46], [46, -30], [34, -48], [40, -22], [58, -26]], c, 5);
  ink(g, [[-38, 0], [-20, -20], [20, -20], [38, 0], [22, 22], [-22, 22]], c, 5);
  if (shades) { g.fillStyle = INK; g.fillRect(-24, -42, 20, 13); g.fillRect(4, -42, 20, 13); curve(g, 4, INK, 'M-22 -40 h44'); } else { eye(g, -16, -36, 8); eye(g, 16, -36, 8); }
  curve(g, 4, INK, 'M-10 6 q10 9 20 0');
};
const weed = (g: G, x: number, y: number, h: number, c: string) => { for (let i = 0; i < 3; i++) { const X = x + i * 20, H = h * (0.65 + rng(x + i) * 0.45); limb(g, 9, c, `M${X} ${y} q-13 ${-H * 0.25} 0 ${-H * 0.5} t0 ${-H * 0.5}`); } };
const bubbles = (g: G, x: number, y: number, n: number) => { for (let i = 0; i < n; i++) { const r = 4 + rng(x + i) * 9; g.lineWidth = 3; g.strokeStyle = '#f4fbfa'; g.beginPath(); g.arc(x + (rng(i + y) - 0.5) * 50, y - i * 26, r, 0, TAU); g.stroke(); } };

const octopus = (g: G) => {
  const c = '#d9303f';
  for (const d of ['M-50 60 C-120 70 -130 130 -170 104', 'M-34 76 C-70 130 -96 130 -100 164', 'M-10 84 C-16 130 -34 140 -30 176', 'M16 84 C26 130 16 150 34 176', 'M38 76 C66 120 96 116 98 160', 'M54 56 C120 60 120 10 170 6', 'M-58 40 C-120 30 -110 -30 -156 -40', 'M60 36 C110 24 100 -50 140 -66']) limb(g, 24, c, d);
  ink(g, [[-86, -40], [-60, -130], [30, -140], [92, -70], [78, 40], [50, 86], [-44, 86], [-72, 40]], c, 8);
  blob(g, [[-52, -76], [-34, -112], [4, -120], [-14, -92]], '#ef6a72');
  eye(g, -26, 10, 27, 0.3); eye(g, 34, 10, 27, -0.1); curve(g, 6, INK, 'M-10 52 q16 14 32 0'); oval(g, -56, 42, 12, 7, 0, '#ef6a72'); oval(g, 62, 42, 12, 7, 0, '#ef6a72');
  at(g, 150, -92, 0.8, 0.3, () => starfish(g, '#f2a32c')); at(g, -170, -62, 0.55, 0, () => crab(g, '#ee7f3a'));
};
const turtle = (g: G) => {
  const c = '#6f8f4a';
  ink(g, [[-120, 30], [-176, 70], [-190, 104], [-140, 92], [-90, 52]], c); ink(g, [[60, 40], [70, 100], [40, 150], [18, 120], [20, 50]], c);
  ink(g, [[104, 10], [140, -34], [184, -40], [206, -10], [192, 22], [140, 38]], c); eye(g, 176, -14, 12); curve(g, 5, INK, 'M206 4 q-14 14 -30 10');
  ink(g, [[-136, 40], [-110, -40], [-30, -92], [60, -76], [120, 0], [128, 42], [0, 60]], '#7a5232', 8);
  for (const [x, y, r] of [[-76, -10, 26], [-10, -42, 28], [56, -26, 25], [-24, 22, 22], [40, 26, 20], [94, 14, 15]]) ink(g, [[x - r, y], [x - r / 2, y - r * 0.8], [x + r / 2, y - r * 0.8], [x + r, y], [x + r / 2, y + r * 0.7], [x - r / 2, y + r * 0.7]], '#4c7a4e', 4);
  curve(g, 12, '#f0c98a', 'M-132 48 Q0 76 126 48'); curve(g, 4, INK, 'M-134 56 Q0 86 128 56');
  at(g, 0, -106, 0.72, 0.03, () => crab(g, '#e4482e')); at(g, 78, -88, 0.62, 0.3, () => starfish(g, '#f7c23c'));
  // A snail, along for the ride.
  at(g, -78, -80, 0.8, -0.5, () => { ink(g, [[-30, 14], [-24, 2], [30, 4], [44, -14], [52, 0], [40, 16]], '#f3d9b0', 5); inkDisc(g, 0, -10, 18, '#e08aa0', 5); curve(g, 4, INK, 'M8 -10 a8 8 0 1 0 -8 8 a13 13 0 0 0 13 -12'); });
};
const shark = (g: G) => {
  const c = '#7f8fa6';
  ink(g, [[-150, 0], [-214, -74], [-196, -8], [-214, 60]], c, 7); ink(g, [[-20, -40], [-30, -112], [34, -46]], c, 7);
  ink(g, [[-176, 0], [-90, -40], [40, -56], [140, -34], [190, 6], [120, 48], [0, 52], [-100, 26]], c, 8);
  blob(g, [[-110, 20], [0, 34], [110, 30], [170, 14], [110, 46], [0, 50]], '#eef2f3'); ink(g, [[10, 36], [-10, 96], [50, 44]], c, 7);
  g.fillStyle = INK; g.beginPath(); g.moveTo(84, 12); g.quadraticCurveTo(130, 40, 176, 8); g.quadraticCurveTo(130, 22, 84, 12); g.fill();
  g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(94 + i * 13, 16 + (i < 3 ? i : 5 - i) * 2); g.lineTo(104 + i * 13, 17 + (i < 3 ? i : 5 - i) * 2); g.lineTo(99 + i * 13, 26 + (i < 3 ? i : 5 - i) * 2); g.fill(); }
  eye(g, 118, -16, 13); curve(g, 5, INK, 'M52 -20 q-9 16 0 32 M36 -20 q-9 16 0 32');
};
/** Someone's black dog, gone diving. */
const diver = (g: G) => {
  const c = '#22242e';
  curve(g, 10, '#c8202c', 'M-96 -14 C-160 -80 -210 10 -270 -40 S-360 -30 -400 -70');
  limb(g, 20, c, 'M-110 20 C-150 40 -170 70 -206 66'); limb(g, 20, c, 'M-96 26 C-120 70 -150 96 -186 104'); limb(g, 20, c, 'M36 34 C60 66 96 74 126 62'); limb(g, 20, c, 'M20 38 C30 80 60 100 92 100');
  limb(g, 13, c, 'M-120 -4 C-160 -14 -170 -46 -198 -50');
  ink(g, [[-128, 10], [-90, -26], [0, -34], [64, -30], [70, 16], [30, 44], [-80, 40]], c, 7);
  ink(g, [[40, -26], [70, -76], [116, -86], [140, -66], [204, -52], [212, -36], [160, -20], [116, -12], [80, 8]], c, 7); disc(g, 208, -46, 10, '#05060a');
  ink(g, [[72, -72], [40, -72], [16, -30], [36, -8], [66, -26]], '#383c4c', 6);
  inkDisc(g, 134, -58, 21, '#bfe9f2', 9); disc(g, 138, -56, 8, INK); disc(g, 141, -59, 3, '#fff'); curve(g, 8, '#f2a32c', 'M112 -62 L70 -56');
  limb(g, 9, '#f2a32c', 'M172 -26 C150 6 104 -6 100 -56 L96 -116'); curve(g, 5, '#9aa0ae', 'M160 -24 q26 2 46 -10'); limb(g, 11, '#c8202c', 'M50 -20 Q66 4 88 6');
};
const whale = (g: G) => {
  const c = '#3f6fa8';
  ink(g, [[190, -20], [250, -90], [280, -70], [262, -40], [300, -30], [286, -6], [230, 10]], c, 8);
  ink(g, [[-210, 10], [-190, -80], [-80, -120], [60, -96], [180, -30], [236, -30], [200, 40], [60, 96], [-120, 100]], c, 8);
  blob(g, [[-200, 30], [-100, 44], [40, 40], [160, 20], [60, 88], [-120, 92]], '#e9f1f2'); curve(g, 4, '#9fb9c6', 'M-150 56 Q-60 72 40 62 M-140 74 Q-60 86 20 80');
  curve(g, 6, INK, 'M-204 28 Q-130 52 -60 24'); eye(g, -86, -6, 14, -0.3); ink(g, [[-10, 60], [-50, 130], [30, 90]], c, 7);
  curve(g, 9, '#f4fbfa', 'M-80 -122 q-6 -36 -36 -40 M-76 -122 q6 -36 36 -40');
};
const seahorse = (g: G, c: string) => {
  limb(g, 20, c, 'M0 -30 C26 0 20 30 0 50 C-16 70 10 88 18 72'); ink(g, [[-20, -56], [4, -76], [24, -58], [16, -32], [-2, -34], [-44, -36], [-46, -48]], c, 5);
  ink(g, [[20, -6], [44, -14], [40, 14], [22, 16]], '#f7d488', 5); curve(g, 5, INK, 'M8 -76 l4 -14 M20 -68 l12 -10'); eye(g, 2, -56, 7, -0.2);
};
const jelly = (g: G, c: string) => {
  for (let i = -2; i <= 2; i++) curve(g, 6, c, `M${i * 14} 6 q-10 22 0 42 t0 ${36 + (i % 2) * 14}`);
  ink(g, [[-46, 10], [-42, -44], [0, -64], [42, -44], [46, 10], [0, 2]], c, 6); disc(g, -14, -18, 5, INK); disc(g, 14, -18, 5, INK); curve(g, 4, INK, 'M-7 -8 q7 6 14 0');
};
const moray = (g: G) => {
  limb(g, 36, '#c9a13a', 'M-120 90 C-110 0 -30 60 -20 -10 C-14 -50 30 -60 60 -40'); for (const [x, y] of [[-112, 60], [-84, 34], [-50, 40], [-26, 6], [0, -36]]) disc(g, x, y, 6, '#8a6a1c');
  curve(g, 5, INK, 'M44 -30 Q66 -24 82 -36'); eye(g, 46, -50, 9);
  ink(g, [[-190, 130], [-170, 60], [-120, 74], [-80, 50], [-40, 84], [0, 130]], '#5b5570', 7);
};
const gull = (g: G) => { ink(g, [[-70, -30], [-30, -34], [0, -8], [34, -40], [76, -42], [40, -8], [10, 16], [-16, 14]], '#fbfbf6', 5); poly(g, [[8, 6], [28, 14], [8, 18]], '#f2a32c'); disc(g, 2, 4, 3.5, INK); };
const parasol = (g: G, a: string, b: string) => {
  curve(g, 9, INK, 'M0 -60 L26 118'); curve(g, 4, '#f3ead6', 'M0 -60 L26 118');
  g.save(); g.rotate(-0.14); g.beginPath(); g.arc(0, -40, 92, Math.PI, 0); g.closePath(); g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); g.clip();
  g.fillStyle = a; g.fillRect(-100, -140, 200, 110); g.fillStyle = b; for (const x of [-60, 20]) { g.beginPath(); g.moveTo(0, -132); g.lineTo(x, -34); g.lineTo(x + 40, -34); g.fill(); } g.restore();
};
/** The beach end of a wall: sky, sand and a foaming edge where the water starts. `s` 1 has the water to the left. */
const shore = (g: G, x: number, s: 1 | -1) => {
  const edge = (d: number) => { g.beginPath(); g.moveTo(x + s * 900, -10); for (let y = -10; y <= 370; y += 10) g.lineTo(x + d + Math.sin(y / 34) * 26 - s * y * 0.3, y); g.lineTo(x + s * 900, 370); g.closePath(); };
  edge(-s * 34); g.fillStyle = '#2f5f9a'; g.fill(); edge(-s * 14); g.fillStyle = '#f4fbfa'; g.fill();
  g.save(); edge(0); g.clip(); g.fillStyle = '#83cdf0'; g.fillRect(x - 900, 0, 1800, 360);
  for (const [dx, y] of [[180, 50], [420, 84], [600, 40]]) for (const k of [-26, 0, 26]) oval(g, x + s * dx + k, y - (k ? 0 : 9), 27, 14, 0, '#f7fbfb');
  g.beginPath(); g.moveTo(x - 900, 370); for (let X = x - 900; X <= x + 900; X += 14) g.lineTo(X, 236 + Math.sin(X / 90) * 12); g.lineTo(x + 900, 370); g.closePath(); g.fillStyle = '#f5cf57'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#d58f3a'; g.stroke();
  g.restore();
};

/** Both walls of the sea-life underpass on a 2560 x 720 canvas (underpass.ts says which way they read). */
export function drawSeaLife(g: G) {
  const wall = (y: number, f: () => void) => {
    g.save(); g.beginPath(); g.rect(0, y, 2560, 360); g.clip(); g.translate(0, y);
    g.fillStyle = '#a7cfcd'; g.fillRect(0, 0, 2560, 360);
    ribbon(g, 84, 26, 120, 40, '#a9a677'); ribbon(g, 214, 30, 150, 58, '#3c5f8f', 2600, 1.2); ribbon(g, 300, 10, 60, 7, '#c6e2de', 2600, 2);
    f();
    // The wall is painted concrete block.
    g.globalAlpha = 0.13; g.fillStyle = '#1a2a33';
    for (let r = 0; r < 6; r++) { g.fillRect(0, r * 60, 2560, 2.5); for (let x = (r % 2) * 64; x < 2560; x += 128) g.fillRect(x, r * 60, 2.5, 60); }
    g.restore();
  };
  wall(0, () => {
    at(g, 90, 120, 1, 0.1, () => jelly(g, '#e79ac0')); at(g, 210, 220, 0.75, -0.12, () => jelly(g, '#c79ae0')); weed(g, 60, 360, 120, '#4d7a45'); bubbles(g, 300, 250, 5);
    at(g, 500, 200, 1.02, -0.05, () => turtle(g)); weed(g, 700, 360, 90, '#8a4f7a');
    // A shoal in the shape of one big fish, turning from green to orange.
    const greens = ['#7f9a2c', '#98a92f', '#b9a62c', '#e0982f', '#ea7f2d', '#e2552c'];
    for (let i = 0; i < 46; i++) {
      const u = (i + 0.5) / 46, v = rng(i * 3.7), wide = u < 0.2 ? 0.95 - u * 3.3 : Math.sin((u - 0.14) * Math.PI / 0.92);
      const x = 800 + u * 470, y = 176 + (((i * 5) % 9) / 8 - 0.5) * 258 * Math.max(0.18, wide);
      at(g, x, y, 0.36 + v * 0.16, (v - 0.5) * 0.25, () => chubby(g, greens[Math.min(5, Math.floor(u * 6))], '#d95f7a'));
    }
    at(g, 1500, 190, 0.95, 0.06, () => shark(g), true); weed(g, 1400, 360, 80, '#4d7a45'); at(g, 1330, 326, 0.7, 0.2, () => starfish(g, '#e4482e')); bubbles(g, 1300, 130, 4);
    at(g, 1850, 176, 0.92, 0, () => octopus(g)); weed(g, 1700, 360, 70, '#8a4f7a');
    shore(g, 2130, 1);
    at(g, 2235, 90, 0.7, 0, () => gull(g)); at(g, 2400, 170, 1, 0, () => parasol(g, '#d8382e', '#f4efe2'));
    g.fillStyle = '#2f6fb0'; g.save(); g.translate(2300, 312); g.rotate(-0.06); g.fillRect(-72, -14, 150, 34); g.fillStyle = '#f4efe2'; for (const x of [-46, 6, 58]) g.fillRect(x, -14, 14, 34); g.restore();
    at(g, 2300, 288, 0.95, 0, () => crab(g, '#e4482e', true)); inkDisc(g, 2516, 276, 34, '#e4482e', 7); disc(g, 2516, 276, 15, '#f5cf57'); for (const a of [0.8, 2.37, 3.94, 5.5]) { g.save(); g.translate(2516, 276); g.rotate(a); g.fillStyle = '#fff'; g.fillRect(16, -7, 16, 14); g.restore(); }
  });
  wall(360, () => {
    weed(g, 720, 360, 110, '#4d7a45'); at(g, 1090, 190, 0.98, -0.08, () => diver(g)); bubbles(g, 1190, 60, 2); at(g, 940, 322, 0.75, -0.2, () => starfish(g, '#f7c23c'));
    for (let i = 0; i < 24; i++) at(g, 1390 + (i % 6) * 62 + ((i / 6 | 0) % 2) * 28, 78 + (i / 6 | 0) * 52, 0.62, -0.06, () => { fish(g, 0, 0, 1.12, -1, INK, INK); fish(g, 0, 0, 1, -1, i === 15 ? '#f29a3c' : '#dbe6ea', i === 15 ? '#c3502a' : '#6d93a8'); });
    at(g, 1860, 170, 1.15, 0, () => seahorse(g, '#e88a4a')); at(g, 1960, 200, 0.85, 0, () => seahorse(g, '#c9729a'), true); bubbles(g, 1905, 100, 3);
    at(g, 2310, 176, 0.86, 0, () => whale(g)); at(g, 2170, 270, 0.72, 0, () => moray(g)); weed(g, 2480, 360, 80, '#8a4f7a');
    shore(g, 430, -1);
    at(g, 330, 70, 0.62, 0.1, () => gull(g), true);
    // A sandcastle with a flag, a bucket, and a little boat on the horizon.
    for (const [x, w, h] of [[70, 44, 70], [116, 60, 104], [176, 44, 70]]) { g.fillStyle = INK; g.fillRect(x - 5, 312 - h - 5, w + 10, h + 10); g.fillStyle = '#e8b34a'; g.fillRect(x, 312 - h, w, h); for (let i = 0; i < 3; i++) g.fillRect(x + i * (w - 10) / 2, 312 - h - 14, 10, 16); }
    g.fillStyle = INK; g.beginPath(); g.arc(146, 312, 14, Math.PI, 0); g.fill(); curve(g, 5, INK, 'M146 198 V150'); poly(g, [[146, 150], [184, 162], [146, 174]], '#e4482e');
    ink(g, [[262, 268], [326, 268], [314, 322], [274, 322]], '#2f9d8c', 6); curve(g, 6, INK, 'M264 268 Q294 226 324 268'); at(g, 236, 336, 0.5, 0.3, () => starfish(g, '#e88a4a'));
  });
}

/** Carrer del Mar's wall on a 1536 x 400 canvas, sea on the left and sand on the right: flat color, no outlines. */
export function drawBeachFromAbove(g: G) {
  const W = 1536, H = 400, wave = (x: number, c: string, k: number) => {
    g.fillStyle = c; g.beginPath(); g.moveTo(-10, -10); g.lineTo(x, -10);
    for (let y = -10; y <= H + 10; y += 8) g.lineTo(x + Math.sin(y / 62 + k) * 34 + Math.sin(y / 27 + k * 2) * 9, y);
    g.lineTo(-10, H + 10); g.fill();
  };
  g.fillStyle = '#f2d9a4'; g.fillRect(0, 0, W, H);
  wave(1010, '#e7c587', 0); wave(960, '#fbf6e8', 0.3); wave(930, '#8fdccf', 0.5); wave(800, '#3fb8b4', 1.1); wave(610, '#1b8aa0', 1.9); wave(400, '#17607f', 2.6); wave(190, '#143f63', 3.4);
  const swimmer = (x: number, y: number, a: number, cap: string, skin: string, suit: string) => at(g, x, y, 1, a, () => {
    g.globalAlpha = 0.5; oval(g, -70, 0, 34, 9, 0, '#fbf6e8'); g.globalAlpha = 1;
    curve(g, 11, skin, 'M-34 -6 L-74 -10 M-34 7 L-70 12 M10 -12 Q30 -40 58 -34 M8 12 Q-4 38 -30 44'); oval(g, -8, 0, 32, 15, 0, skin); oval(g, -22, 0, 17, 15.5, 0, suit); disc(g, 34, 0, 13, cap);
  });
  swimmer(690, 104, 0.35, '#e8573f', '#c98a5c', '#23395b'); swimmer(520, 290, -0.5, '#f4b73f', '#f0c39a', '#e8573f'); swimmer(812, 300, 2.7, '#fbf6e8', '#8a5a3c', '#f4b73f');
  // Fish made of circles and triangles.
  const flat = (x: number, y: number, s: number, a: number, c: string, d: string) => at(g, x, y, s, a, () => {
    poly(g, [[-40, 0], [-78, -30], [-78, 30]], d); g.fillStyle = c; g.beginPath(); g.moveTo(-50, 0); g.quadraticCurveTo(0, -52, 52, 0); g.quadraticCurveTo(0, 52, -50, 0); g.fill();
    g.fillStyle = d; g.beginPath(); g.arc(8, 0, 25, -Math.PI / 2, Math.PI / 2); g.arc(2, 0, 25, Math.PI / 2, -Math.PI / 2, true); g.fill(); disc(g, 34, -5, 5, '#143f63');
  });
  flat(110, 90, 1.15, 0.2, '#f4b73f', '#e8573f'); flat(250, 210, 0.85, -0.15, '#8fdccf', '#fbf6e8'); flat(90, 300, 0.95, -0.3, '#e8573f', '#f2d9a4'); flat(370, 80, 0.7, 0.3, '#fbf6e8', '#3fb8b4'); flat(330, 340, 0.75, 0, '#f4b73f', '#fbf6e8');
  // A board and its paddler.
  at(g, 640, 210, 1, -0.9, () => { oval(g, 0, 0, 92, 20, 0, '#fbf6e8'); oval(g, 0, 0, 92, 5, 0, '#e8573f'); curve(g, 8, '#23395b', 'M-4 -10 L64 -62'); disc(g, -8, 0, 17, '#23395b'); disc(g, -8, 0, 10, '#c98a5c'); });
  // Parasols, towels and a game of paddle ball.
  const shade = (x: number, y: number, r: number, a: string, b: string) => { g.globalAlpha = 0.2; disc(g, x + 13, y + 15, r, '#7a5a2a'); g.globalAlpha = 1; for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? a : b; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, i * TAU / 12, (i + 1) * TAU / 12); g.fill(); } disc(g, x, y, 5, '#23395b'); };
  const towel = (x: number, y: number, a: number, c: string, d: string, body?: string) => at(g, x, y, 1, a, () => {
    g.fillStyle = c; g.fillRect(-58, -26, 116, 52); g.fillStyle = d; for (const k of [-46, -28, 26, 44]) g.fillRect(k, -26, 8, 52);
    if (body) { curve(g, 10, body, 'M-10 -7 L-50 -9 M-10 7 L-50 9 M22 -12 L2 -20 M22 12 L2 20'); oval(g, 6, 0, 26, 13, 0, body); disc(g, 42, 0, 11, '#4a2f22'); }
  });
  shade(1120, 92, 58, '#e8573f', '#fbf6e8'); shade(1290, 300, 66, '#1b8aa0', '#f4b73f'); shade(1450, 100, 54, '#23395b', '#fbf6e8');
  towel(1240, 120, 0.25, '#3fb8b4', '#fbf6e8', '#c98a5c'); towel(1130, 262, -0.35, '#f4b73f', '#e8573f', '#f0c39a'); towel(1420, 232, 0.5, '#e8573f', '#fbf6e8'); towel(1160, 356, 0.1, '#fbf6e8', '#1b8aa0', '#8a5a3c'); towel(1440, 354, -0.2, '#1b8aa0', '#f4b73f', '#c98a5c');
  // One set of paw prints, down to the water.
  for (let i = 0; i < 9; i++) at(g, 1370 - i * 42, 190 + Math.sin(i * 0.8) * 16 + (i % 2) * 14, 0.42, -1.5, () => { g.fillStyle = '#c79a58'; oval(g, 0, 10, 17, 13); for (const [px, py] of [[-20, -7], [-7, -19], [7, -19], [20, -7]]) oval(g, px, py, 6, 8); });
}
