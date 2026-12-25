/*
  Plaça del Mercat at runtime: its people, three quests and the butcher's chase.
  The square's buildings stream in and out (plaza.ts); these few NPCs and props
  stay in the scene but are hidden and paused while Millie is far away.

  Quests (they count toward the "Help out on Plaça del Mercat" goal):
  - Newspaper: pick up the paper at the newsstand, drop it by the grandpa's bench.
  - Terrace: bark the pigeons off the café terrace from outside it; charging through
    the tables only annoys the waiter and the pigeons come back.
  - Fetch: in the second pipicà, bring the regular's frisbee back three times.
  Chase: snatch the botifarra off the butcher's counter and get away with it.
*/
import * as THREE from 'three';
import { makePerson, makeBird, M, box, cyl, placeInMouth, type MouthPose } from './models';
import { dropTexture } from './textures';
import { collapseRig } from './bake';
import { PLAZA } from './plaza';
import { CASTELLERS_POS } from './castellersLogic';
import { GROUND_Y, type Level } from './level';
import { createCastellers } from './castellers';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { FeelState } from './telegraph';

export type PlazaItem = 'paper' | 'frisbee' | 'botifarra';
export const isPlazaItem = (c: string | null): c is PlazaItem => c === 'paper' || c === 'frisbee' || c === 'botifarra';

type P = { x: number; z: number };
export interface PlazaLayout {
  groundY: number;
  center: P;
  square: { x0: number; x1: number; z0: number; z1: number };
  market: { x0: number; x1: number; z0: number; z1: number };
  street: { x0: number; x1: number; z0: number; z1: number };
  alleyX: number;
  kiosk: P;
  paper: P;
  grandpa: P;
  terrace: { x0: number; x1: number; z0: number; z1: number };
  tables: [number, number][];
  waiter: P;
  stall: { x0: number; x1: number; z0: number; z1: number };
  butcher: P;
  florist: P;
  grab: P;
  pipica: { x0: number; x1: number; z0: number; z1: number };
  regular: P;
  castellers: P;
  fountainLocals: { x: number; z: number; heading: number }[];
}

export const V1_PLAZA_LAYOUT: PlazaLayout = {
  groundY: GROUND_Y,
  center: PLAZA.center,
  square: PLAZA.square,
  market: PLAZA.market,
  street: PLAZA.street,
  alleyX: (PLAZA.square.x1 + PLAZA.market.x1) / 2,
  kiosk: PLAZA.kiosk,
  paper: PLAZA.paper,
  grandpa: PLAZA.grandpa,
  terrace: PLAZA.terrace,
  tables: PLAZA.tables,
  waiter: PLAZA.waiter,
  stall: PLAZA.stall,
  butcher: PLAZA.butcher,
  florist: PLAZA.florist,
  grab: PLAZA.grab,
  pipica: PLAZA.pipica,
  regular: PLAZA.regular,
  castellers: CASTELLERS_POS,
  fountainLocals: [
    { x: 6, z: 121.7, heading: -Math.PI / 2 },
    { x: -9.4, z: 112, heading: 0 },
  ],
};

export interface PlazaCtx {
  scene: THREE.Scene;
  level?: Level;
  hud: Hud;
  audio: WalkAudio;
  dog: { x: number; y: number; z: number; vx: number; vz: number; heading: number; carrying: string | null; mouth?: MouthPose };
  human: { x: number; z: number };
  humanSay: (text: string, ttl?: number, tone?: 'paper' | 'win' | 'loud') => void;
  addBones: (n: number, why?: string) => void;
  completeGoal: (id: string) => void;
  bumpGoal: (id: string, n: number) => void;
  onDone?: (key: string) => void;
  burst: (x: number, y: number, z: number, color: number, n?: number, spd?: number, up?: number, life?: number, g?: number) => void;
  offLeash: () => boolean;
  /** No other chase running and none just finished. */
  chaseFree: () => boolean;
  /** Tell the game a chase is over (starts the shared cooldown). */
  chaseEnded: () => void;
  collide: (p: P, r: number, feetY: number) => void;
  feel?: FeelState;
  layout?: PlazaLayout;
}

const VIEW = 75;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const angLerp = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

