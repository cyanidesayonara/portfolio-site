/*
  Pure runtime state machines for Phase 8 (Ronda / Parc):
  - TrafficState: cars and buses along Avinguda d'Alfons XIII
  - ScooterRushState: runaway delivery scooters over its crossing
  Kept free of Three.js imports so node --test can drive both directly.
*/
import { CROSSING, LANES, ROUNDABOUT, laneZ, type Lane } from './avenueGeom.ts';

export interface TrafficLayout {
  /** Where cars come in and go out, in the haze at both ends of the street. */
  x0: number;
  x1: number;
  lanes: readonly Lane[];
  crossing: { x0: number; x1: number; z0: number; z1: number };
}

export const V1_TRAFFIC_LAYOUT: TrafficLayout = { x0: -330, x1: 10, lanes: LANES, crossing: CROSSING };

export interface TrafficVehicle {
  lane: number;
  x: number;
  z: number;
  dir: 1 | -1;
  /** The speed it likes to keep, and the one it is doing. */
  speed: number;
  now: number;
  /** Half its length. */
  half: number;
  kind: 'car' | 'bus';
  /** How long somebody in the road has held it up. */
  held: number;
}

export interface TrafficStepEvents {
  passed: number;
  /** A driver who has waited long enough for somebody standing in the road. */
  honk: TrafficVehicle | null;
}

const BRAKE = 9, PULL_AWAY = 3.2;
/** Fastest round the island, and from how far out. */
const RING_SPEED = 5.2, RING_REACH = 17;

/**
  The avenue's traffic: two lanes each way, slowing for the roundabout, stopping before the crossing
  while anybody is on it or about to be, and stopping for anybody in the road. Nobody is ever hit.
*/
export class TrafficState {
  readonly layout: TrafficLayout;
  vehicles: TrafficVehicle[] = [];

  constructor(layout: TrafficLayout = V1_TRAFFIC_LAYOUT) {
    this.layout = layout;
    this.reset();
  }

  reset() {
    const { x0, x1, lanes } = this.layout, span = x1 - x0;
    this.vehicles = ([
      [0, 0.12, 8.5, 'bus'], [0, 0.62, 9.6, 'car'], [1, 0.34, 10.4, 'car'], [1, 0.86, 9.8, 'car'],
      [2, 0.05, 10.2, 'car'], [2, 0.55, 9.4, 'car'], [3, 0.28, 8.2, 'bus'], [3, 0.78, 9.8, 'car'],
    ] as const).map(([lane, u, speed, kind]) => {
      const x = x0 + span * u;
      return { lane, x, z: laneZ(lanes[lane], x), dir: lanes[lane].dir, speed, now: speed, half: kind === 'bus' ? 4.2 : 2.05, kind, held: 0 };
    });
  }

  step(dt: number, people: readonly { x: number; z: number }[] = []): TrafficStepEvents {
    const { x0, x1, lanes, crossing: C } = this.layout;
    const waiting = people.some((p) => p.x > C.x0 - 1.5 && p.x < C.x1 + 1.5 && p.z > C.z0 - 1.2 && p.z < C.z1 + 1.2);
    const out: TrafficStepEvents = { passed: 0, honk: null };
    for (const v of this.vehicles) {
      const lane = lanes[v.lane], front = v.x + v.dir * v.half;
      let free = Infinity, blocked = false;
      if (waiting) {
        const gap = ((v.dir > 0 ? C.x0 - 1.2 : C.x1 + 1.2) - front) * v.dir;
        if (gap > -0.8) free = Math.max(0, gap);
      }
      for (const p of people) {
        if (Math.abs(p.z - laneZ(lane, p.x)) > 1.9 || (p.x - v.x) * v.dir < -v.half) continue;
        const gap = (p.x - front) * v.dir - 1.4;
        if (gap < 0.4) blocked = true;
        free = Math.min(free, Math.max(0, gap));
      }
      for (const o of this.vehicles) {
        if (o === v || o.lane !== v.lane) continue;
        const gap = (o.x - v.x) * v.dir - o.half - v.half - 1.5;
        if ((o.x - v.x) * v.dir > 0) free = Math.min(free, Math.max(0, gap));
      }
      const cruise = Math.abs(v.x - ROUNDABOUT.x) < RING_REACH ? Math.min(v.speed, RING_SPEED) : v.speed;
      const want = Math.min(cruise, Math.sqrt(2 * BRAKE * 0.6 * free));
      v.now = want < v.now ? Math.max(want, v.now - BRAKE * 1.6 * dt) : Math.min(want, v.now + PULL_AWAY * dt);
      if (free < 0.02) v.now = 0;
      // Round the island it covers less of x for the same speed.
      const slope = laneZ(lane, v.x + 0.5) - laneZ(lane, v.x - 0.5);
      v.x += v.dir * Math.min((v.now * dt) / Math.hypot(1, slope), free);
      v.held = blocked && v.now < 0.3 ? v.held + dt : 0;
      if (v.held > 2.6) { v.held = -4; out.honk = v; }
      const end = v.dir > 0 ? x1 : x0, start = v.dir > 0 ? x0 : x1;
      if ((v.x - end) * v.dir > 0) {
        // Back in at the far end once there is room for it.
        const clear = this.vehicles.every((o) => o === v || o.lane !== v.lane || Math.abs(o.x - start) > 14);
        v.x = clear ? start : end;
        if (clear) out.passed++;
      }
      v.z = laneZ(lane, v.x);
    }
    return out;
  }
}

export const SCOOTER_LANES = [-189, -183, -177] as const;
export const SCOOTER_START_Z = 128.5;
export const SCOOTER_END_Z = 152.5;
export const SCOOTER_SAFE_SOUTH_Z = 126.5;
export const SCOOTER_SAFE_NORTH_Z = 154.5;
export const SCOOTER_SAFE_WEST_X = -199.0;
export const SCOOTER_SAFE_EAST_X = -167.0;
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
  trigger: { x0: CROSSING.x0 - 7, x1: CROSSING.x1 + 7, z0: 121, z1: 136 },
  bark: { x0: CROSSING.x0 - 9, x1: CROSSING.x1 + 9, z0: 118, z1: 150 },
  beaconSouth: { x: -183, z: 126.0 },
  beaconNorth: { x: -183, z: 154.0 },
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
