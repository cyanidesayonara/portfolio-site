/*
  Cameras for when nobody is steering: the opening flight (in along the beach, round and down
  to Millie) and, after a while without input, a slow round of views over the town with the
  odd portrait of Millie. Any input hands the picture back to the game camera: the controls
  answer at once and the view eases over.

  Pure math on plain numbers, so node --test can check it; game3d.ts applies the result.
*/
export interface View { px: number; py: number; pz: number; lx: number; ly: number; lz: number; fov: number }
/** Millie: where she is, and (`away`, radians) which way is away from her human. */
export interface Pt { x: number; y: number; z: number; away?: number }

/** Seconds: the opening flight, handing over after input, each idle view, and its fades. */
export const INTRO = 7.5, HANDOVER = 0.9, SHOT = 12, DIP = 0.7;
/** Seconds without input before the idle views start. */
export const IDLE_AFTER = 40;

const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export function mixView(a: View, b: View, k: number): View {
  return {
    px: lerp(a.px, b.px, k), py: lerp(a.py, b.py, k), pz: lerp(a.pz, b.pz, k),
    lx: lerp(a.lx, b.lx, k), ly: lerp(a.ly, b.ly, k), lz: lerp(a.lz, b.lz, k), fov: lerp(a.fov, b.fov, k),
  };
}

/**
 * The opening flight at `k` (0 to 1): from over the beach, looking along the shore, swinging
 * round to end exactly on the game camera's own view (`end`), wherever that is by then.
 */
export function introView(dog: Pt, end: View, k: number): View {
  const start: View = { px: dog.x + 62, py: 13, pz: -46, lx: dog.x - 20, ly: 9.5, lz: -44, fov: 1.12 };
  const mid: View = { px: dog.x + 24, py: 9.5, pz: -15, lx: dog.x - 22, ly: 4.5, lz: -27, fov: 1.06 };
  // A quadratic curve through three views, eased at both ends.
  const e = smooth(k);
  return mixView(mixView(start, mid, e), mixView(mid, end, e), e);
}

export interface Shot { id: string; caption?: string; at(k: number, dog: Pt): View }
const move = (id: string, a: number[], b: number[], fov: number, caption?: string): Shot => ({
  id, caption,
  at: (k) => ({ px: lerp(a[0], b[0], k), py: lerp(a[1], b[1], k), pz: lerp(a[2], b[2], k), lx: lerp(a[3], b[3], k), ly: lerp(a[4], b[4], k), lz: lerp(a[5], b[5], k), fov }),
});

/** Fixed views of the seafront, for when Millie is there (people are only out near her). */
const SEAFRONT_SHOTS: Shot[] = [
  move('beach', [18, 2.4, -48, -50, 6, -56], [4, 3.2, -49, -64, 6, -58], 1.1, 'Passeig Marítim'),
  move('sea', [16, 4.5, -84, 2, 8, 0], [-8, 7, -80, -4, 8, 0], 1, 'Badalona'),
  move('skyline', [-34, 4.5, -48, 120, 12, -72], [-34, 9, -50, 120, 14, -72], 0.9),
];
/** Views that follow Millie, anywhere in town. */
const DOG_SHOTS: Shot[] = [
  {
    id: 'portrait',
    // From Millie's far side, so her human stands behind her instead of in the way.
    at: (k, d) => {
      const a = (d.away ?? -1.6) - 0.45 + k * 0.9;
      return { px: d.x + Math.cos(a) * 3.3, py: d.y + 0.7 + k * 0.35, pz: d.z + Math.sin(a) * 3.3, lx: d.x, ly: d.y + 0.72, lz: d.z, fov: 0.85 };
    },
  },
  {
    id: 'crane',
    at: (k, d) => {
      const e = smooth(k);
      return { px: d.x + 7 + e * 4, py: d.y + 2.2 + e * 12, pz: d.z + 7 + e * 5, lx: d.x - e * 16, ly: d.y + 0.8 + e * 6, lz: d.z - e * 26, fov: 1 };
    },
  },
];
export const shotsFor = (dog: Pt): Shot[] =>
  dog.z < 22 && Math.abs(dog.x) < 85
    ? [DOG_SHOTS[1], SEAFRONT_SHOTS[0], DOG_SHOTS[0], SEAFRONT_SHOTS[1], SEAFRONT_SHOTS[2]]
    : [DOG_SHOTS[1], DOG_SHOTS[0]];

