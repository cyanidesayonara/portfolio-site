/*
  Pure physics and state machine for zoomies bump-and-topple on light street and beach props
  (traffic cones, terracotta planter pots, wooden café A-frame boards, and beach buckets).
  No Three.js imports so node --test can verify speed thresholds, trajectories, and righting.
*/

export type ToppleKind = 'cone' | 'pot' | 'board' | 'bucket';
export type ToppleState = 'up' | 'falling' | 'down' | 'righting';

/** Minimum horizontal dog speed (m/s) required to knock over a light prop (WALK = 3.0, RUN = 5.6). */
export const TOPPLE_SPEED = 3.9;
export const TOPPLE_MAX_TILT = Math.PI * 0.48;
export const TOPPLE_RIGHT_AFTER = 12.0;
export const TOPPLE_RIGHT_DIST = 5.0;
export const TOPPLE_RIGHT_DUR = 0.7;

export interface ToppleSpec {
  id: string;
  kind: ToppleKind;
  x: number;
  y: number;
  z: number;
  ry?: number;
  color?: number;
}

export interface ToppleItem {
  readonly id: string;
  readonly kind: ToppleKind;
  readonly homeX: number;
  readonly homeY: number;
  readonly homeZ: number;
  readonly homeRy: number;
  readonly radius: number;
  readonly height: number;
  readonly mass: number;
  readonly dustColor: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  tilt: number;
  vTilt: number;
  fallYaw: number;
  spin: number;
  state: ToppleState;
  downT: number;
  rightT: number;
  rightFromX: number;
  rightFromZ: number;
  rightFromTilt: number;
  topples: number;
}

const KIND_PARAMS: Record<ToppleKind, { radius: number; height: number; mass: number; dustColor: number }> = {
  cone: { radius: 0.24, height: 0.62, mass: 0.65, dustColor: 0xf0751f },
  bucket: { radius: 0.2, height: 0.32, mass: 0.5, dustColor: 0xe6d6b4 },
  board: { radius: 0.34, height: 0.92, mass: 1.0, dustColor: 0xc2b296 },
  pot: { radius: 0.34, height: 0.75, mass: 1.35, dustColor: 0xc86b42 },
};

export function createToppleItem(spec: ToppleSpec): ToppleItem {
  const p = KIND_PARAMS[spec.kind];
  return {
    id: spec.id,
    kind: spec.kind,
    homeX: spec.x,
    homeY: spec.y,
    homeZ: spec.z,
    homeRy: spec.ry ?? 0,
    radius: p.radius,
    height: p.height,
    mass: p.mass,
    dustColor: spec.color ?? p.dustColor,
    x: spec.x,
    z: spec.z,
    vx: 0,
    vz: 0,
    tilt: 0,
    vTilt: 0,
    fallYaw: 0,
    spin: 0,
    state: 'up',
    downT: 0,
    rightT: 0,
    rightFromX: spec.x,
    rightFromZ: spec.z,
    rightFromTilt: 0,
    topples: 0,
  };
}

/**
 * Checks whether a zooming dog bumps an upright prop. Returns true on a newly triggered topple.
 */
export function tryBumpTopple(
  item: ToppleItem,
  dogX: number,
  dogZ: number,
  dogVx: number,
  dogVz: number,
  dogR = 0.28,
): boolean {
  if (item.state !== 'up') return false;
  const speed = Math.hypot(dogVx, dogVz);
  if (speed < TOPPLE_SPEED) return false;
  const dx = item.x - dogX;
  const dz = item.z - dogZ;
  const dist = Math.hypot(dx, dz);
  if (dist > item.radius + dogR + 0.18) return false;

  // Blend dog velocity with radial push so glances kick the prop aside naturally.
  const vnx = dogVx / speed, vnz = dogVz / speed;
  const rnx = dist > 0.01 ? dx / dist : vnx;
  const rnz = dist > 0.01 ? dz / dist : vnz;
  const dirX = vnx * 0.65 + rnx * 0.35;
  const dirZ = vnz * 0.65 + rnz * 0.35;
  const dLen = Math.hypot(dirX, dirZ) || 1;
  const nx = dirX / dLen, nz = dirZ / dLen;

  const impulse = (2.6 + Math.min(2.4, (speed - TOPPLE_SPEED) * 1.1)) / item.mass;
  item.vx = nx * impulse;
  item.vz = nz * impulse;
  item.fallYaw = Math.atan2(nx, nz);
  item.vTilt = (6.2 + impulse * 1.4) / Math.max(0.75, item.mass);
  item.spin = (vnx * rnz - vnz * rnx) * 4.2;
  item.state = 'falling';
  item.downT = 0;
  item.topples++;
  return true;
}

