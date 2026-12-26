/*
  Three.js builders for Gorg Canal, TRAM T5/T6 corridor and Rambla del Gorg upgrades:
  - Architectural brushed-steel bowstring arches & deck bollard lights on both canal bridges.
  - Cast-iron canal quay bollards, red/white lifebuoy stations and low floating boat pontoons.
  - Pale granite tramway border curbs flanking the grass track with a flush pedestrian
    crossing, yellow/charcoal warning bollards and a TRAM T5/T6 Parada Canal totem.
  - Baked pale-granite tree curbs for Gorg's paved trees and all 24 Rambla del Gorg / Gorg
    Metro square trees, plus twin timber-and-steel shade pergolas and an interchange totem.
*/
import * as THREE from 'three';
import { bakeStatic } from './bake';
import { M, box, cyl, rod, shadowed } from './models';
import { signTexture } from './textures';
import { GORG_CANAL, GORG_TRAM, GORG_WATER_Y } from './gorgGeom';
import {
  GORG_BOLLARD_ZS,
  GORG_LIFEBUOYS,
  GORG_NORD_PERGOLAS,
  GORG_NORD_TOTEM,
  GORG_NORD_TREES,
  GORG_PAVED_TREES,
  GORG_PONTOONS,
  GORG_TRAM_CROSSING,
  GORG_TRAM_TOTEM,
} from './gorgLandmarksGeom';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface GorgLandmarkCtx {
  groundY: number;
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => void;
}

/**
 * Adds canal bridge steel arches, mooring bollards, lifebuoys, floating boat pontoons,
 * granite tramway curbs with pedestrian crossing, TRAM T5/T6 totem and paved tree curbs
 * inside Gorg's local frame (`gorg.ts`).
 */
