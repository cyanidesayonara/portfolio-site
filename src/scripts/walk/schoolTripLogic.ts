/*
  Pure state machine for the school trip outside the Museu, on the corner of Carrer Major at the foot of
  the climb (in the hill's local frame). The museum guide tells a class about Roman Baetulo beside the marble
  legionary, and the kids keep drifting off: up the hill, along the street, over to the bar and round the
  corner. Millie heads them off and barks to send them back. The talk runs
  TRIP_TALK seconds; three kids reaching the edge calls the trip off. Free of Three.js imports so
  node --test can drive whole trips.
*/

/** The legionary statue the class gathers around (the old boss's pedestal). */
export const TRIP_STATUE = { x: 0.7, z: 163.7 };
/** Where each kid stands while listening, between the statue and the guide. */
export const TRIP_SLOTS = [
  { x: 3.1, z: 162.4 },
  { x: 3.8, z: 163.8 },
  { x: 3.1, z: 165.2 },
] as const;
export const TRIP_TEACHER = { x: 3.3, z: 167.4 };
/** Where kids wander off to. Reaching one counts as a kid lost to the trip. */
export const TRIP_EDGES = [
  { x: -0.5, z: 173.4, label: 'the hill' },
  { x: 16.0, z: 157.0, label: 'the street' },
  { x: 7.0, z: 156.2, label: 'the bar' },
  { x: -2.0, z: 156.4, label: 'the corner' },
] as const;
/** The museum's corner; leaving it (with slack) calls the trip off. */
export const TRIP_AREA = { x0: -3, x1: 16.5, z0: 155.5, z1: 174, slack: 5 };
export const TRIP_TALK = 45;
export const TRIP_MAX_LOST = 3;
/** How close Millie must be to a wandering kid for a bark to send them back. */
export const TRIP_HERD_R = 3.2;
export const TRIP_START_R = 6.2;

export type TripStateName = 'idle' | 'talk' | 'won' | 'failed';
export type KidMode = 'listen' | 'wander' | 'return';

export interface TripKid {
  x: number;
  z: number;
  mode: KidMode;
  edge: number;
  /** 0 at the slot, 1 at the edge (for the telegraph). */
  progress: number;
  speed: number;
  sx: number;
  sz: number;
}

