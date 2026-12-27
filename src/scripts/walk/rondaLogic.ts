/*
  Pure runtime state machines for Phase 8 (Ronda / Parc):
  - TrafficState: cars and buses through the roundabout on Avinguda d'Alfons XIII
  - ScooterRushState: runaway delivery scooters over its crossing
  Kept free of Three.js imports so node --test can drive both directly.
*/
import { CROSSING, CROSSINGS, ROAD, ROUNDABOUT, ROUTES, roundTo, routeAt, type Route } from './avenueGeom.ts';

export interface TrafficVehicle {
  /** Its way through (ROUTES), and how far along that its middle is. */
  route: number;
  s: number;
  x: number;
  z: number;
  /** Which way it faces. */
  dx: number;
  dz: number;
  /** The speed it likes to keep, and the one it is doing. */
  speed: number;
  now: number;
  /** Half its length. */
  half: number;
  kind: 'car' | 'bus';
  /** Past the give-way line, and not yet out of the roundabout. */
  inside: boolean;
  /** Turned onto the avenue, coming up from the sea. */
  joined: boolean;
  /** How long somebody in the road has held it up. */
  held: number;
}

/** Where somebody `r` wide who has walked into `v` is put: out at its nearest side. Null when clear of it. */
export function outOfVehicle(v: Pick<TrafficVehicle, 'x' | 'z' | 'dx' | 'dz' | 'half' | 'kind'>, p: { x: number; z: number }, r: number): { x: number; z: number } | null {
  const ex = p.x - v.x, ez = p.z - v.z, along = ex * v.dx + ez * v.dz, side = ez * v.dx - ex * v.dz;
  const over = v.half + r - Math.abs(along), wide = (v.kind === 'bus' ? 1.25 : 0.92) + r - Math.abs(side);
  if (over <= 0 || wide <= 0) return null;
  const [a, b] = over < wide ? [Math.sign(along || 1) * over, 0] : [0, Math.sign(side || 1) * wide];
  return { x: p.x + v.dx * a - v.dz * b, z: p.z + v.dz * a + v.dx * b };
}

export interface TrafficStepEvents {
  passed: number;
  /** A driver who has waited long enough for somebody standing in the road. */
  honk: TrafficVehicle | null;
}

const BRAKE = 9, PULL_AWAY = 3.2;
/** Fastest round the island, and along the two smaller streets. */
const RING_SPEED = 5.2, STREET_SPEED = 7;
type P = { x: number; z: number };
/** Seeded numbers of its own, so a run can be repeated (textures.ts has the walk's, but needs three.js). */
const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/**
  The traffic: cars come in by one street and go out by another, giving way to whoever is already
  going round the island. They stop before a zebra while anybody is on it or about to be, and
  for anybody in the road. Nobody is ever hit.
*/
export class TrafficState {
  readonly routes: readonly Route[] = ROUTES;
  vehicles: TrafficVehicle[] = [];
  private r = rng(417);

  constructor() { this.reset(); }

  reset() {
    this.r = rng(417);
    this.vehicles = ([
      [0, 0.1, 8.5, 'bus'], [1, 0.3, 8.2, 'bus'], [2, 0.62, 9.6, 'car'], [3, 0.72, 10.4, 'car'], [8, 0.45, 9.2, 'car'],
      [9, 0.42, 9.8, 'car'], [5, 0.02, 9.4, 'car'], [7, 0.2, 9.0, 'car'], [10, 0.12, 9.6, 'car'], [6, 0.7, 9.8, 'car'],
    ] as const).map(([route, u, speed, kind]) => {
      const s = this.routes[route].length * u;
      return { route, s, ...routeAt(this.routes[route], s), speed, now: speed, half: kind === 'bus' ? 4.2 : 2.05, kind, inside: false, joined: false, held: 0 };
    });
  }

  /** May `v` go past the give-way line: is nobody coming round, or just ahead of it? */
  private clear(v: TrafficVehicle, at: P): boolean {
    const a = Math.atan2(at.z - ROUNDABOUT.z, at.x - ROUNDABOUT.x);
    return this.vehicles.every((o) => {
      if (o === v || !o.inside) return true;
      const back = roundTo(Math.atan2(o.z - ROUNDABOUT.z, o.x - ROUNDABOUT.x), a);
      return back > 1.4 && back < Math.PI * 2 - 0.55;
    });
  }

