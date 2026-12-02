/*
  The port kickabout on Moll de Llevant (in the marina's local frame): three kids, a football and a
  goal of two backpacks by the canal end of the quay. Bark in goal to join; then stop their shots
  (kickaboutLogic.ts holds the rules). It took over the old bronze-monkey boss's slot and goal id;
  the real monkey is the statue by the old pier.
*/
import * as THREE from 'three';
import { makePerson, M, box, sphere, shadowed } from './models';
import { collapseRig } from './bake';
import { MARINA_GROUND_Y } from './marinaGeom';
import {
  KickaboutState, V1_KICKABOUT_LAYOUT, KICK_SHOTS, KICK_SAVES_TO_WIN, KICK_START_R,
  type KickaboutLayout,
} from './kickaboutLogic';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { FeelState, TelegraphPool } from './telegraph';

export interface KickaboutCtx {
  addObject: <T extends THREE.Object3D>(o: T) => T;
  hud: Hud;
  audio: WalkAudio;
  telegraphs: TelegraphPool;
  feel: FeelState;
  dog: { x: number; y: number; z: number; vx: number; vz: number };
  humanSay: (text: string, ttl?: number, tone?: 'paper' | 'win' | 'loud') => void;
  addBones: (n: number, why?: string) => void;
  completeGoal: (id: string) => void;
  onDone?: (key: string) => void;
  burst: (x: number, y: number, z: number, color: number, n?: number, spd?: number, up?: number, life?: number, g?: number) => void;
  canStart: () => boolean;
  layout?: KickaboutLayout;
  groundY?: number;
}

const BALL_R = 0.11;
const KID_LOOKS = [
  { top: 0x2a5aa8, trousers: 0x1c2340, hair: 0x2a1d14, hairStyle: 'short' as const, skin: 0xe0ac7e },
  { top: 0xc8322a, trousers: 0x1a1a1a, hair: 0x6b4026, hairStyle: 'ponytail' as const, skin: 0xf2c49e },
  { top: 0xe8b42c, trousers: 0x2b3a2b, hair: 0x1a1a1a, hairStyle: 'short' as const, skin: 0x8d5a3b },
];

function buildGoal(goal: KickaboutLayout['goal']) {
  const g = new THREE.Group();
  const packs = [M(0x3d73c7, 0.85), M(0x2f8a5a, 0.85)];
  const strap = M(0x1f2430, 0.8);
  [goal.z0, goal.z1].forEach((z, i) => {
    const pack = box(0.36, 0.42, 0.28, packs[i]);
    pack.position.set(goal.x, 0.21, z);
    const flap = box(0.38, 0.12, 0.3, strap);
    flap.position.set(goal.x, 0.4, z);
    g.add(pack, flap);
  });
  // A chalk goal line between the backpacks.
  const line = box(0.06, 0.01, goal.z1 - goal.z0, M(0xf2efe6, 0.9));
  line.position.set(goal.x, 0.006, (goal.z0 + goal.z1) / 2);
  g.add(line);
  shadowed(g);
  collapseRig(g);
  return g;
}

function buildBall() {
  const g = new THREE.Group();
  g.add(sphere(BALL_R, M(0xf4f2ec, 0.55), 12, 8));
  const patch = M(0x1e1e22, 0.6);
  const dirs: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const [x, y, z] of dirs) {
    const p = sphere(BALL_R * 0.32, patch, 6, 4);
    p.position.set(x * BALL_R * 0.82, y * BALL_R * 0.82, z * BALL_R * 0.82);
    p.scale.set(x ? 0.35 : 1, y ? 0.35 : 1, z ? 0.35 : 1);
    g.add(p);
  }
  shadowed(g);
  collapseRig(g);
  return g;
}

