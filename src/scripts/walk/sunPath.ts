/*
  Where the sun and the moon stand over the walk, by the hour. The path is the real one over Badalona
  (41.45 degrees north) at an equinox: up over the sea toward Montgat, south at noon, and down behind
  Barcelona. In the walk +x is southwest, along the coast to Barcelona, and -z is southeast, out to
  sea. Free of Three.js so tests can use it.
*/
import type { SkyMode } from './theme';

const LATITUDE = (41.45 * Math.PI) / 180;

/** The direction to the sun at `hour` (solar time, 12 is noon), as a unit vector [x, y, z]. */
export function sunAt(hour: number): [number, number, number] {
  const turn = ((hour - 12) / 12) * Math.PI;
  const south = Math.sin(LATITUDE) * Math.cos(turn), west = Math.sin(turn), up = Math.cos(LATITUDE) * Math.cos(turn);
  return [(south + west) * Math.SQRT1_2, up, (west - south) * Math.SQRT1_2];
}
/** A full moon stands where the sun did twelve hours before. */
export const moonAt = (hour: number) => sunAt(hour - 12);

/** The hour each sky begins at, the one it stays at in the end, and how many of its hours pass in a minute. */
export const HOURS: Record<SkyMode, { from: number; to: number; pace: number }> = {
  day: { from: 9.7, to: 15.2, pace: 0.45 },
  sunset: { from: 16.9, to: 17.3, pace: 0.07 },
  rain: { from: 14.8, to: 14.8, pace: 0 },
  night: { from: 20.4, to: 26, pace: 0.5 },
};
/** The hour `dt` seconds later under the sky `mode`. */
export const nextHour = (mode: SkyMode, hour: number, dt: number) => Math.min(Math.max(hour, HOURS[mode].to), hour + (HOURS[mode].pace * dt) / 60);
/** The hour a sky begins at when it follows `was`: the sun comes back out in the afternoon, so that a rainbow stands away from it over the sea. */
export const firstHour = (mode: SkyMode, was?: SkyMode) => (mode === 'day' && was === 'rain' ? HOURS.rain.from : HOURS[mode].from);
