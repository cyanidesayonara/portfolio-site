/*
  What makes a face its own, and what it is feeling. The bones of a face are mixed once, from the
  shapes in people.ts (`headFor`); the shader (characterShaders.ts) draws on it and moves it. There
  is no uniform per person on a shared material, so those numbers travel in the skeleton: four spare
  bones sit on the head joint, and how far each is moved from it carries three numbers (or six,
  packed in pairs). It costs no extra draw calls.
*/
import type { Object3D } from 'three';

/** Spare bones after the body's own (JOINTS in humans.ts). */
import type { HumanId } from './humanChoice';
import type { HeadMix } from './people.ts';

export const FACE_BONES = { mood: 14, gaze: 15, shapeA: 16, shapeB: 17 } as const;

/** Beard or make-up, one at a time. */
export const TRIM = { none: 0, stubble: 1, moustache: 2, goatee: 3, beard: 4, lipstick: 5, freckles: 6 } as const;

export interface FaceShape {
  /** -1 to 1: narrow to broad, short to long, thin to full. */
  jaw: number; length: number; cheeks: number;
  nose: number; noseWidth: number; brow: number;
  eyes: number; tilt: number; lips: number; mouth: number;
  /** 0 young to 1 old. */
  age: number;
  trim: number;
}

const STEP = 1 / 1024;
const six = (v: number) => Math.max(0, Math.min(63, Math.round((v + 1) * 31.5)));
/** Two numbers from -1 to 1 in one length (m) that survives a float far from the origin. */
export const packPair = (a: number, b: number) => (six(a) + 64 * six(b)) * STEP;
export function unpackPair(v: number): [number, number] {
  const n = Math.round(v / STEP), b = Math.floor(n / 64);
  return [(n - b * 64) / 31.5 - 1, b / 31.5 - 1];
}

export function setShape(a: Object3D, b: Object3D, f: FaceShape) {
  a.position.set(packPair(f.jaw, f.length), packPair(f.cheeks, f.nose), packPair(f.noseWidth, f.brow));
  b.position.set(packPair(f.eyes, f.tilt), packPair(f.lips, f.mouth), packPair(f.age * 2 - 1, f.trim / 31.5 - 1));
}

const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** A face for someone, always the same one for the same looks. */
export function faceFor(seed: number, build: 'f' | 'm' | 'k', hair: number, bald: boolean): FaceShape {
  const r = (k: number) => hash(seed * 0.0137 + k * 7.77), s = (k: number) => r(k) + r(k + 50) - 1;
  const red = (hair >> 16) & 255, green = (hair >> 8) & 255, blue = hair & 255;
  const gray = Math.max(red, green, blue) - Math.min(red, green, blue) < 18 && red > 90;
  const kid = build === 'k', man = build === 'm';
  const age = kid ? 0 : gray ? 0.7 + 0.3 * r(1) : bald ? 0.35 + 0.35 * r(1) : 0.5 * r(1) * r(1);
  const soft = kid ? 0.35 : 1, pick = r(2);
  const trim = kid ? (pick < 0.3 ? TRIM.freckles : TRIM.none)
    : man ? (pick < 0.3 ? TRIM.none : pick < 0.55 ? TRIM.stubble : pick < 0.63 ? TRIM.moustache : pick < 0.74 ? TRIM.goatee : pick < 0.94 ? TRIM.beard : TRIM.freckles)
    : pick < 0.3 ? TRIM.lipstick : pick < 0.45 ? TRIM.freckles : TRIM.none;
  return {
    jaw: s(3) * 1.3 * soft, length: s(4) * 1.2 * soft - (kid ? 0.6 : 0), cheeks: s(5) * 1.3 * soft + (kid ? 0.6 : age * 0.2),
    nose: s(6) * 1.2 * soft + (kid ? -0.6 : 0.25 * age + (man ? 0.15 : -0.1)), noseWidth: s(7) * 1.3 * soft + (man ? 0.15 : -0.1), brow: s(8) * soft + (man ? 0.4 : kid ? -0.3 : -0.25),
    eyes: s(9) * 1.2 * soft + (kid ? 0.5 : -0.35 * age), tilt: s(10) * 1.3 - 0.4 * age, lips: s(11) * 1.2 + (man ? -0.2 : 0.2) - 0.5 * age, mouth: s(12) * 1.2,
    age, trim,
  };
}

