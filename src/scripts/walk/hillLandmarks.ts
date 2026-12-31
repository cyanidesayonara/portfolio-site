/*
  Three.js builders for Dalt de la Vila (hill.ts) authentic Badalona old-town upgrades:
  - Stepped dry-stone Mediterranean hillside terraces (marges de pedra seca) with rosemary
    and lavender shrub clusters along the grass banks flanking the climb.
  - Warm aged-limestone tree curbs framing all six paved plane trees (base and hilltop).
  - Mirador panoramic bronze seafront orientation table and brass lookout telescope.
  - A Roman lapidary column fragment on a carved plinth, on the middle terrace.
  - Historic stone wellhead (Pou de la Vila) and dark-iron heritage notice board on the
    hilltop church square (leaving the generic home door completely untouched).
*/
import * as THREE from 'three';
import { bakeStatic } from './bake';
import { M, box, cyl, rod, shadowed } from './models';
import { makeShrub } from './foliage';
import { signTexture } from './textures';
import {
  HILL_MIRADOR_EXTRAS,
  HILL_MUSEU_LAPIDARY,
  HILL_PARISH_BOARD,
  HILL_ROMAN_THEATER,
  HILL_STONE_TERRACES,
  HILL_TREE_SPOTS,
  HILL_WELLHEAD,
} from './hillLandmarksGeom';
import type { BoxCollider } from './level';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface HillLandmarkCtx {
  baseY: number;
  midY: number;
  topY: number;
  floorAt: (x: number, z: number) => number;
  addBox: (b: Omit<BoxCollider, 'district'>) => void;
  addCircle: (
    x: number,
    z: number,
    r: number,
    top: number,
    kind: string,
    canPee: boolean,
    canWhirl: boolean,
    minY?: number,
  ) => void;
}

/**
 * Builds Dalt de la Vila's baked old-town heritage & hillside landscape additions in the
 * hill's local frame (`hill.ts`).
 */
