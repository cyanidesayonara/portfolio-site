/*
  Pure runtime state for Phase 8 (Ronda / Parc): ScooterRushState, runaway delivery scooters over the
  zebra on Avinguda del Marquès de Mont-roig, in the park's frame. Kept free of Three.js imports so node --test can drive it directly.
  The traffic there is the town's (townTraffic.ts).
*/
import { CROSSING } from './avenueGeom.ts';
import { TO_AVENUE } from './rondaGeom.ts';

export const SCOOTER_LANES = [-201, -195, -189] as const;
export const SCOOTER_START_Z = 128.5 - TO_AVENUE;
export const SCOOTER_END_Z = 152.5 - TO_AVENUE;
export const SCOOTER_SAFE_SOUTH_Z = 126.5 - TO_AVENUE;
export const SCOOTER_SAFE_NORTH_Z = 154.5 - TO_AVENUE;
export const SCOOTER_SAFE_WEST_X = -210.0;
export const SCOOTER_SAFE_EAST_X = -180.0;
export const SCOOTER_HIT_R = 1.05;
export const SCOOTER_COOLDOWN = 15;

export interface ScooterEntity {
  lane: number;
  x: number;
  z: number;
  speed: number;
  delay: number;
  active: boolean;
  passed: boolean;
}

export interface ScooterStepResult {
  startedRush: boolean;
  nextWave: boolean;
  hit: { x: number; z: number } | null;
  escaped: boolean;
}

export interface ScooterRushLayout {
  lanes: readonly [number, number, number];
  startZ: number;
  endZ: number;
  safeSouthZ: number;
  safeNorthZ: number;
  safeWestX: number;
  safeEastX: number;
  trigger: { x0: number; x1: number; z0: number; z1: number };
  bark: { x0: number; x1: number; z0: number; z1: number };
  beaconSouth: { x: number; z: number };
  beaconNorth: { x: number; z: number };
}

export const V1_SCOOTER_RUSH_LAYOUT: ScooterRushLayout = {
  lanes: SCOOTER_LANES,
  startZ: SCOOTER_START_Z,
  endZ: SCOOTER_END_Z,
  safeSouthZ: SCOOTER_SAFE_SOUTH_Z,
  safeNorthZ: SCOOTER_SAFE_NORTH_Z,
  safeWestX: SCOOTER_SAFE_WEST_X,
  safeEastX: SCOOTER_SAFE_EAST_X,
  trigger: { x0: CROSSING.x0 - 7, x1: CROSSING.x1 + 7, z0: 121 - TO_AVENUE, z1: 136 - TO_AVENUE },
  bark: { x0: CROSSING.x0 - 9, x1: CROSSING.x1 + 9, z0: 118 - TO_AVENUE, z1: 150 - TO_AVENUE },
  beaconSouth: { x: -195, z: 126 - TO_AVENUE },
  beaconNorth: { x: -195, z: 154 - TO_AVENUE },
};

/** Runaway delivery scooters charging inland over the crossing. */
export class ScooterRushState {
  readonly layout: ScooterRushLayout;
  active = false;
  phase: 'idle' | 'warning' | 'charging' = 'idle';
  t = 0;
  warnDur = 1.3;
  cooldown = 0;
  survivedOnce = false;
  wave = 0;
  maxWaves = 2;

  scooters: ScooterEntity[];

  constructor(layout: ScooterRushLayout = V1_SCOOTER_RUSH_LAYOUT) {
    this.layout = layout;
    this.scooters = layout.lanes.map((x, lane) => ({
      lane,
      x,
      z: layout.startZ,
      speed: 8.4,
      delay: lane * 0.48,
      active: false,
      passed: false,
    }));
  }

  private setupWave(waveNum: number, dogX: number) {
    this.wave = waveNum;
    this.phase = 'warning';
    this.t = 0;
    this.warnDur = waveNum === 1 ? 1.3 : 0.95;
    const speed = 7.6 + waveNum * 1.0;
    const { lanes, startZ } = this.layout;
    const ranked = [0, 1, 2].sort(
      (a, b) => Math.abs(lanes[a] - dogX) - Math.abs(lanes[b] - dogX),
    );
    const delays = [0, 0, 0];
    ranked.forEach((laneIdx, rank) => {
      delays[laneIdx] = rank * 0.48;
    });
    this.scooters = lanes.map((x, lane) => ({
      lane,
      x,
      z: startZ,
      speed,
      delay: delays[lane],
      active: false,
      passed: false,
    }));
  }

  /** Trigger zone: seaward side of the crossing. */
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
    for (let i = 0; i < this.scooters.length; i++) {
      this.scooters[i].x = this.layout.lanes[i];
      this.scooters[i].z = this.layout.startZ;
      this.scooters[i].active = false;
      this.scooters[i].passed = false;
    }
  }

  step(dt: number, dog: { x: number; z: number }): ScooterStepResult {
    const out: ScooterStepResult = {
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

    if (
      dog.z <= this.layout.safeSouthZ
      || dog.z >= this.layout.safeNorthZ
      || dog.x <= this.layout.safeWestX
      || dog.x >= this.layout.safeEastX
    ) {
      this.active = false;
      this.phase = 'idle';
      this.cooldown = SCOOTER_COOLDOWN;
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

    for (const s of this.scooters) {
      if (s.passed) continue;
      if (!s.active && this.t >= s.delay) {
        s.active = true;
      }
      if (!s.active) continue;
      s.z += s.speed * dt;
      if (Math.hypot(dog.x - s.x, dog.z - s.z) <= SCOOTER_HIT_R) {
        const hitPos = { x: s.x, z: s.z };
        this.active = false;
        this.phase = 'idle';
        this.cooldown = SCOOTER_COOLDOWN;
        out.hit = hitPos;
        return out;
      }
      if (s.z >= this.layout.endZ) {
        s.passed = true;
        s.active = false;
      }
    }

    if (this.scooters.every((s) => s.passed)) {
      if (this.wave < this.maxWaves) {
        this.setupWave(this.wave + 1, dog.x);
        out.nextWave = true;
      } else {
        this.active = false;
        this.phase = 'idle';
        this.cooldown = SCOOTER_COOLDOWN;
        this.survivedOnce = true;
        out.escaped = true;
      }
    }

    return out;
  }
}
