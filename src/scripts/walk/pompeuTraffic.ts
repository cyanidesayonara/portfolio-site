/*
  The traffic round Plaça de Pompeu Fabra: cars and buses going round the ring of one-way streets
  (pompeuGeom.ts) and down Avinguda d'en Martí Pujol and back (pujolGeom.ts), keeping their distance and stopping for anybody in the road or stepping
  onto a zebra. Free of three.js so node --test can drive it.
*/
import { offsetLine, smoothLine } from './avenueGeom.ts';
import { POMPEU_ZEBRAS, RING, RING_HALF, type Pt } from './pompeuGeom.ts';
import { CUT, PUJOL_LANE, PUJOL_ROAD, PUJOL_ZEBRAS, cutDrop } from './pujolGeom.ts';

type P = { x: number; z: number };
export interface RingCar extends P {
  /** How far round its middle is. */
  s: number;
  dx: number;
  dz: number;
  speed: number;
  now: number;
  half: number;
  kind: 'car' | 'bus';
  held: number;
}

/** The lane: on the square's side of the parked cars, and at the ring's sea corner by the avenue down to the dark and up again. */
const LANE: readonly Pt[] = (() => {
  const l = offsetLine(RING, -0.8), a = PUJOL_LANE[0], b = PUJOL_LANE[PUJOL_LANE.length - 1];
  const i = l.findIndex(([x, z]) => z < 170 && x < a[0]), j = l.findIndex(([x, z]) => x < 60 && z > b[1]);
  return [...l.slice(0, i), ...smoothLine(PUJOL_LANE, 1.5), ...l.slice(j)];
})();
const AT: number[] = [0];
for (let i = 1; i < LANE.length; i++) AT.push(AT[i - 1] + Math.hypot(LANE[i][0] - LANE[i - 1][0], LANE[i][1] - LANE[i - 1][1]));
export const LANE_LEN = AT[AT.length - 1];

/** Where the lane is `s` meters round (any `s`), and which way it runs there. */
export function laneAt(s: number): P & { dx: number; dz: number } {
  const q = ((s % LANE_LEN) + LANE_LEN) % LANE_LEN;
  let lo = 0, hi = AT.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (AT[m] <= q) lo = m; else hi = m; }
  const [ax, az] = LANE[lo], [bx, bz] = LANE[hi], l = AT[hi] - AT[lo] || 1, t = (q - AT[lo]) / l;
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / l, dz: (bz - az) / l };
}
/** How far under the street the lane runs there: down the avenue's cut. */
export const laneDrop = (x: number, z: number) => (z < CUT.z1 && x < CUT.x1 ? cutDrop(z) : 0);
/** Out of reach of anybody up in the street. */
const under = (x: number, z: number) => laneDrop(x, z) > 0.6;
/** Where each zebra lies along the lane; the avenue's are crossed going down and coming up. */
const ZEBRAS = [
  ...POMPEU_ZEBRAS.map((c) => ({ ...c, half: RING_HALF, at: c.x })),
  ...PUJOL_ZEBRAS.flatMap((z) => [-1.6, 1.6].map((o) => ({ x: PUJOL_ROAD.x, z, along: 'z' as const, half: PUJOL_ROAD.half, at: PUJOL_ROAD.x + o }))),
].map((c) => {
  let s = 0, best = Infinity;
  LANE.forEach(([x, z], i) => { const d = Math.hypot(x - c.at, z - c.z); if (d < best) { best = d; s = AT[i]; } });
  return { ...c, s };
});

const BRAKE = 9, PULL_AWAY = 2.8, ZEBRA_HALF = 1.6;

export class RingTraffic {
  cars: RingCar[] = [];
  constructor() { this.reset(); }

  reset() {
    this.cars = ([[0.045, 6.4, 'car'], [0.16, 5.6, 'bus'], [0.27, 6.6, 'car'], [0.42, 6.8, 'car'], [0.56, 5.8, 'bus'], [0.7, 6.4, 'car'], [0.85, 6.2, 'car']] as const).map(([u, speed, kind]) => {
      const s = u * LANE_LEN;
      return { s, ...laneAt(s), speed, now: speed, half: kind === 'bus' ? 4.2 : 2.05, kind, held: 0 };
    });
  }

  /** Move everything on by `dt`; returns a driver who has waited long enough to sound the horn. */
  step(dt: number, people: readonly P[] = []): RingCar | null {
    let honk: RingCar | null = null;
    const busy = ZEBRAS.map((c) => people.some((p) => (c.along === 'x'
      ? Math.abs(p.x - c.x) < ZEBRA_HALF + 0.6 && Math.abs(p.z - c.z) < c.half + 0.9
      : Math.abs(p.z - c.z) < ZEBRA_HALF + 0.6 && Math.abs(p.x - c.x) < c.half + 0.9)));
    for (const v of this.cars) {
      const ahead = (s: number) => (((s - v.s) % LANE_LEN) + LANE_LEN) % LANE_LEN;
      let free = Infinity, blocked = false;
      ZEBRAS.forEach((c, i) => {
        const gap = ahead(c.s) - ZEBRA_HALF - 0.8 - v.half;
        if (busy[i] && gap > -0.8 && gap < 40) free = Math.min(free, Math.max(0, gap));
      });
      for (const o of this.cars) if (o !== v) free = Math.min(free, Math.max(0, ahead(o.s) - o.half - v.half - 2));
      const look = 5 + (v.now * v.now) / BRAKE;
      // From just behind the front bumper: nobody beside or behind a car holds it up.
      for (let t = -0.8; t <= look; t += 0.8) {
        const q = laneAt(v.s + v.half + t);
        if (under(q.x, q.z)) continue;
        for (const p of people) if (Math.hypot(p.x - q.x, p.z - q.z) < 1.5) {
          free = Math.min(free, Math.max(0, t - 1.2));
          if (t < 2.4) blocked = true;
        }
      }
      // Slower round the corners.
      const a = laneAt(v.s + v.half + 3), turn = Math.abs(a.dx * v.dz - a.dz * v.dx);
      const want = Math.min(v.speed * (turn > 0.25 ? 0.6 : 1), Math.sqrt(1.2 * BRAKE * free));
      v.now = want < v.now ? Math.max(want, v.now - BRAKE * 1.6 * dt) : Math.min(want, v.now + PULL_AWAY * dt);
      if (free < 0.02) v.now = 0;
      v.s = (v.s + Math.min(v.now * dt, free)) % LANE_LEN;
      v.held = blocked && v.now < 0.3 ? v.held + dt : 0;
      if (v.held > 3) { v.held = -6; honk = v; }
      Object.assign(v, laneAt(v.s));
    }
    return honk;
  }
}
