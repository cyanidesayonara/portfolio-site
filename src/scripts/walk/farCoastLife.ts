/*
  The coast past the port out to Les Tres Xemeneies at runtime (farCoastLogic.ts):
  - Jetty & second basin: a rower who lost their cap on Pontoon 2, and a dog walker (Lluna).
  - Platja de la Mora: a dog owner and Kiko hunting for his buried ball in the sand, a dog
    walker (Toby), a jogger, a bench sitter, and a beach volleyball pair by the net.
  - Les Tres Xemeneies: a sound recordist in the turbine hall listening for echoes in the
    hall and the towers' open slots.
*/
import * as THREE from 'three';
import { collapseRig } from './bake';
import { EchoState, FAR_QUESTS, inXemSlot } from './farCoastLogic';
import { DigSpotsState } from './quietLogic';
import { inXemHall } from './xemeneiesGeom';
import { makeDog, makePerson, M, box, cyl, sphere, shadowed, placeInMouth, type DogLook, type MouthPose } from './models';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { TelegraphPool } from './telegraph';

export type FarCoastItem = 'fcCap';
export const isFarCoastItem = (c: string | null): c is FarCoastItem => c === 'fcCap';

type P = { x: number; z: number };
type Path = [number, number][];

export interface FarCoastCtx {
  scene: THREE.Scene;
  hud: Hud;
  audio: WalkAudio;
  telegraphs: TelegraphPool;
  dog: { x: number; y: number; z: number; vx: number; vz: number; heading: number; carrying: string | null; digging: boolean; onGround: boolean; mouth?: MouthPose };
  human: { x: number; z: number };
  floor: (x: number, z: number, y?: number) => number;
  collide: (p: P, r: number, feetY: number) => void;
  addBones: (n: number, why?: string) => void;
  completeGoal: (id: string) => void;
  bumpGoal: (id: string, n: number) => void;
  onDone?: (key: string) => void;
  onFriend: (name: string) => void;
  burst: (x: number, y: number, z: number, color: number, n?: number, spd?: number, up?: number, life?: number, g?: number) => void;
}

const VIEW = 58;
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const angLerp = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
const pickOne = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

interface Pather { x: number; z: number; heading: number; path: Path; i: number; dir: number; speed: number; pause: number }
function walkPath(w: Pather, dt: number, speed: number) {
  const [tx, tz] = w.path[w.i];
  const dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
  if (w.pause > 0) { w.pause -= dt; return 0; }
  if (d < 0.3) {
    w.i += w.dir;
    if (w.i >= w.path.length || w.i < 0) { w.dir = -w.dir; w.i = clamp(w.i + w.dir * 2, 0, w.path.length - 1); }
    return 0;
  }
  if (speed <= 0) return 0;
  const step = Math.min(d, speed * dt);
  w.x += (dx / d) * step; w.z += (dz / d) * step;
  w.heading = angLerp(w.heading, Math.atan2(dz, dx), Math.min(1, dt * 6));
  return speed;
}

const handOf = (x: number, z: number, h: number) => ({ x: x + 0.3 * Math.cos(h) + 0.25 * Math.sin(h), z: z + 0.3 * Math.sin(h) - 0.25 * Math.cos(h) });
const collarAt = new THREE.Vector3();

/** A blue-and-white rowing club cap. */
function makeCap() {
  const g = new THREE.Group();
  const crown = cyl(0.11, 0.13, 0.1, M(0x1d5f86, 0.8), 12);
  crown.position.y = 0.05;
  const band = cyl(0.125, 0.132, 0.025, M(0xf4f1ea, 0.8), 12);
  band.position.y = 0.025;
  const peak = box(0.15, 0.018, 0.12, M(0x1d5f86, 0.8));
  peak.position.set(0, 0.012, 0.12);
  g.add(crown, band, peak);
  shadowed(g);
  collapseRig(g);
  return g;
}

