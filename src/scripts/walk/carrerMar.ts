/*
  The house fronts on Carrer del Mar and round Plaça de la Vila, after walking videos (one from July 2024):
  narrow houses of two to five floors, no two alike, with a dark or bright shop frame filling the ground
  floor. (The square's bank, sausage bar, arcade and hall are in vila.ts.) Which house
  has what is data (`front` on the blocks in data/seafront.json); this file draws one front from it.
  Boxes go into the district's vertex-colored builder and windows into its instanced parts, so a
  house costs no draw call of its own. The boards, the hanging signs and the painted panels share
  one canvas and one mesh (`makeMarSigns`). Every business here is made up.
*/
import * as THREE from 'three';
import type { BlockBuildCtx, BlockDef, Face } from './layout';
import { emitGroundBay } from './shopfronts';
import type { Trade } from './shopTrades';
import { noBack } from './shopfronts';
import { M, box, cyl, rod, shadowed } from './models';
import { emitVilaGround, emitVilaModern } from './vila';
import { emitLayret, isLayret, isWhole, type LayretKind } from './layret';
import { SIGN_OUT, emitPujol, isPujol, isWholePujol, type PujolKind } from './pujolFronts';
import { emitRamblaFront, isRamblaFront, type RamblaKind } from './ramblaFronts';
import { emitDaltVilaFront, isDaltVilaFront, type DaltVilaKind } from './daltVilaFronts';

export interface StreetFront {
  face: Face;
  /** What fills the ground floor when it is not a shop (vila.ts, layret.ts, pujolFronts.ts, ramblaFronts.ts, daltVilaFronts.ts). Some of these draw the whole front. */
  kind?: 'bank' | 'bar' | 'hall' | 'modern' | LayretKind | PujolKind | RamblaKind | DaltVilaKind;
  /** Tall balcony windows, low wide ones, a steel grid, one long band, round arches, or none (a dotted panel). */
  windows: 'french' | 'wide' | 'grid' | 'strip' | 'arch' | 'dots';
  /** How many windows stand side by side. */
  cols?: number;
  /** An iron balcony to each window, one along the whole front, a stone one, or a glazed green bay. */
  balcony?: 'iron' | 'long' | 'stone' | 'bay';
  shutters?: boolean;
  top: 'cornice' | 'balustrade' | 'tiles' | 'edge';
  /** The shop's frame. */
  base: string;
  trade?: Trade;
  /** The name over the shop; without one the shutter is down. */
  sign?: string;
  ink?: string;
  /** Behind the name, when it is not the frame's own color. */
  board?: string;
  /** The band over the shop, when it is not the frame's color. */
  fascia?: string;
  font?: 'serif' | 'script' | 'caps';
  /** One of the five cloths of shopfronts.ts. */
  awning?: number;
  /** The end of the front with the door to the flats. */
  door?: 'lo' | 'hi';
  blade?: 'cup' | 'shoe' | 'scissors' | 'phone' | 'hex' | 'cross' | 'glasses' | 'camera';
}

/** What layout.ts builds its own fronts from. */
export interface FrontParts {
  reveal: THREE.BufferGeometry; win: THREE.BufferGeometry; slab: THREE.BufferGeometry; rail: THREE.BufferGeometry;
  shutter: THREE.BufferGeometry; shutterMat: THREE.Material;
  mtx: (x: number, y: number, z: number, ry?: number, sx?: number, sy?: number, sz?: number) => THREE.Matrix4;
}

const GROUND = 4.2, FLOOR = 3.05, FASCIA = 2.8, FASCIA_TOP = 3.95;
const hex = (s: string) => parseInt(s.slice(1), 16);
const shade = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();
/** Where the shop's opening lies along the front, clear of the door to the flats. */
const opening = (b: BlockDef, f: StreetFront): [number, number] => {
  const { a0, a1 } = frontPlane(b, f);
  return [a0 + (f.door === 'lo' ? 1.75 : 0.3), a1 - (f.door === 'hi' ? 1.75 : 0.3)];
};

