/*
  Pure gait-speed helpers for the walk's people: measuring how fast a person actually moves,
  so a body that is pushed or slid without a matching reported speed still steps.
  Kept free of Three.js imports so node --test can check them.
*/

/** Longest frame gap (seconds) that still counts as a speed sample; longer gaps mean animate was skipped. */
export const GAIT_SAMPLE_MAX_DT = 0.1;
/** Instant speeds at or above this (m/s) are teleports or resets, not locomotion. */
export const GAIT_MAX_SPEED = 12;

/** Poses drawn by the walking/standing branch, whose leg cadence may follow measured speed. */
export function isLocoPose(pose: string): boolean {
  return pose === 'walk' || pose === 'stand' || pose === 'phone' || pose === 'selfie';
}

/**
 * Folds one displacement sample into the smoothed measured speed.
 * `dist` is the ground distance moved since the last call and `rawDt` the unclamped time since then.
 * No elapsed time keeps the value; a negative or overlong gap forgets it, because the true
 * elapsed time is unknown and a stale reading would make an idle person walk in place.
 */
export function sampleGaitSpeed(vMeas: number, dist: number, rawDt: number): number {
  if (rawDt === 0) return vMeas;
  if (!(rawDt > 0) || rawDt > GAIT_SAMPLE_MAX_DT) return 0;
  const inst = dist / rawDt;
  if (!(inst < GAIT_MAX_SPEED)) return vMeas;
  return vMeas + (inst - vMeas) * Math.min(1, rawDt * 10);
}

/**
 * The speed that drives the gait: the reported speed, raised to the measured one for walking poses.
 * Reported idle shuffles survive (max), and sit, ride, swim and similar poses ignore measurement.
 */
export function gaitSpeed(reported: number, measured: number, pose: string): number {
  return isLocoPose(pose) ? Math.max(reported, measured) : reported;
}
