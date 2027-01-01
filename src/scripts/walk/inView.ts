/*
  What the camera saw last frame, for skipping work on what it did not: posing a person costs more
  than drawing them. Positions are from the last frame drawn, so the margin is wide.
*/
import * as THREE from 'three';

const MARGIN = 3;
const view = new THREE.Frustum(), lens = new THREE.Matrix4(), round = new THREE.Sphere(new THREE.Vector3(), MARGIN);
let on = false;

/** Once a frame, before anyone moves. */
export function lookFrom(camera: THREE.Camera) {
  camera.updateMatrixWorld();
  view.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  on = true;
}

/** Whether something the size of a person was in view or near it. Always true without a camera, as in the tests. */
export function inView(o: THREE.Object3D) {
  if (!on) return true;
  const m = o.matrixWorld.elements;
  round.center.set(m[12], m[13] + 0.9, m[14]);
  return view.intersectsSphere(round);
}
