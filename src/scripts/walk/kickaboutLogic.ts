/*
  Pure state machine for the port kickabout on Moll de Llevant: the kids take turns shooting at a
  goal made of two backpacks, and Millie keeps goal. Six shots a round; three saves win it, four
  goals lose it. Works in the marina's local frame and stays free of Three.js imports, so
  node --test can drive whole rounds.
*/

/** The goal mouth on the quay: two backpacks on the line x, from z0 to z1. */
export const KICK_GOAL = { x: -186, z0: -14.5, z1: -9.5 };
/** Where the kids put the ball down for each shot. */
export const KICK_SPOT = { x: -198, z: -12 };
/** The quay the game is played on; leaving it (with some slack) calls the game off. */
export const KICK_AREA = { x0: -207, x1: -182, z0: -23, z1: -1.5, slack: 4 };
export const KICK_SHOTS = 6;
export const KICK_SAVES_TO_WIN = 3;
/** How close Millie must be to the ball (ground distance) to stop it, and how high she can reach. */
export const KICK_SAVE_R = 0.95;
export const KICK_SAVE_H = 1.3;
/** How close to the goal Millie must be to start a game. */
export const KICK_START_R = 6.5;

export type KickStateName = 'idle' | 'setup' | 'windup' | 'flight' | 'result' | 'won' | 'lost';
export type ShotKind = 'ground' | 'lob' | 'feint';

export interface KickaboutLayout {
  goal: { x: number; z0: number; z1: number };
  spot: { x: number; z: number };
  area: { x0: number; x1: number; z0: number; z1: number; slack: number };
}

export const V1_KICKABOUT_LAYOUT: KickaboutLayout = {
  goal: KICK_GOAL,
  spot: KICK_SPOT,
  area: KICK_AREA,
};