/** A block's fronts: a corner house can have two. */
export const frontsOf = (b: Pick<BlockDef, 'front'>): StreetFront[] => (b.front ? [b.front].flat() : []);
/** Where a front lies: from a0 to a1 along the street, on the plane `wall`, which faces the way of `n`. */
function frontPlane(b: BlockDef, f: StreetFront) {
  const along = f.face === '+z' || f.face === '-z', n = f.face[0] === '+' ? 1 : -1;
  const [a0, a1] = along ? [b.x0, b.x1] : [b.z0, b.z1], wall = along ? (n > 0 ? b.z1 : b.z0) : n > 0 ? b.x1 : b.x0;
  return { along, n, a0, a1, wall, ry: along ? (n > 0 ? 0 : Math.PI) : (n * Math.PI) / 2 };
}
/** What vila.ts draws with: see `emitStreetFront`. */
export interface FrontTools {
  put: (s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, c: number) => void;
  at: (s: number, y: number, out: number, sx?: number, sy?: number, sz?: number) => THREE.Matrix4;
  glass: (s: number, y: number, sx: number, sy: number, out?: number) => void;
  bay: (kind: 'shop' | 'closed' | 'door', s: number, pitch: number, trade?: Trade, out?: number) => void;
  /** Adds a round post's collider at `s`, `out` from the wall. */
  post: (s: number, out: number, half: number, top: number) => void;
  a0: number; a1: number; h: number; floors: number; color: number; trim: number;
}

const fanGeo = () => noBack(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 14, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2));
const hoodGeo = () => new THREE.TorusGeometry(0.63, 0.09, 5, 14, Math.PI);
/** The pale stone round the windows. */
const stone = () => M(0xe7e0d0, 0.85);

