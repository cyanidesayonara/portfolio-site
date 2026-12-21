import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { canopyGeometry, cypressGeometry, frondGeometry, shrubGeometry } from '../src/scripts/walk/foliageGeom.ts';

/*
  The tree cards are lit by the normals they are built with (the foliage material ignores
  which face is toward the camera), so a crown only shades as one mass if every card's
  normals point out of it. These guard that, and the uv layout the wind shader relies on.
*/

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const attr = (g: THREE.BufferGeometry, name: string) => g.getAttribute(name) as THREE.BufferAttribute;

describe('Plane-tree canopy cards', () => {
  const crown = new THREE.Vector3(0, 6, 0);
  const radii = new THREE.Vector3(3, 2.4, 3);
  const centers = [new THREE.Vector3(2, 6.5, 0), new THREE.Vector3(-1.5, 7.5, 1), new THREE.Vector3(0, 5.2, -2)];
  const g = canopyGeometry(seeded(3), centers, crown, radii, 8, 2);

  it('builds two triangles per card', () => {
    assert.equal(attr(g, 'position').count, centers.length * 8 * 6);
  });

  it('points every normal out of the crown', () => {
    const pos = attr(g, 'position'), nor = attr(g, 'normal');
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).sub(crown).divide(radii);
      n.fromBufferAttribute(nor, i);
      assert.ok(Math.abs(n.length() - 1) < 1e-4, 'unit normal');
      if (p.length() > 0.3) assert.ok(n.dot(p.normalize()) > 0.5, `normal ${i} points into the crown`);
    }
  });

  it('keeps uvs inside one atlas cell per card', () => {
    const uv = attr(g, 'uv');
    for (let c = 0; c < uv.count; c += 6) {
      const us = [0, 1, 2, 3, 4, 5].map((k) => uv.getX(c + k)), vs = [0, 1, 2, 3, 4, 5].map((k) => uv.getY(c + k));
      assert.ok(Math.max(...us) - Math.min(...us) <= 0.5 + 1e-6 && Math.max(...vs) - Math.min(...vs) <= 0.5 + 1e-6);
    }
  });
});

describe('Palm fronds', () => {
  const g = frondGeometry(seeded(7), 12, 4, 1.4, 1.2);

  it('starts every frond at the crown (uv.x 0) and sways the tips (uv.x 1) furthest out', () => {
    const pos = attr(g, 'position'), uv = attr(g, 'uv');
    const p = new THREE.Vector3();
    let base = 0, tip = 0;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const u = uv.getX(i);
      assert.ok(u >= 0 && u <= 1);
      const d = Math.hypot(p.x, p.z);
      if (u === 0) base = Math.max(base, d);
      if (u === 1) tip = Math.max(tip, d);
    }
    assert.ok(base < 1, 'frond bases sit at the crown');
    assert.ok(tip > 2.5, 'frond tips reach out');
  });
});

describe('Cypress sprays', () => {
  it('stays a narrow column', () => {
    const g = cypressGeometry(seeded(11), 6, 0.75);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    assert.ok(b.max.y - b.min.y > 5, 'tall');
    assert.ok(b.max.x - b.min.x < 2.6 && b.max.z - b.min.z < 2.6, 'narrow');
  });
});

describe('Shrubs', () => {
  it('fills a rounded bush of about the asked size, with normals pointing out of it', () => {
    const g = shrubGeometry(seeded(5), 0.5, 0.4, 30);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    assert.ok(b.max.x - b.min.x < 1.6 && b.max.x - b.min.x > 0.6, 'about a meter across');
    assert.ok(b.max.y > 0.2 && b.min.y > -0.6, 'fuller on top than below');
    const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
    let out = 0;
    for (let i = 0; i < pos.count; i++) if (pos.getX(i) * nor.getX(i) + pos.getY(i) * nor.getY(i) + pos.getZ(i) * nor.getZ(i) > 0) out++;
    assert.ok(out / pos.count > 0.9, 'normals face out of the bush');
  });
});
