/*
  Pure state machine for the Llevant swell on the breakwater (Espigó), in the marina's local frame.
  When an easterly sea is running, sets of waves break over the seaward parapet. Heading back from
  the lighthouse, a set starts behind Millie: each breaker is shown on the walkway a moment before
  it crashes, and the set works its way toward the root, so she has to get back to the quay first.
  Free of Three.js imports so node --test can drive it.
*/
import { BREAKWATER } from './marinaGeom.ts';

export type SwellStepResult = 'idle' | 'active' | 'escaped' | 'hit';

export interface SwellLayout {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  rampZ1: number;
  armX1: number;
  armZ0: number;
  armZ1: number;
}

export const V1_SWELL_LAYOUT: SwellLayout = { ...BREAKWATER };

export function onBreakwaterAt(x: number, z: number, L: SwellLayout = V1_SWELL_LAYOUT): boolean {
  const onStem = x >= L.x0 && x <= L.x1 && z >= L.z0 && z <= L.rampZ1;
  const onArm = x >= L.x0 && x <= L.armX1 && z >= L.armZ0 && z <= L.armZ1;
  return onStem || onArm;
}

/** The walkway's centerline: the stem runs from the root ramp out to the corner, then the arm runs to the lighthouse. */
const STEM_X = (BREAKWATER.x0 + BREAKWATER.x1) / 2;
const ARM_Z = (BREAKWATER.armZ0 + BREAKWATER.armZ1) / 2;
/** Path distance at the corner and at the arm's end. */
export const SWELL_CORNER_S = BREAKWATER.rampZ1 - ARM_Z;
export const SWELL_END_S = SWELL_CORNER_S + (BREAKWATER.armX1 - STEM_X);

/** How far out (path distance) Millie must be, and how far she must head back, before a set starts. */
export const SWELL_TRIGGER_S = 36;
/** Farther out than this no set starts: the way back ahead of one has to stay short enough to be fun. */
export const SWELL_FAR_S = 115;
export const SWELL_INBOUND = 3;
/** How far behind Millie the first breaker lands, how long each one is shown first, and how often they come. */
export const SWELL_LEAD = 18;
export const SWELL_WARN = 1.0;
export const SWELL_EVERY = 1.25;
/** Half the length of walkway one breaker washes over. */
export const SWELL_SPAN = 2.8;
/**
 * How fast the set works in toward the root: a little slower than the human hurrying (3.4 m/s in
 * game3d), so heading straight back always wins and stopping to sniff does not.
 */
export const SWELL_SPEED0 = 3.0;
export const SWELL_SPEED1 = 3.3;

/** Distance along the walkway from the root of the ramp (0) out to the lighthouse end. */
export function swellS(x: number, z: number, L: SwellLayout = V1_SWELL_LAYOUT): number {
  const stemX = (L.x0 + L.x1) / 2;
  const armZ = (L.armZ0 + L.armZ1) / 2;
  const cornerS = L.rampZ1 - armZ;
  if (z < L.armZ1 && x > L.x1) return cornerS + (x - stemX);
  return Math.max(0, Math.min(cornerS, L.rampZ1 - z));
}

/** The walkway centerline point at path distance s, and the way the sea pushes there (away from the parapet). */
export function swellPoint(s: number, L: SwellLayout = V1_SWELL_LAYOUT): { x: number; z: number; pushX: number; pushZ: number; alongArm: boolean } {
  const stemX = (L.x0 + L.x1) / 2;
  const armZ = (L.armZ0 + L.armZ1) / 2;
  const cornerS = L.rampZ1 - armZ;
  if (s <= cornerS) return { x: stemX, z: L.rampZ1 - s, pushX: 1, pushZ: 0, alongArm: false };
  return { x: stemX + (s - cornerS), z: armZ, pushX: 0, pushZ: 1, alongArm: true };
}

export interface Breaker {
  s: number;
  /** Seconds until it crashes onto the walkway. */
  t: number;
  /** Seconds since it crashed (for the wash animation); negative while it is still coming. */
  since: number;
  live: boolean;
}

