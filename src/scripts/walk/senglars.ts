/*
  3D runtime and visuals for the senglars on Dalt de la Vila: a sow and her three young walking
  down the cobbled climb (senglarsLogic.ts holds the rules). A ring around the sow shows how
  close is too close; the boars are hidden outside Dalt de la Vila or while idle (0 draw calls at
  spawn).
*/
import { addBody } from './solid';
import * as THREE from 'three';
import { M, box, cyl, sphere, shadowed } from './models';
import { collapseRig } from './bake';
import { hillFloorLocal } from './hill';
import { SenglarsState, SENGLARS_BERTH, SENGLARS_YOUNG_BERTH } from './senglarsLogic';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { FeelState, TelegraphPool } from './telegraph';

export interface SenglarsCtx {
  scene: THREE.Scene;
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
  onHitDog: (vx: number, vz: number, vy?: number) => void;
  canStart: () => boolean;
  floor?: (x: number, z: number) => number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function makeBoar(young = false) {
  const g = new THREE.Group();
  // The young are lighter, ginger-brown (they lose their stripes in the first months).
  const coat = M(young ? 0x8a5e3a : 0x4b3526, 0.9);
  const mane = M(young ? 0x5a3a22 : 0x2c1e15, 0.95);
  const snout = M(0x9a6d62, 0.8);
  const tusk = M(0xf4efe2, 0.45);
  const eye = M(0xffb020, 0.35);

  const body = new THREE.Group();
  // A barrel body, heavier at the shoulders, with a bristly mane along the spine.
  const torso = sphere(0.5, coat, 14, 10);
  torso.scale.set(0.68, 0.62, 1.18);
  torso.position.set(0, 0.62, 0.05);
  body.add(torso);
  const hump = sphere(0.42, coat, 12, 8);
  hump.scale.set(0.82, 0.86, 0.9);
  hump.position.set(0, 0.74, -0.3);
  body.add(hump);
  for (let i = 0; i < (young ? 0 : 9); i++) {
    const spike = cyl(0.0, 0.07, 0.2, mane, 5);
    spike.position.set(0, 1.0 + Math.sin((i / 8) * Math.PI) * 0.06 - i * 0.012, -0.52 + i * 0.12);
    spike.rotation.x = 0.35;
    body.add(spike);
  }

  // A wedge head tapering to the snout.
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.28, 0.5, 7), coat);
  head.rotation.x = -Math.PI / 2 + 0.22;
  head.position.set(0, 0.55, -0.74);
  body.add(head);

  const nose = cyl(0.14, 0.16, 0.24, snout, 8);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.48, -0.96);
  body.add(nose);

  for (const s of [-1, 1]) {
    if (!young) {
      const tk = cyl(0.015, 0.045, 0.24, tusk, 6);
      tk.position.set(s * 0.16, 0.48, -0.92);
      tk.rotation.set(-0.55, 0, s * -0.45);
      body.add(tk);
    }

    const ear = box(0.12, 0.18, 0.1, mane);
    ear.position.set(s * 0.2, 0.82, -0.58);
    ear.rotation.z = s * -0.3;
    body.add(ear);

    const ey = sphere(0.04, eye, 6, 5);
    ey.position.set(s * 0.22, 0.66, -0.78);
    body.add(ey);
  }

  const tail = cyl(0.025, 0.03, 0.28, mane, 6);
  tail.position.set(0, 0.72, 0.64);
  tail.rotation.x = -0.6;
  body.add(tail);

  g.add(body);

  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.22, -0.38], [0.22, -0.38], [-0.22, 0.38], [0.22, 0.38]] as const) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.4, lz);
    // Thin legs on small dark hooves.
    const shin = cyl(0.07, 0.04, 0.36, mane, 7);
    shin.position.y = -0.18;
    leg.add(shin);
    const hoof = box(0.1, 0.06, 0.12, M(0x1a1410, 0.6));
    hoof.position.set(0, -0.37, -0.01);
    leg.add(hoof);
    g.add(leg);
    legs.push(leg);
  }

  if (young) g.scale.setScalar(0.5);
  addBody(g, { x0: -0.35, x1: 0.35, r: 0.26, top: 0.9 });
  shadowed(g);
  collapseRig(g);
  g.visible = false;
  return { group: g, legs };
}

