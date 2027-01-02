import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addBody, gatherBodies } from '../src/scripts/walk/solid.ts';
import { byLine, inTheWay, Sightline } from '../src/scripts/walk/sightline.ts';

// The follow camera: 6.5 m behind Millie and 3.3 m up.
const dog = { x: 0, y: 0.5, z: 0 }, cam = { x: 0, y: 3.3, z: 6.5 }, dt = 1 / 60;
const world = () => {
  const scene = new THREE.Scene();
  const person = (x: number, z: number) => {
    const o = new THREE.Group();
    o.position.set(x, 0, z);
    scene.add(o);
    const body = addBody(o, { x0: 0, x1: 0, r: 0.2, top: 1.75, polite: true });
    o.updateWorldMatrix(true, true);
    return { o, body };
  };
  const near = () => { scene.updateMatrixWorld(true); return gatherBodies(scene, 0, 0); };
  return { person, near };
};
const all = () => true, none = () => false;

describe('people between the camera and Millie', () => {
  it('measures a place by the line', () => {
    const l = byLine(cam, dog, 1, 3.25);
    assert.ok(Math.abs(l.along - 3.25) < 1e-9 && Math.abs(Math.abs(l.side) - 1) < 1e-9 && Math.abs(l.height - 1.9) < 1e-9);
  });
  it('knows who hides her: close and on the line, not beside it, behind her or under the camera', () => {
    const { person, near } = world();
    person(0, 1.5); person(1.2, 1.5); person(0, -1.5); person(0, 5.5);
    assert.deepEqual(near().map((n) => inTheWay(n, cam, dog)), [true, false, false, false]);
  });
  it('keeps passersby whole and shows Millie’s outline when a stranger crosses in front', () => {
    const { person, near } = world(), s = new Sightline();
    const a = person(0, 1.5); person(1.2, 1.5);
    for (let i = 0; i < 30; i++) s.step(dt, true, near(), cam, dog, all, none);
    assert.equal(s.outline, 1);
    assert.equal(s.whole.length, 2);
    a.o.position.x = -1.5;
    for (let i = 0; i < 60; i++) s.step(dt, true, near(), cam, dog, all, none);
    assert.equal(s.outline, 0);
  });
  it('shows the outline behind her own human too, without using a whole slot', () => {
    const { person, near } = world(), s = new Sightline(), h = person(0, 1.5);
    for (let i = 0; i < 30; i++) s.step(dt, true, near(), cam, dog, all, (o) => o === h.o);
    assert.equal(s.outline, 1);
    assert.equal(s.whole.length, 0);
    for (let i = 0; i < 60; i++) s.step(dt, false, near(), cam, dog, all, none);
    assert.equal(s.outline, 0);
  });
});