export function emitStreetFront(b: BlockDef, f: StreetFront, h: number, ctx: BlockBuildCtx, p: FrontParts) {
  const { builder, inst } = ctx, Y = ctx.groundY + (b.baseY ?? 0), { along, n, a0, a1, wall, ry } = frontPlane(b, f), dir = along ? n : -n;
  const W = a1 - a0, mid = (a0 + a1) / 2, base = hex(f.base), color = hex(b.color), trim = shade(color, 0.84);
  /** A box on the front: along the street, up, and out from the wall. */
  const put = (s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, c: number) => {
    const lo = Math.min(wall + n * o0, wall + n * o1), hi = Math.max(wall + n * o0, wall + n * o1);
    if (along) builder.addBox(s0, Y + y0, lo, s1, Y + y1, hi, c); else builder.addBox(lo, Y + y0, s0, hi, Y + y1, s1, c);
  };
  const at = (s: number, y: number, out: number, sx = 1, sy = 1, sz = 1) =>
    (along ? p.mtx(s, Y + y, wall + n * out, ry, sx, sy, sz) : p.mtx(wall + n * out, Y + y, s, ry, sx, sy, sz));
  /** Lit or dark by the spot, not by the shared random numbers. */
  const lit = (s: number, y: number) => Math.abs(Math.sin(s * 12.9 + y * 78.2)) < 0.5;
  const glass = (s: number, y: number, sx: number, sy: number, out = 0.05) =>
    inst.add(lit(s, y) ? 'winL' : 'winD', p.win, lit(s, y) ? ctx.litWindowMat : ctx.darkWindowMat, at(s, y, out, sx, sy), false);

  /** A shop window, shutter or door from shopfronts.ts. */
  const bay = (kind: 'shop' | 'closed' | 'door', s: number, pitch: number, trade?: Trade, out = 0, awning?: number) =>
    emitGroundBay(inst, { kind, bay: 0, seed: 0, x: along ? s : wall, z: along ? wall : s, ry, pitch, fixed: trade, noSign: true, awning },
      (off, y, o, ...k) => at(s + dir * off, y, o + out, ...k));
  const tools: FrontTools = {
    put, at, glass, bay, a0, a1, h, floors: b.floors, color, trim,
    post: (s, out, half, top) => {
      const [x, z] = along ? [s, wall + n * out] : [wall + n * out, s];
      ctx.boxes.push({ x0: x - half, x1: x + half, z0: z - half, z1: z + half, top: Y + top, kind: 'pillar' });
    },
  };
  if (f.kind === 'modern') { emitVilaModern(tools); return; }
  if (isLayret(f.kind) && isWhole(f.kind)) { emitLayret(f.kind, tools); return; }

  if (isPujol(f.kind) && isWholePujol(f.kind)) { emitPujol(f.kind, tools, base); return; }
  if (isRamblaFront(f.kind)) { emitRamblaFront(f.kind, tools, base); return; }
  if (isDaltVilaFront(f.kind)) { emitDaltVilaFront(f.kind, tools); return; }

  // ---- The shop ----
  if (isPujol(f.kind)) emitPujol(f.kind, tools, base);
  else if (isLayret(f.kind)) emitLayret(f.kind, tools);
  else if (f.kind) emitVilaGround(f.kind, tools);
  else {
    const [o0, o1] = opening(b, f), om = (o0 + o1) / 2;
    put(a0 + 0.06, a1 - 0.06, FASCIA, FASCIA_TOP, 0, 0.16, f.fascia ? hex(f.fascia) : base);
    put(a0 + 0.06, o0, 0, FASCIA, 0, 0.14, base);
    put(o1, a1 - 0.06, 0, FASCIA, 0, 0.14, base);
    put(o0, o1, 0, 0.14, 0, 0.12, shade(base, 0.7));
    if (f.door) bay('door', f.door === 'lo' ? a0 + 0.92 : a1 - 0.92, 1.6, undefined, 0.13);
    bay(f.sign ? 'shop' : 'closed', om, (o1 - o0) / 0.82, f.trade, 0, f.awning);
  }

  // ---- The floors above ----
  const cols = f.cols ?? Math.max(1, Math.round(W / 2.3)), pitch = (W - 0.5) / cols;
  for (let fl = 0; fl < b.floors; fl++) {
    const y = GROUND + fl * FLOOR + 1.15, lo = GROUND + fl * FLOOR;
    if (f.windows === 'dots') break;
    if (f.windows === 'strip') {
      glass(mid, y + 0.1, (W - 0.8) / 1.1, 0.62);
      for (let s = a0 + 0.4; s <= a1 - 0.39; s += (W - 0.8) / 4) put(s - 0.05, s + 0.05, y - 0.55, y + 0.75, 0, 0.16, shade(color, 0.6));
      put(a0 + 0.1, a1 - 0.1, y - 0.72, y - 0.52, 0, 0.3, trim);
      put(a0 + 0.1, a1 - 0.1, y + 0.72, y + 0.92, 0, 0.42, trim);
      continue;
    }
    const gallery = f.balcony === 'bay' && fl === 0;
    for (let c = 0; c < cols && !gallery; c++) {
      const s = a0 + 0.25 + pitch * (c + 0.5);
      if (f.windows === 'grid' || f.windows === 'wide') {
        const w = Math.min(pitch - 0.45, f.windows === 'grid' ? 2.6 : 1.9), tall = f.windows === 'grid' ? 1 : 0.68;
        const wy = f.windows === 'grid' ? y : y + 0.22;
        inst.add(ctx.paleReveals ? 'reveal' : 'marReveal', p.reveal, stone, at(s, wy, 0, w / 1.1, tall, 0.6));
        glass(s, wy, w / 1.1, tall);
        const bars = f.windows === 'grid' ? 3 : 2;
        for (let k = 1; k < bars; k++) put(s - w / 2 + (w * k) / bars - 0.03, s - w / 2 + (w * k) / bars + 0.03, wy - tall, wy + tall, 0.06, 0.14, 0x3b4248);
        if (f.windows === 'grid') put(s - w / 2, s + w / 2, wy + 0.32, wy + 0.38, 0.06, 0.14, 0x3b4248);
        else put(s - w / 2 - 0.15, s + w / 2 + 0.15, wy - tall - 0.18, wy - tall - 0.08, 0, 0.26, trim);
      } else {
        const arch = f.windows === 'arch', tall = arch ? 0.8 : 1, wy = arch ? y - 0.2 : y;
        if (arch) {
          inst.add('marFan', fanGeo, () => M(0x232c38, 0.15, 0.3), at(s, wy + 0.8, 0.05), false);
          inst.add('marHood', hoodGeo, stone, at(s, wy + 0.8, 0.1), false);
          for (const e of [-1, 1]) put(s + e * 0.63 - 0.09, s + e * 0.63 + 0.09, wy - 0.8, wy + 0.8, 0, 0.19, trim);
        } else inst.add(ctx.paleReveals ? 'reveal' : 'marReveal', p.reveal, stone, at(s, wy, 0, 1, 1, 0.75));
        glass(s, wy, 1, tall);
        if (f.shutters) for (const e of [-1, 1]) inst.add(`sh${p.shutterMat.id}`, p.shutter, p.shutterMat, at(s + e * 0.98, wy, 0.22), false);
        if (f.balcony === 'iron') {
          inst.add('slab', p.slab, () => M(0xb4ada0, 0.85), at(s, y - 1.08, 0.3, 1.05));
          inst.add('rail', p.rail, ctx.ironMat, at(s, y - 1.08, 0.3, 1.05), false);
        }
      }
    }
    if (f.balcony === 'long') {
      const k = Math.max(2, Math.round((W - 0.5) / 1.6)), w = (W - 0.5) / k;
      put(a0 + 0.25, a1 - 0.25, lo + 0.02, lo + 0.16, 0, 0.85, 0xb4ada0);
      for (let i = 0; i < k; i++) inst.add('rail', p.rail, ctx.ironMat, at(a0 + 0.25 + w * (i + 0.5), lo + 0.09, 0.54, w / 1.6), false);
    } else if (f.balcony === 'stone' && fl === 0) {
      put(a0 + 0.5, a1 - 0.5, lo - 0.1, lo + 0.16, 0, 0.8, trim);
      put(a0 + 0.5, a1 - 0.5, lo + 0.86, lo + 1, 0.66, 0.82, trim);
      for (let s = a0 + 0.6; s < a1 - 0.5; s += 0.26) put(s, s + 0.12, lo + 0.16, lo + 0.86, 0.69, 0.79, color);
    } else if (gallery) {
      // A glazed gallery hung on the wall, green like the one in town.
      const green = 0x2f7a55, s0 = mid - 1.55, s1 = mid + 1.55;
      put(s0, s1, lo - 0.05, lo + 0.95, 0, 0.85, green);
      put(s0 - 0.08, s1 + 0.08, lo + 2.35, lo + 2.62, 0, 0.98, shade(green, 0.8));
      for (let i = 0; i <= 3; i++) put(s0 + (3.02 * i) / 3, s0 + 0.08 + (3.02 * i) / 3, lo + 0.95, lo + 2.35, 0.72, 0.85, green);
      for (const s of [s0, s1 - 0.08]) put(s, s + 0.08, lo + 0.95, lo + 2.35, 0, 0.8, shade(green, 0.65));
      for (let i = 0; i < 3; i++) glass(s0 + 0.55 + i, lo + 1.65, 0.9, 0.7, 0.72);
    }
  }

  // ---- String course and top ----
  put(a0, a1, FASCIA_TOP, FASCIA_TOP + 0.2, 0, 0.24, trim);
  if (f.top === 'balustrade') {
    put(a0, a1, h - 0.45, h - 0.15, 0, 0.35, trim);
    put(a0, a1, h + 0.72, h + 0.88, -0.2, 0.12, trim);
    for (let s = a0 + 0.1; s < a1 - 0.12; s += 0.32) put(s, s + 0.16, h - 0.1, h + 0.72, -0.12, 0.04, color);
  } else if (f.top === 'tiles') {
    // A row of tiles over the edge, sloping down in three steps.
    for (let i = 0; i < 3; i++) put(a0, a1, h - 0.02 - i * 0.08, h + 0.1 - i * 0.08, i ? i * 0.24 - 0.02 : -0.15, 0.24 + i * 0.24, 0xa9573a);
    put(a0, a1, h - 0.35, h - 0.1, 0, 0.3, trim);
  } else if (f.top === 'edge') {
    put(a0, a1, h - 0.3, h + 0.98, 0, 0.16, trim);
    put(a0 - 0.02, a1 + 0.02, h + 0.72, h + 1.02, -0.05, 0.4, 0x3d9a72);
  } else {
    put(a0, a1, h - 0.5, h - 0.28, 0, 0.26, trim);
    put(a0, a1, h - 0.28, h - 0.08, 0, 0.44, trim);
  }
}

