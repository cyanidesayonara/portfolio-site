/*
  The castellers' human tower in Plaça del Mercat: the colla builds it tier by tier while Millie is
  near (keep quiet), the enxaneta raises her hand at the top (bark to cheer), then it comes down
  (castellersLogic.ts holds the rules). Everyone is a real person (makePerson) posed
  once and carried by their tier; plazaLife's visibility list hides them all outside the plaça.
*/
import * as THREE from 'three';
import { M, cyl, makePerson, sphere } from './models';
import { CastellersState, CASTELLERS_POS, CASTELLERS_TIERS, CASTELLERS_NEAR } from './castellersLogic';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { FeelState } from './telegraph';

export interface CastellersCtx {
  addObject: <T extends THREE.Object3D>(o: T) => T;
  groundY: number;
  hud: Hud;
  audio: WalkAudio;
  feel?: FeelState;
  dog: { x: number; y: number; z: number; vx: number; vz: number };
  humanSay: (text: string, ttl?: number, tone?: 'paper' | 'win' | 'loud') => void;
  addBones: (n: number, why?: string) => void;
  completeGoal: (id: string) => void;
  onDone?: (key: string) => void;
  burst: (x: number, y: number, z: number, color: number, n?: number, spd?: number, up?: number, life?: number, g?: number) => void;
  pos?: { x: number; z: number };
}

const HAIRS = [0x2a1d14, 0x6b4026, 0x1a1a1a, 0x5b3a29, 0x8a8a8a], SKINS = [0xf2c49e, 0xe0ac7e, 0xc68a5e, 0xf5d2b5];

/**
  One of the colla: red shirt, white trousers and a black sash, holding on with straight arms.
  `reach` is how high the arms point (0 level). Posed once; the tier they stand in does the moving.
*/
function makeCasteller(n: number, scale: number, reach: number, enxaneta = false) {
  const p = makePerson({
    top: 0xb3261e, trousers: 0xf4f1ea, shoes: 0xf4f1ea, sash: 0x1b1d24, sleeves: 'long', prop: 'none',
    hair: HAIRS[n % HAIRS.length], skin: SKINS[(n * 3) % SKINS.length], build: n % 3 === 1 ? 'f' : 'm',
    hairStyle: enxaneta ? 'short' : n % 3 === 1 ? 'bun' : 'short', hat: enxaneta, height: scale,
  });
  for (let i = 0; i < 30; i++) p.animate(i / 30, { speed: 0, pose: 'stand', busy: true });
  p.arms.forEach((a, i) => {
    a.rotation.set((i ? 1 : -1) * -0.32, 0, Math.PI / 2 + reach, 'YXZ');
    a.getObjectByName('fore')?.rotation.set(0, 0, 0.12);
  });
  p.head.rotation.set(0, 0, reach > 0.3 ? 0.25 : -0.3);
  if (enxaneta) {
    const helmet = sphere(0.135, M(0xf2c230, 0.5), 18, 12);
    helmet.scale.set(1.08, 0.86, 0.95);
    helmet.position.set(-0.01, 0.13, 0);
    helmet.castShadow = true;
    p.head.add(helmet);
  }
  return p;
}

const TIER_BASE_Y = [0, 1.35, 2.7, 3.98, 5.15];
const ENX_SCALE = 0.62;
const ease = (k: number) => 1 - (1 - k) * (1 - k);

