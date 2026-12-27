/*
  Builds an underpass from underpassGeom.ts: steps at both ends, retaining walls, and a tunnel with
  painted walls, a slab ceiling and tube lights. (Carrer del Mar's own is built in level.ts.)
*/
import * as THREE from 'three';
import { bakeStatic } from './bake';
import type { BoxCollider } from './level';
import { M, rod } from './models';
import { UNDERPASS_FLOOR as F, UNDER_Y, type Underpass } from './underpassGeom';

export interface UnderpassEnv {
  groundY: number; boxes: BoxCollider[];
  mats: { step: THREE.Material; wall: THREE.Material; floor: THREE.Material; edge: THREE.Material; tube: THREE.Material; sign: (text: string) => THREE.Material;
    /** The rough orange walls of the one nearest Carrer del Mar toward Montgat. */
    rust: THREE.Material };
  /** The mural, both walls one above the other: the -x wall on top, read from town to sea; the +x wall below, from sea to town. */
  mural?: THREE.Material;
  signs: readonly [string, string];
}

/** How far off, in meters, the inside of a tunnel is still drawn. */
export const TUNNEL_SEEN = 35;

/**
 * `outside` is the stairs and parapets, two meshes in all; `inside` is the tunnel, which the game leaves
 * out when it is too far off to see into (TUNNEL_SEEN).
 */
