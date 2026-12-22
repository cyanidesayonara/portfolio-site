/*
  The leash, ported from Path of Leash Resistance (entities/leash.gd and the
  tug in main.gd) to meters on the XZ plane. The visible rope IS the
  constraint: there is no separate wrap bookkeeping. Poles grip the rope
  with stick-slip friction, and tension pulls each end along its tangent.
  The game's 340 px leash is 5 m, so 68 px = 1 m.
*/

export interface Obstacle {
  x: number;
  z: number;
  r: number;
  kind: 'pole' | 'furniture';
}

interface Pt {
  x: number;
  z: number;
  px: number;
  pz: number;
  c: Obstacle | null;
}

export interface Body {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

const TAU = Math.PI * 2;
const wrap = (a: number) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** How close (m, beyond its radius) a pole may come to the dog-hand line before the rope gets its whole reel back. */
export const POLE_CLEARANCE = 0.8;
/** Whether an obstacle lies within `reach` of the segment from a to b. */
function nearSegment(o: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }, reach: number) {
  const ex = b.x - a.x, ez = b.z - a.z;
  const l2 = ex * ex + ez * ez;
  const t = l2 > 1e-9 ? clamp(((o.x - a.x) * ex + (o.z - a.z) * ez) / l2, 0, 1) : 0;
  return Math.hypot(o.x - (a.x + ex * t), o.z - (a.z + ez * t)) < reach;
}

/** Seconds for the rope to take back its whole reel near a pole, or give it up. */
const HANG_TIME = 0.3;

export class Leash {
  readonly N = 24;
  pts: Pt[] = [];
  // Last frame's resting positions (endpoints included), for which side of a pole each segment was on.
  private prevX = new Float64Array(this.N);
  private prevZ = new Float64Array(this.N);
  rest = 5; // current reel length (m)
  /** 1 while the rope keeps only its chord on the ground, 0 with the whole reel there; eased between. */
  private hang = 1;
  length = 0;
  stretch = 1;
  taut = 0;
  winding = 0; // turns
  contacts = 0; // distinct obstacles touching
  staticWinding = 0; // turns around touched obstacles
  nearestPole: Obstacle | null = null; // contact nearest the human end
  nearestPoleCoil = 0; // radians wound around that pole
  freeSlip = 0; // seconds of free slip (after a fling)
  whirl = false;

  constructor(dog: { x: number; z: number }, hand: { x: number; z: number }) {
    this.reset(dog, hand);
  }

  private pushSegment(i: number, obstacles: Obstacle[]) {
    const { N, pts, prevX, prevZ } = this;
    const a = pts[i], b = pts[i + 1];
    const ex = b.x - a.x, ez = b.z - a.z;
    const len = Math.hypot(ex, ez);
    if (len < 1e-5) return;
    const nx = -ez / len, nz = ex / len; // unit normal of the segment
    const pex = prevX[i + 1] - prevX[i], pez = prevZ[i + 1] - prevZ[i];
    const plen2 = pex * pex + pez * pez;
    for (const o of obstacles) {
      if (o.kind !== 'pole') continue;
      const min = o.r + 0.035;
      // Where along the segment the pole is (0..1), now and last frame.
      const t = ((o.x - a.x) * ex + (o.z - a.z) * ez) / (len * len);
      if (t <= 0 || t >= 1) continue; // the vertex pass handles the ends
      const s = (o.x - a.x) * nx + (o.z - a.z) * nz; // signed distance of the pole from the line
      if (Math.abs(s) > min + len) continue;
      const lockSide = !this.whirl && this.freeSlip <= 0 && this.stretch <= 1.35;
      let side: number;
      if (lockSide && plen2 > 1e-10) {
        const pt = ((o.x - prevX[i]) * pex + (o.z - prevZ[i]) * pez) / plen2;
        const ps = (pex * (o.z - prevZ[i]) - pez * (o.x - prevX[i])) / Math.sqrt(plen2);
        // Only trust last frame's side if the pole was alongside that segment too.
        side = pt > -0.25 && pt < 1.25 && Math.abs(ps) > 1e-4 ? Math.sign(ps) : Math.sign(s) || 1;
      } else side = Math.sign(s) || 1;
      if (s * side >= min) continue; // clear, on the right side
      // Move the line so the pole sits `min` away on `side`.
      const delta = s - side * min;
      const wa = i === 0 ? 0 : 1 - t, wb = i + 1 === N - 1 ? 0 : t;
      const den = wa * (1 - t) + wb * t;
      if (den < 0.05) continue; // both ends pinned (or nearly): nothing to move
      // Movable ends share the push so the point at t moves by delta (capped, so a
      // segment pinned at one end doesn't fling its free end).
      const k = Math.sign(delta) * Math.min(Math.abs(delta / den), 3 * Math.abs(delta) + 0.05);
      if (wa) { a.x += nx * k * wa; a.z += nz * k * wa; a.c = o; }
      if (wb) { b.x += nx * k * wb; b.z += nz * k * wb; b.c = o; }
    }
  }

