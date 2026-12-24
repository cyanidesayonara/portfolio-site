/*
  Pep Ventura at runtime (district id `progres`: Carrer de la República Argentina and Plaça dels
  Països Catalans): the kid's lost stuffed toy, the neighbor feeding pigeons on a bench, and the
  commuter whose metro card fell somewhere down the street.
*/
import * as THREE from 'three';
import { makePerson, makeBird, M, box, sphere, shadowed, placeInMouth, type MouthPose } from './models';
import { collapseRig } from './bake';
import { QuietState, WaitingState } from './quietLogic';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { TelegraphPool } from './telegraph';

export type PepVenturaItem = 'pvToy' | 'pvCard';
export const isPepVenturaItem = (c: string | null): c is PepVenturaItem => c === 'pvToy' || c === 'pvCard';

type P = { x: number; z: number };

/** Positions in world coordinates (the square is x 198..228, z 156..186; the street x 209..217). */
export const PV_QUESTS = {
  center: { x: 213, z: 120 },
  kid: { x: 207.6, z: 165.2 },
  toy: { x: 214.6, z: 96 },
  feeder: { x: 223, z: 166 },
  pigeons: { x: 220.6, z: 166 },
  commuter: { x: 218.8, z: 168.2 },
  card: { x: 211.4, z: 45 },
} as const;

/** Keep still within 3.2 m of the pigeons for 6 s; a bark within 12 m scatters them. */
export const PIGEON_QUIET = { radius: 3.2, time: 6, startle: 12 } as const;
/** The commuter waits 90 s once Millie has heard them, then takes the next train and is back 15 s later. */
export const COMMUTER_PATIENCE = 90;
export const COMMUTER_AWAY = 15;

export interface PepVenturaCtx {
  scene: THREE.Scene;
  hud: Hud;
  audio: WalkAudio;
  telegraphs: TelegraphPool;
  dog: { x: number; y: number; z: number; vx: number; vz: number; heading: number; carrying: string | null; mouth?: MouthPose };
  floor: (x: number, z: number) => number;
  addBones: (n: number, why?: string) => void;
  bumpGoal: (id: string, n: number) => void;
  onDone?: (key: string) => void;
  burst: (x: number, y: number, z: number, color: number, n?: number, spd?: number, up?: number, life?: number, g?: number) => void;
}

const VIEW = 95;
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);

/** A small stuffed bear. */
function makeToy() {
  const g = new THREE.Group();
  const fur = M(0xb07a4a, 0.9);
  const body = sphere(0.13, fur);
  body.scale.set(1, 1.15, 0.9);
  body.position.y = 0.13;
  const head = sphere(0.1, fur);
  head.position.y = 0.32;
  const earL = sphere(0.04, fur);
  earL.position.set(-0.07, 0.4, 0);
  const earR = earL.clone();
  earR.position.x = 0.07;
  const snout = sphere(0.04, M(0xe8d2b0, 0.9));
  snout.position.set(0, 0.31, 0.09);
  g.add(body, head, earL, earR, snout);
  shadowed(g);
  collapseRig(g);
  return g;
}

/** A transit card: thin, white with a purple stripe. */
function makeCard() {
  const g = new THREE.Group();
  const c = box(0.17, 0.012, 0.11, M(0xf4f1ea, 0.5));
  c.position.y = 0.006;
  const stripe = box(0.17, 0.014, 0.03, M(0x9b2d8f, 0.5));
  stripe.position.set(0, 0.007, -0.03);
  g.add(c, stripe);
  collapseRig(g);
  return g;
}

