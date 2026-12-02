/*
  Schema-driven Three.js builder for /walk v2.
  Converts a TownMapV2 into chunked DirectBuilder geometry, District[] for the Streamer,
  and BoxColliders in ColliderGrid.
*/
import * as THREE from 'three';
import { DirectBuilder } from '../meshbuilder';
import { bakeSteps, drain } from '../bake';
import { M, makeMonkeyStatue } from '../models';
import { makeCitySkyline, makeInlandHills } from '../horizon';
import { ColliderGrid, type District } from '../world';
import { panotTextures, sandTexture, deckTexture, waterNormalTexture, signTexture } from '../textures';
import type { ParcelDefV2, SurfaceDefV2, TownMapV2 } from './schema';
import { barrierBoxesV2, gradeAtV2, roadSegmentsV2, sampleFloorV2, sampleSurfaceV2 } from './worldPhysics';
import { BOOTH_H, BOOTH_ROOF, boothLayout } from './boothLayout';
import { PIPICA_FENCE_COLLIDER_H, PIPICA_FENCE_H, pipicasV2, type PipicaV2 } from './pipicaLayout';

export interface BuiltWorldV2 {
  map: TownMapV2;
  grid: ColliderGrid;
  districts: District[];
  waterMat: THREE.MeshStandardMaterial;
  lampSpots: THREE.Vector3[];
}

function makeGroundPlane(
  x0: number, x1: number, z0: number, z1: number, y: number,
  mat: THREE.Material, tile: number, receiveShadow = true,
): THREE.Mesh {
  const w = Math.max(0.1, x1 - x0);
  const d = Math.max(0.1, z1 - z0);
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * (w / tile), uv.getY(i) * (d / tile));
  }
  const m = new THREE.Mesh(g, mat);
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.receiveShadow = receiveShadow;
  m.userData.noFade = true;
  return m;
}