/** Instantiates and drives the senglars on Dalt de la Vila's climb. */
export function createSenglars(ctx: SenglarsCtx) {
  const hillFloor = ctx.floor ?? hillFloorLocal;
  const state = new SenglarsState();
  const boars = state.boars.map((b) => {
    const m = makeBoar(b.young);
    ctx.scene.add(m.group);
    return m;
  });
  let provokedTip = 0;
  let doneOnce = false;

  const start = () => {
    if (state.active || !state.canTrigger(ctx.dog, !ctx.canStart())) return false;
    state.start(ctx.dog.x);
    ctx.hud.shout('SENGLARS!', 'loud');
    ctx.humanSay('Boars! A mother and her young. Let them by, Millie.', 2.6, 'loud');
    ctx.hud.toast(
      'Senglars',
      'A sow and her young are coming down from the Serralada de Marina. Give them a wide berth: stay outside the ring, keep quiet and let them pass.',
      '#ffb020',
      5,
    );
    ctx.audio.honk({ x: 0, z: 196 });
    return true;
  };

  const provoked = (why: 'close' | 'bark') => {
    ctx.hud.shout(why === 'bark' ? "DON'T BARK AT HER!" : 'TOO CLOSE!', 'bad');
    ctx.audio.honk({ x: state.sow.x, z: state.sow.z });
    ctx.feel.kick(0.2);
    if (provokedTip < 2) {
      provokedTip++;
      ctx.hud.toast('Senglars', 'A sow with young will charge to protect them. Next time, step to the far side of the climb and stay quiet.', '#ff6b5a', 3.5);
    }
  };

  const update = (dt: number, time: number, nearHill: boolean) => {
    if (!nearHill) {
      if (state.active) state.reset();
      for (const b of boars) b.group.visible = false;
      return;
    }

    if (!state.active) start();
    const res = state.step(dt, ctx.dog);

    if (res.appeared) ctx.audio.honk({ x: state.lane, z: 196 });
    if (res.provoked) provoked(res.provoked);
    if (res.hit) {
      const dx = ctx.dog.x - res.hit.x;
      const sx = Math.abs(dx) > 0.15 ? Math.sign(dx) : (ctx.dog.x >= 0 ? 1 : -1);
      ctx.onHitDog(sx * 5.4, -3.0, 2.2);
      ctx.hud.flash('rgba(255, 90, 54, 0.34)');
      ctx.audio.whine();
      ctx.audio.stumble();
      ctx.feel.kick(0.36);
      ctx.feel.hitstop(0.08);
      ctx.burst(ctx.dog.x, ctx.dog.y + 0.45, ctx.dog.z, 0xc9b59c, 16, 2.8, 2.4, 0.55, 5);
      ctx.hud.shout('BOAR BUMP!', 'bad');
      ctx.humanSay('Oof! She meant that.', 1.8, 'loud');
    }
    if (res.passed) {
      ctx.audio.goal();
      ctx.feel.kick(0.15);
      if (!doneOnce) {
        doneOnce = true;
        ctx.hud.shout('LET THEM PASS! +6', 'good');
        ctx.addBones(6);
        ctx.onDone?.('hill:senglars');
        ctx.completeGoal('hill_senglars');
      } else {
        ctx.hud.shout('LET THEM PASS!', 'good');
      }
      ctx.humanSay('Good girl. Off they go, back to the hills.', 2.2, 'win');
    }

    if (!state.active) {
      for (const b of boars) b.group.visible = false;
      return;
    }

    // The berth ring around the sow fills as Millie gets near it.
    if (state.phase === 'warning' || state.phase === 'walking') {
      const sow = state.sow;
      const d = Math.hypot(ctx.dog.x - sow.x, ctx.dog.z - sow.z);
      const near = clamp(1 - (d - SENGLARS_BERTH) / 4, 0.1, 1);
      ctx.telegraphs.ring(sow.x, hillFloor(sow.x, sow.z) + 0.08, sow.z, SENGLARS_BERTH, near, near > 0.7 ? 0xff5a36 : 0xffb020);
      for (const b of state.boars) {
        if (!b.young) continue;
        ctx.telegraphs.ring(b.x, hillFloor(b.x, b.z) + 0.08, b.z, SENGLARS_YOUNG_BERTH, 0.2, 0xffb020);
      }
    }
    if (state.phase === 'charging') {
      ctx.telegraphs.lane(state.charge.sx, state.charge.sz, state.charge.tx, state.charge.tz, hillFloor(state.sow.x, state.sow.z) + 0.08, 1.4, 1, 0xff3b2f);
    }

    const moving = state.phase !== 'warning';
    const pace = state.phase === 'charging' ? 26 : state.phase === 'leaving' ? 18 : 11;
    state.boars.forEach((st, i) => {
      const vis = boars[i];
      vis.group.visible = true;
      const gy = hillFloor(st.x, st.z);
      vis.group.position.set(st.x, gy, st.z);
      const onSlope = st.z >= 178 && st.z <= 196;
      // Facing downhill (-z) while walking; the sow turns toward Millie when she charges.
      const yaw = state.phase === 'charging' && i === 0
        ? Math.atan2(-(state.charge.tx - state.charge.sx), -(state.charge.tz - state.charge.sz))
        : 0;
      vis.group.rotation.set(onSlope && moving ? -0.22 : 0, yaw, Math.sin(time * pace + i) * 0.03);
      vis.legs.forEach((l, li) => {
        const ph = li < 2 ? 0 : Math.PI;
        const side = li % 2 ? 0 : Math.PI * 0.5;
        l.rotation.x = moving ? Math.sin(time * pace * 1.6 + ph + side + i) * 0.55 : (li === 0 && i === 0 ? Math.sin(time * 10) * 0.4 : 0);
      });
    });
  };

  const bark = (): boolean => {
    if (!state.bark(ctx.dog)) return false;
    ctx.audio.bark();
    provoked('bark');
    return true;
  };

  const prompt = (): { key: string; label: string } | null => null;

  const banner = (): string | null => {
    if (!state.active || state.phase === 'leaving') return null;
    if (state.phase === 'charging') return 'The sow is charging!';
    return 'Senglars: keep outside the ring and stay quiet until they have passed.';
  };

  const reset = () => {
    state.reset();
    for (const b of boars) b.group.visible = false;
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('hill:senglars')) { state.survivedOnce = true; doneOnce = true; }
  };

  return {
    state,
    get active() { return state.active; },
    start,
    update,
    bark,
    prompt,
    banner,
    reset,
    restore,
  };
}

export type SenglarsChase = ReturnType<typeof createSenglars>;
