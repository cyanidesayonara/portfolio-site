/*
  Brick walls for the landmarks built from photos: a cached brick material per color, and
  `wallUV()`, which lays a mesh's texture in meters over its faces so courses keep one size
  whatever the wall's shape.
*/
import * as THREE from 'three';
import { brickTextures } from './textures';
import { patchMasonry } from './wear';

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** Brick with bricks of color `base` laid in mortar of color `joint`; `tint` multiplies the lot. */
export function brick(base: string, joint: string, tint = 0xffffff) {
  const key = `${base}:${joint}:${tint}`;
  let m = mats.get(key);
  if (!m) {
    const t = brickTextures(base, joint);
    mats.set(key, m = patchMasonry(new THREE.MeshStandardMaterial({ color: tint, map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1 })));
  }
  return m;
}

/** Texture a mesh by position: `tile` meters to a repeat, each face along the plane it lies closest to. */
export function wallUV<T extends THREE.Mesh>(mesh: T, tile = 1.1): T {
  if (mesh.geometry.index) mesh.geometry = mesh.geometry.toNonIndexed();
  const p = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal, uv = mesh.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    if (ny > nx && ny > nz) uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
    else uv.setXY(i, (nx > nz ? p.getZ(i) : p.getX(i)) / tile, p.getY(i) / tile);
  }
  return mesh;
}