export interface TripStepEvents {
  wandered?: number;
  herded?: number[];
  lost?: number;
  won?: boolean;
  failed?: boolean;
  quit?: boolean;
}

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class SchoolTripState {
  state: TripStateName = 'idle';
  t = 0;
  dur = 0;
  lost = 0;
  herded = 0;
  wonOnce = false;
  kids: TripKid[] = TRIP_SLOTS.map((s) => ({ x: s.x, z: s.z, mode: 'listen' as KidMode, edge: 0, progress: 0, speed: 0, sx: s.x, sz: s.z }));
  private nextIn = 0;
  private rand: () => number;

  constructor(seed = Date.now()) {
    this.rand = lcg(seed);
  }

  get active(): boolean {
    return this.state !== 'idle';
  }

  get talking(): boolean {
    return this.state === 'talk';
  }

  /** 0..1 through the guide's talk. */
  get talkProgress(): number {
    return this.state === 'talk' ? Math.min(1, this.t / TRIP_TALK) : 0;
  }

  private gather() {
    this.kids.forEach((k, i) => Object.assign(k, { x: TRIP_SLOTS[i].x, z: TRIP_SLOTS[i].z, mode: 'listen', progress: 0, speed: 0 }));
  }

  start() {
    this.state = 'talk';
    this.t = 0;
    this.lost = 0;
    this.herded = 0;
    this.nextIn = 3;
    this.gather();
  }

  reset() {
    this.state = 'idle';
    this.t = 0;
    this.dur = 0;
    this.lost = 0;
    this.herded = 0;
    this.gather();
  }

  /** How many kids may be off at once, and how long until the next one goes, as the talk drags on. */
  private pace() {
    const p = this.talkProgress;
    return { maxOut: p < 0.35 ? 1 : 2, gap: 6 - p * 2.5, walkT: 7.5 - p * 2 };
  }

  private sendOff(): number | null {
    const free = this.kids.map((k, i) => (k.mode === 'listen' ? i : -1)).filter((i) => i >= 0);
    if (!free.length) return null;
    const i = free[Math.floor(this.rand() * free.length)];
    const k = this.kids[i];
    // Prefer an edge nobody else is heading for.
    const taken = new Set(this.kids.filter((o) => o.mode === 'wander').map((o) => o.edge));
    const edges = TRIP_EDGES.map((_, e) => e).filter((e) => !taken.has(e));
    k.edge = edges[Math.floor(this.rand() * edges.length)] ?? 0;
    const e = TRIP_EDGES[k.edge];
    k.sx = k.x;
    k.sz = k.z;
    k.speed = Math.hypot(e.x - k.x, e.z - k.z) / this.pace().walkT;
    k.mode = 'wander';
    k.progress = 0;
    return i;
  }

  /** E near a wandering kid sends every wanderer in reach back to the group. */
  bark(dog: { x: number; z: number }): number[] {
    if (this.state !== 'talk') return [];
    const sent: number[] = [];
    this.kids.forEach((k, i) => {
      if (k.mode === 'wander' && Math.hypot(k.x - dog.x, k.z - dog.z) <= TRIP_HERD_R) {
        k.mode = 'return';
        this.herded++;
        sent.push(i);
      }
    });
    return sent;
  }

  step(dt: number, dog: { x: number; z: number }): TripStepEvents {
    const ev: TripStepEvents = {};
    // Kids walk whatever the state: wanderers out, returners back to their slots.
    this.kids.forEach((k, i) => {
      if (k.mode === 'listen') return;
      const tgt = k.mode === 'wander' ? TRIP_EDGES[k.edge] : TRIP_SLOTS[i];
      const spd = k.mode === 'wander' ? k.speed : 1.7;
      const dx = tgt.x - k.x, dz = tgt.z - k.z, d = Math.hypot(dx, dz);
      const mv = Math.min(d, spd * dt);
      if (d > 1e-6) { k.x += (dx / d) * mv; k.z += (dz / d) * mv; }
      if (k.mode === 'wander') {
        const total = Math.hypot(tgt.x - k.sx, tgt.z - k.sz) || 1;
        k.progress = Math.min(1, 1 - (d - mv) / total);
        if (d - mv <= 0.05 && this.state === 'talk') {
          this.lost++;
          ev.lost = i;
          k.mode = 'return';
        }
      } else if (d - mv <= 0.05) {
        k.mode = 'listen';
        k.progress = 0;
      }
    });

    if (this.state === 'idle') return ev;
    this.t += dt;

    if (this.state === 'won' || this.state === 'failed') {
      if (this.t >= this.dur) this.reset();
      return ev;
    }

    const s = TRIP_AREA.slack;
    if (dog.x < TRIP_AREA.x0 - s || dog.x > TRIP_AREA.x1 + s || dog.z < TRIP_AREA.z0 - s || dog.z > TRIP_AREA.z1 + s) {
      this.reset();
      ev.quit = true;
      return ev;
    }

    if (this.lost >= TRIP_MAX_LOST) {
      ev.failed = true;
      this.end('failed');
      return ev;
    }
    if (this.t >= TRIP_TALK) {
      this.wonOnce = true;
      ev.won = true;
      this.end('won');
      return ev;
    }

    this.nextIn -= dt;
    if (this.nextIn <= 0) {
      const { maxOut, gap } = this.pace();
      const out = this.kids.filter((k) => k.mode === 'wander').length;
      if (out < maxOut && this.t < TRIP_TALK - 4) {
        const i = this.sendOff();
        if (i !== null) ev.wandered = i;
      }
      this.nextIn = gap;
    }
    return ev;
  }

  private end(next: 'won' | 'failed') {
    this.state = next;
    this.t = 0;
    this.dur = 2.4;
    for (const k of this.kids) if (k.mode === 'wander') k.mode = 'return';
  }
}
