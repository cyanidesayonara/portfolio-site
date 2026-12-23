/*
  Small quest state machines shared by Pep Ventura (pepVenturaLife.ts) and the Montgat end of
  the beach (montgatLife.ts). Free of Three.js so node --test can drive them.
*/

/** Above this speed (m/s) Millie is not keeping still. */
export const QUIET_STILL = 0.35;

/**
 * Keep still near someone for `time` seconds without barking: the pigeon feeder's birds
 * settle, the anglers get a bite. Wandering off lets the progress fade; a bark within
 * `startle` meters throws it away.
 */
export class QuietState {
  t = 0;
  done = false;

  readonly radius: number;
  readonly time: number;
  readonly startle: number;

  constructor(radius: number, time: number, startle: number) {
    this.radius = radius;
    this.time = time;
    this.startle = startle;
  }

  /** 0..1 progress toward done. */
  get frac(): number {
    return this.done ? 1 : Math.min(1, this.t / this.time);
  }

  /** Returns true the moment it is earned. */
  step(dt: number, dist: number, speed: number): boolean {
    if (this.done) return false;
    if (dist <= this.radius && speed <= QUIET_STILL) this.t += dt;
    else this.t = Math.max(0, this.t - dt * 2);
    if (this.t >= this.time) {
      this.done = true;
      return true;
    }
    return false;
  }

  /** A bark this far away: returns true if it spoiled progress that had started. */
  bark(dist: number): boolean {
    if (this.done || dist > this.startle) return false;
    const spoiled = this.t > 0.3;
    this.t = 0;
    return spoiled;
  }
}

export interface Spot { x: number; z: number }

/** Dig at each marked spot (within `reach` meters) once; done when every spot is dug. */
export class DigSpotsState {
  readonly spots: readonly Spot[];
  readonly reach: number;
  readonly dug: boolean[];

  constructor(spots: readonly Spot[], reach = 1.4) {
    this.spots = spots;
    this.reach = reach;
    this.dug = spots.map(() => false);
  }

  get done(): boolean {
    return this.dug.every(Boolean);
  }

  get count(): number {
    return this.dug.filter(Boolean).length;
  }

  /** The nearest spot within reach of (x, z) still to be dug, or -1. The prompt goes by this too. */
  near(x: number, z: number): number {
    let best = -1, bestD = this.reach;
    this.spots.forEach((s, i) => {
      const d = Math.hypot(s.x - x, s.z - z);
      if (!this.dug[i] && d <= bestD) { best = i; bestD = d; }
    });
    return best;
  }

  /** Digging at (x, z): returns the index of a spot dug just now, or -1. */
  dig(x: number, z: number): number {
    const i = this.near(x, z);
    if (i >= 0) this.dug[i] = true;
    return i;
  }

  finish(): void {
    this.dug.fill(true);
  }
}

/**
 * Someone waiting for Millie to bring something back, who will not wait forever: after
 * `patience` seconds they give up and go (gone for `away` seconds), then come back to try again.
 */
export class WaitingState {
  /** Seconds left before they give up; null until Millie has heard what they lost. */
  left: number | null = null;
  away = 0;

  readonly patience: number;
  readonly awayTime: number;

  constructor(patience: number, awayTime: number) {
    this.patience = patience;
    this.awayTime = awayTime;
  }

  get here(): boolean {
    return this.away <= 0;
  }

  /** They have told Millie what they lost: start the clock (once per visit). */
  ask(): void {
    if (this.left === null && this.here) this.left = this.patience;
  }

  /** Returns 'left' the moment they give up and 'back' the moment they return. */
  step(dt: number): 'left' | 'back' | null {
    if (this.away > 0) {
      this.away -= dt;
      if (this.away <= 0) {
        this.away = 0;
        return 'back';
      }
      return null;
    }
    if (this.left === null) return null;
    this.left -= dt;
    if (this.left <= 0) {
      this.left = null;
      this.away = this.awayTime;
      return 'left';
    }
    return null;
  }
}
