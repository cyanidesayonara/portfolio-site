/*
  The Marina & Breakwater at runtime: moored boats gently bobbing on the harbor
  swell, a flashing green beacon atop Far del Port, a sailor looking for his
  lifebuoy, a fisherman beset by crate gulls, Bimba the playmate in pipica 4,
  the kids' kickabout on Moll de Llevant, and the Llevant swell over the breakwater.
*/
import * as THREE from 'three';
import { makePerson, makeBird, makeDog, M, box, cyl, sphere, rod, shadowed } from './models';
import { collapseRig } from './bake';
// Runs in the marina's local frame (game3d.ts passes localFrame views): local anchors and predicates.
import { MARINA_LOCAL as MARINA, PONTOON_Y, BREAKWATER_Y } from './marina';
import { MARINA_GROUND_Y, MARINA_WATER_Y } from './marinaGeom';
import { createKickabout } from './kickabout';
import {
  SwellChaseState, V1_SWELL_LAYOUT, swellPoint, SWELL_SPAN, SWELL_WARN,
  type SwellLayout,
} from './swellLogic';
import { V1_KICKABOUT_LAYOUT, type KickaboutLayout } from './kickaboutLogic';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { FeelState, TelegraphPool } from './telegraph';

export type MarinaItem = 'buoy';
export const isMarinaItem = (c: string | null): c is MarinaItem => c === 'buoy';

type P = { x: number; z: number };

export interface MarinaLayout {
  groundY: number;
  waterY: number;
  pontoonY: number;
  breakwaterY: number;
  beaconY: number;
  viewRadius: number;
  center: P;
  pipica: { x0: number; x1: number; z0: number; z1: number };
  sailor: P;
  buoyPos: P;
  fisherman: P;
  cratePos: P;
  terraceLocal: P;
  lighthouse: P;
  pontoonA: { x0: number; x1: number; zMax: number };
  pontoonB: { x0: number; x1: number; zMax: number };
  boats: readonly [number, number, number, number, 'sail' | 'fisher'][];
  swell: SwellLayout;
  kickabout: KickaboutLayout;
  floorY?: (x: number, z: number) => number;
}

export const V1_MARINA_LAYOUT: MarinaLayout = {
  groundY: MARINA_GROUND_Y,
  waterY: MARINA_WATER_Y,
  pontoonY: PONTOON_Y,
  breakwaterY: BREAKWATER_Y,
  beaconY: BREAKWATER_Y + 10.35,
  viewRadius: 115,
  center: MARINA.center,
  pipica: MARINA.pipica,
  sailor: MARINA.sailor,
  buoyPos: MARINA.buoyPos,
  fisherman: MARINA.fisherman,
  cratePos: MARINA.cratePos,
  terraceLocal: MARINA.terraceLocal,
  lighthouse: MARINA.lighthouse,
  pontoonA: { x0: MARINA.pontoonA.x0, x1: MARINA.pontoonA.x1, zMax: -42 },
  pontoonB: { x0: MARINA.pontoonB.x0, x1: MARINA.pontoonB.x1, zMax: -42 },
  boats: MARINA.boats,
  swell: V1_SWELL_LAYOUT,
  kickabout: V1_KICKABOUT_LAYOUT,
};

