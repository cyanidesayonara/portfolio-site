/*
  The traffic round Plaça de Pompeu Fabra: cars and buses going round the ring of one-way streets
  (pompeuGeom.ts) and down Avinguda d'en Martí Pujol to the beach and back (pujolGeom.ts, seaRoadGeom.ts), keeping their distance and stopping for anybody in the road or stepping
  onto a zebra. Free of three.js so node --test can drive it.
*/
import { offsetLine, smoothLine } from './avenueGeom.ts';
import { POMPEU_ZEBRAS, RING, RING_HALF, type Pt } from './pompeuGeom.ts';
import { PUJOL_DOWN, PUJOL_ROAD, PUJOL_UP, PUJOL_ZEBRAS } from './pujolGeom.ts';
import { BEACH_ZEBRA, SEA_LANE, SEA_ROAD, roadDrop } from './seaRoadGeom.ts';

/** Somebody about, and how high their feet are, if they are not simply in the street. */
type P = { x: number; z: number; y?: number };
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

/** The lane: on the square's side of the parked cars, and at the ring's sea corner by the avenue down to the beach and up again. */
const ROUND = offsetLine(RING, -0.8), OUT = PUJOL_DOWN[0], BACK = PUJOL_UP[PUJOL_UP.length - 1];
const I = ROUND.findIndex(([x, z]) => z < 170 && x < OUT[0]), J = ROUND.findIndex(([x, z]) => x < 60 && z > BACK[1]);
const LANE: readonly Pt[] = [...ROUND.slice(0, I), ...smoothLine([...PUJOL_DOWN, ...SEA_LANE, ...PUJOL_UP], 1.5), ...ROUND.slice(J)];
const lengths = (l: readonly Pt[]) => { const at = [0]; for (let i = 1; i < l.length; i++) at.push(at[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); return at; };
const AT = lengths(LANE);
export const LANE_LEN = AT[AT.length - 1];
function along(line: readonly Pt[], at: readonly number[], q: number): P & { dx: number; dz: number } {
  let lo = 0, hi = at.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (at[m] <= q) lo = m; else hi = m; }
  const [ax, az] = line[lo], [bx, bz] = line[hi], l = at[hi] - at[lo] || 1, t = (q - at[lo]) / l;
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / l, dz: (bz - az) / l };
}
const wrap = (s: number) => ((s % LANE_LEN) + LANE_LEN) % LANE_LEN;
/** Where the lane is `s` meters round (any `s`), and which way it runs there. */
export const laneAt = (s: number) => along(LANE, AT, wrap(s));

/**
 * The buses are too long for the bend by the beach: at the avenue's corner they go on round the square.
 * `FROM` and `TO` are where that corner leaves the lane and joins it again, `CORNER_LEN` how long it is.
 */
const CORNER: readonly Pt[] = ROUND.slice(I - 1, J + 1), CORNER_AT = lengths(CORNER), CORNER_LEN = CORNER_AT[CORNER_AT.length - 1];
const FROM = AT[I - 1], TO = AT[LANE.length - (ROUND.length - J)];
/** How far along the lane is what the buses do not drive. */
const SKIP = TO - FROM;
/** Where a bus `s` meters round is, by the buses' own count: the corner lies at FROM to FROM + CORNER_LEN. */
const busAt = (s: number) => (s > FROM && s < FROM + CORNER_LEN ? along(CORNER, CORNER_AT, s - FROM) : laneAt(s <= FROM ? s : s - CORNER_LEN + SKIP));
const BUS_LEN = LANE_LEN - SKIP + CORNER_LEN;
/** How far under the street the lane runs there. */
export const laneDrop = roadDrop;
/** Out of reach of somebody up in the street, or up there while they are down here. */
const apart = (p: P, x: number, z: number) => Math.abs((p.y ?? 0) + laneDrop(x, z)) > 1.4;
/** Where each zebra lies along the lane; the avenue's and the beach's are crossed going down and coming up. */
const ZEBRAS = [
  ...POMPEU_ZEBRAS.map((c) => ({ ...c, half: RING_HALF, at: [c.x, c.z] })),
  ...PUJOL_ZEBRAS.flatMap((z) => [-1.6, 1.6].map((o) => ({ x: PUJOL_ROAD.x, z, along: 'z' as const, half: PUJOL_ROAD.half, at: [PUJOL_ROAD.x + o, z] }))),
  ...[-1.35, 1.35].map((o) => ({ x: BEACH_ZEBRA.x, z: BEACH_ZEBRA.z, along: 'x' as const, half: SEA_ROAD.half, at: [BEACH_ZEBRA.x, BEACH_ZEBRA.z + o] })),
].map((c) => {
  let s = 0, best = Infinity;
  LANE.forEach(([x, z], i) => { const d = Math.hypot(x - c.at[0], z - c.at[1]); if (d < best) { best = d; s = AT[i]; } });
  return { ...c, s };
});

