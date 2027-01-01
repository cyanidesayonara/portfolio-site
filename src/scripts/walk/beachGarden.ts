/*
  The open garden round the bend of the road to the beach, between the swimming club and the car park
  (BEACH_GARDEN in seaRoadGeom.ts): bare sandy ground with low trees and benches, and a dark paved path on
  two of its sides.
*/
import * as THREE from 'three';
import { bakeStatic } from './bake';
import { put, type GroundFn } from './civicKit';
import type { BoxCollider } from './level';
import { M, box, makeBench } from './models';
import { makeCoastalTree } from './props';
import { BEACH_GARDEN, GARDEN_BENCHES, GARDEN_TREES } from './seaRoadGeom';
import { sauloTexture, slabTexture } from './textures';
import { patchGround } from './wear';

export interface GardenEnv {
  groundY: number;
  ground: GroundFn;
  boxes: BoxCollider[];
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => unknown;
}

export function buildBeachGarden(root: THREE.Object3D, env: GardenEnv) {
  const Y = env.groundY, G = BEACH_GARDEN, w = G.path, g = new THREE.Group();
  const flat = (x0: number, x1: number, z0: number, z1: number, mat: THREE.Material, tile: number) => {
    const m = env.ground(x0, x1, z0, z1, Y + 0.018, mat, tile);
    m.userData.baked = true;
    root.add(m);
  };
  const sand = patchGround(new THREE.MeshStandardMaterial({ map: sauloTexture().map, roughness: 0.96 }), 'earth');
  const slab = slabTexture('#94756d', 'rgba(58,40,38,0.4)');
  const path = new THREE.MeshStandardMaterial({ map: slab.map, normalMap: slab.normalMap, roughnessMap: slab.roughnessMap, roughness: 0.92 });
  sand.userData.noFade = path.userData.noFade = true;
  flat(G.x0, G.x1, G.z0, G.z1, sand, 5);
  flat(G.x0 - w, G.x0, G.z0, -0.6, path, 2.4);
  flat(G.x0 - w, G.x1, G.z0 - w, G.z0, path, 2.4);
  // A low stone edge between the sand and what is paved.
  const edge = M(0xcfc6b4, 0.9);
  const curb = (x0: number, x1: number, z0: number, z1: number) => { const c = put(g, box(x1 - x0, 0.05, z1 - z0, edge), (x0 + x1) / 2, 0.022, (z0 + z1) / 2); c.castShadow = false; c.receiveShadow = true; };
  curb(G.x0, G.x1, G.z0 - 0.06, G.z0 + 0.06);
  curb(G.x0, G.x1, G.z1 - 0.06, G.z1 + 0.06);
  curb(G.x0 - 0.06, G.x0 + 0.06, G.z0, G.z1);
  curb(G.x1 - 0.06, G.x1 + 0.06, G.z0, G.z1);
  for (const [i, [x, z]] of GARDEN_TREES.entries()) {
    const t = makeCoastalTree(840 + i * 31), k = 0.72 + ((i * 5) % 4) * 0.07;
    t.group.scale.setScalar(k);
    put(g, t.group, x, 0, z, i * 1.7);
    env.addCircle(x, z, t.radius * k, Y + 4.6, 'tree', true, true);
  }
  for (const [x, z, ry] of GARDEN_BENCHES) {
    put(g, makeBench(), x, 0, z, ry);
    env.boxes.push({ x0: x - 0.95, x1: x + 0.95, z0: z - 0.35, z1: z + 0.35, top: Y + 0.5, kind: 'bench' });
  }
  bakeStatic(g, 0, false);
  g.position.y = Y;
  root.add(g);
}
