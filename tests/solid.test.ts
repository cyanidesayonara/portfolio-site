import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addBody, gatherBodies, pushOut, stepAside, touching } from '../src/scripts/walk/solid.ts';

const scene = new THREE.Scene();
const put = (x: number, z: number, turn = 0, parent: THREE.Object3D = scene) => {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = turn;
  parent.add(g);
  g.updateWorldMatrix(true, false);
  return g;
};

describe('solid people and animals', () => {
  it('keeps Millie out of someone standing', () => {
    const g = put(0, 0);
    addBody(g, { x0: 0, x1: 0, r: 0.2, top: 1.7 });
    gatherBodies(scene, 0, 0);
    const p = { x: 0.1, z: 0.02 };
    assert.ok(pushOut(p, 0.3, 0));
    assert.ok(Math.abs(Math.hypot(p.x, p.z) - 0.5) < 1e-6);
    assert.ok(!pushOut({ x: 0.1, z: 0 }, 0.3, 0, (o) => o === g));
    g.visible = false;
    assert.equal(gatherBodies(scene, 0, 0).length, 0);
  });
  it('follows a long body as it turns, and lets a jump clear a low one', () => {
    const g = put(20, 0, Math.PI / 2);
    addBody(g, { x0: -0.8, x1: 0.8, r: 0.25, top: 0.4 });
    gatherBodies(scene, 20, 0);
    assert.ok(pushOut({ x: 20.1, z: 0.7 }, 0.3, 0));
    assert.ok(!pushOut({ x: 20.7, z: 0 }, 0.3, 0));
    assert.ok(!pushOut({ x: 20, z: 0.1 }, 0.3, 0.6));
    assert.ok(touching(g, { x: 20, z: 1.3 }, 0.3));
  });
  it('blocks the far end of a tram, whose middle is out of reach', () => {
    addBody(put(200, 0), { x0: -7.65, x1: 7.65, r: 1.15, top: 2.9 });
    const p = { x: 208.5, z: 0.1 };
    gatherBodies(scene, p.x, p.z, 4);
    assert.ok(pushOut(p, 0.3, 0));
    assert.ok(p.x > 209);
  });
  it('has walkers go round Millie without touching her or jumping', () => {
    const frame = put(40, 0, 0.7), g = put(0, 0, 0, frame);
    addBody(g, { x0: 0, x1: 0, r: 0.2, top: 1.7, polite: true });
    const w = new THREE.Vector3(), at = (t: number) => { g.position.set(-1.5 + t, 0, 0.03); g.updateWorldMatrix(true, false); };
    const dog = { x: 40, z: 0, y: 0, r: 0.3 };
    let last: THREE.Vector3 | null = null;
    for (let t = 0; t < 3; t += 0.02) {
      at(t);
      gatherBodies(scene, 40, 0);
      stepAside([dog]);
      g.getWorldPosition(w);
      assert.ok(Math.hypot(w.x - 40, w.z) > 0.49 || t < 0.03, `${Math.hypot(w.x - 40, w.z)} at ${t}`);
      if (last) assert.ok(last.distanceTo(w) < 0.2, `jumped ${last.distanceTo(w)}`);
      last = w.clone();
    }
  });
});
