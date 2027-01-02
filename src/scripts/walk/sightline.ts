/*
  People who cross between the camera and Millie. Rather than punching a round dithered hole
  through them (fade.ts), people stay whole and Millie's outline shows through them and through her
  own human (outline.ts). Pure math on object transforms, so tests can drive it.
*/
import type * as THREE from 'three';
import type { NearBody } from './solid';

interface P3 { x: number; y: number; z: number }

/** How many people the see-through shader can keep whole at once. */
export const WHOLE = 6;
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

/** One person for the shader: middle, feet, how wide and high they reach. */
export interface Whole { x: number; z: number; y: number; r: number; top: number }

/** Tracks who stands between the camera and Millie, keeping them whole and easing Millie's outline in and out. */
export class Sightline {
  /** People near the line who must stay whole (closest first). */
  readonly whole: Whole[] = [];
  /** 0 to 1: how much of Millie's outline to show. */
  outline = 0;

  step(dt: number, enabled: boolean, near: readonly NearBody[], cam: P3, dog: P3, notDog: (o: THREE.Object3D) => boolean, isHuman: (o: THREE.Object3D) => boolean) {
    this.whole.length = 0;
    let hidden = false;
    if (enabled) {
      const found: [number, Whole][] = [];
      for (const n of near) {
        if (!person(n) || !notDog(n.b.o)) continue;
        if (inTheWay(n, cam, dog, this.outline > 0.1 ? 0.15 : 0)) hidden = true;
        // Her own human is already exempt in fade.ts; only strangers need a slot in `whole`.
        if (isHuman(n.b.o)) continue;
        const x = (n.ax + n.bx) / 2, z = (n.az + n.bz) / 2, l = byLine(cam, dog, x, z);
        if (l.along < -1 || l.along > l.len + 1) continue;
        const wide = n.r + Math.hypot(n.bx - n.ax, n.bz - n.az) / 2;
        found.push([Math.abs(l.side), { x, z, y: n.y, r: wide + 0.35, top: n.top - n.y + 0.35 }]);
      }
      found.sort((a, b) => a[0] - b[0]);
      for (const f of found.slice(0, WHOLE)) this.whole.push(f[1]);
    }
    const show = enabled && hidden ? 1 : 0;
    this.outline += Math.max(-dt * 4, Math.min(dt * 8, show - this.outline));
  }
}
