/*
  Pictures for the big walls (muralsGeom.ts), each drawn for this game in the spirit of a mural the
  town really has at that spot: a fish flown as a kite by a line of neighbors, fishermen putting out
  to sea, the old pier, and two abstract walls. None copies the real one.
*/
import { TAU, blob, curve, disc, oval, poly, type G, type P2 } from './artKit';

const INK = '#1d2024', CHALK = '#eeeae0';
const hash = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const at = (g: G, x: number, y: number, s: number, a: number, f: () => void, flip = false) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(flip ? -s : s, s); f(); g.restore(); };
/** A band between two wavy lines, right across the picture. */
const band = (g: G, w: number, top: (x: number) => number, bottom: (x: number) => number, c: string) => {
  g.fillStyle = c; g.beginPath();
  for (let i = 0; i <= 110; i++) g.lineTo(i * w / 110, top(i * w / 110));
  for (let i = 110; i >= 0; i--) g.lineTo(i * w / 110, bottom(i * w / 110));
  g.fill();
};

/** The fish kite's head, right across a gable end (520 x 560): the line runs from its mouth round the corner. */
export function drawKiteFish(g: G) {
  g.fillStyle = '#dfe9dc'; g.fillRect(0, 0, 520, 560);
  const edge = (x0: number, bow: number) => (y: number) => x0 + Math.sin(y / 560 * Math.PI) * bow;
  const stripe = (a: (y: number) => number, b: (y: number) => number, c: string) => {
    g.fillStyle = c; g.beginPath();
    for (let y = 0; y <= 560; y += 8) g.lineTo(a(y) + (y / 8 % 5 < 2 ? 3 : -3), y);
    for (let y = 560; y >= 0; y -= 8) g.lineTo(b(y) + (y / 8 % 5 < 2 ? 3 : -3), y);
    g.fill();
  };
  // Scales behind, then the blue collar and the head.
  for (let c = -1; c < 4; c++) for (let r = 0; r < 12; r++) { g.fillStyle = (c + r) % 3 ? '#c3d8d2' : '#a9cbd2'; g.beginPath(); g.arc(10 + c * 42, r * 50 + (c % 2) * 25, 26, -TAU / 4, TAU / 4); g.fill(); }
  stripe(edge(150, 26), edge(196, 30), '#8fc4de'); stripe(edge(196, 30), edge(270, 34), '#2c79bd'); stripe(edge(270, 34), edge(300, 36), '#1c4c86');
  blob(g, [[70, 300], [170, 270], [230, 330], [190, 420], [90, 430], [20, 370]], '#5aa3d0'); // a fin
  for (let i = 0; i < 4; i++) curve(g, 5, '#1c4c86', `M${206 - i * 6} ${312 + i * 26} Q130 ${318 + i * 26} ${54 + i * 8} ${346 + i * 16}`);
  disc(g, 408, 300, 56, INK); disc(g, 408, 300, 50, '#e4562f'); disc(g, 408, 300, 33, '#f6e9c8'); disc(g, 408, 300, 25, INK); disc(g, 418, 290, 8, '#fff');
  g.fillStyle = '#2c79bd'; g.beginPath(); g.moveTo(520, 120); g.quadraticCurveTo(452, 180, 478, 330); g.quadraticCurveTo(488, 440, 440, 560); g.lineTo(520, 560); g.fill();
  curve(g, 10, '#1c4c86', 'M520 120 Q452 180 478 330 Q488 440 440 560');
  disc(g, 494, 426, 15, INK); curve(g, 5, CHALK, 'M494 426 L520 435'); // the ring the line is tied to
}

interface Puller {
  x: number; tall: number;
  /** How far the shoulders lean back from the feet, as a share of the height. */
  lean?: number;
  hair?: 'short' | 'curls' | 'tail' | 'helmet' | 'hat' | 'bun' | 'bald';
  shirt?: 'pale' | 'dark' | 'stripes' | 'number' | 'suit';
  dark?: boolean; skirt?: boolean; belly?: boolean; guitar?: boolean; beard?: boolean;
}
/** The line's height along the wall, in canvas units: it sags a little between the pullers. */
const rope = (x: number) => 118 + Math.sin(x / 130) * 3 - 8 * Math.exp(-x / 260);
const FEET = 214;