/** Instantiates and drives the castell in Plaça del Mercat. */
export function createCastellers(ctx: CastellersCtx) {
  const pos = ctx.pos ?? CASTELLERS_POS;
  const state = new CastellersState(pos);
  const Y = ctx.groundY;

  const root = ctx.addObject(new THREE.Group());
  root.position.set(pos.x, Y, pos.z);

  // Three to a floor, each standing on the shoulders below, then a pair, then the enxaneta; round
  // the foot of the tower the pinya leans in with hands on the backs in front.
  const tierSpec: { count: number; radius: number; scale: number }[] = [
    { count: 3, radius: 0.44, scale: 0.92 },
    { count: 3, radius: 0.42, scale: 0.9 },
    { count: 3, radius: 0.38, scale: 0.85 },
    { count: 2, radius: 0.24, scale: 0.78 },
    { count: 1, radius: 0, scale: ENX_SCALE },
  ];
  const PINYA = 7;
  let raising: THREE.Object3D | null = null, n = 0;

  const tiers: THREE.Group[] = tierSpec.map((spec, idx) => {
    const t = new THREE.Group();
    t.position.y = TIER_BASE_Y[idx];
    const stand = (a: number, radius: number, scale: number, reach: number) => {
      const p = makeCasteller(n++, scale, reach, idx === CASTELLERS_TIERS - 1);
      p.group.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
      p.group.rotation.y = Math.PI - a;
      t.add(p.group);
      return p;
    };
    for (let k = 0; k < spec.count; k++) {
      const p = stand((k / spec.count) * Math.PI * 2 + (idx === 3 ? 0.5 : 0), spec.radius, spec.scale, idx === CASTELLERS_TIERS - 1 ? -0.5 : 0.05);
      if (idx === CASTELLERS_TIERS - 1) raising = p.arms[1];
    }
    if (idx === 0) {
      for (let k = 0; k < PINYA; k++) stand(((k + 0.5) / PINYA) * Math.PI * 2, 1.08, 0.94 + (k % 3) * 0.03, 0.42).group.rotation.z = -0.07;
      const pad = cyl(1.45, 1.5, 0.05, M(0x40455c, 0.88), 28);
      pad.position.y = 0.012;
      pad.receiveShadow = true;
      t.add(pad);
    }
    root.add(t);
    return t;
  });

  /** The enxaneta's arm: holding on (0) to straight up (1) for the aleta, waving. */
  const aleta = (lift: number, wave: number) => raising?.rotation.set(-0.2 + wave, 0, Math.PI / 2 - 0.5 + lift * 2.0, 'YXZ');
  aleta(0, 0);

  let bargeCd = 0;
  let awarded = false;
  let explained = false;

  const onWobble = () => {
    ctx.audio.hey();
    ctx.feel?.kick(0.14);
    ctx.hud.say('casteller', state.instability > 0.5 ? 'Aguanta! Que caiem!' : 'Silenci, gos!', 1.5, 'loud');
  };

  const onTopple = () => {
    ctx.audio.stumble();
    ctx.feel?.kick(0.42);
    ctx.feel?.hitstop(0.08);
    ctx.burst(pos.x, Y + 3.2, pos.z, 0xf2c230, 14, 4.6, 3.8, 0.85, 6);
    ctx.burst(pos.x, Y + 1.8, pos.z, 0xc8322a, 10, 3.8, 3.0, 0.85, 6);
    ctx.hud.shout('CASTELL DOWN', 'bad');
    ctx.hud.say('casteller', 'Tothom bé? Tornem-hi.', 2.0, 'loud');
    ctx.humanSay('Millie! They needed quiet for that.', 2.2, 'loud');
  };

  const onCheer = () => {
    ctx.audio.bark();
    ctx.audio.goal();
    ctx.feel?.kick(0.22);
    ctx.burst(pos.x, Y + 6.4, pos.z, 0xf2c230, 26, 4.2, 4.4, 1.0, 5);
    ctx.burst(pos.x, Y + 5.6, pos.z, 0xc8322a, 18, 3.8, 3.8, 1.0, 5);
    ctx.hud.say('casteller', 'Visca! Castell carregat!', 2.2, 'win');
    if (!awarded) {
      awarded = true;
      ctx.addBones(8);
      ctx.onDone?.('plaza:castellers');
      ctx.completeGoal('plaza_castellers');
      ctx.hud.shout('PERFECT CHEER! +8', 'loud');
      ctx.humanSay('Right on the aleta. The whole plaça cheered with you!', 2.4, 'win');
    } else {
      ctx.hud.shout('VISCA!', 'good');
    }
  };

  const update = (dt: number, time: number, visible: boolean) => {
    root.visible = visible;
    if (!visible) return;

    if (bargeCd > 0) bargeCd = Math.max(0, bargeCd - dt);
    const sp = Math.hypot(ctx.dog.vx, ctx.dog.vz);
    const d = Math.hypot(ctx.dog.x - pos.x, ctx.dog.z - pos.z);
    if (d < 2.15 && sp > 2.2 && bargeCd <= 0 && state.state === 'rising') {
      bargeCd = 0.85;
      const res = state.nudge(ctx.dog.x, ctx.dog.z, 0.7);
      if (res === 'wobble') onWobble();
      else if (res === 'toppled') onTopple();
    }

    const ev = state.step(dt, ctx.dog);
    if (ev.started) {
      ctx.hud.say('casteller', 'Pugem! Silenci, si us plau.', 2.0);
      if (!explained) {
        explained = true;
        ctx.hud.toast('Castellers', 'Keep quiet while the castell rises. When the enxaneta at the top raises her hand, bark [E] to cheer!', '#c8322a', 5);
      }
    }
    if (ev.aleta) {
      ctx.hud.shout('ALETA! CHEER NOW!', 'good');
      ctx.audio.chime();
    }
    if (ev.descended && state.lastResult === 'missed') {
      ctx.hud.say('casteller', 'Carregat! La propera, crida amb nosaltres.', 2.2);
    }

    if (state.state === 'toppled') {
      const k = Math.min(1, state.timer / 0.65);
      const e = ease(k);
      tiers.forEach((t, idx) => {
        const dir = idx % 2 ? -1 : 1;
        t.visible = true;
        t.position.x = e * (state.leanX * idx * 0.9 + Math.cos(idx * 1.9) * idx * 0.45);
        t.position.z = e * (state.leanZ * idx * 0.9 + Math.sin(idx * 1.9) * idx * 0.45);
        t.position.y = (t.userData.fromY ?? TIER_BASE_Y[idx]) * (1 - e) + 0.12 * e;
        t.rotation.z = e * dir * (Math.PI * 0.46);
        t.rotation.x = e * state.leanZ * 0.8;
        t.visible = (t.userData.up ?? false) || idx === 0;
      });
      aleta(0, 0);
      return;
    }
    if (state.state === 'rebuilding') {
      // The fallen castellers get up and gather back into the pinya.
      const u = Math.min(1, state.timer / 2.0);
      tiers.forEach((t, idx) => {
        t.position.set(0, idx === 0 ? 0 : 0.12 * (1 - u), 0);
        t.rotation.set(0, 0, idx === 0 ? (1 - u) * 0.25 : 0);
        t.visible = idx === 0 || u < 0.6;
      });
      return;
    }

    // Standing, rising or coming down: each tier climbs from the level below it.
    tiers.forEach((t, idx) => {
      const frac = idx === 0 ? 1 : Math.max(0, Math.min(1, state.built - idx));
      const up = idx === 0 || frac > 0;
      t.visible = up;
      t.userData.up = up;
      const below = TIER_BASE_Y[Math.max(0, idx - 1)];
      const y = idx === 0 ? 0 : below + (TIER_BASE_Y[idx] - below) * ease(frac);
      t.userData.fromY = y;
      const sway = (idx * 0.65 + 0.3) * state.swayAngle + Math.sin(time * 2.1 + idx * 0.4) * 0.012;
      t.position.x = idx * 0.08 * state.swayAngle * state.leanX;
      t.position.z = idx * 0.08 * state.swayAngle * state.leanZ;
      t.position.y = y;
      t.rotation.z = -sway * state.leanX - sway * 0.4;
      t.rotation.x = sway * state.leanZ;
    });
    // The aleta: the enxaneta's hand goes up and waves; otherwise it holds on (arm down).
    if (state.state === 'aleta') {
      const lift = Math.min(1, state.timer / 0.25);
      aleta(lift, Math.sin(time * 9) * 0.3 * lift);
    } else {
      aleta(0, 0);
    }
  };

  const bark = () => {
    const res = state.bark(ctx.dog.x, ctx.dog.z);
    if (res === 'cheer') { onCheer(); return true; }
    if (res === 'wobble') { onWobble(); return true; }
    if (res === 'toppled') { onTopple(); return true; }
    return false;
  };

  const prompt = (): string | null => {
    if (state.state === 'aleta' && Math.hypot(ctx.dog.x - pos.x, ctx.dog.z - pos.z) < CASTELLERS_NEAR) {
      return 'Cheer the aleta!';
    }
    return null;
  };

  const reset = () => {
    state.reset();
    bargeCd = 0;
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('plaza:castellers')) {
      awarded = true;
      state.crownedOnce = true;
    }
  };

  return {
    state,
    update,
    bark,
    prompt,
    reset,
    restore,
    anchor: pos,
  };
}
