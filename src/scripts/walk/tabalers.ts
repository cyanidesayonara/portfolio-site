/*
  Marching 3D Rambla Tabalers percussion drum squad along the Rambla.
  Collapsed rig per drummer keeps draw calls compact and hides completely outside 56 m.
*/
import * as THREE from 'three';
import { makePerson, M, cyl, holdAt, rod, shadowed, type PersonModel } from './models';
import { collapseRig } from './bake';
import { TabalersState, TABALERS_RADIUS, V1_TABALERS_LAYOUT, type TabalersLayout } from './tabalersLogic';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { FeelState, TelegraphPool } from './telegraph';

export interface TabalersCtx {
  scene: THREE.Scene;
  groundY: number;
  hud: Hud;
  audio: WalkAudio;
  telegraphs: TelegraphPool;
  feel: FeelState;
  dog: { x: number; y: number; z: number };
  humanSay: (text: string, ttl?: number, tone?: 'paper' | 'win' | 'loud') => void;
  addBones: (n: number, why?: string) => void;
  completeGoal: (id: string) => void;
  onDone?: (key: string) => void;
  burst: (x: number, y: number, z: number, color: number, n?: number, spd?: number, up?: number, life?: number, g?: number) => void;
  onHitDog: (vx: number, vz: number, vy?: number) => void;
  busy: () => boolean;
  layout?: TabalersLayout;
}

const SKIN_COLS = [0xf2c6a0, 0xe0ac82, 0xc99368, 0xf6d4b2];
const HAIR_COLS = [0x2a1d14, 0x1a1512, 0x5c3a22, 0x8a5e3b];

/** Where the drum hangs in front of its drummer, and how far its skin leans forward. */
const DRUM = { x: 0.35, y: 0.96, tilt: -0.22 };
const beat = holdAt(0, 0, 0, [1, 0, 0]);

/** Hangs a drum on somebody and puts a mallet in each hand. */
export function wearDrum(p: PersonModel, color = 0xc8322a) {
  const drumMat = M(color, 0.55);
  const rimMat = M(0xf4f1ea, 0.45);
  const stickMat = M(0xd8b47c, 0.7), skinMat = M(0xefe6d2, 0.8), strapMat = M(0x2b2b30, 0.9);
  // The drum hangs in front from straps over the shoulders, its skin up and a little forward.
  const drum = new THREE.Group();
  const shell = cyl(0.21, 0.21, 0.36, drumMat, 24), band = cyl(0.216, 0.216, 0.025, rimMat, 24), low = band.clone(), skin = cyl(0.2, 0.2, 0.012, skinMat, 24);
  band.position.y = 0.17; low.position.y = -0.17; skin.position.y = 0.18;
  drum.add(shell, band, low, skin);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2, b = a + Math.PI / 10;
    drum.add(rod(new THREE.Vector3(Math.cos(a) * 0.213, 0.16, Math.sin(a) * 0.213), new THREE.Vector3(Math.cos(b) * 0.213, -0.16, Math.sin(b) * 0.213), 0.004, rimMat, 4));
  }
  drum.position.set(DRUM.x, DRUM.y, 0);
  drum.rotation.z = DRUM.tilt;
  p.group.add(drum);
  for (const s of [-1, 1]) p.group.add(rod(new THREE.Vector3(0.1, 1.44, s * 0.1), new THREE.Vector3(DRUM.x - 0.15, DRUM.y + 0.2, s * 0.13), 0.011, strapMat, 5));
  // A mallet through each fist.
  p.palms.forEach((palm, k) => {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), rimMat);
    tip.position.x = 0.25;
    // It lies across the palm at a slant, more in line with the arm than with the thumb.
    const mallet = new THREE.Group();
    mallet.rotation.z = -0.95;
    mallet.add(rod(new THREE.Vector3(-0.05, 0, 0), new THREE.Vector3(0.24, 0, 0), 0.008, stickMat, 6), tip);
    palm.add(mallet);
    p.closed[k] = 1;
  });
}

/** After animate(): beat it. `phase` runs from 0 to 1 with each beat. */
export function playDrum(p: PersonModel, phase: number) {
  // The right hand lands on the beat and the left between two; the other is on its way up.
  for (const k of [0, 1] as const) {
    const up = Math.sin(Math.PI * ((phase + (k ? 0 : 0.5)) % 1)) ** 0.7, side = k ? 1 : -1;
    beat.set(DRUM.x - 0.17 - up * 0.02, DRUM.y + 0.27 + up * 0.1, side * 0.2);
    beat.thumb.set(0.2, -0.05 + up * 0.75, -side).normalize();
    p.take(k, beat);
  }
}

