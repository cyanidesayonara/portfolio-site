/*
  The beach toward Montgat at runtime (the quiet west end of the sand): two kids who want a
  moat dug round their sandcastle, a sunbather whose flip-flop the waves took, and two anglers
  at the water's edge who need quiet for a bite.
*/
import * as THREE from 'three';
import { makePerson, makeFishingRod, makeTowel, makeBeachUmbrella, M, box, cyl, shadowed, placeInMouth, type MouthPose } from './models';
import { collapseRig } from './bake';
import { DigSpotsState, QuietState } from './quietLogic';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { TelegraphPool } from './telegraph';

export type MontgatItem = 'mgFlipflop';
export const isMontgatItem = (c: string | null): c is MontgatItem => c === 'mgFlipflop';

type P = { x: number; z: number };

/** Positions in world coordinates. The waterline is at z -58.3; the promenade starts at z -10. */
export const MONTGAT_QUESTS = {
  center: { x: -150, z: -44 },
  castle: { x: -150, z: -40 },
  kids: [{ x: -147.9, z: -39.3 }, { x: -152.2, z: -41.4 }],
  moat: [{ x: -150, z: -38.2 }, { x: -151.6, z: -40.9 }, { x: -148.4, z: -40.9 }],
  sunbather: { x: -124, z: -33 },
  /** The flip-flop drifts along the shallows between x0 and x1 at this z. */
  flipflop: { x0: -133, x1: -119, z: -60.2 },
  anglers: [{ x: -176, z: -56.4 }, { x: -171, z: -56.7 }],
  quiet: { x: -173.5, z: -54.6 },
} as const;

/** Keep still within 4 m behind the anglers for 6 s; a bark within 14 m scares the fish off. */
export const ANGLER_QUIET = { radius: 4, time: 6, startle: 14 } as const;

export interface MontgatCtx {
  scene: THREE.Scene;
  hud: Hud;
  audio: WalkAudio;
  telegraphs: TelegraphPool;
  dog: { x: number; y: number; z: number; vx: number; vz: number; heading: number; carrying: string | null; digging: boolean; onGround: boolean; mouth?: MouthPose };
  floor: (x: number, z: number) => number;
  waterY: number;
  /** Make a round prop solid (the sandcastle). */
  block: (x: number, z: number, r: number, top: number) => void;
  addBones: (n: number, why?: string) => void;
  bumpGoal: (id: string, n: number) => void;
  onDone?: (key: string) => void;
  burst: (x: number, y: number, z: number, color: number, n?: number, spd?: number, up?: number, life?: number, g?: number) => void;
}

const VIEW = 90;
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);

function makeSandcastle() {
  const g = new THREE.Group();
  const sand = M(0xd9bf86, 0.95);
  const dark = M(0xc4a46a, 0.95);
  const base = cyl(1.05, 1.2, 0.35, sand, 18);
  base.position.y = 0.17;
  const keep = cyl(0.45, 0.55, 0.5, sand, 14);
  keep.position.y = 0.6;
  g.add(base, keep);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const t = cyl(0.17, 0.2, 0.45, dark, 10);
    t.position.set(Math.cos(a) * 0.78, 0.55, Math.sin(a) * 0.78);
    g.add(t);
  }
  const flag = box(0.02, 0.32, 0.02, M(0x5a4636, 0.8));
  flag.position.y = 1.0;
  const cloth = box(0.16, 0.1, 0.01, M(0xe5487a, 0.7));
  cloth.position.set(0.08, 1.11, 0);
  g.add(flag, cloth);
  shadowed(g);
  collapseRig(g);
  return g;
}

function makeFlipflop() {
  const g = new THREE.Group();
  const sole = box(0.11, 0.025, 0.27, M(0x1fc9b7, 0.7));
  sole.position.y = 0.013;
  const strap = box(0.09, 0.03, 0.02, M(0xf4f1ea, 0.7));
  strap.position.set(0, 0.035, 0.05);
  g.add(sole, strap);
  collapseRig(g);
  return g;
}

