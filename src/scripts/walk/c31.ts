/*
  Roadmap Phase D: the inland edge of the town.

  - The C-31 (district `c31`, x -228..394, z 256..290): the motorway runs in a sunken trench
    behind Parc de Can Solei, Dalt de la Vila and Pep Ventura, with grass verges, railings, traffic and tunnel
    portals at both ends (beyond them it goes on under cover and off the map).
  - Màgica (district `magica`, x 432..548, z 337..381): the big shopping center beyond Palau i
    Parc at the bottom right of the map, with its name in big letters. A made-up name, like
    every business in the game (AGENTS.md rule 6). Beside it stands an orange dome like half a basketball.

  Both are scenery seen from the hilltop, Pep Ventura and Palau i Parc; nobody walks in them.
*/
import * as THREE from 'three';
import { M, box, cyl } from './models';
import { makeLetterSign, makePottedPalm } from './props';
import { makeCar } from './vehicles';
import { asphaltTextures, grassTextures } from './textures';
import { layStreet } from './avenue';
import { ARM_LINES, streetWorld } from './avenueGeom';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import { addPanes } from './canalParts';
import { makeMagicaFront } from './landmarkHouses';
import { makeFarBlocks, type FarBlock } from './farBlocks';
import type { District } from './world';

let c31AsphaltMat: THREE.MeshStandardMaterial | undefined;
function getC31AsphaltMat() {
  if (!c31AsphaltMat) {
    const a = asphaltTextures();
    c31AsphaltMat = new THREE.MeshStandardMaterial({
      map: a.map, normalMap: a.normalMap, normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: a.roughnessMap, roughness: 0.92,
    });
    c31AsphaltMat.userData.noFade = true;
  }
  return c31AsphaltMat;
}
let c31GrassMat: THREE.MeshStandardMaterial | undefined;
function getC31GrassMat() {
  if (!c31GrassMat) {
    const g = grassTextures('#6f9154');
    c31GrassMat = new THREE.MeshStandardMaterial({
      map: g.map, normalMap: g.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.95,
    });
    c31GrassMat.userData.noFade = true;
  }
  return c31GrassMat;
}

/** The motorway's trench (open between the portals) and its lanes. */
export const C31 = { x0: -228, x1: 394, z0: 264, z1: 278, floorY: -4, lanes: [266.6, 269.6, 272.4, 275.4] as const };
/** The shopping center building. */
export const MAGICA = { x0: 442, x1: 520, z0: 349, z1: 375, height: 15 };

/** The orange dome beside it, faceted and seamed like a basketball. */
export const DOME = { x: 534, z: 356, r: 8.6 };

function makeBallDome(r: number) {
  const g = new THREE.Group(), seam = M(0xf6dcb8, 0.7), low = r * 0.16;
  // Everything under the ground is cut off, so the skirt meets the paving.
  const skin = new THREE.IcosahedronGeometry(r, 5), p = skin.attributes.position, keep: number[] = [];
  for (let i = 0; i < p.count; i += 3) { if (Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) < -low) continue; for (let k = 0; k < 3; k++) keep.push(p.getX(i + k), Math.max(-low, p.getY(i + k)), p.getZ(i + k)); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  geo.computeVertexNormals();
  const ball = new THREE.Mesh(geo, M(0xe2742c, 0.55, 0, { flatShading: true }));
  ball.position.y = low;
  // Three pale seams crossing at the top.
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(r + 0.02, 0.09, 5, 56, Math.PI), seam); t.position.y = low; t.rotation.y = (i / 3) * Math.PI + 0.3; g.add(t); }
  const base = cyl(r * 0.995, r * 0.995, 0.5, M(0x8f4a26, 0.8), 40);
  base.position.y = 0.25;
  g.add(ball, base);
  g.scale.y = 0.78;
  g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  return g;
}

type Car = { mesh: THREE.Object3D; x: number; z: number; dir: number; speed: number };
/** The motorway's traffic while the district is built (rebuilt with it). */
const cars: Car[] = [];

/** Move the C-31 traffic along its lanes, wrapping at the portals. */
export function updateC31(dt: number) {
  for (const c of cars) {
    c.x += c.dir * c.speed * dt;
    if (c.dir > 0 && c.x > C31.x1 - 2) c.x = C31.x0 + 2;
    if (c.dir < 0 && c.x < C31.x0 + 2) c.x = C31.x1 - 2;
    c.mesh.position.set(c.x, C31.floorY + 0.05, c.z);
  }
}

