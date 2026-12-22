/*
  A fall, after PoLR 1's: pitched forward onto their front, sprawled for a moment with the phone
  just out of reach, then up on hands and a knee, grab the phone and stand. Pure timing; the
  poses it mixes are in models.ts.
*/
export const FALL_TIME = 2.6;
const DROP = 0.38, LIE = 1.35, KNEEL = 1.95;

const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export interface FallMix {
  /** How much of each pose, adding up to 1. */
  stand: number;
  down: number;
  kneel: number;
  /** 0 the phone is in the hand, 1 it lies on the ground ahead. */
  phone: number;
  /** Which way through: false while going down. */
  rising: boolean;
}

/** The mix `t` seconds into a fall. */
export function fallMix(t: number): FallMix {
  if (t < LIE) {
    // Faster and faster until the ground stops it.
    const u = Math.min(1, Math.max(0, t / DROP)), down = u * u;
    return { stand: 1 - down, down, kneel: 0, phone: ease(0.1, DROP + 0.12, t), rising: false };
  }
  const k = ease(LIE, KNEEL, t), s = ease(KNEEL - 0.05, FALL_TIME, t);
  return { stand: s, down: (1 - k) * (1 - s), kneel: k * (1 - s), phone: 1 - ease(LIE + 0.35, KNEEL, t), rising: true };
}
