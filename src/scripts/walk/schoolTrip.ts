/*
  The school trip outside the Museu (in the hill's local frame): a class of three and their teacher
  around the marble legionary while the museum guide talks about Roman Baetulo. Bark near the class
  to help; then head off the kids who wander toward the edges of the terrace and bark to send them
  back (schoolTripLogic.ts holds the rules). It took over the old guardian boss's slot and goal id.
*/
import * as THREE from 'three';
import { makePerson } from './models';
import { HILL } from './hill';
import { buildLegionary, buildMedallion, PLINTH_H } from './legionaryStatue';
import {
  SchoolTripState, TRIP_STATUE, TRIP_TEACHER, TRIP_EDGES, TRIP_TALK, TRIP_MAX_LOST, TRIP_START_R,
} from './schoolTripLogic';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { FeelState, TelegraphPool } from './telegraph';

export interface SchoolTripCtx {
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
  midY?: number;
}

const KID_NAMES = ['Pau', 'Laia', 'Jan'];
const KID_LOOKS = [
  { top: 0x2f8a5a, trousers: 0x1c2340, hair: 0x2a1d14, hairStyle: 'short' as const, skin: 0xe0ac7e },
  { top: 0xe5487a, trousers: 0x40455c, hair: 0x6b4026, hairStyle: 'ponytail' as const, skin: 0xf2c49e },
  { top: 0x3d73c7, trousers: 0x2b2b2b, hair: 0x1a1a1a, hairStyle: 'short' as const, skin: 0x8d5a3b },
];
/** What the guide says as the talk goes on (in Catalan, like the rest of the town's speech). */
const TALK_LINES = [
  'Fa dos mil anys, aquí hi havia Baetulo, una ciutat romana.',
  'Sota el Museu encara es veuen els carrers i les termes.',
  'Aquest legionari és de marbre. No el toqueu!',
  'Els romans feien mosaics amb milers de tessel·les.',
  'Qui sap què vol dir "Baetulo"?',
];