  /** Straight line from dog to hand (start, re-clip, reset). */
  reset(dog: { x: number; z: number }, hand: { x: number; z: number }) {
    this.pts = [];
    this.hang = 1;
    for (let i = 0; i < this.N; i++) {
      const t = i / (this.N - 1);
      const x = dog.x + (hand.x - dog.x) * t;
      const z = dog.z + (hand.z - dog.z) * t;
      this.pts.push({ x, z, px: x, pz: z, c: null });
    }
    this.measure();
  }

  step(dog: { x: number; z: number }, hand: { x: number; z: number }, obstacles: Obstacle[], dt: number) {
    const { N, pts } = this;
    // The rope is simulated on the ground plane, but a slack leash hangs: its spare length
    // goes down (the renderer's sag, driven by `stretch`), not sideways. Laid out flat, the
    // whole reel between ends a step apart buckled into coils (after a teleport, a re-clip,
    // or just walking back to the human). So while the rope is clear of every pole it keeps
    // only the chord on the ground plane and the rest of the slack is height. Near a pole it
    // gets the whole reel, as before, so it can wrap, grip and whirl.
    const chord = Math.hypot(hand.x - dog.x, hand.z - dog.z);
    const free = !this.whirl && this.contacts === 0 && this.freeSlip <= 0
      && !obstacles.some((o) => nearSegment(o, dog, hand, o.r + POLE_CLEARANCE));
    // Eased, or the rope would flick to its new length in a single step.
    this.hang = this.whirl || this.freeSlip > 0 ? 0 : clamp(this.hang + (free ? 1 : -1) * dt / HANG_TIME, 0, 1);
    const seg = lerp(this.rest, Math.min(this.rest, chord), smoothstep(0, 1, this.hang)) / (N - 1);
    if (this.freeSlip > 0) this.freeSlip -= dt;
    const { prevX, prevZ } = this;
    for (let i = 0; i < N; i++) { prevX[i] = pts[i].x; prevZ[i] = pts[i].z; }

    // 1. Integrate interior points.
    for (let i = 1; i < N - 1; i++) {
      const p = pts[i];
      const vx = (p.x - p.px) * 0.94, vz = (p.z - p.pz) * 0.94;
      p.px = p.x; p.pz = p.z;
      p.x += vx; p.z += vz;
      p.c = null;
    }

    const near = (p: Pt, pad: number) => {
      for (const o of obstacles) {
        if (Math.hypot(p.x - o.x, p.z - o.z) < o.r + pad) return true;
      }
      return false;
    };

    // 2. Solver iterations.
    for (let iter = 0; iter < 11; iter++) {
      pts[0].x = dog.x; pts[0].z = dog.z;
      pts[N - 1].x = hand.x; pts[N - 1].z = hand.z;

      if (iter === 0) {
        // Bending: points two apart stay at least 1.55 segments apart,
        // except near obstacles so the rope can hug a pole.
        const minD = 1.55 * seg;
        for (let i = 0; i < N - 2; i++) {
          const a = pts[i], c = pts[i + 2];
          if (near(pts[i + 1], 1.0)) continue;
          const dx = c.x - a.x, dz = c.z - a.z;
          const d = Math.hypot(dx, dz) || 1e-5;
          if (d < minD) {
            const corr = ((minD - d) / d) * 0.5 * 0.6;
            if (i > 0) { a.x -= dx * corr; a.z -= dz * corr; }
            if (i + 2 < N - 1) { c.x += dx * corr; c.z += dz * corr; }
          }
        }
      }

      // Distance constraints: stiff when stretched, soft when compressed so slack drapes.
      for (let i = 0; i < N - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b.x - a.x, dz = b.z - a.z;
        const d = Math.hypot(dx, dz) || 1e-5;
        const diff = d - seg;
        const k = diff > 0 ? 0.9 : 0.05;
        const wa = i === 0 ? 0 : 1, wb = i + 1 === N - 1 ? 0 : 1;
        const ws = wa + wb;
        if (!ws) continue;
        const corr = (diff / d) * k;
        if (wa) { a.x += dx * corr * (wa / ws); a.z += dz * corr * (wa / ws); }
        if (wb) { b.x -= dx * corr * (wb / ws); b.z -= dz * corr * (wb / ws); }
      }

      // Push interior points out of obstacles and remember the contact.
      for (let i = 1; i < N - 1; i++) {
        const p = pts[i];
        for (const o of obstacles) {
          const dx = p.x - o.x, dz = p.z - o.z;
          const d = Math.hypot(dx, dz);
          const min = o.r + 0.035;
          if (d < min) {
            if (d > 1e-5) { p.x = o.x + (dx / d) * min; p.z = o.z + (dz / d) * min; }
            else { p.x = o.x + min; }
            p.c = o;
          }
        }
      }

      // Segments vs poles: vertices are 0.2 m apart and poles can be 0.06 m thick,
      // so a fast pull can carry a whole segment across a pole between frames.
      // Push each segment back out to the side of the pole it was on last frame.
      for (let i = 0; i < N - 1; i++) this.pushSegment(i, obstacles);
    }

    this.measure();

    // 3. Stick-slip around touched obstacles.
    const freeAll = this.whirl || this.freeSlip > 0;
    const poleSlip = clamp(0.15 + (this.stretch - 1) * 0.8, 0.15, 1);
    const furnSlip = 0.35 + 0.65 * clamp((this.stretch - 1) / 0.15, 0, 1);
    for (let i = 1; i < N - 1; i++) {
      const p = pts[i];
      if (!p.c) {
        // 4. A taut rope touching nothing loses a bit of its swing.
        const k = 1 - 0.1 * this.taut;
        p.px = p.x - (p.x - p.px) * k;
        p.pz = p.z - (p.z - p.pz) * k;
        continue;
      }
      const o = p.c;
      const slip = freeAll ? 1 : o.kind === 'pole' ? poleSlip : furnSlip;
      if (slip < 1) {
        const a0 = Math.atan2(p.pz - o.z, p.px - o.x);
        const a1 = Math.atan2(p.z - o.z, p.x - o.x);
        const keep = a0 + wrap(a1 - a0) * slip;
        const r = Math.hypot(p.x - o.x, p.z - o.z);
        p.x = o.x + Math.cos(keep) * r;
        p.z = o.z + Math.sin(keep) * r;
      }
      p.px += (p.x - p.px) * 0.5;
      p.pz += (p.z - p.pz) * 0.5;
    }
    this.measure();
  }

