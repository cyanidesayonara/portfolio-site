/*
  The house fronts of Avinguda d'en Martí Pujol, after walking videos: what fills their ground floors,
  and three that are drawn from top to bottom. Drawn for `emitStreetFront` (carrerMar.ts); which house
  has which is data (`front.kind` in data/seafront.json). Every business is made up.
*/
import type { FrontTools } from './carrerMar';

export const PUJOL_KINDS = ['marble', 'bazaar', 'glasscafe', 'timber', 'clinic', 'barred', 'tagged', 'ivy', 'ochre', 'vaults', 'optics', 'granite', 'mobles'] as const;
export type PujolKind = (typeof PUJOL_KINDS)[number];
export const isPujol = (k: string | undefined): k is PujolKind => PUJOL_KINDS.includes(k as PujolKind);
/** These draw the whole front, not only its ground floor. */
export const isWholePujol = (k: PujolKind) => k === 'clinic' || k === 'ochre' || k === 'mobles';

/** How far out from the wall the name goes, where the ground floor stands proud of it. */
export const SIGN_OUT: Partial<Record<PujolKind, number>> = { marble: 0.355, granite: 0.355, glasscafe: 0.915, clinic: 0.21, vaults: 0.475, optics: 1.015, mobles: 0.315 };

const shade = (c: number, k: number) => [16, 8, 0].reduce((o, b) => o | (Math.min(255, Math.round(((c >> b) & 255) * k)) << b), 0);

/** A round top over an opening, in rows of boxes from `y` up. */
function arch(T: FrontTools, s: number, y: number, R: number, o0: number, o1: number, c: number) {
  const n = 14, dy = R / n;
  for (let i = 0; i < n; i++) { const w = R * Math.sqrt(1 - ((i + 0.5) / n) ** 2); T.put(s - w, s + w, y + i * dy, y + (i + 1) * dy, o0, o1, c); }
}

