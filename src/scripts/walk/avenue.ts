/*
  The roadway of Avinguda d'Alfons XIII: asphalt between two low curbs, with its painted lines. The
  districts it runs through each lay their own length (blocksDistrict.ts, ronda.ts, townEdges.ts).
*/
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, box } from './models';
import { asphaltTextures } from './textures';
import { put, type GroundFn } from './civicKit';
import { AVENUE_HALF } from './avenueGeom';

let mat: THREE.MeshStandardMaterial | undefined, paint: THREE.MeshStandardMaterial | undefined;
export function avenueAsphalt() {
  if (!mat) {
    const a = asphaltTextures();
    mat = new THREE.MeshStandardMaterial({ map: a.map, normalMap: a.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: a.roughnessMap, roughness: 0.92 });
    mat.userData.noFade = true;
  }
  return mat;
}
/**
  Painted lines: `line(w, d, x, z, ry)` marks one, and `lay` adds them all as one mesh. Like the road
  it stays solid when the camera comes close, so it is kept out of the bake.
*/
export function roadLines(y: number) {
  const parts: THREE.BufferGeometry[] = [];
  return {
    line(w: number, d: number, x: number, z: number, ry = 0) { parts.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY(ry).translate(x, y, z)); },
    lay(root: THREE.Object3D) {
      paint ??= new THREE.MeshStandardMaterial({ color: 0xe4e1d6, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      paint.userData.noFade = true;
      const m = new THREE.Mesh(mergeGeometries(parts), paint);
      m.receiveShadow = true;
      m.userData.baked = true;
      root.add(m);
    },
  };
}

/** Lay the street from x0 to x1 about `z`; no lines or curbs inside `gaps` (junctions, the crossing). */
export function layAvenue(root: THREE.Object3D, ground: GroundFn, Y: number, x0: number, x1: number, z: number, gaps: readonly (readonly [number, number])[] = []) {
  const road = ground(x0, x1, z - AVENUE_HALF, z + AVENUE_HALF, Y + 0.004, avenueAsphalt(), 6);
  road.userData.baked = true;
  root.add(road);
  const lines = roadLines(Y + 0.018), curb = M(0xbdb7aa, 0.9);
  const flat = (o: THREE.Mesh) => { o.castShadow = false; o.receiveShadow = true; return o; };
  // The stretches between the gaps.
  const runs: [number, number][] = [];
  let a = x0;
  for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) { if (g0 > a) runs.push([a, Math.min(g0, x1)]); a = Math.max(a, g1); }
  if (a < x1) runs.push([a, x1]);
  for (const [p, q] of runs) {
    const l = q - p, m = (p + q) / 2;
    for (const s of [-1, 1]) {
      put(root, flat(box(l, 0.1, 0.22, curb)), m, Y + 0.04, z + s * (AVENUE_HALF + 0.05));
      lines.line(l, 0.11, m, z + s * 0.14);
      for (let x = Math.ceil(p / 7) * 7; x + 3 < q; x += 7) lines.line(3, 0.12, x + 1.5, z + s * 3.2);
    }
  }
  lines.lay(root);
}