/** The wall round the roof stays low where the front carries its own balustrade or eave. */
export const frontParapet = ([f]: StreetFront[]) => (f.top === 'balustrade' || f.top === 'tiles' ? 0.12 : 0.95);

// ---- Boards, hanging signs and painted panels: one canvas, one mesh ---------------------------
const CW = 1024, ROW = 96, SQ = 128;
const FONTS = {
  sans: "800 56px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', system-ui, sans-serif",
  serif: "italic 700 54px Georgia, 'Times New Roman', serif",
  script: "italic 400 60px 'Brush Script MT', 'Segoe Script', Georgia, cursive",
  caps: "700 50px Georgia, 'Times New Roman', serif",
};
const BLADES: Record<NonNullable<StreetFront['blade']>, [string, string, (g: CanvasRenderingContext2D) => void]> = {
  cup: ['#2b2622', '#f2e6cf', (g) => { g.fillRect(34, 46, 46, 36); g.lineWidth = 7; g.beginPath(); g.arc(82, 62, 13, -1.5, 1.5); g.stroke(); g.fillRect(28, 90, 58, 7); }],
  shoe: ['#efeae0', '#2a2a30', (g) => { g.beginPath(); g.moveTo(26, 48); g.lineTo(52, 44); g.quadraticCurveTo(66, 66, 102, 72); g.lineTo(102, 88); g.lineTo(26, 88); g.fill(); }],
  scissors: ['#f3ecef', '#a33a6b', (g) => { g.lineWidth = 8; g.beginPath(); g.moveTo(42, 24); g.lineTo(80, 80); g.moveTo(86, 24); g.lineTo(48, 80); g.stroke(); for (const x of [40, 88]) { g.beginPath(); g.arc(x, 90, 12, 0, 7); g.stroke(); } }],
  phone: ['#2a5f9e', '#f4f7fa', (g) => { g.fillRect(44, 22, 40, 84); g.fillStyle = '#2a5f9e'; g.fillRect(50, 32, 28, 56); }],
  hex: ['#b8238c', '#f7d9ee', (g) => { g.lineWidth = 7; g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(64 + Math.cos(i * 1.047) * 34, 64 + Math.sin(i * 1.047) * 34); g.stroke(); }],
  cross: ['#1f8a4c', '#eafbef', (g) => { g.fillRect(50, 22, 28, 84); g.fillRect(22, 50, 84, 28); }],
  glasses: ['#f2d324', '#22242a', (g) => { g.lineWidth = 8; for (const x of [40, 88]) { g.beginPath(); g.arc(x, 66, 19, 0, 7); g.stroke(); } g.fillRect(58, 60, 12, 7); }],
  camera: ['#3a302c', '#f0e7d8', (g) => { g.fillRect(24, 44, 80, 50); g.fillRect(48, 34, 30, 12); g.fillStyle = '#3a302c'; g.beginPath(); g.arc(64, 69, 18, 0, 7); g.fill(); }],
};

