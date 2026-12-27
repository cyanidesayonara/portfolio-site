/*
  The house fronts on Carrer del Mar, after two walking videos (one from July 2024): narrow houses of two to
  five floors, no two alike, with a dark or bright shop frame filling the ground floor. Which house
  has what is data (`front` on the blocks in data/seafront.json); this file draws one front from it.
  Boxes go into the district's vertex-colored builder and windows into its instanced parts, so a
  house costs no draw call of its own. The boards, the hanging signs and the painted panels share
  one canvas and one mesh (`makeMarSigns`). Every business here is made up.
*/
import * as THREE from 'three';
import type { BlockBuildCtx, BlockDef } from './layout';
import { emitGroundBay } from './shopfronts';
import type { Trade } from './shopTrades';
import { noBack } from './shopfronts';
import { M, box, cyl, rod, shadowed } from './models';

export interface StreetFront {
  face: '+x' | '-x';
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
  trade: Trade;
  /** The name over the shop; without one the shutter is down. */
  sign?: string;
  ink?: string;
  /** Behind the name, when it is not the frame's own color. */
  board?: string;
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
const opening = (b: BlockDef, f: StreetFront): [number, number] =>
  [b.z0 + (f.door === 'lo' ? 1.75 : 0.3), b.z1 - (f.door === 'hi' ? 1.75 : 0.3)];

const fanGeo = () => noBack(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 14, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2));
const hoodGeo = () => new THREE.TorusGeometry(0.63, 0.09, 5, 14, Math.PI);
/** The pale stone round the windows. */
const stone = () => M(0xe7e0d0, 0.85);
const eaveGeo = () => new THREE.BoxGeometry(1, 0.09, 0.9).rotateX(0.3);

