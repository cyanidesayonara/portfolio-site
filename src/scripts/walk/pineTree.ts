/*
  Mediterranean umbrella stone pine (Pinus pinea / pi pinyoner) for Plaça del President Tarradellas
  and the Montgat coastal wood strip. Uses the shared cypress foliage material (zero extra foliage
  textures or draw calls) and a warm reddish-brown trunk that merges cleanly into each district's bake.
*/
import * as THREE from 'three';
import { M, rod, shadowed } from './models';
import { canopyGeometry, foliageMaterial } from './foliage';
import { rng } from './textures';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Builds a tall umbrella stone pine with a clear high trunk and wide flat-topped Mediterranean crown. */
export function makeStonePine(seed: number, height = 7.4) {
  const r = rng(seed);
  const g = new THREE.Group();
  const bark = M(0x6e4a35, 0.94);

  const forkY = height * (0.58 + r() * 0.08);
  const leanX = (r() - 0.5) * 0.55;
  const leanZ = (r() - 0.5) * 0.55;
  const mid = V(leanX * 0.45, forkY * 0.52, leanZ * 0.45);
  const fork = V(leanX, forkY, leanZ);

  // Smoothly tapered, gently curving reddish-brown trunk with clear head height beneath the boughs.
  const tapered = (a: THREE.Vector3, b: THREE.Vector3, rBot: number, rTop: number) => {
    const dir = b.clone().sub(a), len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len + 0.04, 10), bark);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
    return m;
  };
  g.add(tapered(V(0, -0.06, 0), mid, 0.29, 0.24));
  g.add(tapered(mid, fork, 0.24, 0.20));

  // Broad, flat-topped umbrella canopy profile characteristic of coastal Pinus pinea.
  const crownY = forkY + height * 0.27;
  const crownC = V(leanX * 1.35, crownY, leanZ * 1.35);
  const spread = 3.55 + r() * 0.65;
  const radii = V(spread, 1.35 + r() * 0.28, spread);
  const twigEnds: THREE.Vector3[] = [];

  const limbs = 4 + Math.floor(r() * 2);
  const a0 = r() * Math.PI * 2;
  for (let k = 0; k < limbs; k++) {
    const a = a0 + (k / limbs) * Math.PI * 2 + (r() - 0.5) * 0.42;
    const horiz = 1.65 + r() * 0.55;
    const rise = 1.35 + r() * 0.45;
    const end = V(fork.x + Math.cos(a) * horiz, fork.y + rise, fork.z + Math.sin(a) * horiz);
    g.add(rod(fork, end, 0.135, bark, 8));

    const twigs = 3;
    for (let j = 0; j < twigs; j++) {
      const ta = a + (j - 1) * 0.52 + (r() - 0.5) * 0.25;
      const dist = 0.68 + r() * 0.24;
      const ty = (r() - 0.35) * 0.65;
      const tip = V(
        crownC.x + Math.cos(ta) * radii.x * dist,
        crownC.y + ty * radii.y,
        crownC.z + Math.sin(ta) * radii.z * dist,
      );
      g.add(rod(end, tip, 0.06, bark, 6));
      twigEnds.push(tip);
    }
  }

  // Dense flat umbrella dome across the crown top and outer rim.
  twigEnds.push(crownC.clone().add(V(0, radii.y * 0.65, 0)), crownC.clone());
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + r() * 0.35;
    const rad = 0.45 + r() * 0.42;
    twigEnds.push(V(
      crownC.x + Math.cos(a) * radii.x * rad,
      crownC.y + (0.15 + r() * 0.45) * radii.y,
      crownC.z + Math.sin(a) * radii.z * rad,
    ));
  }

  const canopy = new THREE.Mesh(
    canopyGeometry(rng(seed * 19 + 5), twigEnds, crownC, radii, 10, 2.05),
    foliageMaterial('cypress'),
  );
  canopy.userData.canopy = true;
  g.add(canopy);
  shadowed(g);
  canopy.receiveShadow = false;
  return { group: g, radius: 0.28 };
}