/** Spawns and animates the 4-piece Rambla Tabalers drum squad. */
export function createTabalers(ctx: TabalersCtx) {
  const layout = ctx.layout ?? V1_TABALERS_LAYOUT;
  const state = new TabalersState(layout);
  const Y = ctx.groundY;
  const squadGroup = new THREE.Group();
  ctx.scene.add(squadGroup);

  const slots: [number, number][] = [
    [0.9, -1.0],
    [0.9, 1.0],
    [-0.9, -1.0],
    [-0.9, 1.0],
  ];

  const drummers = slots.map(([ox, oz], idx) => {
    const p = makePerson({
      top: 0xe8b42c,
      trousers: 0x242a3d,
      hair: HAIR_COLS[idx],
      skin: SKIN_COLS[idx],
      hairStyle: idx % 2 ? 'ponytail' : 'short',
      prop: 'none',
      height: 0.92 + (idx % 2) * 0.06,
    });
    wearDrum(p);

    p.group.position.set(ox, 0, oz);
    shadowed(p.group);
    collapseRig(p.group);
    squadGroup.add(p.group);
    return { person: p, ox, oz };
  });

  let braved = false;

  const update = (dt: number, time: number) => {
    const d = Math.hypot(ctx.dog.x - state.x, ctx.dog.z - state.z);
    const vis = ctx.dog.z > layout.visMinZ && d < 52;
    squadGroup.visible = vis;

    const { beatHit, spooked } = state.step(dt, ctx.dog, ctx.busy());
    squadGroup.position.set(state.x, Y, state.z);
    squadGroup.rotation.y = state.dir > 0 ? 0 : Math.PI;

    if (vis) {
      drummers.forEach((dr, i) => {
        dr.person.animate(time + i * 0.35, { speed: state.speed, pose: 'walk' });
        playDrum(dr.person, state.beatPhase);
      });
    }

    if (beatHit && d < 28) {
      ctx.audio.drum({ x: state.x, z: state.z });
      if (d < 8.5) ctx.feel.kick(0.06);
    }

    if (d < 32 && state.calmedT <= 0) {
      const col = state.beatPhase > 0.72 ? 0xff4a7a : 0xe5487a;
      ctx.telegraphs.ring(state.x, Y + 0.04, state.z, TABALERS_RADIUS, state.beatPhase, col);
    }

    if (spooked) {
      const dx = ctx.dog.x - state.x, dz = ctx.dog.z - state.z;
      const dl = Math.hypot(dx, dz) || 1;
      ctx.onHitDog((dx / dl) * 5.2, (dz / dl) * 5.2, 1.9);
      ctx.audio.whine();
      ctx.feel.kick(0.22);
      ctx.hud.shout('TOO LOUD!', 'bad');
      ctx.hud.say('tabalers', 'Pum! Pum! Pum!', 1.2, 'loud');
    }
  };

  const bark = () => {
    if (state.tryBarkBrave(ctx.dog.x, ctx.dog.z) !== 'calmed') return false;
    ctx.audio.bark();
    ctx.feel.kick(0.2);
    ctx.burst(state.x, Y + 1.4, state.z, 0x5eea8c, 24, 3.2, 3.2, 0.8, 5);
    ctx.hud.say('tabalers', 'Aquesta gossa té ritme!', 2.2, 'win');
    if (!braved) {
      braved = true;
      ctx.audio.goal();
      ctx.addBones(5);
      ctx.onDone?.('town:tabalers');
      ctx.completeGoal('tabalers');
      ctx.hud.shout('ON THE BEAT! +5', 'good');
      ctx.humanSay('They love your rhythm!', 2.0, 'win');
    } else {
      ctx.hud.shout('GOOD RHYTHM!', 'good');
    }
    return true;
  };

  const prompt = (): { key: string; label: string } | null => {
    if (state.calmedT <= 0 && Math.hypot(ctx.dog.x - state.x, ctx.dog.z - state.z) <= 6.8) {
      return { key: 'E', label: 'Bark on the beat (Tabalers)' };
    }
    return null;
  };

  const reset = () => {
    state.reset();
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('town:tabalers')) {
      braved = true;
      state.bravedOnce = true;
    }
  };

  return {
    state,
    update,
    bark,
    prompt,
    reset,
    restore,
  };
}
