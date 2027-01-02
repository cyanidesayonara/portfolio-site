/*
  People who cross between the camera and Millie. Three ways to keep her in sight, next to what the
  walk has always done (a round hole through whoever is in the way, fade.ts):

  aside    passersby wait at the edge of the line, then hurry over it
  fade     the whole person turns see-through, never just their middle
  outline  nobody changes, and Millie's outline shows through them (outline.ts)

  `/walk?front=fade` starts with one of them, and `?front` alone shows a button that goes round all
  four. Without it nothing here runs. Pure math on object transforms, so tests can drive it.
*/
import type * as THREE from 'three';
import type { Body, NearBody } from './solid';

export const FRONTS = ['hole', 'aside', 'fade', 'outline'] as const;
export type Front = (typeof FRONTS)[number];
export const isFront = (s: string | null): s is Front => FRONTS.includes(s as Front);

interface P3 { x: number; y: number; z: number }

/** How many people the see-through shader can treat as whole people at once. */
export const WHOLE = 6;
/** What is left of someone who has turned see-through. */
const GHOST = 0.3;
/** Half of Millie's width as the camera sees it, and a little air. */
const MARGIN = 0.3;

/** Someone on foot or on two wheels: tall enough to hide a dog, and not a tram. */
const person = (n: NearBody) => n.top - n.y > 1 && n.r < 0.5;

/**
  Where a point lies by the line from Millie (0) to the camera (1), seen from above: how far along
  it, how far to the side, and the height of the line there.
*/
export function byLine(cam: P3, dog: P3, x: number, z: number) {
  const ux = cam.x - dog.x, uz = cam.z - dog.z, len = Math.hypot(ux, uz) || 1e-6;
  const along = ((x - dog.x) * ux + (z - dog.z) * uz) / len;
  const side = ((z - dog.z) * ux - (x - dog.x) * uz) / len;
  return { along, side, len, height: dog.y + ((cam.y - dog.y) * along) / len };
}

/** Whether someone stands between the camera and Millie, with `slack` more room on each side. */
export function inTheWay(n: NearBody, cam: P3, dog: P3, slack = 0): boolean {
  const l = byLine(cam, dog, (n.ax + n.bx) / 2, (n.az + n.bz) / 2);
  const wide = n.r + Math.hypot(n.bx - n.ax, n.bz - n.az) / 2;
  return l.along > 0.1 && l.along < l.len && Math.abs(l.side) < wide + MARGIN + slack && l.height < n.top + 0.15 + slack;
}

/** One person for the shader: middle, feet, how wide and high they reach, and how much of them is left. */
export interface Whole { x: number; z: number; y: number; r: number; top: number; keep: number }

/** Eases people in and out of sight and lists the ones who must be treated whole. */
export class Sightline {
  /** People near the line, closest first. */
  readonly whole: Whole[] = [];
  /** 0 to 1: how much of Millie's outline to show. */
  outline = 0;
  private left = new WeakMap<Body, number>();

  step(dt: number, front: Front, near: readonly NearBody[], cam: P3, dog: P3, notDog: (o: THREE.Object3D) => boolean, isHuman: (o: THREE.Object3D) => boolean) {
    this.whole.length = 0;
    let hidden = false;
    if (front === 'fade' || front === 'outline') {
      const found: [number, Whole][] = [];
      for (const n of near) {
        if (!person(n) || !notDog(n.b.o)) continue;
        const keep = this.left.get(n.b) ?? 1;
        // Once see-through, they stay so until they are well clear: no flicker at the edge.
        const way = inTheWay(n, cam, dog, keep < 0.9 ? 0.15 : 0);
        hidden ||= way;
        // Her own human never fades (fade.ts); only the outline shows through them.
        if (isHuman(n.b.o)) continue;
        const want = way && front === 'fade' ? GHOST : 1;
        const now = want < keep ? Math.max(want, keep - dt * 5) : Math.min(want, keep + dt * 2.5);
        this.left.set(n.b, now);
        const x = (n.ax + n.bx) / 2, z = (n.az + n.bz) / 2, l = byLine(cam, dog, x, z);
        if (l.along < -1 || l.along > l.len + 1) continue;
        const wide = n.r + Math.hypot(n.bx - n.ax, n.bz - n.az) / 2;
        found.push([Math.abs(l.side), { x, z, y: n.y, r: wide + 0.35, top: n.top - n.y + 0.35, keep: now }]);
      }
      found.sort((a, b) => a[0] - b[0]);
      for (const f of found.slice(0, WHOLE)) this.whole.push(f[1]);
    }
    const show = front === 'outline' && hidden ? 1 : 0;
    this.outline += Math.max(-dt * 4, Math.min(dt * 8, show - this.outline));
  }
}

