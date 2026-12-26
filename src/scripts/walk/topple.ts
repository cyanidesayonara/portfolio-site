/*
  Zoomies bump-and-topple visuals and runtime controller for light freestanding props
  (traffic cones, terracotta planter pots, wooden café A-frame menu boards, and beach buckets).
  Each prop is baked to 1-2 draw calls and distance-culled beyond 38 m so draw calls stay flat.
*/

import * as THREE from 'three';
import { bakeStatic } from './bake';
import { M, box, cyl, makeCone, shadowed } from './models';
import { makePlanterPot } from './props';
import {
  createToppleItem,
  nudgeFromTopple,
  stepTopple,
  tryBumpTopple,
  type ToppleItem,
  type ToppleKind,
  type ToppleSpec,
} from './toppleLogic';

/** Freestanding wooden Catalan café A-frame chalkboard easel. */
function makeMenuBoard(accent = 0x2a5aa8): THREE.Group {
  const g = new THREE.Group();
  const wood = M(0x7c5434, 0.82);
  const slate = M(0x252b33, 0.88);
  const chalk = M(0xf2efe6, 0.75);
  const trim = M(accent, 0.72);
  for (const side of [-1, 1] as const) {
    const leg = new THREE.Group();
    leg.position.set(0, 0.44, side * 0.16);
    leg.rotation.x = side * -0.22;
    const frame = box(0.56, 0.88, 0.04, wood);
    leg.add(frame);
    const board = box(0.46, 0.62, 0.05, slate);
    board.position.y = 0.04;
    leg.add(board);
    const bar = box(0.42, 0.07, 0.056, trim);
    bar.position.y = 0.27;
    leg.add(bar);
    // Two stylized chalk menu lines
    for (let i = 0; i < 3; i++) {
      const line = box(0.3 - (i % 2) * 0.08, 0.025, 0.056, chalk);
      line.position.set(-0.02, 0.12 - i * 0.12, 0);
      leg.add(line);
    }
    g.add(leg);
  }
  const hinge = cyl(0.022, 0.022, 0.56, M(0x2f3644, 0.5, 0.5), 6);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.y = 0.86;
  g.add(hinge);
  shadowed(g);
  return g;
}

/** Colorful plastic beach sand bucket with a small wooden spade. */
function makeBeachBucket(color = 0xe5487a): THREE.Group {
  const g = new THREE.Group();
  const bodyM = M(color, 0.55);
  const paleM = M(0xf4f1ea, 0.6);
  const woodM = M(0xb88b58, 0.82);
  const bucket = cyl(0.16, 0.11, 0.25, bodyM, 12);
  bucket.position.y = 0.125;
  g.add(bucket);
  const lip = cyl(0.175, 0.165, 0.035, paleM, 12);
  lip.position.y = 0.25;
  g.add(lip);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 5, 12, Math.PI), paleM);
  handle.position.y = 0.25;
  handle.rotation.x = 0.4;
  g.add(handle);
  // Little spade tucked inside
  const shaft = cyl(0.014, 0.014, 0.26, woodM, 6);
  shaft.position.set(0.04, 0.22, 0.02);
  shaft.rotation.z = -0.32;
  g.add(shaft);
  shadowed(g);
  return g;
}

function buildPropVisual(spec: ToppleSpec): THREE.Group {
  let g: THREE.Group;
  if (spec.kind === 'cone') g = makeCone();
  else if (spec.kind === 'pot') g = makePlanterPot(spec.color ?? 0xe5487a);
  else if (spec.kind === 'board') g = makeMenuBoard(spec.color ?? 0x2a5aa8);
  else g = makeBeachBucket(spec.color ?? 0xe5487a);
  bakeStatic(g, 0, false);
  return g;
}

export interface ToppleCallbacks {
  floorAt: (x: number, z: number, y: number) => number;
  onTopple: (item: ToppleItem) => void;
}

export interface ToppleCtrl {
  group: THREE.Group;
  items: ToppleItem[];
  update: (dt: number, dog: { x: number; y: number; z: number; vx: number; vz: number }, dogR?: number) => void;
  totalTopples: () => number;
}

const VISIBLE_R2 = 38 * 38;

/**
 * Creates the live ToppleSystem from level-emitted specs. Every prop is distance-culled
 * beyond 38 m and reacts when Millie zooms into it at speed >= TOPPLE_SPEED.
 */
export function createToppleSystem(specs: readonly ToppleSpec[], cb: ToppleCallbacks): ToppleCtrl {
  const group = new THREE.Group();
  group.name = 'toppleProps';
  group.userData.dynamic = true;

  const entries: { item: ToppleItem; pivot: THREE.Group; body: THREE.Group; dirty: boolean }[] = [];
  for (const spec of specs) {
    const item = createToppleItem(spec);
    const pivot = new THREE.Group();
    pivot.userData.dynamic = true;
    pivot.position.set(item.homeX, item.homeY, item.homeZ);

    const body = new THREE.Group();
    body.rotation.y = item.homeRy;
    body.add(buildPropVisual(spec));
    pivot.add(body);
    group.add(pivot);
    entries.push({ item, pivot, body, dirty: false });
  }

  const syncPose = (e: (typeof entries)[number]) => {
    const it = e.item;
    const groundY = it.state === 'up' ? it.homeY : cb.floorAt(it.x, it.z, it.homeY + 0.5);
    if (it.state === 'up') {
      e.pivot.position.set(it.x, groundY, it.z);
      e.pivot.rotation.y = 0;
      e.body.rotation.set(0, it.homeRy, 0);
      return;
    }
    const isBoard = it.kind === 'board';
    const lift = Math.sin(it.tilt) * (isBoard ? 0.27 : it.radius * 0.72);
    e.pivot.position.set(it.x, groundY + lift, it.z);
    e.pivot.rotation.y = it.fallYaw;
    if (isBoard) {
      // An A-frame naturally flops flat onto one of its two wide faces rather than balancing on its edge.
      const frac = Math.min(1, it.tilt / (Math.PI * 0.48));
      let relYaw = Math.atan2(Math.sin(it.homeRy - it.fallYaw), Math.cos(it.homeRy - it.fallYaw));
      const targetYaw = Math.abs(relYaw) > Math.PI * 0.5 ? (relYaw > 0 ? Math.PI : -Math.PI) : 0;
      const yaw = relYaw + (targetYaw - relYaw) * frac;
      e.body.rotation.set(it.tilt * 1.18, yaw, 0);
    } else {
      e.body.rotation.set(it.tilt, it.homeRy - it.fallYaw + it.spin * 0.2, 0);
    }
  };

  return {
    group,
    items: entries.map((e) => e.item),
    update(dt, dog, dogR = 0.28) {
      for (const e of entries) {
        const it = e.item;
        const dx = it.x - dog.x, dz = it.z - dog.z;
        const d2 = dx * dx + dz * dz;
        e.pivot.visible = d2 < VISIBLE_R2;

        if (it.state === 'up' && d2 < 2.2 && Math.abs(dog.y - it.homeY) < 1.1) {
          if (tryBumpTopple(it, dog.x, dog.z, dog.vx, dog.vz, dogR)) {
            cb.onTopple(it);
            e.dirty = true;
          } else {
            nudgeFromTopple(it, dog, dogR);
          }
        }
        if (it.state !== 'up') {
          if (stepTopple(it, dt, dog.x, dog.z) || e.dirty) {
            syncPose(e);
            e.dirty = false;
          }
        }
      }
    },
    totalTopples: () => entries.reduce((sum, e) => sum + e.item.topples, 0),
  };
}
