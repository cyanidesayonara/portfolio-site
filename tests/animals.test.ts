import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildAnimal, type AnimalLook } from '../src/scripts/walk/animals.ts';

const parts = {
  M: (color: number) => new THREE.MeshStandardMaterial({ color }),
  sphere: (r: number, m: THREE.Material, ws = 8, hs = 6) => new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m),
};
const LOOKS: Record<string, AnimalLook> = {
  millie: { breed: 'millie', fur: 0x1b1a1c, dark: 0x111111, muzzle: 0x8a6a4e, paws: 0xf4f1ea, collar: 0xd03030, harness: 0xd03030, scale: 1 },
  tofu: { breed: 'tofu', fur: 0xe0b48c, dark: 0x9a9088, muzzle: 0xffffff, paws: 0xffffff, collar: 0xe07aa0, harness: 0xe07aa0, scale: 0.7 },
  lab: { breed: 'lab', fur: 0x3a2a1c, dark: 0x111111, muzzle: 0x5a4632, paws: 0x3a2a1c, collar: 0x1fc9b7, scale: 1 },
  terrier: { breed: 'terrier', fur: 0xc8b08a, dark: 0x8a7a5e, muzzle: 0xffffff, paws: 0xffffff, scale: 0.8 },
  corgi: { breed: 'corgi', fur: 0xc98444, dark: 0x8a4c1e, muzzle: 0xffffff, paws: 0xffffff, collar: 0x1fc9b7, scale: 1 },
};

/** Lowest and highest point of the skin as posed. */
function extent(group: THREE.Object3D) {
  group.updateMatrixWorld(true);
  let lo = 9, hi = -9;
  const v = new THREE.Vector3();
  group.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    m.skeleton.update();
    for (let i = 0; i < m.geometry.attributes.position.count; i += 7) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
      lo = Math.min(lo, v.y); hi = Math.max(hi, v.y);
    }
  });
  return { lo, hi };
}

describe('animals', () => {
  for (const [name, look] of Object.entries(LOOKS)) it(`${name} keeps its feet on the ground, standing, walking, sitting and lying`, () => {
    const a = buildAnimal(look, parts);
    let t = 0;
    const run = (s: object, n: number) => { for (let i = 0; i < n; i++) a.animate((t += 1 / 60), { speed: 0, wag: 0.5, ...s }); return extent(a.group); };
    const stand = run({}, 60);
    for (const [pose, e] of [['stand', stand], ['walk', run({ speed: 1 }, 97)], ['sit', run({ rest: 1 }, 240)], ['lie', run({ rest: 2 }, 300)]] as const) {
      assert.ok(e.lo > -0.045 && e.lo < 0.03, `${pose}: lowest point at ${e.lo.toFixed(3)}`);
    }
    assert.ok(run({ rest: 2 }, 60).hi < stand.hi, 'lying is lower than standing');
  });

  it('a cat stays on its feet while it stalks, stretches, washes and stands up against something', () => {
    const a = buildAnimal(LOOKS.tofu, parts);
    let t = 0;
    const run = (s: object, n: number) => { for (let i = 0; i < n; i++) a.animate((t += 1 / 60), { speed: 0, wag: 0.2, ...s }); return { ...extent(a.group), body: a.body.getWorldPosition(new THREE.Vector3()).y }; };
    const stand = run({}, 60), stalk = run({ crouch: 1 }, 60), stretch = run({ stretch: 1 }, 60), wash = run({ rest: 1, wash: true, look: 0.1 }, 120), rear = run({ rear: 1 }, 60);
    for (const [pose, e] of Object.entries({ stalk, stretch, wash, rear })) assert.ok(e.lo > -0.045 && e.lo < 0.03, `${pose}: lowest point at ${e.lo.toFixed(3)}`);
    assert.ok(stalk.body < stand.body - 0.05, 'she does not get down to stalk');
    assert.ok(rear.hi > stand.hi + 0.05, 'she does not stand up');
  });
});
