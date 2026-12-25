/*
  Pure geometry, placement, and behavior logic for the FUR-GONETA mobile dog grooming van
  (a Catalan sheepdog / gos d'atura on wheels). No Three.js imports so node --test can verify
  clearances around the Rambla dog park and every wake/honk/wag transition.
*/

/** Rambla ground level (matches level.ts GROUND_Y / patiDeVelaGeom.ts PATI_GROUND_Y). */
export const FURGONETA_GROUND_Y = 0.12;

/** Parked in the open pocket behind the stepped Rambla dog park wall, facing -x toward Pont Vermell. */
export const FURGONETA_SPOT = {
  x: 229.6,
  z: 28.4,
  yaw: -Math.PI / 2,
} as const;

/** Nominal body dimensions in meters (width along local x, height along y, length along local z). */
export const FURGONETA_SIZE = {
  width: 2.16,
  height: 2.42,
  length: 4.2,
} as const;

/**
 * Axis-aligned world bounds for yaw = -PI/2 (local +z maps to world -x, local +x maps to world +z).
 * Local z spans [-2.05, +2.15], local x spans [-1.08, +1.08].
 */
export const FURGONETA_BOUNDS = {
  x0: FURGONETA_SPOT.x - 2.15,
  x1: FURGONETA_SPOT.x + 2.05,
  z0: FURGONETA_SPOT.z - 1.08,
  z1: FURGONETA_SPOT.z + 1.08,
  top: FURGONETA_GROUND_Y + FURGONETA_SIZE.height,
} as const;

/** Wheel axle offsets in local van coordinates (forward = +z, right = +x). */
export const FURGONETA_AXLES = [1.22, -1.18] as const;
export const FURGONETA_WHEEL_R = 0.36;
export const FURGONETA_WHEEL_HALF_X = 0.84;

/** World-space wheel hub centers (inside FURGONETA_BOUNDS, markable as tire spots). */
export const FURGONETA_WHEELS: readonly { x: number; z: number }[] = FURGONETA_AXLES.flatMap((lz) =>
  [-1, 1].map((side) => ({
    x: FURGONETA_SPOT.x - lz,
    z: FURGONETA_SPOT.z + side * FURGONETA_WHEEL_HALF_X,
  })),
);

export const FURGONETA_WAKES = 9.0;
export const FURGONETA_BARK_RANGE = 6.0;
export const FURGONETA_HONK_TIME = 0.9;
export const FURGONETA_COOLDOWN = 1.4;
export const FURGONETA_WORD_TIME = 1.6;
export const FURGONETA_STAY_AWAKE_AFTER_HONK = 4.0;

export interface FurgonetaState {
  awake: number;
  lastHonk: number;
  honks: number;
  rewarded: boolean;
}

export function createFurgonetaState(): FurgonetaState {
  return { awake: 0, lastHonk: -100, honks: 0, rewarded: false };
}

export interface FurgonetaFrame {
  awake: number;
  loud: boolean;
  flash: boolean;
  shut: number;
  pupilVisible: boolean;
  wiperTilt: number;
  tongueScaleY: number;
  tongueRotX: number;
  tailRotZ: number;
}

/** Advances sleep/wake and computes animation outputs for the current frame. */
export function stepFurgoneta(
  st: FurgonetaState,
  dt: number,
  now: number,
  dogDist: number,
): FurgonetaFrame {
  const since = now - st.lastHonk;
  const wantUp = dogDist < FURGONETA_WAKES || since < FURGONETA_STAY_AWAKE_AFTER_HONK ? 1 : 0;
  const step = Math.min(1, dt * 2.7);
  if (st.awake < wantUp) st.awake = Math.min(wantUp, st.awake + step);
  else if (st.awake > wantUp) st.awake = Math.max(wantUp, st.awake - step);

  const loud = since >= 0 && since < FURGONETA_HONK_TIME;
  const flash = loud && (since % 0.28) < 0.17;
  const blink = ((now + 0.7) % 4.3) < 0.13 ? 1 : 0;
  const shut = loud ? 0 : Math.max(1 - st.awake, blink);
  const wiperTilt = loud ? Math.sin(since * 38) * 0.42 : 0;
  const pant = Math.sin(now * Math.PI * 2 * 2.6) * st.awake;
  const keen = st.awake * Math.max(0.4, Math.min(1.3, 1.4 - dogDist / FURGONETA_WAKES));
  const tailRotZ = Math.sin(now * (5 + 9 * keen)) * (0.05 + 0.55 * keen);

  return {
    awake: st.awake,
    loud,
    flash,
    shut,
    pupilVisible: shut < 0.6,
    wiperTilt,
    tongueScaleY: 0.75 + 0.25 * st.awake + 0.1 * pant,
    tongueRotX: -0.12 + 0.08 * pant,
    tailRotZ,
  };
}

/**
 * Triggers a honk when within range (or forced by marking a tire) and past the 1.4 s cooldown.
 * Returns `{ triggered, firstTime }` so callers can award the one-time bonus and play audio.
 */
export function tryHonkFurgoneta(
  st: FurgonetaState,
  now: number,
  dogDist: number,
  forceInRange = false,
): { triggered: boolean; firstTime: boolean } {
  if (!forceInRange && dogDist > FURGONETA_BARK_RANGE) return { triggered: false, firstTime: false };
  if (now - st.lastHonk < FURGONETA_COOLDOWN) return { triggered: false, firstTime: false };
  st.lastHonk = now;
  st.honks++;
  const firstTime = !st.rewarded;
  st.rewarded = true;
  return { triggered: true, firstTime };
}

/**
 * Clamped local eye-look unit vector from an eye center toward a target in van-local coordinates
 * (+z is forward out of the windscreen), keeping pupils on the front hemisphere.
 */
export function furgonetaEyeDir(
  dx: number,
  dy: number,
  dz: number,
): { x: number; y: number; z: number } {
  const len = Math.hypot(dx, dy, dz) || 1;
  const nx = (dx / len) * 0.8;
  const ny = Math.max(-0.48, Math.min(0.32, dy / len));
  const nz = Math.max(0.38, dz / len);
  const k = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / k, y: ny / k, z: nz / k };
}