/**
  The bones under that face, as a mix of the shapes in people.ts, and a name for the mix. Where
  somebody's family comes from goes by their skin and hair, and most people are a bit of each.
*/
export function headFor(f: FaceShape, seed: number, build: 'f' | 'm' | 'k', skin: number, hair: number, girl = false): { id: string; mix: HeadMix } {
  const r = (k: number) => hash(seed * 0.0219 + k * 3.31), s = (k: number) => r(k) + r(k + 40) - 1;
  const red = (skin >> 16) & 255, dark = ((hair >> 16) & 255) < 0x50;
  const [african, asian] = red < 0x80 ? [0.85 + 0.15 * r(1), 0]
    : red < 0xb0 ? (r(2) < 0.5 ? [0.5 + 0.3 * r(1), 0] : [0.15, 0.1 + 0.25 * r(1)])
    : red < 0xd4 ? [0.12 + 0.2 * r(1), 0.05 + 0.35 * r(3)]
    : dark && r(2) < 0.2 ? [0, 0.75 + 0.25 * r(1)] : [0.06 * r(1), 0.12 * r(3)];
  const old = Math.max(0, (f.age - 0.3) / 0.7), soft = build === 'k' ? 0.4 : 1;
  const mix: HeadMix = {
    african, asian, european: 1 - african - asian, old: old ** 1.3 * 0.95, girl: build === 'k' && girl ? 1 : 0,
    fat: f.cheeks * 0.4, cheekFull: f.cheeks * 0.45, cheekBones: s(4) * 0.9 * soft, jaw: f.jaw * 0.8, chinWide: f.jaw * 0.35 + s(5) * 0.4 * soft,
    round: Math.max(0, s(6)) * 0.9, square: Math.max(0, -s(6)) * 0.9, oval: s(7) * 0.6, chinLong: f.length * 0.3, chinOut: s(8) * 0.55 * soft, foreheadHigh: s(9) * 0.16 * soft,
    noseLong: f.nose * 0.5, noseHump: s(10) * 1.1 * soft + f.nose * 0.3, noseCurve: s(11) * 0.9, noseWide: f.noseWidth * 0.5, noseBroad: f.noseWidth * 0.5 + s(12) * 0.5,
    lipsFull: f.lips * 0.55, mouthWide: f.mouth * 0.7, mouthHigh: s(13) * 0.5 * soft, eyesBig: f.eyes * 0.9, eyesTilt: f.tilt * 0.7, brow: f.brow * 0.35,
  };
  // In steps, so the worker and the game mean the same head by the same name.
  const keys = Object.keys(mix) as (keyof HeadMix)[];
  for (const k of keys) mix[k] = Math.round(mix[k]! * 50) / 50;
  return { id: keys.map((k) => Math.round(mix[k]! * 50)).join('.'), mix };
}

/** Millie's human, either one: a plain, friendly face. */
export const HUMAN_FACES: Record<HumanId, FaceShape> = {
  him: { jaw: 0.25, length: 0.05, cheeks: -0.05, nose: 0.1, noseWidth: 0.1, brow: 0.25, eyes: 0.1, tilt: 0, lips: -0.1, mouth: 0.15, age: 0.15, trim: TRIM.none },
  her: { jaw: -0.15, length: 0, cheeks: 0.1, nose: -0.1, noseWidth: -0.2, brow: -0.1, eyes: 0.2, tilt: 0.15, lips: 0.25, mouth: 0.1, age: 0.12, trim: TRIM.none },
};

export interface FaceCue {
  /** Seconds since the last frame, and the person's own clock. */
  dt: number;
  t: number;
  /** Where the eyes would like to go beyond the head's turn (radians, left is positive) and down (-1) to up (1). */
  yaw: number;
  pitch: number;
  /** -0.5 (put out) to 1 (delighted). */
  smile: number;
  /** 0 to 1. */
  surprise: number;
  asleep: boolean;
  talking: boolean;
}

/** Blinks, glances, smiles and talk, eased into the mood and gaze bones. */
export class FaceMotion {
  blink = 0; smile = 0; open = 0; yaw = 0; pitch = 0; brow = 0;
  private nextBlink: number;
  private blinkT = 1;
  private dart = { x: 0, y: 0, t: 0 };
  private readonly rnd: () => number;
  constructor(rnd: () => number = Math.random) { this.rnd = rnd; this.nextBlink = 1 + rnd() * 4; }

  step(c: FaceCue) {
    const ease = (from: number, to: number, rate: number) => from + (to - from) * (1 - Math.exp(-c.dt * rate));
    this.nextBlink -= c.dt;
    if (this.nextBlink <= 0) { this.blinkT = 0; this.nextBlink = this.rnd() < 0.15 ? 0.3 : 2 + this.rnd() * 4; }
    this.blinkT += c.dt / 0.19;
    const lids = this.blinkT < 1 ? Math.sin(this.blinkT * Math.PI) : 0;
    // The upper lid follows the eyes down.
    this.blink = c.asleep ? ease(this.blink, 1, 3) : Math.max(lids, Math.min(1, Math.max(0, -this.pitch) * 0.16));
    this.dart.t -= c.dt;
    if (this.dart.t <= 0) { this.dart = { x: (this.rnd() - 0.5) * 0.3, y: (this.rnd() - 0.5) * 0.16, t: 0.5 + this.rnd() * 2.2 }; }
    this.yaw = ease(this.yaw, Math.max(-1, Math.min(1, c.yaw * 1.6 + this.dart.x)), 26);
    this.pitch = ease(this.pitch, Math.max(-1, Math.min(1, c.pitch + this.dart.y)), 22);
    this.smile = ease(this.smile, c.smile, 5);
    this.brow = ease(this.brow, Math.max(c.surprise, c.talking ? 0.25 + 0.25 * Math.sin(c.t * 2.3) : 0), 10);
    const mouth = c.talking ? Math.max(0, 0.35 + 0.35 * Math.sin(c.t * 17) + 0.3 * Math.sin(c.t * 11.3 + 1)) : Math.max(c.surprise * 0.75, c.smile > 0.8 ? 0.3 : 0);
    this.open = ease(this.open, mouth, 18);
  }

  write(mood: Object3D, gaze: Object3D) {
    mood.position.set(this.blink, this.smile, this.open);
    gaze.position.set(this.yaw, this.pitch, this.brow);
  }
}
