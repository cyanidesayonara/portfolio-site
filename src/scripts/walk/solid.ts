/*
  People, animals and vehicles are solid. Scenery has colliders in the level's grid; anything
  that moves registers a body here instead: a capsule lying along its own x axis. Once a frame
  the game gathers the bodies near Millie; she and her human are pushed out of them like out of a
  bench, and people and dogs who walk into the pair step round them (`stepAside`).

  Pure math on object transforms, so tests can drive it with plain objects.
*/
import type * as THREE from 'three';

export interface Body {
  o: THREE.Object3D;
  /** The capsule's ends along the object's own x axis, its radius and its height, before the object's scale. */
  x0: number;
  x1: number;
  r: number;
  top: number;
  /** Steps round the pair instead of shoving them (someone on foot, not on wheels). */
  polite: boolean;
  off?: boolean;
  /** How fast they really go next to what their own logic says (sightline.ts slows and hurries them). */
  pace?: number;
}

export interface NearBody { b: Body; ax: number; az: number; bx: number; bz: number; r: number; y: number; top: number }

const bodies: Body[] = [];
const near: NearBody[] = [];
const was = new WeakMap<Body, { x: number; z: number }>();

export function addBody(o: THREE.Object3D, shape: { x0: number; x1: number; r: number; top: number; polite?: boolean }): Body {
  const b: Body = { o, polite: false, ...shape };
  bodies.push(b);
  return b;
}

/** In this scene, with nothing above it hidden. */
function shown(o: THREE.Object3D, scene: THREE.Object3D) {
  let n: THREE.Object3D | null = o;
  while (n) {
    if (!n.visible) return false;
    if (n === scene) return true;
    n = n.parent;
  }
  return false;
}

function place(b: Body, out: NearBody) {
  const e = b.o.matrixWorld.elements, s = Math.hypot(e[4], e[5], e[6]);
  out.b = b;
  out.ax = e[12] + e[0] * b.x0; out.az = e[14] + e[2] * b.x0;
  out.bx = e[12] + e[0] * b.x1; out.bz = e[14] + e[2] * b.x1;
  out.r = b.r * s; out.y = e[13]; out.top = e[13] + b.top * s;
  return out;
}

/** Collect the bodies within `reach` of (x, z), from where they were last drawn. */
export function gatherBodies(scene: THREE.Object3D, x: number, z: number, reach = 9): readonly NearBody[] {
  near.length = 0;
  for (const b of bodies) {
    if (b.off) continue;
    // Measured to its middle, so a tram counts from as far off as its ends reach.
    const e = b.o.matrixWorld.elements, far = reach + Math.max(Math.abs(b.x0), Math.abs(b.x1));
    if (Math.abs(e[12] - x) > far || Math.abs(e[14] - z) > far || !shown(b.o, scene)) continue;
    near.push(place(b, {} as NearBody));
  }
  return near;
}

/** How far along the capsule (0 to 1) is closest to a point. */
const along = (n: NearBody, x: number, z: number) => {
  const dx = n.bx - n.ax, dz = n.bz - n.az, l = dx * dx + dz * dz;
  return l > 1e-8 ? Math.max(0, Math.min(1, ((x - n.ax) * dx + (z - n.az) * dz) / l)) : 0;
};

/** Push a body of radius r out of everyone near, except `skip`. `feetY` lets a jump clear someone lying down. */
export function pushOut(p: { x: number; z: number }, r: number, feetY: number, skip?: (o: THREE.Object3D) => boolean): boolean {
  let hit = false;
  for (const n of near) {
    if (feetY > n.top - 0.02 || feetY + 0.5 < n.y || skip?.(n.b.o)) continue;
    const t = along(n, p.x, p.z), cx = n.ax + (n.bx - n.ax) * t, cz = n.az + (n.bz - n.az) * t;
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), min = n.r + r;
    if (d >= min) continue;
    hit = true;
    if (d > 1e-4) { p.x = cx + (dx / d) * min; p.z = cz + (dz / d) * min; }
    else p.x += min;
  }
  return hit;
}

/** Whether a point is within `gap` of this object's body. */
export function touching(o: THREE.Object3D, p: { x: number; z: number }, gap: number): boolean {
  const b = bodies.find((q) => q.o === o);
  if (!b) return false;
  const n = place(b, {} as NearBody), t = along(n, p.x, p.z);
  return Math.hypot(p.x - n.ax - (n.bx - n.ax) * t, p.z - n.az - (n.bz - n.az) * t) < n.r + gap;
}

/**
  Move whoever is walking into the pair sideways, just far enough to pass. Their own logic sets
  their place again next frame, so they curve round and are back on their way after.
*/
export function stepAside(pair: readonly { x: number; z: number; y: number; r: number }[], skip?: (o: THREE.Object3D) => boolean) {
  for (const n of near) {
    const { b } = n, o = b.o;
    if (!b.polite || !o.parent || skip?.(o)) continue;
    o.updateWorldMatrix(true, false);
    const e = o.matrixWorld.elements, x = e[12], z = e[14];
    const last = was.get(b);
    if (!last) { was.set(b, { x, z }); continue; }
    const vx = x - last.x, vz = z - last.z, v = Math.hypot(vx, vz);
    last.x = x; last.z = z;
    // Standing still, or put somewhere else entirely.
    if (v < 1e-3 || v > 0.5) continue;
    for (const p of pair) {
      const min = n.r + Math.max(Math.abs(b.x0), Math.abs(b.x1)) * 0.5 + p.r;
      const dx = x - p.x, dz = z - p.z;
      if (Math.abs(p.y - e[13]) > 1.2 || dx * dx + dz * dz >= min * min) continue;
      const ux = vx / v, uz = vz / v, ahead = dx * ux + dz * uz, side = -dx * uz + dz * ux;
      const need = (Math.sqrt(Math.max(0, min * min - ahead * ahead)) - Math.abs(side)) * (side < 0 ? -1 : 1);
      if (Math.abs(need) < 1e-4) continue;
      const m = o.parent.matrixWorld.elements, s2 = m[0] * m[0] + m[1] * m[1] + m[2] * m[2];
      const wx = -uz * need, wz = ux * need;
      o.position.x += (wx * m[0] + wz * m[2]) / s2;
      o.position.z += (wx * m[8] + wz * m[10]) / s2;
      o.updateWorldMatrix(false, true);
      break;
    }
  }
}