  step(dt: number, people: readonly P[] = []): TrafficStepEvents {
    const busy = CROSSINGS.map((c) => {
      const [px, pz] = c.along === 'x' ? [1.5, 1.2] : [1.2, 1.5];
      return people.some((p) => p.x > c.x0 - px && p.x < c.x1 + px && p.z > c.z0 - pz && p.z < c.z1 + pz);
    });
    const out: TrafficStepEvents = { passed: 0, honk: null };
    for (const v of this.vehicles) {
      const R = this.routes[v.route], front = v.s + v.half;
      let free = Infinity, blocked = false;
      for (const c of R.crossings) if (busy[c.i]) {
        const gap = c.s0 - 1.2 - front;
        if (gap > -0.8) free = Math.min(free, Math.max(0, gap));
      }
      if (R.join && !v.joined) {
        const gap = R.join - front;
        // Onto the avenue's near lane only when nobody is coming along it.
        if (gap < 1.6 && this.vehicles.every((o) => o === v || o.dx > -0.5 || o.z < ROAD.z0 || o.z > ROAD.z - 2.6 || o.x + o.half < ROUNDABOUT.x + 12 || o.x - o.half > -134)) v.joined = true;
        else free = Math.min(free, Math.max(0, gap));
      }
      if (R.enter && !v.inside && front < R.enter + 0.8) {
        const gap = R.enter - front;
        if (gap < 1.6 && this.clear(v, routeAt(R, R.enter))) v.inside = true;
        else free = Math.min(free, Math.max(0, gap));
      }
      if (v.inside && v.s - v.half > R.leave) v.inside = false;
      // Whoever is in the way over the stretch it needs to stop in.
      const look = 5 + (v.now * v.now) / (BRAKE * 1.2);
      for (let t = -v.half * 2; t <= look; t += 0.8) {
        const q = routeAt(R, front + t);
        if (t >= 0) for (const o of this.vehicles) {
          if (o === v) continue;
          for (const k of [-0.7, 0, 0.7]) {
            if (Math.hypot(o.x + o.dx * o.half * k - q.x, o.z + o.dz * o.half * k - q.z) < 1.9) free = Math.min(free, Math.max(0, t - 2.2));
          }
        }
        for (const p of people) if (Math.hypot(p.x - q.x, p.z - q.z) < 1.75) {
          free = Math.min(free, Math.max(0, t - 1.2));
          if (t < 2.4) blocked = true;
        }
      }
      const slow = Math.abs(v.dz) > 0.3 || Math.abs(v.z - ROAD.z) > 14;
      const ring = R.enter > 0 && front > R.enter - 5 && v.s - v.half < R.leave + 2;
      const cruise = Math.min(v.speed, ring ? RING_SPEED : slow ? STREET_SPEED : Infinity);
      const want = Math.min(cruise, Math.sqrt(2 * BRAKE * 0.6 * free));
      v.now = want < v.now ? Math.max(want, v.now - BRAKE * 1.6 * dt) : Math.min(want, v.now + PULL_AWAY * dt);
      if (free < 0.02) v.now = 0;
      v.s += Math.min(v.now * dt, free);
      v.held = blocked && v.now < 0.3 ? v.held + dt : 0;
      if (v.held > 2.6) { v.held = -4; out.honk = v; }
      if (v.s > R.length) {
        // Out into the haze, and back in by another way once there is room for it there.
        const next = this.pick(v.kind === 'bus'), start = routeAt(this.routes[next], 0);
        if (this.vehicles.every((o) => o === v || Math.hypot(o.x - start.x, o.z - start.z) > 16)) { v.route = next; v.s = 0; v.joined = false; out.passed++; } else v.s = R.length;
      }
      Object.assign(v, routeAt(this.routes[v.route], v.s));
    }
    return out;
  }

  private pick(bus: boolean): number {
    const fits = this.routes.flatMap((r, i) => (!bus || r.bus ? [i] : []));
    return fits[Math.floor(this.r() * fits.length)];
  }
}

export const SCOOTER_LANES = [-201, -195, -189] as const;
export const SCOOTER_START_Z = 128.5;
export const SCOOTER_END_Z = 152.5;
export const SCOOTER_SAFE_SOUTH_Z = 126.5;
export const SCOOTER_SAFE_NORTH_Z = 154.5;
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
  trigger: { x0: CROSSING.x0 - 7, x1: CROSSING.x1 + 7, z0: 121, z1: 136 },
  bark: { x0: CROSSING.x0 - 9, x1: CROSSING.x1 + 9, z0: 118, z1: 150 },
  beaconSouth: { x: -195, z: 126.0 },
  beaconNorth: { x: -195, z: 154.0 },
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
