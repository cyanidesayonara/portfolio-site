/* Turns a shaped body (bodyMesh.ts, which stays free of three so a worker can load it alone) into a geometry. */
import * as THREE from 'three';
import type { Surface } from './bodyMesh.ts';

/** A three.js geometry ready for a SkinnedMesh. */
export function surfaceGeometry(s: Surface): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(s.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(s.normal, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(s.skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(s.skinWeight, 4));
  g.setIndex(s.index);
  return g;
}
