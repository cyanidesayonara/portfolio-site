/*
  Pure state machine for the senglars (wild boars) on Dalt de la Vila's lower cobbled climb, in the
  hill's local frame. A sow and her young come down from the Serralada de Marina, the way they do in
  Badalona's upper streets, and walk down the climb in single file. The thing to do is give them a
  wide berth: keep clear of the sow and the young until they have gone past, and never bark at them.
  Too close, or a bark, and the sow turns and bluff-charges. Free of Three.js imports so node --test
  can drive it.
*/

export const SENGLARS_START_Z = 197.2;
export const SENGLARS_END_Z = 172.5;
/** Where the minimap marks the boar run. */
export const SENGLARS_MAP_POS = { x: 0, z: 187 } as const;
export const SENGLARS_COOLDOWN = 14;
/** How close Millie may come to the sow, and to one of the young. */
export const SENGLARS_BERTH = 3.4;
export const SENGLARS_YOUNG_BERTH = 2.2;
/** A bark within this range of the sow provokes her. */
export const SENGLARS_BARK_R = 9;
export const SENGLARS_WALK = 2.0;
export const SENGLARS_CHARGE = 6.5;
export const SENGLARS_HIT_R = 1.0;
/** The family: the sow first, then three young, spaced along the line. */
export const SENGLARS_FAMILY = [
  { gap: 0, young: false },
  { gap: 1.5, young: true },
  { gap: 2.6, young: true },
  { gap: 3.7, young: true },
] as const;
/** Which side of the climb the family keeps to (they keep away from Millie). */
export const SENGLARS_SIDE_X = 1.8;

export interface BoarEntity {
  x: number;
  z: number;
  young: boolean;
  gap: number;
}

export interface SenglarsStepResult {
  appeared: boolean;
  provoked: 'close' | 'bark' | null;
  hit: { x: number; z: number } | null;
  passed: boolean;
}

export class SenglarsState {
  active = false;
  phase: 'idle' | 'warning' | 'walking' | 'charging' | 'leaving' = 'idle';
  t = 0;
  warnDur = 2.0;
  cooldown = 0;
  /** True once the family has gone past without being provoked (the goal). */
  survivedOnce = false;
  lane = SENGLARS_SIDE_X;
  /** How far the head of the line has come down from the top. */
  dist = 0;
  /** The sow's bluff charge: from where, toward where. */
  charge = { sx: 0, sz: 0, tx: 0, tz: 0 };
  boars: BoarEntity[] = SENGLARS_FAMILY.map((f) => ({ x: SENGLARS_SIDE_X, z: SENGLARS_START_Z + f.gap, young: f.young, gap: f.gap }));

  canTrigger(dog: { x: number; y: number; z: number }, blocked: boolean): boolean {
    return (
      !this.active
      && this.cooldown <= 0
      && !blocked
      && dog.x >= -4.2
      && dog.x <= 4.2
      && dog.z >= 180.5
      && dog.z <= 194.5
      && dog.y >= 0.4
      && dog.y <= 5.6
    );
  }

  start(dogX = 0) {
    this.active = true;
    this.phase = 'warning';
    this.t = 0;
    this.dist = 0;
    // They come down the side of the climb away from Millie.
    this.lane = dogX > 0.3 ? -SENGLARS_SIDE_X : SENGLARS_SIDE_X;
    this.place();
  }

  reset() {
    this.active = false;
    this.phase = 'idle';
    this.t = 0;
    this.cooldown = 0;
    this.dist = 0;
    this.place();
  }

  private place() {
    for (const b of this.boars) {
      b.x = this.lane;
      b.z = SENGLARS_START_Z - this.dist + b.gap;
    }
  }

  get sow(): BoarEntity {
    return this.boars[0];
  }

  /** E near the family provokes the sow (returns true if it did). */
  bark(dog: { x: number; z: number }): boolean {
    if (!this.active || (this.phase !== 'walking' && this.phase !== 'warning')) return false;
    if (Math.hypot(dog.x - this.sow.x, dog.z - this.sow.z) > SENGLARS_BARK_R) return false;
    this.provoke(dog);
    return true;
  }

  private provoke(dog: { x: number; z: number }) {
    this.phase = 'charging';
    this.t = 0;
    const dx = dog.x - this.sow.x, dz = dog.z - this.sow.z, d = Math.hypot(dx, dz) || 1;
    const reach = Math.min(d + 1.2, 5);
    this.charge = { sx: this.sow.x, sz: this.sow.z, tx: this.sow.x + (dx / d) * reach, tz: this.sow.z + (dz / d) * reach };
  }

  step(dt: number, dog: { x: number; y: number; z: number }): SenglarsStepResult {
    const out: SenglarsStepResult = { appeared: false, provoked: null, hit: null, passed: false };
    if (!this.active) {
      if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
      return out;
    }
    this.t += dt;

    if (this.phase === 'warning') {
      if (this.t >= this.warnDur) {
        this.phase = 'walking';
        this.t = 0;
        out.appeared = true;
      }
      return out;
    }

    if (this.phase === 'walking') {
      this.dist += SENGLARS_WALK * dt;
      this.place();
      const tooClose = this.boars.some((b) => Math.hypot(dog.x - b.x, dog.z - b.z) <= (b.young ? SENGLARS_YOUNG_BERTH : SENGLARS_BERTH));
      if (tooClose) {
        this.provoke(dog);
        out.provoked = 'close';
        return out;
      }
      if (this.boars[this.boars.length - 1].z <= SENGLARS_END_Z) {
        this.active = false;
        this.phase = 'idle';
        this.cooldown = SENGLARS_COOLDOWN;
        this.survivedOnce = true;
        out.passed = true;
      }
      return out;
    }

    if (this.phase === 'charging') {
      const u = Math.min(1, this.t * SENGLARS_CHARGE / Math.max(0.01, Math.hypot(this.charge.tx - this.charge.sx, this.charge.tz - this.charge.sz)));
      this.sow.x = this.charge.sx + (this.charge.tx - this.charge.sx) * u;
      this.sow.z = this.charge.sz + (this.charge.tz - this.charge.sz) * u;
      if (Math.hypot(dog.x - this.sow.x, dog.z - this.sow.z) <= SENGLARS_HIT_R) {
        out.hit = { x: this.sow.x, z: this.sow.z };
        this.leave();
        return out;
      }
      if (u >= 1) this.leave();
      return out;
    }

    // Leaving: after a charge the family trots off down the climb and out of the way.
    if (this.phase === 'leaving') {
      this.dist += SENGLARS_WALK * 2.2 * dt;
      for (const b of this.boars) {
        const tz = SENGLARS_START_Z - this.dist + b.gap;
        b.z = Math.min(b.z, tz);
        b.x += (this.lane - b.x) * Math.min(1, dt * 3);
      }
      if (this.t >= 3.5 || this.boars.every((b) => b.z <= SENGLARS_END_Z)) {
        this.active = false;
        this.phase = 'idle';
        this.cooldown = SENGLARS_COOLDOWN;
      }
    }
    return out;
  }

  private leave() {
    this.phase = 'leaving';
    this.t = 0;
    // Pick up the line from wherever the sow ended her charge.
    this.dist = Math.max(this.dist, SENGLARS_START_Z - this.sow.z);
  }
}