export function emitStreetFront(b: BlockDef, f: StreetFront, h: number, ctx: BlockBuildCtx, p: FrontParts) {
  const { builder, inst, groundY: Y } = ctx, n = f.face === '+x' ? 1 : -1, wall = f.face === '+x' ? b.x1 : b.x0;
  const ry = n * Math.PI / 2, W = b.z1 - b.z0, mid = (b.z0 + b.z1) / 2, base = hex(f.base), color = hex(b.color), trim = shade(color, 0.84);
  /** A box on the front: along the street, up, and out from the wall. */
  const put = (s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, c: number) =>
    builder.addBox(Math.min(wall + n * o0, wall + n * o1), Y + y0, s0, Math.max(wall + n * o0, wall + n * o1), Y + y1, s1, c);
  const at = (s: number, y: number, out: number, sx = 1, sy = 1, sz = 1) => p.mtx(wall + n * out, Y + y, s, ry, sx, sy, sz);
  /** Lit or dark by the spot, not by the shared random numbers. */
  const lit = (s: number, y: number) => Math.abs(Math.sin(s * 12.9 + y * 78.2)) < 0.5;
  const glass = (s: number, y: number, sx: number, sy: number, out = 0.05) =>
    inst.add(lit(s, y) ? 'winL' : 'winD', p.win, lit(s, y) ? ctx.litWindowMat : ctx.darkWindowMat, at(s, y, out, sx, sy), false);

  // ---- The shop ----
  const [o0, o1] = opening(b, f), om = (o0 + o1) / 2;
  put(b.z0 + 0.06, b.z1 - 0.06, FASCIA, FASCIA_TOP, 0, 0.16, base);
  put(b.z0 + 0.06, o0, 0, FASCIA, 0, 0.14, base);
  put(o1, b.z1 - 0.06, 0, FASCIA, 0, 0.14, base);
  put(o0, o1, 0, 0.14, 0, 0.12, shade(base, 0.7));
  if (f.door) {
    const s = f.door === 'lo' ? b.z0 + 0.92 : b.z1 - 0.92;
    emitGroundBay(inst, { kind: 'door', bay: 0, seed: 0, x: wall, z: s, ry, pitch: 1.6, noSign: true }, (off, y, out, ...k) => at(s - n * off, y, out + 0.13, ...k));
  }
  emitGroundBay(inst, { kind: f.sign ? 'shop' : 'closed', bay: 0, seed: 0, x: wall, z: om, ry, pitch: (o1 - o0) / 0.82, fixed: f.trade, noSign: true, awning: f.awning },
    (off, y, out, ...k) => at(om - n * off, y, out, ...k));

  // ---- The floors above ----
  const cols = f.cols ?? Math.max(1, Math.round(W / 2.3)), pitch = (W - 0.5) / cols;
  for (let fl = 0; fl < b.floors; fl++) {
    const y = GROUND + fl * FLOOR + 1.15, lo = GROUND + fl * FLOOR;
    if (f.windows === 'dots') break;
    if (f.windows === 'strip') {
      glass(mid, y + 0.1, (W - 0.8) / 1.1, 0.62);
      for (let s = b.z0 + 0.4; s <= b.z1 - 0.39; s += (W - 0.8) / 4) put(s - 0.05, s + 0.05, y - 0.55, y + 0.75, 0, 0.16, shade(color, 0.6));
      put(b.z0 + 0.1, b.z1 - 0.1, y - 0.72, y - 0.52, 0, 0.3, trim);
      put(b.z0 + 0.1, b.z1 - 0.1, y + 0.72, y + 0.92, 0, 0.42, trim);
      continue;
    }
    const bay = f.balcony === 'bay' && fl === 0;
    for (let c = 0; c < cols && !bay; c++) {
      const s = b.z0 + 0.25 + pitch * (c + 0.5);
      if (f.windows === 'grid' || f.windows === 'wide') {
        const w = Math.min(pitch - 0.45, f.windows === 'grid' ? 2.6 : 1.9), tall = f.windows === 'grid' ? 1 : 0.68;
        const wy = f.windows === 'grid' ? y : y + 0.22;
        inst.add('marReveal', p.reveal, stone, at(s, wy, 0, w / 1.1, tall, 0.6));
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
        } else inst.add('marReveal', p.reveal, stone, at(s, wy, 0, 1, 1, 0.75));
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
      put(b.z0 + 0.25, b.z1 - 0.25, lo + 0.02, lo + 0.16, 0, 0.85, 0xb4ada0);
      for (let i = 0; i < k; i++) inst.add('rail', p.rail, ctx.ironMat, at(b.z0 + 0.25 + w * (i + 0.5), lo + 0.09, 0.54, w / 1.6), false);
    } else if (f.balcony === 'stone' && fl === 0) {
      put(b.z0 + 0.5, b.z1 - 0.5, lo - 0.1, lo + 0.16, 0, 0.8, trim);
      put(b.z0 + 0.5, b.z1 - 0.5, lo + 0.86, lo + 1, 0.66, 0.82, trim);
      for (let s = b.z0 + 0.6; s < b.z1 - 0.5; s += 0.26) put(s, s + 0.12, lo + 0.16, lo + 0.86, 0.69, 0.79, color);
    } else if (bay) {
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
  put(b.z0, b.z1, FASCIA_TOP, FASCIA_TOP + 0.2, 0, 0.24, trim);
  if (f.top === 'balustrade') {
    put(b.z0, b.z1, h - 0.45, h - 0.15, 0, 0.35, trim);
    put(b.z0, b.z1, h + 0.72, h + 0.88, -0.2, 0.12, trim);
    for (let s = b.z0 + 0.1; s < b.z1 - 0.12; s += 0.32) put(s, s + 0.16, h - 0.1, h + 0.72, -0.12, 0.04, color);
  } else if (f.top === 'tiles') {
    inst.add('marEave', eaveGeo, () => M(0xa9573a, 0.9), at(mid, h + 0.05, 0.25, W));
    put(b.z0, b.z1, h - 0.35, h - 0.1, 0, 0.3, trim);
  } else if (f.top === 'edge') {
    put(b.z0, b.z1, h - 0.3, h + 0.98, 0, 0.16, trim);
    put(b.z0 - 0.02, b.z1 + 0.02, h + 0.72, h + 1.02, -0.05, 0.4, 0x3d9a72);
  } else {
    put(b.z0, b.z1, h - 0.5, h - 0.28, 0, 0.26, trim);
    put(b.z0, b.z1, h - 0.28, h - 0.08, 0, 0.44, trim);
  }
}

/** The wall round the roof stays low where the front carries its own balustrade or eave. */
export const frontParapet = (f: StreetFront) => (f.top === 'balustrade' || f.top === 'tiles' ? 0.12 : 0.95);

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

const BOAT = 256, PANEL = 512;
/** Boards over the shops, hanging signs, the dotted panel, and the boats that hang from two of the arches. */
export function makeMarSigns(blocks: readonly BlockDef[], groundY: number, boats: readonly number[]): THREE.Group {
  const houses = blocks.filter((b): b is BlockDef & { front: StreetFront } => !!b.front);
  const named = houses.filter((b) => b.front.sign), kinds = Object.keys(BLADES) as (keyof typeof BLADES)[];
  const signH = Math.ceil(named.length / 2) * ROW, H = signH + SQ + PANEL, c = document.createElement('canvas');
  c.width = CW; c.height = H;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const paint = () => {
    const g = c.getContext('2d')!;
    named.forEach((b, i) => {
      const f = b.front, x = (i % 2) * 512, y = Math.floor(i / 2) * ROW;
      g.fillStyle = f.board ?? f.base; g.fillRect(x, y, 512, ROW);
      g.fillStyle = f.ink ?? '#f4efe4'; g.font = FONTS[f.font ?? 'sans']; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(f.font === 'caps' ? f.sign!.toUpperCase() : f.sign!, x + 256, y + ROW / 2 + 3, 480);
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
  for (const b of houses) {
    const f = b.front, n = f.face === '+x' ? 1 : -1, wall = n > 0 ? b.x1 : b.x0, ry = n * Math.PI / 2, [o0, o1] = opening(b, f);
    if (f.sign) {
      const i = named.indexOf(b as typeof named[number]), w = Math.min(o1 - o0, 4.1);
      add(new THREE.PlaneGeometry(w, w * ROW / 512), wall + n * 0.175, groundY + (FASCIA + FASCIA_TOP) / 2 + 0.04, (o0 + o1) / 2, ry, [(i % 2) * 512, Math.floor(i / 2) * ROW, 512, ROW]);
    }
    if (f.blade) {
      const s = f.door === 'lo' ? b.z1 - 0.35 : b.z0 + 0.35, x = wall + n * 0.72, y = groundY + 4.65, cell = [kinds.indexOf(f.blade) * SQ, signH, SQ, SQ];
      if (f.blade === 'glasses') {
        // A pair of spectacles two meters wide, as over the optician's in town.
        for (const e of [-0.52, 0.52]) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.075, 6, 18), M(0x8fb6d6, 0.5));
          ring.position.set(wall + n * (1.0 + e), y + 0.3, s); g.add(ring);
        }
        const bridge = box(0.3, 0.09, 0.09, M(0x8fb6d6, 0.5)); bridge.position.set(wall + n, y + 0.38, s); g.add(bridge);
        g.add(rod(new THREE.Vector3(wall, y + 0.95, s), new THREE.Vector3(wall + n * 1.6, y + 0.95, s), 0.03, steel, 5));
      } else {
        const plate = box(0.76, 0.76, 0.1, steel); plate.position.set(x, y, s); g.add(plate);
        for (const t of [0, 1]) add(new THREE.PlaneGeometry(0.7, 0.7), x, y, s + (t ? -0.056 : 0.056), t * Math.PI, cell);
        g.add(rod(new THREE.Vector3(wall, y + 0.42, s), new THREE.Vector3(wall + n * 1.1, y + 0.42, s), 0.025, steel, 5));
      }
    }
    if (f.windows === 'dots') {
      const up = b.floors * FLOOR + 0.2;
      add(new THREE.PlaneGeometry(b.z1 - b.z0 - 0.2, up), wall + n * 0.06, groundY + GROUND + up / 2, (b.z0 + b.z1) / 2, ry, [0, signH + SQ, PANEL, PANEL]);
    }
  }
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
