/*
  3D presentation, telegraphs, and animation for Boss #3: the Roman Mosaic Guardian
  outside Museu on Dalt de la Vila's mid-terrace.
  Modeled as a weathered marble legionary statue (muscle cuirass, crested helmet, curved
  shield, pilum) with a mosaic roundel in the chest as its weak point. Uses baked
  vertex-colored geometry (~7 meshes total, 0 draw calls when outside Dalt de la Vila) and a guarded HUD boss bar so multiple bosses never
  clear each other's bar.
*/
import * as THREE from 'three';
import { M, box, cyl, sphere, rod, shadowed } from './models';
import { bakeStatic } from './bake';
import { HILL } from './hill';
import { MosaicState, MOSAIC_HOME, MOSAIC_MAX_PLAYER_HITS } from './mosaicLogic';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import type { FeelState, TelegraphPool } from './telegraph';

export interface MosaicBossCtx {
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
  onHitDog: (vx: number, vz: number, vy?: number) => void;
  canStart: () => boolean;
}

const Y = HILL.midY;
const PLINTH_H = 0.24;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function buildMedallion() {
  const g = new THREE.Group();
  const travertine = M(0xd6cbb4, 0.85);
  const terracotta = M(0xb85232, 0.78);
  const cobalt = M(0x2d4b7a, 0.78);
  const gold = M(0xd6a642, 0.45, 0.55);

  const disk = cyl(2.25, 2.4, PLINTH_H, travertine, 18);
  disk.position.y = PLINTH_H / 2;
  g.add(disk);

  const ring = cyl(1.78, 1.82, 0.04, terracotta, 16);
  ring.position.y = PLINTH_H + 0.02;
  g.add(ring);

  const centerTile = cyl(1.05, 1.05, 0.05, cobalt, 12);
  centerTile.position.y = PLINTH_H + 0.03;
  g.add(centerTile);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tess = box(0.26, 0.06, 0.26, i % 2 === 0 ? gold : terracotta);
    tess.position.set(Math.cos(a) * 1.45, PLINTH_H + 0.04, Math.sin(a) * 1.45);
    tess.rotation.y = a;
    g.add(tess);
  }

  shadowed(g);
  bakeStatic(g, 0, false);
  return g;
}

