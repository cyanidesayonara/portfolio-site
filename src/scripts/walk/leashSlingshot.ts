/*
  Leash slingshot (2b): wind the leash around a post, plant (hold Space/Dig)
  to build tension, optionally steer the aim slightly, and release to fling
  Millie along the tangent.

  Pure state machine and launch math live here so they can be tested without
  Three.js and shared with PoLR 2.
*/

export interface SlingshotInput {
  /** Whether Millie is wrapped around a pole and eligible to plant-charge. */
  pole: { x: number; z: number; r: number } | null;
  /** Signed radians wound around `pole` (from leash.nearestPoleCoil). */
  coil: number;
  /** Current leash tautness (0..1). */
  taut: number;
  /** Whether the plant/dig button (Space) is currently held. */
  plantHeld: boolean;
  /** Optional steering input in world XZ while charging (magnitude 0..1). */
  steerX: number;
  steerZ: number;
  /** Millie's current XZ position. */
  dogX: number;
  dogZ: number;
  /** True while off-leash, whirling, swimming, airborne or ending. */
  blocked: boolean;
}

export interface SlingshotLaunch {
  /** Unit launch direction in XZ. */
  dx: number;
  dz: number;
  /** Horizontal launch speed (m/s). */
  speed: number;
  /** Vertical hop velocity (m/s). */
  vy: number;
  /** Charge fraction at release (0..1). */
  charge: number;
}

export const SLINGSHOT_MIN_COIL = 0.85; // ~49 deg around a post
export const SLINGSHOT_MIN_TAUT = 0.35;
export const SLINGSHOT_CHARGE_TIME = 0.85; // seconds to full tension
export const SLINGSHOT_MIN_CHARGE = 0.22; // minimum charge to fire on release
export const SLINGSHOT_MAX_AIM_RAD = 0.62; // +/- ~35 deg steering while planted
export const SLINGSHOT_MIN_SPEED = 8.5;
export const SLINGSHOT_MAX_SPEED = 16.5;
export const SLINGSHOT_MIN_VY = 2.0;
export const SLINGSHOT_MAX_VY = 4.0;
export const SLINGSHOT_COOLDOWN = 0.9;
export const SLINGSHOT_FLIGHT_TIME = 0.65;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Default launch direction: from Millie toward the pole, offset slightly along
 * the unwrap tangent so she whips cleanly past the post instead of slamming
 * straight into its center.
 */
export function slingshotBaseDir(
  dogX: number,
  dogZ: number,
  poleX: number,
  poleZ: number,
  coil: number,
): { dx: number; dz: number } {
  const rx = poleX - dogX;
  const rz = poleZ - dogZ;
  const d = Math.hypot(rx, rz);
  if (d < 1e-4) return { dx: 1, dz: 0 };
  const ux = rx / d;
  const uz = rz / d;
  // Tangent offset around the post so Millie clears its radius cleanly.
  const side = coil >= 0 ? 1 : -1;
  const tx = -uz * side;
  const tz = ux * side;
  const bx = ux * 0.92 + tx * 0.39;
  const bz = uz * 0.92 + tz * 0.39;
  const len = Math.hypot(bx, bz) || 1;
  return { dx: bx / len, dz: bz / len };
}

/** Apply bounded player steering (+/- SLINGSHOT_MAX_AIM_RAD) around the base direction. */
export function slingshotAimDir(
  baseX: number,
  baseZ: number,
  steerX: number,
  steerZ: number,
): { dx: number; dz: number } {
  const mag = Math.hypot(steerX, steerZ);
  if (mag < 0.15) return { dx: baseX, dz: baseZ };
  const baseA = Math.atan2(baseZ, baseX);
  const wantA = Math.atan2(steerZ, steerX);
  const delta = clamp(wrapAngle(wantA - baseA), -SLINGSHOT_MAX_AIM_RAD, SLINGSHOT_MAX_AIM_RAD);
  const a = baseA + delta;
  return { dx: Math.cos(a), dz: Math.sin(a) };
}

export class SlingshotState {
  charging = false;
  charge = 0;
  aimX = 1;
  aimZ = 0;
  flightT = 0;
  cooldown = 0;
  /** True while Millie is wrapped around a post and ready to plant-charge. */
  ready = false;

  reset(): void {
    this.charging = false;
    this.charge = 0;
    this.flightT = 0;
    this.cooldown = 0;
    this.ready = false;
  }

  /** Advance one frame. Returns a SlingshotLaunch on release if charged enough. */
  step(inp: SlingshotInput, dt: number): SlingshotLaunch | null {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.flightT > 0) this.flightT = Math.max(0, this.flightT - dt);

    const canWrap = !inp.blocked
      && this.cooldown <= 0
      && inp.pole !== null
      && Math.abs(inp.coil) >= SLINGSHOT_MIN_COIL
      && inp.taut >= SLINGSHOT_MIN_TAUT;

    this.ready = canWrap;

    if (canWrap && inp.plantHeld) {
      this.charging = true;
      // Extra coil around the post builds charge slightly faster (up to 1.35x).
      const coilBoost = clamp(Math.abs(inp.coil) / Math.PI, 0.85, 1.35);
      this.charge = clamp(this.charge + (dt / SLINGSHOT_CHARGE_TIME) * coilBoost, 0, 1);
      const base = slingshotBaseDir(inp.dogX, inp.dogZ, inp.pole!.x, inp.pole!.z, inp.coil);
      const aimed = slingshotAimDir(base.dx, base.dz, inp.steerX, inp.steerZ);
      this.aimX = aimed.dx;
      this.aimZ = aimed.dz;
      return null;
    }

    if (this.charging) {
      const c = this.charge;
      this.charging = false;
      this.charge = 0;
      if (!inp.blocked && c >= SLINGSHOT_MIN_CHARGE) {
        this.cooldown = SLINGSHOT_COOLDOWN;
        this.flightT = SLINGSHOT_FLIGHT_TIME;
        return {
          dx: this.aimX,
          dz: this.aimZ,
          speed: SLINGSHOT_MIN_SPEED + (SLINGSHOT_MAX_SPEED - SLINGSHOT_MIN_SPEED) * c,
          vy: SLINGSHOT_MIN_VY + (SLINGSHOT_MAX_VY - SLINGSHOT_MIN_VY) * c,
          charge: c,
        };
      }
    }

    return null;
  }
}