/** A dug sand patch for Kiko's buried ball. */
function makeHole() {
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 14), new THREE.MeshStandardMaterial({ color: 0x9c7f4e, roughness: 1 }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

export function createFarCoastLife(ctx: FarCoastCtx) {
  const Q = FAR_QUESTS;
  const { scene, hud, audio, dog, human } = ctx;
  const Y = (p: P) => ctx.floor(p.x, p.z, 2);
  const near = (p: P, r = VIEW) => dist(dog, p) < r;
  const bubbles: { id: string; x: number; y: number; z: number }[] = [];

  const person = (look: Parameters<typeof makePerson>[0], at: P, heading: number) => {
    const m = makePerson(look);
    m.group.position.set(at.x, Y(at), at.z);
    m.group.rotation.y = -heading;
    scene.add(collapseRig(m.group));
    return m;
  };
  const hold = (obj: THREE.Object3D, off: readonly [number, number, number] = [0.04, -0.04, 0]) => {
    if (dog.mouth) placeInMouth(obj, dog.mouth, off);
    else { obj.position.set(dog.x + Math.cos(dog.heading) * 0.55, dog.y + 0.55, dog.z + Math.sin(dog.heading) * 0.55); obj.rotation.set(0, -dog.heading, 0); }
  };

  const quests = { cap: false, dig: false, echo: false };
  let doneCount = 0;
  let hallVisited = false;
  let barkPending = false;
  const finishQuest = (k: keyof typeof quests, msg: string, reward: number) => {
    if (quests[k]) return;
    quests[k] = true;
    doneCount++;
    ctx.onDone?.(`farcoast:${k}`);
    ctx.addBones(reward, msg);
    ctx.bumpGoal('farcoast_quests', doneCount);
  };

  const saidT: Record<string, number> = {};
  const say = (id: string, text: string, ttl = 2, tone: 'paper' | 'win' | 'loud' = 'paper', every = 0) => {
    if (every && (saidT[id] ?? 0) > 0) return;
    saidT[id] = every;
    hud.say(id, text, ttl, tone);
  };

  // ---- Quest 1: Rower on the jetty and their cap on Pontoon 2 ----
  const rower = person({ top: 0x1d5f86, trousers: 0x2a2f3d, hair: 0x5b3a29, hairStyle: 'short', prop: 'none', shorts: true }, Q.rower, 0);
  const capM = makeCap();
  scene.add(capM);
  const cap: P & { held: boolean } = { x: Q.cap.x, z: Q.cap.z, held: false };

  // ---- Quest 2: Dog owner & Kiko on Platja de la Mora, buried ball in the sand ----
  const owner = person({ top: 0x5f7a5a, trousers: 0x40455c, hair: 0x6b4026, hairStyle: 'ponytail', prop: 'none' }, Q.owner, -Math.PI / 2);
  owner.group.position.y += 0.02;
  const kikoM = makeDog({ breed: 'lab', fur: 0xd9b066, dark: 0xb08642, muzzle: 0xe6c88a, paws: 0xe6c88a, collar: 0xffb020, scale: 1.02 });
  scene.add(collapseRig(kikoM.group));
  kikoM.group.position.set(Q.kiko.x, Y(Q.kiko), Q.kiko.z);
  kikoM.group.rotation.y = Math.PI / 2;
  let kikoMet = false;
  let kikoJump = 0;
  const dig = new DigSpotsState(Q.digSpots);
  const holes = Q.digSpots.map((s) => {
    const h = makeHole();
    h.position.set(s.x, Y(s) + 0.018, s.z);
    h.visible = false;
    scene.add(h);
    return h;
  });
  const buriedBall = sphere(0.11, M(0xd8e03a, 0.7), 10, 8);
  buriedBall.visible = false;
  scene.add(buriedBall);

  // ---- Quest 3: Sound recordist in Les Tres Xemeneies turbine hall ----
  const recordist = person({ top: 0x3a404c, trousers: 0x2a2f3d, hair: 0x2a1d14, hairStyle: 'bun', prop: 'none' }, Q.recordist, Math.PI / 4);
  const echo = new EchoState();

  // ---- Ambient life: two dog walkers (Lluna on jetty, Toby on promenade), jogger, bench sitter, volleyball pair ----
  const DOG_DEFS: { id: string; name: string; look: DogLook; path: Path; top: number }[] = [
    { id: 'fcdw0', name: 'Lluna', look: { breed: 'fluffy', fur: 0xe8e4dc, dark: 0xc9c3b6, muzzle: 0xf4f1ea, paws: 0xf4f1ea, collar: 0x1fc9b7, scale: 0.78 }, path: Q.dogPaths.lluna, top: 0x3d73c7 },
    { id: 'fcdw1', name: 'Toby', look: { breed: 'terrier', fur: 0xc8884a, dark: 0x7c4e24, muzzle: 0xe3c296, paws: 0xe3c296, collar: 0xff6b5a, scale: 0.76 }, path: Q.dogPaths.toby, top: 0xe5487a },
  ];
  const dogWalkers = DOG_DEFS.map((def, k) => {
    const p = person({ top: def.top, trousers: 0x40455c, hair: k ? 0x6b4026 : 0x2a1d14, hairStyle: k ? 'short' : 'long', prop: 'none', leash: true }, { x: def.path[0][0], z: def.path[0][1] }, 0);
    const d = makeDog(def.look);
    scene.add(collapseRig(d.group));
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3)), new THREE.LineBasicMaterial({ color: def.look.collar }));
    line.frustumCulled = false;
    scene.add(line);
    const [x, z] = def.path[1];
    return {
      ...def, p, d, line, seed: k * 3.1 + 1.2,
      w: { x, z, heading: 0, path: def.path, i: 2, dir: 1, speed: 1.0, pause: 0 } as Pather,
      dx: x + 0.8, dz: z, dh: 0, dsp: 0, met: false, saidT: 0, barkT: -1, sniffT: 0,
    };
  });

  const jogger = {
    p: person({ shorts: true, top: 0xffb020, trousers: 0x2a2f3d, hair: 0x3b2a1d, hairStyle: 'ponytail', shoes: 0xf4f1ea, prop: 'none' }, { x: Q.joggerPath[0][0], z: Q.joggerPath[0][1] }, 0),
    saidT: 0,
    w: { x: Q.joggerPath[0][0], z: Q.joggerPath[0][1], heading: 0, path: Q.joggerPath, i: 1, dir: 1, speed: 2.8, pause: 0 } as Pather,
  };

  const bencher = {
    p: person({ top: 0x6b7f9e, trousers: 0x3a3f4a, hair: 0xb0b0b0, hairStyle: 'short', prop: 'coffee' }, Q.bencher, -Math.PI / 2),
    saidT: 0, look: 0,
  };
  bencher.p.group.position.y += 0.02;

  const volley = (() => {
    const [a, b] = Q.volley;
    const players = [a, b].map((pos, k) => person({ swim: true, top: k ? 0x1fc9b7 : 0xe5487a, trousers: k ? 0x2a5aa8 : 0xffb020, hair: k ? 0x6b4026 : 0x2a1d14, hairStyle: k ? 'short' : 'ponytail', prop: 'none' }, pos, k ? Math.PI : 0));
    const ball = sphere(0.11, M(0xf4f1ea, 0.5), 10, 8);
    scene.add(ball);
    return { a, b, players, ball, t: 0, from: 0, paused: 0, saidT: 0 };
  })();

  const update = (dt: number, time: number, sky: 'day' | 'sunset' | 'rain' | 'night' = 'day') => {
    for (const k in saidT) saidT[k] -= dt;
    bubbles.length = 0;
    const beachOut = sky === 'day' || sky === 'sunset', streetOut = sky !== 'rain';

    // Landmark goal: walk inside Les Tres Xemeneies turbine hall.
    if (!hallVisited && inXemHall(dog.x, dog.z)) {
      hallVisited = true;
      ctx.onDone?.('farcoast:hall');
      ctx.addBones(4, 'TURBINE HALL EXPLORED');
      ctx.completeGoal('farcoast_chimneys');
    }

    // ---- Quest 1: Rower & cap ----
    const rowerVis = near(Q.rower);
    rower.group.visible = rowerVis;
    if (rowerVis) {
      rower.animate(time, { speed: 0, pose: 'stand' });
      if (!quests.cap && !cap.held && dist(dog, Q.rower) < 5) say('fcRower', 'El vent m’ha volat la gorra cap al pantalà del varador!', 2.6, 'paper', 10);
      bubbles.push({ id: 'fcRower', x: Q.rower.x, y: Y(Q.rower) + 2.1, z: Q.rower.z });
    }
    const capVis = cap.held || near(cap);
    capM.visible = capVis && !quests.cap;
    if (cap.held) {
      hold(capM, [0.04, -0.04, 0]);
    } else if (capVis) {
      capM.position.set(cap.x, Y(cap) + 0.01, cap.z);
      capM.rotation.set(0, 0.4, 0);
    }

    // ---- Quest 2: Dog owner, Kiko & buried ball ----
    const digVis = near(Q.owner, 65);
    owner.group.visible = kikoM.group.visible = digVis;
    holes.forEach((h, i) => { h.visible = digVis && dig.dug[i]; });
    buriedBall.visible = digVis && quests.dig;
    if (digVis) {
      owner.animate(time + 0.7, { speed: 0, pose: 'sit' });
      if (kikoJump > 0) kikoJump = Math.max(0, kikoJump - dt);
      const kd = dist(dog, Q.kiko);
      if (!kikoMet && kd < 1.5) { kikoMet = true; ctx.onFriend('Kiko'); }
      const kikoHeading = kd < 7 ? Math.atan2(dog.z - Q.kiko.z, dog.x - Q.kiko.x) : -Math.PI / 2;
      kikoM.group.rotation.y = angLerp(kikoM.group.rotation.y, -kikoHeading, Math.min(1, dt * 5));
      kikoM.group.position.y = Y(Q.kiko) + Math.sin(kikoJump * Math.PI * 3) * 0.25 * Math.min(1, kikoJump);
      kikoM.animate(time, { speed: 0, wag: kd < 6 || quests.dig ? 1 : 0.45, barkT: kikoJump > 0.6 ? 0.3 : 0 });
      if (quests.dig) buriedBall.position.set(Q.kiko.x - 0.45, Y(Q.kiko) + 0.11, Q.kiko.z - 0.2);
      if (!quests.dig) {
        if (dist(dog, Q.owner) < 5.5) say('fcOwner', dig.count ? 'Ja quasi la tenim! Segueix cavant a la sorra!' : 'En Kiko ha enterrat la pilota a la sorra i no la troba!', 2.6, 'paper', 10);
        if (dist(dog, Q.digSpots[1]) < 14) {
          Q.digSpots.forEach((s, i) => { if (!dig.dug[i]) ctx.telegraphs.ring(s.x, Y(s) + 0.04, s.z, 0.6, 0.6 + 0.4 * Math.sin(time * 4 + i), 0xffc93c); });
        }
        if (dog.digging && dog.onGround) {
          const i = dig.dig(dog.x, dog.z);
          if (i >= 0) {
            const s = Q.digSpots[i];
            holes[i].visible = true;
            audio.dig();
            ctx.burst(s.x, Y(s) + 0.1, s.z, 0xcdb586, 14, 2, 2.6);
            if (dig.done) {
              kikoJump = 1.6;
              audio.smallBark(1.0, Q.kiko);
              audio.chime();
              say('fcOwner', 'L’has trobada! Mira que content està en Kiko!', 2.6, 'win');
              finishQuest('dig', 'BURIED BALL FOUND', 4);
            } else {
              say('fcOwner', 'Aquí no, prova una mica més enllà!', 1.8, 'paper');
            }
          }
        }
      }
      bubbles.push({ id: 'fcOwner', x: Q.owner.x, y: Y(Q.owner) + 1.6, z: Q.owner.z });
    }

    // ---- Quest 3: Recordist in Les Tres Xemeneies ----
    const recVis = near(Q.recordist, 70);
    recordist.group.visible = recVis;
    if (recVis) {
      recordist.animate(time + 0.3, { speed: 0, pose: 'stand' });
      if (!quests.echo && dist(dog, Q.recordist) < 6) {
        const line = echo.hall ? 'Ara prova de bordar dins d’una de les torres!' : echo.slot ? 'Ara borda aquí dins la sala de turbines!' : 'Gravo l’eco de les Tres Xemeneies! Borda aquí i dins d’una torre!';
        say('fcRec', line, 2.8, 'paper', 10);
      }
      bubbles.push({ id: 'fcRec', x: Q.recordist.x, y: Y(Q.recordist) + 2.1, z: Q.recordist.z });
    }

    // ---- Ambient dog walkers (Lluna & Toby) ----
    for (const dw of dogWalkers) {
      const vis = near(dw.w);
      dw.p.group.visible = dw.d.group.visible = dw.line.visible = vis;
      if (dw.saidT > 0) dw.saidT -= dt;
      const md = Math.hypot(dog.x - dw.dx, dog.z - dw.dz);
      const curious = md < 5.5;
      if (curious) dw.sniffT += dt; else dw.sniffT = Math.max(0, dw.sniffT - dt);
      const chatting = curious && dw.sniffT < 7 && md < 4;
      const sp = walkPath(dw.w, dt, chatting ? 0 : dw.w.speed);
      for (const p of [dog, human]) {
        const ox = dw.w.x - p.x, oz = dw.w.z - p.z, od = Math.hypot(ox, oz);
        if (od < 1.0 && od > 1e-3) { dw.w.x += (ox / od) * dt * 1.8; dw.w.z += (oz / od) * dt * 1.8; }
      }
      if (chatting && dw.saidT <= 0 && md < 3.5) {
        say(dw.id, pickOne([`${dw.name}, quieta!`, `Hola! Es diu ${dw.name}.`, 'Ui, quina energia!']), 1.8);
        dw.saidT = 7;
      }
      const hand = handOf(dw.w.x, dw.w.z, dw.w.heading);
      let tx: number, tz: number;
      if (curious && dw.sniffT < 8) {
        const ax = dw.dx - dog.x, az = dw.dz - dog.z, ad = Math.hypot(ax, az) || 1;
        tx = dog.x + (ax / ad) * 0.75; tz = dog.z + (az / ad) * 0.75;
      } else {
        const lat = Math.sin(time * 0.6 + dw.seed) * 0.85;
        tx = dw.w.x + Math.cos(dw.w.heading) * 1.3 - Math.sin(dw.w.heading) * lat;
        tz = dw.w.z + Math.sin(dw.w.heading) * 1.3 + Math.cos(dw.w.heading) * lat;
      }
      const ddx = tx - dw.dx, ddz = tz - dw.dz, dd = Math.hypot(ddx, ddz);
      const want = dd > 0.25 ? Math.min(3, dd * 1.6) : 0;
      dw.dsp += (want - dw.dsp) * Math.min(1, dt * 5);
      if (dd > 1e-3) { dw.dx += (ddx / dd) * dw.dsp * dt; dw.dz += (ddz / dd) * dw.dsp * dt; }
      const lx = dw.dx - hand.x, lz = dw.dz - hand.z, ld = Math.hypot(lx, lz);
      if (ld > 2.3) { dw.dx = hand.x + (lx / ld) * 2.3; dw.dz = hand.z + (lz / ld) * 2.3; }
      const dp = { x: dw.dx, z: dw.dz };
      ctx.collide(dp, 0.22, Y(dp));
      const mx = dp.x - dog.x, mz = dp.z - dog.z, mdd = Math.hypot(mx, mz);
      if (mdd < 0.55 && mdd > 1e-3) { dp.x = dog.x + (mx / mdd) * 0.55; dp.z = dog.z + (mz / mdd) * 0.55; }
      dw.dx = dp.x; dw.dz = dp.z;
      if (dw.dsp > 0.2) dw.dh = angLerp(dw.dh, Math.atan2(ddz, ddx), Math.min(1, dt * 8));
      else if (curious) dw.dh = angLerp(dw.dh, Math.atan2(dog.z - dw.dz, dog.x - dw.dx), Math.min(1, dt * 4));
      if (!dw.met && md < 1.3) { dw.met = true; ctx.onFriend(dw.name); }
      if (barkPending && md < 10 && dw.barkT < 0) dw.barkT = 0.35;
      if (dw.barkT >= 0) {
        dw.barkT -= dt;
        if (dw.barkT < 0) {
          if (vis) audio.smallBark(dw.look.scale, { x: dw.dx, z: dw.dz });
          say(`${dw.id}d`, pickOne(['Guau!', 'Bup bup!', 'Arf!']), 1, 'loud');
        }
      }
      if (vis) {
        const fy = Y(dw.w);
        dw.p.group.position.set(dw.w.x, fy, dw.w.z);
        dw.p.group.rotation.y = -dw.w.heading;
        dw.p.animate(time + dw.seed, { speed: sp, pose: 'walk' });
        const dfy = Y({ x: dw.dx, z: dw.dz });
        dw.d.group.position.set(dw.dx, dfy, dw.dz);
        dw.d.group.rotation.y = -dw.dh;
        dw.d.animate(time, { speed: dw.dsp, wag: curious ? 1 : 0.5, barkT: Math.max(0, dw.barkT) });
        const arr = (dw.line.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
        const { x: cx, y: cy, z: cz } = dw.d.collarAnchor.getWorldPosition(collarAt);
        const hy = fy + 0.95;
        const slack = clamp(1 - Math.hypot(cx - hand.x, cz - hand.z) / 2.3, 0, 1) * 0.4;
        for (let s = 0; s < 8; s++) {
          const t = s / 7;
          arr[s * 3] = hand.x + (cx - hand.x) * t;
          const off = Math.hypot(cx - hand.x, cz - hand.z) * (1 - t);
          arr[s * 3 + 1] = Math.max(hy + (cy - hy) * t - Math.sin(t * Math.PI) * slack, cy + 0.02 * Math.min(1, off * 8) - Math.max(0, off - 0.45));
          arr[s * 3 + 2] = hand.z + (cz - hand.z) * t;
        }
        dw.line.geometry.attributes.position.needsUpdate = true;
        bubbles.push({ id: dw.id, x: dw.w.x, y: fy + 2.1, z: dw.w.z }, { id: `${dw.id}d`, x: dw.dx, y: dfy + 1.0, z: dw.dz });
      }
    }
    barkPending = false;

    // ---- Promenade jogger ----
    {
      const j = jogger;
      const vis = streetOut && near(j.w);
      j.p.group.visible = vis;
      if (j.saidT > 0) j.saidT -= dt;
      const sp = walkPath(j.w, dt, j.w.speed);
      if (vis && j.saidT <= 0 && dist(j.w, dog) < 2) { say('fcJog', pickOne(['Bon dia!', 'Perdó!', 'Compte, guapa!']), 1.2); j.saidT = 8; }
      if (vis) {
        const fy = Y(j.w);
        j.p.group.position.set(j.w.x, fy, j.w.z);
        j.p.group.rotation.y = -j.w.heading;
        j.p.animate(time * 1.25, { speed: sp * 1.2, pose: 'walk' });
        bubbles.push({ id: 'fcJog', x: j.w.x, y: fy + 2.1, z: j.w.z });
      }
    }

    // ---- Promenade bench sitter ----
    {
      const bs = bencher;
      const vis = streetOut && near(Q.bencher);
      bs.p.group.visible = vis;
      if (vis) {
        if (bs.saidT > 0) bs.saidT -= dt;
        bs.p.animate(time, { speed: 0, pose: 'sit', look: bs.look });
        const d = dist(dog, Q.bencher);
        const want = d < 7 ? clamp(angLerp(0, Math.atan2(dog.z - Q.bencher.z, dog.x - Q.bencher.x) + Math.PI / 2, 1), -1.1, 1.1) : 0;
        bs.look = angLerp(bs.look, -want, Math.min(1, dt * 3));
        if (d < 3.5 && bs.saidT <= 0) { say('fcBench', pickOne(['Hola, guapa!', 'Quina vista més maca!', 'Que bonica que ets!']), 1.8); bs.saidT = 14; }
        bubbles.push({ id: 'fcBench', x: Q.bencher.x, y: Y(Q.bencher) + 1.6, z: Q.bencher.z });
      }
    }

    // ---- Beach volleyball pair ----
    {
      const v = volley;
      const mid = { x: (v.a.x + v.b.x) / 2, z: v.a.z };
      const vis = beachOut && near(mid);
      v.players.forEach((p) => { p.group.visible = vis; });
      v.ball.visible = vis;
      if (v.saidT > 0) v.saidT -= dt;
      if (vis && dist(dog, mid) < 4.2 && v.paused <= 0) {
        v.paused = 3;
        if (v.saidT <= 0) { say('fcVol', pickOne(['Ep, gosseta!', 'Vigila la pilota!']), 1.6); v.saidT = 8; }
      }
      if (v.paused > 0) v.paused -= dt;
      const FLIGHT = 1.35;
      if (v.paused <= 0) {
        v.t += dt;
        if (v.t >= FLIGHT) {
          v.t -= FLIGHT; v.from = 1 - v.from;
          if (vis && dist(dog, mid) < 22) audio.pock();
        }
      }
      if (vis) {
        const src = v.from ? v.b : v.a, dst = v.from ? v.a : v.b;
        const t = v.paused > 0 ? 0 : v.t / FLIGHT;
        const y0 = Y(src) + 1.35;
        v.ball.position.set(src.x + (dst.x - src.x) * t, y0 + Math.sin(t * Math.PI) * 2.2, src.z + (dst.z - src.z) * t);
        v.players.forEach((p, k) => {
          p.animate(time + k, { speed: 0, pose: 'stand', busy: true });
          const mine = v.from === k ? 1 - t : t;
          const lift = v.paused > 0 ? 0 : Math.max(0, mine - 0.8) * 5;
          p.arms[0].rotation.set(0, 0, 0.5 + lift * 1.4);
          p.arms[1].rotation.set(0, 0, 0.5 + lift * 1.4);
        });
        bubbles.push({ id: 'fcVol', x: v.a.x, y: Y(v.a) + 2.1, z: v.a.z });
      }
    }
  };

  const pickup = () => {
    if (!quests.cap && !cap.held && dist(dog, cap) < 1.3) {
      cap.held = true;
      dog.carrying = 'fcCap';
      audio.pickup();
      hud.banner('Take the cap back to the rower on the jetty', 'news');
      return true;
    }
    return false;
  };

  const drop = (fx: number, fz: number) => {
    if (!isFarCoastItem(dog.carrying)) return false;
    cap.held = false;
    cap.x = fx;
    cap.z = fz;
    if (!quests.cap && dist({ x: fx, z: fz }, Q.rower) < 3.4) {
      cap.x = Q.rower.x + 0.5;
      cap.z = Q.rower.z;
      say('fcRower', 'La meva gorra! Gràcies, campiona!', 2.4, 'win');
      ctx.burst(Q.rower.x, Y(Q.rower) + 1.2, Q.rower.z, 0xffc93c, 14, 2.2, 2.2, 0.6, 5);
      audio.chime();
      finishQuest('cap', 'CAP RETURNED', 4);
    }
    dog.carrying = null;
    audio.click();
    return true;
  };

  const bark = (): boolean => {
    barkPending = true;
    if (quests.echo) return false;
    const hit = echo.bark(dog.x, dog.z);
    if (!hit) return false;
    const ex = dog.x, ey = dog.y + 0.6, ez = dog.z;
    ctx.burst(ex, ey, ez, 0x1fc9b7, 16, 2.4, 1.8, 0.7, 2);
    setTimeout(() => audio.smallBark(hit === 'slot' ? 1.15 : 0.9, { x: ex, z: ez }), 320);
    if (echo.done) {
      say('fcRec', 'Brutal! Quin ressò que fan les Tres Xemeneies!', 2.8, 'win');
      audio.chime();
      finishQuest('echo', 'CHIMNEY ECHOES', 4);
    } else if (hit === 'hall') {
      say('fcRec', 'Quin eco! Ara prova-ho dins d’una de les torres!', 2.6, 'paper');
      hud.toast('Hall echo heard', 'Now bark inside one of the tower slots', '#1fc9b7');
    } else {
      say('fcRec', 'Ressona fins a dalt de tot! Ara prova la sala de turbines!', 2.6, 'paper');
      hud.toast('Tower echo heard', 'Now bark inside the turbine hall', '#1fc9b7');
    }
    return true;
  };

  const prompt = (): string | null => {
    if (dog.carrying) return null;
    if (!quests.cap && !cap.held && dist(dog, cap) < 1.3) return 'Pick up the rowing cap';
    return null;
  };

  const barkPrompt = (): string | null => {
    if (quests.echo) return null;
    if (!echo.hall && inXemHall(dog.x, dog.z)) return 'Hear the turbine hall echo';
    if (!echo.slot && inXemSlot(dog.x, dog.z)) return 'Hear the tower slot echo';
    return null;
  };

  const digPrompt = (): boolean => !quests.dig && dig.near(dog.x, dog.z) >= 0;

  const reset = () => {
    cap.held = false;
    if (!quests.cap) { cap.x = Q.cap.x; cap.z = Q.cap.z; }
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('farcoast:cap')) { quests.cap = true; cap.x = Q.rower.x + 0.5; cap.z = Q.rower.z; }
    if (doneKeys.has('farcoast:dig')) { quests.dig = true; dig.finish(); }
    if (doneKeys.has('farcoast:echo')) { quests.echo = true; echo.finish(); }
    if (doneKeys.has('farcoast:hall')) hallVisited = true;
    doneCount = Number(quests.cap) + Number(quests.dig) + Number(quests.echo);
  };

  return {
    update,
    pickup,
    drop,
    bark,
    prompt,
    barkPrompt,
    digPrompt,
    reset,
    restore,
    quests: () => ({ ...quests }),
    bubbles: () => bubbles,
    dogs: () => [
      ...dogWalkers.map((w) => ({ x: w.dx, z: w.dz, name: w.name, met: w.met })),
      { x: Q.kiko.x, z: Q.kiko.z, name: 'Kiko', met: kikoMet },
    ],
    debug: { cap, dig, echo, hallVisited: () => hallVisited },
  };
}

export type FarCoastLife = ReturnType<typeof createFarCoastLife>;