/** The street's round sign: a white sailing boat on blue. */
function drawBoat(g: CanvasRenderingContext2D, S: number) {
  const c = S / 2;
  g.fillStyle = '#f4f3ee'; g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.fill();
  g.fillStyle = '#23539f'; g.beginPath(); g.arc(c, c, c - 10, 0, 7); g.fill();
  g.fillStyle = '#f4f3ee'; g.beginPath(); g.arc(c, c, c * 0.68, 0, 7); g.fill();
  g.fillStyle = '#23539f'; g.beginPath(); g.arc(c, c, c * 0.64, 0, 7); g.fill();
  g.fillStyle = '#f4f3ee';
  g.beginPath(); g.moveTo(c - 6, c * 0.52); g.lineTo(c - 6, c * 1.12); g.lineTo(c * 0.6, c * 1.12); g.fill();
  g.beginPath(); g.moveTo(c + 5, c * 0.6); g.lineTo(c + 5, c * 1.12); g.lineTo(c * 1.36, c * 1.12); g.fill();
  g.beginPath(); g.moveTo(c * 0.55, c * 1.2); g.lineTo(c * 1.45, c * 1.2); g.lineTo(c * 1.28, c * 1.38); g.lineTo(c * 0.7, c * 1.38); g.fill();
  g.font = "800 25px 'Bricolage Grotesque Variable', system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [text, from, step] of [['CARRER DEL MAR', -Math.PI / 2, 0.17], ['BADALONA', Math.PI / 2, -0.17]] as const) [...text].forEach((ch, i) => {
    const a = from + (i - (text.length - 1) / 2) * step;
    g.save(); g.translate(c + Math.cos(a) * c * 0.81, c + Math.sin(a) * c * 0.81); g.rotate(a + (step > 0 ? Math.PI / 2 : -Math.PI / 2)); g.fillText(ch, 0, 0); g.restore();
  });
}