  measure() {
    const { N, pts } = this;
    let len = 0;
    for (let i = 0; i < N - 1; i++) len += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    this.length = len;
    this.stretch = len / this.rest;
    this.taut = smoothstep(1.0, 1.05, this.stretch);

    let wind = 0;
    for (let i = 1; i < N - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const a1 = Math.atan2(b.z - a.z, b.x - a.x);
      const a2 = Math.atan2(c.z - b.z, c.x - b.x);
      if (Math.hypot(b.x - a.x, b.z - a.z) < 1e-4 || Math.hypot(c.x - b.x, c.z - b.z) < 1e-4) continue;
      const turn = wrap(a2 - a1);
      wind += turn;
    }
    this.winding = wind / TAU;

    // Contacts: distinct obstacles, total coil around them, and the one nearest the hand.
    const seen = new Map<Obstacle, number>();
    for (let i = 1; i < N - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      if (!p.c) continue;
      let coil = seen.get(p.c) ?? 0;
      if (q.c === p.c || (i + 1 < N - 1 && Math.hypot(q.x - p.c.x, q.z - p.c.z) < p.c.r + 0.3)) {
        const a0 = Math.atan2(p.z - p.c.z, p.x - p.c.x);
        const a1 = Math.atan2(q.z - p.c.z, q.x - p.c.x);
        coil += wrap(a1 - a0);
      }
      seen.set(p.c, coil);
    }
    this.contacts = seen.size;
    let sw = 0;
    seen.forEach((c) => { sw += c; });
    this.staticWinding = sw / TAU;
    this.nearestPole = null;
    this.nearestPoleCoil = 0;
    for (let i = N - 2; i >= 1; i--) {
      const c = pts[i].c;
      if (c) {
        if (c.kind === 'pole') {
          this.nearestPole = c;
          this.nearestPoleCoil = this.poleWinding(c);
        }
        break;
      }
    }
  }

