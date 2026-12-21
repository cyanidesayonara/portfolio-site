import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { densify, loftGeometry, shellGeometry, spineRings, stackRings } from '../src/scripts/walk/loft.ts';

/*
  Character bodies and heads are lofts (loft.ts). Their faces must wind outward, or the
  front-face-only materials would show the inside of Millie and every head in town.
*/

function outwardShare(g: THREE.BufferGeometry, center: THREE.Vector3) {
  const pos = g.getAttribute('position') as THREE.BufferAttribute, idx = g.getIndex()!;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  let out = 0, total = 0;
  for (let i = 0; i < idx.count; i += 3) {
    a.fromBufferAttribute(pos, idx.getX(i)); b.fromBufferAttribute(pos, idx.getX(i + 1)); c.fromBufferAttribute(pos, idx.getX(i + 2));
    n.subVectors(b, a).cross(m.subVectors(c, a));
    if (n.lengthSq() < 1e-14) continue;
    m.copy(a).add(b).add(c).divideScalar(3).sub(center);
    total++;
    if (n.dot(m) > 0) out++;
  }
  return out / total;
}

describe('Lofted character shapes', () => {
  it('winds a body along a spine outward', () => {
    const g = loftGeometry(spineRings([[-0.4, 0.45, 0.03, 0.03], [-0.2, 0.46, 0.16, 0.14], [0.1, 0.45, 0.17, 0.14], [0.3, 0.5, 0.03, 0.03]]));
    assert.equal(outwardShare(g, new THREE.Vector3(-0.05, 0.46, 0)), 1);
  });

  it('winds a head stacked up y outward', () => {
    const g = loftGeometry(stackRings([[-0.06, 0.03, 0.03, 0.03], [0.02, 0.01, 0.1, 0.085], [0.1, -0.01, 0.12, 0.1], [0.2, -0.02, 0.03, 0.03]]));
    assert.equal(outwardShare(g, new THREE.Vector3(0, 0.07, 0)), 1);
  });

  it('has smooth normals of unit length', () => {
    const g = loftGeometry(stackRings([[0, 0, 0.05, 0.05], [0.1, 0, 0.1, 0.1], [0.2, 0, 0.05, 0.05]]));
    const nor = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < nor.count; i++) assert.ok(Math.abs(Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)) - 1) < 1e-4);
  });

  it('densifies rings without moving the originals', () => {
    const rings = stackRings([[0, 0, 0.1, 0.1], [0.1, 0.02, 0.2, 0.1], [0.2, 0, 0.05, 0.05]]);
    const d = densify(rings, 3);
    assert.equal(d.length, 7);
    assert.ok(d[3].c.distanceTo(rings[1].c) < 1e-9 && d[6].c.distanceTo(rings[2].c) < 1e-9);
    assert.ok(Math.abs(d[1].a - (0.1 + 0.1 / 3)) < 1e-9);
  });

  it('lifts a shell off the shape where covered and tucks it inside where not', () => {
    const rings = densify(stackRings([[0, 0, 0.02, 0.02], [0.05, 0, 0.1, 0.1], [0.15, 0, 0.1, 0.1], [0.2, 0, 0.02, 0.02]]), 2);
    const seg = 16;
    const g = shellGeometry(rings, seg, (_x, y) => (y > 0.12 ? 1 : 0), 1.1, 0.9);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const p = new THREE.Vector3();
    for (let i = 0; i < rings.length * seg; i++) {
      const r = rings[Math.floor(i / seg)];
      p.fromBufferAttribute(pos, i);
      const t = (i % seg) / seg * Math.PI * 2;
      const want = new THREE.Vector3(Math.cos(t) * r.a, 0, Math.sin(t) * r.b).add(r.c);
      const k = p.distanceTo(r.c) / Math.max(want.distanceTo(r.c), 1e-9);
      assert.ok(Math.abs(k - (r.c.y > 0.12 ? 1.1 : 0.9)) < 1e-6, `ring at ${r.c.y}: scale ${k}`);
    }
    assert.equal(outwardShare(g, new THREE.Vector3(0, 0.1, 0)), 1);
  });
});
