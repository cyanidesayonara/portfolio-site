/*
  Rules for the follow camera and the controls it carries (pure, so node --test can check them).

  The follow camera sits behind Millie and swings round to look the way she is walking. Because
  movement is read relative to the camera, we prevent the classic feedback loop (where holding a
  sideways key turns the camera, which turns "sideways", which spins Millie in circles) in two ways:
  - brief sidesteps or circling a pole leave the camera steady; once Millie walks steadily sideways
    or turns around toward the camera, it smoothly swings behind her so she can see where she is
    going (down the promenade, back toward town and the underpass, etc.);
  - while holding a sideways or backward direction without manually orbiting, `controlYaw` stays
    locked to where it started so Millie walks dead straight while the camera catches up behind her,
    then snaps to the new camera direction as soon as the player releases or pushes forward.
*/

/** Recentering rate (1/s) when Millie runs roughly away from the camera. */
export const FOLLOW_RECENTER = 2.2;
/** Recentering rate (1/s) when Millie walks steadily sideways or turns back toward the camera. */
export const FOLLOW_TURN_RECENTER = 1.35;
/** How fast the controls ease toward the camera while pushing forward (rad/s). */
export const CONTROL_EASE = 0.6;
/** How fast the controls follow manual camera orbit (rad/s). */
export const MANUAL_ORBIT_EASE = 7.5;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * How fast the camera should swing toward Millie's heading, given the angle between her heading
 * and the camera's, plus how long (seconds) she has been walking steadily in that direction.
 * - Straight ahead (< 75 deg): responsive catch-up immediately.
 * - Sideways (75..135 deg): waits briefly (~0.25 s) so quick sidesteps stay steady, then swings behind.
 * - Turning back (135..180 deg): waits ~0.55 s so quick step-backs stay comfortable, then swings around.
 */
export function followRecenterRate(headingMinusCamera: number, steadyWalkSec = 0): number {
  const d = Math.abs(wrap(headingMinusCamera));
  const limit = (75 * Math.PI) / 180;
  let fwd = 0;
  if (d < limit) {
    const c = Math.cos((d / limit) * (Math.PI / 2));
    fwd = FOLLOW_RECENTER * c * c;
  }
  if (steadyWalkSec <= 0) return fwd;
  const reverse = smoothstep((120 * Math.PI) / 180, (150 * Math.PI) / 180, d);
  const delay = 0.25 + 0.3 * reverse;
  const ramp = smoothstep(delay, delay + 0.4, steadyWalkSec);
  const sideRate = (FOLLOW_TURN_RECENTER + 0.25 * reverse) * ramp;
  return Math.max(fwd, sideRate);
}

/** Turn the control yaw toward the camera yaw by at most CONTROL_EASE * dt. */
export function easeYawToward(controlYaw: number, cameraYaw: number, dt: number, rate = CONTROL_EASE): number {
  const d = wrap(cameraYaw - controlYaw);
  const step = rate * dt;
  return Math.abs(d) <= step ? cameraYaw : controlYaw + Math.sign(d) * step;
}

export interface ControlYawState {
  controlYaw: number;
  cameraYaw: number;
  moveHeld: boolean;
  /** True when the player is pushing roughly forward in camera/control space (not strafing/reversing). */
  forwardInput: boolean;
  /** True when the player just switched from non-forward to forward without releasing. */
  forwardEdge?: boolean;
  /** True on frames where the player is manually orbiting the camera (drag, stick, keys). */
  manualOrbit: boolean;
  snap: boolean;
  dt: number;
}

/**
 * Compute the control reference yaw for this frame.
 * Locks while strafing/reversing so auto-follow cannot curve Millie's path; snaps when keys are
 * released or on a fresh forward push; tracks immediately during manual orbit.
 */
export function nextControlYaw(s: ControlYawState): number {
  if (!s.moveHeld || s.snap || s.forwardEdge) return s.cameraYaw;
  if (s.manualOrbit) return easeYawToward(s.controlYaw, s.cameraYaw, s.dt, MANUAL_ORBIT_EASE);
  if (s.forwardInput) return easeYawToward(s.controlYaw, s.cameraYaw, s.dt, CONTROL_EASE);
  return s.controlYaw;
}

/** How fast the camera boom shortens toward a wall-safe length, and lengthens back (1/s). */
export const BOOM_IN = 5;
export const BOOM_OUT = 1.4;

/**
 * Ease a camera distance toward its target: in fairly quickly (a wall is coming between the camera
 * and Millie), out slowly (it has passed), so the camera never pops in one frame. `grow` swaps
 * the roles, for a value (like a lift) that should rise quickly and settle slowly.
 */
export function easeBoom(current: number, target: number, dt: number, grow = false): number {
  const closing = grow ? target > current : target < current;
  const rate = closing ? BOOM_IN : BOOM_OUT;
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}