export function buildGorgCanalAndTramExtras(root: THREE.Group, ctx: GorgLandmarkCtx): void {
  const { groundY: Y, addCircle } = ctx;
  const g = new THREE.Group();
  g.name = 'gorgCanalTramExtras';

  const steelM = M(0x3a4350, 0.36, 0.65);
  const darkIronM = M(0x282e37, 0.45, 0.6);
  const cableM = M(0x9aa4b0, 0.3, 0.72);
  const stoneM = M(0xd8d1c2, 0.86);
  const crossPaveM = M(0xc8c2b5, 0.88);
  const woodM = M(0x8e6742, 0.86);
  const redSafetyM = M(0xd4382c, 0.55);
  const whiteM = M(0xf4f1ea, 0.75);
  const yellowM = M(0xe8b92a, 0.6);
  const tealM = M(0x1b9c8c, 0.5);
  const earthM = M(0x7c6248, 0.96);

  // ---- Architectural steel bowstring arches on both canal bridges ----
  const spanW = GORG_CANAL.x1 - GORG_CANAL.x0;
  const cx = (GORG_CANAL.x0 + GORG_CANAL.x1) / 2;
  const archRise = 2.45;
  const segs = 12;
  for (const br of [GORG_CANAL.bridgeS, GORG_CANAL.bridgeN]) {
    for (const rz of [br.z0 + 0.1, br.z1 - 0.1]) {
      let prev = V(GORG_CANAL.x0 + 0.15, Y + 0.25, rz);
      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        const x = GORG_CANAL.x0 + 0.15 + t * (spanW - 0.3);
        const y = Y + 0.25 + Math.sin(t * Math.PI) * archRise;
        const p = V(x, y, rz);
        g.add(rod(prev, p, 0.085, steelM, 8));
        // Slender vertical steel hangers from arch to bridge railing.
        if (i >= 2 && i <= segs - 2 && i % 2 === 0) {
          g.add(rod(V(x, Y + 0.95, rz), p, 0.022, cableM, 5));
        }
        prev = p;
      }
      // End steel springings seated on the bridge abutments.
      for (const ex of [GORG_CANAL.x0 + 0.15, GORG_CANAL.x1 - 0.15]) {
        const shoe = box(0.32, 0.34, 0.26, darkIronM);
        shoe.position.set(ex, Y + 0.17, rz);
        g.add(shoe);
      }
    }
    // Overhead tie-rod brace at the arch crown linking south and north ribs.
    g.add(rod(V(cx, Y + 0.25 + archRise, br.z0 + 0.1), V(cx, Y + 0.25 + archRise, br.z1 - 0.1), 0.045, steelM, 6));
  }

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

  // ---- Pale granite tramway curbs flanking the grass track + flush pedestrian crossing ----
  const CR = GORG_TRAM_CROSSING;
  const segments: [number, number][] = [
    [GORG_TRAM.trackX0, CR.x0],
    [CR.x1, GORG_TRAM.trackX1],
  ];
  for (const [sx0, sx1] of segments) {
    const len = sx1 - sx0;
    const midX = (sx0 + sx1) / 2;
    for (const cz of [35.34, 38.66]) {
      const curb = box(len, 0.07, 0.16, stoneM);
      curb.position.set(midX, Y + 0.035, cz);
      g.add(curb);
    }
  }
  // Flush stone pedestrian crossing slab across the grass corridor at x -140..-136.
  const crossSlab = box(CR.x1 - CR.x0, 0.022, CR.z1 - CR.z0, crossPaveM);
  crossSlab.position.set((CR.x0 + CR.x1) / 2, Y + 0.014, (CR.z0 + CR.z1) / 2);
  g.add(crossSlab);
  // Tactile yellow crossing bands + charcoal-and-yellow tram warning bollards flanking the crossing.
  for (const tz of [CR.z0 + 0.12, CR.z1 - 0.12]) {
    const band = box(CR.x1 - CR.x0 - 0.3, 0.026, 0.14, yellowM);
    band.position.set((CR.x0 + CR.x1) / 2, Y + 0.017, tz);
    g.add(band);
  }
  for (const bx of [CR.x0 - 0.28, CR.x1 + 0.28]) {
    for (const bz of [CR.z0 - 0.35, CR.z1 + 0.35]) {
      const bPost = cyl(0.055, 0.06, 0.82, darkIronM, 8);
      bPost.position.set(bx, Y + 0.41, bz);
      g.add(bPost);
      const band = cyl(0.06, 0.06, 0.12, yellowM, 8);
      band.position.set(bx, Y + 0.68, bz);
      g.add(band);
      addCircle(bx, bz, 0.1, Y + 0.85, 'pole', true, false);
    }
  }

  // ---- TRAM T5 / T6 Parada Canal transit totem ----
  const { x: tx, z: tz } = GORG_TRAM_TOTEM;
  const totemBody = box(0.68, 2.5, 0.16, darkIronM);
  totemBody.position.set(tx, Y + 1.25, tz);
  g.add(totemBody);
  const totemCap = box(0.7, 0.32, 0.18, tealM);
  totemCap.position.set(tx, Y + 2.38, tz);
  g.add(totemCap);
  const totemFoot = box(0.8, 0.12, 0.28, darkIronM);
  totemFoot.position.set(tx, Y + 0.06, tz);
  g.add(totemFoot);
  addCircle(tx, tz, 0.4, Y + 2.55, 'pole', true, true);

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

  // Double-sided TRAM T5/T6 totem sign faces.
  const tramFaceMat = new THREE.MeshStandardMaterial({
    map: signTexture('TRAM T5 · T6', 'Parada Canal · Gorg', '#1b9c8c', { aspect: 0.6 / 1.12 }),
    roughness: 0.55,
  });
  for (const side of [-1, 1] as const) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.12), tramFaceMat);
    face.position.set(tx, Y + 1.56, tz + side * 0.085);
    if (side < 0) face.rotation.y = Math.PI;
    g.add(face);
  }

  root.add(g);
}

/**
 * Adds baked pale-granite tree curbs for all 24 Rambla del Gorg and Gorg Metro square
 * plane trees, twin architectural shade pergolas over the square's side benches, and a
 * Gorg Metro L2/L10 + TRAM interchange civic totem (`gorgNord.ts`, world coordinates).
 */
export function buildGorgNordCivicExtras(root: THREE.Group, ctx: GorgLandmarkCtx): void {
  const { groundY: Y, addCircle } = ctx;
  const g = new THREE.Group();
  g.name = 'gorgNordCivic';

  const steelM = M(0x2b323c, 0.44, 0.56);
  const timberM = M(0xa97b4c, 0.8);
  const stoneM = M(0xd8d2c4, 0.86);
  const earthM = M(0x7c6248, 0.96);
  const tealM = M(0x1b9c8c, 0.5);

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

  // ---- Baked pale-granite tree curbs for all 24 Rambla del Gorg + Gorg Square trees ----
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
