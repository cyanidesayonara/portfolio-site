import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { MAX_PIECES, PiecePool, createParticles, pieceKind } from '../src/scripts/walk/particles.ts';

const piece = (t: number) => ({ x: 0, y: 1, z: 0, vx: 1, vy: 0, vz: 0, t, g: 10, size: 1, color: 0, drop: false });
const meshes = (s: THREE.Scene) => s.children.filter((o): o is THREE.InstancedMesh => (o as THREE.InstancedMesh).isInstancedMesh);

describe('particles', () => {
  it('drop the dead and keep the living packed and moving', () => {
    const p = new PiecePool();
    p.add(piece(0.1)); p.add(piece(1)); p.add(piece(0.1)); p.add(piece(2));
    p.step(0.2);
    assert.deepEqual(p.pieces.map((q) => +q.t.toFixed(3)), [0.8, 1.8]);
    assert.ok(p.pieces.every((q) => Math.abs(q.x - 0.2) < 1e-9 && q.y < 1));
  });
  it('never hold more than the draw has room for', () => {
    const p = new PiecePool();
    for (let i = 0; i < MAX_PIECES * 2; i++) p.add(piece(1));
    assert.equal(p.pieces.length, MAX_PIECES);
  });
  it('add no objects to the scene, however much is in the air', () => {
    const scene = new THREE.Scene(), fx = createParticles(scene), n = scene.children.length;
    for (let i = 0; i < 20; i++) { fx.burst(0, 1, 0, 0xffb020, 30); fx.burst(0, 1, 0, 0xcfeeff, 30); fx.ripple(0, 0, 0, 1); }
    fx.update(1 / 60);
    assert.equal(scene.children.length, n);
    assert.ok(meshes(scene).every((q) => q.count > 0));
  });
  it('draw nothing once everything has landed', () => {
    const scene = new THREE.Scene(), fx = createParticles(scene);
    fx.burst(0, 1, 0, 0xffb020); fx.burst(0, 1, 0, 0xcfeeff); fx.ripple(0, 0, 0, 1);
    for (let i = 0; i < 180; i++) fx.update(1 / 60);
    assert.ok(meshes(scene).every((q) => q.count === 0));
  });
  it('light only what gives off light: water, sand and smoke stay as dark as the night', () => {
    assert.equal(pieceKind(0xcfeeff), 'water');
    assert.equal(pieceKind(0xcdb586), 'dull');
    assert.equal(pieceKind(0xff7a2a), 'glow');
  });
  it('know every pale blue the game splashes with as water', () => {
    const dir = new URL('../src/scripts/walk/', import.meta.url);
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
      for (const [, hex] of readFileSync(new URL(f, dir), 'utf8').matchAll(/burst\([^\n]*?0x([0-9a-f]{6})/g)) {
        const c = parseInt(hex, 16), r = c >> 16, g = (c >> 8) & 255, b = c & 255;
        if (b > 225 && b > r + 15 && g > r) assert.equal(pieceKind(c), 'water', `${f}: 0x${hex}`);
      }
    }
  });
});