export function buildHillOldTownExtras(root: THREE.Group, ctx: HillLandmarkCtx): void {
  const { midY, topY, floorAt, addBox, addCircle } = ctx;
  const g = new THREE.Group();
  g.name = 'hillOldTownExtras';

  const limestoneM = M(0xcabfa8, 0.92);
  const paleStoneM = M(0xdfd5c0, 0.86);
  const darkStoneM = M(0x9a8f7b, 0.94);
  const earthM = M(0x7c6248, 0.96);
  const ironM = M(0x272d36, 0.44, 0.62);
  const bronzeM = M(0x526b5c, 0.42, 0.68);
  const brassM = M(0xc89e46, 0.32, 0.78);
  const copperM = M(0xa85b3a, 0.4, 0.72);
  const lavenderM = M(0x7f6aa8, 0.88);
  const rosemaryM = M(0x5a7852, 0.9);

  // ---- Stepped dry-stone Mediterranean hillside terrace walls & flowering shrubs ----
  let shrubSeed = 101;
  for (const t of HILL_STONE_TERRACES) {
    const len = t.x1 - t.x0;
    const segs = Math.max(2, Math.round(len / 2.6));
    const step = len / segs;
    // The slopes run along z, so one box fits the whole wall.
    const wallY = floorAt((t.x0 + t.x1) / 2, t.z);
    addBox({ x0: t.x0, x1: t.x1, z0: t.z - 0.25, z1: t.z + 0.25, top: wallY + t.h + 0.08, kind: 'wall' });
    for (let i = 0; i < segs; i++) {
      const sx0 = t.x0 + i * step;
      const sx1 = sx0 + step;
      const mx = (sx0 + sx1) / 2;
      const gy = floorAt(mx, t.z);
      // Slight stagger in limestone tones so the terrace reads as dry-laid stone blocks.
      const mat = i % 2 === 0 ? limestoneM : darkStoneM;
      const wall = box(step + 0.04, t.h + 0.45, 0.42, mat);
      wall.position.set(mx, gy + t.h / 2 - 0.18, t.z);
      g.add(wall);
      const cope = box(step + 0.06, 0.08, 0.5, paleStoneM);
      cope.position.set(mx, gy + t.h + 0.04, t.z);
      g.add(cope);
      // Mediterranean rosemary and lavender tufts tucked along the upper terrace shelf.
      if (i % 2 === 0) {
        const sh = makeShrub(shrubSeed++, 0.52, 0.44, i % 4 === 0 ? 'cypress' : 'leaves');
        sh.position.set(mx, gy + t.h * 0.55 + 0.25, t.z + 0.55);
        g.add(sh);
        // Low flowering lavender / rosemary cluster accent.
        const bloom = cyl(0.24, 0.3, 0.22, i % 4 === 0 ? lavenderM : rosemaryM, 7);
        bloom.position.set(mx + 0.45, gy + t.h * 0.5 + 0.15, t.z + 0.45);
        g.add(bloom);
      }
    }
  }

  // ---- Warm aged-limestone tree curbs around all 6 paved Dalt de la Vila plane trees ----
  for (const [tx, tz] of HILL_TREE_SPOTS) {
    const ty = floorAt(tx, tz);
    const earth = box(1.36, 0.02, 1.36, earthM);
    earth.position.set(tx, ty + 0.01, tz);
    g.add(earth);
    for (const s of [-1, 1] as const) {
      const curbX = box(1.66, 0.08, 0.15, paleStoneM);
      curbX.position.set(tx, ty + 0.04, tz + s * 0.755);
      g.add(curbX);
      const curbZ = box(0.15, 0.08, 1.36, paleStoneM);
      curbZ.position.set(tx + s * 0.755, ty + 0.04, tz);
      g.add(curbZ);
    }
  }

  // ---- Mirador seafront overlook: bronze orientation table & brass lookout telescope ----
  {
    const { x: px, z: pz } = HILL_MIRADOR_EXTRAS.plaque;
    const plinth = box(1.24, 0.14, 0.62, darkStoneM);
    plinth.position.set(px, topY + 0.07, pz);
    g.add(plinth);
    const ped = box(0.92, 0.84, 0.42, paleStoneM);
    ped.position.set(px, topY + 0.56, pz);
    g.add(ped);
    const cap = box(1.16, 0.09, 0.56, paleStoneM);
    cap.position.set(px, topY + 1.0, pz);
    g.add(cap);
    const table = box(1.06, 0.05, 0.48, bronzeM);
    table.position.set(px, topY + 1.07, pz);
    table.rotation.x = 0.3;
    g.add(table);
    addBox({ x0: px - 0.65, x1: px + 0.65, z0: pz - 0.36, z1: pz + 0.36, top: topY + 1.15, kind: 'monument' });

    const { x: tx, z: tz } = HILL_MIRADOR_EXTRAS.telescope;
    const base = cyl(0.24, 0.3, 0.12, ironM, 10);
    base.position.set(tx, topY + 0.06, tz);
    g.add(base);
    const col = cyl(0.06, 0.085, 1.24, ironM, 10);
    col.position.set(tx, topY + 0.7, tz);
    g.add(col);
    const yoke = box(0.18, 0.14, 0.12, brassM);
    yoke.position.set(tx, topY + 1.36, tz);
    g.add(yoke);
    // Brass optical barrel aimed south (-z) out toward the Mediterranean & Pont del Petroli.
    const barrel = cyl(0.068, 0.05, 0.56, brassM, 10);
    barrel.rotation.x = Math.PI / 2 - 0.12;
    barrel.position.set(tx, topY + 1.44, tz - 0.06);
    g.add(barrel);
    const hood = cyl(0.076, 0.072, 0.12, ironM, 10);
    hood.rotation.x = Math.PI / 2 - 0.12;
    hood.position.set(tx, topY + 1.4, tz - 0.34);
    g.add(hood);
    addCircle(tx, tz, 0.32, topY + 1.55, 'pole', true, false, topY - 0.2);
  }

  // ---- Roman lapidary display plinth on the middle terrace ----
  {
    const { x: lx, z: lz } = HILL_MUSEU_LAPIDARY;
    const step = box(2.1, 0.14, 1.05, darkStoneM);
    step.position.set(lx, midY + 0.07, lz);
    g.add(step);
    const plinth = box(1.85, 0.58, 0.85, paleStoneM);
    plinth.position.set(lx, midY + 0.43, lz);
    g.add(plinth);
    // Upright carved Roman limestone column drum + weathered capital.
    const drum = cyl(0.24, 0.27, 0.92, limestoneM, 12);
    drum.position.set(lx - 0.42, midY + 1.18, lz);
    g.add(drum);
    const cap = box(0.62, 0.16, 0.62, paleStoneM);
    cap.position.set(lx - 0.42, midY + 1.72, lz);
    g.add(cap);
    // Resting Roman milestone drum & stone cornice fragment beside it.
    const stoneFrag = box(0.56, 0.34, 0.46, limestoneM);
    stoneFrag.position.set(lx + 0.42, midY + 0.89, lz);
    stoneFrag.rotation.y = 0.22;
    g.add(stoneFrag);
    // Back to the terrace wall behind it: the slot between them is too narrow for anyone.
    addBox({ x0: lx - 1.08, x1: lx + 1.08, z0: lz - 0.56, z1: lz + 0.8, top: midY + 1.85, kind: 'monument' });
  }

  // ---- Historic stone wellhead (Pou de la Vila) on the east corner of the hilltop square ----
  {
    const { x: wx, z: wz } = HILL_WELLHEAD;
    const step = cyl(1.22, 1.28, 0.14, darkStoneM, 8);
    step.position.set(wx, topY + 0.07, wz);
    g.add(step);
    const curb = cyl(0.84, 0.88, 0.82, limestoneM, 8);
    curb.position.set(wx, topY + 0.55, wz);
    g.add(curb);
    const rim = cyl(0.94, 0.9, 0.12, paleStoneM, 8);
    rim.position.set(wx, topY + 0.98, wz);
    g.add(rim);
    const darkCore = cyl(0.64, 0.64, 0.08, ironM, 8);
    darkCore.position.set(wx, topY + 0.97, wz);
    g.add(darkCore);
    // Wrought-iron hoist arch over the wellhead with hanging copper bucket.
    const archH = 1.15;
    for (const sx of [-0.74, 0.74]) {
      const post = cyl(0.032, 0.035, archH, ironM, 6);
      post.position.set(wx + sx, topY + 1.0 + archH / 2, wz);
      g.add(post);
    }
    let prev = V(wx - 0.74, topY + 1.0 + archH, wz);
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      const px = wx - 0.74 + t * 1.48;
      const py = topY + 1.0 + archH + Math.sin(t * Math.PI) * 0.52;
      const next = V(px, py, wz);
      g.add(rod(prev, next, 0.03, ironM, 6));
      prev = next;
    }
    const pulley = cyl(0.11, 0.11, 0.05, ironM, 10);
    pulley.rotation.x = Math.PI / 2;
    pulley.position.set(wx, topY + 1.0 + archH + 0.36, wz);
    g.add(pulley);
    g.add(rod(V(wx, topY + 1.0 + archH + 0.32, wz), V(wx, topY + 1.52, wz), 0.012, ironM, 4));
    const bucket = cyl(0.16, 0.12, 0.24, copperM, 10);
    bucket.position.set(wx, topY + 1.38, wz);
    g.add(bucket);
    addCircle(wx, wz, 1.25, topY + 2.6, 'monument', true, false, topY - 0.2);
  }

  // ---- Dark-iron old-town heritage notice board on the hilltop square ----
  {
    const { x: bx, z: bz } = HILL_PARISH_BOARD;
    for (const dx of [-0.72, 0.72]) {
      const post = cyl(0.04, 0.045, 2.25, ironM, 8);
      post.position.set(bx + dx, topY + 1.125, bz);
      g.add(post);
      const finial = cyl(0.02, 0.06, 0.14, brassM, 8);
      finial.position.set(bx + dx, topY + 2.32, bz);
      g.add(finial);
    }
    const frame = box(1.48, 0.96, 0.1, ironM);
    frame.position.set(bx, topY + 1.68, bz);
    g.add(frame);
    const hood = box(1.62, 0.08, 0.26, ironM);
    hood.position.set(bx, topY + 2.2, bz);
    g.add(hood);
    addBox({ x0: bx - 0.8, x1: bx + 0.8, z0: bz - 0.18, z1: bz + 0.18, top: topY + 2.3, kind: 'wall' });
  }

  // ---- Restes del teatre romà (low curved & radial Baetulo theater foundations in grass) ----
  {
    const { cx, cz, rOuter, rInner, a0, a1 } = HILL_ROMAN_THEATER;
    const arcSegs = 9;
    const da = (a1 - a0) / arcSegs;
    for (const [rad, baseH] of [[rOuter, 1.08], [rInner, 0.72]] as const) {
      for (let i = 0; i < arcSegs; i++) {
        const am = a0 + (i + 0.5) * da;
        const mx = cx + Math.cos(am) * rad, mz = cz + Math.sin(am) * rad;
        const gy = floorAt(mx, mz);
        const segLen = rad * da + 0.14;
        // Varied weathered ruin top height along the curve
        const h = baseH * (0.74 + 0.32 * Math.sin(i * 1.3 + rad));
        const wall = box(segLen, h + 0.85, 0.46, i % 2 === 0 ? limestoneM : darkStoneM);
        wall.position.set(mx, gy + h / 2 - 0.38, mz);
        wall.rotation.y = -am + Math.PI / 2;
        g.add(wall);
        if (i % 3 !== 1) {
          const cap = box(segLen * 0.86, 0.08, 0.42, paleStoneM);
          cap.position.set(mx, gy + h + 0.04, mz);
          cap.rotation.y = -am + Math.PI / 2;
          g.add(cap);
        }
      }
    }
    // Four short radial cavea foundation spurs linking inner and outer arcs
    for (let i = 1; i <= 4; i++) {
      const a = a0 + (i * (a1 - a0)) / 5;
      const rm = (rOuter + rInner) / 2;
      const mx = cx + Math.cos(a) * rm, mz = cz + Math.sin(a) * rm;
      const gy = floorAt(mx, mz);
      const spur = box(rOuter - rInner - 0.32, 0.96, 0.38, darkStoneM);
      spur.position.set(mx, gy + 0.04, mz);
      spur.rotation.y = -a;
      g.add(spur);
    }
  }

  shadowed(g, true, true);
  bakeStatic(g, 0, false);

  // Textured heritage board face & bronze mirador orientation plaque (outside vertex-color bake).
  const boardMat = new THREE.MeshStandardMaterial({
    map: signTexture('Dalt de la Vila', "Turó d'en Rosés · Nucli antic", '#6d583c', { aspect: 1.34 / 0.82 }),
    roughness: 0.6,
  });
  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.82), boardMat);
  boardFace.position.set(HILL_PARISH_BOARD.x, topY + 1.68, HILL_PARISH_BOARD.z - 0.055);
  boardFace.rotation.y = Math.PI;
  g.add(boardFace);

  const miradorMat = new THREE.MeshStandardMaterial({
    map: signTexture('Mirador · Badalona', 'Pont del Petroli · Port · Mar', '#485e50', { aspect: 0.98 / 0.42 }),
    roughness: 0.48,
    metalness: 0.35,
  });
  const miradorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.42), miradorMat);
  miradorFace.position.set(HILL_MIRADOR_EXTRAS.plaque.x, topY + 1.1, HILL_MIRADOR_EXTRAS.plaque.z + 0.01);
  miradorFace.rotation.x = -Math.PI / 2 + 0.3;
  g.add(miradorFace);

  root.add(g);
}