export interface KickStepEvents {
  kicked?: ShotKind;
  feinted?: boolean;
  saved?: { x: number; z: number };
  scored?: { x: number; z: number };
  won?: boolean;
  lost?: boolean;
  quit?: boolean;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const MOUTH_MARGIN = 0.45;

/** The shot plan: which kind of shot each of the six is, and how quick the kicker is. */
const PLAN: { kind: ShotKind; windup: number; speed: number }[] = [
  { kind: 'ground', windup: 0.95, speed: 10.0 },
  { kind: 'lob', windup: 0.95, speed: 9.0 },
  { kind: 'ground', windup: 0.8, speed: 11.5 },
  { kind: 'feint', windup: 0.85, speed: 11.0 },
  { kind: 'lob', windup: 0.75, speed: 10.0 },
  { kind: 'feint', windup: 0.7, speed: 12.5 },
];

/** A small seeded generator, so a round can be replayed in tests. */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class KickaboutState {
  readonly layout: KickaboutLayout;
  state: KickStateName = 'idle';
  stateT = 0;
  dur = 0;
  shot = 0;
  saves = 0;
  goals = 0;
  /** Which kid takes the current shot (they take turns). */
  kicker = 0;
  kind: ShotKind = 'ground';
  speed = 10;
  /** Where the shot is aimed on the goal line (z), and where it was first shown for a feint. */
  aimZ: number;
  shownZ: number;
  feintDone = false;
  /** The ball, in the marina's local frame; vx/vz/vy are used once it is deflected or rolls on. */
  ball: { x: number; y: number; z: number; vx: number; vy: number; vz: number; live: boolean; loose: boolean };
  flightT = 0;
  flightDur = 1;
  lastResult: 'save' | 'goal' | null = null;
  wonOnce = false;
  private rand: () => number;

  constructor(seed = Date.now(), layout: KickaboutLayout = V1_KICKABOUT_LAYOUT) {
    this.layout = layout;
    this.aimZ = layout.spot.z;
    this.shownZ = layout.spot.z;
    this.ball = { x: layout.spot.x, y: 0, z: layout.spot.z, vx: 0, vy: 0, vz: 0, live: false, loose: false };
    this.rand = lcg(seed);
  }

  get active(): boolean {
    return this.state !== 'idle';
  }

  get playing(): boolean {
    return this.state === 'setup' || this.state === 'windup' || this.state === 'flight' || this.state === 'result';
  }

  private enter(next: KickStateName, dur: number) {
    this.state = next;
    this.stateT = 0;
    this.dur = dur;
  }

  private placeBall() {
    Object.assign(this.ball, { x: this.layout.spot.x, y: 0, z: this.layout.spot.z, vx: 0, vy: 0, vz: 0, live: false, loose: false });
  }

  start() {
    this.shot = 0;
    this.saves = 0;
    this.goals = 0;
    this.kicker = 0;
    this.lastResult = null;
    this.placeBall();
    this.nextShot();
  }

  reset() {
    this.shot = 0;
    this.saves = 0;
    this.goals = 0;
    this.lastResult = null;
    this.placeBall();
    this.enter('idle', 0);
  }

  private nextShot() {
    const p = PLAN[this.shot];
    this.shot++;
    this.kind = p.kind;
    this.speed = p.speed;
    this.feintDone = false;
    this.placeBall();
    this.enter('setup', 1.1);
  }

  /** The kicker picks a corner, away from where Millie stands when she is off-center. */
  private pickAim(dogZ: number) {
    const lo = this.layout.goal.z0 + MOUTH_MARGIN, hi = this.layout.goal.z1 - MOUTH_MARGIN;
    const mid = (lo + hi) / 2;
    const side = Math.abs(dogZ - mid) > 0.6 ? (dogZ < mid ? 1 : -1) : (this.rand() < 0.5 ? -1 : 1);
    const depth = 0.55 + this.rand() * 0.45;
    return clamp(mid + side * depth * (hi - mid), lo, hi);
  }

  /** Advance one tick; `dog.y` is Millie's height above the quay. */
  step(dt: number, dog: { x: number; z: number; y?: number }): KickStepEvents {
    const ev: KickStepEvents = {};
    const b = this.ball;
    const { goal, spot, area } = this.layout;

    // A loose ball (saved, or past the line) rolls on and settles, whatever the state.
    if (b.loose) {
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.vy -= 18 * dt;
      b.y = Math.max(0, b.y + b.vy * dt);
      if (b.y === 0) { b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.35 : 0; }
      const f = Math.exp(-2.2 * dt);
      b.vx *= f; b.vz *= f;
      b.x = clamp(b.x, area.x0, area.x1);
      b.z = clamp(b.z, area.z0, area.z1);
    }

    if (this.state === 'idle') return ev;
    this.stateT += dt;

    if (this.state === 'won' || this.state === 'lost') {
      if (this.stateT >= this.dur) this.reset();
      return ev;
    }

    const s = area.slack;
    if (dog.x < area.x0 - s || dog.x > area.x1 + s || dog.z < area.z0 - s || dog.z > area.z1 + s) {
      this.reset();
      ev.quit = true;
      return ev;
    }

    switch (this.state) {
      case 'setup':
        if (this.stateT >= this.dur) {
          this.aimZ = this.pickAim(dog.z);
          this.shownZ = this.aimZ;
          this.enter('windup', PLAN[this.shot - 1].windup);
        }
        break;

      case 'windup':
        // A feint shows one corner, then switches to the other just before the kick.
        if (this.kind === 'feint' && !this.feintDone && this.stateT >= this.dur * 0.6) {
          const mid = (goal.z0 + goal.z1) / 2;
          this.aimZ = clamp(mid - (this.shownZ - mid), goal.z0 + MOUTH_MARGIN, goal.z1 - MOUTH_MARGIN);
          this.feintDone = true;
          ev.feinted = true;
        }
        if (this.stateT >= this.dur) {
          const d = Math.hypot(goal.x - spot.x, this.aimZ - spot.z);
          this.flightDur = d / this.speed;
          this.flightT = 0;
          b.live = true;
          ev.kicked = this.kind;
          this.enter('flight', this.flightDur + 0.5);
        }
        break;

      case 'flight': {
        this.flightT += dt;
        const u = this.flightT / this.flightDur;
        const uc = Math.min(1, u);
        b.x = spot.x + (goal.x - spot.x) * uc;
        b.z = spot.z + (this.aimZ - spot.z) * uc;
        // A lob rises over the first half and drops to about knee height at the line.
        b.y = this.kind === 'lob' ? Math.sin(uc * Math.PI * 0.82) * 1.8 + uc * 0.15 : 0.11;

        const dy = b.y - (dog.y ?? 0);
        if (Math.hypot(b.x - dog.x, b.z - dog.z) <= KICK_SAVE_R && dy <= KICK_SAVE_H) {
          this.saves++;
          this.lastResult = 'save';
          b.live = false;
          b.loose = true;
          // Parried back out toward the kids, glancing off to whichever side it hit.
          b.vx = -5.5;
          b.vz = clamp((b.z - dog.z) * 5, -3.5, 3.5);
          b.vy = 3.2;
          ev.saved = { x: b.x, z: b.z };
          this.enter('result', 1.3);
          break;
        }
        if (u >= 1) {
          this.goals++;
          this.lastResult = 'goal';
          b.live = false;
          b.loose = true;
          b.vx = this.speed * 0.5;
          b.vz = ((this.aimZ - spot.z) / this.flightDur) * 0.5;
          b.vy = 0;
          ev.scored = { x: b.x, z: b.z };
          this.enter('result', 1.3);
        }
        break;
      }

      case 'result':
        if (this.stateT >= this.dur) {
          if (this.saves >= KICK_SAVES_TO_WIN) {
            this.wonOnce = true;
            ev.won = true;
            this.enter('won', 2.2);
          } else if (this.goals > KICK_SHOTS - KICK_SAVES_TO_WIN) {
            ev.lost = true;
            this.enter('lost', 2.0);
          } else {
            this.kicker = (this.kicker + 1) % 3;
            this.nextShot();
          }
        }
        break;
    }
    return ev;
  }
}
