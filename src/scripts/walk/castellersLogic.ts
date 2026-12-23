/*
  Pure state machine for the castellers' human tower in Plaça del Mercat. With Millie nearby the
  colla builds the castell tier by tier; the crowd keeps quiet while it rises. A bark or a barge
  into the pinya sets it swaying, and too much sway brings it down (a safe, practiced fall, then a
  rebuild). When the enxaneta reaches the top she raises a hand (the aleta): that is when the crowd
  cheers, and a bark in that window is Millie's cheer. Then the tower comes down tier by tier.
  Free of Three.js imports so node --test can drive it.
*/

export const CASTELLERS_POS = { x: 0, z: 127 };
export const CASTELLERS_TIERS = 5;
/** How near Millie must be for the colla to start building, and for her bark to count. */
export const CASTELLERS_NEAR = 9;
/** Seconds per tier going up, the aleta window, and the way down. */
export const CASTELLERS_TIER_T = 1.6;
export const CASTELLERS_ALETA_T = 1.8;
export const CASTELLERS_DOWN_T = 3.0;
/** A bark adds this much instability while the tower rises (a barge adds more); 1 brings it down. */
export const CASTELLERS_BARK_NUDGE = 0.6;

export type CastellState = 'pinya' | 'rising' | 'aleta' | 'descending' | 'toppled' | 'rebuilding';

export class CastellersState {
  readonly pos: { x: number; z: number };
  state: CastellState = 'pinya';
  /** How many tiers are up (fractional while one is climbing); the pinya, tier 0, is always there. */
  built = 1;
  instability = 0;
  swayAngle = 0;
  swayVel = 0;
  leanX = 1;
  leanZ = 0;
  timer = 0;
  /** True once Millie has cheered the aleta (the goal). */
  crownedOnce = false;
  /** Whether the last tower ended with Millie's cheer, a miss, or a fall. */
  lastResult: 'cheered' | 'missed' | 'fell' | null = null;
  private waitT = 0;
  private cheered = false;

  constructor(pos: { x: number; z: number } = CASTELLERS_POS) {
    this.pos = pos;
  }

  reset() {
    this.state = 'pinya';
    this.built = 1;
    this.instability = 0;
    this.swayAngle = 0;
    this.swayVel = 0;
    this.leanX = 1;
    this.leanZ = 0;
    this.timer = 0;
    this.waitT = 0;
    this.cheered = false;
  }

  /** The tower is up in the air (something a bark or a barge can upset). */
  get standing(): boolean {
    return this.state === 'rising' || this.state === 'aleta';
  }

  /** A barge or a mistimed bark: sway and instability; too much and it falls. */
  nudge(fromX: number, fromZ: number, power = CASTELLERS_BARK_NUDGE): 'wobble' | 'toppled' | 'ignored' {
    if (this.state !== 'rising') return 'ignored';
    const dx = this.pos.x - fromX;
    const dz = this.pos.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    this.leanX = dx / d;
    this.leanZ = dz / d;
    this.instability = Math.min(1.2, this.instability + power);
    this.swayVel += (this.swayAngle >= 0 ? 1 : -1) * (1.7 + power * 2.2);
    if (this.instability >= 1) {
      this.state = 'toppled';
      this.timer = 0;
      this.lastResult = 'fell';
      return 'toppled';
    }
    return 'wobble';
  }

  /** Would a bark from here cheer the aleta? The prompt goes by this too. */
  canCheer(fromX: number, fromZ: number): boolean {
    return this.state === 'aleta' && !this.cheered && Math.hypot(fromX - this.pos.x, fromZ - this.pos.z) <= CASTELLERS_NEAR;
  }

  /** Millie barks near the tower: a cheer in the aleta window, a nudge while it rises. */
  bark(fromX: number, fromZ: number): 'cheer' | 'wobble' | 'toppled' | 'ignored' {
    if (Math.hypot(fromX - this.pos.x, fromZ - this.pos.z) > CASTELLERS_NEAR) return 'ignored';
    if (this.state === 'aleta') {
      if (!this.canCheer(fromX, fromZ)) return 'ignored';
      this.cheered = true;
      this.crownedOnce = true;
      this.lastResult = 'cheered';
      return 'cheer';
    }
    return this.nudge(fromX, fromZ);
  }

  step(dt: number, dog: { x: number; z: number }): { aleta?: boolean; descended?: boolean; rebuilt?: boolean; started?: boolean } {
    const ev: { aleta?: boolean; descended?: boolean; rebuilt?: boolean; started?: boolean } = {};
    // Sway always settles; instability bleeds off slowly.
    const acc = -26 * this.swayAngle - 4.2 * this.swayVel;
    this.swayVel += acc * dt;
    this.swayAngle += this.swayVel * dt;
    // Slow enough that two barks within about three seconds bring it down.
    this.instability = Math.max(0, this.instability - dt * 0.06);

    switch (this.state) {
      case 'pinya': {
        const near = Math.hypot(dog.x - this.pos.x, dog.z - this.pos.z) <= CASTELLERS_NEAR;
        this.waitT = near ? this.waitT + dt : 0;
        if (this.waitT >= 1.5) {
          this.state = 'rising';
          this.timer = 0;
          this.built = 1;
          this.cheered = false;
          ev.started = true;
        }
        break;
      }
      case 'rising':
        this.built = Math.min(CASTELLERS_TIERS, this.built + dt / CASTELLERS_TIER_T);
        if (this.built >= CASTELLERS_TIERS) {
          this.state = 'aleta';
          this.timer = 0;
          ev.aleta = true;
        }
        break;
      case 'aleta':
        this.timer += dt;
        if (this.timer >= CASTELLERS_ALETA_T) {
          if (!this.cheered) this.lastResult = 'missed';
          this.state = 'descending';
          this.timer = 0;
        }
        break;
      case 'descending':
        this.built = Math.max(1, this.built - dt * (CASTELLERS_TIERS - 1) / CASTELLERS_DOWN_T);
        if (this.built <= 1) {
          this.state = 'pinya';
          this.waitT = -2.5; // a breather before the next castell
          ev.descended = true;
        }
        break;
      case 'toppled':
        this.timer += dt;
        if (this.timer >= 6.5) {
          this.state = 'rebuilding';
          this.timer = 0;
        }
        break;
      case 'rebuilding':
        this.timer += dt;
        if (this.timer >= 2.0) {
          this.reset();
          this.waitT = -2.5;
          ev.rebuilt = true;
        }
        break;
    }
    return ev;
  }
}