/** Walking pace, in m/s: slower is standing, faster is running and has no time to be polite. */
const SLOW = 0.3, FAST = 2.2;
/** How fast someone gives way or catches up, on top of their own pace. */
const HURRY = 2.2;
/** The farthest anyone is moved from where they meant to be. */
const FAR = 1.6;

interface Step { px: number; pz: number; qx: number; qz: number; ox: number; oz: number; vx: number; vz: number; from: number; votes: number; own: boolean }

/**
  Passersby who keep off the line. Their own logic puts them where they want to be each frame; the
  difference to where they are shown is kept here. Someone about to cross waits at the edge until
  they would be over, and then catches up.
*/
export class Manners {
  private steps = new WeakMap<Body, Step>();

  step(dt: number, near: readonly NearBody[], cam: P3, dog: P3, blocked: (x: number, z: number) => boolean, skip: (o: THREE.Object3D) => boolean) {
    if (dt <= 0) return;
    for (const n of near) {
      const { b } = n, o = b.o;
      if (!b.polite || !person(n) || !o.parent || skip(o)) continue;
      o.updateWorldMatrix(true, false);
      const e = o.matrixWorld.elements, px = e[12], pz = e[14];
      const s = this.steps.get(b);
      if (!s) { this.steps.set(b, { px, pz, qx: px, qz: pz, ox: 0, oz: 0, vx: 0, vz: 0, from: 0, votes: 0, own: false }); continue; }
      const moved = Math.hypot(s.ox, s.oz);
      // Some walk on from where they were shown instead of along a set path: leave those alone.
      // Judged by the pace they came with: is this a step on from the one place or from the other?
      if (moved === 0) { s.vx = (px - s.px) / dt; s.vz = (pz - s.pz) / dt; }
      else if (moved > Math.hypot(s.vx, s.vz) * dt * 0.5) {
        const sx = px - s.vx * dt, sz = pz - s.vz * dt;
        s.votes = Math.hypot(sx - s.qx, sz - s.qz) < Math.hypot(sx - s.px, sz - s.pz) ? s.votes + 1 : 0;
        if (s.votes > 3) s.own = true;
      }
      const v = Math.hypot(px - s.px, pz - s.pz) / dt;
      if (s.own || v > 20) { Object.assign(s, { px, pz, qx: px, qz: pz, ox: 0, oz: 0, from: 0 }); b.pace = 1; continue; }
      let wx = 0, wz = 0;
      const l = byLine(cam, dog, px, pz), edge = n.r + MARGIN + 0.15;
      const inside = l.along > -0.3 && l.along < l.len && Math.abs(l.side) < edge && l.height < n.top + 0.3;
      if (!inside) s.from = 0;
      else if (s.from || (v > SLOW && v < FAST)) {
        if (!s.from) s.from = l.side < 0 ? -1 : 1;
        const out = s.from * edge - l.side, ux = (cam.x - dog.x) / l.len, uz = (cam.z - dog.z) / l.len;
        wx = -uz * out; wz = ux * out;
        const far = Math.hypot(wx, wz);
        if (far > FAR || blocked(px + wx, pz + wz)) wx = wz = 0;
      }
      let gx = wx - s.ox, gz = wz - s.oz;
      const g = Math.hypot(gx, gz), most = HURRY * dt;
      if (g > most) { gx *= most / g; gz *= most / g; }
      s.ox += gx; s.oz += gz;
      s.px = px; s.pz = pz;
      const qx = px + s.ox, qz = pz + s.oz;
      // Their feet go as fast as they do: standing while they wait, quick while they catch up.
      const pace = v > 0.05 ? Math.min(2.5, Math.hypot(qx - s.qx, qz - s.qz) / dt / v) : 1;
      b.pace = (b.pace ?? 1) + (pace - (b.pace ?? 1)) * Math.min(1, dt * 10);
      s.qx = qx; s.qz = qz;
      if (s.ox === 0 && s.oz === 0) continue;
      const m = o.parent.matrixWorld.elements, s2 = m[0] * m[0] + m[1] * m[1] + m[2] * m[2];
      o.position.x += (s.ox * m[0] + s.oz * m[2]) / s2;
      o.position.z += (s.ox * m[8] + s.oz * m[10]) / s2;
      o.updateWorldMatrix(false, true);
    }
  }
}
