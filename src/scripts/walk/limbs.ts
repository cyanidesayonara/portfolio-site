/* Bends a two-part limb (an arm or a leg that hangs down -y at rest) so its end reaches a point. */
import * as THREE from 'three';

const b1 = new THREE.Vector3(), b2 = new THREE.Vector3(), b3 = new THREE.Vector3();
const a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), a3 = new THREE.Vector3();
const A = new THREE.Matrix4(), Bm = new THREE.Matrix4();

/**
  `target` runs from the upper joint to where the end should be, and `pole` is the way the
  middle joint should point, both in the upper joint's parent space. `bend` is +1 for an elbow
  and -1 for a knee. A target out of reach is approached with the limb nearly straight.
*/
export function reachWith(upper: THREE.Object3D, lower: THREE.Object3D, l1: number, l2: number, target: THREE.Vector3, pole: THREE.Vector3, bend: 1 | -1) {
  const d = Math.max(Math.abs(l1 - l2) + 0.02, Math.min(l1 + l2 - 0.0015, target.length()));
  const f = bend * Math.acos(Math.max(-1, Math.min(1, (d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2))));
  a1.set(l2 * Math.sin(f), -l1 - l2 * Math.cos(f), 0).normalize();
  a2.set(a1.y * bend, -a1.x * bend, 0);
  b1.copy(target).normalize();
  b2.copy(pole).addScaledVector(b1, -pole.dot(b1));
  if (b2.lengthSq() < 1e-8) b2.set(b1.y, -b1.x, 0);
  b2.normalize();
  A.makeBasis(a1, a2, a3.crossVectors(a1, a2)).transpose();
  Bm.makeBasis(b1, b2, b3.crossVectors(b1, b2)).multiply(A);
  upper.quaternion.setFromRotationMatrix(Bm);
  lower.rotation.set(0, 0, f);
}