export interface MarinaCtx {
  scene: THREE.Scene;
  hud: Hud;
  audio: WalkAudio;
  telegraphs: TelegraphPool;
  feel: FeelState;
  dog: { x: number; y: number; z: number; vx: number; vz: number; heading: number; carrying: string | null };
  human: { x: number; y: number; z: number; vx: number; vz: number };
  humanSay: (text: string, ttl?: number, tone?: 'paper' | 'win' | 'loud') => void;
  addBones: (n: number, why?: string) => void;
  completeGoal: (id: string) => void;
  bumpGoal: (id: string, n: number) => void;
  onDone?: (key: string) => void;
  burst: (x: number, y: number, z: number, color: number, n?: number, spd?: number, up?: number, life?: number, g?: number) => void;
  offLeash: () => boolean;
  canStartThreat?: () => boolean;
  onWet?: () => void;
  onHitDog?: (vx: number, vz: number, vy?: number) => void;
  layout?: MarinaLayout;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const angLerp = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

function makeMooredBoat(accent: number, kind: 'sail' | 'fisher') {
  const g = new THREE.Group();
  const hull = M(0xf4f1ea, 0.55);
  const trim = M(accent, 0.55);
  const deck = M(0xb88f64, 0.85);
  const dark = M(0x2a2f3d, 0.6);

  const body = box(2.1, 0.7, 5.2, hull);
  body.position.y = 0.28;
  g.add(body);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.5, 4), hull);
  bow.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  bow.scale.set(1.0, 0.45, 1.0);
  bow.position.set(0, 0.28, -3.2);
  g.add(bow);
  const stripe = box(2.14, 0.16, 5.24, trim);
  stripe.position.y = 0.48;
  g.add(stripe);
  const topDeck = box(1.85, 0.08, 4.9, deck);
  topDeck.position.y = 0.65;
  g.add(topDeck);

  if (kind === 'sail') {
    const cabin = box(1.2, 0.55, 2.0, hull);
    cabin.position.set(0, 0.95, 0.2);
    g.add(cabin);
    const mast = cyl(0.05, 0.07, 6.2, M(0xd8dde4, 0.35, 0.7), 8);
    mast.position.set(0, 3.8, -0.3);
    g.add(mast);
    const boom = rod(new THREE.Vector3(0, 1.75, -0.3), new THREE.Vector3(0, 1.75, 2.1), 0.04, M(0xd8dde4, 0.4, 0.6), 6);
    g.add(boom);
    const sailBag = box(0.24, 0.22, 2.2, trim);
    sailBag.position.set(0, 1.88, 0.85);
    g.add(sailBag);
  } else {
    const house = box(1.4, 1.3, 1.7, hull);
    house.position.set(0, 1.32, 0.2);
    g.add(house);
    const win = box(1.44, 0.45, 0.9, dark);
    win.position.set(0, 1.55, -0.15);
    g.add(win);
    const roof = box(1.5, 0.12, 1.85, trim);
    roof.position.set(0, 2.0, 0.2);
    g.add(roof);
  }
  shadowed(g);
  return g;
}

