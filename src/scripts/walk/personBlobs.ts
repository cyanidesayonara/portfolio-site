/*
  Blob shadows for people past the real-shadow radius (personShadows.ts), so the crowd
  down the street stays on the ground. All of them are one instanced mesh: one draw call.
*/
import * as THREE from 'three';
import { shadowlessPeople } from './personShadows';

const MAX_BLOBS = 256;

export function createPersonBlobs(scene: THREE.Scene) {
  const geo = new THREE.CircleGeometry(0.42, 16);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0x1e140a, transparent: true, opacity: 0.2, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX_BLOBS);
  mesh.frustumCulled = false; // instances spread over the whole town
  mesh.userData.noFade = true;
  mesh.userData.noCull = true;
  mesh.renderOrder = 1;
  scene.add(mesh);
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();

  const update = () => {
    let n = 0;
    for (const g of shadowlessPeople()) {
      if (n >= MAX_BLOBS) break;
      g.getWorldPosition(p);
      m.makeTranslation(p.x, p.y + 0.03, p.z);
      mesh.setMatrixAt(n++, m);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { mesh, update };
}