const BOAT = 256, PANEL = 512, SHEET = 256;
/** A name on a shape of its own, away from the row of shop boards; its uv runs over the whole board. */
export interface LooseBoard { text: string; board: string; ink: string; font?: StreetFront['font'] | 'square'; geo: THREE.BufferGeometry; x: number; y: number; z: number; ry?: number }
type Board = Pick<StreetFront, 'board' | 'ink'> & { text: string; font?: LooseBoard['font'] };
/** Tall letters drawn with straight strokes, as over the sausage bar in town. */
function squareLetters(g: CanvasRenderingContext2D, text: string, cx: number, cy: number) {
  const L: Record<string, number[][]> = {
    F: [[0, 2, 0, 0, 1, 0], [0, 1, 0.8, 1]], R: [[0, 2, 0, 0, 1, 0, 1, 1, 0, 1], [0.5, 1, 1, 2]], A: [[0, 2, 0, 0.5, 0.5, 0, 1, 0.5, 1, 2], [0, 1.2, 1, 1.2]],
    N: [[0, 2, 0, 0, 1, 2, 1, 0]], K: [[0, 0, 0, 2], [1, 0, 0, 1, 1, 2]], U: [[0, 0, 0, 2, 1, 2, 1, 0]], T: [[0, 0, 1, 0], [0.5, 0, 0.5, 2]], S: [[1, 0, 0, 0, 0, 1, 1, 1, 1, 2, 0, 2]],
  };
  const w = 27, k = 20, gap = 21, x0 = cx - (text.length * (w + gap) - gap) / 2;
  g.lineWidth = 9; g.lineJoin = 'miter'; g.lineCap = 'square';
  [...text].forEach((ch, i) => (L[ch] ?? []).forEach((p) => {
    g.beginPath();
    for (let q = 0; q < p.length; q += 2) g.lineTo(x0 + i * (w + gap) + p[q] * w, cy + (p[q + 1] - 1) * k);
    g.stroke();
  }));
}
/** Theater bills pasted round a post, one over another, torn at the edges: no words, only shapes. */
function drawBills(g: CanvasRenderingContext2D, W: number, H: number) {
  const h = (i: number) => { const v = Math.sin(i * 91.7) * 43758.5; return v - Math.floor(v); };
  g.fillStyle = '#6f7274'; g.fillRect(0, 0, W, H);
  const papers = ['#17171b', '#efe9db', '#26262c', '#7b3f8c', '#e8e2d2', '#1d1d22', '#c8452f', '#d9d2c0'];
  for (let i = 0; i < 26; i++) {
    const w = 62 + h(i) * 40, l = w * 1.42, x = h(i + 50) * (W + 40) - 60, y = h(i + 90) * (H - l * 0.6) - 10, c = papers[i % papers.length];
    g.save(); g.translate(x + w / 2, y + l / 2); g.rotate((h(i + 7) - 0.5) * 0.09);
    g.fillStyle = c; g.beginPath(); g.moveTo(-w / 2, -l / 2);
    for (let q = 1; q <= 6; q++) g.lineTo(-w / 2 + (w * q) / 6, -l / 2 + h(i * 13 + q) * 7);
    g.lineTo(w / 2, l / 2);
    for (let q = 5; q >= 0; q--) g.lineTo(-w / 2 + (w * q) / 6, l / 2 - h(i * 17 + q) * 9);
    g.fill();
    g.fillStyle = i % 8 === 1 || i % 8 === 4 || i % 8 === 7 ? '#2a2a30' : '#e9e3d4';
    for (let q = 0; q < 3; q++) g.fillRect(-w * 0.36, -l * 0.36 + q * 13, w * (0.4 + h(i + q * 3) * 0.32), 6);
    g.globalAlpha = 0.75; g.fillStyle = ['#c9596f', '#e0b23c', '#5f9e8a'][i % 3];
    g.beginPath(); g.arc(w * 0.06, l * 0.16, w * 0.24, 0, 7); g.fill();
    g.restore();
  }
  // Tape round the middle.
  g.fillStyle = 'rgba(214,216,214,0.6)'; g.fillRect(0, H * 0.54, W, 9); g.fillRect(0, H * 0.93, W, 7);
}