export function emitPujol(kind: PujolKind, T: FrontTools, base: number) {
  const { put: b, glass, bay, a0, a1, h, floors, color, trim } = T, W = a1 - a0, mid = (a0 + a1) / 2, dark = 0x20242a;
  /** Side by side bays between a0 + pad and a1 - pad: the middle of each and its width. */
  const bays = (n: number, pad: number, f: (s: number, p: number, i: number) => void) => { const p = (W - pad * 2) / n; for (let i = 0; i < n; i++) f(a0 + pad + p * (i + 0.5), p, i); };
  /** An iron grille over a window. */
  const grille = (s: number, y0: number, y1: number, half: number, out = 0.2) => {
    for (let q = -half; q <= half + 0.01; q += (half * 2) / Math.round(half * 2 / 0.16)) b(s + q - 0.014, s + q + 0.014, y0, y1, out, out + 0.03, 0x2a2c30);
    for (const y of [y0, (y0 + y1) / 2, y1]) b(s - half - 0.03, s + half + 0.03, y - 0.02, y + 0.02, out - 0.01, out + 0.04, 0x2a2c30);
  };
  if (kind === 'marble' || kind === 'granite') {
    // Polished stone piers and dark glass set back between them, with a step down to the pavement.
    const n = Math.max(2, Math.round(W / 1.9));
    b(a0, a1, 0, 4.0, 0, 0.05, dark); b(a0, a1, 0, 0.42, 0, 0.3, shade(base, 0.8)); b(a0, a1, 2.72, 4.0, 0, 0.34, base);
    b(a0, a1, 2.72, 2.8, 0, 0.42, shade(base, 1.35));
    for (let i = 0; i <= n; i++) { const s = Math.min(a1 - 0.24, Math.max(a0 + 0.24, a0 + (W * i) / n)); b(s - 0.24, s + 0.24, 0, 2.75, 0, 0.36, base); b(s - 0.235, s - 0.2, 0.42, 2.72, 0.36, 0.37, shade(base, 1.6)); }
    bays(n, 0, (s, p, i) => {
      if (i === Math.floor(n / 2)) { b(s - p / 2 + 0.24, s + p / 2 - 0.24, 0, 0.16, 0.3, 0.6, 0xb8b2a6); bay('door', s, p - 0.5, undefined, 0.08); return; }
      glass(s, 1.58, (p - 0.5) / 1.1, 1.12, 0.09); b(s - 0.03, s + 0.03, 0.42, 2.72, 0.06, 0.14, 0x8f8a84);
    });
  } else if (kind === 'bazaar') {
    // Yellow and orange round a shop open day and night, lime strips up its sides, goods out in front.
    const lime = 0xa8d02a;
    b(a0 + 0.06, a1 - 0.06, 2.8, 3.95, 0, 0.16, base);
    for (const [s0, s1] of [[a0 + 0.06, a0 + 0.42], [a1 - 0.42, a1 - 0.06]]) { b(s0, s1, 0, 2.8, 0, 0.16, lime); b(s0 + 0.1, s1 - 0.1, 0, h - 0.5, 0, 0.1, lime); }
    b(a0 + 0.42, a0 + 0.8, 0, 2.8, 0, 0.12, 0xf0a51e); b(a1 - 0.8, a1 - 0.42, 0, 2.8, 0, 0.12, 0xf0a51e);
    bay('shop', mid, (W - 1.6) / 0.82, 'fruit', 0);
  } else if (kind === 'glasscafe') {
    // A café all in glass under a white slatted box that hangs out over the pavement.
    const n = 4;
    b(a0, a1, 0, 3.1, 0, 0.04, 0x2c2a28); b(a0, a1, 0, 0.16, 0, 0.16, 0x33363a);
    bays(n, 0.1, (s, p, i) => {
      if (i === 1) bay('door', s, p - 0.1, undefined, 0.05); else glass(s, 1.6, (p - 0.1) / 1.1, 1.42, 0.08);
      b(s - p / 2 - 0.035, s - p / 2 + 0.035, 0, 3.1, 0.04, 0.16, 0x24272b);
    });
    b(a1 - 0.17, a1 - 0.1, 0, 3.1, 0.04, 0.16, 0x24272b);
    b(a0, a1, 3.1, 4.1, 0, 0.9, base);
    b(a0, a1, 4.1, h - 0.6, 0, 0.72, 0xd7d9d6);
    for (let y = 4.25; y < h - 0.7; y += 0.26) b(a0 - 0.01, a1 + 0.01, y, y + 0.13, 0.7, 0.8, 0xf3f4f1);
    for (let fl = 0; fl < floors; fl++) bays(2, 0.5, (s, p) => { const y = 5.8 + fl * 3.05; b(s - p / 2 + 0.3, s + p / 2 - 0.3, y - 0.7, y + 0.7, 0.72, 0.84, 0x9aa0a2); glass(s, y, (p - 0.75) / 1.1, 0.62, 0.86); });
    b(a0 - 0.02, a1 + 0.02, h - 0.6, h - 0.3, 0, 0.92, 0xe6e7e3);
  } else if (kind === 'timber') {
    // Varnished red-brown wood, with a gilt line round each pane.
    const wood = base, light = shade(base, 1.45), gilt = 0xc7a253;
    b(a0 + 0.06, a1 - 0.06, 0, 4.0, 0, 0.12, wood); b(a0, a1, 3.9, 4.1, 0, 0.4, light); b(a0 + 0.06, a1 - 0.06, 2.72, 2.8, 0, 0.26, light);
    bays(3, 0.2, (s, p, i) => {
      if (i === 1) bay('door', s, p - 0.1, undefined, 0.12);
      else { b(s - p / 2 + 0.14, s + p / 2 - 0.14, 0.72, 2.6, 0.12, 0.135, gilt); glass(s, 1.66, (p - 0.36) / 1.1, 0.88, 0.14); b(s - p / 2 + 0.16, s + p / 2 - 0.16, 0.12, 0.62, 0.12, 0.18, light); }
      b(s - p / 2 - 0.06, s - p / 2 + 0.06, 0, 2.75, 0.1, 0.24, light);
    });
    b(a1 - 0.26, a1 - 0.14, 0, 2.75, 0.1, 0.24, light);
  } else if (kind === 'clinic') {
    // Black glass panels and tall frosted panes in turn, up two floors, then a pale upper floor with a long rail.
    const n = Math.max(3, Math.round(W / 1.5)), top = 7.2;
    b(a0, a1, 0, top, 0, 0.1, 0x17191c); b(a0, a1, 0, 0.3, 0, 0.18, 0x8d8a84);
    bays(n, 0.1, (s, p, i) => {
      if (i % 2) { b(s - p / 2 + 0.05, s + p / 2 - 0.05, 0.3, top - 0.2, 0.1, 0.13, 0x23262a); return; }
      b(s - p / 2 + 0.06, s + p / 2 - 0.06, 0.3, top - 0.2, 0.1, 0.16, 0xe9e7e0);
      for (const [y0, y1] of [[0.42, 2.7], [2.85, 4.4], [4.55, top - 0.32]]) b(s - p / 2 + 0.14, s + p / 2 - 0.14, y0, y1, 0.16, 0.175, y0 < 1 ? 0xcfd8d6 : 0xbccac9);
    });
    b(a0, a1, top, top + 0.28, 0, 0.9, 0xd9d6cc);
    b(a0, a1, top + 0.28, h + 0.4, 0, 0.04, 0xe3ded2);
    for (let y = top + 1.9; y < h - 0.4; y += 3.05) {
      bays(3, 0.3, (s, p) => glass(s, y, (p - 0.5) / 1.1, 1.05, 0.06));
      b(a0, a1, y - 1.62, y - 1.46, 0, 0.85, 0xd9d6cc);
    }
    b(a0 + 0.05, a1 - 0.05, top + 1.2, top + 1.24, 0.8, 0.84, 0x5b6a6c); b(a0 + 0.05, a1 - 0.05, top + 0.34, top + 1.18, 0.81, 0.83, 0x8fa5a6);
    b(a0, a1, h + 0.1, h + 0.5, 0, 0.5, 0xd9d6cc);
  } else if (kind === 'barred' || kind === 'tagged' || kind === 'ivy') {
    // An old house's own ground floor: a stone foot, a tall door, windows behind bars or a roller shutter.
    const foot = shade(color, 0.72), frame = kind === 'tagged' ? 0xdfe3da : trim, n = Math.max(2, Math.round(W / 2.2));
    b(a0, a1, 0, 0.75, 0, 0.12, foot);
    b(a0, a1, 3.6, 3.78, 0, 0.16, trim);
    bays(n, 0.2, (s, p, i) => {
      const w = Math.min(0.62, p / 2 - 0.3);
      if (i === (kind === 'ivy' ? 1 : 0)) {
        b(s - w - 0.18, s + w + 0.18, 0, 3.2, 0, 0.14, frame);
        if (kind === 'ivy') { b(s - w, s + w, 0.05, 3.0, 0.14, 0.15, 0x1b1c1e); return; }
        b(s - w, s + w, 0.05, 3.0, 0.14, 0.17, 0x5a3322); b(s - 0.012, s + 0.012, 0.05, 2.4, 0.17, 0.18, 0x2c1a12); b(s - w, s + w, 2.4, 2.46, 0.17, 0.19, 0x2c1a12);
        return;
      }
      b(s - w - 0.16, s + w + 0.16, 0.8, 3.15, 0, 0.13, frame);
      if (kind === 'tagged' && i % 2) { b(s - w, s + w, 0.1, 3.0, 0.13, 0.15, 0x6c7472); for (let y = 0.2; y < 2.95; y += 0.14) b(s - w, s + w, y, y + 0.07, 0.15, 0.165, 0x59615f); return; }
      b(s - w, s + w, 0.95, 3.0, 0.13, 0.14, dark); glass(s, 1.98, (w * 2 - 0.1) / 1.1, 1.0, 0.145);
      grille(s, 0.95, 3.0, w);
      b(s - w * 0.7, s + w * 0.7, 0.2, 0.55, 0.12, 0.14, 0x2a2c30);
    });
  } else if (kind === 'ochre') {
    // A low house behind a high ocher wall: small windows far up, a plain orange foot. The bougainvillea is in pujol.ts.
    const foot = 0xc4682c, top = h;
    b(a0, a1, 0, top - 0.2, 0, 0.06, color); b(a0, a1, 0, 3.0, 0, 0.1, foot); b(a0, a1, 3.0, 3.08, 0, 0.14, shade(foot, 0.85));
    bays(3, 0.4, (s, p, i) => {
      if (i === 0) { b(s - 0.7, s + 0.7, 0, 2.7, 0.1, 0.16, 0x9a5a24); b(s - 0.58, s + 0.58, 0.05, 2.55, 0.16, 0.2, 0xb7772f); for (let k = -1; k <= 1; k++) b(s + k * 0.38 - 0.012, s + k * 0.38 + 0.012, 0.05, 2.55, 0.2, 0.21, 0x6f431b); return; }
      b(s - 0.55, s + 0.55, 0.5, 0.95, 0.1, 0.13, 0x33302c); grille(s, 0.5, 0.95, 0.5, 0.14);
      b(s - 0.62, s + 0.62, 3.7, 5.5, 0.06, 0.12, trim); glass(s, 4.6, 0.95, 0.8, 0.13);
      b(s - 0.7, s + 0.7, 3.55, 3.7, 0.06, 0.28, trim); grille(s, 3.75, 4.7, 0.52, 0.22);
    });
    for (let i = 0; i < 3; i++) b(a0, a1, top - 0.02 - i * 0.08, top + 0.1 - i * 0.08, i ? i * 0.2 - 0.02 : -0.15, 0.2 + i * 0.2, 0xa9573a);
  } else if (kind === 'vaults') {
    // Three broad round arches on short columns, the shop set back behind them.
    const n = 3, p = (W - 0.3) / n, R = p / 2 - 0.2, y = 2.0;
    b(a0, a1, 0, 4.0, 0, 0.05, 0x2b2622);
    bays(n, 0.15, (s, q, i) => { if (i === 1) bay('door', s, q - 0.6, undefined, 0.05); else { glass(s, 1.5, (q - 0.7) / 1.1, 1.2, 0.07); b(s - 0.5, s + 0.5, 0.35, 1.1, 0.08, 0.14, i ? 0xd9a53a : 0xb8433a); } });
    for (let i = 0; i <= n; i++) { const s = Math.min(a1 - 0.17, Math.max(a0 + 0.17, a0 + 0.15 + p * i)); b(s - 0.17, s + 0.17, 0, y, 0.05, 0.5, color); b(s - 0.24, s + 0.24, y - 0.16, y, 0.04, 0.56, trim); b(s - 0.24, s + 0.24, 0, 0.2, 0.04, 0.56, trim); }
    // The wall over the arches: rows that leave the round openings free.
    const rows = 16, dy = (4.0 - y) / rows;
    for (let k = 0; k < rows; k++) {
      const yk = y + (k + 0.5) * dy, open = yk - y < R ? Math.sqrt(R * R - (yk - y) ** 2) : 0;
      let from = a0;
      for (let i = 0; i < n; i++) { const s = a0 + 0.15 + p * (i + 0.5); if (open) { b(from, s - open, yk - dy / 2, yk + dy / 2, 0.05, 0.46, color); from = s + open; } }
      b(from, a1, yk - dy / 2, yk + dy / 2, 0.05, 0.46, color);
    }
    b(a0, a1, 4.0, 4.16, 0, 0.62, trim);
  } else if (kind === 'optics') {
    // Red-brown granite under a deep brown canopy with big pale letters.
    b(a0, a1, 0, 2.9, 0, 0.06, dark);
    const n = Math.max(2, Math.round(W / 2.6));
    b(a0, a1, 2.75, 4.0, 0, 1.0, base); b(a0, a1, 2.66, 2.75, 0, 1.06, shade(base, 1.5)); b(a0, a1, 3.96, 4.06, 0, 1.06, shade(base, 1.5));
    for (let i = 0; i <= n; i++) { const s = Math.min(a1 - 0.27, Math.max(a0 + 0.27, a0 + (W * i) / n)); b(s - 0.27, s + 0.27, 0, 2.7, 0, 0.3, 0x7b4434); }
    bays(n, 0, (s, p, i) => {
      if (i === 0) { bay('door', s, p - 0.6, undefined, 0.06); return; }
      b(s - p / 2 + 0.27, s + p / 2 - 0.27, 0, 0.6, 0, 0.26, 0x7b4434); glass(s, 1.65, (p - 0.6) / 1.1, 1.0, 0.1);
      for (let k = 0; k < 4; k++) b(s - 0.7 + k * 0.4, s - 0.5 + k * 0.4, 1.0 + (k % 2) * 0.5, 1.08 + (k % 2) * 0.5, 0.11, 0.16, 0xe7d9b0);
    });
  } else {
    // The furniture store: one mauve floor of wide windows, and a railing of small arches round its roof terrace.
    const n = Math.max(3, Math.round(W / 2.6)), pale = 0xe4dccf;
    b(a0, a1, 0, 4.6, 0, 0.06, color); b(a0, a1, 0, 0.45, 0, 0.14, shade(color, 0.75));
    b(a0, a1, 3.0, 4.2, 0, 0.3, base); b(a0, a1, 4.2, 4.42, 0, 0.6, pale); b(a0, a1, 2.9, 3.0, 0, 0.36, pale);
    bays(n, 0.2, (s, p, i) => {
      if (i === n - 1) { bay('door', s, p - 0.5, undefined, 0.07); return; }
      b(s - p / 2 + 0.14, s + p / 2 - 0.14, 0.5, 2.85, 0.06, 0.12, pale); glass(s, 1.68, (p - 0.5) / 1.1, 1.05, 0.13);
      b(s - 0.55, s + 0.55, 0.62, 1.0, 0.14, 0.2, [0x8a5a3a, 0x4f6f7a, 0xa8433a][i % 3]); b(s - 0.55, s + 0.55, 1.0, 1.3, 0.14, 0.16, [0x9c6a48, 0x5f818c, 0xb8584a][i % 3]);
    });
    b(a0, a1, h + 0.1, h + 0.22, -0.1, 0.32, 0x9c5a48); b(a0, a1, h + 0.78, h + 0.9, -0.1, 0.32, 0x9c5a48);
    for (let s = a0 + 0.12; s < a1 - 0.1; s += 0.3) b(s, s + 0.13, h + 0.22, h + 0.78, 0.02, 0.18, 0xb06a54);
  }
}