/** A dug patch of the moat: darker, damp sand. */
function makeHole() {
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 14), new THREE.MeshStandardMaterial({ color: 0x9c7f4e, roughness: 1 }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

export function createMontgatLife(ctx: MontgatCtx) {
  const Q = MONTGAT_QUESTS;
  const { scene, hud, audio, dog } = ctx;
  const Y = (p: P) => ctx.floor(p.x, p.z);
  const all: THREE.Object3D[] = [];
  const add = <T extends THREE.Object3D>(o: T) => { scene.add(o); all.push(o); return o; };
  const person = (look: Parameters<typeof makePerson>[0], at: P, heading: number, extra?: (g: THREE.Group) => void) => {
    const m = makePerson(look);
    m.group.position.set(at.x, Y(at), at.z);
    m.group.rotation.y = -heading;
    extra?.(m.group);
    add(collapseRig(m.group));
    return m;
  };
  const hold = (obj: THREE.Object3D, off: readonly [number, number, number] = [0.04, -0.04, 0], euler?: readonly [number, number, number]) => {
    if (dog.mouth) placeInMouth(obj, dog.mouth, off, euler);
    else { obj.position.set(dog.x + Math.cos(dog.heading) * 0.55, dog.y + 0.55, dog.z + Math.sin(dog.heading) * 0.55); obj.rotation.set(euler?.[0] ?? 0, -dog.heading + (euler?.[1] ?? 0), euler?.[2] ?? 0); }
  };

  const quests = { moat: false, flipflop: false, anglers: false };
  let doneCount = 0;
  const finishQuest = (k: keyof typeof quests, msg: string, reward: number) => {
    if (quests[k]) return;
    quests[k] = true;
    doneCount++;
    ctx.onDone?.(`montgat:${k}`);
    ctx.addBones(reward, msg);
    ctx.bumpGoal('montgat_quests', doneCount);
  };

  const saidT: Record<string, number> = {};
  const say = (id: string, text: string, ttl = 2, tone: 'paper' | 'win' | 'loud' = 'paper', every = 0) => {
    if (every && (saidT[id] ?? 0) > 0) return;
    saidT[id] = every;
    hud.say(id, text, ttl, tone);
  };

  // ---- The sandcastle and its builders ----
  const castle = add(makeSandcastle());
  castle.position.set(Q.castle.x, Y(Q.castle), Q.castle.z);
  ctx.block(Q.castle.x, Q.castle.z, 1.15, Y(Q.castle) + 1.1);
  const kids = Q.kids.map((k, i) => person(
    { top: i ? 0xe5487a : 0x3d73c7, trousers: 0x2a2f3d, hair: i ? 0x6b4026 : 0x2a1d14, hairStyle: i ? 'ponytail' : 'short', prop: 'none', shorts: true, height: 0.62 },
    k, Math.atan2(Q.castle.z - k.z, Q.castle.x - k.x),
  ));
  const moat = new DigSpotsState(Q.moat);
  const holes: THREE.Object3D[] = Q.moat.map((s) => {
    const h = add(makeHole());
    h.position.set(s.x, Y(s) + 0.015, s.z);
    h.visible = false;
    return h;
  });

  // ---- The sunbather and the flip-flop ----
  const umbrella = add(makeBeachUmbrella(0xffb020, 0xf4f1ea));
  umbrella.position.set(Q.sunbather.x - 1.2, Y(Q.sunbather), Q.sunbather.z - 0.3);
  const towel = add(makeTowel(0x1fc9b7));
  towel.position.set(Q.sunbather.x, Y(Q.sunbather) + 0.01, Q.sunbather.z);
  const sunbather = person({ top: 0xe5487a, trousers: 0x1fc9b7, hair: 0x2a1d14, hairStyle: 'long', prop: 'none', swim: true }, Q.sunbather, 0);
  sunbather.group.position.y += 0.03;
  // Along the slope of the sand, like the towel.
  const { x: sunX, z: sunZ } = Q.sunbather;
  towel.rotation.x = -Math.atan((Y({ x: sunX, z: sunZ + 0.8 }) - Y({ x: sunX, z: sunZ - 0.8 })) / 1.6);
  sunbather.group.rotation.set(0, Math.PI / 2, towel.rotation.x);
  const flipM = add(makeFlipflop());
  const flip: P & { held: boolean; adrift: boolean } = { x: (Q.flipflop.x0 + Q.flipflop.x1) / 2, z: Q.flipflop.z, held: false, adrift: true };

  // ---- The anglers ----
  const anglers = Q.anglers.map((a, i) => person(
    { top: i ? 0x667a5c : 0x4c6185, trousers: 0x3a3f4a, hair: 0x8a8a8a, hairStyle: i ? 'bald' : 'short', prop: 'none' },
    a, -Math.PI / 2,
    (g) => {
      const rod = makeFishingRod();
      rod.position.set(0.3, 1.0, 0);
      g.add(rod);
    },
  ));
  const fishing = new QuietState(ANGLER_QUIET.radius, ANGLER_QUIET.time, ANGLER_QUIET.startle);

  const update = (dt: number, time: number) => {
    for (const k in saidT) saidT[k] -= dt;
    const near = dist(dog, Q.center) < VIEW;
    for (const o of all) o.visible = near && (!holes.includes(o) || moat.dug[holes.indexOf(o)]);
    if (!near) return;

    kids.forEach((k, i) => k.animate(time + i, { speed: 0, pose: 'sit' }));
    sunbather.animate(time, { speed: 0, pose: 'lie' });
    anglers.forEach((a, i) => a.animate(time + i * 2, { speed: 0, pose: 'fish' }));

    // Quest 1: dig the moat round the sandcastle.
    if (!quests.moat) {
      if (dist(dog, Q.castle) < 5) say('mgKids', moat.count ? 'Més fossat! Aquí, aquí!' : 'Ens fas el fossat del castell? Cava aquí!', 2.4, 'paper', 9);
      if (dist(dog, Q.castle) < 6) {
        Q.moat.forEach((s, i) => { if (!moat.dug[i]) ctx.telegraphs.ring(s.x, Y(s) + 0.04, s.z, 0.55, 0.6 + 0.4 * Math.sin(time * 4 + i), 0xffc93c); });
      }
      if (dog.digging && dog.onGround) {
        const i = moat.dig(dog.x, dog.z);
        if (i >= 0) {
          const s = Q.moat[i];
          holes[i].visible = true;
          audio.dig();
          ctx.burst(s.x, Y(s) + 0.1, s.z, 0xcdb586, 14, 2, 2.6);
          if (moat.done) {
            say('mgKids', 'Quin fossat més bonic! Ara sí que és un castell.', 2.6, 'win');
            audio.chime();
            finishQuest('moat', 'MOAT DUG', 4);
          } else {
            say('mgKids', 'Aquí, aquí!', 1.4, 'win');
          }
        }
      }
    }

    // Quest 2: the flip-flop drifting in the shallows.
    if (!quests.flipflop && !flip.held && dist(dog, Q.sunbather) < 5) say('mgSunbather', 'L’onada s’ha endut la meva xancleta!', 2.4, 'paper', 10);
    if (flip.held) {
      hold(flipM, [0.04, -0.04, 0]);
    } else if (flip.adrift && !quests.flipflop) {
      const span = (Q.flipflop.x1 - Q.flipflop.x0) / 2;
      flip.x = (Q.flipflop.x0 + Q.flipflop.x1) / 2 + Math.sin(time * 0.12) * span;
      flip.z = Q.flipflop.z + Math.sin(time * 0.7) * 0.4;
      flipM.position.set(flip.x, ctx.waterY + 0.02 + Math.sin(time * 2.1) * 0.03, flip.z);
      flipM.rotation.set(Math.sin(time * 1.7) * 0.15, time * 0.3, Math.sin(time * 1.3) * 0.12);
    } else {
      flipM.position.set(flip.x, Math.max(Y(flip), ctx.waterY) + 0.01, flip.z);
      flipM.rotation.set(0, 0.4, 0);
    }

    // Quest 3: keep quiet behind the anglers until one gets a bite.
    {
      const d = dist(dog, Q.quiet);
      if (!quests.anglers && d < 8) say('mgAngler', 'Xxxt, que piquen.', 2, 'paper', 12);
      if (fishing.step(dt, d, Math.hypot(dog.vx, dog.vz))) {
        say('mgAngler', 'Ha picat! Mira quin llobarro!', 2.6, 'win');
        audio.splash({ x: Q.anglers[0].x, z: Q.anglers[0].z - 3 });
        ctx.burst(Q.anglers[0].x, ctx.waterY + 0.3, Q.anglers[0].z - 4, 0xcfeeff, 20, 2.4, 3, 0.6, 6);
        finishQuest('anglers', 'A BITE AT LAST', 4);
      }
      if (!quests.anglers && d <= ANGLER_QUIET.radius + 2) {
        ctx.telegraphs.ring(Q.quiet.x, Y(Q.quiet) + 0.05, Q.quiet.z, ANGLER_QUIET.radius, fishing.frac, 0x6ec6e8);
      }
    }
  };

  const pickup = () => {
    if (!quests.flipflop && !flip.held && dist(dog, flip) < 1.3) {
      flip.held = true;
      flip.adrift = false;
      dog.carrying = 'mgFlipflop';
      audio.pickup();
      hud.banner('Take the flip-flop back to the sunbather', 'news');
      return true;
    }
    return false;
  };

  const drop = (fx: number, fz: number) => {
    if (!isMontgatItem(dog.carrying)) return false;
    flip.held = false;
    flip.x = fx;
    flip.z = fz;
    if (!quests.flipflop && dist({ x: fx, z: fz }, Q.sunbather) < 3.2) {
      flip.x = Q.sunbather.x + 0.9;
      flip.z = Q.sunbather.z + 0.7;
      say('mgSunbather', 'La meva xancleta! Moltes gràcies, bonica.', 2.4, 'win');
      audio.chime();
      finishQuest('flipflop', 'FLIP-FLOP RETURNED', 4);
    }
    dog.carrying = null;
    audio.click();
    return true;
  };

  const bark = (): boolean => {
    if (dist(dog, Q.center) >= VIEW) return false;
    if (!quests.anglers && fishing.bark(dist(dog, Q.quiet))) say('mgAngler', 'Ja els has espantat… tornem-hi.', 2.2, 'paper');
    return false;
  };

  const prompt = (): string | null => {
    if (dog.carrying) return null;
    if (!quests.flipflop && !flip.held && dist(dog, flip) < 1.3) return 'Pick up the flip-flop';
    return null;
  };

  const digPrompt = (): boolean => !quests.moat && moat.near(dog.x, dog.z) >= 0;

  const reset = () => {
    if (flip.held || !quests.flipflop) { flip.held = false; flip.adrift = !quests.flipflop; }
    if (!quests.anglers) fishing.t = 0;
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('montgat:moat')) { quests.moat = true; moat.finish(); }
    if (doneKeys.has('montgat:flipflop')) {
      quests.flipflop = true;
      flip.adrift = false;
      flip.x = Q.sunbather.x + 0.9;
      flip.z = Q.sunbather.z + 0.7;
    }
    if (doneKeys.has('montgat:anglers')) { quests.anglers = true; fishing.done = true; }
    doneCount = Number(quests.moat) + Number(quests.flipflop) + Number(quests.anglers);
  };

  return {
    update,
    pickup,
    drop,
    bark,
    prompt,
    digPrompt,
    reset,
    restore,
    quests: () => ({ ...quests }),
    flipflopAt: () => ({ x: flip.x, z: flip.z }),
    bubbles: () => [
      { id: 'mgKids', x: Q.castle.x, y: Y(Q.castle) + 1.4, z: Q.castle.z },
      { id: 'mgSunbather', x: Q.sunbather.x, y: Y(Q.sunbather) + 0.9, z: Q.sunbather.z },
      { id: 'mgAngler', x: Q.anglers[0].x, y: Y(Q.anglers[0]) + 2.1, z: Q.anglers[0].z },
    ],
    debug: { moat, flip, fishing },
  };
}

export type MontgatLife = ReturnType<typeof createMontgatLife>;
