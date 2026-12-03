import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PERSON_SHADOW_R,
  exemptPersonShadows,
  resetPersonShadows,
  trackPersonShadows,
  updatePersonShadows,
} from '../src/scripts/walk/personShadows.ts';
import { DETAIL_MIN_PX, bigEnough } from '../src/scripts/walk/detailCull.ts';

/** A minimal stand-in for a Three.js person: a group at (x, z) with a few meshes, in a scene. */
function fakePerson(scene: { isScene: boolean; parent: null }, x: number, z: number, casting = 3) {
  const meshes = Array.from({ length: casting + 1 }, (_, i) => ({ isMesh: true, castShadow: i < casting, parent: null as unknown }));
  const group = {
    parent: scene as unknown,
    matrixWorld: { elements: Object.assign(new Array(16).fill(0), { 12: x, 14: z }) },
    traverse(fn: (o: unknown) => void) { fn(group); meshes.forEach(fn); },
  };
  return { group, meshes };
}

describe('person shadow LOD', () => {
  const scene = { isScene: true, parent: null };
  beforeEach(() => resetPersonShadows());

  it('keeps shadows near Millie and drops them farther out', () => {
    const near = fakePerson(scene, 5, 0);
    const far = fakePerson(scene, PERSON_SHADOW_R + 10, 0);
    trackPersonShadows(near.group as never);
    trackPersonShadows(far.group as never);
    assert.equal(updatePersonShadows(0, 0), 1);
    assert.deepEqual(near.meshes.map((m) => m.castShadow), [true, true, true, false]);
    assert.deepEqual(far.meshes.map((m) => m.castShadow), [false, false, false, false]);
  });

  it('gives shadows back when Millie walks up, only to meshes that cast to begin with', () => {
    const p = fakePerson(scene, 40, 0);
    trackPersonShadows(p.group as never);
    updatePersonShadows(0, 0);
    assert.ok(p.meshes.every((m) => !m.castShadow));
    updatePersonShadows(38, 0);
    assert.deepEqual(p.meshes.map((m) => m.castShadow), [true, true, true, false]);
  });

  it('does not flicker at the edge', () => {
    const p = fakePerson(scene, PERSON_SHADOW_R, 0);
    trackPersonShadows(p.group as never);
    updatePersonShadows(0, 0);
    const first = p.meshes[0].castShadow;
    for (const dx of [0.4, -0.4, 0.3, -0.3]) {
      updatePersonShadows(dx, 0);
      assert.equal(p.meshes[0].castShadow, first);
    }
  });

  it('never touches an exempt person (Millie\'s human) or one outside the scene', () => {
    const human = fakePerson(scene, 100, 0);
    const offstage = fakePerson({ isScene: false, parent: null }, 100, 0);
    exemptPersonShadows(human.group as never);
    trackPersonShadows(human.group as never);
    trackPersonShadows(offstage.group as never);
    updatePersonShadows(0, 0);
    assert.ok(human.meshes.slice(0, 3).every((m) => m.castShadow));
    assert.ok(offstage.meshes.slice(0, 3).every((m) => m.castShadow));
  });
});

describe('detail culling by screen size', () => {
  it('keeps what covers DETAIL_MIN_PX or more and drops what covers less', () => {
    // 45 degree fov on a 768 px tall view: about 927 px per radian.
    assert.equal(bigEnough(0.3, 20, 45, 768), true); // a bollard nearby
    assert.equal(bigEnough(0.3, 200, 45, 768), false); // the same bollard far down the beach (~2.8 px)
    assert.equal(bigEnough(0.95, 200, 45, 768), true); // a person at 200 m (~8.8 px)
    assert.equal(bigEnough(5, 4, 45, 768), true); // inside its bounding sphere
  });

  it('draws more on taller screens and less on short ones', () => {
    const r = 0.5;
    const d = (2 * r * (768 / (2 * Math.tan(Math.PI / 8)))) / DETAIL_MIN_PX; // exactly at the limit on 768 px
    assert.equal(bigEnough(r, d * 0.99, 45, 768), true);
    assert.equal(bigEnough(r, d * 0.99, 45, 600), false);
  });
});

import * as THREE from 'three';
import { bakeRigSnapshot } from '../src/scripts/walk/bake.ts';

describe('rig snapshot (far people)', () => {
  it('merges a posed rig into one mesh in the root\'s own space, leaving hidden parts out', () => {
    const root = new THREE.Group();
    root.position.set(10, 0, -4);
    root.rotation.y = 1.2;
    const leg = new THREE.Group();
    leg.position.set(0.1, 0.9, 0);
    leg.rotation.x = 0.4;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), new THREE.MeshStandardMaterial({ color: 0x334455 }));
    shin.position.y = -0.4;
    leg.add(shin);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.2), new THREE.MeshStandardMaterial({ color: 0xcc3344 }));
    torso.position.y = 1.3;
    const phone = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.01), new THREE.MeshStandardMaterial({ color: 0x111111 }));
    phone.visible = false;
    root.add(leg, torso, phone);

    const snap = bakeRigSnapshot(root);
    assert.equal(snap.children.length, 1);
    const g = (snap.children[0] as THREE.Mesh).geometry;
    // Two boxes, non-indexed: 36 vertices each.
    assert.equal(g.attributes.position.count, 72);
    assert.ok(g.attributes.color, 'vertex colors carry the parts\' colors');
    // In root space: the torso's top is 1.6 m up, whatever the root's own placement.
    g.computeBoundingBox();
    assert.ok(Math.abs(g.boundingBox!.max.y - 1.6) < 1e-6);
    assert.equal((snap.children[0] as THREE.Mesh).castShadow, false);
  });
});
