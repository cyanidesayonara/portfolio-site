import * as THREE from 'three';
import { canopyGeometry, foliageMaterial } from './foliage';
import { M, rod, shadowed } from './models';
import { rng } from './textures';

/** A eucalyptus: a tall pale trunk that forks high up, and gray-green leaves in loose clouds at its limbs' ends. */
export function makeEucalyptus(seed: number) {
  const r = rng(seed), g = new THREE.Group(), bark = M(0xcfc4b2, 0.85), peel = M(0x9c8268, 0.95), H = 9 + r() * 2.5;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), lean = V((r() - 0.5) * 1.1, H * 0.55, (r() - 0.5) * 1.1);
  g.add(rod(V(0, -0.05, 0), lean.clone().multiplyScalar(0.3), 0.27, peel, 9), rod(lean.clone().multiplyScalar(0.3), lean, 0.22, bark, 9));
  const tips: THREE.Vector3[] = [], limbs = 4, a0 = r() * 6;
  for (let k = 0; k < limbs; k++) {
    const a = a0 + (k / limbs) * Math.PI * 2 + r() * 0.5, out = 1.1 + r() * 0.9, tip = V(lean.x + Math.cos(a) * out, H * (0.76 + r() * 0.22), lean.z + Math.sin(a) * out);
    g.add(rod(lean, tip, 0.11, bark, 7));
    for (let j = 0; j < 4; j++) tips.push(tip.clone().add(V((r() - 0.5) * 1.7, (r() - 0.35) * 1.5, (r() - 0.5) * 1.7)));
  }
  g.add(new THREE.Mesh(canopyGeometry(rng(seed * 11 + 5), tips, V(lean.x, H * 0.88, lean.z), V(2.6, 2.4, 2.6), 8, 1.5), foliageMaterial('leaves', [0.82, 0.95, 0.92])));
  shadowed(g);
  return { group: g, radius: 0.27 };
}
