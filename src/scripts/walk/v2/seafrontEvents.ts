/*
  Seafront part 2b set pieces and chases for /walk?v2:
  - Pier gulls (fish-bucket raid and dive rings)
  - El Dimoni Gegant (dimoniBoss.ts + 3 beach devils + victory fireworks)
  - La Neteja (Carrer del Mar street sweeper + chase)
  - Correfoc devils & drummers on La Rambla
  - Passeig Marítim cyclists & scooters
  - Rambla Tabalers (tabalers.ts)
  Reuses v1 modules and enforces v1's one-chase-at-a-time rule.
*/
import * as THREE from 'three';
import {
  makePerson, makeBike, makeSweeper, makeBird, makeDimoni, makeHeras, cyl, M, shadowed,
  NPC_TOPS, NPC_HAIRS, NPC_SKINS,
  type BikeStyle, type PersonModel,
} from '../models';
import { makeDevil } from '../props';
import { collapseRig } from '../bake';
import type { ColliderGrid } from '../world';
import type { Hud } from '../hud';
import type { WalkAudio } from '../audio';
import { TelegraphPool, FeelState, inRing } from '../telegraph';
import { createDimoniBoss } from '../dimoniBoss';
import { createTabalers } from '../tabalers';
import type { SkyMode } from '../theme';
import type { TownMapV2 } from './schema';
import { sampleFloorV2, type BoxLike } from './worldPhysics';
import { seafrontEventsLayoutV2 } from './seafrontEventsLayout';

export type ChaseKindV2 = 'neteja' | 'correfoc' | 'gulls';

export interface SeafrontEventsCtxV2 {
  scene: THREE.Scene;
  map: TownMapV2;
  grid: ColliderGrid;
  hud: Hud;
  audio: WalkAudio;
  telegraphs: TelegraphPool;
  feel: FeelState;
  dog: { x: number; y: number; z: number; vx: number; vz: number; vy: number; heading: number; onGround: boolean; wet: number };
  human: { x: number; y: number; z: number; vx: number; vz: number; phones: number; stumbleT: number };
  offLeash: () => boolean;
  otherBusy?: () => boolean;
  humanSay: (text: string, ttl?: number, tone?: 'paper' | 'win' | 'loud') => void;
  addBones: (n: number) => void;
  completeGoal: (id: string) => void;
  markDone: (key: string) => void;
  burst: (x: number, y: number, z: number, color: number, n?: number, spd?: number, up?: number, life?: number, g?: number) => void;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pickOne = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
const angLerp = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

export function createSeafrontEventsV2(ctx: SeafrontEventsCtxV2) {
  const { scene, map, grid, hud, audio, telegraphs, feel, dog, human, burst } = ctx;
  const layout = seafrontEventsLayoutV2(map);
  const groundY = map.manifest.groundY;
  const floor = (x: number, z: number, y = 0) => sampleFloorV2(map, x, z, y);
  const distId = (x: number, z: number) =>
    map.districts.find((d) => x >= d.bounds.x0 && x <= d.bounds.x1 && z >= d.bounds.z0 && z <= d.bounds.z1)?.id;

  const onHitDog = (vx: number, vz: number, vy = 2.0) => {
    dog.vx += vx;
    dog.vz += vz;
    dog.vy = Math.max(dog.vy, vy);
    dog.onGround = false;
  };

  // ---- 1. El Dimoni Gegant on the beach ---------------------------------------------------
  const dPos = layout.dimoni.pos;
  const dimoniY = floor(dPos.x, dPos.z, 0);
  const dimoni = makeDimoni();
  dimoni.figure.userData.dynamic = true;
  collapseRig(dimoni.figure);
  dimoni.group.scale.setScalar(1.6);
  dimoni.group.position.set(dPos.x, dimoniY, dPos.z);
  dimoni.group.rotation.y = -0.3;
  scene.add(dimoni.group);

  const herasGroup = new THREE.Group();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const len = (2 * Math.PI * 5.2) / 10;
    const fx = dPos.x + Math.cos(a) * 5.2;
    const fz = dPos.z + Math.sin(a) * 5.2;
    const h = makeHeras(len);
    h.position.set(fx, floor(fx, fz, 0), fz);
    h.rotation.y = -a - Math.PI / 2;
    herasGroup.add(h);
  }
  scene.add(collapseRig(herasGroup));

  const dimoniDist = distId(dPos.x, dPos.z);
  grid.addCircle({ x: dPos.x, z: dPos.z, r: 3.6, top: dimoniY + 8, kind: 'dimoni', canPee: false, canWhirl: false, marked: false, district: dimoniDist });
  grid.addCircle({ x: dPos.x, z: dPos.z, r: 5.4, top: dimoniY + 2, kind: 'fence', canPee: false, canWhirl: false, marked: false, district: dimoniDist });

  const dimoniGlow = new THREE.PointLight(0xff7a2a, 0, 22, 1.3);
  dimoniGlow.position.set(dPos.x, dimoniY + 4, dPos.z + 4);
  scene.add(dimoniGlow);

  const beachDevils = Array.from({ length: 3 }, (_, i) => {
    const d = makeDevil();
    scene.add(collapseRig(d.person.group));
    d.person.group.visible = false;
    return { ...d, id: `bd${i}`, x: dPos.x, z: dPos.z, heading: 0, flank: (i - 1) * 1.6 };
  });