export interface SignExtras { boats?: readonly number[]; loose?: readonly LooseBoard[]; /** Posts with bills round them: x, z, and how thick. */ bills?: readonly (readonly [number, number, number])[] }
/** Boards over the shops, hanging signs, the dotted panel, the boats that hang from two of the arches, bills on posts. */
export function makeMarSigns(blocks: readonly BlockDef[], groundY: number, { boats = [], loose = [], bills = [] }: SignExtras): THREE.Group {
  const houses = blocks.flatMap((b) => frontsOf(b).map((f) => ({ b, f })));
  const boards: Board[] = [
    ...houses.filter(({ f }) => f.sign).map(({ f }) => ({ text: f.sign!, board: f.board ?? f.fascia ?? f.base, ink: f.ink, font: f.font })), ...loose,
  ];
  const kinds = Object.keys(BLADES) as (keyof typeof BLADES)[];
  const signH = Math.ceil(boards.length / 2) * ROW, H = signH + SQ + PANEL, c = document.createElement('canvas');
  c.width = CW; c.height = H;
  const cellOf = (i: number) => [(i % 2) * 512, Math.floor(i / 2) * ROW, 512, ROW];
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const paint = () => {
    const g = c.getContext('2d')!;
    boards.forEach((f, i) => {
      const [x, y] = cellOf(i);
      g.fillStyle = f.board!; g.fillRect(x, y, 512, ROW);
      g.fillStyle = g.strokeStyle = f.ink ?? '#f4efe4';
      if (f.font === 'square') { squareLetters(g, f.text, x + 256, y + ROW / 2); return; }
      g.font = FONTS[f.font ?? 'sans']; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(f.font === 'caps' ? f.text.toUpperCase() : f.text, x + 256, y + ROW / 2 + 3, 480);
    });
    kinds.forEach((k, i) => {
      const [bg, fg, draw] = BLADES[k];
      g.save(); g.translate(i * SQ, signH); g.fillStyle = bg; g.fillRect(0, 0, SQ, SQ); g.fillStyle = g.strokeStyle = fg; draw(g); g.restore();
    });
    g.save(); g.translate(0, signH + SQ);
    // The dotted panel: white sheets with rings of pink, after the hairdresser's in town.
    g.fillStyle = '#f1ece8'; g.fillRect(0, 0, PANEL, PANEL);
    g.strokeStyle = 'rgba(120,105,105,0.3)'; g.lineWidth = 2;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, PANEL); g.moveTo(0, i * 128); g.lineTo(PANEL, i * 128); g.stroke(); }
    for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) {
      const x = 48 + i * 104 + (j % 2) * 40 - 20, y = 44 + j * 84, r = 15 + ((i * 7 + j * 5) % 3) * 5;
      g.fillStyle = (i + j) % 3 ? '#c9657f' : '#dfa3b0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = '#f1ece8'; g.beginPath(); g.arc(x, y, r * 0.55, 0, 7); g.fill();
    }
    g.translate(PANEL, 0); g.clearRect(0, 0, BOAT, BOAT); drawBoat(g, BOAT);
    if (bills.length) { g.translate(BOAT, 0); g.beginPath(); g.rect(0, 0, SHEET, PANEL); g.clip(); drawBills(g, SHEET, PANEL); }
    g.restore();
    tex.needsUpdate = true;
  };
  paint();
  document.fonts?.ready.then(paint).catch(() => {});

  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  /** A geometry placed at (x, y, z), turned about y, its uv laid over a cell of the canvas. */
  const add = (g0: THREE.BufferGeometry, x: number, y: number, z: number, ry: number, [px, py, pw, ph]: number[]) => {
    const g = (g0.index ? g0.toNonIndexed() : g0).rotateY(ry).translate(x, y, z), q = g.attributes.uv;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < q.count; i++) uv.push((px + 1 + q.getX(i) * (pw - 2)) / CW, 1 - (py + 1 + (1 - q.getY(i)) * (ph - 2)) / H);
  };
  const g = new THREE.Group(), steel = M(0x4c5258, 0.5, 0.5);
  let next = 0;
  for (const { b, f } of houses) {
    const { along, n, a0, a1, wall, ry } = frontPlane(b, f), [o0, o1] = opening(b, f);
    /** `s` along the front, `out` from the wall, as x and z. */
    const P = (s: number, out: number): [number, number] => (along ? [s, wall + n * out] : [wall + n * out, s]);
    const plane = (geo: THREE.BufferGeometry, s: number, out: number, y: number, turn: number, cell: number[]) => { const [x, z] = P(s, out); add(geo, x, y, z, turn, cell); };
    if (f.sign) {
      const w = Math.min(o1 - o0, 4.1);
      plane(new THREE.PlaneGeometry(w, w * ROW / 512), (o0 + o1) / 2, (isPujol(f.kind) && SIGN_OUT[f.kind]) || 0.175, groundY + (FASCIA + FASCIA_TOP) / 2 + 0.04, ry, cellOf(next++));
    }
    if (f.blade) {
      const s = f.door === 'lo' ? a1 - 0.35 : a0 + 0.35, y = groundY + 4.65, cell = [kinds.indexOf(f.blade) * SQ, signH, SQ, SQ], side = along ? Math.PI / 2 : 0;
      const V = (out: number, up: number) => { const [x, z] = P(s, out); return new THREE.Vector3(x, up, z); };
      const stand = (o: THREE.Object3D, out: number, up: number) => { o.position.copy(V(out, up)); o.rotation.y = side; g.add(o); };
      if (f.blade === 'glasses') {
        // A pair of spectacles two meters wide, as over the optician's in town.
        for (const e of [-0.52, 0.52]) stand(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.075, 6, 18), M(0x8fb6d6, 0.5)), 1 + e, y + 0.3);
        stand(box(0.3, 0.09, 0.09, M(0x8fb6d6, 0.5)), 1, y + 0.38);
        g.add(rod(V(0, y + 0.95), V(1.6, y + 0.95), 0.03, steel, 5));
      } else {
        stand(box(0.76, 0.76, 0.1, steel), 0.72, y);
        for (const t of [0, 1]) plane(new THREE.PlaneGeometry(0.7, 0.7), s + (t ? -0.056 : 0.056), 0.72, y, side + t * Math.PI, cell);
        g.add(rod(V(0, y + 0.42), V(1.1, y + 0.42), 0.025, steel, 5));
      }
    }
    if (f.windows === 'dots') {
      const up = b.floors * FLOOR + 0.2;
      plane(new THREE.PlaneGeometry(a1 - a0 - 0.2, up), (a0 + a1) / 2, 0.06, groundY + GROUND + up / 2, ry, [0, signH + SQ, PANEL, PANEL]);
    }
  }
  for (const l of loose) add(l.geo, l.x, groundY + l.y, l.z, l.ry ?? 0, cellOf(next++));
  bills.forEach(([x, z, r], i) => add(new THREE.CylinderGeometry(r, r, 1.75, 14, 1, true), x, groundY + 1.75, z, i * 2.1, [PANEL + BOAT, signH + SQ, SHEET, PANEL]));
  for (const z of boats) {
    const rim = cyl(0.78, 0.78, 0.1, M(0x23539f, 0.5), 24); rim.rotation.x = Math.PI / 2; rim.position.set(0, groundY + 5.45, z); g.add(rim);
    for (const t of [0, 1]) add(new THREE.CircleGeometry(0.76, 24), 0, groundY + 5.45, z + (t ? -0.056 : 0.056), t * Math.PI, [PANEL, signH + SQ, BOAT, BOAT]);
  }
  shadowed(g);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }));
  mesh.receiveShadow = true;
  mesh.userData.baked = true;
  g.add(mesh);
  return g;
}

/** Two thin pale tubes bowed from wall to wall, with crosspieces and three small spotlights. */
export function makeStreetArch(width: number, y = 5.7) {
  const g = new THREE.Group(), steel = M(0xc4c9cd, 0.45, 0.4), w = width / 2;
  const curve = (dz: number) => new THREE.QuadraticBezierCurve3(new THREE.Vector3(-w, y, dz), new THREE.Vector3(0, y + 1.5, dz), new THREE.Vector3(w, y, dz));
  for (const dz of [-0.14, 0.14]) g.add(new THREE.Mesh(new THREE.TubeGeometry(curve(dz), 14, 0.028, 5), steel));
  for (let i = 0; i <= 10; i++) g.add(rod(curve(-0.14).getPoint(i / 10), curve(0.14).getPoint(i / 10), 0.016, steel, 4));
  for (const t of [0.25, 0.5, 0.75]) {
    const q = curve(0).getPoint(t), lamp = box(0.16, 0.2, 0.22, M(0x555b61, 0.6)); lamp.position.set(q.x, q.y - 0.14, 0); g.add(lamp);
  }
  return shadowed(g);
}
