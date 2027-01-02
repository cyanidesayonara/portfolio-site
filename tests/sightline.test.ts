import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addBody, gatherBodies } from '../src/scripts/walk/solid.ts';
import { byLine, inTheWay, isFront, Manners, Sightline } from '../src/scripts/walk/sightline.ts';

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
    assert.ok(isFront('fade') && !isFront('') && !isFront(null));
  });
  it('knows who hides her: close and on the line, not beside it, behind her or under the camera', () => {
    const { person, near } = world();
    person(0, 1.5); person(1.2, 1.5); person(0, -1.5); person(0, 5.5);
    assert.deepEqual(near().map((n) => inTheWay(n, cam, dog)), [true, false, false, false]);
  });
  it('fades the one in the way, not the one beside her, and brings them back', () => {
    const { person, near } = world(), s = new Sightline();
    const a = person(0, 1.5); person(1.2, 1.5);
    for (let i = 0; i < 30; i++) s.step(dt, 'fade', near(), cam, dog, all, none);
    assert.deepEqual(s.whole.map((w) => w.keep), [0.3, 1]);
    assert.equal(s.outline, 0);
    a.o.position.x = -1.5;
    for (let i = 0; i < 60; i++) s.step(dt, 'fade', near(), cam, dog, all, none);
    assert.ok(s.whole.every((w) => w.keep === 1));
  });
  it('shows the outline behind her own human too, who never fades', () => {
    const { person, near } = world(), s = new Sightline(), h = person(0, 1.5);
    for (let i = 0; i < 30; i++) s.step(dt, 'outline', near(), cam, dog, all, (o) => o === h.o);
    assert.equal(s.outline, 1);
    assert.equal(s.whole.length, 0);
    for (let i = 0; i < 60; i++) s.step(dt, 'hole', near(), cam, dog, all, none);
    assert.equal(s.outline, 0);
  });
});

describe('passersby with manners', () => {
  /** Someone crosses at 1.2 m/s on a set path. Seconds spent in the way, the top speed, and how far off they end. */
  const cross = (mind: boolean, blocked = none) => {
    const { person, near } = world(), m = new Manners(), { o, body } = person(-3, 1.5);
    let hidden = 0, fastest = 0, slowest = 9, last = -3, x = -3;
    for (let i = 0; i < 300; i++) {
      x += 1.2 * dt;
      o.position.set(x, 0, 1.5);
      o.updateWorldMatrix(true, true);
      if (mind) m.step(dt, near(), cam, dog, blocked, none);
      if (near().some((n) => inTheWay(n, cam, dog))) hidden += dt;
      if (i) fastest = Math.max(fastest, Math.abs(o.position.x - last) / dt);
      slowest = Math.min(slowest, body.pace ?? 1);
      last = o.position.x;
    }
    return { hidden, fastest, slowest, off: Math.abs(o.position.x - x) };
  };
  it('wait, hurry across and end up where they were going', () => {
    const before = cross(false), after = cross(true);
    assert.ok(after.hidden < before.hidden * 0.5, `${before.hidden} -> ${after.hidden}`);
    assert.ok(after.fastest < 3.6, `${after.fastest} m/s`);
    assert.ok(after.slowest < 0.2, 'their feet stop while they wait');
    assert.ok(after.off < 1e-6);
  });
  it('do not step into a wall', () => assert.equal(cross(true, () => true).hidden, cross(false).hidden));
  it('leave alone anyone who walks on from where they are shown', () => {
    const { person, near } = world(), m = new Manners(), { o } = person(-3, 1.5);
    for (let i = 0; i < 400; i++) { o.position.x += 1.2 * dt; o.updateWorldMatrix(true, true); m.step(dt, near(), cam, dog, none, none); }
    assert.ok(o.position.x > 4, `${o.position.x}`);
  });
  it('do not drag a runner back', () => {
    const { person, near } = world(), m = new Manners(), { o } = person(-3, 1.5);
    let x = -3;
    for (let i = 0; i < 100; i++) { x += 4 * dt; o.position.set(x, 0, 1.5); o.updateWorldMatrix(true, true); m.step(dt, near(), cam, dog, none, none); assert.ok(Math.abs(o.position.x - x) < 1e-9); }
  });
});
