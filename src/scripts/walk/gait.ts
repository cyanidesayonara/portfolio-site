/*
  How people walk and run, as pure functions of the stride (0 to 1, starting as the left heel
  lands) and the speed. Feet are placed on the ground and stay put while they carry weight;
  the legs are then bent to reach them (limbs.ts). Meters, for a person of height 1.
*/
export const THIGH = 0.44, SHIN = 0.4;
/** Ankle height with the foot flat, and the hip joint's height when standing at ease. */
export const ANKLE = 0.06, STAND = 0.894;
/** From the ankle to the heel and to the ball of the foot. */
export const HEEL = 0.05, BALL = 0.14;

export interface Stride {
  /** Strides (two steps) per second. */
  hz: number;
  /** Share of the stride a foot spends on the ground. */
  duty: number;
  /** How far the body passes over a planted foot. */
  travel: number;
  /** 0 walking to 1 running. */
  run: number;
  /** 0 standing to 1 at an ordinary walk: how pronounced everything is. */
  k: number;
  /** Highest and lowest hip in a stride. */
  hi: number;
  lo: number;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function strideAt(v: number): Stride {
  const run = smooth(2, 2.8, v), k = smooth(0, 1.1, v);
  const hz = mix(0.6 + 0.42 * v, 1.28 + 0.09 * v, run);
  const duty = mix(0.62, 0.36, run);
  const st: Stride = { hz, duty, travel: Math.min((v * duty) / hz, 0.98), run, k, hi: STAND, lo: STAND };
  // The hips sink as far as the legs need at the longest reach, just as a heel lands.
  let low = STAND;
  for (const ph of [0, 0.04, 0.5, 0.54]) {
    const f = footAt(ph, st);
    if (ph < duty) low = Math.min(low, f.y + Math.sqrt(Math.max(0, 0.834 ** 2 - f.x ** 2)));
  }
  const walkLo = Math.max(0.74, low);
  st.lo = mix(walkLo, 0.8, run);
  st.hi = mix(Math.min(STAND, walkLo + 0.062), 0.875, run);
  return st;
}

/** One foot at a point of its own stride: where its ankle is ahead of the hip and above ground, and its pitch (toes up +). */
export function footAt(ph: number, st: Stride): { x: number; y: number; pitch: number } {
  const p = ph - Math.floor(ph), T = st.travel;
  const land = mix(0.34, 0.06, st.run) * st.k, push = -mix(0.85, 1.15, st.run) * st.k;
  // A fast runner lands closer under the body and pushes off farther behind.
  const front = mix(0.44, 0.38 - 0.085 * clamp01((T - 0.7) / 0.25), st.run);
  const planted = (u: number) => {
    const x = T * (front - u);
    if (u < 0.18) {
      const a = land * (1 - smooth(0, 0.18, u)), c = Math.cos(a), s = Math.sin(a);
      return { x: x - HEEL + HEEL * c - ANKLE * s, y: HEEL * s + ANKLE * c, pitch: a };
    }
    const a = push * Math.pow(clamp01((u - 0.52) / 0.48), 1.6), c = Math.cos(a), s = Math.sin(a);
    return { x: x + BALL - BALL * c - ANKLE * s, y: -BALL * s + ANKLE * c, pitch: a };
  };
  if (p < st.duty) return planted(p / st.duty);
  const w = (p - st.duty) / (1 - st.duty), a = planted(1), b = planted(0);
  // Leaves and arrives at the ground's own speed, so nothing jerks at lift-off or landing.
  const m = (-T / st.duty) * (1 - st.duty) * 0.75, w2 = w * w, w3 = w2 * w;
  const x = (2 * w3 - 3 * w2 + 1) * a.x + (w3 - 2 * w2 + w) * m + (3 * w2 - 2 * w3) * b.x + (w3 - w2) * m;
  const lift = mix(0.05, 0.24, st.run) * st.k;
  return { x, y: mix(a.y, b.y, smooth(0, 1, w)) + lift * Math.sin(Math.PI * Math.pow(w, 0.75)), pitch: mix(a.pitch, b.pitch, smooth(0.12, 0.8, w)) };
}

/** Hip joint height: vaulting over the straight leg when walking, bouncing between steps when running. */
export function hipAt(cycle: number, st: Stride): number {
  const wave = Math.cos(4 * Math.PI * (cycle - mix(0.3, st.duty / 2 + 0.25, st.run)));
  return mix(st.lo, st.hi, 0.5 + 0.5 * wave);
}