export function makeC31District(env: Omit<BlocksEnv, 'extra'>): District {
  const Y = env.groundY;
  return makeBlocksDistrict({
    ...env,
    *extra(root) {
      const T = C31;
      const conc = M(0xb9b4aa, 0.9), wallCol = M(0xa8a398, 0.9), asphalt = getC31AsphaltMat(), line = M(0xd8d0c0, 0.8);
      const grass = getC31GrassMat();
      // Verges on both sides, and the trench floor and walls.
      for (const [z0, z1] of [[254, T.z0], [T.z1, 290]] as const) {
        const gm = env.ground(T.x0, T.x1, z0, z1, Y + 0.002, grass, 4);
        gm.userData.baked = true;
        root.add(gm);
      }
      // Beyond the motorway the town goes on inland (off the map): a row of plain blocks on a
      // street, so the edge of the world is a skyline rather than sky.
      root.add(env.ground(T.x0, T.x1, 290, 330, Y, M(0x9a958a, 0.95), 6));
      const row: FarBlock[] = [];
      const far = [0xe3d6bd, 0xd9c7a6, 0xe8e2d4, 0xcdbf9f];
      for (let x = T.x0 + 2, i = 0; x < T.x1 - 10; x += 24, i++) {
        const h = 12 + ((i * 7) % 4) * 4;
        row.push({ x0: x, x1: x + 20 + (i % 3) * 1.5, z0: 297, z1: 315, y0: Y, h: 4.8 + Math.round((h - 4.8) / 3.05) * 3.05, color: far[i % far.length] });
      }
      root.add(makeFarBlocks(row));
      const road = env.ground(T.x0, T.x1, T.z0, T.z1, T.floorY, asphalt, 6);
      road.userData.baked = true;
      root.add(road);
      for (const lz of [268.1, 271, 273.9]) {
        const l = box(T.x1 - T.x0 - 4, 0.02, lz === 271 ? 0.16 : 0.08, line);
        l.position.set((T.x0 + T.x1) / 2, T.floorY + 0.02, lz);
        root.add(l);
      }
      for (const wz of [T.z0, T.z1]) {
        const w = box(T.x1 - T.x0, Y - T.floorY + 0.1, 0.5, wallCol);
        w.position.set((T.x0 + T.x1) / 2, (Y + T.floorY) / 2, wz);
        root.add(w);
        // Railing along the lip.
        const top = box(T.x1 - T.x0, 0.06, 0.06, M(0x3a3f48, 0.5, 0.5));
        top.position.set((T.x0 + T.x1) / 2, Y + 1.0, wz + (wz === T.z0 ? -0.35 : 0.35));
        root.add(top);
        for (let x = T.x0; x <= T.x1; x += 4) {
          const post = box(0.06, 1.0, 0.06, M(0x3a3f48, 0.5, 0.5));
          post.position.set(x, Y + 0.5, wz + (wz === T.z0 ? -0.35 : 0.35));
          root.add(post);
        }
      }
      yield;
      // Tunnel portals at both ends: a concrete frame over a dark mouth.
      for (const [px, dir] of [[T.x0, -1], [T.x1, 1]] as const) {
        const mouth = box(0.4, Y - T.floorY + 0.2, T.z1 - T.z0, M(0x14161a, 0.95));
        mouth.position.set(px + dir * 0.4, (Y + T.floorY) / 2, (T.z0 + T.z1) / 2);
        root.add(mouth);
        const lintel = box(2.4, 2.2, T.z1 - T.z0 + 2, conc);
        lintel.position.set(px + dir * 1.2, Y + 1.0, (T.z0 + T.z1) / 2);
        root.add(lintel);
        const sign = box(0.1, 0.9, 3.4, M(0x2a5aa8, 0.5));
        sign.position.set(px - dir * 0.05, Y + 1.4, (T.z0 + T.z1) / 2);
        root.add(sign);
      }
      // Lamp masts along the verges.
      for (let x = T.x0 + 12; x < T.x1 - 6; x += 32) {
        for (const z of [T.z0 - 1.2, T.z1 + 1.2]) {
          const mast = cyl(0.09, 0.12, 9, M(0x8a8f96, 0.4, 0.6), 6);
          mast.position.set(x, Y + 4.5, z);
          root.add(mast);
          const arm = box(0.12, 0.12, 2.4, M(0x8a8f96, 0.4, 0.6));
          arm.position.set(x, Y + 8.9, z + (z < T.z0 ? 1.1 : -1.1));
          root.add(arm);
        }
      }
      yield;
      // Traffic: two lanes each way.
      cars.length = 0;
      const plan: [number, number, number, 'car' | 'bus'][] = [
        [0, 1, 14, 'car'], [0, 1, 12.5, 'car'], [1, 1, 10, 'bus'], [2, -1, 13, 'car'], [2, -1, 11.5, 'car'], [3, -1, 9.5, 'bus'], [1, 1, 12, 'car'], [3, -1, 13.5, 'car'],
      ];
      for (const [i, [lane, dir, speed, kind]] of plan.entries()) {
        const mesh = makeCar(kind, i);
        mesh.userData.dynamic = true;
        mesh.rotation.y = dir > 0 ? 0 : Math.PI;
        root.add(mesh);
        const x = T.x0 + 8 + ((i * 47) % (T.x1 - T.x0 - 16));
        cars.push({ mesh, x, z: T.lanes[lane], dir, speed });
        yield;
      }
      updateC31(0);
    },
  });
}