function hexNum(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

function addLamp(
  builder: DirectBuilder,
  grid: ColliderGrid,
  districtId: string,
  x: number,
  z: number,
  y: number,
  lampSpots: THREE.Vector3[],
) {
  builder.addBox(x - 0.06, y, z - 0.06, x + 0.06, y + 4.4, z + 0.06, 0x3a3f48, { cast: true });
  builder.addBox(x - 0.22, y + 4.4, z - 0.22, x + 0.22, y + 4.78, z + 0.22, 0xffe3a8);
  lampSpots.push(new THREE.Vector3(x, y + 4.5, z));
  grid.addCircle({
    x, z, r: 0.16, top: y + 4.78, kind: 'lamp', canPee: true, canWhirl: true, marked: false,
    district: districtId, obstacle: { x, z, r: 0.16, kind: 'pole' },
  });
}

function addTree(builder: DirectBuilder, grid: ColliderGrid, districtId: string, x: number, z: number, y: number, palm: boolean) {
  const trunkH = palm ? 5.0 : 3.4;
  builder.addBox(x - 0.14, y, z - 0.14, x + 0.14, y + trunkH, z + 0.14, 0x6f533a, { cast: true });
  if (palm) {
    builder.addBox(x - 1.5, y + trunkH, z - 0.35, x + 1.5, y + trunkH + 0.35, z + 0.35, 0x55873e, { cast: true });
    builder.addBox(x - 0.35, y + trunkH, z - 1.5, x + 0.35, y + trunkH + 0.35, z + 1.5, 0x55873e, { cast: true });
  } else {
    builder.addBox(x - 1.35, y + trunkH, z - 1.35, x + 1.35, y + trunkH + 2.2, z + 1.35, 0x4d7c3f, { cast: true });
  }
  grid.addCircle({
    x, z, r: 0.28, top: y + trunkH + 2.0, kind: 'tree', canPee: true, canWhirl: false, marked: false,
    district: districtId, obstacle: { x, z, r: 0.28, kind: 'pole' },
  });
}

function addBench(builder: DirectBuilder, grid: ColliderGrid, districtId: string, x: number, z: number, y: number) {
  builder.addBox(x - 0.9, y + 0.36, z - 0.28, x + 0.9, y + 0.48, z + 0.28, 0x8a613c, { cast: true });
  builder.addBox(x - 0.85, y, z - 0.24, x - 0.72, y + 0.36, z + 0.24, 0x3a3f48);
  builder.addBox(x + 0.72, y, z - 0.24, x + 0.85, y + 0.36, z + 0.24, 0x3a3f48);
  grid.addBox({ x0: x - 0.9, x1: x + 0.9, z0: z - 0.3, z1: z + 0.3, minY: y, top: y + 0.55, kind: 'bench', district: districtId });
}

const PIPICA_FENCE_COL = 0x2f6b4f;

/** v1's pipicà fence: thin green bars under a top rail, a gate between two posts, a sign and the human's bench. */
function buildPipica(builder: DirectBuilder, grid: ColliderGrid, map: TownMapV2, root: THREE.Object3D, p: PipicaV2) {
  const cx = (p.rect.x0 + p.rect.x1) / 2, cz = (p.rect.z0 + p.rect.z1) / 2;
  // Sample the ground just inside the fence, so graded parks (the beach) keep their bars on the grass.
  const floorAt = (x: number, z: number) => {
    const ix = x + Math.sign(cx - x) * 0.05, iz = z + Math.sign(cz - z) * 0.05;
    return sampleFloorV2(map, ix, iz, 20);
  };
  for (const [ax, az, bx, bz] of p.fence) {
    const len = Math.hypot(bx - ax, bz - az);
    let lo = Infinity, hi = -Infinity;
    for (let s = 0; s <= len + 1e-6; s += 0.25) {
      const t = len > 0 ? s / len : 0;
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const y = floorAt(x, z);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
      // Default shadow flags, so the bars merge into the chunk's existing mesh instead of adding a draw call.
      builder.addBox(x - 0.015, y, z - 0.015, x + 0.015, y + PIPICA_FENCE_H, z + 0.015, PIPICA_FENCE_COL);
    }
    const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
    // The top rail follows the ground in 2 m pieces.
    const steps = Math.max(1, Math.ceil(len / 2));
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      const px0 = ax + (bx - ax) * t0, pz0 = az + (bz - az) * t0, px1 = ax + (bx - ax) * t1, pz1 = az + (bz - az) * t1;
      const y = floorAt((px0 + px1) / 2, (pz0 + pz1) / 2) + PIPICA_FENCE_H;
      builder.addBox(Math.min(px0, px1) - 0.03, y - 0.06, Math.min(pz0, pz1) - 0.03, Math.max(px0, px1) + 0.03, y, Math.max(pz0, pz1) + 0.03, PIPICA_FENCE_COL);
    }
    grid.addBox({ x0: x0 - 0.1, x1: x1 + 0.1, z0: z0 - 0.1, z1: z1 + 0.1, minY: lo - 0.5, top: hi + PIPICA_FENCE_COLLIDER_H, kind: 'fence', district: p.district });
  }
  // Gate posts either side of the gap.
  const alongX = p.side === 'z0' || p.side === 'z1';
  for (const sgn of [-1, 1]) {
    const gx = alongX ? p.gate.x + sgn * p.gate.halfW : p.gate.x;
    const gz = alongX ? p.gate.z : p.gate.z + sgn * p.gate.halfW;
    const y = floorAt(gx, gz);
    builder.addBox(gx - 0.08, y, gz - 0.08, gx + 0.08, y + 1.6, gz + 0.08, PIPICA_FENCE_COL);
  }
  // The sign hangs on the fence beside the gate, facing out.
  {
    const off = p.gate.halfW + 1.6;
    const sx = alongX ? p.gate.x - off : p.gate.x;
    const sz = alongX ? p.gate.z : p.gate.z - off;
    const out = p.side === 'x0' || p.side === 'z0' ? -1 : 1;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.7),
      new THREE.MeshBasicMaterial({ map: signTexture('Pipicà', 'Off-leash area', '#8bcb3c', { aspect: 2.2 / 0.7 }) }),
    );
    sign.position.set(sx + (alongX ? 0 : out * 0.06), floorAt(sx, sz) + 1.75, sz + (alongX ? out * 0.06 : 0));
    sign.rotation.y = alongX ? (out > 0 ? 0 : Math.PI) : (out > 0 ? Math.PI / 2 : -Math.PI / 2);
    sign.userData.dynamic = true;
    root.add(sign);
  }
  // The human's bench, long side along the fence.
  {
    const { x, z } = p.bench;
    const y = sampleFloorV2(map, x, z, 20);
    const hx = alongX ? 0.9 : 0.28, hz = alongX ? 0.28 : 0.9;
    builder.addBox(x - hx, y + 0.36, z - hz, x + hx, y + 0.48, z + hz, 0x8a613c);
    for (const sgn of [-1, 1]) {
      const lx = alongX ? x + sgn * 0.78 : x, lz = alongX ? z : z + sgn * 0.78;
      builder.addBox(lx - (alongX ? 0.07 : 0.24), y, lz - (alongX ? 0.24 : 0.07), lx + (alongX ? 0.07 : 0.24), y + 0.36, lz + (alongX ? 0.24 : 0.07), 0x3a3f48);
    }
    grid.addBox({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, minY: y, top: y + 0.55, kind: 'bench', district: p.district });
  }
}

