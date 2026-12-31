/*
  Three.js builders for Gorg Canal and Rambla del Gorg upgrades:
  - Cast-iron canal quay bollards, red/white lifebuoy stations and low floating boat pontoons.
  - Baked pale-granite tree curbs for Gorg's paved trees and all the Rambla del Gorg / Gorg
    Metro square trees, plus twin timber-and-steel shade pergolas and an interchange totem.
*/
import * as THREE from 'three';
import { bakeStatic } from './bake';
import { M, box, cyl, shadowed } from './models';
import { signTexture } from './textures';
import { GORG_CANAL, GORG_WATER_Y } from './gorgGeom';
import {
  GORG_BOLLARD_ZS,
  GORG_LIFEBUOYS,
  GORG_NORD_PERGOLAS,
  GORG_NORD_TOTEM,
  GORG_NORD_TREES,
  GORG_PAVED_TREES,
  GORG_PONTOONS,
} from './gorgLandmarksGeom';

export interface GorgLandmarkCtx {
  groundY: number;
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => void;
}

/**
 * Adds mooring bollards, lifebuoys, floating boat pontoons and paved tree curbs
 * inside Gorg's local frame (`gorg.ts`).
 */
export function buildGorgCanalExtras(root: THREE.Group, ctx: GorgLandmarkCtx): void {
  const { groundY: Y } = ctx;
  const g = new THREE.Group();
  g.name = 'gorgCanalExtras';

  const darkIronM = M(0x282e37, 0.45, 0.6);
  const stoneM = M(0xd8d1c2, 0.86);
  const woodM = M(0x8e6742, 0.86);
  const redSafetyM = M(0xd4382c, 0.55);
  const whiteM = M(0xf4f1ea, 0.75);
  const earthM = M(0x7c6248, 0.96);

  // ---- Canal quay cast-iron mooring bollards & red/white lifebuoy rescue posts ----
  for (const bz of GORG_BOLLARD_ZS) {
    for (const bx of [GORG_CANAL.x0 - 0.28, GORG_CANAL.x1 + 0.28]) {
      const base = cyl(0.14, 0.17, 0.08, darkIronM, 8);
      base.position.set(bx, Y + 0.04, bz);
      g.add(base);
      const post = cyl(0.085, 0.11, 0.34, darkIronM, 8);
      post.position.set(bx, Y + 0.23, bz);
      g.add(post);
      const cap = cyl(0.125, 0.11, 0.07, darkIronM, 8);
      cap.position.set(bx, Y + 0.42, bz);
      g.add(cap);
    }
  }
  for (const lb of GORG_LIFEBUOYS) {
    const post = cyl(0.035, 0.04, 1.32, darkIronM, 6);
    post.position.set(lb.x, Y + 0.66, lb.z);
    g.add(post);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.065, 7, 16), redSafetyM);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(lb.x + lb.side * 0.07, Y + 1.05, lb.z);
    g.add(ring);
    for (const ang of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
      const stripe = box(0.14, 0.08, 0.09, whiteM);
      stripe.position.set(
        lb.x + lb.side * 0.07,
        Y + 1.05 + Math.sin(ang) * 0.24,
        lb.z + Math.cos(ang) * 0.24,
      );
      g.add(stripe);
    }
  }

  // ---- Low floating timber mooring pontoons at water level beside the moored boats ----
  for (const p of GORG_PONTOONS) {
    const deck = box(0.95, 0.14, 4.6, woodM);
    deck.position.set(p.x, GORG_WATER_Y + 0.08, p.z);
    g.add(deck);
    for (const dz of [-1.9, 1.9]) {
      const pile = cyl(0.07, 0.08, 1.1, darkIronM, 6);
      pile.position.set(p.x + p.side * 0.36, GORG_WATER_Y + 0.15, p.z + dz);
      g.add(pile);
      const cleat = box(0.08, 0.06, 0.22, darkIronM);
      cleat.position.set(p.x + p.side * 0.3, GORG_WATER_Y + 0.18, p.z + dz * 0.65);
      g.add(cleat);
    }
  }

  // ---- Baked pale-granite tree curbs for Gorg's paved trees ----
  for (const [px, pz] of GORG_PAVED_TREES) {
    const earth = box(1.36, 0.02, 1.36, earthM);
    earth.position.set(px, Y + 0.01, pz);
    g.add(earth);
    for (const s of [-1, 1] as const) {
      const curbX = box(1.62, 0.06, 0.13, stoneM);
      curbX.position.set(px, Y + 0.03, pz + s * 0.745);
      g.add(curbX);
      const curbZ = box(0.13, 0.06, 1.36, stoneM);
      curbZ.position.set(px + s * 0.745, Y + 0.03, pz);
      g.add(curbZ);
    }
  }

  shadowed(g, true, true);
  bakeStatic(g, 0, false);

  root.add(g);
}