export function makeMagicaDistrict(env: Omit<BlocksEnv, 'extra'>): District {
  const Y = env.groundY;
  return makeBlocksDistrict({
    ...env,
    *extra(root) {
      const B = MAGICA;
      const white = M(0xeceae4, 0.7), red = M(0xd8342c, 0.6), conc = M(0xb9b4aa, 0.9);
      // The forecourt toward Palau i Parc, and the ground around the building.
      root.add(env.ground(432, 560, 337, 383, Y + 0.002, env.mats.panot, env.mats.panotTile));
      // The street up from the roundabout turns before its doors.
      layStreet(root, Y, streetWorld(ARM_LINES.magica), (x, z) => z >= 336.5 && x <= 560);
      // The building: a long white box with a glazed front, a red entrance volume and a cinema block.
      const body = box(B.x1 - B.x0, B.height, B.z1 - B.z0, white);
      body.position.set((B.x0 + B.x1) / 2, Y + B.height / 2, (B.z0 + B.z1) / 2);
      root.add(body);
      const entry = box(14, B.height + 3, 4, red);
      entry.position.set(480, Y + (B.height + 3) / 2, B.z0 - 1.5);
      root.add(entry);
      const cx = (B.x0 + B.x1) / 2, front = makeMagicaFront(B.x1 - B.x0, B.height, 480 - cx);
      front.group.position.set(cx, Y, B.z0);
      root.add(front.group);
      const inst = env.newInstancer();
      addPanes(inst, front.panes, cx, Y, B.z0, env.mats.litWindow, env.mats.darkWindow);
      inst.build(() => root);
      const cinema = box(18, B.height + 6, 18, conc);
      cinema.position.set(B.x1 - 10, Y + (B.height + 6) / 2, (B.z0 + B.z1) / 2 + 2);
      root.add(cinema);
      // The name in big letters over the entrance, facing Palau i Parc.
      const letters = yield* makeLetterSign([{ text: 'MÀGICA' }], { color: 0xffffff, height: 3.2, depth: 0.5 });
      letters.mesh.position.set(480, Y + B.height - 1.5, B.z0 - 3.8);
      letters.mesh.rotation.y = Math.PI; // face Palau i Parc (-z), reading left to right from there
      root.add(letters.mesh);
      yield;
      // The basketball dome next door, on its red paving.
      const court = new THREE.Mesh(new THREE.PlaneGeometry(37, 36).rotateX(-Math.PI / 2), M(0xc97a6c, 0.94));
      court.position.set(540.5, Y + 0.012, 359);
      court.receiveShadow = true;
      root.add(court);
      const dome = makeBallDome(DOME.r);
      dome.position.set(DOME.x, Y, DOME.z);
      root.add(dome);
      yield;
      // Palms in planters along the forecourt.
      for (let i = 0; i < 6; i++) {
        const palm = makePottedPalm(900 + i);
        palm.position.set(452 + i * 11, Y, 344);
        root.add(palm);
      }
    },
  });
}
