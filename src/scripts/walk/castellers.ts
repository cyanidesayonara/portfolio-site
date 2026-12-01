/*
  The castellers' human tower in Plaça del Mercat: the colla builds it tier by tier while Millie is
  near (keep quiet), the enxaneta raises her hand at the top (bark to cheer), then it comes down
  (castellersLogic.ts holds the rules). Five baked tiers plus the enxaneta's arm, in plazaLife's
  visibility list, so a few draw calls in the plaça and none elsewhere.
*/
import * as THREE from 'three';
import { M, capsule, cyl, sphere, rod, shadowed } from './models';
import { bakeStatic } from './bake';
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
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function makeCastellerFigure(scale: number, isEnxaneta = false) {
  const g = new THREE.Group();
  const shirt = M(0xc8322a, 0.72);
  const pants = M(0xf4f1ea, 0.75);
  const faixa = M(0x1b1d24, 0.8);
  const skin = M(0xf0c29c, 0.75);

  // Legs
  for (const s of [-1, 1]) {
    const leg = capsule(0.085, 0.56, pants, 8);
    leg.position.set(0, 0.34, s * 0.11);
    g.add(leg);
  }
  // Waist sash (faixa) & shirt torso
  const sash = cyl(0.17, 0.16, 0.18, faixa, 10);
  sash.position.y = 0.72;
  g.add(sash);
  const torso = cyl(0.18, 0.16, 0.44, shirt, 10);
  torso.position.y = 0.98;
  g.add(torso);
  // Head (+ the enxaneta's helmet; her raising arm is a separate group, see createCastellers)
  const head = sphere(0.145, skin, 10, 8);
  head.position.y = 1.32;
  g.add(head);

  if (isEnxaneta) {
    const helmet = sphere(0.16, M(0xf2c230, 0.5), 10, 8);
    helmet.scale.set(1, 0.75, 1);
    helmet.position.y = 1.38;
    g.add(helmet);
    g.add(rod(V(0, 1.15, -0.16), V(0.06, 0.85, -0.22), 0.055, shirt, 6));
  } else {
    for (const s of [-1, 1]) {
      g.add(rod(V(0, 1.14, s * 0.18), V(0.16, 1.48, s * 0.12), 0.055, shirt, 6));
    }
  }
  g.scale.setScalar(scale);
  return g;
}

const TIER_BASE_Y = [0, 1.35, 2.7, 3.98, 5.15];
const ENX_SCALE = 0.74;
const ease = (k: number) => 1 - (1 - k) * (1 - k);

/** Instantiates and drives the castell in Plaça del Mercat. */
export function createCastellers(ctx: CastellersCtx) {
  const state = new CastellersState();
  const Y = ctx.groundY;

  const root = ctx.addObject(new THREE.Group());
  root.position.set(CASTELLERS_POS.x, Y, CASTELLERS_POS.z);

  const tierSpec: { count: number; radius: number; scale: number; enx?: boolean }[] = [
    { count: 6, radius: 1.02, scale: 1.02 },
    { count: 4, radius: 0.68, scale: 0.96 },
    { count: 3, radius: 0.42, scale: 0.9 },
    { count: 2, radius: 0.24, scale: 0.84 },
    { count: 1, radius: 0, scale: ENX_SCALE, enx: true },
  ];

  const tiers: THREE.Group[] = tierSpec.map((spec, idx) => {
    const t = new THREE.Group();
    t.position.y = TIER_BASE_Y[idx];
    for (let k = 0; k < spec.count; k++) {
      const a = (k / spec.count) * Math.PI * 2 + idx * 0.4;
      const fig = makeCastellerFigure(spec.scale, !!spec.enx);
      fig.position.set(Math.cos(a) * spec.radius, 0, Math.sin(a) * spec.radius);
      fig.rotation.y = Math.PI - a;
      t.add(fig);
    }
    if (idx === 0) {
      // Low safety mat ring at the base (the pinya's cushion), merged with tier 0.
      const pad = cyl(1.45, 1.5, 0.07, M(0x40455c, 0.88), 18);
      pad.position.y = 0.035;
      t.add(pad);
    }
    shadowed(t);
    bakeStatic(t, 0, false);
    root.add(t);
    return t;
  });

  // The enxaneta's raising arm stays its own small group so it can go up for the aleta.
  const aleta = new THREE.Group();
  aleta.position.set(0, 1.15 * ENX_SCALE, 0.16 * ENX_SCALE);
  const armM = M(0xc8322a, 0.72);
  aleta.add(rod(V(0, 0, 0), V(0.08 * ENX_SCALE, 0.63 * ENX_SCALE, 0.06 * ENX_SCALE), 0.055 * ENX_SCALE, armM, 6));
  aleta.add(sphere(0.06 * ENX_SCALE, M(0xf0c29c, 0.75), 8, 6).translateX(0.08 * ENX_SCALE).translateY(0.65 * ENX_SCALE).translateZ(0.06 * ENX_SCALE));
  shadowed(aleta);
  tiers[CASTELLERS_TIERS - 1].add(aleta);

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
    ctx.burst(CASTELLERS_POS.x, Y + 3.2, CASTELLERS_POS.z, 0xf2c230, 14, 4.6, 3.8, 0.85, 6);
    ctx.burst(CASTELLERS_POS.x, Y + 1.8, CASTELLERS_POS.z, 0xc8322a, 10, 3.8, 3.0, 0.85, 6);
    ctx.hud.shout('CASTELL DOWN', 'bad');
    ctx.hud.say('casteller', 'Tothom bé? Tornem-hi.', 2.0, 'loud');
    ctx.humanSay('Millie! They needed quiet for that.', 2.2, 'loud');
  };

  const onCheer = () => {
    ctx.audio.bark();
    ctx.audio.goal();
    ctx.feel?.kick(0.22);
    ctx.burst(CASTELLERS_POS.x, Y + 6.4, CASTELLERS_POS.z, 0xf2c230, 26, 4.2, 4.4, 1.0, 5);
    ctx.burst(CASTELLERS_POS.x, Y + 5.6, CASTELLERS_POS.z, 0xc8322a, 18, 3.8, 3.8, 1.0, 5);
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
    const d = Math.hypot(ctx.dog.x - CASTELLERS_POS.x, ctx.dog.z - CASTELLERS_POS.z);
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
      aleta.rotation.set(Math.PI, 0, 0);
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
      aleta.rotation.set(Math.PI * (1 - lift), 0, Math.sin(time * 9) * 0.25 * lift);
    } else {
      aleta.rotation.set(Math.PI, 0, 0);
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
    if (state.state === 'aleta' && Math.hypot(ctx.dog.x - CASTELLERS_POS.x, ctx.dog.z - CASTELLERS_POS.z) < CASTELLERS_NEAR) {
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
    anchor: CASTELLERS_POS,
  };
}
