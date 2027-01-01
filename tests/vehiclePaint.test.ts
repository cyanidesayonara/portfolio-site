import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { paintVehicle } from '../src/scripts/walk/vehiclePaint.ts';

const part = (geo: THREE.BufferGeometry, color: number, rough = 0.35, y = 0) => {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.1 }));
  m.position.y = y;
  return m;
};

test('a whole vehicle shares one material, and knows how high above the road it is', () => {
  const geo = new THREE.BoxGeometry(1, 1, 1), g = new THREE.Group();
  const body = part(geo, 0xb23a33, 0.35, 0.5), roof = part(geo, 0x1c2630, 0.12, 1.5);
  g.add(body, roof);
  g.position.set(40, 7, -3); // where it is parked must not matter
  paintVehicle(g);
  assert.equal(body.material, roof.material);
  const heights = (m: THREE.Mesh) => { const uv = m.geometry.attributes.uv, v = Array.from({ length: uv.count }, (_, i) => uv.getY(i)); return [Math.min(...v), Math.max(...v)].map((n) => +n.toFixed(4)); };
  assert.deepEqual(heights(body), [0, 1]);
  assert.deepEqual(heights(roof), [1, 2]);
  // The box is shared with everything else that is built from one.
  assert.notEqual(body.geometry, geo);
  assert.ok(geo.attributes.uv.getX(0) === 0 || geo.attributes.uv.getX(0) === 1);
});

test('each color keeps its own place in the palette', () => {
  const geo = new THREE.BoxGeometry(1, 1, 1), g = new THREE.Group();
  const a = part(geo, 0xb23a33), b = part(geo, 0x2f5d8c), c = part(geo, 0xb23a33);
  g.add(a, b, c);
  paintVehicle(g);
  const u = (m: THREE.Mesh) => m.geometry.attributes.uv.getX(0);
  assert.equal(u(a), u(c));
  assert.notEqual(u(a), u(b));
  const px = ((a.material as unknown as THREE.MeshStandardMaterial).map as THREE.DataTexture).image, at = Math.floor(u(a) * px.width) * 4;
  assert.deepEqual([...(px.data as Uint8Array).slice(at, at + 3)], [0xb2, 0x3a, 0x33]);
});

test('lamps and pictures keep their own material', () => {
  const g = new THREE.Group(), lamp = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ emissive: 0xffffff }));
  const own = lamp.material;
  g.add(lamp);
  paintVehicle(g);
  assert.equal(lamp.material, own);
});