export function createPepVenturaLife(ctx: PepVenturaCtx) {
  const Q = PV_QUESTS;
  const { scene, hud, audio, dog } = ctx;
  const Y = (p: P) => ctx.floor(p.x, p.z);
  const all: THREE.Object3D[] = [];
  const add = <T extends THREE.Object3D>(o: T) => { scene.add(o); all.push(o); return o; };
  const person = (look: Parameters<typeof makePerson>[0], at: P, heading: number) => {
    const m = makePerson(look);
    m.group.position.set(at.x, Y(at), at.z);
    m.group.rotation.y = -heading;
    add(collapseRig(m.group));
    return m;
  };
  const hold = (obj: THREE.Object3D, off: readonly [number, number, number] = [0.04, -0.05, 0], euler?: readonly [number, number, number]) => {
    if (dog.mouth) placeInMouth(obj, dog.mouth, off, euler);
    else { obj.position.set(dog.x + Math.cos(dog.heading) * 0.55, dog.y + 0.55, dog.z + Math.sin(dog.heading) * 0.55); obj.rotation.set(euler?.[0] ?? 0, -dog.heading + (euler?.[1] ?? 0), euler?.[2] ?? 0); }
  };

  const quests = { toy: false, pigeons: false, card: false };
  let doneCount = 0;
  const finishQuest = (k: keyof typeof quests, msg: string, reward: number) => {
    if (quests[k]) return;
    quests[k] = true;
    doneCount++;
    ctx.onDone?.(`progres:${k}`);
    ctx.addBones(reward, msg);
    ctx.bumpGoal('progres_quests', doneCount);
  };

  const saidT: Record<string, number> = {};
  const say = (id: string, text: string, ttl = 2, tone: 'paper' | 'win' | 'loud' = 'paper', every = 0) => {
    if (every && (saidT[id] ?? 0) > 0) return;
    saidT[id] = every;
    hud.say(id, text, ttl, tone);
  };

  // ---- People ----
  const kid = person({ top: 0xffb020, trousers: 0x3d73c7, hair: 0x2a1d14, hairStyle: 'ponytail', prop: 'none', shorts: true, height: 0.66 }, Q.kid, Math.PI / 2);
  const feeder = person({ top: 0x6b7f9e, trousers: 0x3a3f4a, hair: 0xd8d8d8, hairStyle: 'bun', prop: 'none', height: 0.95 }, Q.feeder, Math.PI);
  const commuter = person({ top: 0x2a2f3d, trousers: 0x40455c, hair: 0x6b4026, hairStyle: 'short', prop: 'bag' }, Q.commuter, Math.PI);

  // Pigeons that come down to the feeder as Millie keeps still: they sit off to the side until then.
  const pigeons = Array.from({ length: 5 }, (_, i) => {
    const b = makeBird('pigeon');
    add(collapseRig(b.group));
    const a = (i / 5) * Math.PI * 1.4 - 0.7;
    const home = { x: Q.pigeons.x - 0.5 + Math.cos(a) * 1.1, z: Q.pigeons.z + Math.sin(a) * 1.3 };
    const perch = { x: Q.pigeons.x - 5 + i * 0.9, z: Q.pigeons.z + 8 + (i % 2) * 0.7 }; // up on the square's far edge
    return { b, home, perch, k: 0 };
  });

  // ---- Props and state ----
  const toyM = add(makeToy());
  const toy: P & { held: boolean } = { x: Q.toy.x, z: Q.toy.z, held: false };
  const cardM = add(makeCard());
  const card: P & { held: boolean } = { x: Q.card.x, z: Q.card.z, held: false };
  const feed = new QuietState(PIGEON_QUIET.radius, PIGEON_QUIET.time, PIGEON_QUIET.startle);
  const wait = new WaitingState(COMMUTER_PATIENCE, COMMUTER_AWAY);

  const update = (dt: number, time: number) => {
    for (const k in saidT) saidT[k] -= dt;
    const near = dist(dog, Q.center) < VIEW;
    for (const o of all) o.visible = near;
    if (!near) return;

    kid.animate(time, { speed: 0, pose: 'stand' });
    feeder.animate(time + 1.3, { speed: 0, pose: 'sit' });
    commuter.animate(time + 0.4, { speed: 0, pose: 'stand' });
    commuter.group.visible = wait.here;

    // Quest 1: the kid's stuffed toy, dropped down the street.
    if (!quests.toy && !toy.held && dist(dog, Q.kid) < 4.5) say('pvKid', 'He perdut l’osset baixant pel carrer!', 2.4, 'paper', 10);
    if (toy.held) {
      hold(toyM, [0.04, -0.08, 0]);
    } else {
      toyM.position.set(toy.x, Y(toy), toy.z);
      toyM.rotation.set(0, 0, 0);
    }

    // Quest 2: keep still by the pigeon feeder until the birds come down.
    {
      const d = dist(dog, Q.pigeons);
      if (!quests.pigeons && d < 7) say('pvFeeder', 'Xxt… si et quedes quieta, baixaran.', 2.4, 'paper', 12);
      if (feed.step(dt, d, Math.hypot(dog.vx, dog.vz))) {
        say('pvFeeder', 'Mira quants coloms! Ets un sol.', 2.4, 'win');
        audio.chime();
        ctx.burst(Q.pigeons.x, Y(Q.pigeons) + 1.0, Q.pigeons.z, 0xb9c0cc, 14, 2, 2, 0.6, 4);
        finishQuest('pigeons', 'PIGEONS SETTLED', 4);
      }
      if (!quests.pigeons && d <= PIGEON_QUIET.radius + 2) {
        ctx.telegraphs.ring(Q.pigeons.x, Y(Q.pigeons) + 0.05, Q.pigeons.z, PIGEON_QUIET.radius, feed.frac, 0xb9c0cc);
      }
      pigeons.forEach((p, i) => {
        const want = quests.pigeons || feed.frac > (i + 0.5) / pigeons.length ? 1 : 0;
        p.k += (want - p.k) * Math.min(1, dt * 2.5);
        const x = p.perch.x + (p.home.x - p.perch.x) * p.k;
        const z = p.perch.z + (p.home.z - p.perch.z) * p.k;
        const hop = Math.sin(p.k * Math.PI) * 1.6;
        const pecking = p.k > 0.95 ? Math.max(0, Math.sin(time * 6 + i * 1.7)) * 0.03 : 0;
        p.b.group.position.set(x, Y({ x, z }) + hop - pecking, z);
        p.b.group.rotation.y = Math.atan2(p.home.x - p.perch.x, p.home.z - p.perch.z) * (p.k > 0.95 ? 0.3 : 1) + i;
      });
    }

    // Quest 3: the commuter's metro card, lost down the street, before they give up and go.
    {
      const ev = wait.step(dt);
      if (ev === 'left') {
        say('pvCommuter', 'No hi ha manera. Agafo el següent i torno.', 2.6, 'paper');
        audio.whoosh(0.3);
      }
      if (ev === 'back') say('pvCommuter', 'Torno a buscar la targeta…', 2.2, 'paper');
      if (!quests.card && wait.here && dist(dog, Q.commuter) < 5) {
        wait.ask();
        const hurry = wait.left !== null && wait.left < 30;
        say('pvCommuter', hurry ? 'Perdré el metro… on deu ser, la targeta?' : 'Se m’ha caigut la targeta baixant el carrer!', 2.4, 'paper', 10);
      }
      if (card.held) {
        hold(cardM, [0.04, -0.03, 0]);
      } else {
        cardM.position.set(card.x, Y(card) + 0.01, card.z);
        cardM.rotation.set(0, 0, 0);
      }
    }
  };

  const pickup = () => {
    if (!quests.toy && !toy.held && dist(dog, toy) < 1.2) {
      toy.held = true;
      dog.carrying = 'pvToy';
      audio.pickup();
      hud.banner('Take the toy back to the kid at the playground', 'news');
      return true;
    }
    if (!quests.card && !card.held && dist(dog, card) < 1.2) {
      card.held = true;
      dog.carrying = 'pvCard';
      audio.pickup();
      hud.banner('Take the card to the commuter at the metro stairs', 'news');
      return true;
    }
    return false;
  };

  const drop = (fx: number, fz: number) => {
    if (dog.carrying === 'pvToy') {
      toy.held = false;
      toy.x = fx;
      toy.z = fz;
      if (!quests.toy && dist({ x: fx, z: fz }, Q.kid) < 3.2) {
        toy.x = Q.kid.x + 0.5;
        toy.z = Q.kid.z;
        say('pvKid', 'El meu osset! Gràcies, gosseta!', 2.4, 'win');
        ctx.burst(Q.kid.x, Y(Q.kid) + 1.2, Q.kid.z, 0xffc93c, 14, 2.2, 2.2, 0.6, 5);
        audio.chime();
        finishQuest('toy', 'TOY RETURNED', 4);
      }
    } else if (dog.carrying === 'pvCard') {
      card.held = false;
      card.x = fx;
      card.z = fz;
      if (!quests.card && wait.here && dist({ x: fx, z: fz }, Q.commuter) < 3.2) {
        card.x = Q.commuter.x - 0.4;
        card.z = Q.commuter.z;
        cardM.visible = false;
        all.splice(all.indexOf(cardM), 1);
        wait.left = null;
        say('pvCommuter', 'La meva targeta! Encara arribo!', 2.4, 'win');
        audio.chime();
        finishQuest('card', 'CARD RETURNED', 4);
      }
    } else {
      return false;
    }
    dog.carrying = null;
    audio.click();
    return true;
  };

  const bark = (): boolean => {
    if (dist(dog, Q.center) >= VIEW) return false;
    if (!quests.pigeons && feed.bark(dist(dog, Q.pigeons))) {
      say('pvFeeder', 'Ai, els has espantat!', 2.2, 'paper');
      audio.flutter();
      return false; // the bark still counts as a bark everywhere else
    }
    return false;
  };

  const prompt = (): string | null => {
    if (dog.carrying) return null;
    if (!quests.toy && !toy.held && dist(dog, toy) < 1.2) return 'Pick up the toy';
    if (!quests.card && !card.held && dist(dog, card) < 1.2) return 'Pick up the metro card';
    return null;
  };

  const reset = () => {
    toy.held = false;
    toy.x = quests.toy ? Q.kid.x + 0.5 : Q.toy.x;
    toy.z = quests.toy ? Q.kid.z : Q.toy.z;
    card.held = false;
    if (!quests.card) { card.x = Q.card.x; card.z = Q.card.z; }
    if (!quests.pigeons) feed.t = 0;
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('progres:toy')) { quests.toy = true; toy.x = Q.kid.x + 0.5; toy.z = Q.kid.z; }
    if (doneKeys.has('progres:pigeons')) { quests.pigeons = true; feed.done = true; }
    if (doneKeys.has('progres:card')) {
      quests.card = true;
      cardM.visible = false;
      const i = all.indexOf(cardM);
      if (i >= 0) all.splice(i, 1);
    }
    doneCount = Number(quests.toy) + Number(quests.pigeons) + Number(quests.card);
  };

  return {
    update,
    pickup,
    drop,
    bark,
    prompt,
    reset,
    restore,
    quests: () => ({ ...quests }),
    bubbles: () => [
      { id: 'pvKid', x: Q.kid.x, y: Y(Q.kid) + 1.4, z: Q.kid.z },
      { id: 'pvFeeder', x: Q.feeder.x, y: Y(Q.feeder) + 1.6, z: Q.feeder.z },
      { id: 'pvCommuter', x: Q.commuter.x, y: Y(Q.commuter) + 2.1, z: Q.commuter.z },
    ],
    debug: { toy, card, feed, wait, pigeons },
  };
}

export type PepVenturaLife = ReturnType<typeof createPepVenturaLife>;
