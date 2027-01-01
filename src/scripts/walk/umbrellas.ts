/*
  Umbrellas for the people out walking when it rains: one instanced draw call, each umbrella
  held at its owner's raised hand. They spring open as the first drops fall and close again
  when it clears.
*/
import * as THREE from 'three';
import { holdAt, type PersonModel } from './models';

/** Black twice over: most people own a plain one. */
const COLORS = [0x23262e, 0x23262e, 0x2b4a78, 0xa8323a, 0xd8a53a, 0x2f7a68, 0xe8e2d4];
const SHAFT = 0.82, RADIUS = 0.6;

/** The left hand holds it; the right may be carrying something. */
export type UmbrellaOwner = Pick<PersonModel, 'group' | 'palms' | 'take'>;

/** An eight-panel canopy, dipping between the ribs, on a thin shaft with the grip at the origin. */
function umbrellaGeometry() {
  const pos: number[] = [], col: number[] = [];
  const put = (v: THREE.Vector3, c: number) => { pos.push(v.x, v.y, v.z); col.push(c, c, c); };
  const RIBS = 8, SUB = 2, RINGS = 4, n = RIBS * SUB;
  const at = (ring: number, i: number) => {
    const t = ring / RINGS, a = (i / n) * Math.PI * 2, rib = i % SUB === 0;
    // Between ribs the cloth is pulled in and up, more so toward the rim.
    const r = RADIUS * t * (rib ? 1 : 1 - 0.09 * t);
    return new THREE.Vector3(Math.cos(a) * r, SHAFT + 0.2 * (1 - t * t) + (rib ? 0 : 0.035 * t * t), Math.sin(a) * r);
  };
  for (let ring = 0; ring < RINGS; ring++) {
    for (let i = 0; i < n; i++) {
      const a = at(ring, i), b = at(ring, i + 1), c = at(ring + 1, i), d = at(ring + 1, i + 1);
      // Every other panel a shade darker, so the segments read from above.
      const shade = Math.floor(i / SUB) % 2 ? 1 : 0.86;
      for (const v of [a, d, c]) put(v, shade);
      if (ring > 0) for (const v of [a, b, d]) put(v, shade);
    }
  }
  const shaft = new THREE.CylinderGeometry(0.009, 0.009, SHAFT + 0.28, 5, 1, true).translate(0, (SHAFT + 0.28) / 2 - 0.02, 0).toNonIndexed();
  const grip = new THREE.CylinderGeometry(0.018, 0.018, 0.12, 6).toNonIndexed();
  for (const [part, shade] of [[shaft, 0.45], [grip, 0.18]] as const) {
    const p = part.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) put(v.fromBufferAttribute(p, i), shade);
    part.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export function createUmbrellas(scene: THREE.Scene, owners: UmbrellaOwner[]) {
  const mesh = new THREE.InstancedMesh(
    umbrellaGeometry(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }),
    owners.length,
  );
  mesh.castShadow = true;
  mesh.frustumCulled = false; // its bounds move with the crowd
  mesh.userData.dynamic = true;
  mesh.visible = false;
  const c = new THREE.Color();
  owners.forEach((_, i) => mesh.setColorAt(i, c.setHex(COLORS[(i * 5) % COLORS.length])));
  scene.add(mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), lean = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const open = owners.map(() => 0), grip = holdAt(0, 0, 0, [0, 1, 0]);

  return {
    mesh,
    /** Call after the owners' walk animation: it raises the umbrella arm over it. `rain` is 0 to 1. */
    update(dt: number, time: number, rain: number) {
      let any = false, n = 0;
      owners.forEach((o, i) => {
        // Not everyone opens at the first drop.
        const want = rain > 0.15 + ((i * 7) % 10) * 0.06 ? 1 : 0;
        open[i] += (want - open[i]) * Math.min(1, dt * 5);
        if (open[i] < 0.02 || !o.group.visible) return;
        // The hand comes up from the side to just below the shoulder, round the grip.
        const k = open[i];
        grip.set(0.05 + 0.18 * k, 0.9 + 0.38 * k, -0.24 + 0.09 * k);
        grip.thumb.set(1 - k, 0.2 + k, 0).normalize();
        o.take(0, grip);
        o.palms[0].updateWorldMatrix(true, false);
        p.setFromMatrixPosition(o.palms[0].matrixWorld);
        // Leaning over its owner's head and a little into the wind (the rain drifts toward +x), swaying.
        const dx = o.group.position.x - p.x, dz = o.group.position.z - p.z, d = Math.hypot(dx, dz) || 1;
        lean.set((dx / d) * 0.2 - 0.05 + Math.sin(time * 2.3 + i * 2) * 0.03, 1, (dz / d) * 0.2 + Math.sin(time * 1.9 + i) * 0.03).normalize();
        const w = 0.12 + 0.88 * k;
        mesh.setMatrixAt(n, m.compose(p, q.setFromUnitVectors(up, lean), s.set(w, 1, w)));
        mesh.setColorAt(n, c.setHex(COLORS[(i * 5) % COLORS.length]));
        n++;
        any = true;
      });
      mesh.visible = any;
      mesh.count = n;
      if (!any) return;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    },
  };
}
