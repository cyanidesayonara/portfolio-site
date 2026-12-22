/*
  The marble legionary outside the Museu on Dalt de la Vila: a weathered statue (muscle cuirass,
  crested helmet, curved shield, pilum) with a mosaic roundel in the chest, standing on a mosaic
  medallion. Once the hill's boss; now an exhibit the school trip gathers around (schoolTrip.ts).
*/
import { addBody } from './solid';
import * as THREE from 'three';
import { M, box, cyl, sphere, rod, shadowed } from './models';
import { bakeStatic } from './bake';

export const PLINTH_H = 0.24;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The mosaic roundel on its travertine disk that the statue stands on. */
export function buildMedallion() {
  const g = new THREE.Group();
  const travertine = M(0xd6cbb4, 0.85);
  const terracotta = M(0xb85232, 0.78);
  const cobalt = M(0x2d4b7a, 0.78);
  const gold = M(0xd6a642, 0.45, 0.55);

  const disk = cyl(2.25, 2.4, PLINTH_H, travertine, 18);
  disk.position.y = PLINTH_H / 2;
  g.add(disk);

  const ring = cyl(1.78, 1.82, 0.04, terracotta, 16);
  ring.position.y = PLINTH_H + 0.02;
  g.add(ring);

  const centerTile = cyl(1.05, 1.05, 0.05, cobalt, 12);
  centerTile.position.y = PLINTH_H + 0.03;
  g.add(centerTile);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tess = box(0.26, 0.06, 0.26, i % 2 === 0 ? gold : terracotta);
    tess.position.set(Math.cos(a) * 1.45, PLINTH_H + 0.04, Math.sin(a) * 1.45);
    tess.rotation.y = a;
    g.add(tess);
  }

  shadowed(g);
  bakeStatic(g, 0, false);
  return g;
}