export function createPlazaLife(ctx: PlazaCtx) {
  const { scene, hud, audio, dog } = ctx;
  const L = ctx.layout ?? V1_PLAZA_LAYOUT;
  const Y = L.groundY;
  const inPipica = (x: number, z: number) => x > L.pipica.x0 && x < L.pipica.x1 && z > L.pipica.z0 && z < L.pipica.z1;
  const all: THREE.Object3D[] = [];
  const add = <T extends THREE.Object3D>(o: T) => { scene.add(o); all.push(o); return o; };
  const person = (look: Parameters<typeof makePerson>[0], x: number, z: number, heading: number) => {
    const m = makePerson(look);
    m.group.position.set(x, Y, z);
    m.group.rotation.y = -heading;
    add(collapseRig(m.group));
    return m;
  };
  const hold = (obj: THREE.Object3D, off: readonly [number, number, number] = [0.04, -0.02, 0], euler?: readonly [number, number, number]) => {
    if (dog.mouth) placeInMouth(obj, dog.mouth, off, euler);
    else { obj.position.set(dog.x + Math.cos(dog.heading) * 0.55, dog.y + 0.55, dog.z + Math.sin(dog.heading) * 0.55); obj.rotation.set(euler?.[0] ?? 0, -dog.heading + (euler?.[1] ?? 0), euler?.[2] ?? 0); }
  };
  const quests = { paper: false, terrace: false, fetch: false };
  let done = 0;
  const finish = (k: keyof typeof quests, msg: string, reward: number) => {
    if (quests[k]) return;
    quests[k] = true;
    done++;
    ctx.onDone?.(`plaza:${k}`);
    ctx.addBones(reward, msg);
    ctx.bumpGoal('plaza', done);
  };
  const saidT: Record<string, number> = {};
  const say = (id: string, text: string, ttl = 2, tone: 'paper' | 'win' | 'loud' = 'paper', every = 0) => {
    if (every && (saidT[id] ?? 0) > 0) return;
    saidT[id] = every;
    hud.say(id, text, ttl, tone);
  };

  // ---- People ------------------------------------------------------------------------
  const K = L.kiosk;
  const vendor = person({ top: 0x2a5aa8, hair: 0x8a8a8a, hairStyle: 'bald', prop: 'none' }, K.x + 1.3, K.z + 1.8, 0);
  const grandpa = person({ top: 0x6b5a48, trousers: 0x40455c, hair: 0xd8d8d8, hairStyle: 'short', prop: 'none', height: 0.96 }, L.grandpa.x, L.grandpa.z, -Math.PI / 2);
  const waiter = person({ top: 0xf4f1ea, trousers: 0x1a1a1a, hair: 0x1a1a1a, hairStyle: 'short', prop: 'none' }, L.waiter.x, L.waiter.z, Math.PI);
  const regular = person({ top: 0x1fc9b7, trousers: 0x3d73c7, hair: 0xb08850, hairStyle: 'ponytail', prop: 'none' }, L.regular.x, L.regular.z, Math.PI);
  const butcherM = person({ top: 0xf4f1ea, trousers: 0x3d3d45, hair: 0x2a1d14, hairStyle: 'short', prop: 'none', height: 1.04 }, L.butcher.x, L.butcher.z, -Math.PI / 2);
  const florist = person({ top: 0x5f9e4a, trousers: 0x2a2f3d, hair: 0x6b4026, hairStyle: 'bun', prop: 'none', height: 0.96 }, L.florist.x, L.florist.z, -Math.PI / 2);
  const fountainLocals = L.fountainLocals.map((loc, idx) =>
    person(
      idx === 0
        ? { top: 0xe5487a, trousers: 0x40455c, hair: 0x2a1d14, hairStyle: 'long', prop: 'coffee', height: 0.95 }
        : { top: 0x4c6185, trousers: 0x6b5a48, hair: 0x8a8a8a, hairStyle: 'short', prop: 'none', height: 0.98 },
      loc.x, loc.z, loc.heading,
    ),
  );
  // The butcher's red apron.
  const apron = box(0.42, 0.62, 0.04, M(0xc23b32, 0.7));
  apron.position.set(0.14, 0.95, 0);
  apron.rotation.y = Math.PI / 2;
  butcherM.group.add(apron);

  // ---- Props: the newspaper, the frisbee, the botifarra ----------------------------
  const paperM = add(new THREE.Group());
  { const p = box(0.34, 0.06, 0.24, M(0xeeeae0, 0.9)); p.position.y = 0.03; paperM.add(p); const band = box(0.36, 0.065, 0.04, M(0xc23b32, 0.8)); band.position.y = 0.03; paperM.add(band); }
  const paper = { x: L.paper.x, z: L.paper.z, held: false };
  const frisM = add(cyl(0.16, 0.16, 0.04, M(0xffb020, 0.5), 16));
  const fris = { x: L.regular.x + 0.4, z: L.regular.z, y: Y + 1.0, held: false, inHand: true, flight: null as null | { t: number; dur: number; x0: number; z0: number; x1: number; z1: number }, throwT: 0, count: 0 };
  const botiM = add(cyl(0.05, 0.05, 0.5, M(0x7a2a22, 0.6), 8));
  botiM.rotation.z = Math.PI / 2;
  const boti = { onCounter: true, held: false, x: 0, z: 0, restockT: 0, eaten: false };
  const counterPos = { x: (L.stall.x0 + L.stall.x1) / 2, z: L.stall.z0 + 0.35 };

  // ---- Terrace pigeons ---------------------------------------------------------------
  const pigeons = L.tables.map(([tx, tz], i) => {
    const b = makeBird('pigeon');
    add(b.group);
    const hx = tx + (i % 2 ? 0.25 : -0.2), hz = tz + 0.15, hy = Y + 0.78;
    return { b, hx, hz, hy, x: hx, z: hz, y: hy, vx: 0, vy: 0, vz: 0, fly: 0, gone: false };
  });
  const scare = (forGood: boolean) => {
    let any = false;
    for (const p of pigeons) {
      if (p.fly > 0 || p.gone) continue;
      const a = rand(0, Math.PI * 2);
      p.vx = Math.cos(a) * rand(2, 4); p.vz = Math.sin(a) * rand(2, 4) + 2; p.vy = rand(3, 5);
      p.fly = forGood ? 99 : 7; // the ones only startled come back after a while
      p.gone = forGood;
      any = true;
    }
    if (any) {
      audio.flutter(terraceCenter);
      ctx.completeGoal('birds');
    }
  };
  const inTerrace = (x: number, z: number) => x > L.terrace.x0 && x < L.terrace.x1 && z > L.terrace.z0 && z < L.terrace.z1;
  const terraceCenter = { x: (L.terrace.x0 + L.terrace.x1) / 2, z: (L.terrace.z0 + L.terrace.z1) / 2 };
  let terraceGrumbleT = 0;

  // ---- The butcher and the chase -------------------------------------------------------
  const S = L.stall;
  // Out by the west end: crates and planters close the other one off.
  const EXIT_X = S.x0 - 0.7;
  const exitPath: [number, number][] = [[EXIT_X, L.butcher.z], [EXIT_X, S.z0 - 0.9]];
  const butcher = { x: L.butcher.x, z: L.butcher.z, heading: -Math.PI / 2, state: 'stall' as 'stall' | 'exit' | 'chase' | 'return', wp: 0, speed: 0, stuckT: 0 };
  let chase: null | { t: number; speed: number } = null;
  const endChase = (outcome: 'escaped' | 'caught' | 'dropped') => {
    if (!chase) return;
    chase = null;
    ctx.chaseEnded();
    butcher.state = 'return';
    butcher.wp = 0;
    if (outcome === 'escaped') {
      dog.carrying = null;
      boti.held = false; boti.eaten = true; boti.restockT = 20;
      hud.shout('NOM NOM!', 'good');
      ctx.burst(dog.x, dog.y + 0.5, dog.z, 0x7a2a22, 12, 1.5, 2, 0.6, 6);
      ctx.addBones(6);
      ctx.completeGoal('butcher');
      say('butcher', 'Gossa lladre!', 1.8, 'loud');
      ctx.humanSay('Millie! That was not ours!', 1.8);
    } else if (outcome === 'caught') {
      dog.carrying = null;
      boti.held = false; boti.onCounter = false; boti.restockT = 2;
      hud.shout('CAUGHT!', 'bad');
      say('butcher', 'Això és meu!', 1.8, 'loud');
      ctx.humanSay('Sorry, sorry!', 1.6);
    } else {
      hud.shout('DROPPED IT!', 'bad');
      say('butcher', 'Gràcies, eh!', 1.6);
      boti.held = false; boti.onCounter = false; boti.restockT = 2;
    }
  };
  const grab = () => {
    if (!ctx.chaseFree()) { say('butcher', 'Ara no, bonica.', 1.4, 'paper', 3); return false; }
    boti.onCounter = false; boti.held = true;
    dog.carrying = 'botifarra';
    chase = { t: 0, speed: 2.4 };
    butcher.state = 'exit'; butcher.wp = 0; butcher.stuckT = 0;
    hud.shout('BOTIFARRA!', 'loud');
    say('butcher', 'Ep! La meva botifarra!', 1.8, 'loud');
    hud.toast('Chase', 'The butcher wants it back: run down Carrer Major!', '#ff6b5a');
    ctx.humanSay('Millie, no!', 1.4, 'loud');
    audio.hey();
    return true;
  };

  // The district's open spaces: the square, the two alleys beside the market and Carrer Major.
  // Chasing between them goes through the alley mouths rather than through the market hall.
  type Area = 'square' | 'alleyW' | 'alleyE' | 'street' | 'out';
  const areaOf = (p: P): Area => {
    if (p.z < L.market.z0) return p.z >= L.square.z0 - 6 ? 'square' : 'out';
    if (p.z >= L.street.z0) return 'street';
    return p.x < 0 ? 'alleyW' : 'alleyE';
  };
  const ALLEY_X = L.alleyX;
  const routeTo = (from: P, to: P): P => {
    const a = areaOf(from), b = areaOf(to);
    if (a === b || a === 'out' || b === 'out') return to;
    const side = (p: P) => (p.x < 0 ? -1 : 1);
    if (a === 'square') return { x: side(to) * ALLEY_X, z: L.market.z0 - 1 };
    if (a === 'street') return { x: side(b === 'street' ? from : to) * ALLEY_X, z: L.street.z0 - 1 };
    // In an alley: out the far end toward Millie.
    return b === 'street' ? { x: side(from) * ALLEY_X, z: L.street.z0 + 1.5 } : { x: side(from) * ALLEY_X, z: L.market.z0 - 1.5 };
  };

  // Walk a person toward (tx, tz) at `speed`, sliding around buildings.
  const stepToward = (p: { x: number; z: number; heading: number; stuckT: number }, tx: number, tz: number, speed: number, dt: number) => {
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return 0;
    const step = Math.min(d, speed * dt);
    let ux = dx / d, uz = dz / d;
    // Stuck on a corner: sidestep for a moment.
    if (p.stuckT > 0.4) { const s = Math.sin(p.stuckT * 3) > 0 ? 1 : -1; [ux, uz] = [ux * 0.4 - uz * s, uz * 0.4 + ux * s]; }
    const x0 = p.x, z0 = p.z;
    p.x += ux * step; p.z += uz * step;
    ctx.collide(p, 0.3, Y);
    const moved = Math.hypot(p.x - x0, p.z - z0);
    p.stuckT = moved < step * 0.3 ? p.stuckT + dt : Math.max(0, p.stuckT - dt * 2);
    if (p.stuckT > 1.4) p.stuckT = 0;
    p.heading = angLerp(p.heading, Math.atan2(uz, ux), Math.min(1, dt * 10));
    return moved / Math.max(dt, 1e-4);
  };

  // ---- Fetch ---------------------------------------------------------------------------
  const throwFrisbee = () => {
    const pp = L.pipica;
    let tx = 0, tz = 0;
    for (let k = 0; k < 20; k++) {
      tx = rand(pp.x0 + 1.5, pp.x1 - 1.5); tz = rand(pp.z0 + 1.5, pp.z1 - 1.5);
      const at = { x: tx, z: tz };
      ctx.collide(at, 0.3, Y); // not in the agility gear, where Millie cannot get it
      if (Math.hypot(at.x - tx, at.z - tz) < 0.01 && Math.hypot(tx - L.regular.x, tz - L.regular.z) > 4) break;
    }
    fris.inHand = false;
    fris.flight = { t: 0, dur: 1.1, x0: L.regular.x + 0.4, z0: L.regular.z, x1: tx, z1: tz };
    audio.whoosh(1.2);
  };

  const castellers = createCastellers({
    addObject: add,
    groundY: Y,
    hud,
    audio,
    feel: ctx.feel,
    dog,
    humanSay: ctx.humanSay,
    addBones: ctx.addBones,
    completeGoal: ctx.completeGoal,
    onDone: ctx.onDone,
    burst: ctx.burst,
    pos: L.castellers,
  });

  // Animated water-spray droplets arcing from the central fountain's brass nozzle.
  const SPRAY_N = 40;
  const sprayPos = new Float32Array(SPRAY_N * 3);
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const spray = add(new THREE.Points(
    sprayGeo,
    new THREE.PointsMaterial({ map: dropTexture(), color: 0xe6f6ff, size: 0.11, sizeAttenuation: true, transparent: true, opacity: 0.78, depthWrite: false }),
  ));
  const fx = PLAZA.fountain.x, fz = PLAZA.fountain.z;
  const updateSpray = (time: number) => {
    for (let i = 0; i < SPRAY_N; i++) {
      const u = (time * 0.85 + i / SPRAY_N) % 1;
      const a = (i * 2.39996) + Math.floor(time * 0.85 + i / SPRAY_N) * 0.7;
      const rad = 0.06 + u * 1.15;
      const py = Y + 2.82 + u * 1.15 - u * u * 3.4;
      sprayPos[i * 3] = fx + Math.cos(a) * rad;
      sprayPos[i * 3 + 1] = Math.max(Y + 0.54, py);
      sprayPos[i * 3 + 2] = fz + Math.sin(a) * rad;
    }
    sprayGeo.attributes.position.needsUpdate = true;
    void spray;
  };
  updateSpray(0);

  // ---- Per-frame ---------------------------------------------------------------------
  let clock = 0;
  let regularPose: 'stand' | 'walk' = 'stand';
  const update = (dt: number, time: number) => {
    clock += dt;
    for (const k in saidT) saidT[k] -= dt;
    const near = dist(dog, L.center) < VIEW || chase !== null;
    for (const o of all) o.visible = near;
    castellers.update(dt, time, near);
    if (!near) return;
    updateSpray(time);

    // People idling.
    vendor.animate(time, { speed: 0, pose: 'stand' });
    grandpa.animate(time, { speed: 0, pose: 'sit' });
    waiter.animate(time, { speed: 0, pose: 'stand' });
    florist.animate(time + 2, { speed: 0, pose: 'stand' });
    fountainLocals.forEach((p, idx) => p.animate(time + idx, { speed: 0, pose: 'sit' }));
    regular.animate(time, { speed: 0, pose: regularPose });
    regularPose = 'stand';
    if (dist(dog, L.florist) < 3.6) say('florist', 'Flors i fruita fresca!', 1.8, 'paper', 14);

    // Newspaper.
    if (paper.held) hold(paperM, [0.05, -0.03, 0]);
    else { paperM.position.set(paper.x, Y, paper.z); paperM.rotation.set(0, 0, 0); }
    paperM.visible = near && !quests.paper;
    if (!quests.paper) {
      if (dist(dog, K) < 4 && !paper.held) say('vendor', 'El diari per a l\'avi del banc!', 2, 'paper', 9);
      if (paper.held && dist(dog, L.grandpa) < 12) say('grandpa', 'Aquí, bonica! El meu diari!', 2.2, 'paper', 6);
      else if (dist(dog, L.grandpa) < 6 && !paper.held) say('grandpa', 'On és el meu diari?', 1.8, 'paper', 10);
    }

    // Terrace pigeons.
    for (const p of pigeons) {
      if (p.fly > 0) {
        p.fly -= dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.vy -= 0.6 * dt;
        p.b.wings.forEach((w, k) => { w.rotation.x = Math.sin(time * 28 + k * Math.PI) * 0.9; });
        p.b.group.rotation.y = -Math.atan2(p.vz, p.vx);
        if (p.y > Y + 40) { if (p.gone) p.fly = 0; p.b.group.visible = false; }
      } else if (!p.gone) {
        p.x = p.hx; p.z = p.hz; p.y = p.hy + Math.abs(Math.sin(time * 3 + p.hx)) * 0.03;
        p.b.group.visible = true;
        p.b.wings.forEach((w) => { w.rotation.x = 0; });
        if (Math.random() < dt * 0.4) p.b.group.rotation.y = rand(0, 6.28);
      }
      p.b.group.position.set(p.x, p.y, p.z);
      if (p.gone && p.fly <= 0) p.b.group.visible = false;
      else if (p.fly > 0 && p.y > Y + 40) p.b.group.visible = false;
    }
    if (!quests.terrace) {
      const sp = Math.hypot(dog.vx, dog.vz);
      if (inTerrace(dog.x, dog.z) && sp > 3.2 && pigeons.some((p) => p.fly <= 0)) {
        scare(false);
        say('waiter', 'Ep! Compte amb les cadires!', 1.8, 'loud');
        terraceGrumbleT = 3;
      } else if (dist(dog, terraceCenter) < 9 && pigeons.some((p) => p.fly <= 0)) {
        say('waiter', 'Aquests coloms... Fora d\'aquí!', 2, 'paper', 12);
      }
    }
    if (terraceGrumbleT > 0) terraceGrumbleT -= dt;

    // Fetch in the second pipicà.
    const inPip = inPipica(dog.x, dog.z);
    if (fris.flight) {
      const f = fris.flight;
      f.t += dt;
      const k = Math.min(1, f.t / f.dur);
      fris.x = f.x0 + (f.x1 - f.x0) * k; fris.z = f.z0 + (f.z1 - f.z0) * k;
      fris.y = Y + 1.0 + Math.sin(Math.PI * k) * 1.6 - k * 0.95;
      frisM.rotation.y += dt * 18;
      if (k >= 1) { fris.flight = null; fris.y = Y + 0.03; }
    } else if (fris.held) {
      hold(frisM, [0.05, -0.01, 0]);
      fris.x = frisM.position.x; fris.y = frisM.position.y; fris.z = frisM.position.z;
      if (!inPip || !ctx.offLeash()) { // took it out of the park: the regular gets it back
        fris.held = false; dog.carrying = null; fris.inHand = true;
        say('regular', 'Ei, el meu frisbi!', 1.6);
      }
    } else if (fris.inHand) {
      fris.x = L.regular.x + 0.35; fris.z = L.regular.z - 0.2; fris.y = Y + 1.0;
      if (inPip && ctx.offLeash()) {
        fris.throwT -= dt;
        if (fris.throwT <= 0) {
          if (fris.count === 0) say('regular', 'Vols jugar? Agafa!', 1.6, 'paper', 20);
          throwFrisbee();
        }
      } else fris.throwT = 0.8;
    }
    if (!fris.held) {
      frisM.position.set(fris.x, fris.y, fris.z);
      if (!fris.flight) frisM.rotation.set(0, 0, 0);
    }

    // The butcher.
    if (boti.restockT > 0 && butcher.state === 'stall') {
      boti.restockT -= dt;
      if (boti.restockT <= 0) { boti.onCounter = true; boti.eaten = false; }
    }
    if (chase) {
      chase.t += dt;
      chase.speed = Math.min(3.6, 2.2 + chase.t * 0.3); // a touch faster than the human can drag along
      if (butcher.state === 'exit') {
        const [tx, tz] = exitPath[butcher.wp];
        butcher.speed = stepToward(butcher, tx, tz, chase.speed, dt);
        if (Math.hypot(tx - butcher.x, tz - butcher.z) < 0.3) { butcher.wp++; if (butcher.wp >= exitPath.length) butcher.state = 'chase'; }
        if (chase.t > 25) endChase('escaped');
      } else if (butcher.state === 'chase') {
        const goal = boti.held ? dog : { x: boti.x, z: boti.z };
        const target = routeTo(butcher, goal);
        butcher.speed = stepToward(butcher, target.x, target.z, chase.speed, dt);
        if (boti.held) {
          const d = dist(butcher, dog);
          if (d < 0.9) endChase('caught');
          else if (d > 20) { hud.shout('LOST HIM!', 'good'); endChase('escaped'); }
          else if (chase.t > 25) { hud.shout('HE GAVE UP!', 'good'); endChase('escaped'); }
          else if (Math.random() < dt * 0.4) say('butcher', Math.random() < 0.5 ? 'Atura\'t, gossa!' : 'La botifarra!', 1.2, 'loud');
        } else if (dist(butcher, boti) < 0.6) endChase('dropped');
      }
    } else if (butcher.state === 'return') {
      // Back round the front of the counter, along it, then in behind it to his spot.
      const front = { x: EXIT_X, z: S.z0 - 1.2 };
      const path: P[] = [front, { x: EXIT_X, z: L.butcher.z }, { x: L.butcher.x, z: L.butcher.z }];
      let tgt = path[Math.min(butcher.wp, path.length - 1)];
      if (butcher.wp === 0) {
        tgt = routeTo(butcher, front);
        // Beside or behind the stall's east end: step out in front of it first.
        if (butcher.z > S.z0 - 1.0 && butcher.x > S.x0 - 0.4) tgt = { x: butcher.x, z: front.z };
      }
      butcher.speed = stepToward(butcher, tgt.x, tgt.z, 1.6, dt);
      const atWp = Math.hypot(path[butcher.wp].x - butcher.x, path[butcher.wp].z - butcher.z) < 0.35;
      if (atWp) {
        butcher.wp++;
        if (butcher.wp >= path.length) { butcher.state = 'stall'; butcher.heading = -Math.PI / 2; butcher.speed = 0; }
      }
    } else butcher.speed = 0;
    butcherM.group.position.set(butcher.x, Y, butcher.z);
    butcherM.group.rotation.y = -butcher.heading;
    butcherM.animate(time + 3, { speed: butcher.speed, pose: butcher.speed > 0.2 ? 'walk' : 'stand' });
    if (butcher.state === 'stall' && dist(dog, L.grab) < 3 && boti.onCounter) say('butcher', 'Botifarra fresca!', 1.6, 'paper', 12);

    // The botifarra itself.
    if (boti.held) hold(botiM, [0.03, -0.01, 0], [0, Math.PI / 2, 0]);
    else if (boti.onCounter) { botiM.position.set(counterPos.x, Y + 1.06, counterPos.z); botiM.rotation.set(0, 0, 0); }
    else if (chase) { botiM.position.set(boti.x, Y + 0.05, boti.z); botiM.rotation.set(0, 0, 0); }
    botiM.visible = near && (boti.held || boti.onCounter || chase !== null);
  };

  /** G with nothing in her mouth: a plaza thing to pick up? */
  const pickup = () => {
    if (dog.carrying) return false;
    if (!quests.paper && !paper.held && dist(dog, paper) < 1.0) {
      paper.held = true; dog.carrying = 'paper'; audio.pickup();
      hud.banner('Take the newspaper to the grandpa on the bench', 'news');
      return true;
    }
    if (!fris.held && !fris.inHand && !fris.flight && dist(dog, fris) < 1.0) {
      fris.held = true; dog.carrying = 'frisbee'; audio.pickup();
      return true;
    }
    if (boti.onCounter && dist(dog, L.grab) < 1.4) return grab();
    return false;
  };

  /** G with a plaza thing in her mouth: drop it (maybe where it's wanted). */
  const drop = (fx: number, fz: number) => {
    const c = dog.carrying;
    if (!isPlazaItem(c)) return false;
    dog.carrying = null;
    audio.click();
    if (c === 'paper') {
      paper.held = false; paper.x = fx; paper.z = fz;
      if (Math.hypot(fx - L.grandpa.x, fz - L.grandpa.z) < 2.6) {
        say('grandpa', 'Moltes gràcies, bonica!', 2.2, 'win');
        finish('paper', 'PAPER DELIVERED', 4);
      }
    } else if (c === 'frisbee') {
      fris.held = false; fris.x = fx; fris.z = fz; fris.y = Y + 0.03;
      if (Math.hypot(fx - L.regular.x, fz - L.regular.z) < 2.4) {
        fris.inHand = true; fris.count++; fris.throwT = 1.2;
        if (fris.count >= 3 && !quests.fetch) { say('regular', 'Quina campiona!', 2, 'win'); finish('fetch', 'GOOD FETCH', 4); }
        else { say('regular', fris.count > 3 ? 'Una altra!' : 'Bona gossa!', 1.2, 'win'); if (quests.fetch) ctx.addBones(1); }
      }
    } else {
      boti.held = false; boti.x = fx; boti.z = fz;
    }
    return true;
  };

  /** E: barking at Castellers or at the terrace pigeons from outside the tables. */
  const bark = () => {
    castellers.bark();
    if (quests.terrace) return;
    if (dist(dog, terraceCenter) > 8 || !pigeons.some((p) => p.fly <= 0 && !p.gone)) return;
    if (inTerrace(dog.x, dog.z)) {
      scare(false);
      say('waiter', 'Des de fora, si us plau!', 1.8, 'loud');
      return;
    }
    scare(true);
    say('waiter', 'Gràcies! Un cafè a la teva salut!', 2.2, 'win');
    finish('terrace', 'TERRACE CLEARED', 4);
  };

  /** What G would do near here, for the prompt pills. */
  const prompt = (): string | null => {
    if (dog.carrying) return null;
    if (!quests.paper && !paper.held && dist(dog, paper) < 1.0) return 'Pick up the newspaper';
    if (!fris.held && !fris.inHand && !fris.flight && dist(dog, fris) < 1.0) return 'Pick up the frisbee';
    if (boti.onCounter && ctx.chaseFree() && dist(dog, L.grab) < 1.4) return 'Snatch the botifarra';
    return null;
  };

  /** R: put the props back (quests stay done). */
  const reset = () => {
    if (chase) { chase = null; ctx.chaseEnded(); }
    butcher.x = L.butcher.x; butcher.z = L.butcher.z; butcher.state = 'stall'; butcher.heading = -Math.PI / 2;
    boti.held = false; boti.onCounter = true; boti.restockT = 0;
    paper.held = false; paper.x = L.paper.x; paper.z = L.paper.z;
    fris.held = false; fris.flight = null; fris.inHand = true; fris.throwT = 0.8;
    castellers.reset();
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('plaza:paper')) {
      quests.paper = true;
      paper.held = false;
      paperM.visible = false;
    }
    if (doneKeys.has('plaza:terrace')) {
      quests.terrace = true;
      for (const p of pigeons) { p.gone = true; p.fly = 0; p.b.group.visible = false; }
    }
    if (doneKeys.has('plaza:fetch')) {
      quests.fetch = true;
      fris.count = Math.max(fris.count, 3);
    }
    castellers.restore(doneKeys);
    done = Number(quests.paper) + Number(quests.terrace) + Number(quests.fetch);
  };

  return {
    update, pickup, drop, bark, prompt,
    barkPrompt: () => castellers.prompt(),
    reset, restore,
    chasing: () => chase !== null,
    quests: () => ({ ...quests, castellers: castellers.state.crownedOnce }),
    bubbles: () => [
      { id: 'vendor', x: vendor.group.position.x, y: Y + 2.1, z: vendor.group.position.z },
      { id: 'grandpa', x: L.grandpa.x, y: Y + 1.6, z: L.grandpa.z },
      { id: 'waiter', x: L.waiter.x, y: Y + 2.1, z: L.waiter.z },
      { id: 'florist', x: L.florist.x, y: Y + 2.1, z: L.florist.z },
      { id: 'regular', x: L.regular.x, y: Y + 2.1, z: L.regular.z },
      { id: 'butcher', x: butcher.x, y: Y + 2.2, z: butcher.z },
      { id: 'casteller', x: castellers.anchor.x, y: Y + 2.0, z: castellers.anchor.z },
    ],
    /** For tests. */
    debug: { butcher, boti, fris, paper, pigeons, castellers },
  };
}

export type PlazaLife = ReturnType<typeof createPlazaLife>;