const BRAKE = 9, PULL_AWAY = 2.8, ZEBRA_HALF = 1.6;

/** Where `o` is as `v` counts the meters: a bus and a car each count along their own way, and near the corner's two ends each reckons with the other. */
function seenBy(v: RingCar, o: RingCar): number[] {
  if (v.kind === o.kind) return [o.s];
  if (v.kind === 'bus') {
    if (o.s <= FROM) return [o.s];
    if (o.s >= TO) return [o.s - SKIP + CORNER_LEN];
    return o.s - FROM < 8 ? [o.s] : TO - o.s < 14 ? [FROM + CORNER_LEN - (TO - o.s)] : [];
  }
  if (o.s <= FROM) return [o.s];
  return o.s >= FROM + CORNER_LEN ? [o.s - CORNER_LEN + SKIP] : [o.s, TO - (FROM + CORNER_LEN - o.s)];
}
const lengthFor = (v: RingCar) => (v.kind === 'bus' ? BUS_LEN : LANE_LEN);
/** Where the vehicle is once it has gone `d` meters on. */
const spot = (v: RingCar, d = 0) => { const l = lengthFor(v), s = (((v.s + d) % l) + l) % l; return v.kind === 'bus' ? busAt(s) : laneAt(s); };

export class RingTraffic {
  cars: RingCar[] = [];
  constructor() { this.reset(); }

  reset() {
    const at = (s: number, speed: number, kind: RingCar['kind']) => {
      const v: RingCar = { s, x: 0, z: 0, dx: 1, dz: 0, speed, now: speed, half: kind === 'bus' ? 4.2 : 2.05, kind, held: 0 };
      return Object.assign(v, spot(v));
    };
    this.cars = [
      ...[0.03, 0.12, 0.24, 0.35, 0.45, 0.56, 0.67, 0.79].map((u, i) => at(u * LANE_LEN, 6.2 + ((i * 3) % 4) * 0.2, 'car')),
      ...[0.36, 0.86].map((u, i) => at(u * BUS_LEN, 5.6 + i * 0.2, 'bus')),
    ];
  }

  /** Move everything on by `dt`; returns a driver who has waited long enough to sound the horn. */
  step(dt: number, people: readonly P[] = []): RingCar | null {
    let honk: RingCar | null = null;
    const busy = ZEBRAS.map((c) => people.some((p) => (c.along === 'x'
      ? Math.abs(p.x - c.x) < ZEBRA_HALF + 0.6 && Math.abs(p.z - c.z) < c.half + 0.9
      : Math.abs(p.z - c.z) < ZEBRA_HALF + 0.6 && Math.abs(p.x - c.x) < c.half + 0.9)));
    for (const v of this.cars) {
      const len = lengthFor(v), ahead = (s: number) => (((s - v.s) % len) + len) % len;
      let free = Infinity, blocked = false;
      ZEBRAS.forEach((c, i) => {
        if (!busy[i]) return;
        if (v.kind === 'bus' && c.s > FROM && c.s < TO) return;
        const gap = ahead(v.kind === 'bus' && c.s >= TO ? c.s - SKIP + CORNER_LEN : c.s) - ZEBRA_HALF - 0.8 - v.half;
        if (gap > -0.8 && gap < 40) free = Math.min(free, Math.max(0, gap));
      });
      for (const o of this.cars) if (o !== v) for (const s of seenBy(v, o)) free = Math.min(free, Math.max(0, ahead(s) - o.half - v.half - 2));
      const look = 5 + (v.now * v.now) / BRAKE;
      // From just behind the front bumper: nobody beside or behind a car holds it up.
      for (let t = -0.8; t <= look; t += 0.8) {
        const q = spot(v, v.half + t);
        for (const p of people) if (Math.hypot(p.x - q.x, p.z - q.z) < 1.5 && !apart(p, q.x, q.z)) {
          free = Math.min(free, Math.max(0, t - 1.2));
          if (t < 2.4) blocked = true;
        }
      }
      // Slower round the corners.
      const a = spot(v, v.half + 3), turn = Math.abs(a.dx * v.dz - a.dz * v.dx);
      const want = Math.min(v.speed * (turn > 0.25 ? 0.6 : 1), Math.sqrt(1.2 * BRAKE * free));
      v.now = want < v.now ? Math.max(want, v.now - BRAKE * 1.6 * dt) : Math.min(want, v.now + PULL_AWAY * dt);
      if (free < 0.02) v.now = 0;
      v.s = (v.s + Math.min(v.now * dt, free)) % len;
      v.held = blocked && v.now < 0.3 ? v.held + dt : 0;
      if (v.held > 3) { v.held = -6; honk = v; }
      Object.assign(v, spot(v));
    }
    return honk;
  }
}