  /** Whether something stands between the rope and the straight line from end to end, or on that line. */
  goesRound(obstacles: Obstacle[], pad = 0.1) {
    const { N, pts } = this, a = pts[0], b = pts[N - 1];
    return obstacles.some((o) => {
      if (nearSegment(o, a, b, o.r + pad)) return true;
      let inside = false;
      for (let i = 0; i < N; i++) {
        const p = pts[i], q = pts[(i + 1) % N];
        if ((p.z > o.z) !== (q.z > o.z) && o.x < p.x + ((o.z - p.z) / (q.z - p.z)) * (q.x - p.x)) inside = !inside;
      }
      return inside;
    });
  }

  /** Total polar angle (radians) wound around a pole by segments touching or hugging it. */
  poleWinding(pole: Obstacle, reach = pole.r + 0.45) {
    const { N, pts } = this;
    const r2 = reach * reach;
    let sweep = 0;
    for (let i = 0; i < N - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const dp2 = (p.x - pole.x) ** 2 + (p.z - pole.z) ** 2;
      const dq2 = (q.x - pole.x) ** 2 + (q.z - pole.z) ** 2;
      if (!((p.c === pole && q.c === pole) || (dp2 < r2 && dq2 < r2))) continue;
      const a0 = Math.atan2(p.z - pole.z, p.x - pole.x);
      const a1 = Math.atan2(q.z - pole.z, q.x - pole.x);
      sweep += wrap(a1 - a0);
    }
    return Math.abs(sweep) < 0.05 ? 0 : sweep;
  }

  /** Tangent direction at each end, pointing along the rope (1 segment when coiled at an obstacle). */
  ends() {
    const { N, pts } = this;
    const tangent = (end: number, step: number) => {
      let j = end + step * 3;
      for (let k = 1; k <= 3; k++) {
        if (pts[end + step * k].c) { j = end + step; break; }
      }
      let dx = pts[j].x - pts[end].x, dz = pts[j].z - pts[end].z;
      let len = Math.hypot(dx, dz);
      if (len <= 1e-4) {
        dx = pts[end + step].x - pts[end].x;
        dz = pts[end + step].z - pts[end].z;
        len = Math.hypot(dx, dz) || 1;
      }
      return { x: dx / len, z: dz / len };
    };
    return {
      dog: tangent(0, 1),
      human: tangent(N - 1, -1),
    };
  }
}

export interface TugOpts {
  dogMass: number; // 1, ×2 with input, ×14 planted
  humanMass: number; // 4, 8 fallen
  dogPulling: boolean;
  planted: boolean;
  dt: number;
  poles: Obstacle[];
}

/** Apply leash tension to both bodies. Returns tension in m/s² (game px/s² / 68). */
export function applyTug(leash: Leash, dog: Body, human: Body, o: TugOpts): number {
  const excess = leash.length - leash.rest;
  if (excess <= 0) return 0;
  const tension = Math.min(32 * excess * leash.taut, 23.5);
  const { dog: dd, human: hd } = leash.ends();
  const shield = 1 / (1 + 0.3 * leash.contacts);
  const turns = Math.abs(leash.staticWinding);
  const pulley = turns > 0.3 && (o.dogPulling || o.planted) ? 1 + 0.4 * Math.min(turns, 3) : 1;

  dog.vx += dd.x * (tension / o.dogMass) * shield * o.dt;
  dog.vz += dd.z * (tension / o.dogMass) * shield * o.dt;

  let fx = hd.x * (tension / o.humanMass) * pulley;
  let fz = hd.z * (tension / o.humanMass) * pulley;
  // Near a pole, the part of the pull aimed into it becomes a step around it,
  // so the human slides round the lamppost instead of sticking to it.
  for (const p of o.poles) {
    const dx = p.x - human.x, dz = p.z - human.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.7 + p.r || d < 1e-4) continue;
    const nx = dx / d, nz = dz / d;
    const into = fx * nx + fz * nz;
    if (into <= 0) continue;
    fx -= nx * into; fz -= nz * into;
    let tx = -nz, tz = nx;
    if (tx * fx + tz * fz < 0) { tx = -tx; tz = -tz; }
    fx += tx * into; fz += tz * into;
  }
  human.vx += fx * o.dt;
  human.vz += fz * o.dt;

  // Damp the velocity components that pull the two ends apart.
  const sepD = -(dog.vx * dd.x + dog.vz * dd.z);
  if (sepD > 0) {
    const k = Math.min(1, 3 * leash.taut * o.dt);
    dog.vx += dd.x * sepD * k; dog.vz += dd.z * sepD * k;
  }
  const sepH = -(human.vx * hd.x + human.vz * hd.z);
  if (sepH > 0) {
    const k = Math.min(1, 5 * leash.taut * o.dt);
    human.vx += hd.x * sepH * k; human.vz += hd.z * sepH * k;
  }
  return tension;
}