export type CinemaMode = 'off' | 'intro' | 'scenic' | 'handover';

/** Which camera is showing and for how long. `clear` says whether a point is in the open. */
export class Cinema {
  mode: CinemaMode = 'off';
  /** How dark the picture is (0 to 1): the idle views cut through black. */
  dark = 0;
  caption = '';
  private t = 0;
  private idle = 0;
  private n = 0;
  private shot: Shot | null = null;
  private last: View | null = null;
  private readonly clear: (x: number, y: number, z: number) => boolean;

  constructor(clear: (x: number, y: number, z: number) => boolean) { this.clear = clear; }

  startIntro() { this.mode = 'intro'; this.t = 0; }
  startScenic() { if (this.mode === 'off') { this.mode = 'scenic'; this.t = 0; this.n = 0; this.shot = null; } }
  /** Input: give the picture back. */
  wake() {
    this.idle = 0;
    if (this.mode !== 'intro' && this.mode !== 'scenic') return;
    this.mode = this.last ? 'handover' : 'off';
    this.t = 0;
    this.caption = '';
  }

  private pick(dog: Pt): Shot | null {
    const list = shotsFor(dog);
    for (let i = 0; i < list.length; i++) {
      const s = list[this.n++ % list.length];
      // Skip a view whose path, or the line from it to what it looks at, starts in a wall.
      const ok = [0, 0.25, 0.5, 0.75, 1].every((k) => {
        const v = s.at(k, dog);
        return [0, 0.2, 0.45].every((f) => this.clear(lerp(v.px, v.lx, f), lerp(v.py, v.ly, f), lerp(v.pz, v.lz, f)));
      });
      if (ok) return s;
    }
    return null;
  }

  /** The view to show, or null to leave the game camera alone. `mayIdle` allows the idle views. */
  update(dt: number, dog: Pt, game: View, mayIdle: boolean): View | null {
    this.t += dt;
    if (this.mode === 'off') {
      this.idle = mayIdle ? this.idle + dt : 0;
      this.dark = Math.max(0, this.dark - dt / DIP);
      if (this.idle < IDLE_AFTER) return null;
      this.idle = 0;
      this.startScenic();
    }
    let v: View | null = null;
    if (this.mode === 'intro') {
      if (this.t >= INTRO) { this.mode = 'off'; this.last = null; return null; }
      v = introView(dog, game, this.t / INTRO);
    } else if (this.mode === 'handover') {
      this.dark = Math.max(0, this.dark - dt / 0.3);
      if (this.t >= HANDOVER || !this.last) { this.mode = 'off'; this.last = null; return null; }
      return mixView(this.last, game, smooth(this.t / HANDOVER));
    } else {
      if (!mayIdle) { this.wake(); return this.last; }
      if (!this.shot) {
        // Fade the game view out, then cut to the first view.
        this.dark = Math.min(1, this.t / DIP);
        this.last = game;
        if (this.t < DIP) return null;
        this.next(dog);
        if (!this.shot) return null;
      } else if (this.t >= SHOT) this.next(dog);
      const s = this.shot as Shot | null;
      if (!s) return null;
      this.dark = Math.max(0, 1 - this.t / DIP, 1 - (SHOT - this.t) / DIP);
      v = s.at(this.t / SHOT, dog);
    }
    this.last = v;
    return v;
  }

  private next(dog: Pt) {
    this.shot = this.pick(dog);
    this.t = 0;
    this.caption = this.shot?.caption ?? '';
    if (!this.shot) { this.mode = 'off'; this.last = null; }
  }
}