function buildParcel(builder: DirectBuilder, p: ParcelDefV2, groundY: number, grid: ColliderGrid, districtId: string) {
  const baseY = p.baseY ?? groundY;
  const wallH = p.floors * 3.1 + 1.1;
  const topY = baseY + wallH;
  const wallCol = hexNum(p.color);
  const roofCol = hexNum(p.roofColor);
  const shutCol = hexNum(p.shutterColor);

  // Main building mass + parapet/roof.
  builder.addBox(p.x0, baseY, p.z0, p.x1, topY, p.z1, wallCol, { cast: true, receive: true });
  builder.addBox(p.x0 - 0.15, topY, p.z0 - 0.15, p.x1 + 0.15, topY + 0.38, p.z1 + 0.15, roofCol, { cast: true, receive: true });

  // Ground-floor shopfront band & procedural window shutters on each listed face.
  const winW = 1.1;
  const winH = 1.45;
  for (const face of p.faces) {
    const alongX = face === '+z' || face === '-z';
    const span0 = alongX ? p.x0 : p.z0;
    const span1 = alongX ? p.x1 : p.z1;
    const fixed = face === '+z' ? p.z1 : face === '-z' ? p.z0 : face === '+x' ? p.x1 : p.x0;
    const sign = face === '+z' || face === '+x' ? 1 : -1;

    // Ground floor trim band.
    if (alongX) {
      builder.addBox(p.x0 + 0.4, baseY, fixed + (sign > 0 ? 0 : -0.08), p.x1 - 0.4, baseY + 3.0, fixed + (sign > 0 ? 0.08 : 0), 0x3b3833);
    } else {
      builder.addBox(fixed + (sign > 0 ? 0 : -0.08), baseY, p.z0 + 0.4, fixed + (sign > 0 ? 0.08 : 0), baseY + 3.0, p.z1 - 0.4, 0x3b3833);
    }

    for (let f = 1; f < p.floors; f++) {
      const wy = baseY + 3.4 + (f - 1) * 3.1;
      for (let u = span0 + 2.2; u <= span1 - 2.2; u += 3.6) {
        if (alongX) {
          builder.addBox(u - winW / 2, wy, fixed + (sign > 0 ? 0 : -0.08), u + winW / 2, wy + winH, fixed + (sign > 0 ? 0.08 : 0), 0x26323e);
          builder.addBox(u - winW / 2 - 0.32, wy, fixed + (sign > 0 ? 0 : -0.07), u - winW / 2, wy + winH, fixed + (sign > 0 ? 0.07 : 0), shutCol);
          builder.addBox(u + winW / 2, wy, fixed + (sign > 0 ? 0 : -0.07), u + winW / 2 + 0.32, wy + winH, fixed + (sign > 0 ? 0.07 : 0), shutCol);
        } else {
          builder.addBox(fixed + (sign > 0 ? 0 : -0.08), wy, u - winW / 2, fixed + (sign > 0 ? 0.08 : 0), wy + winH, u + winW / 2, 0x26323e);
          builder.addBox(fixed + (sign > 0 ? 0 : -0.07), wy, u - winW / 2 - 0.32, fixed + (sign > 0 ? 0.07 : 0), wy + winH, u - winW / 2, shutCol);
          builder.addBox(fixed + (sign > 0 ? 0 : -0.07), wy, u + winW / 2, fixed + (sign > 0 ? 0.07 : 0), wy + winH, u + winW / 2 + 0.32, shutCol);
        }
      }
    }
  }

  grid.addBox({ x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1, minY: baseY, top: topY, kind: 'building', district: districtId });
}

