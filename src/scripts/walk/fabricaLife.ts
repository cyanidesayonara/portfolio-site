/*
  La Fàbrica at runtime: the baker's lost bread bag, the kid's ball herded across
  the avenue, the Ferreteria's roller shutter, the chimney sniff, the seventh
  pipicà's resident dog, and the morning delivery rush: workers running hand trucks of crates
  down the avenue.
*/
import * as THREE from 'three';
import { holdAt, makePerson, makeDog, M, box, cyl, sphere, shadowed, placeInMouth, type MouthPose, type Reach } from './models';
import { collapseRig } from './bake';
import { FABRICA } from './fabrica';
import { FABRICA_GROUND_Y, clampFabrica } from './fabricaGeom';
import {
  BinRushState, V1_BIN_RUSH_LAYOUT, ShutterState, SHUTTER_BARK_R,
  type BinRushLayout,
} from './fabricaLogic';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { FeelState, TelegraphPool } from './telegraph';

export type FabricaItem = 'fabricaBread';
export const isFabricaItem = (c: string | null): c is FabricaItem => c === 'fabricaBread';

type P = { x: number; z: number };
type Rect = { x0: number; x1: number; z0: number; z1: number };

export interface FabricaLayout {
  groundY: number;
  viewRadius: number;
  center: P;
  pipica: Rect;
  baker: P;
  breadPos: P;
  kid: P;
  ballPos: P;
  shop: P;
  shopkeeper: P;
  chimney: P;
  shutterZOffset?: number;
  bins: BinRushLayout;
  clampBall?: (x: number, z: number) => P;
}

export const V1_FABRICA_LAYOUT: FabricaLayout = {
  groundY: FABRICA_GROUND_Y,
  viewRadius: 110,
  center: FABRICA.center,
  pipica: FABRICA.pipica,
  baker: FABRICA.baker,
  breadPos: FABRICA.breadPos,
  kid: FABRICA.kid,
  ballPos: FABRICA.ballPos,
  shop: FABRICA.shop,
  shopkeeper: FABRICA.shopkeeper,
  chimney: FABRICA.chimney,
  shutterZOffset: -0.12,
  bins: V1_BIN_RUSH_LAYOUT,
  clampBall: clampFabrica,
};

export interface FabricaCtx {
  scene: THREE.Scene;
  hud: Hud;
  audio: WalkAudio;
  telegraphs: TelegraphPool;
  feel: FeelState;
  dog: { x: number; y: number; z: number; vx: number; vz: number; heading: number; carrying: string | null; mouth?: MouthPose };
  humanSay: (text: string, ttl?: number, tone?: 'paper' | 'win' | 'loud') => void;
  addBones: (n: number, why?: string) => void;
  completeGoal: (id: string) => void;
  bumpGoal: (id: string, n: number) => void;
  onDone?: (key: string) => void;
  burst: (x: number, y: number, z: number, color: number, n?: number, spd?: number, up?: number, life?: number, g?: number) => void;
  offLeash: () => boolean;
  canStartThreat?: () => boolean;
  onHitDog?: (vx: number, vz: number, vy?: number) => void;
  layout?: FabricaLayout;
}

const CHIMNEY_SNIFF_R = 3.4;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const angLerp = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

/** The top ends of the hand truck's two rails, as its worker holds them. */
const RAILS: Reach = [holdAt(0.47, 1.08, -0.22, [-0.34, 0.94, 0]), holdAt(0.47, 1.08, 0.22, [-0.34, 0.94, 0])];
/** A green wheelie recycling container that tumbles end over end. */
/**
 * A delivery worker in a hi-vis vest running a hand truck stacked with crates down the avenue
 * (the morning delivery rush). Faces -z, the way the rush runs; the worker is animated.
 */
