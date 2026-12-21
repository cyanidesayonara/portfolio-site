/*
  Frame-time watchdog for the walk's post-processing tiers (postfx.ts). No three.js
  imports, so it runs under the plain Node test runner.
*/

/**
 * Average frame time over a window, and whether it says the tier is too heavy.
 * Feed it frame times; it answers when to step down.
 */
export class FrameBudget {
  /** Frames to ignore after a start or a tier change (shader compiles, streaming). */
  readonly warmup: number;
  /** Frames averaged per verdict. */
  readonly window: number;
  /** Average frame time, in ms, above which the tier steps down (24 ms is about 42 fps). */
  readonly limitMs: number;
  private sum = 0;
  private n = 0;
  private skip: number;

  constructor(warmup = 90, window = 150, limitMs = 24) {
    this.warmup = warmup;
    this.window = window;
    this.limitMs = limitMs;
    this.skip = warmup;
  }

  reset(): void {
    this.sum = 0;
    this.n = 0;
    this.skip = this.warmup;
  }

  /** Returns true when a full window averaged over the limit. */
  push(frameMs: number): boolean {
    if (this.skip > 0) { this.skip--; return false; }
    // A frame over 250 ms is a hitch (tab switch, GC, a district building), not the GPU.
    if (frameMs > 250) return false;
    this.sum += frameMs;
    this.n++;
    if (this.n < this.window) return false;
    const avg = this.sum / this.n;
    this.sum = 0;
    this.n = 0;
    return avg > this.limitMs;
  }
}