export class SwellChaseState {
  readonly layout: SwellLayout;
  active = false;
  /** Where along the walkway the set is breaking now; it moves toward the root. */
  front = 0;
  speed = SWELL_SPEED0;
  cooldown = 0;
  breakers: Breaker[] = Array.from({ length: 4 }, () => ({ s: 0, t: 0, since: -1, live: false }));
  /** The breaker that caught Millie or her human, for the splash. */
  lastHit: Breaker | null = null;
  private nextIn = 0;
  private prevS = Number.NaN;
  private inbound = 0;

  constructor(layout: SwellLayout = V1_SWELL_LAYOUT) {
    this.layout = layout;
  }

  reset() {
    this.active = false;
    this.front = 0;
    this.speed = SWELL_SPEED0;
    this.cooldown = 0;
    this.nextIn = 0;
    this.inbound = 0;
    this.prevS = Number.NaN;
    this.lastHit = null;
    for (const b of this.breakers) { b.live = false; b.since = -1; }
  }

  /** True once Millie is well out on the breakwater and has started back toward the root. */
  canTrigger(dogX: number, dogZ: number, busy: boolean, offLeash: boolean): boolean {
    const on = onBreakwaterAt(dogX, dogZ, this.layout);
    const s = on ? swellS(dogX, dogZ, this.layout) : 0;
    if (Number.isFinite(this.prevS) && on) {
      const ds = s - this.prevS;
      this.inbound = ds < 0 ? this.inbound - ds : Math.max(0, this.inbound - ds * 2);
    } else {
      this.inbound = 0;
    }
    this.prevS = on ? s : Number.NaN;
    if (this.active || this.cooldown > 0 || busy || offLeash || !on) return false;
    return s >= SWELL_TRIGGER_S && s <= SWELL_FAR_S && this.inbound >= SWELL_INBOUND;
  }

  start(dogX: number, dogZ: number) {
    this.active = true;
    // Out on the arm the first breakers land past the end, on the rocks; the set still starts the same way behind her.
    this.front = swellS(dogX, dogZ, this.layout) + SWELL_LEAD;
    this.speed = SWELL_SPEED0;
    this.nextIn = 0;
    this.lastHit = null;
    for (const b of this.breakers) { b.live = false; b.since = -1; }
  }

  /** Breakers still on their way (for the telegraphs). */
  get incoming(): Breaker[] {
    return this.breakers.filter((b) => b.live && b.t > 0);
  }

  step(dt: number, dog: { x: number; z: number }, human: { x: number; z: number }): SwellStepResult {
    for (const b of this.breakers) if (b.since >= 0) b.since += dt;
    if (!this.active) {
      if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
      return 'idle';
    }
    this.speed = Math.min(SWELL_SPEED1, this.speed + dt * 0.12);
    this.front -= this.speed * dt;

    // Both of them back down the stairs onto the quay: the set breaks behind them.
    if (dog.z >= this.layout.rampZ1 && human.z >= this.layout.rampZ1 - 1) {
      this.finish(18);
      return 'escaped';
    }

    // A new breaker lands where the front will be once its warning runs out.
    this.nextIn -= dt;
    if (this.nextIn <= 0) {
      const slot = this.breakers.find((b) => !b.live && (b.since < 0 || b.since > 1.2));
      const s = this.front - this.speed * SWELL_WARN;
      if (slot && s > SWELL_SPAN) {
        Object.assign(slot, { s, t: SWELL_WARN, since: -1, live: true });
      }
      this.nextIn = SWELL_EVERY;
    }

    for (const b of this.breakers) {
      if (!b.live) continue;
      b.t -= dt;
      if (b.t > 0) continue;
      b.live = false;
      b.since = 0;
      const caught = [dog, human].some(
        (p) => onBreakwaterAt(p.x, p.z, this.layout) && Math.abs(swellS(p.x, p.z, this.layout) - b.s) <= SWELL_SPAN,
      );
      if (caught) {
        this.lastHit = b;
        this.finish(14);
        return 'hit';
      }
    }

    // The set has run all the way in to the root without catching anyone.
    if (this.front <= 0) {
      this.finish(18);
      return 'escaped';
    }
    return 'active';
  }

  private finish(cooldown: number) {
    this.active = false;
    this.cooldown = cooldown;
    this.inbound = 0;
    for (const b of this.breakers) b.live = false;
  }
}