/** The statue itself; its parts stay separate groups so it could be posed. */
export function buildLegionary() {
  // A weathered marble legionary statue: a muscle cuirass with a leather-strip skirt
  // and a belt, a cape, a crested helmet over a carved face, a curved shield and a pilum, with a
  // mosaic roundel set flush into the chest.
  const root = new THREE.Group();
  const marble = M(0xd9d1bf, 0.82);
  const marbleShade = M(0xc4baa4, 0.86);
  const terracotta = M(0xa8543a, 0.8);
  const cobalt = M(0x2c4b7a, 0.68);
  const bronze = M(0xa9853f, 0.45, 0.55);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffd25a,
    emissive: 0xffa020,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.2,
  });

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 1.05;
  root.add(torsoPivot);

  const torsoMesh = new THREE.Group();
  // Muscle cuirass: a lathe from waist to shoulders, flattened front to back.
  const cuirass = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.0, -0.22), new THREE.Vector2(0.36, -0.22), new THREE.Vector2(0.33, 0.0), new THREE.Vector2(0.38, 0.3),
    new THREE.Vector2(0.46, 0.62), new THREE.Vector2(0.4, 0.82), new THREE.Vector2(0.18, 0.9), new THREE.Vector2(0.0, 0.9),
  ], 16), marble);
  cuirass.scale.set(1, 1, 0.68);
  torsoMesh.add(cuirass);
  // Belt, and the skirt of hanging strips (pteruges) around the hips.
  const belt = cyl(0.37, 0.37, 0.1, bronze, 16);
  belt.scale.z = 0.7;
  belt.position.y = -0.2;
  torsoMesh.add(belt);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const strip = box(0.12, 0.42, 0.03, i % 2 ? marbleShade : terracotta);
    strip.position.set(Math.sin(a) * 0.38, -0.44, Math.cos(a) * 0.27);
    strip.rotation.y = a;
    torsoMesh.add(strip);
  }
  // Shoulder guards and the cape hanging down the back.
  for (const s of [-1, 1]) {
    const pld = sphere(0.2, marbleShade, 10, 6);
    pld.scale.set(1.2, 0.7, 1);
    pld.position.set(s * 0.5, 0.78, 0);
    torsoMesh.add(pld);
  }
  const cape = box(0.86, 1.3, 0.06, terracotta);
  cape.position.set(0, 0.15, -0.34);
  cape.rotation.x = -0.12;
  torsoMesh.add(cape);
  // Neck and the carved face: brow, nose and chin under the helmet.
  const neck = cyl(0.13, 0.16, 0.2, marble, 10);
  neck.position.y = 0.98;
  torsoMesh.add(neck);
  const head = sphere(0.22, marble, 14, 10);
  head.scale.set(0.95, 1.12, 1);
  head.position.y = 1.24;
  torsoMesh.add(head);
  const nose = box(0.05, 0.11, 0.07, marble);
  nose.position.set(0, 1.22, 0.22);
  torsoMesh.add(nose);
  const brow = box(0.3, 0.04, 0.06, marbleShade);
  brow.position.set(0, 1.3, 0.19);
  torsoMesh.add(brow);
  // Galea: a dome, cheek guards, a flared neck guard and an arched crest.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), bronze);
  dome.position.y = 1.3;
  torsoMesh.add(dome);
  for (const s of [-1, 1]) {
    const cheek = box(0.04, 0.2, 0.14, bronze);
    cheek.position.set(s * 0.22, 1.18, 0.08);
    torsoMesh.add(cheek);
  }
  const neckGuard = box(0.44, 0.04, 0.16, bronze);
  neckGuard.position.set(0, 1.27, -0.24);
  neckGuard.rotation.x = 0.4;
  torsoMesh.add(neckGuard);
  const crest = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 6, 14, Math.PI), terracotta);
  crest.rotation.y = Math.PI / 2;
  crest.position.y = 1.32;
  crest.scale.set(1, 1, 0.6);
  torsoMesh.add(crest);
  // The roundel's tesserae ring, flush on the chest.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const t = box(0.07, 0.07, 0.03, i % 2 ? cobalt : terracotta);
    t.position.set(Math.cos(a) * 0.27, 0.42 + Math.sin(a) * 0.27, 0.31);
    torsoMesh.add(t);
  }
  shadowed(torsoMesh);
  bakeStatic(torsoMesh, 0, false);
  torsoPivot.add(torsoMesh);

  // The weak point: a mosaic roundel set into the chest.
  const core = cyl(0.2, 0.2, 0.04, coreMat, 16);
  core.rotation.x = Math.PI / 2;
  core.position.set(0, 0.42, 0.31);
  core.userData.dynamic = true;
  torsoPivot.add(core);

  // Left arm: upper arm and forearm holding a curved scutum with a bronze boss.
  const shieldArm = new THREE.Group();
  shieldArm.position.set(-0.56, 0.7, 0.04);
  shieldArm.add(rod(V(0, 0, 0), V(-0.08, -0.42, 0.06), 0.1, marble, 8));
  shieldArm.add(rod(V(-0.08, -0.42, 0.06), V(-0.1, -0.58, 0.36), 0.085, marble, 8));
  // A curved panel (an open cylinder segment), painted on both sides.
  const scutum = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.25, 12, 1, true, -0.42, 0.84), M(0x2c4b7a, 0.68, 0, { side: THREE.DoubleSide }));
  scutum.position.set(-0.2, -0.45, -0.72);
  shieldArm.add(scutum);
  const boss = sphere(0.13, bronze, 10, 6);
  boss.position.set(-0.2, -0.45, 0.4);
  shieldArm.add(boss);
  for (let i = 0; i < 6; i++) {
    const t = box(0.1, 0.1, 0.03, i % 2 ? terracotta : bronze);
    t.position.set(-0.2 + (i % 3 - 1) * 0.22, -0.2 - Math.floor(i / 3) * 0.5, 0.39);
    shieldArm.add(t);
  }
  shadowed(shieldArm);
  bakeStatic(shieldArm, 0, false);
  torsoPivot.add(shieldArm);

  // Right arm: upper arm and forearm with a pilum held point-forward.
  const spearArm = new THREE.Group();
  spearArm.position.set(0.56, 0.7, 0.04);
  spearArm.add(rod(V(0, 0, 0), V(0.08, -0.42, 0.06), 0.1, marble, 8));
  spearArm.add(rod(V(0.08, -0.42, 0.06), V(0.12, -0.5, 0.36), 0.085, marble, 8));
  const hand = sphere(0.08, marble, 8, 6);
  hand.position.set(0.12, -0.5, 0.4);
  spearArm.add(hand);
  spearArm.add(rod(V(0.12, -0.62, -0.5), V(0.12, -0.36, 1.1), 0.035, M(0x7a5c3a, 0.8), 6));
  spearArm.add(rod(V(0.12, -0.36, 1.1), V(0.12, -0.3, 1.5), 0.02, M(0x8a8f96, 0.4, 0.7), 6));
  shadowed(spearArm);
  bakeStatic(spearArm, 0, false);
  torsoPivot.add(spearArm);

  // Legs: tapered thigh and shin with bronze greaves and strapped sandals.
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.2, 1.0, 0);
    leg.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.5, 10), marble).translateY(-0.25));
    leg.add(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.085, 0.45, 10), bronze).translateY(-0.66));
    const sandal = box(0.18, 0.08, 0.34, M(0x6e5136, 0.85));
    sandal.position.set(0, -0.92, 0.07);
    leg.add(sandal);
    for (const zz of [-0.04, 0.12]) {
      const strap = box(0.2, 0.03, 0.04, M(0x6e5136, 0.85));
      strap.position.set(0, -0.86, zz);
      leg.add(strap);
    }
    shadowed(leg);
    bakeStatic(leg, 0, false);
    root.add(leg);
    legs.push(leg);
  }

  root.scale.setScalar(1.22);
  addBody(root, { x0: 0, x1: 0, r: 0.45, top: 2.4 });
  return { root, torsoPivot, shieldArm, spearArm, legs, coreMat };
}
