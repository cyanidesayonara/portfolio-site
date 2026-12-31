/*
  Pure runtime state machines for Phase 7 (Canal i Galeria / Gorg):
  - TramState: the tram on the avenue, which waits at its last stop by the roundabout and yields for Millie
  - CartRushState: Runaway shopping carts along the Galeria del Canal esplanade
  Kept free of Three.js imports so node --test can drive both directly.
*/
import { AVENUE_DZ } from './marinaOffset.ts';
import { TRAM } from './tramGeom.ts';

export interface TramLayout {
  z: number;
  x0: number;
  x1: number;
  stopX: number;
  /** Seconds at the stop, and out of sight at the other end. */
  wait: number;
  away: number;
}

/** In Gorg's frame, which is the avenue's but for `AVENUE_DZ`. */
export const V1_TRAM_LAYOUT: TramLayout = { z: TRAM.z + AVENUE_DZ, x0: TRAM.x0, x1: TRAM.x1, stopX: TRAM.stopX, wait: 9, away: 6 };

export interface TramStepEvents {
  arrived: boolean;
  departed: boolean;
  brakedForDog: boolean;
}

/** The tram in the middle of the avenue, between its last stop by the roundabout and the haze toward Barcelona. */
export class TramState {
  readonly layout: TramLayout;
  x: number;
  z: number;
  dir: 1 | -1 = 1;
  speed = 0;
  maxSpeed = 6.2;
  dwell = 2.0;
  stoppedAtStop = true;
  bellCd = 0;

  constructor(layout: TramLayout = V1_TRAM_LAYOUT) {
    this.layout = layout;
    this.x = layout.stopX;
    this.z = layout.z;
  }

  reset() {
    this.x = this.layout.stopX;
    this.dir = 1;
    this.speed = 0;
    this.dwell = 2.0;
    this.stoppedAtStop = true;
    this.bellCd = 0;
  }

  step(dt: number, dog: { x: number; z: number }): TramStepEvents {
    const ev: TramStepEvents = { arrived: false, departed: false, brakedForDog: false };
    if (this.bellCd > 0) this.bellCd = Math.max(0, this.bellCd - dt);

    const onTrack = Math.abs(dog.z - this.z) < 1.4;
    const ahead = (dog.x - this.x) * this.dir;
    const dogBlocking = onTrack && ahead > -1.5 && ahead < 11.0;

    if (this.dwell > 0) {
      this.dwell -= dt;
      this.speed = 0;
      if (this.dwell <= 0) {
        this.dwell = 0;
        ev.departed = true;
      }
      return ev;
    }

    if (dogBlocking) {
      this.speed = Math.max(0, this.speed - 14 * dt);
      if (this.bellCd <= 0) {
        this.bellCd = 3.2;
        ev.brakedForDog = true;
      }
    } else {
      const distToStop = (this.layout.stopX - this.x) * this.dir;
      if (!this.stoppedAtStop && distToStop >= -0.4 && distToStop < 16) {
        if (distToStop <= 0.35) {
          this.x = this.layout.stopX;
          this.speed = 0;
          this.dwell = this.layout.wait;
          this.stoppedAtStop = true;
          // The line ends here: turn around during the dwell instead of creeping into the x0 clamp.
          if (this.layout.stopX <= this.layout.x0 + 0.01) this.dir = 1;
          ev.arrived = true;
          return ev;
        }
        const want = Math.max(1.2, Math.sqrt(3.6 * Math.max(0.2, distToStop)));
        this.speed += Math.max(-9 * dt, Math.min(4 * dt, want - this.speed));
      } else {
        this.speed = Math.min(this.maxSpeed, this.speed + 3.2 * dt);
      }
    }

    this.x += this.dir * this.speed * dt;
    if (this.dir > 0 && this.x >= this.layout.x1) {
      this.x = this.layout.x1;
      this.dir = -1;
      this.speed = 0;
      this.dwell = this.layout.away;
      this.stoppedAtStop = false;
    } else if (this.dir < 0 && this.x <= this.layout.x0) {
      this.x = this.layout.x0;
      this.dir = 1;
      this.speed = 0;
      this.dwell = 1.4;
      // Safety net for large dt: reaching the terminus clamp still counts as having served the stop.
      this.stoppedAtStop = Math.abs(this.x - this.layout.stopX) < 0.5;
    }

    return ev;
  }
}

export const CART_LANES = [-185.8, -183.0, -180.2] as const;
export const CART_START_Z = 84.5;
export const CART_END_Z = 50.4;
export const CART_SAFE_SOUTH_Z = 51.4;
export const CART_SAFE_EAST_X = -176.8;
export const CART_HIT_R = 1.05;
export const CART_COOLDOWN = 15;
/** Where the minimap marks the cart run. */
export const CARTS_MAP_POS = { x: CART_LANES[1], z: 69 } as const;

export interface CartEntity {
  lane: number;
  x: number;
  z: number;
  speed: number;
  delay: number;
  active: boolean;
  passed: boolean;
}

export interface CartStepResult {
  startedRush: boolean;
  nextWave: boolean;
  hit: { x: number; z: number } | null;
  escaped: boolean;
}

export interface CartRushLayout {
  lanes: readonly [number, number, number];
  startZ: number;
  endZ: number;
  safeSouthZ: number;
  safeNorthZ: number;
  safeEastX: number;
  trigger: { x0: number; x1: number; z0: number; z1: number };
  bark: { x0: number; x1: number; z0: number; z1: number };
  beaconSouth: { x: number; z: number };
  beaconEast: { x: number; z: number };
}