function makeDeliveryTrolley() {
  const g = new THREE.Group();
  const worker = makePerson({ top: 0xff8a1a, trousers: 0x2a2f3d, hair: 0x2a1d14, hairStyle: 'short', shoes: 0x2a2f3d, prop: 'none' });
  worker.group.rotation.y = Math.PI / 2; // the model faces +x; turn it to face -z
  worker.group.position.z = 0.55;
  g.add(worker.group);
  const truck = new THREE.Group();
  truck.position.z = -0.35;
  truck.rotation.x = -0.35; // tipped back onto its wheels
  const frameM = M(0x3a3f48, 0.5, 0.5);
  for (const s of [-1, 1]) {
    const rail = box(0.04, 1.2, 0.04, frameM);
    rail.position.set(s * 0.22, 0.6, 0.1);
    truck.add(rail);
    const wheel = cyl(0.12, 0.12, 0.06, M(0x22262e, 0.8), 8);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(s * 0.26, 0.12, 0.12);
    truck.add(wheel);
  }
  const plate = box(0.5, 0.03, 0.22, frameM);
  plate.position.set(0, 0.03, -0.05);
  truck.add(plate);
  const crateCols = [0x2f7d3a, 0x3d73c7, 0xb5700a];
  for (let i = 0; i < 3; i++) {
    const crate = box(0.46, 0.3, 0.34, M(crateCols[i], 0.7));
    crate.position.set(0, 0.2 + i * 0.32, -0.08);
    truck.add(crate);
  }
  g.add(truck);
  shadowed(g);
  g.visible = false;
  return { group: g, worker };
}

function makeBreadBag() {
  const g = new THREE.Group();
  const bag = box(0.32, 0.22, 0.16, M(0xe9d7b0, 0.85));
  bag.position.y = 0.11;
  const loaf = box(0.12, 0.08, 0.46, M(0xc98a3e, 0.7));
  loaf.position.set(0.04, 0.24, 0);
  loaf.rotation.x = 0.25;
  g.add(bag, loaf);
  shadowed(g);
  collapseRig(g);
  return g;
}

function makeKidBall() {
  const g = new THREE.Group();
  g.add(sphere(0.16, M(0xe5487a, 0.5), 12, 10));
  shadowed(g);
  collapseRig(g);
  return g;
}

function makeShutter() {
  const g = new THREE.Group();
  const slats = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.0, 0.05), M(0x9aa1a8, 0.45, 0.4));
  slats.position.y = -1.5; // pivot at the top so scaling lowers it from the housing
  const holder = new THREE.Group();
  holder.add(slats);
  const housing = box(5.4, 0.36, 0.3, M(0x6d7278, 0.5, 0.3));
  housing.position.y = 0.18;
  g.add(holder, housing);
  return { group: g, holder };
}