function buildMosaicRig() {
  // A weathered marble legionary statue come to life: a muscle cuirass with a leather-strip skirt
  // and a belt, a cape, a crested helmet over a carved face, a curved shield and a pilum. The weak
  // point is a mosaic roundel set flush into the chest (it glows when the shield swings open).
  const root = new THREE.Group();
  const marble = M(0xd9d1bf, 0.82);
  const marbleShade = M(0xc4baa4, 0.86);
  const terracotta = M(0xa8543a, 0.8);
  const cobalt = M(0x2c4b7a, 0.68);
  const bronze = M(0xa9853f, 0.45, 0.55);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffd25a,
    emissive: 0xffa020,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.2,
  });

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 1.05;
  root.add(torsoPivot);

  const torsoMesh = new THREE.Group();
  // Muscle cuirass: a lathe from waist to shoulders, flattened front to back.
  const cuirass = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.0, -0.22), new THREE.Vector2(0.36, -0.22), new THREE.Vector2(0.33, 0.0), new THREE.Vector2(0.38, 0.3),
    new THREE.Vector2(0.46, 0.62), new THREE.Vector2(0.4, 0.82), new THREE.Vector2(0.18, 0.9), new THREE.Vector2(0.0, 0.9),
  ], 16), marble);
  cuirass.scale.set(1, 1, 0.68);
  torsoMesh.add(cuirass);
  // Belt, and the skirt of hanging strips (pteruges) around the hips.
  const belt = cyl(0.37, 0.37, 0.1, bronze, 16);
  belt.scale.z = 0.7;
  belt.position.y = -0.2;
  torsoMesh.add(belt);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const strip = box(0.12, 0.42, 0.03, i % 2 ? marbleShade : terracotta);
    strip.position.set(Math.sin(a) * 0.38, -0.44, Math.cos(a) * 0.27);
    strip.rotation.y = a;
    torsoMesh.add(strip);
  }
  // Shoulder guards and the cape hanging down the back.
  for (const s of [-1, 1]) {
    const pld = sphere(0.2, marbleShade, 10, 6);
    pld.scale.set(1.2, 0.7, 1);
    pld.position.set(s * 0.5, 0.78, 0);
    torsoMesh.add(pld);
  }
  const cape = box(0.86, 1.3, 0.06, terracotta);
  cape.position.set(0, 0.15, -0.34);
  cape.rotation.x = -0.12;
  torsoMesh.add(cape);
  // Neck and the carved face: brow, nose and chin under the helmet.
  const neck = cyl(0.13, 0.16, 0.2, marble, 10);
  neck.position.y = 0.98;
  torsoMesh.add(neck);
  const head = sphere(0.22, marble, 14, 10);
  head.scale.set(0.95, 1.12, 1);
  head.position.y = 1.24;
  torsoMesh.add(head);
  const nose = box(0.05, 0.11, 0.07, marble);
  nose.position.set(0, 1.22, 0.22);
  torsoMesh.add(nose);
  const brow = box(0.3, 0.04, 0.06, marbleShade);
  brow.position.set(0, 1.3, 0.19);
  torsoMesh.add(brow);
  // Galea: a dome, cheek guards, a flared neck guard and an arched crest.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), bronze);
  dome.position.y = 1.3;
  torsoMesh.add(dome);
  for (const s of [-1, 1]) {
    const cheek = box(0.04, 0.2, 0.14, bronze);
    cheek.position.set(s * 0.22, 1.18, 0.08);
    torsoMesh.add(cheek);
  }
  const neckGuard = box(0.44, 0.04, 0.16, bronze);
  neckGuard.position.set(0, 1.27, -0.24);
  neckGuard.rotation.x = 0.4;
  torsoMesh.add(neckGuard);
  const crest = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 6, 14, Math.PI), terracotta);
  crest.rotation.y = Math.PI / 2;
  crest.position.y = 1.32;
  crest.scale.set(1, 1, 0.6);
  torsoMesh.add(crest);
  // The roundel's tesserae ring, flush on the chest.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const t = box(0.07, 0.07, 0.03, i % 2 ? cobalt : terracotta);
    t.position.set(Math.cos(a) * 0.27, 0.42 + Math.sin(a) * 0.27, 0.31);
    torsoMesh.add(t);
  }
  shadowed(torsoMesh);
  bakeStatic(torsoMesh, 0, false);
  torsoPivot.add(torsoMesh);

  // The weak point: a mosaic roundel set into the chest.
  const core = cyl(0.2, 0.2, 0.04, coreMat, 16);
  core.rotation.x = Math.PI / 2;
  core.position.set(0, 0.42, 0.31);
  core.userData.dynamic = true;
  torsoPivot.add(core);

  // Left arm: upper arm and forearm holding a curved scutum with a bronze boss.
  const shieldArm = new THREE.Group();
  shieldArm.position.set(-0.56, 0.7, 0.04);
  shieldArm.add(rod(V(0, 0, 0), V(-0.08, -0.42, 0.06), 0.1, marble, 8));
  shieldArm.add(rod(V(-0.08, -0.42, 0.06), V(-0.1, -0.58, 0.36), 0.085, marble, 8));
  // A curved panel (an open cylinder segment), painted on both sides.
  const scutum = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.25, 12, 1, true, -0.42, 0.84), M(0x2c4b7a, 0.68, 0, { side: THREE.DoubleSide }));
  scutum.position.set(-0.2, -0.45, -0.72);
  shieldArm.add(scutum);
  const boss = sphere(0.13, bronze, 10, 6);
  boss.position.set(-0.2, -0.45, 0.4);
  shieldArm.add(boss);
  for (let i = 0; i < 6; i++) {
    const t = box(0.1, 0.1, 0.03, i % 2 ? terracotta : bronze);
    t.position.set(-0.2 + (i % 3 - 1) * 0.22, -0.2 - Math.floor(i / 3) * 0.5, 0.39);
    shieldArm.add(t);
  }
  shadowed(shieldArm);
  bakeStatic(shieldArm, 0, false);
  torsoPivot.add(shieldArm);

  // Right arm: upper arm and forearm with a pilum held point-forward.
  const spearArm = new THREE.Group();
  spearArm.position.set(0.56, 0.7, 0.04);
  spearArm.add(rod(V(0, 0, 0), V(0.08, -0.42, 0.06), 0.1, marble, 8));
  spearArm.add(rod(V(0.08, -0.42, 0.06), V(0.12, -0.5, 0.36), 0.085, marble, 8));
  const hand = sphere(0.08, marble, 8, 6);
  hand.position.set(0.12, -0.5, 0.4);
  spearArm.add(hand);
  spearArm.add(rod(V(0.12, -0.62, -0.5), V(0.12, -0.36, 1.1), 0.035, M(0x7a5c3a, 0.8), 6));
  spearArm.add(rod(V(0.12, -0.36, 1.1), V(0.12, -0.3, 1.5), 0.02, M(0x8a8f96, 0.4, 0.7), 6));
  shadowed(spearArm);
  bakeStatic(spearArm, 0, false);
  torsoPivot.add(spearArm);

  // Legs: tapered thigh and shin with bronze greaves and strapped sandals.
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.2, 1.0, 0);
    leg.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.5, 10), marble).translateY(-0.25));
    leg.add(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.085, 0.45, 10), bronze).translateY(-0.66));
    const sandal = box(0.18, 0.08, 0.34, M(0x6e5136, 0.85));
    sandal.position.set(0, -0.92, 0.07);
    leg.add(sandal);
    for (const zz of [-0.04, 0.12]) {
      const strap = box(0.2, 0.03, 0.04, M(0x6e5136, 0.85));
      strap.position.set(0, -0.86, zz);
      leg.add(strap);
    }
    shadowed(leg);
    bakeStatic(leg, 0, false);
    root.add(leg);
    legs.push(leg);
  }

  root.scale.setScalar(1.22);
  return { root, torsoPivot, shieldArm, spearArm, legs, coreMat };
}

