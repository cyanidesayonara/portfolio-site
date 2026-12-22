/*
  Going home. At the hilltop door the walk can be finished: the picture cuts to the doorstep,
  the door opens, the human goes in without looking up, Millie stops for a last look at the town
  and follows, and the camera rises over the roofs while the card with the walk's tally comes up
  (endingCard.ts). "Keep walking" puts the pair back outside.

  Pure numbers, so node --test can check it; game3d.ts moves the pair, the door and the camera.
*/
import { mixView, type View } from './cinema.ts';

/** Where the door is: x of the wall's face, z of its middle, and the ground there. It faces +x. */
export interface Doorway { x: number; z: number; y: number }
export interface Actor { x: number; z: number; heading: number; speed: number; inside: boolean }
export interface EndingFrame { view: View | null; dark: number; dog: Actor; human: Actor; door: number; card: boolean }

/** Seconds: the fade to black, and when each thing on the doorstep happens after it. */
export const CUT = 0.7;
const OPEN = 1.7, HUMAN_IN = 4.7, LOOK = 3.7, DOG_GO = 6.1, DOG_IN = 7.4, SHUT = 7.5, RISE = 8.2, RISE_FOR = 7;
export const CARD_AT = 10.4;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => { const k = clamp01(t); return k * k * (3 - 2 * k); };
/** Along points [time, x, z], at a steady walk between them. */
function along(path: readonly (readonly [number, number, number])[], t: number) {
  let i = 0;
  while (i < path.length - 2 && t > path[i + 1][0]) i++;
  const [t0, x0, z0] = path[i], [t1, x1, z1] = path[i + 1], k = clamp01((t - t0) / (t1 - t0)), len = Math.hypot(x1 - x0, z1 - z0);
  return { x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k, heading: len > 0.01 ? Math.atan2(z1 - z0, x1 - x0) : null, speed: k > 0 && k < 1 ? len / (t1 - t0) : 0 };
}

export class Ending {
  phase: 'off' | 'fade' | 'scene' | 'card' | 'leaving' = 'off';
  private t = 0;
  private readonly d: Doorway;
  /** Straight to the card, with no camera moves (reduced motion). */
  private readonly still: boolean;
  constructor(door: Doorway, still = false) { this.d = door; this.still = still; }

  get active() { return this.phase !== 'off'; }
  start() { if (this.phase === 'off') { this.phase = 'fade'; this.t = 0; } }
  /** Cut to the end of the scene. */
  skip() { if (this.phase === 'scene' && this.t > 0.4) this.t = Math.max(this.t, RISE + RISE_FOR); }
  /** "Keep walking": fade out, then `update` reports the moment to put the pair outside. */
  leave() { if (this.phase === 'card') { this.phase = 'leaving'; this.t = 0; } }

  /** Steps the scene. `event` is 'cut' when the scene begins, 'card' when the card is due, 'out' when the pair go on walking. */
  update(dt: number): { frame: EndingFrame; event: 'cut' | 'card' | 'out' | null } {
    this.t += dt;
    let event: 'cut' | 'card' | 'out' | null = null;
    if (this.phase === 'fade' && this.t >= CUT) { this.phase = 'scene'; this.t = this.still ? RISE + RISE_FOR : 0; event = 'cut'; }
    else if (this.phase === 'scene' && this.t >= CARD_AT) { this.phase = 'card'; event = 'card'; }
    else if (this.phase === 'leaving' && this.t >= CUT) { this.phase = 'off'; this.t = 0; event = 'out'; }
    return { frame: this.frame(), event };
  }

  private frame(): EndingFrame {
    const { d, phase } = this;
    // While the picture fades to black the pair stand where they were, and while it fades out at the end they are inside.
    const t = phase === 'fade' ? 0 : phase === 'leaving' ? RISE + RISE_FOR : this.t;
    const inX = d.x - 1.3;
    const h = along([[0, d.x + 4.9, d.z + 1.1], [HUMAN_IN - 1.4, d.x + 0.9, d.z + 0.1], [HUMAN_IN, inX, d.z]], t);
    // Millie trots ahead to the step, stops, and goes in after her human.
    const g = along([[0, d.x + 4.2, d.z - 0.5], [LOOK, d.x + 1.05, d.z - 0.85], [DOG_GO, d.x + 1.05, d.z - 0.85], [DOG_GO + 0.45, d.x + 0.55, d.z - 0.15], [DOG_IN, inX, d.z]], t);
    // The last look: round to face the town (and the camera), then back to the door.
    const look = smooth((t - LOOK) / 0.7) * (1 - smooth((t - DOG_GO + 0.35) / 0.5));
    const dogHeading = g.heading ?? (t < DOG_GO - 0.35 ? Math.PI : Math.PI * 0.75);
    const door = smooth((t - OPEN) / 0.8) * (1 - smooth((t - SHUT) / 0.55));
    const near: View = { px: d.x + 6.9, py: d.y + 1.25, pz: d.z + 2.6, lx: d.x + 0.6, ly: d.y + 1.2, lz: d.z - 0.9, fov: 0.8 };
    const closer: View = { px: d.x + 5.2, py: d.y + 0.9, pz: d.z + 1.5, lx: d.x + 0.5, ly: d.y + 1.02, lz: d.z - 0.7, fov: 0.72 };
    const above: View = { px: d.x + 13, py: d.y + 9, pz: d.z + 1, lx: d.x + 12, ly: d.y + 4, lz: d.z - 30, fov: 0.95 };
    const over: View = { px: d.x + 15, py: d.y + 16, pz: d.z - 2, lx: d.x + 27, ly: d.y - 4, lz: d.z - 120, fov: 1.05 };
    const step = mixView(near, closer, smooth(t / RISE)), up = smooth((t - RISE) / RISE_FOR);
    const dark = phase === 'fade' ? clamp01(this.t / CUT) : phase === 'leaving' ? clamp01(this.t / CUT) : 1 - clamp01(this.t / CUT);
    return {
      view: phase === 'fade' || phase === 'off' ? null : mixView(mixView(step, above, up), mixView(above, over, up), up),
      dark: phase === 'off' ? 1 : dark,
      dog: { x: g.x, z: g.z, heading: dogHeading - look * 2.35, speed: g.speed, inside: t >= DOG_IN },
      human: { x: h.x, z: h.z, heading: h.heading ?? Math.PI, speed: h.speed, inside: t >= HUMAN_IN },
      door,
      card: phase === 'card',
    };
  }
}

/** The card's title and the line under it, for how much of the walk's list is done. */
export function verdict(done: number, total: number): { title: string; line: string } {
  if (done >= total) return { title: 'Best walk ever', line: 'Every last thing on the list. Millie is asleep before the door shuts.' };
  if (done * 2 >= total) return { title: 'A very good walk', line: 'Millie is asleep before the door shuts. Your human is still on the phone.' };
  return { title: 'A good walk', line: 'Home in one piece, and there is a lot of town left for tomorrow.' };
}