/**
 * Adds baked pale-granite tree curbs for all the Rambla del Gorg and Gorg Metro square
 * plane trees, twin architectural shade pergolas over the square's side benches, and a
 * Gorg Metro L2/L10 + TRAM interchange civic totem (`gorgNord.ts`, world coordinates).
 */
export function buildGorgNordCivicExtras(root: THREE.Group, ctx: GorgLandmarkCtx): void {
  const { groundY: Y, addCircle } = ctx;
  const g = new THREE.Group();
  g.name = 'gorgNordCivic';

  const steelM = M(0x2b323c, 0.44, 0.56);
  const tealM = M(0x1b9c8c, 0.5);
  const timberM = M(0xa97b4c, 0.8);
  const stoneM = M(0xd8d2c4, 0.86);
  const earthM = M(0x7c6248, 0.96);

  // ---- Twin slatted-timber & dark-steel civic shade pergolas over Gorg Square benches ----
  const pergH = 3.15;
  for (const p of GORG_NORD_PERGOLAS) {
    const w = p.x1 - p.x0;
    const d = p.z1 - p.z0;
    const cx = (p.x0 + p.x1) / 2;
    const cz = (p.z0 + p.z1) / 2;
    const postZs = [p.z0 + 0.25, p.z0 + d * 0.35, p.z0 + d * 0.65, p.z1 - 0.25];
    for (const pz of postZs) {
      for (const px of [p.x0 + 0.14, p.x1 - 0.14]) {
        const col = box(0.11, pergH, 0.11, steelM);
        col.position.set(px, pergH / 2, pz);
        g.add(col);
        addCircle(px, pz, 0.1, Y + pergH, 'pole', true, false);
      }
      const cross = box(w + 0.16, 0.12, 0.1, steelM);
      cross.position.set(cx, pergH - 0.06, pz);
      g.add(cross);
    }
    for (const px of [p.x0 + 0.14, p.x1 - 0.14]) {
      const longBeam = box(0.1, 0.14, d + 0.2, steelM);
      longBeam.position.set(px, pergH + 0.04, cz);
      g.add(longBeam);
    }
    for (let z = p.z0 + 0.32; z <= p.z1 - 0.25; z += 0.44) {
      const slat = box(w + 0.26, 0.055, 0.14, timberM);
      slat.position.set(cx, pergH + 0.12, z);
      g.add(slat);
    }
  }

  // ---- Gorg Metro L2/L10 + TRAM interchange civic totem ----
  const { x: mx, z: mz } = GORG_NORD_TOTEM;
  const totemBody = box(0.72, 2.35, 0.16, steelM);
  totemBody.position.set(mx, 1.175, mz);
  g.add(totemBody);
  const totemCap = box(0.74, 0.28, 0.18, tealM);
  totemCap.position.set(mx, 2.26, mz);
  g.add(totemCap);
  const totemBase = box(0.84, 0.12, 0.28, steelM);
  totemBase.position.set(mx, 0.06, mz);
  g.add(totemBase);
  addCircle(mx, mz, 0.42, Y + 2.45, 'pole', true, true);

  // ---- Baked pale-granite tree curbs for all the Rambla del Gorg + Gorg Square trees ----
  for (const [tx, tz] of GORG_NORD_TREES) {
    const earth = box(1.36, 0.02, 1.36, earthM);
    earth.position.set(tx, 0.01, tz);
    g.add(earth);
    for (const s of [-1, 1] as const) {
      const curbX = box(1.62, 0.06, 0.13, stoneM);
      curbX.position.set(tx, 0.03, tz + s * 0.745);
      g.add(curbX);
      const curbZ = box(0.13, 0.06, 1.36, stoneM);
      curbZ.position.set(tx + s * 0.745, 0.03, tz);
      g.add(curbZ);
    }
  }

  shadowed(g, true, true);
  bakeStatic(g, 0, false);

  const mapFaceMat = new THREE.MeshStandardMaterial({
    map: signTexture('Rambla del Gorg', 'Metro L2·L10 · TRAM', '#1b9c8c', { aspect: 0.62 / 1.1 }),
    roughness: 0.55,
  });
  for (const side of [-1, 1] as const) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.1), mapFaceMat);
    face.position.set(mx, 1.48, mz + side * 0.085);
    if (side < 0) face.rotation.y = Math.PI;
    g.add(face);
  }

  g.position.set(0, Y, 0);
  root.add(g);
}