export function createKickabout(ctx: KickaboutCtx) {
  const L = ctx.layout ?? V1_KICKABOUT_LAYOUT;
  const Y = ctx.groundY ?? MARINA_GROUND_Y;
  const goalMidZ = (L.goal.z0 + L.goal.z1) / 2;
  const waitSpots = [
    { x: L.spot.x - 1.5, z: L.goal.z0 - 3.2 },
    { x: L.spot.x - 1.5, z: L.goal.z1 + 3.2 },
  ];
  const state = new KickaboutState(Date.now(), L);
  const goal = ctx.addObject(buildGoal(L.goal));
  goal.position.y = Y;
  const ballM = ctx.addObject(buildBall());
  const kids = KID_LOOKS.map((look) => {
    const m = makePerson({ ...look, height: 0.72, shorts: true, shoes: 0xf2ede0, prop: 'none' });
    ctx.addObject(m.group);
    return m;
  });
  const kidPos = kids.map(() => ({ x: L.spot.x, z: L.spot.z, heading: 0 }));
  const all: THREE.Object3D[] = [goal, ballM, ...kids.map((k) => k.group)];
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const distToGoal = () => Math.hypot(ctx.dog.x - L.goal.x, ctx.dog.z - goalMidZ);
  let kickT = 9;
  let doneOnce = false;

  const scoreboard = () => {
    const hint = state.state === 'windup' && state.kind === 'feint' && state.feintDone
      ? 'Fake! Switch to the other corner!'
      : state.state === 'windup' || state.state === 'flight'
        ? 'Get in front of the ball: the ring on the goal line shows where it goes.'
        : state.lastResult === 'save' ? 'Quina parada! Back to the line.' : 'Stand on the goal line between the backpacks.';
    ctx.hud.setBoss({
      name: 'PORT KICKABOUT',
      hp: state.saves,
      maxHp: KICK_SAVES_TO_WIN,
      phase: `Shot ${state.shot}/${KICK_SHOTS} · ${state.saves} saved, ${state.goals} in`,
      hint,
      accent: '#5eea8c',
    });
  };

  const start = () => {
    if (state.active || !ctx.canStart()) return false;
    state.start();
    ctx.hud.shout('IN GOAL!', 'loud');
    ctx.hud.toast('Port kickabout', `The kids take ${KICK_SHOTS} shots. Save ${KICK_SAVES_TO_WIN} to win: stand where the ring on the goal line is.`, '#5eea8c', 5);
    ctx.hud.say('kids', 'La gossa és la portera!', 2.0, 'loud');
    ctx.humanSay('Go on then, keep goal!', 2.0);
    ctx.audio.hey();
    return true;
  };

  const update = (dt: number, time: number, near: boolean) => {
    for (const o of all) o.visible = near;
    if (!near) {
      if (state.active) { state.reset(); ctx.hud.setBoss(null); }
      return;
    }
    kickT += dt;
    const ev = state.step(dt, { x: ctx.dog.x, z: ctx.dog.z, y: Math.max(0, ctx.dog.y - Y) });

    if (ev.kicked) {
      kickT = 0;
      ctx.audio.pock();
      ctx.audio.whoosh(ev.kicked === 'lob' ? 0.8 : 1.2);
    }
    if (ev.feinted) {
      ctx.hud.shout('FAKE!', 'bad');
    }
    if (ev.saved) {
      ctx.audio.land();
      ctx.audio.bark();
      ctx.feel.kick(0.25);
      ctx.feel.hitstop(0.06);
      ctx.burst(ev.saved.x, Y + 0.5, ev.saved.z, 0x5eea8c, 18, 3.2, 2.6, 0.55, 5);
      ctx.hud.shout(`SAVED! (${state.saves}/${KICK_SAVES_TO_WIN})`, 'good');
      ctx.hud.say('kids', state.saves >= KICK_SAVES_TO_WIN ? 'Bona gossa!' : 'Uaaala, quina parada!', 1.8, 'loud');
    }
    if (ev.scored) {
      ctx.audio.click();
      ctx.hud.shout(`GOAL (${state.goals})`, 'bad');
      ctx.hud.say('kids', 'GOOOL!', 1.6, 'loud');
    }
    if (ev.won) {
      ctx.audio.goal();
      ctx.feel.kick(0.35);
      ctx.burst(L.goal.x, Y + 1.2, goalMidZ, 0xffc93c, 36, 4.5, 4.5, 1.0, 4);
      ctx.hud.setBoss(null);
      if (!doneOnce) {
        ctx.hud.shout('CLEAN SHEET! +12', 'loud');
        ctx.addBones(12);
        ctx.onDone?.('marina:mico');
        ctx.completeGoal('marina_mico');
        doneOnce = true;
      } else {
        ctx.hud.shout('WON AGAIN!', 'good');
      }
      ctx.humanSay('Best keeper on the quay!', 2.4, 'win');
    }
    if (ev.lost) {
      ctx.hud.setBoss(null);
      ctx.hud.toast('Kickabout', `The kids won ${state.goals}-${state.saves}. Bark [E] in goal for another round.`, '#ffb020', 3.5);
      ctx.hud.say('kids', 'Una altra!', 1.8);
    }
    if (ev.quit) {
      ctx.hud.setBoss(null);
      ctx.hud.toast('Kickabout', 'You left the goal. The kids carry on without you.', '#ffb020', 2.5);
    }
    if (state.playing) scoreboard();

    // Telegraph: where the shot is going, filling up as the kicker runs in.
    if (state.state === 'windup') {
      const z = state.feintDone ? state.aimZ : state.shownZ;
      ctx.telegraphs.ring(L.goal.x - 0.4, Y + 0.05, z, 0.85, clamp(state.stateT / Math.max(0.01, state.dur), 0.1, 1), state.feintDone ? 0xff6b5a : 0xffb020);
    } else if (state.state === 'flight' && state.ball.live) {
      ctx.telegraphs.ring(L.goal.x - 0.4, Y + 0.05, state.aimZ, 0.85, 1, 0xff6b5a);
    }

    // The kids: the shooter runs in and kicks, the other two wait either side.
    const shooter = state.playing ? state.kicker : 0;
    let w = 0;
    kids.forEach((kid, i) => {
      const p = kidPos[i];
      let speed = 0;
      if (i === shooter) {
        const runUp = { x: L.spot.x - 2.2, z: L.spot.z + 0.7 };
        const atBall = { x: L.spot.x - 0.4, z: L.spot.z + 0.12 };
        let tx = atBall.x, tz = atBall.z;
        if (state.state === 'setup' || !state.playing) { tx = state.playing ? runUp.x : atBall.x; tz = state.playing ? runUp.z : atBall.z; }
        else if (state.state === 'windup') {
          const u = clamp(state.stateT / Math.max(0.01, state.dur), 0, 1);
          tx = runUp.x + (atBall.x - runUp.x) * u; tz = runUp.z + (atBall.z - runUp.z) * u;
        }
        const d = Math.hypot(tx - p.x, tz - p.z);
        const mv = Math.min(d, 4.5 * dt);
        if (d > 0.01) { p.x += ((tx - p.x) / d) * mv; p.z += ((tz - p.z) / d) * mv; }
        speed = d > 0.05 ? 3 : 0;
        p.heading = Math.atan2(state.playing ? state.aimZ - p.z : goalMidZ - p.z, L.goal.x - p.x);
      } else {
        const ws = waitSpots[w++];
        const d = Math.hypot(ws.x - p.x, ws.z - p.z);
        const mv = Math.min(d, 3 * dt);
        if (d > 0.01) { p.x += ((ws.x - p.x) / d) * mv; p.z += ((ws.z - p.z) / d) * mv; }
        speed = d > 0.05 ? 2.5 : 0;
        p.heading = Math.atan2(goalMidZ - p.z, L.goal.x - p.x);
      }
      kid.group.position.set(p.x, Y, p.z);
      kid.group.rotation.y = -p.heading;
      kid.animate(time + i * 1.7, { speed, pose: speed > 0 ? 'walk' : 'stand' });
      // The kick: the right leg swings through, and the arms come out for balance.
      if (i === shooter && kickT < 0.35) {
        const k = Math.sin((kickT / 0.35) * Math.PI);
        kid.legs[1].rotation.z = -0.5 + k * 1.6;
        kid.arms[0].rotation.x = -0.6 * k;
      }
    });

    // The ball: in play it follows the logic; between rounds the first kid does keepy-ups.
    if (state.active) {
      ballM.position.set(state.ball.x, Y + BALL_R + state.ball.y, state.ball.z);
      const sp = state.ball.live ? state.speed : Math.hypot(state.ball.vx, state.ball.vz);
      ballM.rotation.z -= sp * dt / BALL_R * 0.5;
    } else {
      const p = kidPos[0];
      const bounce = Math.abs(Math.sin(time * 3.6));
      ballM.position.set(p.x + Math.cos(p.heading) * 0.35, Y + BALL_R + 0.1 + bounce * 0.75, p.z + Math.sin(p.heading) * 0.35);
      ballM.rotation.x += dt * 3;
      if (bounce < 0.08) kids[0].legs[1].rotation.z = 0.6;
    }
  };

  const bark = () => {
    if (!state.active && ctx.canStart() && distToGoal() < KICK_START_R) return start();
    return false;
  };

  const prompt = (): { key: string; label: string } | null => {
    if (!state.active && ctx.canStart() && distToGoal() < KICK_START_R) {
      return { key: 'E', label: doneOnce ? 'Keep goal for another round' : 'Go in goal for the kids' };
    }
    return null;
  };

  const reset = () => {
    state.reset();
    ctx.hud.setBoss(null);
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('marina:mico')) { state.wonOnce = true; doneOnce = true; }
  };

  /** Where the kids' speech bubble sits: over whoever has the ball. */
  const bubbleAt = () => {
    const p = kidPos[state.playing ? state.kicker : 0];
    return { x: p.x, z: p.z };
  };

  return {
    state,
    get active() { return state.active; },
    start,
    update,
    bark,
    prompt,
    reset,
    restore,
    bubbleAt,
  };
}