/**
 * Gently separates a slow-moving body from an upright light prop so cones, pots, and boards feel
 * solid at walking speed without snagging Millie once she knocks them over at zoomies speed.
 */
export function nudgeFromTopple(
  item: ToppleItem,
  body: { x: number; z: number },
  bodyR = 0.28,
): boolean {
  if (item.state !== 'up') return false;
  const dx = body.x - item.x;
  const dz = body.z - item.z;
  const minD = item.radius + bodyR;
  const d2 = dx * dx + dz * dz;
  if (d2 >= minD * minD || d2 < 1e-8) return false;
  const d = Math.sqrt(d2);
  const push = minD - d;
  body.x += (dx / d) * push;
  body.z += (dz / d) * push;
  return true;
}

/** Advances one prop's fall, ground slide, bounce, rest timer, and upright recovery. */
export function stepTopple(item: ToppleItem, dt: number, dogX: number, dogZ: number): boolean {
  if (item.state === 'up') return false;

  if (item.state === 'falling') {
    const drag = Math.exp(-dt * (3.6 + item.mass * 0.9));
    item.x += item.vx * dt;
    item.z += item.vz * dt;
    item.vx *= drag;
    item.vz *= drag;

    // Cap drift so light props never slide into walls or water far from home.
    const maxDrift = 2.1 / Math.max(0.6, item.mass);
    const ox = item.x - item.homeX, oz = item.z - item.homeZ;
    const od = Math.hypot(ox, oz);
    if (od > maxDrift) {
      item.x = item.homeX + (ox / od) * maxDrift;
      item.z = item.homeZ + (oz / od) * maxDrift;
      item.vx *= 0.2;
      item.vz *= 0.2;
    }

    item.vTilt += 18.0 * dt;
    item.tilt += item.vTilt * dt;
    if (item.tilt >= TOPPLE_MAX_TILT) {
      item.tilt = TOPPLE_MAX_TILT;
      if (item.vTilt > 1.8) item.vTilt = -item.vTilt * 0.26;
      else item.vTilt = 0;
    }
    item.spin *= Math.exp(-dt * 4.5);

    if (item.tilt >= TOPPLE_MAX_TILT - 0.01 && Math.abs(item.vTilt) < 0.2 && Math.hypot(item.vx, item.vz) < 0.08) {
      item.tilt = TOPPLE_MAX_TILT;
      item.vx = 0;
      item.vz = 0;
      item.vTilt = 0;
      item.state = 'down';
      item.downT = 0;
    }
    return true;
  }

  if (item.state === 'down') {
    item.downT += dt;
    if (item.downT >= TOPPLE_RIGHT_AFTER && Math.hypot(dogX - item.homeX, dogZ - item.homeZ) >= TOPPLE_RIGHT_DIST) {
      item.state = 'righting';
      item.rightT = 0;
      item.rightFromX = item.x;
      item.rightFromZ = item.z;
      item.rightFromTilt = item.tilt;
    }
    return false;
  }

  // Righting smoothly back to home upright pose.
  item.rightT += dt;
  const u = Math.min(1, item.rightT / TOPPLE_RIGHT_DUR);
  const ease = u * u * (3 - 2 * u);
  item.x = item.rightFromX + (item.homeX - item.rightFromX) * ease;
  item.z = item.rightFromZ + (item.homeZ - item.rightFromZ) * ease;
  item.tilt = item.rightFromTilt * (1 - ease);
  if (u >= 1) {
    item.x = item.homeX;
    item.z = item.homeZ;
    item.tilt = 0;
    item.spin = 0;
    item.state = 'up';
  }
  return true;
}
