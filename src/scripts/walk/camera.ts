/*
  Rules for the follow camera and the controls it carries (pure, so node --test can check them).

  The follow camera sits behind Millie and drifts round to keep behind her as she runs. The
  controls are read relative to the camera, which makes a feedback loop: if the camera chased
  every turn, holding a sideways key would turn the camera, which turns "sideways", which turns
  Millie, round and round (running round a pole spun the camera and sent her off in a new
  direction). So:
  - the camera only recenters while Millie runs roughly away from it, and gently; strafing,
    turning back toward the camera, or circling a pole leave it where it is;
  - the controls keep the yaw they had while a direction is held, easing toward the camera only
    slowly, and snap to it when the keys are let go.
*/

/** Recentering rate (1/s) at full alignment, when Millie runs straight away from the camera. */
export const FOLLOW_RECENTER = 1.6;
/** How fast the controls may turn toward the camera while a direction is held (rad/s). */
export const CONTROL_EASE = 0.6;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * How fast the camera should swing toward Millie's heading, given the angle between her heading
 * and the camera's: full rate straight ahead, fading to nothing at 75 degrees and beyond.
 */
export function followRecenterRate(headingMinusCamera: number): number {
  const d = Math.abs(wrap(headingMinusCamera));
  const limit = (75 * Math.PI) / 180;
  if (d >= limit) return 0;
  const c = Math.cos((d / limit) * (Math.PI / 2));
  return FOLLOW_RECENTER * c * c;
}

/** Turn the control yaw toward the camera yaw by at most CONTROL_EASE * dt. */
export function easeYawToward(controlYaw: number, cameraYaw: number, dt: number): number {
  const d = wrap(cameraYaw - controlYaw);
  const step = CONTROL_EASE * dt;
  return Math.abs(d) <= step ? cameraYaw : controlYaw + Math.sign(d) * step;
}