export const V1_CART_RUSH_LAYOUT: CartRushLayout = {
  lanes: CART_LANES,
  startZ: CART_START_Z,
  endZ: CART_END_Z,
  safeSouthZ: CART_SAFE_SOUTH_Z,
  safeNorthZ: 86.5,
  safeEastX: CART_SAFE_EAST_X,
  trigger: { x0: -187.5, x1: -178.6, z0: 56, z1: 78 },
  bark: { x0: -188, x1: -177, z0: 52, z1: 84 },
  beaconSouth: { x: -183, z: 49.9 },
  beaconEast: { x: -175.8, z: 65.0 },
};

/** Runaway shopping carts sliding south down the Galeria del Canal esplanade. */
export class CartRushState {
  readonly layout: CartRushLayout;
  active = false;
  phase: 'idle' | 'warning' | 'charging' = 'idle';
  t = 0;
  warnDur = 1.3;
  cooldown = 0;
  survivedOnce = false;
  wave = 0;
  maxWaves = 2;

  carts: CartEntity[];

  constructor(layout: CartRushLayout = V1_CART_RUSH_LAYOUT) {
    this.layout = layout;
    this.carts = layout.lanes.map((x, lane) => ({
      lane,
      x,
      z: layout.startZ,
      speed: 8.1,
      delay: lane * 0.52,
      active: false,
      passed: false,
    }));
  }

  private setupWave(waveNum: number, dogX: number) {
    this.wave = waveNum;
    this.phase = 'warning';
    this.t = 0;
    this.warnDur = waveNum === 1 ? 1.3 : 0.95;
    const speed = 7.2 + waveNum * 0.9;
    const { lanes, startZ } = this.layout;
    const ranked = [0, 1, 2].sort(
      (a, b) => Math.abs(lanes[a] - dogX) - Math.abs(lanes[b] - dogX),
    );
    const delays = [0, 0, 0];
    ranked.forEach((laneIdx, rank) => {
      delays[laneIdx] = rank * 0.52;
    });
    this.carts = lanes.map((x, lane) => ({
      lane,
      x,
      z: startZ,
      speed,
      delay: delays[lane],
      active: false,
      passed: false,
    }));
  }

  canTrigger(dog: { x: number; z: number }, blocked: boolean): boolean {
    const tr = this.layout.trigger;
    return (
      !this.active
      && this.cooldown <= 0
      && !blocked
      && dog.x >= tr.x0
      && dog.x <= tr.x1
      && dog.z >= tr.z0
      && dog.z <= tr.z1
    );
  }

  tryBarkStart(dog: { x: number; z: number }, blocked: boolean): boolean {
    const bk = this.layout.bark;
    if (
      this.active
      || this.cooldown > 0
      || blocked
      || dog.x < bk.x0
      || dog.x > bk.x1
      || dog.z < bk.z0
      || dog.z > bk.z1
    ) {
      return false;
    }
    this.start(dog.x);
    return true;
  }

  start(dogX = this.layout.lanes[1]) {
    this.active = true;
    this.setupWave(1, dogX);
  }

  reset() {
    this.active = false;
    this.phase = 'idle';
    this.t = 0;
    this.cooldown = 0;
    this.wave = 0;
    for (let i = 0; i < this.carts.length; i++) {
      this.carts[i].x = this.layout.lanes[i];
      this.carts[i].z = this.layout.startZ;
      this.carts[i].active = false;
      this.carts[i].passed = false;
    }
  }

  step(dt: number, dog: { x: number; z: number }): CartStepResult {
    const out: CartStepResult = {
      startedRush: false,
      nextWave: false,
      hit: null,
      escaped: false,
    };

    if (!this.active) {
      if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
      return out;
    }

    this.t += dt;

    if (dog.z <= this.layout.safeSouthZ || dog.x >= this.layout.safeEastX || dog.z >= this.layout.safeNorthZ) {
      this.active = false;
      this.phase = 'idle';
      this.cooldown = CART_COOLDOWN;
      this.survivedOnce = true;
      out.escaped = true;
      return out;
    }

    if (this.phase === 'warning') {
      if (this.t >= this.warnDur) {
        this.phase = 'charging';
        this.t = 0;
        out.startedRush = true;
      }
      return out;
    }

    for (const c of this.carts) {
      if (c.passed) continue;
      if (!c.active && this.t >= c.delay) {
        c.active = true;
      }
      if (!c.active) continue;
      c.z -= c.speed * dt;
      if (Math.hypot(dog.x - c.x, dog.z - c.z) <= CART_HIT_R) {
        const hitPos = { x: c.x, z: c.z };
        this.active = false;
        this.phase = 'idle';
        this.cooldown = CART_COOLDOWN;
        out.hit = hitPos;
        return out;
      }
      if (c.z <= this.layout.endZ) {
        c.passed = true;
        c.active = false;
      }
    }

    if (this.carts.every((c) => c.passed)) {
      if (this.wave < this.maxWaves) {
        this.setupWave(this.wave + 1, dog.x);
        out.nextWave = true;
      } else {
        this.active = false;
        this.phase = 'idle';
        this.cooldown = CART_COOLDOWN;
        this.survivedOnce = true;
        out.escaped = true;
      }
    }

    return out;
  }
}