/** One breaking wave: a green-blue crest with a foam lip, as long as the walkway it washes over. */
function makeBreaker() {
  const g = new THREE.Group();
  const len = SWELL_SPAN * 2;
  const crest = new THREE.Mesh(
    new THREE.BoxGeometry(len, 1.25, 1.6),
    new THREE.MeshBasicMaterial({ color: 0x5fc4d8, transparent: true, opacity: 0.6, depthWrite: false }),
  );
  crest.position.y = 0.62;
  const foam = new THREE.Mesh(
    new THREE.BoxGeometry(len + 0.3, 0.32, 1.8),
    new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  foam.position.y = 1.25;
  g.add(crest, foam);
  g.visible = false;
  return g;
}

export function createMarinaLife(ctx: MarinaCtx) {
  const L = ctx.layout ?? V1_MARINA_LAYOUT;
  const Y = L.groundY;
  const VIEW = L.viewRadius;
  const buoyFloor = L.floorY ?? (() => Y);
  const { scene, hud, audio, dog, human } = ctx;
  const all: THREE.Object3D[] = [];
  const add = <T extends THREE.Object3D>(o: T) => { scene.add(o); all.push(o); return o; };
  const person = (look: Parameters<typeof makePerson>[0], x: number, y: number, z: number, heading: number) => {
    const m = makePerson(look);
    m.group.position.set(x, y, z);
    m.group.rotation.y = -heading;
    add(collapseRig(m.group));
    return m;
  };
  const mouth = () => ({
    x: dog.x + Math.cos(dog.heading) * 0.55,
    y: dog.y + 0.55,
    z: dog.z + Math.sin(dog.heading) * 0.55,
  });

  const quests = { buoy: false, gulls: false, playmate: false };
  let doneCount = 0;
  let lighthouseDone = false;
  let wakeDone = false;
  let pontoons = { a: false, b: false };
  let boatsCount = 0;

  const finishQuest = (k: keyof typeof quests, msg: string, reward: number) => {
    if (quests[k]) return;
    quests[k] = true;
    doneCount++;
    ctx.onDone?.(`marina:${k}`);
    ctx.addBones(reward, msg);
    ctx.bumpGoal('marina_quests', doneCount);
  };

  const saidT: Record<string, number> = {};
  const say = (id: string, text: string, ttl = 2, tone: 'paper' | 'win' | 'loud' = 'paper', every = 0) => {
    if (every && (saidT[id] ?? 0) > 0) return;
    saidT[id] = every;
    hud.say(id, text, ttl, tone);
  };

  // ---- Moored boats & lighthouse green beacon ----
  const boats = L.boats.map(([x, z, ry, col, kind], i) => {
    const m = makeMooredBoat(col, kind);
    m.position.set(x, L.waterY, z);
    m.rotation.y = ry;
    add(collapseRig(m));
    return { m, x, z, phase: i * 1.1 };
  });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0x5eea8c, emissive: 0x5eea8c, emissiveIntensity: 1.5 });
  const beacon = add(sphere(0.32, beaconMat, 10, 8));
  beacon.position.set(L.lighthouse.x, L.beaconY, L.lighthouse.z);

  // ---- People ----
  const sailor = person(
    { top: 0xf4f1ea, trousers: 0x284c75, hair: 0x5b3a29, hairStyle: 'short', prop: 'none' },
    L.sailor.x, L.pontoonY, L.sailor.z, 0,
  );
  const fisherman = person(
    { top: 0xe8b42c, trousers: 0x3d4b5c, hair: 0x8a8a8a, hairStyle: 'bald', prop: 'none', height: 0.98 },
    L.fisherman.x, Y, L.fisherman.z, Math.PI,
  );
  const terraceLocal = person(
    { top: 0x3d73c7, trousers: 0x40455c, hair: 0x6b4026, hairStyle: 'bun', prop: 'coffee', height: 0.96 },
    L.terraceLocal.x, Y, L.terraceLocal.z, -Math.PI / 2,
  );

  // ---- Orange lifebuoy ring on the canal footbridge ----
  const buoyM = add(new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.08, 8, 16),
    M(0xf26c22, 0.5),
  ));
  buoyM.rotation.x = Math.PI / 2;
  const buoy = { x: L.buoyPos.x, z: L.buoyPos.z, held: false };

  // ---- Harbor crate gulls (West Quay) ----
  const gulls = [0, 1, 2].map((i) => {
    const b = makeBird('gull');
    add(b.group);
    const hx = L.cratePos.x + (i - 1) * 0.65;
    const hz = L.cratePos.z + (i === 1 ? 0.35 : -0.25);
    const hy = Y + (i === 1 ? 0.98 : 1.46);
    return { b, hx, hz, hy, x: hx, y: hy, z: hz, vx: 0, vy: 0, vz: 0, fly: 0, gone: false };
  });

  // ---- Bimba, playful harbor pup inside the fourth pipicà ----
  const PP = L.pipica;
  const playmateM = makeDog({
    fur: 0x6e4f38, dark: 0x422d1e, muzzle: 0xd9b896, paws: 0xf4efe2, collar: 0x1fc9b7, scale: 0.74, ears: 'prick',
  });
  add(collapseRig(playmateM.group));
  const playmate = {
    x: (PP.x0 + PP.x1) / 2,
    z: (PP.z0 + PP.z1) / 2,
    tx: PP.x0 + 3,
    tz: PP.z0 + 3,
    heading: 0,
    t: 1.0,
    tags: 0,
    tagCd: 0,
  };

  // ---- The kickabout on Moll de Llevant + the Llevant swell ----
  const swell = new SwellChaseState(L.swell);
  const bwW = L.swell.x1 - L.swell.x0;
  const halfW = bwW / 2;
  const swellMeshes = swell.breakers.map(() => add(makeBreaker()));
  let swellEase = 0;
  const kickabout = createKickabout({
    addObject: add,
    hud,
    audio,
    telegraphs: ctx.telegraphs,
    feel: ctx.feel,
    dog,
    humanSay: ctx.humanSay,
    addBones: ctx.addBones,
    completeGoal: ctx.completeGoal,
    onDone: ctx.onDone,
    burst: ctx.burst,
    canStart: () => (ctx.canStartThreat?.() ?? true) && !swell.active,
    layout: L.kickabout,
    groundY: Y,
  });

  // ---- Per-frame ----
  const update = (dt: number, time: number) => {
    for (const k in saidT) saidT[k] -= dt;
    const near = dist(dog, L.center) < VIEW;
    for (const o of all) o.visible = near;
    kickabout.update(dt, time, near);

    if (!near) {
      if (swell.active) swell.reset();
      return;
    }

    // Boats rock gently on the marina swell, and roll harder while a Llevant set is running.
    swellEase += ((swell.active ? 1 : 0) - swellEase) * Math.min(1, dt * 1.5);
    for (const bt of boats) {
      bt.m.position.y = L.waterY + Math.sin(time * 1.4 + bt.phase) * (0.06 + swellEase * 0.16);
      bt.m.rotation.x = Math.sin(time * 1.2 + bt.phase) * (0.025 + swellEase * 0.06);
      bt.m.rotation.z = Math.cos(time * 1.1 + bt.phase) * (0.03 + swellEase * 0.09);
    }
    const pulse = Math.max(0, Math.sin(time * 3.0));
    beaconMat.emissiveIntensity = 0.6 + pulse * 1.8;

    // The Llevant swell: on the way back from the lighthouse, a set breaks over the parapet behind Millie.
    if (!swell.active && swell.canTrigger(
      dog.x, dog.z,
      !(ctx.canStartThreat?.() ?? true) || kickabout.active,
      ctx.offLeash(),
    )) {
      swell.start(dog.x, dog.z);
      hud.shout('LLEVANT SWELL!', 'loud');
      ctx.humanSay('Those waves are coming over the wall!', 2.0, 'loud');
      hud.toast('Llevant swell', 'Waves are breaking over the breakwater behind you. Get back down the ramp to the quay before a set catches you!', '#38c9ff', 4.5);
      audio.rumble(2.5);
      const p = swellPoint(swell.front, L.swell);
      audio.splash({ x: p.x, z: p.z });
    }
    const swellRes = swell.step(dt, dog, human);
    for (const b of swell.incoming) {
      const q = swellPoint(Math.max(0, b.s - SWELL_SPAN), L.swell), r = swellPoint(b.s + SWELL_SPAN, L.swell);
      ctx.telegraphs.lane(q.x, q.z, r.x, r.z, L.breakwaterY + 0.06, bwW - 0.8, Math.max(0.1, 1 - b.t / SWELL_WARN), 0x38c9ff);
    }
    if (swell.active) ctx.telegraphs.beacon((L.swell.x0 + L.swell.x1) / 2, Y + 0.06, L.swell.rampZ1 + 2.5, 2.2, time, 0x5eea8c);
    swell.breakers.forEach((b, i) => {
      const m = swellMeshes[i];
      const warning = b.live && b.t > 0;
      const washing = !b.live && b.since >= 0 && b.since < 0.9;
      m.visible = warning || washing;
      if (!m.visible) return;
      const p = swellPoint(b.s, L.swell);
      m.rotation.y = p.alongArm ? 0 : Math.PI / 2;
      // Outward is toward the parapet (-x on the stem, -z on the arm); the wash crosses to the far edge.
      // It builds just outside the parapet, tops it, then washes across the walkway and drains away.
      const off = warning ? -(halfW + 0.9) : -(halfW + 0.9) + Math.min(1, b.since / 0.45) * (bwW + 0.6);
      m.position.set(p.x + (p.alongArm ? 0 : off), L.breakwaterY + 0.1, p.z + (p.alongArm ? off : 0));
      const rise = warning ? 0.6 + (1 - b.t / SWELL_WARN) * 1.3 : Math.max(0.1, 1.9 - b.since * 2.0);
      m.scale.set(1, rise, 1);
      if (washing && b.since < dt * 1.5) {
        for (let k = 0; k < 3; k++) {
          const sk = b.s + (k - 1) * SWELL_SPAN * 0.7;
          const pk = swellPoint(Math.max(0, sk), L.swell);
          ctx.burst(pk.x - (pk.alongArm ? 0 : halfW - 0.4), L.breakwaterY + 1.4, pk.z - (pk.alongArm ? halfW - 0.4 : 0), 0xe6f8ff, 12, 3.2, 4.4, 0.8, 7);
        }
        audio.splash({ x: p.x, z: p.z });
        ctx.feel.kick(0.12);
      }
    });
    if (swellRes === 'escaped') {
      hud.shout(wakeDone ? 'DRY PAWS!' : 'BEAT THE SWELL! +6', 'good');
      audio.goal();
      if (!wakeDone) {
        wakeDone = true;
        ctx.onDone?.('marina:wake');
        ctx.addBones(6);
        ctx.completeGoal('marina_wake');
      }
    } else if (swellRes === 'hit') {
      const push = swellPoint(swell.lastHit?.s ?? 0, L.swell);
      hud.shout('SOAKED!', 'bad');
      hud.flash('rgba(56, 201, 255, 0.35)');
      ctx.onWet?.();
      ctx.onHitDog?.(push.pushX * 5.8, push.pushZ * 5.8, 2.5);
      ctx.burst(dog.x, dog.y + 0.5, dog.z, 0xbfe6ff, 28, 3.2, 3.2, 0.7, 6);
      audio.splash({ x: dog.x, z: dog.z });
      audio.whine();
      ctx.feel.kick(0.38);
      ctx.feel.hitstop(0.08);
      ctx.humanSay('Soaked! The sea always wins on Llevant days.', 2.2, 'loud');
    }

    sailor.animate(time, { speed: 0, pose: 'stand' });
    fisherman.animate(time + 1.5, { speed: 0, pose: 'stand' });
    terraceLocal.animate(time + 2.5, { speed: 0, pose: 'sit' });

    if (!quests.buoy) {
      if (dist(dog, L.sailor) < 5.5 && !buoy.held) {
        say('sailor', 'Has vist el salvavides? Sembla al pont del canal!', 2.2, 'paper', 10);
      }
      if (buoy.held) {
        const m = mouth();
        buoyM.position.set(m.x, m.y - 0.04, m.z);
        buoyM.rotation.x = 0.25;
      } else {
        buoyM.position.set(buoy.x, buoyFloor(buoy.x, buoy.z) + 0.09, buoy.z);
        buoyM.rotation.x = Math.PI / 2;
      }
      buoyM.visible = near;
    } else {
      buoyM.visible = false;
    }

    // Gulls at the Moll de Llevant crates.
    if (!quests.gulls && dist(dog, L.fisherman) < 6) {
      say('fisherman', 'Aquestes gavines em roben les sardines! Borda!', 2.2, 'paper', 10);
    }
    for (const g of gulls) {
      if (g.fly > 0) {
        g.fly -= dt;
        g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
        g.vy -= 0.4 * dt;
        g.b.wings.forEach((w, k) => { w.rotation.x = Math.sin(time * 28 + k * Math.PI) * 0.9; });
        g.b.group.rotation.y = -Math.atan2(g.vz, g.vx);
      } else if (!g.gone) {
        g.x = g.hx; g.z = g.hz; g.y = g.hy + Math.abs(Math.sin(time * 3 + g.hx)) * 0.03;
        g.b.wings.forEach((w) => { w.rotation.x = 0; });
        if (Math.random() < dt * 0.4) g.b.group.rotation.y = rand(0, 6.28);
      }
      g.b.group.position.set(g.x, g.y, g.z);
      g.b.group.visible = near && (!g.gone || g.fly > 0) && g.y < Y + 40;
    }

    // Playmate pup inside pipica4.
    if (playmate.tagCd > 0) playmate.tagCd -= dt;
    const inPip = dog.x > PP.x0 && dog.x < PP.x1 && dog.z > PP.z0 && dog.z < PP.z1;
    if (!quests.playmate && inPip && ctx.offLeash() && playmate.tagCd <= 0 && dist(dog, playmate) < 2.2) {
      playmate.tagCd = 1.4;
      playmate.tags++;
      playmate.tx = rand(PP.x0 + 1.4, PP.x1 - 1.4);
      playmate.tz = rand(PP.z0 + 1.4, PP.z1 - 1.4);
      audio.bark();
      if (playmate.tags >= 3) {
        say('playmate', 'Guau guau! Quina carrera!', 2.0, 'win');
        finishQuest('playmate', 'HARBOR TAG', 4);
      } else {
        say('playmate', playmate.tags === 1 ? 'Tag! Catch me!' : 'Again, again!', 1.4, 'paper');
      }
    }
    playmate.t -= dt;
    if (playmate.t <= 0) {
      playmate.t = rand(1.1, 2.8);
      playmate.tx = rand(PP.x0 + 1.5, PP.x1 - 1.5);
      playmate.tz = rand(PP.z0 + 1.5, PP.z1 - 1.5);
    }
    const pdx = playmate.tx - playmate.x, pdz = playmate.tz - playmate.z, pdd = Math.hypot(pdx, pdz);
    const psp = pdd > 0.35 ? (inPip && ctx.offLeash() ? 4.4 : 2.2) : 0;
    if (pdd > 0.35) {
      playmate.x += (pdx / pdd) * psp * dt;
      playmate.z += (pdz / pdd) * psp * dt;
      playmate.heading = angLerp(playmate.heading, Math.atan2(pdz, pdx), dt * 8);
    }
    playmateM.group.position.set(playmate.x, Y, playmate.z);
    playmateM.group.rotation.y = -playmate.heading;
    playmateM.animate(time + 1, { speed: psp, dig: false, peeing: false, wag: 0.9, air: false });

    // Explore both pontoons.
    if (!pontoons.a && dog.x >= L.pontoonA.x0 && dog.x <= L.pontoonA.x1 && dog.z <= L.pontoonA.zMax) {
      pontoons.a = true;
      boatsCount = Number(pontoons.a) + Number(pontoons.b);
      ctx.onDone?.('marina:pontoonA');
      ctx.addBones(2);
      ctx.bumpGoal('marina_boats', boatsCount);
    }
    if (!pontoons.b && dog.x >= L.pontoonB.x0 && dog.x <= L.pontoonB.x1 && dog.z <= L.pontoonB.zMax) {
      pontoons.b = true;
      boatsCount = Number(pontoons.a) + Number(pontoons.b);
      ctx.onDone?.('marina:pontoonB');
      ctx.addBones(2);
      ctx.bumpGoal('marina_boats', boatsCount);
    }

    // Breakwater lighthouse reach goal.
    if (!lighthouseDone && dist(dog, L.lighthouse) < 6) {
      lighthouseDone = true;
      ctx.onDone?.('marina:lighthouse');
      hud.shout('FAR DEL PORT!', 'good');
      ctx.humanSay('What a view back toward the beach!', 2.4, 'win');
      ctx.addBones(5);
      ctx.burst(L.lighthouse.x, L.breakwaterY + 2, L.lighthouse.z, 0x5eea8c, 20, 3, 4, 0.9, 6);
      ctx.completeGoal('marina_lighthouse');
    }
  };

  const pickup = () => {
    if (dog.carrying) return false;
    if (!quests.buoy && !buoy.held && dist(dog, buoy) < 1.2) {
      buoy.held = true;
      dog.carrying = 'buoy';
      audio.pickup();
      hud.banner('Take the lifebuoy to the sailor on the east pontoon', 'news');
      return true;
    }
    return false;
  };

  const drop = (fx: number, fz: number) => {
    if (!isMarinaItem(dog.carrying)) return false;
    dog.carrying = null;
    buoy.held = false;
    buoy.x = fx;
    buoy.z = fz;
    audio.click();
    if (!quests.buoy && dist({ x: fx, z: fz }, L.sailor) < 3.4) {
      say('sailor', 'Perfecte, gràcies campiona!', 2.2, 'win');
      finishQuest('buoy', 'LIFEBUOY RETURNED', 4);
    }
    return true;
  };

  const bark = () => {
    if (kickabout.bark()) return;
    if (quests.gulls) return;
    if (dist(dog, L.cratePos) > 7 || !gulls.some((g) => !g.gone)) return;
    for (const g of gulls) {
      const a = rand(0, Math.PI * 2);
      g.vx = Math.cos(a) * rand(3, 5);
      g.vz = Math.sin(a) * rand(3, 5) - 2;
      g.vy = rand(4, 6);
      g.fly = 8;
      g.gone = true;
    }
    audio.flutter(L.cratePos);
    audio.gull(L.cratePos);
    ctx.completeGoal('birds');
    say('fisherman', 'Així! Moltes gràcies!', 2.2, 'win');
    finishQuest('gulls', 'CRATES GUARDED', 4);
  };

  const onWhirl = (_poleX: number, _poleZ: number) => false;

  const prompt = (): { key: string; label: string } | null => {
    const mp = kickabout.prompt();
    if (mp) return mp;
    if (!dog.carrying && !quests.buoy && !buoy.held && dist(dog, buoy) < 1.2) {
      return { key: 'G', label: 'Pick up the lifebuoy' };
    }
    if (!quests.gulls && dist(dog, L.cratePos) < 6 && gulls.some((g) => !g.gone)) {
      return { key: 'E', label: 'Scatter the crate gulls' };
    }
    return null;
  };

  const banner = (): string | null => (
    swell.active ? 'Llevant swell! Get down the ramp onto the quay!' : null
  );

  const reset = () => {
    buoy.held = false;
    buoy.x = L.buoyPos.x;
    buoy.z = L.buoyPos.z;
    playmate.tagCd = 0;
    swell.reset();
    for (const m of swellMeshes) m.visible = false;
    kickabout.reset();
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('marina:buoy')) { quests.buoy = true; buoyM.visible = false; }
    if (doneKeys.has('marina:gulls')) {
      quests.gulls = true;
      for (const g of gulls) { g.gone = true; g.fly = 0; g.b.group.visible = false; }
    }
    if (doneKeys.has('marina:playmate')) { quests.playmate = true; playmate.tags = 3; }
    if (doneKeys.has('marina:pontoonA')) pontoons.a = true;
    if (doneKeys.has('marina:pontoonB')) pontoons.b = true;
    if (doneKeys.has('marina:lighthouse')) lighthouseDone = true;
    if (doneKeys.has('marina:wake')) wakeDone = true;
    kickabout.restore(doneKeys);
    doneCount = Number(quests.buoy) + Number(quests.gulls) + Number(quests.playmate);
    boatsCount = Number(pontoons.a) + Number(pontoons.b);
  };

  return {
    update,
    pickup,
    drop,
    bark,
    onWhirl,
    prompt,
    banner,
    busy: () => kickabout.active || swell.active,
    wakeActive: () => swell.active,
    reset,
    restore,
    quests: () => ({ ...quests, lighthouse: lighthouseDone, swell: wakeDone, kickabout: kickabout.state.wonOnce, pontoons: { ...pontoons } }),
    bubbles: () => [
      { id: 'sailor', x: L.sailor.x, y: L.pontoonY + 2.1, z: L.sailor.z },
      { id: 'fisherman', x: L.fisherman.x, y: Y + 2.1, z: L.fisherman.z },
      { id: 'playmate', x: playmate.x, y: Y + 1.0, z: playmate.z },
      { id: 'kids', x: kickabout.bubbleAt().x, y: Y + 1.6, z: kickabout.bubbleAt().z },
    ],
    debug: {
      buoy, gulls, playmate, pontoons, kickabout, swell,
      get lighthouseDone() { return lighthouseDone; },
      get wakeDone() { return wakeDone; },
    },
  };
}

export type MarinaLife = ReturnType<typeof createMarinaLife>;