/** One neighbor as a two-tone stencil, facing the kite (to the left) and pulling. */
function puller(g: G, { x, tall, lean = 0.3, hair = 'short', shirt = 'pale', dark = false, skirt, belly, guitar, beard }: Puller) {
  const H = tall, hip: P2 = [x + lean * H * 0.45, FEET - H * 0.47], neck: P2 = [x + lean * H * 0.95, FEET - H * 0.82], head: P2 = [neck[0] - H * 0.005, neck[1] - H * 0.1];
  const w = H * 0.085, hx = x - H * 0.2, hands: P2[] = [[hx, rope(hx)], [hx + H * 0.12, rope(hx + H * 0.12)]];
  const line = (a: P2, k: P2, b: P2) => `M${a[0]} ${a[1]} Q${k[0]} ${k[1]} ${b[0]} ${b[1]}`;
  // A limb: the pale side, then the shadow along its back.
  const limb = (a: P2, k: P2, b: P2, W: number, c: string, shade: string) => { curve(g, W, c, line(a, k, b)); g.save(); g.translate(W * 0.22, W * 0.1); curve(g, W * 0.36, shade, line(a, k, b)); g.restore(); };
  const legs = dark ? INK : CHALK, legShade = dark ? '#5b5d60' : INK, top = shirt === 'dark' || shirt === 'suit' ? INK : CHALK, topShade = top === INK ? '#5b5d60' : INK;
  const far: P2 = [x - H * 0.14, FEET], near: P2 = [x + H * 0.16, FEET];
  limb(hands[0], [neck[0] - H * 0.2, neck[1] + H * 0.12], [neck[0], neck[1] + H * 0.05], w * 0.8, top, topShade);
  for (const [foot, bend] of [[far, -0.02], [near, -0.1]] as const) {
    limb(hip, [(hip[0] + foot[0]) / 2 + bend * H, (hip[1] + FEET) / 2], foot, w * 1.25, legs, legShade);
    g.fillStyle = INK; g.beginPath(); g.ellipse(foot[0] - H * 0.03, FEET, H * 0.062, H * 0.026, -0.12, 0, TAU); g.fill();
  }
  if (skirt) poly(g, [[hip[0] - w, hip[1] - w], [hip[0] + w * 1.1, hip[1] - w * 0.5], [hip[0] + w * 1.5, hip[1] + H * 0.17], [hip[0] - w * 2, hip[1] + H * 0.16]], INK);
  const back: P2[] = [[neck[0] - w * 0.9, neck[1]], [neck[0] + w * 0.95, neck[1] + w * 0.3], [hip[0] + w * 1.1, hip[1] + w * 0.4], [hip[0] - w * 0.9, hip[1] + w * 0.4], ...(belly ? [[(hip[0] + neck[0]) / 2 - w * 2.6, hip[1] - H * 0.09] as P2] : [])];
  g.save(); g.beginPath(); for (const p of back) g.lineTo(...p); g.closePath(); g.lineJoin = 'round'; g.lineWidth = w * 0.7; g.strokeStyle = g.fillStyle = top; g.stroke(); g.fill();
  if (shirt === 'stripes') { g.clip(); for (let i = 0; i < 7; i++) { g.fillStyle = INK; g.fillRect(x - H, neck[1] + i * H * 0.058, H * 2, H * 0.026); } }
  g.restore();
  curve(g, w * 0.4, topShade, `M${neck[0] + w * 0.9} ${neck[1] + w * 0.5} L${hip[0] + w} ${hip[1]}`);
  if (shirt === 'suit') poly(g, [[neck[0] - w * 0.8, neck[1]], [neck[0] - w * 0.1, neck[1]], [neck[0] - w * 0.8, neck[1] + H * 0.14]], CHALK);
  if (guitar) at(g, (hip[0] + neck[0]) / 2 + w * 0.9, (hip[1] + neck[1]) / 2, H / 170, 0.5, () => { curve(g, 7, INK, 'M0 -14 L0 -74'); g.fillStyle = INK; g.fillRect(-7, -88, 14, 18); oval(g, 0, 22, 25, 23, 0, INK); oval(g, 0, -4, 18, 16, 0, INK); disc(g, 0, 4, 7, CHALK); });
  limb(hands[1], [neck[0] - H * 0.12, neck[1] + H * 0.24], [neck[0] + w * 0.2, neck[1] + H * 0.06], w * 0.85, top, topShade);
  if (shirt === 'number') { g.save(); g.fillStyle = INK; g.font = `900 ${H * 0.2}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('7', hip[0] + w * 0.5, hip[1] - H * 0.06); g.restore(); }
  for (const h of hands) disc(g, h[0], h[1], w * 0.55, CHALK);
  // Head in profile: a nose, a dark back of the head, and whatever is on top.
  const R = H * 0.07;
  curve(g, R * 0.8, CHALK, `M${neck[0]} ${neck[1]} L${head[0]} ${head[1]}`);
  if (hair === 'curls') for (let i = 0; i < 9; i++) disc(g, head[0] + R * 0.35 + Math.cos(i * 0.7) * R * 1.05, head[1] - R * 0.2 + Math.sin(i * 0.7) * R * 1.05, R * 0.62, INK);
  if (hair === 'tail') curve(g, R * 0.7, INK, `M${head[0] + R * 0.6} ${head[1] - R * 0.4} q${R * 1.6} ${R * 0.1} ${R * 1.5} ${R * 1.9}`);
  if (hair === 'bun') disc(g, head[0] + R * 1.15, head[1] - R * 0.75, R * 0.55, INK);
  oval(g, head[0], head[1], R * 0.92, R * 1.1, 0, CHALK); poly(g, [[head[0] - R * 0.7, head[1] - R * 0.3], [head[0] - R * 1.25, head[1] + R * 0.2], [head[0] - R * 0.7, head[1] + R * 0.35]], CHALK);
  if (hair !== 'bald') { g.fillStyle = INK; g.beginPath(); g.arc(head[0] + R * 0.12, head[1] - R * 0.1, R * 1.12, -2.35, 1.0); g.quadraticCurveTo(head[0] + R * 0.35, head[1], head[0] - R * 0.7, head[1] - R * 0.72); g.fill(); }
  if (beard) { g.fillStyle = INK; g.beginPath(); g.arc(head[0], head[1] + R * 0.15, R * 0.98, 0.1, 2.6); g.fill(); }
  if (hair === 'helmet') { g.fillStyle = CHALK; g.beginPath(); g.arc(head[0], head[1] - R * 0.35, R * 1.25, Math.PI, TAU); g.fill(); curve(g, R * 0.24, INK, `M${head[0] - R * 1.6} ${head[1] - R * 0.3} L${head[0] + R * 1.3} ${head[1] - R * 0.3} M${head[0]} ${head[1] - R * 1.5} l0 ${R}`); }
  if (hair === 'hat') { curve(g, R * 0.3, INK, `M${head[0] - R * 1.7} ${head[1] - R * 0.5} L${head[0] + R * 1.6} ${head[1] - R * 0.7}`); poly(g, [[head[0] - R, head[1] - R * 0.5], [head[0] - R * 0.8, head[1] - R * 1.5], [head[0] + R * 0.9, head[1] - R * 1.6], [head[0] + R, head[1] - R * 0.6]], INK); }
  disc(g, head[0] - R * 0.5, head[1] - R * 0.1, R * 0.13, INK); curve(g, R * 0.14, INK, `M${head[0] - R * 0.75} ${head[1] + R * 0.6} l${R * 0.4} ${R * 0.05}`);
}

const LINE: Puller[] = [
  { x: 130, tall: 172, lean: 0.24, shirt: 'pale', beard: true }, { x: 268, tall: 160, lean: 0.3, hair: 'tail', shirt: 'stripes', dark: true }, { x: 420, tall: 168, lean: 0.34, hair: 'bun', shirt: 'dark', skirt: true },
  { x: 560, tall: 170, lean: 0.24, hair: 'short', shirt: 'pale', dark: true, guitar: true },
  { x: 770, tall: 178, lean: 0.34, shirt: 'number' }, { x: 905, tall: 162, lean: 0.28, hair: 'curls', shirt: 'pale', dark: true }, { x: 1020, tall: 118, lean: 0.4, shirt: 'stripes' }, { x: 1110, tall: 108, lean: 0.36, hair: 'tail', shirt: 'dark', skirt: true },
  { x: 1300, tall: 172, lean: 0.36, hair: 'helmet', shirt: 'pale' }, { x: 1440, tall: 158, lean: 0.24, hair: 'bun', shirt: 'pale', skirt: true, belly: true }, { x: 1580, tall: 174, lean: 0.32, shirt: 'suit', dark: true },
  { x: 1735, tall: 160, lean: 0.2, hair: 'hat', shirt: 'stripes', beard: true },
  { x: 1930, tall: 112, lean: 0.42, hair: 'curls', shirt: 'number', dark: true }, { x: 2020, tall: 122, lean: 0.36, shirt: 'pale' }, { x: 2110, tall: 104, lean: 0.4, hair: 'bun', shirt: 'stripes', skirt: true }, { x: 2240, tall: 176, lean: 0.36, hair: 'bald', shirt: 'dark', beard: true },
  { x: 2400, tall: 166, lean: 0.3, hair: 'hat', shirt: 'pale', skirt: true }, { x: 2560, tall: 172, lean: 0.38, hair: 'curls', shirt: 'stripes', dark: true },
];
/** Neighbors in a line, holding the kite's string: a strip 2920 x 224 on a clear ground, over blocks. */
export function drawKiteLine(g: G) {
  g.clearRect(0, 0, 2920, 224);
  // Patches where somebody painted over older scrawls.
  for (const [x, y, w, h] of [[60, 60, 190, 90], [470, 96, 150, 84], [840, 30, 260, 110], [1390, 70, 210, 120], [1880, 50, 330, 80], [2480, 80, 170, 96]]) { g.globalAlpha = 0.4; g.fillStyle = '#e6dcc0'; g.fillRect(x, y, w, h); g.globalAlpha = 1; }
  let d = `M0 ${rope(0)}`; for (let x = 20; x <= 2796; x += 20) d += ` L${x} ${rope(x)}`;
  curve(g, 4.5, CHALK, d);
  for (const p of LINE) puller(g, p);
  // Last on the line, with it between her teeth: Millie, in her red harness.
  at(g, 2798, 158, 1, 0, () => {
    curve(g, 9, INK, 'M28 18 L16 54 M40 20 L34 54 M84 10 L86 54 M94 8 L104 54'); curve(g, 6, INK, 'M96 -8 Q122 -26 114 -46');
    blob(g, [[16, -10], [52, -12], [98, -14], [106, 8], [86, 24], [60, 14], [34, 30], [14, 14]], INK); curve(g, 17, INK, 'M28 -4 L8 -26');
    blob(g, [[14, -46], [18, -26], [-6, -22], [-22, -30], [-18, -40]], INK); blob(g, [[4, -46], [18, -46], [24, -26], [16, -20], [8, -34]], '#33373b');
    blob(g, [[14, 0], [24, 2], [24, 20], [16, 18]], CHALK);
    for (let i = 0; i < 46; i++) { const leg = i % 4, y = 18 + hash(i + 5) * 32, x = [25 - (y - 18) * 0.3, 38 - (y - 18) * 0.15, 85, 95 + (y - 8) * 0.18][leg]; disc(g, x + (hash(i) - 0.5) * 6, y, 1.3, '#8e9396'); }
    for (let i = 0; i < 16; i++) disc(g, 42 + hash(i + 90) * 52, -4 + hash(i + 130) * 16, 1.2, '#6f7478');
    curve(g, 6, '#cf3b33', 'M22 -14 Q34 6 26 26 M28 2 L58 0'); disc(g, -2, -36, 2.4, CHALK); curve(g, 4.5, CHALK, 'M-20 -39 L-6 -28');
  });
}

/** Fishermen putting out on a gray morning, watched by an old man with a pipe (1500 x 660, black and white). */
export function drawFishermen(g: G) {
  const sky = g.createLinearGradient(0, 0, 0, 400); sky.addColorStop(0, '#4d5256'); sky.addColorStop(1, '#c4c7c6');
  g.fillStyle = sky; g.fillRect(0, 0, 1500, 660);
  for (let i = 0; i < 16; i++) { g.globalAlpha = 0.22; oval(g, hash(i) * 1500, 40 + hash(i + 40) * 230, 120 + hash(i + 9) * 170, 16 + hash(i + 5) * 26, -0.08, i % 3 ? '#e9eae8' : '#3a3e42'); } g.globalAlpha = 1;
  blob(g, [[-60, 370], [90, 320], [230, 350], [380, 326], [520, 366], [620, 400], [-60, 410]], '#7b8184');
  band(g, 1500, () => 380, () => 660, '#565c61');
  for (let i = 0; i < 46; i++) { const y = 392 + i * 5, x = hash(i + 3) * 1400; curve(g, 2 + i * 0.05, i % 2 ? '#8d9396' : '#3d4348', `M${x} ${y} q30 -6 60 0 t60 0`); }
  // The beach, and foam where the bow meets the water.
  blob(g, [[-60, 560], [160, 530], [420, 560], [620, 600], [800, 640], [860, 720], [-60, 720]], '#a9aba7'); for (let i = 0; i < 60; i++) disc(g, hash(i + 70) * 620, 580 + hash(i + 170) * 80, 1.6, '#74777a');
  // The boat: hull, strakes, mast and a furled lateen sail on its yard.
  curve(g, 13, '#2a2d30', 'M452 470 L560 30'); curve(g, 11, '#33373a', 'M70 60 L640 260'); curve(g, 3, '#33373a', 'M556 40 L200 440 M556 40 L748 440');
  blob(g, [[60, 44], [200, 84], [420, 160], [630, 246], [600, 276], [400, 206], [210, 130], [70, 82]], '#e8e6df'); for (let i = 0; i < 9; i++) curve(g, 4, '#777b7d', `M${104 + i * 56} ${62 + i * 20} q14 22 2 36`);
  g.fillStyle = '#24272a'; g.beginPath(); g.moveTo(150, 402); g.quadraticCurveTo(440, 500, 806, 440); g.quadraticCurveTo(770, 580, 600, 590); g.quadraticCurveTo(330, 590, 216, 520); g.quadraticCurveTo(170, 470, 150, 402); g.fill();
  curve(g, 9, '#d9d8d2', 'M154 408 Q440 506 804 446'); curve(g, 4, '#6a6e71', 'M174 450 Q440 540 784 490 M204 494 Q440 566 740 532'); oval(g, 744, 482, 13, 8, -0.2, '#d9d8d2'); disc(g, 746, 482, 4, INK);
  for (const [x, y, r] of [[640, 606, 46], [700, 590, 52], [764, 604, 44], [820, 592, 34], [590, 622, 34], [860, 612, 24], [730, 626, 60]]) disc(g, x, y, r, '#f1f0eb'); for (let i = 0; i < 22; i++) disc(g, 600 + hash(i + 300) * 300, 520 + hash(i + 330) * 70, 3 + hash(i) * 4, '#f1f0eb');
  // The crew: two aboard, one at the oar, four at the hull with rollers under it.
  const man = (x: number, y: number, s: number, lean: number, flip = false, bare = false) => at(g, x, y, s, lean, () => {
    curve(g, 13, '#33373a', 'M0 -44 L-13 0 M0 -44 L14 0'); poly(g, [[-15, -90], [15, -90], [12, -40], [-12, -40]], bare ? '#dcdad3' : '#8a8e90'); curve(g, 10, bare ? '#dcdad3' : '#8a8e90', 'M8 -84 Q34 -72 44 -58'); disc(g, 48, -56, 6, '#cfccc3');
    disc(g, 4, -104, 12, '#cfccc3'); g.fillStyle = '#202326'; g.beginPath(); g.arc(3, -108, 13, Math.PI, TAU); g.fill(); curve(g, 4, '#202326', 'M8 -108 l14 2');
  }, flip);
  man(290, 450, 0.95, 0.05); man(380, 474, 1, -0.1, true, true); man(640, 474, 1, 0.08); curve(g, 7, '#d9d8d2', 'M672 414 L870 548');
  man(150, 590, 1.1, 0.42, false, true); man(236, 620, 1.15, 0.36); man(350, 636, 1.15, 0.3, false, true); man(500, 640, 1.1, -0.34, true);
  curve(g, 17, '#6a6e71', 'M120 628 L330 652 M420 652 L590 644'); curve(g, 5, '#b9bab6', 'M122 624 L330 648');
  // Gulls.
  const gull = (x: number, y: number, s: number, a: number) => at(g, x, y, s, a, () => { blob(g, [[-20, 0], [10, -9], [40, -2], [10, 10]], '#f6f5f1'); blob(g, [[0, -4], [-26, -40], [-78, -46], [-40, -18]], '#f6f5f1'); blob(g, [[12, -6], [30, -46], [82, -62], [48, -22]], '#dfdfda'); poly(g, [[-78, -46], [-58, -48], [-58, -38]], INK); poly(g, [[82, -62], [62, -58], [66, -48]], INK); poly(g, [[38, -4], [52, 0], [38, 4]], '#8a8e90'); disc(g, 31, -3, 2, INK); });
  gull(760, 130, 1.1, -0.1); gull(910, 220, 0.8, 0.14); gull(700, 270, 0.62, 0);
  // The old man: jacket, tie, brushed-back hair, mustache, and a pipe held to his mouth.
  const face = '#c9c6bd', shade = '#8f8f8a', dark = '#2a2d30';
  blob(g, [[1010, 720], [1050, 540], [1150, 470], [1390, 470], [1500, 540], [1560, 720]], dark); poly(g, [[1196, 452], [1330, 452], [1316, 580], [1262, 660], [1204, 580]], '#efeee9'); poly(g, [[1248, 500], [1284, 500], [1294, 660], [1240, 660]], '#4a4e52');
  poly(g, [[1186, 470], [1160, 540], [1230, 660], [1190, 660], [1110, 540]], '#474b4f'); poly(g, [[1340, 470], [1376, 540], [1300, 660], [1350, 660], [1420, 540]], '#474b4f');
  blob(g, [[1176, 420], [1350, 410], [1346, 500], [1262, 540], [1190, 490]], shade);
  blob(g, [[1146, 190], [1250, 110], [1366, 160], [1396, 280], [1374, 400], [1290, 476], [1204, 464], [1150, 380], [1132, 280]], face);
  blob(g, [[1300, 140], [1396, 180], [1404, 300], [1380, 410], [1300, 474], [1340, 340]], shade); oval(g, 1396, 306, 21, 38, 0.1, shade); curve(g, 5, dark, 'M1392 284 q16 18 0 44');
  blob(g, [[1130, 210], [1160, 120], [1260, 76], [1370, 106], [1420, 200], [1410, 290], [1384, 270], [1368, 190], [1290, 150], [1190, 166]], '#e6e4dd'); for (let i = 0; i < 6; i++) curve(g, 4, '#a3a5a3', `M${1160 + i * 34} ${152 - i * 5} Q${1260 + i * 22} ${92 + i * 6} ${1384 + i * 4} ${170 + i * 18}`);
  for (const [x, w] of [[1196, 28], [1294, 32]] as const) { oval(g, x, 280, w, 12, 0, '#efeee9'); disc(g, x - 4, 280, 11, dark); disc(g, x - 8, 276, 3.4, '#fff'); curve(g, 6, dark, `M${x - w - 4} 272 q${w} -16 ${w * 2 + 6} 2`); curve(g, 11, '#6d6f6e', `M${x - w - 8} 246 q${w} -18 ${w * 2 + 14} 2`); curve(g, 3, shade, `M${x - w} 300 q${w} 12 ${w * 2} 0`); }
  blob(g, [[1230, 270], [1218, 340], [1196, 362], [1240, 374], [1262, 352], [1252, 280]], '#b0aea6'); curve(g, 4, '#7b7b77', 'M1200 364 q20 12 48 4');
  blob(g, [[1168, 396], [1232, 376], [1312, 392], [1296, 416], [1232, 404], [1180, 418]], '#e6e4dd'); curve(g, 6, dark, 'M1192 420 q44 10 90 -4'); curve(g, 4, shade, 'M1326 350 q18 40 -4 78 M1160 350 q-6 36 14 60');
  curve(g, 15, dark, 'M1206 420 L1110 446'); blob(g, [[1064, 410], [1122, 410], [1118, 474], [1092, 494], [1066, 476]], dark); oval(g, 1093, 412, 29, 9, 0, '#8a8e90');
  blob(g, [[1040, 480], [1120, 456], [1168, 480], [1160, 560], [1130, 660], [1040, 670], [1010, 560]], face); for (let i = 0; i < 4; i++) curve(g, 19, i % 2 ? '#bdbab1' : face, `M${1146 - i * 4} ${484 + i * 26} Q1080 ${462 + i * 26} 1040 ${486 + i * 26}`); curve(g, 4, '#7b7b77', 'M1146 498 Q1084 478 1044 500 M1140 526 Q1080 504 1042 526 M1136 552 Q1080 530 1040 552');
  for (const [d, w, a] of [['M1092 400 C1040 330 1130 290 1060 220 S1090 110 1010 60', 34, 0.3], ['M1092 400 C1060 340 1110 300 1080 240 S1120 150 1060 90', 15, 0.55], ['M1090 404 C1020 370 1040 310 980 270 S960 180 900 150', 22, 0.25]] as const) { g.globalAlpha = a; curve(g, w, '#f6f5f1', d); } g.globalAlpha = 1;
}

/** The old oil pier by day and by dusk, with swimmers, divers and a boat (1960 x 500). */
export function drawPier(g: G) {
  const W = 1960, dusk = (x: number) => x / W, sky = g.createLinearGradient(0, 0, W, 0);
  for (const [k, c] of [[0, '#8fd0dd'], [0.42, '#cfe6d4'], [0.66, '#f8cf7f'], [0.84, '#ee7f55'], [1, '#a8436a']] as const) sky.addColorStop(k, c);
  g.fillStyle = sky; g.fillRect(0, 0, W, 500);
  disc(g, 1510, 226, 92, '#f7a95c'); disc(g, 1510, 226, 72, '#fff0b8');
  for (const [x, y, s] of [[180, 70, 1], [620, 46, 0.8], [1000, 92, 0.7]]) for (const [dx, dy, r] of [[-46, 6, 22], [-14, -8, 32], [24, -4, 28], [54, 8, 18]]) disc(g, x + dx * s, y + dy * s, r * s, '#f4f8f3');
  const sea = g.createLinearGradient(0, 0, W, 0); sea.addColorStop(0, '#1f9aa6'); sea.addColorStop(0.55, '#1a6f8f'); sea.addColorStop(1, '#3a2f63');
  g.fillStyle = sea; g.fillRect(0, 262, W, 238);
  for (let i = 0; i < 9; i++) { g.fillStyle = '#fbd98a'; g.fillRect(1510 - 96 + i * 9, 272 + i * 23, 192 - i * 18, 7); }
  for (let r = 0; r < 7; r++) for (let i = 0; i < 16; i++) { const x = i * 128 + (r % 2) * 64 + hash(r * 20 + i) * 30, y = 282 + r * 30; g.globalAlpha = 0.5; curve(g, 4, dusk(x) > 0.6 ? '#e98f7a' : '#8fdad6', `M${x} ${y} q16 -10 32 0 t32 0`); } g.globalAlpha = 1;
  // The pier runs out from the left, its legs getting shorter, to the wider head at the end.
  const deck = (x: number) => 176 + x * 0.032, C = '#2b3040';
  poly(g, [[0, deck(0)], [1380, deck(1380)], [1380, deck(1380) + 9], [0, deck(0) + 24]], C);
  for (let i = 0; i < 15; i++) { const x = 40 + i * 94, w = 20 - i * 0.8, foot = 446 - i * 9.4; for (const s of [0, w * 1.9]) { g.fillStyle = s ? '#3a4156' : C; g.fillRect(x + s, deck(x) + 8, w * 0.8, foot - deck(x)); } curve(g, w * 0.32, C, `M${x} ${deck(x) + 60} L${x + w * 2.6} ${foot - 34} M${x + w * 2.6} ${deck(x) + 60} L${x} ${foot - 34}`); g.globalAlpha = 0.6; curve(g, 5, '#e8f6f2', `M${x - 14} ${foot + 9} q${w * 1.4 + 14} -9 ${w * 2.8 + 28} 0`); g.globalAlpha = 1; }
  for (let i = 0; i < 56; i++) { const x = i * 24.6; g.fillStyle = C; g.fillRect(x, deck(x) - 34 + x * 0.011, 3, 34 - x * 0.011); } curve(g, 4, C, `M0 ${deck(0) - 34} L1380 ${deck(1380) - 19}`); curve(g, 2.5, C, `M0 ${deck(0) - 18} L1380 ${deck(1380) - 10}`);
  g.fillStyle = C; g.fillRect(1330, deck(1380) - 4, 104, 20); for (const x of [1338, 1378, 1418]) g.fillRect(x, deck(1380), 9, 96);
  // People on it, one of them going off the side.
  const folk = (x: number, y: number, s: number, c: string, arm = '') => at(g, x, y, s, 0, () => { curve(g, 6, C, 'M-3 -16 L-5 0 M3 -16 L5 0'); g.fillStyle = c; g.beginPath(); g.roundRect(-8, -36, 16, 22, 5); g.fill(); disc(g, 0, -43, 7, '#a9694a'); if (arm) curve(g, 4, '#a9694a', arm); });
  for (const [x, c] of [[150, '#e8573f'], [182, '#f4e3b0'], [420, '#f4b73f'], [690, '#f4f1ea'], [716, '#d64f7a'], [960, '#f4b73f'], [1180, '#f4f1ea']] as const) folk(x, deck(x) + 1, 1.05 - x * 0.0003, c, x === 420 ? 'M6 -32 L22 -46' : '');
  at(g, 560, 268, 1.25, 2.5, () => { curve(g, 7, '#a9694a', 'M-3 -14 L-4 12 M3 -14 L5 12 M-6 -36 L-9 -62 M6 -36 L9 -62'); g.fillStyle = '#e8573f'; g.beginPath(); g.roundRect(-8, -38, 16, 26, 5); g.fill(); disc(g, 0, -47, 8, '#a9694a'); });
  curve(g, 3.5, '#eaf6f2', 'M520 226 Q540 206 566 214 M588 224 Q606 236 610 256');
  for (const [x, y] of [[270, 420], [860, 444], [1100, 408]]) { disc(g, x, y, 11, '#a9694a'); g.fillStyle = '#e8573f'; g.beginPath(); g.arc(x, y - 2, 12, Math.PI, TAU); g.fill(); curve(g, 7, '#a9694a', `M${x + 14} ${y + 8} q18 -30 36 -6`); curve(g, 4, '#e8f6f2', `M${x - 34} ${y + 13} q18 -8 36 0 t36 0`); }
  // A sail, and a shoal under the near legs.
  poly(g, [[1700, 336], [1830, 336], [1804, 362], [1722, 362]], '#f4f1ea'); poly(g, [[1762, 200], [1762, 326], [1846, 326]], '#fbe9c4'); poly(g, [[1752, 224], [1752, 326], [1694, 326]], '#e8573f'); curve(g, 5, C, 'M1757 192 L1757 336');
  for (let i = 0; i < 26; i++) { const x = 380 + hash(i + 11) * 1000, y = 462 + hash(i + 60) * 30; oval(g, x, y, 14, 4.5, 0, '#cfe9e6'); poly(g, [[x - 12, y], [x - 21, y - 5], [x - 21, y + 5]], '#cfe9e6'); }
  for (const [x, y, s] of [[860, 110, 1.1], [940, 74, 0.8], [1240, 84, 0.9]]) curve(g, 6 * s, '#f8f6ee', `M${x - 34 * s} ${y - 8 * s} q17 ${-16 * s} 34 ${8 * s} q17 ${-24 * s} 34 ${-8 * s}`);
}

/** Long bands that swell and thin along the wall (1760 x 288). */
export function drawBands(g: G) {
  const W = 1760, C = ['#f0c79c', '#1f7a72', '#f5f0e2', '#8c1f3a', '#f0b48f', '#0f5c5c', '#8fd0b5', '#d99a3c', '#f5f0e2', '#5fae9c', '#8c1f3a', '#f0c79c'];
  const edge = (i: number) => (x: number) => i * 288 / C.length + Math.sin(x / (210 + i * 17) + i * 1.9) * 17 + Math.sin(x / 520 + i * 0.8) * 13;
  g.fillStyle = C[0]; g.fillRect(0, 0, W, 288);
  C.forEach((c, i) => band(g, W, i ? edge(i) : () => 0, () => 288, c));
  // Long wedges that slide in between the bands.
  for (const [x, y, w, h, c] of [[120, 74, 700, 20, '#f5f0e2'], [820, 40, 760, 22, '#0f5c5c'], [300, 196, 820, 20, '#8c1f3a'], [1000, 168, 700, 24, '#f5f0e2'], [60, 250, 520, 16, '#0f5c5c']] as const) poly(g, [[x, y], [x + w * 0.7, y - h * 0.6], [x + w, y + h * 0.2], [x + w * 0.6, y + h]], c);
}

/** Rings, a beam and a long black wave on gray (1200 x 360). */
export function drawRings(g: G) {
  g.fillStyle = '#93989a'; g.fillRect(0, 0, 1200, 360);
  for (let i = 0; i < 26; i++) { g.globalAlpha = 0.1; oval(g, hash(i) * 1200, hash(i + 50) * 360, 60 + hash(i + 9) * 90, 26, 0.2, i % 2 ? '#b2b6b6' : '#7d8285'); } g.globalAlpha = 1;
  const ring = (x: number, y: number, r: number, w: number, c: string) => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
  g.globalAlpha = 0.65; disc(g, 470, 232, 116, '#c9b79a'); disc(g, 350, 96, 62, '#cfa79c'); g.globalAlpha = 1;
  poly(g, [[560, 20], [1200, 208], [1200, 320], [520, 118]], '#f0d9ae'); g.globalAlpha = 0.5; poly(g, [[760, 178], [980, 246], [820, 340]], '#c79f98'); g.globalAlpha = 1;
  ring(180, 170, 108, 27, '#f0d9ae'); ring(1052, 92, 52, 15, '#1f7a72'); disc(g, 1052, 92, 20, '#e0903c');
  g.save(); g.beginPath(); for (const [x, y] of [[372, 106], [420, 60], [530, 48], [580, 74], [548, 120], [470, 128], [436, 172], [392, 166]]) g.lineTo(x, y); g.closePath(); g.fillStyle = '#b3a4c4'; g.fill(); g.clip(); for (let i = 0; i < 17; i++) curve(g, 4, '#3a3348', `M${360 + i * 14} 30 q22 40 -4 76 t6 80`); g.restore();
  curve(g, 21, INK, 'M90 304 C260 226 420 330 640 300 S880 264 930 300'); disc(g, 60, 320, 19, '#e0903c');
  for (let i = 0; i < 4; i++) curve(g, 6, '#f5f0e2', `M${880 + i * 8} ${322 + i * 11} q38 -14 76 0 t76 0 t76 0`);
}