/** Build a TownMapV2 into the Three.js scene, returning District[] and ColliderGrid. */
export function buildTownMapV2(scene: THREE.Scene, map: TownMapV2): BuiltWorldV2 {
  const grid = new ColliderGrid(8);
  const groundY = map.manifest.groundY;

  const panot = panotTextures();
  const sandTex = sandTexture();
  const deckTex = deckTexture();
  const waterNorm = waterNormalTexture();

  const mats: Record<SurfaceDefV2['kind'], { mat: THREE.Material; tile: number }> = {
    paving: { mat: M(0xffffff, 0.9, 0, { map: panot.map, bumpMap: panot.bumpMap, bumpScale: 0.03 }), tile: panot.tileMeters },
    sidewalk: { mat: M(0xe3dccb, 0.92, 0, { map: panot.map, bumpMap: panot.bumpMap, bumpScale: 0.025 }), tile: panot.tileMeters },
    asphalt: { mat: M(0x474542, 0.94), tile: 6 },
    sand: { mat: M(0xf0deb2, 0.95, 0, { map: sandTex, bumpMap: sandTex, bumpScale: 0.04 }), tile: 5 },
    grass: { mat: M(0x6f9154, 0.95), tile: 6 },
    deck: { mat: M(0xb88b5a, 0.85, 0, { map: deckTex, bumpMap: deckTex, bumpScale: 0.03 }), tile: 4 },
    water: {
      mat: new THREE.MeshStandardMaterial({
        color: 0x256d94, roughness: 0.22, metalness: 0.15, normalMap: waterNorm, normalScale: new THREE.Vector2(0.35, 0.35),
      }),
      tile: 12,
    },
  };

  const asphaltMat = mats.asphalt.mat;
  const sidewalkMat = mats.sidewalk.mat;
  const stripeMat = M(0xf0ece0, 0.85);
  const railMat = M(0x7c828a, 0.45, 0.65);

  const districts: District[] = [];
  const lampSpots: THREE.Vector3[] = [];
  const pipicas = pipicasV2(map);

  for (const d of map.districts) {
    const root = new THREE.Group();
    root.name = d.id;
    scene.add(root);

    // 1. Surfaces
    for (const s of d.surfaces) {
      const { mat, tile } = mats[s.kind];
      const y = s.elevation ?? groundY;
      const plane = makeGroundPlane(s.x0, s.x1, s.z0, s.z1, y, mat, tile, s.kind !== 'water');
      // A graded land surface slopes (water keeps a flat surface; its grade is the sea floor).
      if (s.grade && s.kind !== 'water') {
        const pos = plane.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const wx = plane.position.x + pos.getX(i);
          const wz = plane.position.z + pos.getZ(i);
          pos.setY(i, (gradeAtV2(s, wx, wz) ?? y) - y);
        }
        pos.needsUpdate = true;
        plane.geometry.computeVertexNormals();
        plane.geometry.computeBoundingSphere();
      }
      root.add(plane);
    }

    // 2. Roads (carriageway + raised sidewalks + dashed centerline + crosswalks)
    const builder = new DirectBuilder((d.bounds.z0 + d.bounds.z1) / 2);
    for (const r of d.roads) {
      for (const seg of roadSegmentsV2(r)) {
        const c = seg.carriageway;
        root.add(makeGroundPlane(c.x0, c.x1, c.z0, c.z1, groundY + 0.004, asphaltMat, 6));
        if (seg.sidewalkLeft) {
          const sw = seg.sidewalkLeft;
          root.add(makeGroundPlane(sw.x0, sw.x1, sw.z0, sw.z1, groundY + seg.curbHeight, sidewalkMat, panot.tileMeters));
          builder.addBox(sw.x0, groundY, sw.z0, sw.x1, groundY + seg.curbHeight, sw.z1, 0xb8b0a0, { receive: true });
        }
        if (seg.sidewalkRight) {
          const sw = seg.sidewalkRight;
          root.add(makeGroundPlane(sw.x0, sw.x1, sw.z0, sw.z1, groundY + seg.curbHeight, sidewalkMat, panot.tileMeters));
          builder.addBox(sw.x0, groundY, sw.z0, sw.x1, groundY + seg.curbHeight, sw.z1, 0xb8b0a0, { receive: true });
        }
        // Dashed lane divider
        if (seg.axis === 'x') {
          const zMid = (c.z0 + c.z1) / 2;
          for (let x = c.x0 + 2; x < c.x1 - 2; x += 6) {
            const dash = makeGroundPlane(x, Math.min(x + 2.6, c.x1 - 1), zMid - 0.07, zMid + 0.07, groundY + 0.01, stripeMat, 2, false);
            root.add(dash);
          }
        } else {
          const xMid = (c.x0 + c.x1) / 2;
          for (let z = c.z0 + 2; z < c.z1 - 2; z += 6) {
            const dash = makeGroundPlane(xMid - 0.07, xMid + 0.07, z, Math.min(z + 2.6, c.z1 - 1), groundY + 0.01, stripeMat, 2, false);
            root.add(dash);
          }
        }
        // Crosswalks
        for (const cw of seg.crosswalks) {
          if (seg.axis === 'x') {
            for (let z = cw.z0 + 0.3; z < cw.z1 - 0.3; z += 0.9) {
              root.add(makeGroundPlane(cw.x0, cw.x1, z, z + 0.45, groundY + 0.012, stripeMat, 2, false));
            }
          } else {
            for (let x = cw.x0 + 0.3; x < cw.x1 - 0.3; x += 0.9) {
              root.add(makeGroundPlane(x, x + 0.45, cw.z0, cw.z1, groundY + 0.012, stripeMat, 2, false));
            }
          }
        }
      }
    }

    // 3. Railway tracks inside this district
    for (const tz of map.manifest.tracks) {
      if (tz < d.bounds.z0 || tz > d.bounds.z1) continue;
      for (const offset of [-0.72, 0.72]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(d.bounds.x1 - d.bounds.x0, 0.14, 0.1), railMat);
        rail.position.set((d.bounds.x0 + d.bounds.x1) / 2, groundY + 0.08, tz + offset);
        root.add(rail);
      }
    }

    // 4. Walk-around parcels
    for (const p of d.parcels) {
      buildParcel(builder, p, groundY, grid, d.id);
    }

    // 5. Barriers (rail fences, guardrails, canal walls)
    for (const b of d.barriers) {
      const y0 = b.baseY ?? groundY;
      for (let i = 1; i < b.points.length; i++) {
        const [ax, az] = b.points[i - 1];
        const [bx, bz] = b.points[i];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.05) continue;
        if (Math.abs(az - bz) < 0.05) {
          builder.addBox(Math.min(ax, bx), y0 + b.height - 0.12, az - 0.08, Math.max(ax, bx), y0 + b.height, az + 0.08, 0x3b444b);
          builder.addBox(Math.min(ax, bx), y0 + b.height * 0.45, az - 0.06, Math.max(ax, bx), y0 + b.height * 0.55, az + 0.06, 0x566068);
          for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x += 3) {
            builder.addBox(x - 0.05, y0, az - 0.05, x + 0.05, y0 + b.height, az + 0.05, 0x3b444b);
          }
        } else if (Math.abs(ax - bx) < 0.05) {
          builder.addBox(ax - 0.08, y0 + b.height - 0.12, Math.min(az, bz), ax + 0.08, y0 + b.height, Math.max(az, bz), 0x3b444b);
          for (let z = Math.min(az, bz); z <= Math.max(az, bz); z += 3) {
            builder.addBox(ax - 0.05, y0, z - 0.05, ax + 0.05, y0 + b.height, z + 0.05, 0x3b444b);
          }
        }
      }
    }
    for (const boxCol of barrierBoxesV2(d.id, d.barriers, groundY)) {
      grid.addBox(boxCol);
    }
    for (const p of pipicas) {
      if (p.district === d.id) buildPipica(builder, grid, map, root, p);
    }

    // 6. Crossings (underpasses and footbridges)
    for (const c of d.crossings) {
      if (c.kind === 'footbridge' || c.kind === 'bridge') {
        const span = c.axis === 'z' ? c.z1 - c.z0 : c.x1 - c.x0;
        const steps = 12;
        for (let s = 0; s < steps; s++) {
          const t0 = s / steps;
          const t1 = (s + 1) / steps;
          const tm = (t0 + t1) / 2;
          const rampFrac = 0.25;
          let u = 1;
          if (tm < rampFrac) u = tm / rampFrac;
          else if (tm > 1 - rampFrac) u = (1 - tm) / rampFrac;
          const y = c.approachY + (c.deckY - c.approachY) * u;
          if (c.axis === 'z') {
            const zA = c.z0 + span * t0;
            const zB = c.z0 + span * t1;
            builder.addBox(c.x0, y - 0.22, zA, c.x1, y, zB, 0xc93b32, { cast: true, receive: true });
            builder.addBox(c.x0, y, zA, c.x0 + 0.12, y + 1.0, zB, 0xa82e26);
            builder.addBox(c.x1 - 0.12, y, zA, c.x1, y + 1.0, zB, 0xa82e26);
          } else {
            const xA = c.x0 + span * t0;
            const xB = c.x0 + span * t1;
            builder.addBox(xA, y - 0.22, c.z0, xB, y, c.z1, 0xc93b32, { cast: true, receive: true });
          }
        }
      } else if (c.kind === 'underpass') {
        root.add(makeGroundPlane(c.x0, c.x1, c.z0, c.z1, c.deckY, mats.paving.mat, panot.tileMeters));
        builder.addBox(c.x0 - 0.3, c.deckY, c.z0, c.x0, c.approachY + 0.6, c.z1, 0x9a9384);
        builder.addBox(c.x1, c.deckY, c.z0, c.x1 + 0.3, c.approachY + 0.6, c.z1, 0x9a9384);
      } else if (c.kind === 'ramp' || c.kind === 'stairs') {
        const steps = c.kind === 'stairs' ? 14 : 10;
        const span = c.axis === 'z' ? c.z1 - c.z0 : c.x1 - c.x0;
        const col = c.kind === 'stairs' ? 0xd6cab4 : 0xc8b99e;
        for (let s = 0; s < steps; s++) {
          const t0 = s / steps;
          const t1 = (s + 1) / steps;
          const y = c.approachY + (c.deckY - c.approachY) * ((t0 + t1) / 2);
          if (c.axis === 'z') {
            builder.addBox(c.x0, c.approachY - 0.2, c.z0 + span * t0, c.x1, y, c.z0 + span * t1, col, { receive: true });
          } else {
            builder.addBox(c.x0 + span * t0, c.approachY - 0.2, c.z0, c.x0 + span * t1, y, c.z1, col, { receive: true });
          }
        }
      }
    }

    // 7. Landmarks & boardwalk booths from anchors
    for (const a of d.anchors) {
      if (a.kind === 'booth') {
        // The body, roof and sign; the live screens themselves are added by v2/booths.ts.
        const w = Number(a.meta?.w ?? 10);
        const col = a.color ? hexNum(a.color) : 0x3d73c7;
        const L = boothLayout(a);
        const { x0, x1, z0, z1 } = L;
        const top = groundY + BOOTH_H;
        builder.addBox(x0, groundY, z0, x1, top, z1, a.id === 'coriolis' ? 0x101933 : 0xf2eee4, { cast: true, receive: true });
        builder.addBox(x0 - 0.25, top, z0 - 0.25, x1 + 0.25, top + BOOTH_ROOF, z1 + 0.25, col, { cast: true, receive: true });
        // Screen frame (Coriolis: the LED wall's bezel) and the door.
        const s = L.screen;
        const bez = a.id === 'coriolis' ? 0.2 : 0.08;
        builder.addBox(s.x - s.w / 2 - bez, groundY + s.y - s.h / 2 - bez, z1, s.x + s.w / 2 + bez, groundY + s.y + s.h / 2 + bez, s.z - 0.01, 0x0b1224);
        if (L.door) {
          const dr = L.door;
          builder.addBox(dr.x - dr.w / 2, groundY, z1, dr.x + dr.w / 2, groundY + dr.h, z1 + 0.06, col);
          builder.addBox(dr.x - dr.w / 2 - 0.1, groundY + dr.h, z1, dr.x + dr.w / 2 + 0.1, groundY + dr.h + 0.12, z1 + 0.1, col);
        }
        const signW = Math.min(w * 0.85, 7.5);
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(signW, 0.85),
          new THREE.MeshBasicMaterial({ map: signTexture(a.label, String(a.meta?.sub ?? ''), a.color ?? '#3d73c7', { aspect: signW / 0.85 }) }),
        );
        sign.position.set(a.x, top + BOOTH_ROOF + 0.5, z1 + 0.26);
        sign.userData.dynamic = true;
        root.add(sign);
        grid.addBox({ x0, x1, z0, z1, minY: groundY, top: top + BOOTH_ROOF, kind: 'booth', district: d.id });
      } else if (a.meta?.chimneyX !== undefined && a.meta?.chimneyZ !== undefined) {
        const cx = Number(a.meta.chimneyX), cz = Number(a.meta.chimneyZ);
        const ch = Number(a.meta.chimneyH ?? 38);
        builder.addBox(cx - 1.5, groundY, cz - 1.5, cx + 1.5, groundY + ch, cz + 1.5, 0xb5694e, { cast: true, receive: true });
        builder.addBox(cx - 1.8, groundY + ch - 0.8, cz - 1.8, cx + 1.8, groundY + ch + 0.4, cz + 1.8, 0x6e4234);
        grid.addBox({ x0: cx - 1.5, x1: cx + 1.5, z0: cz - 1.5, z1: cz + 1.5, minY: groundY, top: groundY + ch, kind: 'landmark', district: d.id });
      } else if (a.kind === 'metro') {
        const x0 = a.x - 3.0, x1 = a.x + 3.0, z0 = a.z - 1.2, z1 = a.z + 1.2;
        builder.addBox(x0, groundY, z0 - 0.15, x1, groundY + 1.05, z0, 0x7a808a);
        builder.addBox(x0, groundY, z1, x1, groundY + 1.05, z1 + 0.15, 0x7a808a);
        builder.addBox(x1, groundY, z0, x1 + 0.15, groundY + 1.05, z1, 0x7a808a);
        builder.addBox(x0 - 0.5, groundY, z0 - 0.3, x0 - 0.25, groundY + 3.4, z0 - 0.05, 0x9b2d8f);
        builder.addBox(x0 - 0.75, groundY + 2.7, z0 - 0.35, x0, groundY + 3.4, z0, 0x9b2d8f);
        grid.addBox({ x0, x1, z0, z1, minY: groundY, top: groundY + 1.1, kind: 'metro', district: d.id });
      } else if (a.id === 'pier') {
        if (a.meta?.ringZ !== undefined) {
          const rz = Number(a.meta.ringZ);
          builder.addBox(a.x - 6, 1.18, rz - 6, a.x + 6, 1.4, rz + 6, 0xb88b5a, { cast: true, receive: true });
        }
        if (a.meta?.monkeyX !== undefined && a.meta?.monkeyZ !== undefined) {
          const mx = Number(a.meta.monkeyX), mz = Number(a.meta.monkeyZ);
          builder.addBox(mx - 0.85, groundY, mz - 0.85, mx + 0.85, groundY + 1.1, mz + 0.85, 0xc7bfb0, { cast: true, receive: true });
          const monkey = makeMonkeyStatue();
          monkey.position.set(mx, groundY + 1.1, mz);
          root.add(monkey);
          grid.addBox({ x0: mx - 0.9, x1: mx + 0.9, z0: mz - 0.9, z1: mz + 0.9, minY: groundY, top: groundY + 2.4, kind: 'statue', district: d.id });
        }
      } else if (a.id === 'pati-de-vela') {
        builder.addBox(a.x - 1.1, groundY, a.z - 1.1, a.x + 1.1, groundY + 3.2, a.z + 1.1, 0xb9b4aa, { cast: true, receive: true });
        builder.addBox(a.x - 0.45, groundY + 3.2, a.z - 0.45, a.x + 0.45, groundY + 5.1, a.z + 0.45, 0x7a5c3c, { cast: true, receive: true });
        grid.addBox({ x0: a.x - 1.1, x1: a.x + 1.1, z0: a.z - 1.1, z1: a.z + 1.1, minY: groundY, top: groundY + 5.1, kind: 'statue', district: d.id });
      } else if (a.id === 'church' && a.meta?.belltowerX !== undefined && a.meta?.belltowerZ !== undefined) {
        const bx = Number(a.meta.belltowerX), bz = Number(a.meta.belltowerZ);
        const by = a.y ?? groundY;
        builder.addBox(bx - 2.6, by, bz - 2.6, bx + 2.6, by + 22, bz + 2.6, 0xdfd3ba, { cast: true, receive: true });
        builder.addBox(bx - 2.8, by + 22, bz - 2.8, bx + 2.8, by + 25.5, bz + 2.8, 0xa33c2e, { cast: true, receive: true });
        grid.addBox({ x0: bx - 2.6, x1: bx + 2.6, z0: bz - 2.6, z1: bz + 2.6, minY: by, top: by + 25.5, kind: 'landmark', district: d.id });
      } else if (a.meta?.lighthouse) {
        const ly = a.y ?? groundY;
        builder.addBox(a.x - 2.2, ly, a.z - 2.2, a.x + 2.2, ly + 11, a.z + 2.2, 0xe5e1d8, { cast: true, receive: true });
        builder.addBox(a.x - 2.4, ly + 11, a.z - 2.4, a.x + 2.4, ly + 12.6, a.z + 2.4, 0xc93b32, { cast: true, receive: true });
        grid.addBox({ x0: a.x - 2.2, x1: a.x + 2.2, z0: a.z - 2.2, z1: a.z + 2.2, minY: ly, top: ly + 12.6, kind: 'landmark', district: d.id });
      } else if (a.kind === 'home') {
        const hy = a.y ?? groundY;
        builder.addBox(a.x - 1.2, hy, a.z - 0.3, a.x + 1.2, hy + 2.5, a.z + 0.3, 0x7a5132, { cast: true, receive: true });
        builder.addBox(a.x - 1.4, hy + 2.5, a.z - 0.4, a.x + 1.4, hy + 2.85, a.z + 0.4, 0xb2563a);
        grid.addBox({ x0: a.x - 1.2, x1: a.x + 1.2, z0: a.z - 0.3, z1: a.z + 0.3, minY: hy, top: hy + 2.85, kind: 'home', district: d.id });
      }
    }

    // 8. Street furniture, lamps, trees, and benches
    if (d.id === 'seafront') {
      addLamp(builder, grid, d.id, -29.5, -15.5, groundY, lampSpots);
      for (let x = -320; x <= 380; x += 28) {
        if (Math.abs(x + 29.5) > 8) addLamp(builder, grid, d.id, x, -15.5, groundY, lampSpots);
      }
      for (let x = -300; x <= 360; x += 40) addBench(builder, grid, d.id, x, -11.5, groundY);
    } else if (d.id === 'rambla') {
      for (let x = -320; x <= 380; x += 24) {
        if (x > 56 && x < 94) continue;
        addTree(builder, grid, d.id, x, 48, groundY, true);
        addTree(builder, grid, d.id, x, 64, groundY, true);
      }
      for (let x = -320; x <= 380; x += 32) addLamp(builder, grid, d.id, x, 56, groundY, lampSpots);
    } else if (d.id === 'town') {
      for (const z of [84, 118, 152]) {
        addLamp(builder, grid, d.id, -4.2, z, groundY, lampSpots);
        addLamp(builder, grid, d.id, 4.2, z, groundY, lampSpots);
      }
    } else if (d.id === 'plaza') {
      for (const z of [182, 200, 218]) {
        addTree(builder, grid, d.id, -38, z, groundY, false);
        addTree(builder, grid, d.id, 38, z, groundY, false);
      }
      for (const x of [34, 86]) {
        addTree(builder, grid, d.id, x, 266, groundY, false);
        addLamp(builder, grid, d.id, x, 276, groundY, lampSpots);
      }
    } else if (d.id === 'gorgnord') {
      for (let z = 184; z <= 324; z += 22) {
        addTree(builder, grid, d.id, 476, z, groundY, false);
        addTree(builder, grid, d.id, 492, z, groundY, false);
      }
    } else if (d.id === 'collipujol') {
      for (let z = 186; z <= 440; z += 24) {
        addTree(builder, grid, d.id, 212, z, groundY, false);
        addTree(builder, grid, d.id, 228, z, groundY, false);
      }
    } else if (d.id === 'cansolei') {
      for (const [tx, tz] of [[-220, 314], [-250, 336], [-210, 390], [-320, 388], [-280, 440], [-180, 420]]) {
        addTree(builder, grid, d.id, tx, tz, groundY, false);
      }
    } else if (d.id === 'hill') {
      for (const x of [-120, -60]) {
        addLamp(builder, grid, d.id, x, 404, 10.4, lampSpots);
        addLamp(builder, grid, d.id, x, 434, 10.4, lampSpots);
      }
    }

    drain(builder.flushSteps(root));
    drain(bakeSteps(root, (d.bounds.z0 + d.bounds.z1) / 2));

    districts.push({
      id: d.id,
      label: d.label,
      bounds: d.bounds,
      root,
      floor: (x, z, y) => sampleFloorV2(map, x, z, y),
      surface: (x, z, y) => sampleSurfaceV2(map, x, z, y),
      built: true,
      baked: true,
      state: 'live',
    });
  }

  scene.add(makeInlandHills(map.manifest.seaLevel - 12));
  scene.add(makeCitySkyline(map.manifest.seaLevel - 2));
  scene.add(makeSantRocHorizonV2(map.manifest.groundY - 1));

  return { map, grid, districts, waterMat: mats.water.mat as THREE.MeshStandardMaterial, lampSpots };
}

function makeSantRocHorizonV2(baseY: number): THREE.Object3D {
  const b = new DirectBuilder(0, 400);
  const slabs: [number, number, number, number, number][] = [
    [760, 120, 22, 26, 48],
    [795, 195, 24, 30, 52],
    [825, 275, 22, 28, 46],
    [850, 355, 24, 32, 54],
    [875, 435, 22, 27, 48],
    [770, 155, 16, 42, 16],
    [810, 235, 16, 46, 16],
    [840, 315, 16, 44, 16],
    [885, 395, 16, 48, 16],
  ];
  for (const [cx, cz, w, h, d] of slabs) {
    b.addBox(cx - w / 2, baseY, cz - d / 2, cx + w / 2, baseY + h, cz + d / 2, 0x7a746c);
  }
  const g = new THREE.Group();
  g.name = 'sant-roc-horizon-v2';
  drain(b.flushSteps(g));
  return g;
}
