/*
  Which parts of a block's plain side walls can be seen, and what goes on them (pure, so tests
  can load it). The street fronts are drawn by `emitFacade` in layout.ts; every other side was a
  blank slab wherever no building stands against it.
*/
import type { BlockDef, Face } from './layout';
import { spotHash } from './shopTrades.ts';

type Box = Pick<BlockDef, 'x0' | 'x1' | 'z0' | 'z1' | 'floors' | 'baseY'>;
/** Street art (streetArt.ts): how many pictures there are, and their size in meters. */
export const MURALS = 6, MURAL_W = 8.8, MURAL_H = 6.6;
export const PIECES = 16, PIECE_W = 3, PIECE_H = 1.5;
const FACES: Face[] = ['+x', '-x', '+z', '-z'];
export const blockTop = (b: Pick<Box, 'floors' | 'baseY'>) => (b.baseY ?? 0) + 4.2 + b.floors * 3.05 + 0.6;
/** Height of a window's middle on upper floor `fl`, above the block's base. */
export const windowY = (fl: number) => 4.2 + fl * 3.05 + 1.15;

export interface SideCell {
  face: Face;
  /** Position along the face, and its column's width. */
  s: number; pitch: number;
  /** Upper floor, or -1 for the ground floor. */
  floor: number;
  kind: 'window' | 'small' | 'door' | 'garage' | 'advert' | 'mural' | 'piece';
  /** Steady 0..1 values for the details. */
  h: number; h2: number;
}
export interface SidePipe { face: Face; s: number }

/** Cells and drainpipes for the sides of `b` that are not street fronts and stand clear of `all`. */
export function sideWalls(b: BlockDef, all: readonly Box[], ground: boolean): { cells: SideCell[]; pipes: SidePipe[] } {
  const cells: SideCell[] = [], pipes: SidePipe[] = [];
  const near = all.filter((o) => o.x1 > b.x0 - 4 && o.x0 < b.x1 + 4 && o.z1 > b.z0 - 4 && o.z0 < b.z1 + 4
    && !(o.x0 === b.x0 && o.x1 === b.x1 && o.z0 === b.z0 && o.z1 === b.z1));
  for (const face of FACES) {
    if (b.faces.includes(face)) continue;
    const along = face[1] === 'z', n = face[0] === '+' ? 1 : -1;
    const a0 = along ? b.x0 : b.z0, a1 = along ? b.x1 : b.z1;
    const fixed = face === '+z' ? b.z1 : face === '-z' ? b.z0 : face === '+x' ? b.x1 : b.x0;
    const blocked = (s: number, out: number, y: number) => {
      const x = along ? s : fixed + n * out, z = along ? fixed + n * out : s;
      return near.some((o) => x > o.x0 - 0.05 && x < o.x1 + 0.05 && z > o.z0 - 0.05 && z < o.z1 + 0.05 && blockTop(o) > y);
    };
    // The whole width must be clear, and there must be room to see it from.
    const open = (s: number, half: number, y: number, room = 1.2) =>
      [-half, 0, half].every((d) => !blocked(s + d, 0.3, y) && !blocked(s + d, room, y));
    const base = b.baseY ?? 0, len = a1 - a0;
    if (len < 3) continue;
    const cols = Math.max(1, Math.floor(len / 3.6)), pitch = len / cols;
    const hash = (c: number, salt: number) => spotHash(fixed + c * 1.7, a0 + n * 0.3, salt);
    // Party walls, never meant to be seen, have a stack of small bathroom windows and little else.
    const party = b.floors > 0 && hash(0, 21) < 0.35;
    const stack = Math.floor(hash(0, 22) * cols);
    let advert = party && cols >= 4 && hash(0, 23) < 0.6;
    // Where street level is flat, a mural on most sides long enough for one, wherever its whole width is clear.
    let m0 = Infinity, m1 = -Infinity;
    if (ground && b.floors > 1 && len > MURAL_W + 1 && hash(0, 29) < 0.75) {
      const at = a0 + MURAL_W / 2 + 0.5 + hash(0, 30) * (len - MURAL_W - 1);
      const clear = Array.from({ length: 9 }, (_, i) => at + (i / 8 - 0.5) * MURAL_W);
      if (clear.every((s) => open(s, 0.1, base + 0.5, 3.5))) {
        m0 = at - MURAL_W / 2; m1 = at + MURAL_W / 2;
        cells.push({ face, s: at, pitch, floor: -1, kind: 'mural', h: hash(0, 31), h2: hash(0, 32) });
      }
    }
    for (let c = 0; c < cols; c++) {
      const s = a0 + pitch * (c + 0.5);
      const painted = s + 1.5 > m0 && s - 1.5 < m1;
      const plain = hash(c, 24) < 0.22; // a column without windows
      for (let floor = painted ? 1 : 0; floor < b.floors; floor++) {
        if (!open(s, 0.75, base + windowY(floor) - 1.2)) continue;
        const h = hash(c + floor * 31, 25), h2 = hash(c + floor * 31, 26);
        if (party ? c === stack : !plain && h < 0.9) cells.push({ face, s, pitch, floor, kind: party ? 'small' : 'window', h, h2 });
        else if (advert && c !== stack && c !== stack - 1 && c + 1 < cols && floor === b.floors - 1 && floor > 1
          && open(s + pitch / 2, 3.1, base + windowY(floor) - 1.2)) {
          cells.push({ face, s: s + pitch / 2, pitch, floor, kind: 'advert', h, h2 });
          advert = false;
        }
      }
      if (ground && !painted && open(s, 1.4, base + 0.5, 3)) {
        const h = hash(c, 27);
        if (h < 0.42) cells.push({ face, s, pitch, floor: -1, kind: h < 0.2 ? 'door' : 'garage', h, h2: hash(c, 28) });
        else if (h > 0.55) cells.push({ face, s, pitch, floor: -1, kind: 'piece', h, h2: hash(c, 28) });
      }
    }
    for (const s of [a0 + 0.45, a1 - 0.45]) if (b.floors > 0 && open(s, 0.1, base + 0.5)) pipes.push({ face, s });
  }
  return { cells, pipes };
}