/** Instantiates and drives Boss #3 (Roman Mosaic Guardian) outside Museu. */
export function createMosaicBoss(ctx: MosaicBossCtx) {
  const state = new MosaicState();
  let wasBossBarOn = false;

  const medallion = ctx.addObject(buildMedallion());
  medallion.position.set(MOSAIC_HOME.x, Y + 0.015, MOSAIC_HOME.z);

  const rig = buildMosaicRig();
  ctx.addObject(rig.root);

  const hideBarIfNeeded = () => {
    if (!wasBossBarOn) return;
    wasBossBarOn = false;
    ctx.hud.setBoss(null);
  };

  const applyHit = (kind: 'tile' | 'sweep') => {
    const dx = ctx.dog.x - state.x, dz = ctx.dog.z - state.z;
    const d = Math.hypot(dx, dz) || 1;
    ctx.onHitDog((dx / d) * 6.8, (dz / d) * 6.8, 2.2);
    ctx.hud.flash('rgba(232, 107, 42, 0.34)');
    ctx.audio.whine();
    ctx.feel.kick(0.36);
    ctx.feel.hitstop(0.08);
    ctx.burst(ctx.dog.x, ctx.dog.y + 0.5, ctx.dog.z, 0xe86b2a, 14, 2.6, 2.4, 0.55, 5);
    const left = Math.max(0, MOSAIC_MAX_PLAYER_HITS - state.playerHits);
    ctx.hud.shout(left > 0 ? `STONE-STRUCK! (${left} left)` : 'KNOCKED BACK!', 'bad');
    if (kind === 'sweep') ctx.humanSay('Watch that marble shield sweep!', 1.5, 'loud');
  };

  const handleCrackDamage = (res: 'hit' | 'defeated', via: string) => {
    ctx.audio.bark();
    ctx.audio.bell({ x: state.x, z: state.z });
    ctx.feel.hitstop(res === 'defeated' ? 0.12 : 0.09);
    ctx.feel.kick(res === 'defeated' ? 0.48 : 0.38);
    ctx.burst(state.x, Y + 1.5, state.z, 0xffd24a, 18, 3.8, 3.6, 0.75, 5);
    if (res === 'defeated') {
      hideBarIfNeeded();
      ctx.hud.shout('MOSAIC SHATTERED! +12', 'loud');
      ctx.audio.goal();
      ctx.addBones(12);
      ctx.onDone?.('hill:mosaic');
      ctx.completeGoal('hill_mosaic');
      ctx.humanSay('A living Roman mosaic — and you outsmarted it!', 2.6, 'win');
      return;
    }
    ctx.hud.shout(`${via}! PHASE ${state.phase}`, 'good');
    ctx.hud.say('mosaic', state.phase === 3 ? 'Tesseram ultima!' : 'Resisteix!', 1.8, 'loud');
  };

  const startFight = () => {
    if (state.active || !ctx.canStart()) return false;
    state.start();
    ctx.hud.shout('GUARDIAN AWAKES!', 'loud');
    ctx.hud.toast(
      'Museu boss fight',
      'Dodge the terracotta mosaic rings and marble sweep, then rush the golden keystone and bark [E] — or whirl a terrace lamp!',
      '#ffb020',
      5,
    );
    ctx.humanSay('Wait… the Roman statue outside Museu is moving!', 2.3, 'loud');
    ctx.audio.bell({ x: state.x, z: state.z });
    ctx.feel.kick(0.28);
    ctx.burst(MOSAIC_HOME.x, Y + 1.2, MOSAIC_HOME.z, 0xdca93e, 16, 3.0, 2.8, 0.7, 5);
    return true;
  };

  const update = (dt: number, time: number, nearHill: boolean) => {
    if (!nearHill) {
      if (state.active || state.state === 'defeated') state.reset();
      hideBarIfNeeded();
      medallion.visible = false;
      rig.root.visible = false;
      return;
    }

    medallion.visible = true;
    rig.root.visible = true;

    const events = state.step(dt, ctx.dog);

    if (events.fled) {
      hideBarIfNeeded();
      ctx.hud.toast('Restored', 'The Roman Mosaic Guardian returned to its pedestal outside Museu.', '#ffb020', 2.5);
    }
    if (events.tileVolley) {
      ctx.audio.click();
      ctx.hud.say('mosaic', 'Tesserae!', 1.2, 'loud');
    }
    for (const imp of events.tileImpacts) {
      ctx.burst(imp.x, Y + 0.3, imp.z, 0xe86b2a, 14, 2.8, 2.4, 0.55, 5);
      ctx.audio.land();
      ctx.feel.kick(0.22);
    }
    if (events.sweepTelegraphed) {
      ctx.audio.whoosh(0.95);
      ctx.hud.say('mosaic', 'Scutum!', 1.1, 'loud');
    }
    if (events.sweepFired) {
      const mx = (events.sweepFired.x0 + events.sweepFired.x1) * 0.5;
      ctx.burst(mx, Y + 0.4, events.sweepFired.z0, 0xded5c2, 16, 3.2, 2.4, 0.55, 5);
      ctx.audio.land();
      ctx.feel.kick(0.28);
    }
    if (events.exposed) {
      ctx.hud.say('mosaic', 'Agh! La clau!', 1.6, 'loud');
    }
    if (events.playerHit) {
      applyHit(events.playerHit);
    }
    if (events.bossWon) {
      hideBarIfNeeded();
      ctx.hud.toast('Standing firm', 'The Guardian reclaimed its medallion! Bark [E] whenever you want a rematch.', '#ff6b5a', 3.5);
    }

    if (state.state === 'defeated' && state.stateT >= state.dur) {
      state.reset();
    }

    // Active telegraphs.
    if (state.active) {
      for (const tb of state.tiles) {
        if (!tb.active || tb.t < 0) continue;
        ctx.telegraphs.ring(tb.x, Y + 0.05, tb.z, tb.r, clamp(tb.t / Math.max(0.01, tb.dur), 0, 1), 0xe86b2a);
      }
      if (state.lane.active && (state.state === 'sweep_windup' || state.state === 'sweep')) {
        const fill = state.state === 'sweep_windup' ? clamp(state.lane.t / Math.max(0.01, state.lane.dur), 0.1, 1) : 1;
        ctx.telegraphs.lane(state.lane.x0, state.lane.z0, state.lane.x1, state.lane.z1, Y + 0.06, state.lane.halfW * 2, fill, 0xd93a2b);
      }
      if (state.state === 'exposed' && state.keystone.active) {
        ctx.telegraphs.beacon(state.keystone.x, Y + 0.06, state.keystone.z, state.keystone.r, time, 0xffd24a);
      }
    }

    // Visual rig pose & glowing mosaic core.
    const onPlinth = state.state === 'dormant';
    rig.root.position.set(state.x, onPlinth ? Y + PLINTH_H : Y + 0.02, state.z);
    // Mesh local +Z faces forward -> Three rotation.y around Y rotates +Z toward atan2(x, z),
    // which equals Math.PI / 2 - heading in XZ (heading = atan2(dz, dx)).
    rig.root.rotation.y = onPlinth ? -Math.PI / 2 : Math.PI / 2 - state.heading;

    if (onPlinth) {
      rig.coreMat.emissive.setHex(0x8a5e1a);
      rig.coreMat.emissiveIntensity = 0.25;
      rig.torsoPivot.position.y = 1.05;
      rig.torsoPivot.rotation.set(0, 0, 0);
      rig.shieldArm.rotation.set(0, 0, 0);
      rig.spearArm.rotation.set(0, 0, 0);
      rig.legs[0].rotation.x = 0;
      rig.legs[1].rotation.x = 0;
    } else if (state.state === 'exposed') {
      rig.coreMat.emissive.setHex(0x38e8ff);
      rig.coreMat.emissiveIntensity = 1.15 + Math.sin(time * 12) * 0.35;
      rig.torsoPivot.position.y = 0.72;
      rig.torsoPivot.rotation.set(0.28, Math.sin(time * 10) * 0.08, 0);
      rig.shieldArm.rotation.set(0, -0.75, 0.35);
      rig.spearArm.rotation.set(-0.35, 0.35, -0.3);
      rig.legs[0].rotation.x = 0.25;
      rig.legs[1].rotation.x = -0.25;
    } else if (state.state === 'defeated') {
      const collapse = clamp(state.stateT / Math.max(0.01, state.dur), 0, 1);
      rig.coreMat.emissive.setHex(0x4a3a22);
      rig.coreMat.emissiveIntensity = 0.1;
      rig.torsoPivot.position.y = 1.05 - collapse * 0.45;
      rig.torsoPivot.rotation.set(collapse * 0.5, 0, collapse * 0.15);
    } else if (state.state === 'sweep') {
      rig.coreMat.emissive.setHex(0xff4a3d);
      rig.coreMat.emissiveIntensity = 1.0;
      rig.torsoPivot.position.y = 1.02;
      rig.torsoPivot.rotation.set(0.22, -0.25, 0);
      rig.shieldArm.rotation.set(-0.2, 0.55, 0);
      rig.spearArm.rotation.set(0.55, 0, 0);
      // A heavy marching stride rather than a scuttle.
      const cy = Math.sin(time * 9);
      rig.legs[0].rotation.x = cy * 0.4;
      rig.legs[1].rotation.x = -cy * 0.4;
    } else {
      rig.coreMat.emissive.setHex(state.phase === 3 ? 0xff4a3d : state.phase === 2 ? 0xff8a2a : 0xffb020);
      rig.coreMat.emissiveIntensity = 0.8 + Math.sin(time * 7) * 0.2;
      // Standing guard: a slow weight shift instead of a hop.
      rig.torsoPivot.position.y = 1.05 + Math.sin(time * 1.6) * 0.015;
      rig.torsoPivot.rotation.set(state.state === 'sweep_windup' ? -0.14 : 0.04, 0, 0);
      rig.shieldArm.rotation.set(0, 0.2, 0);
      rig.spearArm.rotation.set(-Math.sin(time * 2.2) * 0.12, 0, 0);
      rig.legs[0].rotation.x = 0;
      rig.legs[1].rotation.x = 0;
    }

    if (state.active) {
      wasBossBarOn = true;
      const hint = state.state === 'exposed'
        ? 'SHIELD OPEN! Step onto the golden keystone and press [E] to crack the mosaic!'
        : state.state === 'sweep_windup' || state.state === 'sweep'
          ? 'Step clear of the red marble lane — or whirl a terrace lamp!'
          : 'Dodge the terracotta rings & shield sweep (or whirl a lamp around it)!';
      ctx.hud.setBoss({
        name: 'ROMAN MOSAIC GUARDIAN',
        hp: state.hp,
        maxHp: state.maxHp,
        phase: `Phase ${state.phase}/3`,
        hint,
        accent: state.state === 'exposed' ? '#38e8ff' : state.phase === 3 ? '#ff4a3d' : '#ffb020',
      });
    } else {
      hideBarIfNeeded();
    }
  };

  const bark = (): boolean => {
    if (state.state === 'dormant' && Math.hypot(ctx.dog.x - MOSAIC_HOME.x, ctx.dog.z - MOSAIC_HOME.z) < 6.2) {
      return startFight();
    }
    if (!state.active) return false;
    const res = state.tryBarkCrack(ctx.dog.x, ctx.dog.z);
    if (res === 'hit' || res === 'defeated') {
      handleCrackDamage(res, 'MOSAIC CRACKED');
      return true;
    }
    if (res === 'shielded') {
      ctx.hud.shout('SHIELDED! WAIT FOR OPENING', 'bad');
      return true;
    }
    return false;
  };

  const onWhirl = (poleX: number, poleZ: number): boolean => {
    if (!state.tryWhirlBreak(poleX, poleZ)) return false;
    ctx.burst(state.x, Y + 1.4, state.z, 0x38e8ff, 18, 3.8, 3.2, 0.7, 5);
    ctx.audio.bell({ x: state.x, z: state.z });
    ctx.feel.kick(0.36);
    ctx.feel.hitstop(0.08);
    ctx.hud.shout('LAMP WHIRL SHATTER!', 'good');
    ctx.hud.say('mosaic', 'Quin estrèpit!!', 1.8, 'loud');
    return true;
  };

  const prompt = (): { key: string; label: string } | null => {
    if (state.state === 'dormant' && ctx.canStart() && Math.hypot(ctx.dog.x - MOSAIC_HOME.x, ctx.dog.z - MOSAIC_HOME.z) < 6.2) {
      return { key: 'E', label: state.defeatedOnce ? 'Rematch Roman Guardian' : 'Wake the Roman Guardian' };
    }
    if (state.state === 'exposed') {
      const near = Math.hypot(ctx.dog.x - state.x, ctx.dog.z - state.z) <= 5.2
        || (state.keystone.active && Math.hypot(ctx.dog.x - state.keystone.x, ctx.dog.z - state.keystone.z) <= state.keystone.r + 1.4);
      if (near) return { key: 'E', label: 'Crack the mosaic!' };
    }
    return null;
  };

  const banner = (): string | null => {
    if (!state.active) return null;
    return state.state === 'exposed'
      ? 'Roman Mosaic Guardian — bark [E] on the glowing keystone!'
      : 'Roman Mosaic Guardian — dodge rings & shield sweep, or whirl a terrace lamp!';
  };

  const reset = () => {
    state.reset();
    hideBarIfNeeded();
  };

  const restore = (doneKeys: ReadonlySet<string>) => {
    if (doneKeys.has('hill:mosaic')) state.defeatedOnce = true;
  };

  return {
    state,
    get active() { return state.active; },
    start: startFight,
    update,
    bark,
    onWhirl,
    prompt,
    banner,
    reset,
    restore,
    bubblePos: () => ({ x: state.x, y: Y + 3.1, z: state.z }),
  };
}

export type MosaicBoss = ReturnType<typeof createMosaicBoss>;
