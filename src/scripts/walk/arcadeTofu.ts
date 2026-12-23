/*
  Tofu at the arcade, in front of Eat Prey Nap's screen. With nobody about she naps on her
  cushion. Company wakes her: she sits, follows the mouse with her head, and now and then she
  crouches, wiggles and springs at it. While someone plays, she leaps to wherever they tap.
*/
import * as THREE from 'three';
import type { AnimalModel } from './animals';
import type { EatPreyNapSim } from './boothSims';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const turnBy = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const angLerp = (a: number, b: number, t: number) => a + turnBy(b - a) * Math.min(1, t);

const SPRING = 0.24, WAKE = 11, ASLEEP = 13;
type Mode = 'nap' | 'watch' | 'stalk' | 'leap' | 'land';

export interface ArcadeTofuOptions {
  model: AnimalModel;
  sim: EatPreyNapSim;
  screen: { x: number; y: number; z: number; w: number; h: number };
  home: { x: number; z: number };
  /** Top of the cushion. */
  floorY: number;
  /** She reached the glass on a leap of her own; `caught` if the mouse was there. */
  onSwat: (caught: boolean) => void;
}

export class ArcadeTofu {
  x: number;
  z: number;
  y = 0;
  mode: Mode = 'nap';
  private t = 0;
  private wait = 1.2;
  private heading = -Math.PI / 2 + 0.7;
  private look = 0;
  private lookUp = 0;
  private from = { x: 0, z: 0 };
  private to = { x: 0, z: 0, y: 0 };
  private fall = 0.3;
  private hop = 0;
  private swatted = true;
  private stepping = false;

  constructor(private o: ArcadeTofuOptions) {
    this.x = o.home.x;
    this.z = o.home.z;
    this.pose(0);
  }

  /** Spring at a point on the screen (0 to 1, from the top left). `played` when a visitor chose it. */
  leapAt(u: number, v: number, played: boolean) {
    const s = this.o.screen;
    // Her paws reach about half a meter over her feet at full stretch.
    const y = clamp(s.y + (0.5 - v) * s.h - this.o.floorY - 0.42, 0.12, 1.5);
    this.from = { x: this.x, z: this.z };
    this.to = { x: clamp(s.x + (u - 0.5) * s.w, s.x - s.w / 2 + 0.2, s.x + s.w / 2 - 0.2), z: s.z + 0.3, y };
    this.fall = Math.sqrt((2 * y) / 11);
    this.hop = this.y;
    this.swatted = played;
    this.set('leap');
  }

  private set(mode: Mode) { this.mode = mode; this.t = 0; }

  update(time: number, dt: number, dog: { x: number; z: number }, playing: boolean) {
    const { screen: s, home, sim } = this.o;
    const near = Math.hypot(dog.x - home.x, dog.z - home.z), ms = sim.getMouseState();
    this.t += dt;
    this.wait -= dt;
    const mx = s.x + (ms.u - 0.5) * s.w, my = s.y + (0.5 - ms.v) * s.h;
    if (this.mode === 'nap') {
      if (playing || near < WAKE) { this.set('watch'); this.wait = 1.6; }
    } else if (this.mode === 'watch') {
      if (!playing && near > ASLEEP) { if (Math.abs(this.x - home.x) < 0.06) this.set('nap'); }
      else if (!playing && ms.visible && this.wait <= 0 && this.t > 0.8) this.set('stalk');
    } else if (this.mode === 'stalk') {
      if (playing || !ms.visible) this.set('watch');
      else if (this.t > 0.95) this.leapAt(ms.u, ms.v, false);
    } else if (this.mode === 'leap') {
      const total = SPRING + 0.06 + this.fall;
      const up = clamp(this.t / SPRING, 0, 1), down = clamp((this.t - SPRING - 0.06) / this.fall, 0, 1);
      this.y = down > 0 ? this.to.y * (1 - down * down) : lerp(this.hop, this.to.y, 1 - (1 - up) * (1 - up));
      const back = clamp((this.t - SPRING) / (total - SPRING), 0, 1);
      this.x = lerp(this.from.x, this.to.x, up);
      this.z = lerp(lerp(this.from.z, this.to.z, up), home.z, back);
      if (up >= 1 && !this.swatted) {
        this.swatted = true;
        this.o.onSwat(sim.pawAt(ms.u + (Math.random() - 0.5) * 0.14, ms.v + (Math.random() - 0.5) * 0.14, true) === 'catch');
      }
      if (this.t >= total) { this.y = 0; this.set('land'); this.wait = 2.6 + Math.random() * 3; }
    } else if (this.t > 0.32) this.set('watch');

    // On the ground she shifts along to stay with the mouse, a few steps at a time.
    let speed = 0, along = 0;
    if (this.mode === 'watch') {
      const want = playing ? s.x - 0.5 : ms.visible && near < ASLEEP ? lerp(home.x, mx, 0.55) : home.x, off = want - this.x;
      along = off;
      this.stepping = Math.abs(off) > (this.stepping ? 0.05 : 0.4);
      if (this.stepping) { speed = 0.75; this.x += Math.sign(off) * Math.min(Math.abs(off), speed * dt); }
      this.z = lerp(this.z, home.z, Math.min(1, dt * 4));
    }
    // She faces what she watches: the mouse, or whoever came to visit.
    const target = ms.visible || playing || this.mode !== 'watch' ? { x: mx, y: my, z: s.z } : { x: dog.x, y: this.o.floorY + 0.4, z: dog.z };
    const want = Math.atan2(target.z - this.z, target.x - this.x);
    if (this.mode === 'nap') this.look = this.lookUp = 0;
    else {
      if (this.stepping && this.mode === 'watch') this.heading = angLerp(this.heading, want + turnBy((along > 0 ? 0 : Math.PI) - want) * 0.7, dt * 7);
      else if (this.mode !== 'watch' || Math.abs(turnBy(want - this.heading)) > 0.7) this.heading = angLerp(this.heading, want, dt * (this.mode === 'watch' ? 3.5 : 10));
      this.look = -clamp(turnBy(want - this.heading), -1.1, 1.1);
      this.lookUp = Math.atan2(target.y - this.o.floorY - 0.3, Math.hypot(target.x - this.x, target.z - this.z));
    }
    this.pose(time, speed, ms.visible);
  }

  private pose(time: number, speed = 0, prey = false) {
    const { model, floorY } = this.o, air = this.mode === 'leap', rising = this.t < SPRING + 0.06;
    // Asleep she lies on top of the padding.
    model.group.position.set(this.x, floorY + this.y + (this.mode === 'nap' ? 0.03 * Math.min(1, this.t) : 0), this.z);
    model.group.rotation.y = -this.heading;
    model.animate(time, {
      speed, air,
      leap: air ? (rising ? clamp(0.55 + this.to.y * 0.45, 0.6, 1.15) : lerp(0.5, -0.35, clamp((this.t - SPRING) / this.fall, 0, 1))) : undefined,
      crouch: this.mode === 'stalk' ? 1 : this.mode === 'land' ? 0.8 * (1 - this.t / 0.32) : 0,
      landT: this.mode === 'land' ? Math.max(0, 0.22 - this.t) : 0,
      wag: prey ? 0.5 : 0.15,
      rest: this.mode === 'nap' ? 3 : 1,
      look: this.look, lookUp: this.lookUp,
    });
  }

  /** Where her head is, for a speech bubble. */
  bubble(to: THREE.Vector3) { return to.set(this.x, this.o.floorY + this.y + (this.mode === 'nap' ? 0.45 : 0.68), this.z); }
}