export function buildUnderpass(u: Underpass, env: UnderpassEnv) {
  const outside = new THREE.Group(), inside = new THREE.Group(), { groundY: G, mats, boxes } = env;
  let g = outside;
  inside.name = `underpass-${u.id}`;
  outside.name = `underpass-${u.id}-stairs`;
  const add = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(u.x + x, y, z);
    m.receiveShadow = true;
    m.castShadow = mat === mats.wall || mat === mats.step || mat === mats.rust; // the same for all concrete, so it merges into one mesh
    g.add(m);
    return m;
  };
  const deep = G - F, side = u.rust ? mats.rust : mats.wall, steel = M(0x9aa0a4, 0.35, 0.7);
  for (const [top, foot, half] of [[u.rambla0, u.rambla1, u.half], [u.sea1, u.sea0, u.seaHalf]] as const) {
    const run = Math.abs(top - foot), n = 14, dir = Math.sign(foot - top), rampW = half >= 2 ? 1.2 : 0;
    for (let i = 0; i < n; i++) {
      const h = deep * (1 - (i + 0.5) / n);
      add(half * 2 - rampW, h, run / n, mats.step, -rampW / 2, F + h / 2, top + dir * run * (i + 0.5) / n);
    }
    if (rampW) {
      const ramp = add(rampW, 0.1, Math.hypot(run, deep), mats.wall, half - rampW / 2, (G + F) / 2 - 0.05, (top + foot) / 2);
      ramp.rotation.x = Math.atan2(deep, run) * dir;
    }
    // Retaining walls with a parapet; where houses stand right beside the steps, only the part below ground.
    const z0 = Math.min(top, foot), z1 = Math.max(top, foot);
    for (const s of [-1, 1]) {
      const x = s * (half + 0.15), open = u.road && foot < 0 ? -10 : z1;
      if (open < z1) add(0.3, deep, z1 - open, side, x, F + deep / 2 - 0.02, (open + z1) / 2);
      add(0.3, deep + 1, open - z0, side, x, F + (deep + 1) / 2, (z0 + open) / 2);
      add(0.34, 0.08, open - z0, mats.wall, x, G + 1.02, (z0 + open) / 2);
      boxes.push({ x0: u.x + x - 0.15, x1: u.x + x + 0.15, z0, z1, top: 9, kind: 'wall' });
      // Two steel handrails, one above the other, held off the wall.
      if (u.rust) for (const up of [0.62, 0.92]) {
        const rx = u.x + s * (half - 0.1), a = new THREE.Vector3(rx, G + up, top), b = new THREE.Vector3(rx, F + up, foot);
        g.add(rod(a, b, 0.024, steel, 6));
        for (let i = 0; i <= 4; i++) { const p = a.clone().lerp(b, 0.03 + i * 0.235); g.add(rod(p, p.clone().setX(u.x + s * half), 0.014, steel, 4)); }
      }
    }
  }
  // The tunnel.
  g = inside;
  const len = u.rambla1 - u.sea0, mid = (u.rambla1 + u.sea0) / 2, tall = deep - 0.3;
  const floor = (w: number, x: number, mat: THREE.Material, dy = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len + 0.2), mat);
    const uv = m.geometry.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.2, uv.getY(i) * len / 1.2);
    m.rotation.x = -Math.PI / 2; m.position.set(u.x + x, F + 0.005 + dy, mid); m.receiveShadow = true;
    g.add(m);
  };
  floor(u.half * 2, 0, mats.floor);
  for (const s of [-1, 1]) {
    if (env.mural) floor(0.55, s * (u.half - 0.275), mats.edge, 0.004); // a dark cobbled strip along each wall
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(len, tall), env.mural ?? mats.wall);
    if (env.mural) {
      const uv = wall.geometry.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / 2 + (s < 0 ? 0.5 : 0));
    }
    wall.rotation.y = -s * Math.PI / 2;
    wall.position.set(u.x + s * u.half, F + tall / 2, mid);
    wall.receiveShadow = true;
    wall.castShadow = !env.mural;
    g.add(wall);
    boxes.push({ x0: u.x + (s < 0 ? -u.half - 0.3 : u.half), x1: u.x + (s < 0 ? -u.half : u.half + 0.3), z0: u.sea0, z1: u.rambla1, top: G - 0.15, minY: F - 1, kind: 'wall' });
    // Where the steps are narrower than the tunnel, a wall closes the corner.
    if (u.seaHalf < u.half) add(u.half - u.seaHalf, deep - 0.02, 0.2, mats.wall, s * (u.half + u.seaHalf) / 2, F + deep / 2 - 0.02, u.sea0 - 0.1);
  }
  if (u.rust) {
    // Dark upright slats along both walls, and a strip of ribbed tiles down the middle of the floor.
    const slat = M(0x43342c, 0.7), strip = M(0x6d6a64, 0.9), n = Math.round(len / 0.2);
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) add(0.1, tall - 0.1, 0.055, slat, s * (u.half - 0.05), F + tall / 2, u.sea0 + (len * (i + 0.5)) / n);
    for (const x of [-0.15, 0, 0.15]) add(0.05, 0.012, len, strip, x, F + 0.01, mid);
  }
  // Wide enough to stop the sun, which would shine in through the ground beside the walls.
  add(u.half * 2 + 9, 0.2, len, mats.wall, 0, F + tall + 0.1, mid);
  for (let z = u.sea0 + 1; z < u.rambla1; z += 3) add(u.half * 2, 0.12, 0.3, mats.wall, 0, F + tall - 0.06, z);
  for (let z = u.sea0 + 1.1; z < u.rambla1 - 1; z += 2) add(0.12, 0.07, 1.5, mats.tube, u.half - 0.75, F + tall - 0.16, z + 0.5);
  // Lintels, with the way on written over each mouth.
  for (const [z, half, out, text] of [[u.rambla1, u.half, 1, env.signs[0]], [u.sea0, u.seaHalf, -1, env.signs[1]]] as const) {
    g = outside;
    if (u.road && out < 0) {
      // A parapet, so nobody walks off the street above onto the steps.
      add(half * 2, 1.4, 0.3, mats.wall, 0, G + 0.3, z - 0.15);
      add(half * 2, 0.08, 0.34, mats.wall, 0, G + 1.02, z - 0.15);
      boxes.push({ x0: u.x - half, x1: u.x + half, z0: z - 0.3, z1: z, top: G + 1.05, minY: UNDER_Y, kind: 'wall' });
    } else add(half * 2 + 0.2, 0.5, 0.5, mats.wall, 0, G + 0.05, z);
    g = inside;
    const w = Math.min(3.6, half * 2 - 0.2), sign = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.13), mats.sign(text));
    sign.position.set(u.x, G + 0.06, z + out * 0.31);
    if (out < 0) sign.rotation.y = Math.PI;
    g.add(sign);
  }
  bakeStatic(inside, 0, false);
  bakeStatic(outside, 0, false);
  outside.userData.dynamic = true;
  inside.userData.dynamic = true;
  return { outside, inside };
}