  let fireworksT = 0;
  const fireworks: { x: number; y: number; z: number; t: number; color: number }[] = [];

  // ---- 2. Pier-side fish bucket & swooping gulls -----------------------------------------
  const fbPos = layout.fishBucket.pos;
  const fbY = floor(fbPos.x, fbPos.z, 0);
  {
    const fb = new THREE.Group();
    const bucket = cyl(0.24, 0.18, 0.34, M(0x88929e, 0.35, 0.65), 12);
    bucket.position.y = 0.17;
    fb.add(bucket);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 6, 14), M(0x6e7884, 0.3, 0.7));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.34;
    fb.add(rim);
    const fishM = M(0x7ca2bd, 0.28, 0.55);
    for (let i = 0; i < 3; i++) {
      const fish = cyl(0.015, 0.045, 0.24, fishM, 7);
      fish.position.set((i - 1) * 0.07, 0.36, i % 2 ? 0.04 : -0.04);
      fish.rotation.set(0.35 * (i % 2 ? 1 : -1), i * 0.7, 0.45 - i * 0.38);
      fb.add(fish);
    }
    fb.position.set(fbPos.x, fbY, fbPos.z);
    shadowed(fb);
    scene.add(collapseRig(fb));
    grid.addCircle({ x: fbPos.x, z: fbPos.z, r: 0.3, top: fbY + 0.45, kind: 'bucket', canPee: false, canWhirl: false, marked: false, district: distId(fbPos.x, fbPos.z) });
  }
  const swoopGulls = Array.from({ length: 3 }, (_, i) => {
    const b = makeBird('gull');
    b.group.scale.setScalar(1.25);
    b.group.visible = false;
    scene.add(b.group);
    return { ...b, id: `sg${i}`, x: fbPos.x, y: 10, z: fbPos.z, heading: 0 };
  });
  const gullThreat = { wave: 0, active: false, tx: 0, tz: 0, t: 0, dur: 0.85, dodged: 0, cd: 0, sx: 0, sz: 0 };

  // ---- 3. La Neteja street sweeper -------------------------------------------------------
  const sweeper = makeSweeper();
  const sweeperObj = collapseRig(sweeper.group);
  scene.add(sweeperObj);
  const sw = { x: layout.sweeper.x, z: layout.sweeper.z0, dir: 1, speed: 1.6, sprayT: 0 };
  let swHonkCd = 0;
  const dynBoxes: BoxLike[] = [];

  // ---- 4. Correfoc devils & drummers on La Rambla ----------------------------------------
  const cf = { x: layout.correfoc.x0 };
  const devils = Array.from({ length: 6 }, (_, i) => {
    const d = makeDevil();
    scene.add(collapseRig(d.person.group));
    const ox = (i % 3) * 1.4;
    const oz = -2 + Math.floor(i / 3) * 3 + (i % 2) * 0.8;
    return { ...d, id: `dv${i}`, x: layout.correfoc.x0 + ox, z: layout.correfoc.z + oz, ox, oz };
  });
  const correfocRing = { active: false, x: 0, z: 0, t: 0, dur: 0.85, cd: 1.0 };
  const drummers = [0, 1].map((i) => {
    const p = makePerson({ top: 0x8a2f2c, trousers: 0x2a1a1a, hair: 0x1a1010, hairStyle: 'short', prop: 'none' });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 14), M(0xc9a26b, 0.6));
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0.3, 1.0, 0);
    p.group.add(drum);
    const dy = floor(layout.correfoc.x0 + 4, layout.correfoc.z - 1 + i * 2.4, groundY);
    p.group.position.set(layout.correfoc.x0 + 4, dy, layout.correfoc.z - 1 + i * 2.4);
    p.group.rotation.y = Math.PI;
    scene.add(collapseRig(p.group));
    return p;
  });

  // ---- 5. Cyclists & scooters on Passeig Marítim -----------------------------------------
  interface Rider {
    g: THREE.Group;
    wheels: THREE.Object3D[];
    rider: PersonModel;
    x: number;
    z: number;
    dir: number;
    speed: number;
    max: number;
    rang: number;
    light: THREE.MeshStandardMaterial;
  }
  const riders: Rider[] = [];
  const styles: BikeStyle[] = ['bicing', 'city', 'road', 'scooter', 'courier', 'city'];
  styles.forEach((st, i) => {
    const rider = makePerson({ top: pickOne(NPC_TOPS), hair: pickOne(NPC_HAIRS), skin: pickOne(NPC_SKINS), hairStyle: 'short', prop: 'none' });
    const b = makeBike(st, rider);
    rider.animate(0, { speed: 2, pose: st === 'scooter' ? 'scoot' : 'ride' });
    scene.add(collapseRig(b.group));
    const dir = i % 2 ? 1 : -1;
    const x = lerp(layout.bikeLane.xMin, layout.bikeLane.xMax, (i + 0.5) / styles.length);
    riders.push({
      g: b.group,
      wheels: b.wheels,
      rider,
      x,
      z: dir > 0 ? layout.bikeLane.zPos : layout.bikeLane.zNeg,
      dir,
      speed: 0,
      max: st === 'road' ? 7.5 : st === 'scooter' ? 5 : 5.5,
      rang: 0,
      light: b.light,
    });
  });

  // ---- Shared chase state (one chase at a time, as in v1) --------------------------------
  let chase: null | { kind: ChaseKindV2; t: number; speed: number } = null;
  let chaseCooldown = 0;
  let dimoniBoss!: ReturnType<typeof createDimoniBoss>;

  const startChase = (kind: ChaseKindV2) => {
    if (chase || chaseCooldown > 0 || ctx.offLeash() || dimoniBoss.active || ctx.otherBusy?.()) return;
    chase = { kind, t: 0, speed: kind === 'neteja' ? 1.6 : 2.5 };
    if (kind === 'neteja') {
      hud.shout('LA NETEJA!', 'bad');
      hud.say('sweeper', 'Fora, gos!', 1.6, 'loud');
      hud.toast('Chase', 'Drag your human to the Rambla or into a side street', '#ff6b5a');
      audio.honk({ x: sw.x, z: sw.z });
    } else if (kind === 'gulls') {
      hud.shout('GAVINES!', 'loud');
      ctx.humanSay('Watch out for the gulls!', 1.8, 'loud');
      hud.toast('Gull swoop', 'Step out of the dive rings or bark [E] as they swoop, or duck under a pavilion.', '#ff8a2a');
      gullThreat.wave = 0;
      gullThreat.active = false;
      gullThreat.dodged = 0;
      gullThreat.cd = 0.2;
      audio.gull(fbPos);
      audio.flutter(fbPos);
    } else {
      hud.shout('CORREFOC!', 'loud');
      ctx.humanSay('Fire! Run!', 1.6, 'loud');
      hud.toast('Chase', 'Run for the underpass, both of you', '#ffb020');
      correfocRing.active = false;
      correfocRing.cd = 0.9;
    }
    audio.hey();
  };

  const endChase = (won: boolean) => {
    if (!chase) return;
    const kind = chase.kind;
    chase = null;
    chaseCooldown = 10;
    if (kind === 'gulls') {
      gullThreat.active = false;
      swoopGulls.forEach((sg) => { sg.group.visible = false; });
    }
    if (kind === 'correfoc') correfocRing.active = false;
    if (won) {
      if (kind === 'gulls') {
        hud.shout('SCATTERED!', 'good');
        ctx.addBones(6);
        ctx.completeGoal('gulls');
      } else {
        hud.shout(kind === 'neteja' ? 'ESCAPED!' : 'SAFE!', 'good');
        ctx.addBones(kind === 'neteja' ? 5 : 6);
        ctx.completeGoal(kind);
      }
      feel.kick(0.18);
    } else if (kind === 'neteja') {
      hud.shout('SOAKED!', 'bad');
      burst(dog.x, dog.y + 0.6, dog.z, 0xbfe6ff, 30, 3, 3, 0.8, 7);
      dog.wet = 1;
      ctx.humanSay('Ugh, my shoes!', 1.8);
      audio.whine();
      feel.kick(0.35);
      feel.hitstop(0.08);
    } else if (kind === 'gulls') {
      hud.shout('PECKED!', 'bad');
      burst(dog.x, dog.y + 0.6, dog.z, 0xf4f4f0, 22, 2.5, 2.5, 0.7, 5);
      ctx.humanSay('Shoo!', 1.6, 'loud');
      audio.whine();
      feel.kick(0.4);
      feel.hitstop(0.08);
    } else {
      hud.shout('SINGED!', 'bad');
      burst(dog.x, dog.y + 0.6, dog.z, 0x3a3a40, 24, 2, 2.5, 0.9, 4);
      ctx.humanSay('My hair!', 1.8, 'loud');
      audio.whine();
      feel.kick(0.38);
      feel.hitstop(0.08);
    }
  };

  // ---- Boss & Tabalers instances ---------------------------------------------------------
  dimoniBoss = createDimoniBoss({
    scene,
    hud,
    audio,
    telegraphs,
    feel,
    dog,
    dimoni: { ...dimoni, x: dPos.x, z: dPos.z, glow: dimoniGlow },
    devils: beachDevils,
    waterY: map.manifest.seaLevel,
    floor,
    humanSay: ctx.humanSay,
    addBones: ctx.addBones,
    completeGoal: ctx.completeGoal,
    onDone: ctx.markDone,
    burst,
    consumeWet: () => { dog.wet = 0; },
    onHitDog,
    onVictory: () => { fireworksT = 12; },
    fireworksT: () => fireworksT,
    canStart: () => !chase && chaseCooldown <= 0 && !ctx.offLeash() && !(ctx.otherBusy?.() ?? false),
    layout: layout.dimoni,
  });

  const tabalersY = floor(layout.tabalers.startX, layout.tabalers.z, groundY);
  const tabalers = createTabalers({
    scene,
    groundY: tabalersY,
    hud,
    audio,
    telegraphs,
    feel,
    dog,
    humanSay: ctx.humanSay,
    addBones: ctx.addBones,
    completeGoal: ctx.completeGoal,
    onDone: ctx.markDone,
    burst,
    onHitDog: (vx, vz, vy = 1.9) => onHitDog(vx, vz, vy),
    busy: () => !!chase || ctx.offLeash() || dimoniBoss.active || (ctx.otherBusy?.() ?? false),
    layout: layout.tabalers,
  });

  const tmpV = new THREE.Vector3();

  // ---- Per-frame update ------------------------------------------------------------------
  const update = (dt: number, time: number, skyMode: SkyMode) => {
    if (chaseCooldown > 0) chaseCooldown = Math.max(0, chaseCooldown - dt);
    if (swHonkCd > 0) swHonkCd = Math.max(0, swHonkCd - dt);

    // Cyclists on Passeig Marítim
    for (const r of riders) {
      const blocked = [dog, human].some(
        (p) => Math.abs(p.z - r.z) < 1.0 && (p.x - r.x) * r.dir > 0 && (p.x - r.x) * r.dir < 5,
      );
      r.speed += clamp((blocked ? 0 : r.max) - r.speed, -10 * dt, 3 * dt);
      if (blocked && r.rang <= 0 && Math.abs(r.x - dog.x) < 15) {
        audio.bell({ x: r.x, z: r.z });
        r.rang = 3;
        hud.say(`r${r.x | 0}`, 'Ring ring!', 1);
      }
      if (r.rang > 0) r.rang -= dt;
      r.x += r.dir * r.speed * dt;
      if (r.x > layout.bikeLane.xMax) r.x = layout.bikeLane.xMin;
      if (r.x < layout.bikeLane.xMin) r.x = layout.bikeLane.xMax;
      const ry = floor(r.x, r.z, groundY);
      r.g.position.set(r.x, ry, r.z);
      r.g.rotation.y = r.dir > 0 ? 0 : Math.PI;
      r.g.visible = Math.hypot(r.x - dog.x, r.z - dog.z) < 60;
      if (r.g.visible) {
        r.wheels.forEach((wh) => { wh.rotation.z -= r.speed * dt * 3; });
        r.rider.animate(time, { speed: r.speed, pose: r.max === 5 ? 'scoot' : 'ride' });
      }
      if (r.speed > 2 && Math.hypot(r.x - human.x, r.z - human.z) < 0.7 && human.stumbleT <= 0) {
        human.stumbleT = 1.2;
        human.vx += r.dir * 3;
        human.phones = Math.max(0, human.phones - 1);
        ctx.humanSay('Ow! My phone!', 1.8, 'loud');
        hud.shout('PHONE CRACKED', 'bad');
        audio.stumble();
        if (human.phones === 0) {
          setTimeout(() => {
            human.phones = 3;
            hud.toast('New phone', 'Your human bought a new phone. Again.', '#1fc9b7');
          }, 2500);
        }
      }
    }

    // La Neteja street sweeper
    if (chase?.kind === 'neteja') {
      chase.t += dt;
      chase.speed = Math.min(3.4, chase.speed + dt * 0.6);
      sw.dir = -1;
      sw.z -= chase.speed * dt;
      const sy = floor(sw.x, sw.z, groundY);
      telegraphs.lane(sw.x, sw.z - 1.5, sw.x, sw.z - 7.0, sy + 0.04, 3.8, clamp(chase.t / 0.85, 0.25, 1), 0x38c9ff);
      telegraphs.beacon(layout.sweeper.beacon.x, groundY + 0.16, layout.sweeper.beacon.z, 2.4, time, 0x5eea8c);
      const sideZ = layout.sweeper.sideStreetZs.reduce((a, b) => (Math.abs(b - dog.z) < Math.abs(a - dog.z) ? b : a));
      telegraphs.beacon(dog.x >= 0 ? 11.5 : -11.5, groundY + 0.16, sideZ, 2.0, time, 0x5eea8c);
      const front = sw.z - 2.3;
      const caught = [dog, human].some((p) => Math.abs(p.x - sw.x) < 2.2 && p.z > front - 0.6 && p.z < sw.z + 1);
      const safe = (p: { x: number; z: number }) => p.z < layout.sweeper.safeRamblaZ || Math.abs(p.x) > layout.sweeper.safeSideX;
      if (caught) endChase(false);
      else if (safe(dog) && safe(human)) endChase(true);
      else if (sw.z < layout.sweeper.z0 - 4) endChase(true);
    } else {
      sw.z += sw.dir * sw.speed * dt;
      if (sw.z > layout.sweeper.z1) sw.dir = -1;
      if (sw.z < layout.sweeper.z0) sw.dir = 1;
      if (Math.hypot(sw.x - dog.x, sw.z + sw.dir * 2.2 - dog.z) < 1.4) {
        sw.z -= sw.dir * sw.speed * dt;
        if (swHonkCd <= 0) {
          audio.honk({ x: sw.x, z: sw.z });
          swHonkCd = 5;
        }
      }
    }
    const swY = floor(sw.x, sw.z, groundY);
    sweeperObj.position.set(sw.x, swY, sw.z);
    sweeperObj.rotation.y = sw.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    sweeperObj.visible = Math.hypot(sw.x - dog.x, sw.z - dog.z) < 75 || chase?.kind === 'neteja';
    dynBoxes.length = 0;
    dynBoxes.push({ x0: sw.x - 0.7, x1: sw.x + 0.7, z0: sw.z - 1.9, z1: sw.z + 1.9, top: swY + 2.2, kind: 'sweeper' });
    if (sweeperObj.visible) {
      sweeper.brushes.forEach((b, i) => { b.rotation.y += (i ? 1 : -1) * dt * 12; });
      sweeper.beacon.emissiveIntensity = 0.6 + Math.max(0, Math.sin(time * 9)) * 1.6;
      if (Math.random() < dt * 14) {
        burst(sw.x + rand(-0.7, 0.7), swY + 0.1, sw.z + sw.dir * 2.4, 0xbfe6ff, 1, 0.6, 0.6, 0.35, 4);
      }
    }

    // Correfoc on La Rambla
    const cfY = floor(cf.x, layout.correfoc.z, groundY);
    if (chase?.kind === 'correfoc') {
      chase.t += dt;
      chase.speed = Math.min(4.6, chase.speed + dt * 1.2);
      cf.x -= chase.speed * dt;
      telegraphs.lane(cf.x + 1, layout.correfoc.z, cf.x - 10, layout.correfoc.z, cfY + 0.04, 6.2, 0.85, 0xff6a1a);
      telegraphs.beacon(layout.correfoc.beacon.x, groundY + 0.16, layout.correfoc.beacon.z, 2.6, time, 0x5eea8c);
      if (correfocRing.active) {
        correfocRing.t += dt;
        const fill = correfocRing.t / correfocRing.dur;
        telegraphs.ring(correfocRing.x, cfY + 0.04, correfocRing.z, 2.3, fill, 0xff6a1a);
        if (fill >= 1) {
          correfocRing.active = false;
          correfocRing.cd = 1.35;
          burst(correfocRing.x, cfY + 0.4, correfocRing.z, 0xff8a2a, 24, 3.2, 3.0, 0.6, 5);
          audio.firework({ x: correfocRing.x, z: correfocRing.z });
          feel.kick(0.28);
          if (inRing(dog.x, dog.z, correfocRing.x, correfocRing.z, 2.2)) {
            endChase(false);
          } else if (Math.hypot(dog.x - correfocRing.x, dog.z - correfocRing.z) < 4.8) {
            hud.shout('DODGED! +2', 'good');
            ctx.addBones(2);
          }
        }
      } else {
        correfocRing.cd -= dt;
        if (correfocRing.cd <= 0 && chase?.kind === 'correfoc') {
          correfocRing.active = true;
          correfocRing.t = 0;
          const rb = layout.correfoc.ringBounds;
          correfocRing.x = clamp(dog.x + dog.vx * 0.35 - 1.2, rb.x0, rb.x1);
          correfocRing.z = clamp(dog.z + dog.vz * 0.35, rb.z0, rb.z1);
        }
      }
      const caught = devils.some((dv) => [dog, human].some((p) => Math.hypot(p.x - dv.x, p.z - dv.z) < 1.1));
      const inCut = (p: { x: number; z: number }) =>
        Math.abs(p.x) < layout.correfoc.safeCut.halfW && p.z < layout.correfoc.safeCut.maxZ;
      if (caught) endChase(false);
      else if (inCut(dog) && inCut(human)) endChase(true);
      else if (cf.x < layout.correfoc.x1 - 4) endChase(true);
    } else if (cf.x < layout.correfoc.x0) {
      cf.x = Math.min(layout.correfoc.x0, cf.x + dt * 3);
    }

    const cfVisible = Math.hypot(cf.x - dog.x, layout.correfoc.z - dog.z) < 75 || chase?.kind === 'correfoc';
    const cfRunning = chase?.kind === 'correfoc';
    for (const dv of devils) {
      const tx = cf.x + dv.ox;
      const tz = layout.correfoc.z + dv.oz;
      dv.x += (tx - dv.x) * Math.min(1, dt * 4);
      dv.z += (tz - dv.z) * Math.min(1, dt * 4) + (cfRunning ? Math.sin(time * 3 + dv.ox) * dt : 0);
      dv.person.group.visible = cfVisible;
      if (cfVisible) {
        dv.person.group.position.set(dv.x, cfY, dv.z);
        const devilYaw = cfRunning ? Math.PI : cf.x < layout.correfoc.x0 - 1 ? 0 : Math.sin(time + dv.ox) * 0.6 + Math.PI;
        dv.person.group.rotation.y = angLerp(dv.person.group.rotation.y, devilYaw, Math.min(1, dt * 6));
        dv.person.animate(time + dv.ox, { speed: cfRunning ? 4 : 0.6, pose: 'walk' });
        if ((cfRunning || skyMode === 'night') && Math.random() < dt * (cfRunning ? 30 : 8)) {
          const sp = dv.spark.getWorldPosition(tmpV);
          burst(sp.x, sp.y, sp.z, pickOne([0xffe08a, 0xffb020, 0xff7a2a, 0xffffff]), 2, 2.2, 2, 0.5, 6);
        }
      }
    }
    drummers.forEach((d, i) => {
      d.group.visible = cfVisible;
      if (cfVisible) {
        d.animate(time, { speed: 0, pose: 'stand' });
        d.arms.forEach((a, k) => { a.rotation.z = 1.2 + Math.sin(time * 14 + k * Math.PI + i) * 0.4; });
      }
    });

    // Pier gulls chase
    if (chase?.kind === 'gulls') {
      chase.t += dt;
      const sb = layout.fishBucket.safeBoardwalkZ;
      const bc = layout.fishBucket.beacon;
      telegraphs.beacon(clamp(dog.x, bc.x0, bc.x1), groundY + 0.16, bc.z, 2.5, time, 0x5eea8c);
      if (dog.z > sb.z0 && dog.z < sb.z1 && human.z > sb.humanZ) {
        endChase(true);
      } else if (chase.t > 22) {
        endChase(true);
      } else if (gullThreat.active) {
        gullThreat.t += dt;
        const fill = clamp(gullThreat.t / gullThreat.dur, 0, 1);
        const gy = floor(gullThreat.tx, gullThreat.tz, 0);
        telegraphs.ring(gullThreat.tx, gy + 0.05, gullThreat.tz, 1.9, fill, 0xff5a36);
        const lead = swoopGulls[gullThreat.wave % swoopGulls.length];
        const diveArc = Math.sin(fill * Math.PI * 0.85);
        const px = lerp(gullThreat.sx, gullThreat.tx, fill);
        const pz = lerp(gullThreat.sz, gullThreat.tz, fill);
        const py = lerp(9.5, gy + 0.45, Math.sin(fill * Math.PI * 0.5));
        lead.group.visible = true;
        lead.group.position.set(px, py, pz);
        lead.group.rotation.y = -Math.atan2(gullThreat.tz - gullThreat.sz, gullThreat.tx - gullThreat.sx);
        lead.group.rotation.z = -0.35 * (1 - fill);
        lead.wings.forEach((w, wi) => { w.rotation.x = (wi ? -1 : 1) * Math.sin(time * 22 + diveArc) * 0.65; });
        swoopGulls.forEach((sg, idx) => {
          if (sg === lead) return;
          const a = time * 1.4 + idx * 2.1;
          sg.group.visible = true;
          sg.group.position.set(dog.x + Math.cos(a) * 6.5, 8.5 + idx * 0.8, dog.z + Math.sin(a) * 6.5);
          sg.group.rotation.y = -(a + Math.PI / 2);
          sg.group.rotation.z = 0;
          sg.wings.forEach((w, wi) => { w.rotation.x = (wi ? -1 : 1) * Math.sin(time * 10 + idx) * 0.45; });
        });
        if (gullThreat.t >= gullThreat.dur) {
          gullThreat.active = false;
          gullThreat.cd = 0.85;
          burst(gullThreat.tx, gy + 0.3, gullThreat.tz, 0xcdb586, 14, 2.2, 2.0, 0.45, 4);
          if (inRing(dog.x, dog.z, gullThreat.tx, gullThreat.tz, 1.85)) {
            endChase(false);
          } else {
            gullThreat.dodged++;
            if (Math.hypot(dog.x - gullThreat.tx, dog.z - gullThreat.tz) < 4.5) {
              hud.shout('DODGED! +2', 'good');
              ctx.addBones(2);
            }
            if (gullThreat.dodged >= 3) endChase(true);
          }
        }
      } else {
        gullThreat.cd -= dt;
        swoopGulls.forEach((sg, idx) => {
          const a = time * 1.4 + idx * 2.1;
          sg.group.visible = true;
          sg.group.position.set(dog.x + Math.cos(a) * 7, 9 + idx * 0.8, dog.z + Math.sin(a) * 7);
          sg.group.rotation.y = -(a + Math.PI / 2);
          sg.group.rotation.z = 0;
          sg.wings.forEach((w, wi) => { w.rotation.x = (wi ? -1 : 1) * Math.sin(time * 10 + idx) * 0.45; });
        });
        if (gullThreat.cd <= 0 && chase?.kind === 'gulls') {
          gullThreat.wave++;
          gullThreat.active = true;
          gullThreat.t = 0;
          const db = layout.fishBucket.diveBounds;
          gullThreat.tx = clamp(dog.x + dog.vx * 0.32, db.x0, db.x1);
          gullThreat.tz = clamp(dog.z + dog.vz * 0.32, db.z0, db.z1);
          const flankA = (gullThreat.wave * 2.2) % (Math.PI * 2);
          gullThreat.sx = gullThreat.tx + Math.cos(flankA) * 10;
          gullThreat.sz = gullThreat.tz + Math.sin(flankA) * 10;
          audio.gull({ x: gullThreat.sx, z: gullThreat.sz });
          audio.flutter({ x: gullThreat.sx, z: gullThreat.sz });
        }
      }
    }

    // El Dimoni Gegant & beach devils
    dimoniBoss.update(dt, time);
    const hunting = dimoniBoss.active;
    for (const bd of beachDevils) {
      if (!bd.person.group.visible) continue;
      let tx: number;
      let tz: number;
      let sp: number;
      if (hunting) {
        const px = -Math.sin(dog.heading) * bd.flank;
        const pz = Math.cos(dog.heading) * bd.flank;
        tx = dog.x + dog.vx * 0.4 + px;
        tz = dog.z + dog.vz * 0.4 + pz;
        sp = dimoniBoss.devilSpeed();
      } else {
        const a = time * 0.8 + bd.flank;
        tx = dPos.x + Math.cos(a) * 6.6;
        tz = dPos.z + Math.sin(a) * 6.6;
        sp = 2.2;
      }
      const dd = Math.hypot(tx - bd.x, tz - bd.z);
      let ux = (tx - bd.x) / (dd || 1);
      let uz = (tz - bd.z) / (dd || 1);
      {
        const rx = bd.x - dPos.x;
        const rz = bd.z - dPos.z;
        const rd = Math.hypot(rx, rz) || 1;
        const inward = -(ux * rx + uz * rz) / rd;
        if (rd < 7.5 && inward > 0) {
          let sx = -rz / rd;
          let sz = rx / rd;
          if (sx * (tx - bd.x) + sz * (tz - bd.z) < 0 || (Math.abs(sx * ux + sz * uz) < 0.05 && bd.flank < 0)) {
            sx = -sx;
            sz = -sz;
          }
          ux = sx;
          uz = sz;
        }
      }
      const step = Math.min(dd, sp * dt);
      if (dd > 0.05) {
        bd.x += ux * step;
        bd.z += uz * step;
        bd.heading = angLerp(bd.heading, Math.atan2(uz, ux), Math.min(1, dt * 8));
      }
      bd.z = clamp(bd.z, layout.dimoni.drySandZ + 1, -34);
      const fx = bd.x - dPos.x;
      const fz = bd.z - dPos.z;
      const fd = Math.hypot(fx, fz);
      if (fd < 6 && fd > 1e-3) {
        bd.x = dPos.x + (fx / fd) * 6;
        bd.z = dPos.z + (fz / fd) * 6;
      }
      for (const ob of beachDevils) {
        if (ob === bd) continue;
        const ox = bd.x - ob.x;
        const oz = bd.z - ob.z;
        const od = Math.hypot(ox, oz);
        if (od < 0.9 && od > 1e-3) {
          bd.x += (ox / od) * (0.9 - od) * 0.5;
          bd.z += (oz / od) * (0.9 - od) * 0.5;
        }
      }
      bd.person.group.position.set(bd.x, floor(bd.x, bd.z, 0), bd.z);
      bd.person.group.rotation.y = -bd.heading;
      bd.person.animate(time + bd.flank, { speed: dd > 0.3 ? (hunting ? 4 : 2) : 0.4, pose: 'walk' });
      if (Math.random() < dt * (hunting ? 26 : 10)) {
        const sp2 = bd.spark.getWorldPosition(tmpV);
        burst(sp2.x, sp2.y, sp2.z, pickOne([0xffe08a, 0xffb020, 0xff7a2a, 0xffffff]), 2, 2.2, 2, 0.5, 6);
      }
      if (!hunting && fireworksT <= 0) bd.person.group.visible = false;
    }

    // Dimoni victory fireworks
    if (fireworksT > 0) {
      fireworksT -= dt;
      dimoniGlow.intensity = 8 + Math.sin(time * 20) * 3;
      dimoni.figure.rotation.y = Math.sin(time * 6) * 0.15;
      const burnt = clamp((14 - fireworksT) / 12, 0, 1);
      dimoni.figure.position.y = 1.3 - burnt * 1.6;
      dimoni.figure.rotation.z = burnt * 0.25;
      if (Math.random() < dt * 40) {
        const fx = dPos.x + rand(-1.6, 1.6);
        const fz = dPos.z + rand(-1.6, 1.6);
        burst(fx, floor(fx, fz, 0) + rand(0.5, 3 + 3 * (1 - burnt)), fz, pickOne([0xff4a1a, 0xff7a2a, 0xffb020, 0xffe08a]), 2, 0.6, 3.5, 0.7, -1);
      }
      if (Math.random() < dt * 6) {
        burst(dPos.x + rand(-1, 1), dimoniY + 5 + rand(0, 3), dPos.z + rand(-1, 1), 0x3a3a40, 1, 0.4, 1.4, 1.6, -0.3);
      }
      if (Math.random() < dt * 2.2) {
        const fx = dPos.x + rand(-8, 8);
        const fz = dPos.z + rand(-6, 2);
        fireworks.push({ x: fx, y: 0, z: fz, t: 0, color: pickOne([0xff4a3d, 0xffb020, 0x5eea8c, 0x1fc9b7, 0xe5487a, 0xffffff]) });
        audio.firework({ x: fx, z: fz });
      }
    } else if (!dimoniBoss.active) {
      dimoniGlow.intensity = skyMode === 'night' ? 2 : 0;
      dimoni.figure.position.y = 1.3;
      dimoni.figure.rotation.z = 0;
      dimoni.figure.rotation.y = 0;
    }
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const f = fireworks[i];
      f.t += dt;
      if (f.t > 0.6) {
        burst(f.x, 14 + rand(-2, 4), f.z, f.color, 40, 6, 2, 1.4, 2);
        fireworks.splice(i, 1);
      } else if (Math.random() < 0.6) {
        burst(f.x, f.t * 22, f.z, 0xffe3a0, 1, 0.2, 0, 0.3, 0);
      }
    }

    // Rambla Tabalers
    tabalers.update(dt, time);
  };

  // ---- Bark hook -------------------------------------------------------------------------
  const bark = () => {
    if (chase?.kind === 'gulls' && gullThreat.active && gullThreat.t / gullThreat.dur > 0.42 && Math.hypot(dog.x - gullThreat.tx, dog.z - gullThreat.tz) < 5.5) {
      gullThreat.active = false;
      gullThreat.cd = 0.7;
      gullThreat.dodged++;
      hud.shout('COUNTER-BARK!', 'good');
      feel.hitstop(0.08);
      feel.kick(0.25);
      burst(gullThreat.tx, floor(gullThreat.tx, gullThreat.tz, 0) + 0.6, gullThreat.tz, 0xf4f4f0, 18, 2.6, 2.2, 0.7, 5);
      audio.flutter({ x: gullThreat.tx, z: gullThreat.tz });
      audio.gull({ x: gullThreat.tx, z: gullThreat.tz });
      if (gullThreat.dodged >= 2) endChase(true);
    }
    dimoniBoss.bark();
    tabalers.bark();
    if (!chase && Math.hypot(dog.x - fbPos.x, dog.z - fbPos.z) < 5) startChase('gulls');
    if (!chase && Math.hypot(dog.x - sw.x, dog.z - sw.z) < 7) startChase('neteja');
    if (!chase && Math.hypot(dog.x - cf.x, dog.z - layout.correfoc.z) < 9) startChase('correfoc');
  };

  // ---- Prompts, banner, bubbles, threat markers ------------------------------------------
  const prompts = (): { key: string; label: string }[] => {
    const out: { key: string; label: string }[] = [];
    const dp = dimoniBoss.prompt();
    if (dp) out.push(dp);
    const tp = tabalers.prompt();
    if (tp) out.push(tp);
    if (!chase && chaseCooldown <= 0 && !ctx.offLeash() && !dimoniBoss.active) {
      if (Math.hypot(dog.x - fbPos.x, dog.z - fbPos.z) < 5) out.push({ key: 'E', label: 'Bark at fish bucket' });
      if (Math.hypot(dog.x - sw.x, dog.z - sw.z) < 7) out.push({ key: 'E', label: 'Bark at sweeper' });
      if (Math.hypot(dog.x - cf.x, dog.z - layout.correfoc.z) < 9) out.push({ key: 'E', label: 'Startle correfoc' });
    }
    if (chase?.kind === 'gulls' && gullThreat.active && gullThreat.t / gullThreat.dur > 0.35) {
      out.push({ key: 'E', label: 'Counter-bark gull!' });
    }
    return out;
  };

  const banner = (): string | null => {
    if (chase) {
      return chase.kind === 'neteja'
        ? 'La Neteja is coming — get clear!'
        : chase.kind === 'gulls'
          ? 'Pier gulls! Step out of dive rings, bark [E], or duck under a pavilion'
          : 'Correfoc! Run for the underpass!';
    }
    if (dimoniBoss.active) {
      return 'El Dimoni Gegant — soak in the waves, then bark [E] near the bonfire';
    }
    return null;
  };

  const bubbles = (): { id: string; x: number; y: number; z: number }[] => {
    const out: { id: string; x: number; y: number; z: number }[] = [
      { id: 'sweeper', x: sw.x, y: floor(sw.x, sw.z, groundY) + 2.8, z: sw.z },
      { id: 'dimoni', x: dPos.x, y: dimoniY + 4.8, z: dPos.z },
      { id: 'tabalers', x: tabalers.state.x, y: tabalersY + 2.2, z: tabalers.state.z },
    ];
    for (const dv of devils) out.push({ id: dv.id, x: dv.x, y: floor(dv.x, dv.z, groundY) + 2.3, z: dv.z });
    for (const bd of beachDevils) out.push({ id: bd.id, x: bd.x, y: floor(bd.x, bd.z, 0) + 2.3, z: bd.z });
    for (const r of riders) out.push({ id: `r${r.x | 0}`, x: r.x, y: floor(r.x, r.z, groundY) + 2.3, z: r.z });
    return out;
  };

  const threatMarkers = () => [
    { x: sw.x, z: sw.z, color: '#5ab4ff' },
    { x: cf.x, z: layout.correfoc.z, color: '#ff8a2a' },
    { x: dPos.x, z: dPos.z, color: '#ff4a3d' },
    { x: fbPos.x, z: fbPos.z, color: '#ff8a2a' },
    { x: tabalers.state.x, z: tabalers.state.z, color: '#e5487a' },
  ];

  const reset = () => {
    chase = null;
    chaseCooldown = 0;
    fireworksT = 0;
    fireworks.length = 0;
    gullThreat.active = false;
    swoopGulls.forEach((sg) => { sg.group.visible = false; });
    correfocRing.active = false;
    cf.x = layout.correfoc.x0;
    sw.x = layout.sweeper.x;
    sw.z = layout.sweeper.z0;
    sw.dir = 1;
    dimoniBoss.reset();
    tabalers.reset();
    beachDevils.forEach((bd) => { bd.person.group.visible = false; });
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    dimoniBoss.restore(doneKeys);
    tabalers.restore(doneKeys);
  };

  return {
    update,
    bark,
    prompts,
    banner,
    bubbles,
    threatMarkers,
    dynamicBoxes: (): readonly BoxLike[] => dynBoxes,
    riderLights: riders.map((r) => r.light),
    reset,
    restore,
    get chase() { return chase; },
    chaseFree: () => !chase && chaseCooldown <= 0 && !ctx.offLeash() && !dimoniBoss.active && !(ctx.otherBusy?.() ?? false),
    setChaseCooldown: (sec = 10) => { chaseCooldown = sec; },
    startChase: (kind: ChaseKindV2) => { chaseCooldown = 0; startChase(kind); },
    dimoni: dimoniBoss,
    tabalers,
    fishBucket: fbPos,
    gullThreat,
    get sweeper() { return sw; },
    get correfocX() { return cf.x; },
    beachDevils,
    riders,
  };
}
