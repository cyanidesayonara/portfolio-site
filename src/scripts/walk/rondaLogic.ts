/*
  Pure runtime state machines for Phase 8 (Ronda / Parc):
  - TrafficState: ambient cars and buses looping through the sunken highway trench
  - ScooterRushState: runaway delivery scooters across the overpass approaches
  Kept free of Three.js imports so node --test can drive both directly.
*/
import { RONDA_BRIDGE, RONDA_TRAFFIC } from './rondaGeom.ts';

export interface TrafficLayout {
  x0: number;
  x1: number;
  laneZ: readonly [number, number, number];
}

export const V1_TRAFFIC_LAYOUT: TrafficLayout = {
  x0: RONDA_TRAFFIC.x0,
  x1: RONDA_TRAFFIC.x1,
  laneZ: RONDA_TRAFFIC.laneZ,
};

export interface TrafficVehicle {
  lane: number;
  x: number;
  z: number;
  dir: 1 | -1;
  speed: number;
  kind: 'car' | 'bus';
}

export interface TrafficStepEvents {
  passed: number;
}

/** Ambient trench traffic — no dog hits; the life layer adds occasional horns. */
export class TrafficState {
  readonly layout: TrafficLayout;
  vehicles: TrafficVehicle[] = [];

  constructor(layout: TrafficLayout = V1_TRAFFIC_LAYOUT) {
    this.layout = layout;
    this.reset();
  }

  reset() {
    const { x0, x1, laneZ: lanes } = this.layout;
    const span = x1 - x0;
    const at = (u: number) => x0 + span * u;
    this.vehicles = [
      { lane: 0, x: at(6 / 102), z: lanes[0], dir: 1, speed: 11.5, kind: 'car' },
      { lane: 1, x: at(56 / 102), z: lanes[1], dir: -1, speed: 9.2, kind: 'bus' },
      { lane: 2, x: at(86 / 102), z: lanes[2], dir: 1, speed: 13.0, kind: 'car' },
      { lane: 0, x: at(71 / 102), z: lanes[0], dir: 1, speed: 10.4, kind: 'car' },
      { lane: 1, x: at(26 / 102), z: lanes[1], dir: -1, speed: 8.6, kind: 'bus' },
      { lane: 2, x: at(41 / 102), z: lanes[2], dir: 1, speed: 12.2, kind: 'car' },
    ];
  }

  step(dt: number): TrafficStepEvents {
    let passed = 0;
    for (const v of this.vehicles) {
      v.x += v.dir * v.speed * dt;
      if (v.dir > 0 && v.x > this.layout.x1) {
        v.x = this.layout.x0;
        passed++;
      } else if (v.dir < 0 && v.x < this.layout.x0) {
        v.x = this.layout.x1;
        passed++;
      }
    }
    return { passed };
  }
}

export const SCOOTER_LANES = [-174.5, -165.0, -155.5] as const;
export const SCOOTER_START_Z = 128.5;
export const SCOOTER_END_Z = 152.5;
export const SCOOTER_SAFE_SOUTH_Z = 126.5;
export const SCOOTER_SAFE_NORTH_Z = 154.5;
export const SCOOTER_SAFE_WEST_X = -182.0;
export const SCOOTER_SAFE_EAST_X = -148.0;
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
  trigger: { x0: RONDA_BRIDGE.x0 - 2, x1: RONDA_BRIDGE.x1 + 2, z0: 120, z1: 136 },
  bark: { x0: RONDA_BRIDGE.x0 - 4, x1: RONDA_BRIDGE.x1 + 4, z0: 118, z1: 150 },
  beaconSouth: { x: -165, z: 126.0 },
  beaconNorth: { x: -165, z: 154.0 },
};

/** Runaway delivery scooters charging north across the Pont de vianants approaches. */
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

  /** Trigger zone: south approach to the overpass. */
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
