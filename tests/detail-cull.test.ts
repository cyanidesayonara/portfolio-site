import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { updateDetailCull } from '../src/scripts/walk/detailCull.ts';

describe('small things in one mesh (userData.reach)', () => {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 500);
  const things = (reach?: number) => {
    // Two small boxes 40 m apart: as a whole the mesh is far too big to be culled by its size.
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-20, 0, 0, -19, 1, 0, -19, 0, 0, 19, 0, 0, 20, 1, 0, 20, 0, 0], 3));
    if (reach !== undefined) g.userData.reach = reach;
    const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), 1), scene = new THREE.Scene();
    m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(100, 0, 0));
    scene.add(m);
    scene.updateMatrixWorld(true);
    return (x: number) => { camera.position.set(x, 1, 0); camera.updateMatrixWorld(); updateDetailCull(scene, camera, 800); return m.layers.isEnabled(0); };
  };
  it('are drawn up to the distance they name, measured from the nearest of them', () => {
    const drawn = things(65);
    assert.equal(drawn(20), true); // 60 m from the first box.
    assert.equal(drawn(10), false); // 70 m.
    assert.equal(drawn(20), true); // And back again.
    assert.equal(drawn(100), true); // In between them.
  });
  it('without it, are drawn from as far as their size allows', () => assert.equal(things()(10), true));
});