/** Hard cap at `maxStretch` × rest (1.15 by default): move both ends back, split by inverse mass. Returns overshoot. */
export function capStretch(leash: Leash, dog: { x: number; z: number }, human: { x: number; z: number }, dogMass: number, humanMass: number, maxStretch = 1.15, maxStep = Infinity) {
  // A rope caught on a pole can be a meter too long all at once; `maxStep` spreads that over a few steps.
  const over = Math.min(maxStep, leash.length - leash.rest * maxStretch);
  if (over <= 0) return 0;
  const { dog: dd, human: hd } = leash.ends();
  const iD = 1 / dogMass, iH = 1 / humanMass;
  const sD = iD / (iD + iH), sH = iH / (iD + iH);
  dog.x += dd.x * over * sD; dog.z += dd.z * over * sD;
  human.x += hd.x * over * sH; human.z += hd.z * over * sH;
  return over;
}

/**
  Leash correction ("yank"): the reel shortens to YANK_SHORTEN of its length
  over YANK_TIME instead of in one step. capStretch follows the shrinking
  rest every substep, so the dog is pulled back over a few frames rather than
  teleported. The ease is front-loaded (a sharp start that settles) but its
  peak rate stays low enough that the dog never jumps more than ~0.15 m in a
  60 fps frame.
*/
export const YANK_TIME = 0.4;
export const YANK_SHORTEN = 0.65;
/** How long the dog visibly reacts to a yank (s). */
export const YANK_REACT = 0.65;
/** Human mass for capStretch while they brace for the yank (normally 4). */
export const YANK_HUMAN_MASS = 12;

const easeOutSine = (u: number) => Math.sin((clamp(u, 0, 1) * Math.PI) / 2);

/** How fast the human's reel runs in or out when they pick a new length (m/s). */
export const REEL_SPEED = 4;

/** The reel length one step later, on its way to `to`. */
export function reelToward(rest: number, to: number, dt: number) {
  return rest + clamp(to - rest, -REEL_SPEED * dt, REEL_SPEED * dt);
}

/** Reel length `t` seconds into a yank from `from` to `to`. */
export function yankRest(from: number, to: number, t: number) {
  return from + (to - from) * easeOutSine(t / YANK_TIME);
}

/** How strongly the dog reacts (0-1) `t` seconds into a yank: a quick flinch that settles. */
export function yankReact(t: number) {
  if (!(t > 0) || t >= YANK_REACT) return 0;
  return Math.min(1, t / 0.05) * (1 - smoothstep(YANK_TIME * 0.6, YANK_REACT, t));
}

/** Spin budget (radians) for a pole whirl: unwinds the wrap cleanly without endless loops. */
export function whirlBudget(coil: number) {
  return clamp(Math.abs(coil) / TAU, 0.75, 2.0) * TAU;
}

/**
  Pole whirl trigger (main.gd): all of these must hold for 0.25 s:
  excess > 8 px, |winding| > 0.5 turns, |pole coil| > 2.2 rad around the
  contact nearest the human (within 70 px of them), and cooldown elapsed.
*/
export class WhirlDetector {
  hold = 0;
  cooldown = 0;
  coilSum = 0;
  frames = 0;
  reset(cooldown = 1.4) {
    this.hold = 0;
    this.coilSum = 0;
    this.frames = 0;
    this.cooldown = Math.max(this.cooldown, cooldown);
  }
  update(leash: Leash, human: { x: number; z: number }, dt: number): { pole: Obstacle; coil: number } | null {
    if (this.cooldown > 0) this.cooldown -= dt;
    const pole = leash.nearestPole;
    const coilNow = leash.nearestPoleCoil;
    const ok =
      this.cooldown <= 0 &&
      leash.length - leash.rest > 0.12 &&
      Math.abs(leash.winding) > 0.5 &&
      Math.abs(coilNow) > 2.2 &&
      pole !== null &&
      Math.hypot(pole.x - human.x, pole.z - human.z) - pole.r < 1.03;
    if (!ok) { this.hold = 0; this.coilSum = 0; this.frames = 0; return null; }
    this.hold += dt;
    this.coilSum += coilNow;
    this.frames++;
    if (this.hold < 0.25) return null;
    const coil = this.coilSum / this.frames;
    this.hold = 0; this.coilSum = 0; this.frames = 0;
    this.cooldown = 1.4;
    return { pole: pole!, coil };
  }
}