export function createSchoolTrip(ctx: SchoolTripCtx) {
  const Y = ctx.midY ?? HILL.midY;
  const state = new SchoolTripState();
  const medallion = ctx.addObject(buildMedallion());
  medallion.position.set(TRIP_STATUE.x, Y + 0.015, TRIP_STATUE.z);
  const statue = buildLegionary();
  ctx.addObject(statue.root);
  statue.root.position.set(TRIP_STATUE.x, Y + PLINTH_H, TRIP_STATUE.z);
  statue.root.rotation.y = Math.PI / 2; // facing the class and the Museu door
  statue.coreMat.emissive.setHex(0x8a5e1a);
  statue.coreMat.emissiveIntensity = 0.25;

  const kids = KID_LOOKS.map((look) => {
    const m = makePerson({ ...look, height: 0.7, shorts: true, prop: 'none' });
    // Small kids barely cast a visible shadow, and skipping it keeps the terrace inside the draw-call budget.
    m.group.traverse((o) => { o.castShadow = false; });
    ctx.addObject(m.group);
    return m;
  });
  const teacher = makePerson({ top: 0x6b5a48, trousers: 0x2a2f3d, hair: 0x2a1d14, hairStyle: 'bun', prop: 'none' });
  ctx.addObject(teacher.group);
  teacher.group.position.set(TRIP_TEACHER.x, Y, TRIP_TEACHER.z);
  const all: THREE.Object3D[] = [medallion, statue.root, teacher.group, ...kids.map((k) => k.group)];
  const headings = kids.map(() => 0);
  let doneOnce = false;
  let lineT = 2, lineI = 0, lastSpeaker = 0;
  const distToClass = () => Math.hypot(ctx.dog.x - TRIP_STATUE.x, ctx.dog.z - TRIP_STATUE.z);

  const scoreboard = () => {
    const wandering = state.kids.filter((k) => k.mode === 'wander');
    const hint = wandering.length
      ? `${KID_NAMES[state.kids.indexOf(wandering[0])]} is heading for ${TRIP_EDGES[wandering[0].edge].label}! Get close and bark [E].`
      : 'Keep the class together until the guide finishes.';
    ctx.hud.setBoss({
      name: 'SCHOOL TRIP',
      hp: Math.max(0, TRIP_TALK - state.t),
      maxHp: TRIP_TALK,
      phase: `Wandered off ${state.lost}/${TRIP_MAX_LOST}`,
      hint,
      accent: wandering.length ? '#ffb020' : '#5eea8c',
    });
  };

  const start = () => {
    if (state.active || !ctx.canStart()) return false;
    state.start();
    lineT = 1.5;
    lineI = 0;
    ctx.hud.shout('SCHOOL TRIP!', 'loud');
    ctx.hud.toast('School trip', `Help the teacher keep the class together through the guide's talk. When a kid wanders off, get close and bark [E]. ${TRIP_MAX_LOST} lost and the trip is off.`, '#5eea8c', 5.5);
    ctx.hud.say('teacher', 'Ens ajudes a tenir-los junts?', 2.2);
    ctx.humanSay('Millie, you are on sheepdog duty.', 2.0);
    ctx.audio.chime();
    return true;
  };

  const update = (dt: number, time: number, near: boolean) => {
    for (const o of all) o.visible = near;
    if (!near) {
      if (state.active) { state.reset(); ctx.hud.setBoss(null); }
      return;
    }
    const ev = state.step(dt, ctx.dog);

    if (ev.wandered !== undefined) {
      lastSpeaker = ev.wandered;
      ctx.hud.say('teacher', `${KID_NAMES[ev.wandered]}, on vas?`, 1.6, 'loud');
      ctx.audio.hey();
    }
    if (ev.lost !== undefined) {
      lastSpeaker = ev.lost;
      ctx.hud.shout(`${KID_NAMES[ev.lost].toUpperCase()} WANDERED OFF (${state.lost}/${TRIP_MAX_LOST})`, 'bad');
      ctx.hud.say('teacher', `${KID_NAMES[ev.lost]}! Torna amb el grup!`, 2.0, 'loud');
      ctx.audio.whine();
    }
    if (ev.won) {
      ctx.hud.setBoss(null);
      ctx.audio.goal();
      ctx.burst(TRIP_STATUE.x + 2, Y + 1.4, TRIP_STATUE.z, 0x5eea8c, 30, 3.6, 3.8, 0.9, 5);
      ctx.hud.say('teacher', 'Moltes gràcies! Quina gossa més bona.', 2.4, 'win');
      if (!doneOnce) {
        doneOnce = true;
        ctx.hud.shout('NOBODY LEFT BEHIND! +12', 'loud');
        ctx.addBones(12);
        ctx.onDone?.('hill:mosaic');
        ctx.completeGoal('hill_mosaic');
      } else {
        ctx.hud.shout('CLASS KEPT TOGETHER!', 'good');
      }
      ctx.humanSay('Best sheepdog in Badalona.', 2.2, 'win');
    }
    if (ev.failed) {
      ctx.hud.setBoss(null);
      ctx.hud.toast('School trip', 'The teacher is taking the class back inside. Bark [E] by the statue to help with the next talk.', '#ffb020', 3.5);
      ctx.hud.say('teacher', 'Prou! Tothom a dins.', 2.0, 'loud');
    }
    if (ev.quit) {
      ctx.hud.setBoss(null);
      ctx.hud.toast('School trip', 'You left the terrace. The teacher rounds the class up herself.', '#ffb020', 2.5);
    }

    if (state.talking) {
      scoreboard();
      lineT -= dt;
      if (lineT <= 0) {
        ctx.hud.say('guide', TALK_LINES[lineI % TALK_LINES.length], 3.2);
        lineI++;
        lineT = TRIP_TALK / TALK_LINES.length;
      }
      // Each wanderer: a ring under them that fills as they near the edge, and a beacon on the edge.
      for (const k of state.kids) {
        if (k.mode !== 'wander') continue;
        ctx.telegraphs.ring(k.x, Y + 0.05, k.z, 1.0, Math.max(0.1, k.progress), k.progress > 0.7 ? 0xff6b5a : 0xffb020);
        const e = TRIP_EDGES[k.edge];
        ctx.telegraphs.beacon(e.x, Y + 0.05, e.z, 1.2, time, 0xff6b5a);
      }
    }

    // Kids walk to where the logic puts them, face the statue while listening and their way otherwise.
    state.kids.forEach((k, i) => {
      const kid = kids[i];
      const px = kid.group.position.x, pz = kid.group.position.z;
      const moving = Math.hypot(k.x - px, k.z - pz) > 1e-3;
      if (moving) headings[i] = Math.atan2(k.z - pz, k.x - px);
      else if (k.mode === 'listen') headings[i] = Math.atan2(TRIP_STATUE.z - k.z, TRIP_STATUE.x - k.x);
      kid.group.position.set(k.x, Y, k.z);
      kid.group.rotation.y = -headings[i];
      kid.animate(time + i * 1.3, { speed: moving ? (k.mode === 'return' ? 1.7 : k.speed) : 0, pose: moving ? 'walk' : 'stand' });
    });
    teacher.group.rotation.y = -Math.atan2(TRIP_STATUE.z - TRIP_TEACHER.z, TRIP_STATUE.x - TRIP_TEACHER.x);
    teacher.animate(time + 5, { speed: 0, pose: 'stand' });
  };

  const bark = () => {
    if (!state.active && ctx.canStart() && distToClass() < TRIP_START_R) return start();
    if (!state.talking) return false;
    const sent = state.bark(ctx.dog);
    if (!sent.length) return false;
    ctx.audio.bark();
    for (const i of sent) {
      lastSpeaker = i;
      const k = state.kids[i];
      ctx.burst(k.x, Y + 1.0, k.z, 0x5eea8c, 12, 2.4, 2.2, 0.5, 5);
    }
    ctx.hud.shout(sent.length > 1 ? 'ROUNDED UP!' : 'BACK TO THE GROUP!', 'good');
    ctx.hud.say('kids', sent.length > 1 ? 'Ja venim, ja venim!' : 'Vale, vale!', 1.4);
    ctx.feel.kick(0.15);
    return true;
  };

  const prompt = (): { key: string; label: string } | null => {
    if (!state.active && ctx.canStart() && distToClass() < TRIP_START_R) {
      return { key: 'E', label: doneOnce ? 'Help with the next school trip' : 'Help the teacher with the school trip' };
    }
    if (state.talking && state.kids.some((k) => k.mode === 'wander' && Math.hypot(k.x - ctx.dog.x, k.z - ctx.dog.z) <= 3.2)) {
      return { key: 'E', label: 'Send them back to the group' };
    }
    return null;
  };

  const banner = (): string | null => (state.talking ? 'School trip: keep the class together until the guide finishes!' : null);

  const reset = () => {
    state.reset();
    ctx.hud.setBoss(null);
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('hill:mosaic')) { doneOnce = true; state.wonOnce = true; }
  };

  return {
    state,
    get active() { return state.active; },
    start,
    update,
    bark,
    onWhirl: (_x: number, _z: number) => false,
    prompt,
    banner,
    reset,
    restore,
    teacherPos: () => ({ x: TRIP_TEACHER.x, y: Y + 2.0, z: TRIP_TEACHER.z }),
    kidsPos: () => { const k = state.kids[lastSpeaker]; return { x: k.x, y: Y + 1.6, z: k.z }; },
  };
}