/** Instantiates and updates La Fàbrica's runtime life, quests, and the bin rush. */
export function createFabricaLife(ctx: FabricaCtx) {
  const L = ctx.layout ?? V1_FABRICA_LAYOUT;
  const Y = L.groundY;
  const VIEW = L.viewRadius;
  const clampBall = L.clampBall ?? clampFabrica;
  const inPipica = (x: number, z: number) =>
    x > L.pipica.x0 && x < L.pipica.x1 && z > L.pipica.z0 && z < L.pipica.z1;
  const { scene, hud, audio, dog } = ctx;
  const all: THREE.Object3D[] = [];
  const add = <T extends THREE.Object3D>(o: T) => { scene.add(o); all.push(o); return o; };
  const person = (look: Parameters<typeof makePerson>[0], x: number, z: number, heading: number) => {
    const m = makePerson(look);
    m.group.position.set(x, Y, z);
    m.group.rotation.y = -heading;
    add(collapseRig(m.group));
    return m;
  };
  const hold = (obj: THREE.Object3D, off: readonly [number, number, number] = [0.04, -0.04, 0], euler?: readonly [number, number, number]) => {
    if (dog.mouth) placeInMouth(obj, dog.mouth, off, euler);
    else { obj.position.set(dog.x + Math.cos(dog.heading) * 0.55, dog.y + 0.55, dog.z + Math.sin(dog.heading) * 0.55); obj.rotation.set(euler?.[0] ?? 0, -dog.heading + (euler?.[1] ?? 0), euler?.[2] ?? 0); }
  };

  const quests = { bread: false, ball: false, shutter: false };
  let doneCount = 0;
  let sniffedChimney = false;

  const finishQuest = (k: keyof typeof quests, msg: string, reward: number) => {
    if (quests[k]) return;
    quests[k] = true;
    doneCount++;
    ctx.onDone?.(`fabrica:${k}`);
    ctx.addBones(reward, msg);
    ctx.bumpGoal('fabrica_quests', doneCount);
  };

  const saidT: Record<string, number> = {};
  const say = (id: string, text: string, ttl = 2, tone: 'paper' | 'win' | 'loud' = 'paper', every = 0) => {
    if (every && (saidT[id] ?? 0) > 0) return;
    saidT[id] = every;
    hud.say(id, text, ttl, tone);
  };

  // ---- NPCs ----
  const baker = person(
    { top: 0xf4f1ea, trousers: 0x3a404c, hair: 0x2a1d14, hairStyle: 'short', prop: 'none' },
    L.baker.x, L.baker.z, Math.PI,
  );
  const kid = person(
    { top: 0x1fc9b7, trousers: 0x3d73c7, hair: 0x6b4026, hairStyle: 'ponytail', prop: 'none', shorts: true, height: 0.72 },
    L.kid.x, L.kid.z, Math.PI,
  );
  const shopkeeper = person(
    { top: 0x855c85, trousers: 0x40455c, hair: 0x8a8a8a, hairStyle: 'bald', prop: 'none' },
    L.shopkeeper.x, L.shopkeeper.z, -Math.PI / 2,
  );

  const PP = L.pipica;
  const playmateM = makeDog({
    breed: 'fluffy', fur: 0xf4efe2, dark: 0x2a2624, muzzle: 0xf4efe2, paws: 0xf4efe2, collar: 0xd98c2b, scale: 0.62,
  });
  add(collapseRig(playmateM.group));
  const playmate = { x: (PP.x0 + PP.x1) / 2, z: (PP.z0 + PP.z1) / 2, tx: PP.x1 - 3, tz: PP.z0 + 3, heading: 0, t: 1.0 };

  // ---- Props ----
  const breadM = add(makeBreadBag());
  const bread = { x: L.breadPos.x, z: L.breadPos.z, held: false };

  const ballM = add(makeKidBall());
  const kball = { x: L.ballPos.x, z: L.ballPos.z, vx: 0, vz: 0 };

  const shutter = new ShutterState();
  const shutterM = makeShutter();
  shutterM.group.position.set(L.shop.x, Y + 3.2, L.shop.z + (L.shutterZOffset ?? -0.12));
  add(shutterM.group);

  const binRush = new BinRushState(L.bins);
  const trolleys = L.bins.lanes.map(() => {
    const m = makeDeliveryTrolley();
    scene.add(m.group);
    return m;
  });
  const binMeshes = trolleys.map((t) => t.group);
  let autoRushUsed = false;

  const startRush = (why: 'walk' | 'bark') => {
    binRush.start(dog.x);
    hud.shout('DELIVERY RUSH!', 'loud');
    ctx.humanSay(why === 'walk' ? 'Here come the morning deliveries!' : 'Millie, the trolleys!', 2.2, 'loud');
    hud.toast('Delivery rush', 'Hand trucks are coming down the avenue at full tilt. Duck into the tree line down the middle!', '#ff6b5a', 4);
    audio.whoosh(0.8);
    ctx.feel.kick(0.22);
  };

  const update = (dt: number, time: number) => {
    for (const k in saidT) saidT[k] -= dt;
    const near = dist(dog, L.center) < VIEW;
    for (const o of all) o.visible = near;
    if (!near) {
      if (binRush.active) binRush.reset();
      for (const bm of binMeshes) bm.visible = false;
      return;
    }

    baker.animate(time, { speed: 0, pose: 'stand' });
    kid.animate(time + 1.3, { speed: 0, pose: 'stand' });
    shopkeeper.animate(time + 2.1, { speed: 0, pose: 'stand' });

    // Goal: sniff out the old chimney.
    if (!sniffedChimney && dist(dog, L.chimney) < CHIMNEY_SNIFF_R) {
      sniffedChimney = true;
      ctx.onDone?.('fabrica:chimney');
      ctx.addBones(3, 'OLD CHIMNEY');
      ctx.completeGoal('fabrica_chimney');
      ctx.humanSay('That chimney is older than the whole street.', 2.4, 'paper');
    }

    // Quest 1: the baker's bread bag.
    if (!quests.bread && !bread.held && dist(dog, L.baker) < 4.5) {
      say('baker', 'Algú ha perdut una bossa de pa al final de l’avinguda!', 2.4, 'paper', 10);
    }
    if (bread.held) {
      hold(breadM, [0.04, -0.05, 0]);
    } else {
      breadM.position.set(bread.x, Y + (quests.bread ? 0.0 : 0.02 + Math.sin(time * 3) * 0.03), bread.z);
      breadM.rotation.set(0, quests.bread ? 0 : time * 0.9, 0);
    }

    // Quest 2: herd the kid's ball across the avenue into the square.
    {
      const bd = dist(dog, kball);
      if (!quests.ball && bd < 0.6 && Math.hypot(dog.vx, dog.vz) > 0.4) {
        const dx = (kball.x - dog.x) / (bd || 1), dz = (kball.z - dog.z) / (bd || 1);
        kball.vx = dx * 4.0 + dog.vx * 0.5;
        kball.vz = dz * 4.0 + dog.vz * 0.5;
        audio.click();
      }
      kball.vx *= Math.max(0, 1 - dt * 1.7);
      kball.vz *= Math.max(0, 1 - dt * 1.7);
      const c = clampBall(kball.x + kball.vx * dt, kball.z + kball.vz * dt);
      kball.x = c.x;
      kball.z = c.z;
      ballM.position.set(kball.x, Y + 0.16, kball.z);
      ballM.rotation.x += kball.vz * dt * 6;
      ballM.rotation.z -= kball.vx * dt * 6;
      if (!quests.ball && dist(dog, L.kid) < 5) say('kid', 'La meva pilota és a l’altra banda!', 2.2, 'paper', 10);
      if (!quests.ball && dist(kball, L.kid) < 2.0) {
        kball.vx = kball.vz = 0;
        say('kid', 'Gràcies, gosseta!', 2.4, 'win');
        ctx.burst(L.kid.x, Y + 1.0, L.kid.z, 0xe5487a, 14, 2.4, 2.2, 0.6, 5);
        audio.chime();
        finishQuest('ball', 'BALL HERDED', 4);
      }
    }

    // Quest 3: the Ferreteria's shutter comes down as Millie approaches.
    {
      const sd = dist(dog, L.shop);
      if (!quests.shutter && shutter.notice(sd)) {
        say('shopkeeper', 'Tanquem, tanquem! Ja és l’hora.', 2.4, 'paper');
        hud.toast('Ferreteria', 'The shutter is coming down. Bark [E] to ask for one more customer!', '#c2412d', 3.5);
      }
      const ev = shutter.step(dt);
      if (ev.closed) say('shopkeeper', 'Tancat! Torneu més tard.', 2.2, 'paper');
      if (ev.reopened) say('shopkeeper', 'Bé, obro una estoneta més.', 2.0, 'paper');
      shutterM.holder.scale.y = Math.max(0.001, shutter.level);
    }

    // Pipicà 7's resident dog.
    playmate.t -= dt;
    if (playmate.t <= 0) {
      playmate.t = rand(1.3, 3.4);
      playmate.tx = rand(PP.x0 + 1.4, PP.x1 - 1.4);
      playmate.tz = rand(PP.z0 + 1.4, PP.z1 - 1.4);
    }
    const pdx = playmate.tx - playmate.x, pdz = playmate.tz - playmate.z, pdd = Math.hypot(pdx, pdz);
    const psp = pdd > 0.4 ? (inPipica(dog.x, dog.z) && ctx.offLeash() ? 3.8 : 2.1) : 0;
    if (pdd > 0.4) {
      playmate.x += (pdx / pdd) * psp * dt;
      playmate.z += (pdz / pdd) * psp * dt;
      playmate.heading = angLerp(playmate.heading, Math.atan2(pdz, pdx), dt * 8);
    }
    playmateM.group.position.set(playmate.x, Y, playmate.z);
    playmateM.group.rotation.y = -playmate.heading;
    playmateM.animate(time + 3, { speed: psp, dig: false, peeing: false, wag: 0.9, air: false });

    // Chase: the first walk up the avenue meets the delivery rush; after that, bark at the van to start it again.
    if (!autoRushUsed && !binRush.survivedOnce && binRush.canTrigger(dog, !(ctx.canStartThreat?.() ?? true))) {
      autoRushUsed = true;
      startRush('walk');
    }
    const ev = binRush.step(dt, dog);
    if (ev.startedRush) {
      audio.click();
      hud.shout('HERE THEY COME!', 'loud');
    }
    if (ev.nextWave) {
      hud.shout('SECOND DELIVERY!', 'loud');
      audio.whoosh(0.9);
    }
    if (ev.hit) {
      const dx = dog.x - ev.hit.x;
      ctx.onHitDog?.((Math.abs(dx) > 0.15 ? Math.sign(dx) : 1) * 5.2, -3.8, 2.2);
      hud.flash('rgba(255, 90, 54, 0.34)');
      audio.whine();
      audio.stumble();
      ctx.feel.kick(0.34);
      ctx.feel.hitstop(0.08);
      ctx.burst(dog.x, dog.y + 0.45, dog.z, 0xb5700a, 14, 2.6, 2.4, 0.55, 5);
      hud.shout('TROLLEY BUMP!', 'bad');
    }
    if (ev.leftAvenue) hud.shout('THE DELIVERIES RUSH ON WITHOUT YOU', 'bad');
    if (ev.survived) {
      hud.shout('DODGED THE DELIVERIES! +6', 'good');
      audio.goal();
      ctx.feel.kick(0.2);
      ctx.addBones(6);
      ctx.onDone?.('fabrica:bins');
      ctx.completeGoal('fabrica_bins');
      ctx.humanSay('Everyone is in a hurry at delivery time.', 2.0, 'win');
    }

    if (binRush.active) {
      for (let i = 0; i < binRush.bins.length; i++) {
        const b = binRush.bins[i];
        const bm = binMeshes[i];
        if (binRush.phase === 'warning') {
          const fill = clamp(binRush.t / Math.max(0.01, binRush.warnDur) - b.delay * 0.25, 0.08, 1);
          ctx.telegraphs.lane(b.x, L.bins.startZ - 1, b.x, L.bins.endZ + 2, Y + 0.05, 1.7, fill, 0xff5a36);
          bm.visible = true;
          bm.position.set(b.x, Y, L.bins.startZ);
          bm.rotation.set(0, Math.sin(time * 3 + i) * 0.1, 0);
          trolleys[i].worker.animate(time, { speed: 0, pose: 'walk', reach: RAILS });
        } else if (b.active && !b.passed) {
          ctx.telegraphs.lane(b.x, b.z, b.x, L.bins.endZ + 2, Y + 0.05, 1.6, 0.9, 0xff3b2f);
          bm.visible = true;
          bm.position.set(b.x, Y, b.z);
          bm.rotation.set(0, 0, 0);
          trolleys[i].worker.animate(time, { speed: b.speed, pose: 'walk', reach: RAILS });
        } else {
          bm.visible = false;
        }
      }
      ctx.telegraphs.beacon(L.bins.avenue.midX, Y + 0.06, L.bins.beaconZ, 1.4, time, 0x5eea8c);
    } else {
      for (const bm of binMeshes) bm.visible = false;
    }
  };

  const pickup = () => {
    if (!quests.bread && !bread.held && dist(dog, bread) < 1.2) {
      bread.held = true;
      dog.carrying = 'fabricaBread';
      audio.pickup();
      hud.banner('Take the bread bag back to the Forn', 'news');
      return true;
    }
    return false;
  };

  const drop = (fx: number, fz: number) => {
    if (!isFabricaItem(dog.carrying)) return false;
    bread.held = false;
    bread.x = fx;
    bread.z = fz;
    if (!quests.bread && dist({ x: fx, z: fz }, L.baker) < 3.4) {
      bread.x = L.baker.x + 0.3;
      bread.z = L.baker.z - 0.6;
      say('baker', 'El pa de la senyora Rosa! Gràcies, bonica.', 2.4, 'win');
      finishQuest('bread', 'BREAD RETURNED', 4);
    }
    dog.carrying = null;
    audio.click();
    return true;
  };

  const bark = (): boolean => {
    if (dist(dog, L.center) >= VIEW) return false;
    if (!quests.shutter && shutter.bark(dist(dog, L.shop))) {
      say('shopkeeper', 'Ui! Passa, passa, encara és obert.', 2.4, 'win');
      ctx.burst(L.shop.x, Y + 1.6, L.shop.z - 0.8, 0xc2412d, 12, 2.2, 2.0, 0.5, 5);
      audio.chime();
      finishQuest('shutter', 'SHOP STAYS OPEN', 4);
      return true;
    }
    const av = L.bins.avenue, tr = L.bins.trigger;
    if (
      !binRush.active && binRush.cooldown <= 0 && (ctx.canStartThreat?.() ?? true)
      && dog.x >= av.x0 && dog.x <= av.x1 && dog.z >= tr.z0 - 10 && dog.z <= tr.z1
    ) {
      startRush('bark');
      return true;
    }
    return false;
  };

  const prompt = (): string | null => {
    if (!quests.bread && !bread.held && !dog.carrying && dist(dog, bread) < 1.2) return 'Pick up the bread bag';
    return null;
  };

  const barkPrompt = (): string | null => {
    if (!quests.shutter && shutter.phase === 'closing' && dist(dog, L.shop) < SHUTTER_BARK_R) return 'Bark before it shuts';
    const av = L.bins.avenue, tr = L.bins.trigger;
    if (
      !binRush.active && binRush.cooldown <= 0 && (ctx.canStartThreat?.() ?? true)
      && dog.x >= av.x0 && dog.x <= av.x1 && dog.z >= tr.z0 - 10 && dog.z <= tr.z1
    ) {
      return binRush.survivedOnce ? 'Bark at the delivery van again' : 'Bark at the delivery van';
    }
    return null;
  };

  const banner = (): string | null => (
    binRush.active
      ? `Delivery rush (${binRush.wave}/${binRush.maxWaves}): duck into the tree line!`
      : null
  );

  const reset = () => {
    bread.held = false;
    bread.x = quests.bread ? L.baker.x + 0.3 : L.breadPos.x;
    bread.z = quests.bread ? L.baker.z - 0.6 : L.breadPos.z;
    if (!quests.ball) {
      kball.x = L.ballPos.x;
      kball.z = L.ballPos.z;
    }
    kball.vx = kball.vz = 0;
    shutter.reset(quests.shutter);
    binRush.reset();
    autoRushUsed = false;
    for (const bm of binMeshes) bm.visible = false;
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('fabrica:bread')) {
      quests.bread = true;
      bread.x = L.baker.x + 0.3;
      bread.z = L.baker.z - 0.6;
    }
    if (doneKeys.has('fabrica:ball')) {
      quests.ball = true;
      kball.x = L.kid.x + 0.9;
      kball.z = L.kid.z;
    }
    if (doneKeys.has('fabrica:shutter')) {
      quests.shutter = true;
      shutter.reset(true);
    }
    if (doneKeys.has('fabrica:chimney')) sniffedChimney = true;
    if (doneKeys.has('fabrica:bins')) binRush.survivedOnce = true;
    doneCount = Number(quests.bread) + Number(quests.ball) + Number(quests.shutter);
  };

  return {
    update,
    pickup,
    drop,
    bark,
    prompt,
    barkPrompt,
    banner,
    reset,
    restore,
    busy: () => binRush.active,
    binsActive: () => binRush.active,
    quests: () => ({ ...quests }),
    bubbles: () => [
      { id: 'baker', x: L.baker.x, y: Y + 2.1, z: L.baker.z },
      { id: 'kid', x: L.kid.x, y: Y + 1.6, z: L.kid.z },
      { id: 'shopkeeper', x: L.shopkeeper.x, y: Y + 2.1, z: L.shopkeeper.z },
    ],
    debug: {
      binRush,
      shutter,
      bread,
      kball,
      playmate,
      get sniffedChimney() { return sniffedChimney; },
      startBins: () => {
        if (binRush.active || !(ctx.canStartThreat?.() ?? true)) return false;
        binRush.start(dog.x);
        return true;
      },
    },
  };
}


export type FabricaLife = ReturnType<typeof createFabricaLife>;
