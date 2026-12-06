/*
  Seafront-town street furniture, landmarks and characters, built from
  the photo reference: cast-iron lanterns on the Rambla, spotlight masts on
  the seafront, square café umbrellas, tamarisks, the pier's legs and
  railings, the distillery chimney, the Tres Xemeneies on the horizon,
  Tofu the cat (from Path of Leash Resistance), and correfoc devils.
*/
import * as THREE from 'three';
import { M, box, cyl, capsule, rod, sphere, shadowed, makeCafeSet, makePerson, type PersonModel } from './models';
import { rng, signTexture, palmTrunkTexture, brickTextures } from './textures';
import { maskToRects } from './letterBlocks';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

let cachedLanternGlassMat: THREE.MeshStandardMaterial | null = null;
let cachedSpotGlassMat: THREE.MeshStandardMaterial | null = null;

/** Classic dark cast-iron lantern post (the Rambla), ~4.6 m. */
export function makeLanternPost() {
  const g = new THREE.Group();
  const ironG = M(0x1f2a24, 0.45, 0.55);
  const base = cyl(0.2, 0.26, 0.6, ironG, 10);
  base.position.y = 0.3;
  g.add(base);
  const col = cyl(0.07, 0.1, 3.6, ironG, 10);
  col.position.y = 2.4;
  g.add(col);
  for (const y of [0.9, 2.0]) {
    const ring = cyl(0.12, 0.12, 0.08, ironG, 10);
    ring.position.y = y;
    g.add(ring);
  }
  const glassMat = cachedLanternGlassMat ?? (cachedLanternGlassMat = new THREE.MeshStandardMaterial({ color: 0xe8ecef, emissive: 0xffd88a, emissiveIntensity: 0.05, roughness: 0.2 }));
  const lantern = cyl(0.22, 0.14, 0.55, glassMat, 6);
  lantern.position.y = 4.5;
  g.add(lantern);
  // Four wrought-iron corner ribs framing the lantern glass.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    g.add(rod(V(Math.cos(a) * 0.15, 4.22, Math.sin(a) * 0.15), V(Math.cos(a) * 0.23, 4.78, Math.sin(a) * 0.23), 0.014, ironG, 4));
  }
  const cap = cyl(0.04, 0.3, 0.22, ironG, 6);
  cap.position.y = 4.88;
  g.add(cap);
  const fin = sphere(0.05, ironG);
  fin.position.y = 5.02;
  g.add(fin);
  shadowed(g);
  return { group: g, glass: glassMat, lightY: 4.4, radius: 0.1 };
}

/** Tall grey mast with a cluster of spotlights (the seafront promenade). */
export function makeSpotMast() {
  const g = new THREE.Group();
  const grey = M(0x9a9a9a, 0.4, 0.6);
  const pole = cyl(0.09, 0.16, 11, grey, 10);
  pole.position.y = 5.5;
  g.add(pole);
  const glassMat = cachedSpotGlassMat ?? (cachedSpotGlassMat = new THREE.MeshStandardMaterial({ color: 0xdfe4e8, emissive: 0xfff0d0, emissiveIntensity: 0.05, roughness: 0.3 }));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    const spot = cyl(0.14, 0.1, 0.32, glassMat, 8);
    spot.position.set(Math.cos(a) * 0.28, 10.9, Math.sin(a) * 0.28);
    spot.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
    g.add(spot);
  }
  shadowed(g);
  return { group: g, glass: glassMat, lightY: 10.6, radius: 0.14 };
}

/** Square cream café umbrella over two tables (Rambla terraces). */
export function makeTerrace() {
  const g = new THREE.Group();
  const cream = M(0xefe8da, 0.85, 0, { side: THREE.DoubleSide });
  const trim = M(0xe3d8c4, 0.88, 0, { side: THREE.DoubleSide });
  const base = cyl(0.26, 0.32, 0.08, M(0x3a3e48, 0.6, 0.4), 8);
  base.position.y = 0.04;
  g.add(base);
  const pole = cyl(0.04, 0.04, 2.55, M(0x8a8f99, 0.4, 0.6), 6);
  pole.position.y = 1.28;
  g.add(pole);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.5, 4, 1, true), cream);
  canopy.rotation.y = Math.PI / 4;
  canopy.position.y = 2.55;
  g.add(canopy);
  // Subtle valance skirt around the square umbrella perimeter.
  const sideLen = 2.1 * Math.SQRT2;
  const half = sideLen / 2;
  for (const [x, z, sx, sz] of [[0, half, sideLen, 0.03], [0, -half, sideLen, 0.03], [half, 0, 0.03, sideLen], [-half, 0, 0.03, sideLen]]) {
    const v = box(sx, 0.14, sz, trim);
    v.position.set(x, 2.24, z);
    g.add(v);
  }
  // Raised upper wind-vent tier and finial.
  const vent = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.22, 4, 1, true), cream);
  vent.rotation.y = Math.PI / 4;
  vent.position.y = 2.82;
  g.add(vent);
  const fin = sphere(0.055, M(0x8a8f99, 0.4, 0.6));
  fin.position.y = 2.95;
  g.add(fin);
  for (const [tx, tz] of [[-0.8, -0.8], [0.8, 0.8]]) {
    const t = makeCafeSet(0xefe8da);
    t.children.slice(-2).forEach((c) => t.remove(c)); // drop its round parasol
    t.position.set(tx, 0, tz);
    g.add(t);
  }
  shadowed(g);
  return g;
}

/** Tamarisk: a shaggy, feathery beach tree. */
export function makeTamarisk(seed: number) {
  const r = rng(seed);
  const g = new THREE.Group();
  const bark = M(0x5e4a3a, 0.95);
  const lean = (r() - 0.5) * 0.6;
  g.add(rod(V(0, 0, 0), V(lean, 1.6, 0.2), 0.14, bark, 7));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + r() * 0.5;
    const tip = V(lean + Math.cos(a) * 1.25, 2.55 + r() * 0.25, 0.2 + Math.sin(a) * 1.25);
    g.add(rod(V(lean, 1.45, 0.2), tip, 0.07, bark, 6));
  }
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const tones = [0x7f9a6a, 0x6d8a5c, 0x8ca678];
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Mesh(crownGeo, M(tones[i % tones.length], 0.95, 0, { flatShading: true }));
    const a = (i / 9) * Math.PI * 2 + r() * 0.25;
    const dist = i === 0 ? 0.2 : 0.95 + r() * 0.35;
    c.scale.set(1.0 + r() * 0.25, 0.65 + r() * 0.18, 1.0 + r() * 0.25);
    c.position.set(lean + Math.cos(a) * dist, (i === 0 ? 3.15 : 2.65) + r() * 0.45, 0.2 + Math.sin(a) * dist);
    g.add(c);
  }
  // Subtle pale-pink Mediterranean tamarisk summer blossom wisps on top puffs.
  const bloomM = M(0xe6bcc4, 0.92, 0, { flatShading: true });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + r() * 0.6;
    const b = new THREE.Mesh(crownGeo, bloomM);
    b.scale.set(0.45, 0.26, 0.45);
    b.position.set(lean + Math.cos(a) * 0.85, 3.25 + r() * 0.3, 0.2 + Math.sin(a) * 0.85);
    g.add(b);
  }
  shadowed(g);
  return { group: g, radius: 0.16 };
}

let cachedPalmTrunkMat: THREE.MeshStandardMaterial | null = null;
function getPalmTrunkMat() {
  if (cachedPalmTrunkMat) return cachedPalmTrunkMat;
  const map = palmTrunkTexture();
  map.repeat.set(1, 2);
  cachedPalmTrunkMat = new THREE.MeshStandardMaterial({ map, roughness: 0.92 });
  return cachedPalmTrunkMat;
}

/** Date palm (Phoenix): slim shaggy trunk, dense arching crown. */
export function makeDatePalm(seed: number, height = 11) {
  const r = rng(seed);
  const g = new THREE.Group();
  const trunkM = getPalmTrunkMat();
  const segs = 8;
  const lean = (r() - 0.5) * 0.12;
  let prev = V(0, 0, 0);
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const p = V(Math.sin(t * 1.3) * lean * height, t * height, Math.cos(t * 0.9) * lean * height * 0.5);
    g.add(rod(prev, p, 0.3 - t * 0.06, trunkM, 7));
    // Shaggy leaf bases.
    if (i % 2 === 0) {
      const knob = sphere(0.36 - t * 0.06, M(0x7a5f42, 1, 0, { flatShading: true }), 7, 5);
      knob.scale.y = 0.5;
      knob.position.copy(p);
      g.add(knob);
    }
    prev = p;
  }
  const crown = new THREE.Group();
  crown.position.copy(prev);
  g.add(crown);
  const frondGeo = (() => {
    const geo = new THREE.PlaneGeometry(3.8, 0.55, 10, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 1.9;
      const y = pos.getY(i);
      pos.setY(i, y * (1 - x / 4.2));
      pos.setZ(i, -Math.pow(x / 3.8, 2) * 1.8);
      pos.setX(i, x);
    }
    geo.computeVertexNormals();
    return geo;
  })();
  const greens = [M(0x3e682c, 0.78, 0, { side: THREE.DoubleSide }), M(0x4f7c37, 0.78, 0, { side: THREE.DoubleSide }), M(0x325824, 0.78, 0, { side: THREE.DoubleSide })];
  const n = 22;
  for (let i = 0; i < n; i++) {
    const f = new THREE.Mesh(frondGeo, greens[i % 3]);
    f.rotation.order = 'YXZ';
    f.rotation.y = (i / n) * Math.PI * 2 + r() * 0.25;
    f.rotation.x = -Math.PI / 2 + (i % 2 ? 0.15 : 0.55) + r() * 0.2;
    crown.add(f);
  }
  shadowed(g);
  return { group: g, crown, radius: 0.3 };
}

let cachedBrickMat: THREE.MeshStandardMaterial | null = null;
function getBrickMat() {
  if (cachedBrickMat) return cachedBrickMat;
  const b = brickTextures();
  b.map.repeat.set(3, 12);
  b.normalMap.repeat.set(3, 12);
  b.roughnessMap.repeat.set(3, 12);
  cachedBrickMat = new THREE.MeshStandardMaterial({
    map: b.map, normalMap: b.normalMap, normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: b.roughnessMap, roughness: 0.92,
  });
  return cachedBrickMat;
}

/** Round brick chimney (the old distillery's). */
export function makeChimney(h = 36) {
  const g = new THREE.Group();
  const brick = getBrickMat();
  const base = box(4, 4, 4, brick);
  base.position.y = 2;
  g.add(base);
  const shaft = cyl(1.0, 1.7, h, brick, 16);
  shaft.position.y = 4 + h / 2;
  g.add(shaft);
  const crown = cyl(1.25, 1.05, 1.0, M(0x6e4636, 0.9), 16);
  crown.position.y = 4 + h + 0.3;
  g.add(crown);
  shadowed(g);
  return g;
}

/** The three white chimneys of the Sant Adrià power station, for the horizon. */
export function makeXemeneies() {
  const g = new THREE.Group();
  const white = M(0xeceae4, 0.8);
  const band = M(0xd8473a, 0.8);
  [-28, 0, 28].forEach((x) => {
    const c = cyl(3.4, 6, 200, white, 14);
    c.position.set(x, 100, 0);
    g.add(c);
    const b = cyl(3.45, 3.45, 6, band, 14);
    b.position.set(x, 196, 0);
    g.add(b);
  });
  const hall = box(110, 34, 40, white);
  hall.position.set(0, 17, 30);
  g.add(hall);
  return g;
}

/** Steel arch over Carrer del Mar with a round blue street sign. */
export function makeArch(width: number, signTex: THREE.Texture) {
  const g = new THREE.Group();
  const steel = M(0x5a6070, 0.4, 0.7);
  for (const s of [-1, 1]) g.add(rod(V((s * width) / 2, 0, 0), V((s * width) / 2, 5.6, 0), 0.06, steel, 8));
  const curve = new THREE.QuadraticBezierCurve3(V(-width / 2, 5.6, 0), V(0, 7.2, 0), V(width / 2, 5.6, 0));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.06, 6), steel));
  const face = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 });
  // The bottom cap (seaward after the rotation below) lays its UVs out rotated 180 degrees
  // relative to the top cap, so give it a half-turned copy of the texture to read upright.
  const back = signTex.clone();
  back.center.set(0.5, 0.5);
  back.rotation = Math.PI;
  back.needsUpdate = true;
  // The clone shares the canvas; redraws (fonts loading) need to reach it too.
  document.fonts?.ready.then(() => { back.needsUpdate = true; }).catch(() => {});
  const faceBack = new THREE.MeshStandardMaterial({ map: back, roughness: 0.5 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 24), [M(0x2a5aa8, 0.5), face, faceBack]);
  // Spin the cap's texture upright, then stand the disc up to face the street.
  disc.rotation.set(Math.PI / 2, Math.PI / 2, 0);
  disc.position.set(0, 6.0, 0);
  g.add(disc);
  shadowed(g);
  return g;
}

/** A line of triangular bunting between two points. */
export function makeBunting(a: THREE.Vector3, b: THREE.Vector3, colors = [0xe5487a, 0xffb020, 0x1fc9b7, 0x8bcb3c, 0xf4f1ea]) {
  const g = new THREE.Group();
  const len = a.distanceTo(b);
  const n = Math.max(2, Math.floor(len / 0.55));
  const flagGeo = new THREE.BufferGeometry();
  flagGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.16, 0, 0, 0.16, 0, 0, 0, -0.32, 0], 3));
  flagGeo.computeVertexNormals();
  const ang = Math.atan2(b.z - a.z, b.x - a.x);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * 0.6;
    const f = new THREE.Mesh(flagGeo, M(colors[i % colors.length], 0.8, 0, { side: THREE.DoubleSide }));
    f.position.copy(p);
    f.rotation.y = -ang;
    g.add(f);
  }
  g.add(rod(a, b, 0.008, M(0x2a2f3d, 0.5), 3));
  return g;
}

/** Yellow-and-black beacon mast for the end of the pier. */
export function makeBeaconMast() {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const s = cyl(0.16, 0.16, 0.6, M(i % 2 ? 0x1b1b1f : 0xf2c230, 0.5), 10);
    s.position.y = 0.3 + i * 0.6;
    g.add(s);
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffb020, emissiveIntensity: 1.2 });
  const lamp = sphere(0.22, mat);
  lamp.position.y = 5.1;
  g.add(lamp);
  shadowed(g);
  return { group: g, lamp: mat };
}

/** Low concrete curb topped with a dark vertical-bar fence (the railway edge). */
export function railFenceGeometry(len: number) {
  const parts: THREE.BufferGeometry[] = [];
  const curb = new THREE.BoxGeometry(len, 0.3, 0.3);
  curb.translate(0, 0.15, 0);
  parts.push(curb);
  for (const y of [0.42, 1.45]) {
    const rail = new THREE.BoxGeometry(len, 0.04, 0.04);
    rail.translate(0, y, 0);
    parts.push(rail);
  }
  for (let x = -len / 2; x <= len / 2; x += 0.14) {
    const bar = new THREE.BoxGeometry(0.02, 1.15, 0.02);
    bar.translate(x, 0.88, 0);
    parts.push(bar);
  }
  return parts;
}

// ---- Tofu ---------------------------------------------------------------------------
/** Tofu (entities/tofu.gd): white, brown tabby cap and saddle, ringed tail, pink harness. */
export function makeTofu() {
  const g = new THREE.Group();
  const base = M(0xf2ede3, 0.8), patch = M(0xa37547, 0.8), stripe = M(0x6b4a2b, 0.8);
  const body = new THREE.Group();
  g.add(body);
  const torso = capsule(0.1, 0.24, base);
  torso.rotation.z = Math.PI / 2;
  torso.position.y = 0.2;
  body.add(torso);
  const saddle = sphere(0.105, patch);
  saddle.scale.set(1.5, 0.6, 0.95);
  saddle.position.set(-0.02, 0.27, 0);
  body.add(saddle);
  for (let i = 0; i < 3; i++) {
    const s = box(0.03, 0.02, 0.2, stripe);
    s.position.set(-0.08 + i * 0.07, 0.31, 0);
    body.add(s);
  }
  const harness = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.016, 6, 16), M(0xed6b9e, 0.5));
  harness.rotation.y = Math.PI / 2;
  harness.position.set(0.08, 0.21, 0);
  body.add(harness);
  const head = new THREE.Group();
  head.position.set(0.22, 0.31, 0);
  body.add(head);
  const skull = sphere(0.095, base);
  head.add(skull);
  const cap = sphere(0.097, patch);
  cap.scale.set(0.9, 0.55, 1);
  cap.position.set(-0.01, 0.04, 0);
  head.add(cap);
  const muzzle = sphere(0.045, M(0xfcfaf3, 0.8));
  muzzle.position.set(0.08, -0.025, 0);
  head.add(muzzle);
  const nose = sphere(0.012, M(0xe58a9a, 0.5));
  nose.position.set(0.12, -0.005, 0);
  head.add(nose);
  for (const s of [-1, 1]) {
    const ear = cyl(0, 0.045, 0.08, patch, 4);
    ear.position.set(0, 0.1, s * 0.055);
    head.add(ear);
    const eye = sphere(0.016, M(0xb8e04c, 0.25));
    eye.position.set(0.075, 0.025, s * 0.04);
    head.add(eye);
  }
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[0.12, -0.05], [0.12, 0.05], [-0.12, -0.05], [-0.12, 0.05]]) {
    const p = new THREE.Group();
    p.position.set(x, 0.17, z);
    const l = capsule(0.026, 0.1, base);
    l.position.y = -0.09;
    p.add(l);
    body.add(p);
    legs.push(p);
  }
  // Ringed tail, curling up.
  const tail = new THREE.Group();
  tail.position.set(-0.2, 0.24, 0);
  let parent: THREE.Object3D = tail;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    seg.position.x = i === 0 ? 0 : -0.06;
    seg.rotation.z = i === 0 ? 0.9 : 0.22;
    const m = capsule(0.022, 0.04, i % 2 ? stripe : patch);
    m.rotation.z = Math.PI / 2;
    m.position.x = -0.03;
    seg.add(m);
    parent.add(seg);
    parent = seg;
  }
  body.add(tail);
  shadowed(g);
  const animate = (t: number, speed: number, alert: boolean) => {
    const gait = t * (6 + speed * 3);
    legs.forEach((l, i) => { l.rotation.z = speed > 0.1 ? Math.sin(gait + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.7 : 0; });
    tail.rotation.y = Math.sin(t * (speed > 0.1 ? 10 : 3)) * 0.4;
    tail.rotation.z = alert ? 0.5 : 0;
    body.position.y = alert && speed < 0.1 ? 0.02 + Math.abs(Math.sin(t * 2)) * 0.01 : 0;
    head.rotation.y = Math.sin(t * 0.8) * 0.3;
  };
  return { group: g, animate };
}

// ---- Correfoc -------------------------------------------------------------------------
/** A correfoc devil: dark costume, horns, and a sparkling fire fork. */
export function makeDevil(): { person: PersonModel; spark: THREE.Object3D } {
  const person = makePerson({ top: 0x2a1a1a, trousers: 0x2a1a1a, hair: 0x1a1010, hairStyle: 'short', prop: 'none' });
  for (const s of [-1, 1]) {
    const horn = cyl(0, 0.045, 0.18, M(0xd8473a, 0.5), 6);
    horn.position.set(0.02, 0.22, s * 0.07);
    horn.rotation.x = s * -0.4;
    person.head.add(horn);
  }
  const fork = new THREE.Group();
  fork.add(rod(V(0, 0, 0), V(0, 1.4, 0), 0.02, M(0x2a2f3d, 0.5)));
  const spark = new THREE.Object3D();
  spark.position.y = 1.45;
  fork.add(spark);
  fork.position.set(0, -0.25, 0);
  fork.rotation.z = -0.4;
  (person.arms[1].getObjectByName('fore') as THREE.Group).add(fork);
  return { person, spark };
}

/**
 * A fingerpost: a steel pole with arrow-tipped arms. Each arm points along
 * `angle` (world radians, atan2(dz, dx)) and reads correctly from both sides:
 * BoxGeometry already lays out the back (-z) face's UVs left to right for a
 * viewer behind the board, so both faces share one unflipped texture.
 */
export function makeFingerpost(arms: { title: string; sub?: string; color: string; angle: number }[]) {
  const g = new THREE.Group();
  const steel = M(0x2a2f3d, 0.5, 0.4);
  const h = 2.3 + arms.length * 0.42;
  g.add(rod(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h, 0), 0.05, steel, 8));
  const cap = sphere(0.08, steel);
  cap.position.y = h;
  g.add(cap);
  arms.forEach((a, i) => {
    const len = 1.9, tall = 0.36;
    const front = signTexture(a.title, a.sub ?? '', a.color, { aspect: len / tall });
    const mf = new THREE.MeshStandardMaterial({ map: front, roughness: 0.6 });
    const arm = new THREE.Group();
    // One material for the whole board keeps it to a single draw call and lets bakeStatic merge it.
    // Pin the thin edge faces (px, nx, py, ny = vertices 0..15) to one cream texel just inside
    // the accent border (canvas y of about 14 px), matching the old plain cream edges.
    const geo = new THREE.BoxGeometry(len, tall, 0.05);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let v = 0; v < 16; v++) uv.setXY(v, 0.5, 0.91);
    geo.clearGroups();
    const board = new THREE.Mesh(geo, mf);
    board.position.x = 0.1 + len / 2;
    arm.add(board);
    const tipShape = new THREE.Shape();
    tipShape.moveTo(0, -tall / 2); tipShape.lineTo(0.28, 0); tipShape.lineTo(0, tall / 2); tipShape.closePath();
    const tip = new THREE.Mesh(new THREE.ExtrudeGeometry(tipShape, { depth: 0.05, bevelEnabled: false }), M(new THREE.Color(a.color).getHex(), 0.5));
    tip.position.set(0.1 + len, 0, -0.025);
    arm.add(tip);
    arm.position.y = h - 0.3 - i * 0.42;
    arm.rotation.y = -a.angle;
    g.add(arm);
  });
  shadowed(g);
  return g;
}

/** Tapered terracotta planter pot with green foliage and seasonal blossoms. */
export function makePlanterPot(flowerColor = 0xe5487a) {
  const g = new THREE.Group();
  const terra = M(0xc86b42, 0.85);
  const rimM = M(0xd6784c, 0.85);
  const soilM = M(0x3a2a1d, 0.95);
  const pot = cyl(0.28, 0.2, 0.44, terra, 12);
  pot.position.y = 0.22;
  g.add(pot);
  const rim = cyl(0.31, 0.29, 0.07, rimM, 12);
  rim.position.y = 0.43;
  g.add(rim);
  const soil = cyl(0.26, 0.26, 0.04, soilM, 12);
  soil.position.y = 0.44;
  g.add(soil);

  const bushGeo = new THREE.IcosahedronGeometry(0.18, 1);
  const leafA = M(0x4d7d3c, 0.92);
  const leafB = M(0x5e9148, 0.92);
  const bushOffsets: [number, number, number, number][] = [
    [0, 0.58, 0, 1.1],
    [-0.12, 0.53, 0.09, 0.8],
    [0.13, 0.54, 0.06, 0.82],
    [0.02, 0.55, -0.12, 0.8],
  ];
  bushOffsets.forEach(([x, y, z, s], i) => {
    const b = new THREE.Mesh(bushGeo, i % 2 ? leafA : leafB);
    b.scale.setScalar(s);
    b.position.set(x, y, z);
    g.add(b);
  });

  const bloomM = M(flowerColor, 0.65);
  const blooms: [number, number, number][] = [
    [0, 0.75, 0.04],
    [-0.14, 0.66, 0.14],
    [0.14, 0.67, 0.12],
    [-0.08, 0.67, -0.13],
    [0.11, 0.65, -0.1],
  ];
  for (const [bx, by, bz] of blooms) {
    const f = sphere(0.055, bloomM);
    f.position.set(bx, by, bz);
    g.add(f);
  }
  shadowed(g);
  return g;
}

/** Lightweight riderless bicycle for boardwalk/promenade racks. */
export function makeParkedBike(frameColor = 0xe5302a) {
  const g = new THREE.Group();
  const tireM = M(0x1f2228, 0.85);
  const metalM = M(0xb8bec8, 0.35, 0.7);
  const frameM = M(frameColor, 0.45, 0.25);
  const trimM = M(0x2a2320, 0.8);
  const tireGeo = new THREE.TorusGeometry(0.32, 0.035, 6, 16);

  for (const wx of [-0.54, 0.54]) {
    const tire = new THREE.Mesh(tireGeo, tireM);
    tire.position.set(wx, 0.35, 0);
    g.add(tire);
    const hub = cyl(0.04, 0.04, 0.06, metalM, 8);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(wx, 0.35, 0);
    g.add(hub);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.012, 4, 14), metalM);
    rim.position.set(wx, 0.35, 0);
    g.add(rim);
  }

  const bb = V(-0.08, 0.36, 0);
  const seatTop = V(-0.22, 0.78, 0);
  const headTop = V(0.32, 0.78, 0);
  const rearAxle = V(-0.54, 0.35, 0);
  const frontAxle = V(0.54, 0.35, 0);

  g.add(rod(bb, seatTop, 0.025, frameM, 6));
  g.add(rod(bb, headTop, 0.025, frameM, 6));
  g.add(rod(seatTop, headTop, 0.022, frameM, 6));
  g.add(rod(bb, rearAxle, 0.018, frameM, 6));
  g.add(rod(seatTop, rearAxle, 0.016, frameM, 6));
  g.add(rod(headTop, frontAxle, 0.02, frameM, 6));

  const saddle = box(0.2, 0.05, 0.1, trimM);
  saddle.position.set(-0.24, 0.82, 0);
  g.add(saddle);

  const barStem = rod(headTop, V(0.3, 0.92, 0), 0.018, metalM, 6);
  g.add(barStem);
  const bar = rod(V(0.3, 0.92, -0.22), V(0.3, 0.92, 0.22), 0.016, metalM, 6);
  g.add(bar);
  g.add(rod(bb, V(-0.12, 0.03, 0.16), 0.012, metalM, 5));

  shadowed(g);
  return g;
}

/** Mediterranean laundry line with colorful garments hanging across an upper street gap. */
export function makeLaundryLine(a: THREE.Vector3, b: THREE.Vector3, seed = 1) {
  const g = new THREE.Group();
  const r = rng(seed);
  const len = a.distanceTo(b);
  const n = Math.max(4, Math.floor(len / 0.85));
  const ang = Math.atan2(b.z - a.z, b.x - a.x);
  const cols = [0xf4f1ea, 0x3d73c7, 0xe5487a, 0xffb020, 0x1fc9b7, 0x8bcb3c, 0xd9705a];
  g.add(rod(a, b, 0.01, M(0x4a4a52, 0.7), 4));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * 0.42;
    const gw = 0.34 + r() * 0.22;
    const gh = 0.46 + r() * 0.26;
    const cloth = box(gw, gh, 0.03, M(cols[(i + seed) % cols.length], 0.88));
    cloth.position.set(p.x, p.y - gh / 2, p.z);
    cloth.rotation.y = -ang + (r() - 0.5) * 0.14;
    cloth.rotation.x = (r() - 0.5) * 0.1;
    g.add(cloth);
  }
  return g;
}

/**
 * Solid 3D lettering, like the big "Port Badalona" letters at the port: the text is drawn on a
 * canvas, thresholded, covered with rectangles (letterBlocks.ts) and extruded into one merged
 * mesh. Lines are left-aligned with the given per-line indent (in letter heights). The mesh faces
 * +z, reads along +x, is centered on x = 0 and stands on y = 0.
 */
export function makeLetterSign(lines: { text: string; indent?: number }[], opts: { color: number; height: number; depth: number; font?: string }) {
  const px = 72;
  const font = opts.font ?? `800 ${px}px "Bricolage Grotesque Variable", "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif`;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const lineH = Math.round(px * 1.02);
  const pad = 4;
  const widths = lines.map((l) => probe.measureText(l.text).width + (l.indent ?? 0) * px);
  const w = Math.ceil(Math.max(...widths)) + pad * 2;
  const h = lineH * lines.length + pad * 2;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  g.font = font;
  g.fillStyle = '#000';
  g.textBaseline = 'alphabetic';
  lines.forEach((l, i) => g.fillText(l.text, pad + (l.indent ?? 0) * px, pad + lineH * (i + 1) - px * 0.24));
  const data = g.getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h);
  let minY = h, maxY = 0;
  for (let i = 0; i < w * h; i++) {
    if (data[i * 4 + 3] > 110) {
      mask[i] = 1;
      const y = Math.floor(i / w);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const s = opts.height / px; // metres per pixel: a line's em is one letter height
  const parts: THREE.BufferGeometry[] = [];
  for (const r of maskToRects(mask, w, h)) {
    const b = new THREE.BoxGeometry((r.x1 - r.x0) * s, (r.y1 - r.y0) * s, opts.depth);
    b.translate(((r.x0 + r.x1) / 2 - w / 2) * s, (maxY + 1 - (r.y0 + r.y1) / 2) * s, 0);
    parts.push(b.toNonIndexed());
    b.dispose();
  }
  let n = 0;
  for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array as Float32Array, o * 3);
    nor.set(p.attributes.normal.array as Float32Array, o * 3);
    o += p.attributes.position.count;
    p.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, M(opts.color, 0.45, 0.05));
  mesh.castShadow = true;
  return { mesh, width: w * s, height: (maxY + 1 - minY) * s };
}

/** A small palm in a round white planter, like the rows on the square by the port. */
export function makePottedPalm(seed: number) {
  const r = rng(seed);
  const g = new THREE.Group();
  const pot = cyl(0.62, 0.5, 0.78, M(0xf3f1ec, 0.6), 16);
  pot.position.y = 0.39;
  g.add(pot);
  const soil = cyl(0.56, 0.56, 0.04, M(0x4a3a2a, 0.95), 14);
  soil.position.y = 0.77;
  g.add(soil);
  const trunkM = getPalmTrunkMat();
  const hgt = 2.6 + r() * 0.9;
  const lean = (r() - 0.5) * 0.25;
  let prev = V(0, 0.75, 0);
  for (let i = 1; i <= 4; i++) {
    const t = i / 4;
    const p = V(Math.sin(t * 1.3) * lean, 0.75 + t * hgt, 0);
    g.add(rod(prev, p, 0.17 - t * 0.05, trunkM, 7));
    prev = p;
  }
  const crown = sphere(0.2, M(0x6b6a3a, 0.9), 8, 6);
  crown.position.copy(prev);
  g.add(crown);
  const leaves = [M(0x4f7c37, 0.82), M(0x3e682c, 0.82), M(0x325824, 0.82)];
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.3;
    const leafM = leaves[i % leaves.length];
    const frond = new THREE.Group();
    frond.position.copy(prev);
    frond.rotation.y = a;
    const inner = box(0.95, 0.03, 0.32, leafM);
    inner.position.set(0.45, 0.08, 0);
    inner.rotation.z = 0.28;
    frond.add(inner);
    const outer = box(0.85, 0.03, 0.26, leafM);
    outer.position.set(1.25, -0.08, 0);
    outer.rotation.z = -0.45;
    frond.add(outer);
    g.add(frond);
  }
  shadowed(g);
  return g;
}

/** A small timber beach bar on the sand: a hut with a sloped roof, a counter, stools and its sign. */
export function makeBeachBar(title: string, accent: number) {
  const g = new THREE.Group();
  const wood = M(0xb08a5e, 0.9), dark = M(0x6e5136, 0.9), roofM = M(0xd9c7a0, 0.95);
  const hut = box(3.4, 2.3, 2.2, wood);
  hut.position.set(0, 1.15, 0.3);
  g.add(hut);
  const roof = box(4.4, 0.16, 3.4, roofM);
  roof.position.set(0, 2.55, 0.0);
  roof.rotation.x = 0.12;
  g.add(roof);
  for (const [x, z] of [[-2, -1.4], [2, -1.4]]) g.add(rod(V(x, 0, z), V(x, 2.45, z), 0.06, dark, 6));
  const counter = box(3.6, 1.05, 0.45, dark);
  counter.position.set(0, 0.52, -0.95);
  g.add(counter);
  const top = box(3.8, 0.06, 0.6, M(accent, 0.6));
  top.position.set(0, 1.08, -0.95);
  g.add(top);
  for (let i = 0; i < 3; i++) {
    const sx = -1.2 + i * 1.2;
    const seat = cyl(0.16, 0.16, 0.05, M(accent, 0.6), 10);
    seat.position.set(sx, 0.72, -1.55);
    g.add(seat);
    g.add(rod(V(sx, 0, -1.55), V(sx, 0.7, -1.55), 0.025, dark, 5));
  }
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.55, 0.06),
    new THREE.MeshStandardMaterial({ map: signTexture(title, 'Platja', '#' + accent.toString(16).padStart(6, '0'), { aspect: 3.2 / 0.55 }), roughness: 0.6 }),
  );
  sign.position.set(0, 2.15, -0.84);
  g.add(sign);
  // The back faces the promenade, so it gets a working side: board battens, a service door,
  // a shuttered hatch, crates stacked against one end wall and beer kegs at the other. Everything
  // stays inside x +-2.1, z <= 1.6, the smallest of the bars' colliders.
  const BZ = 1.4;
  const accentM = M(accent, 0.7), steel = M(0x9aa3ab, 0.45);
  for (let x = -1.5; x <= 1.51; x += 0.5) {
    if (Math.abs(x - 0.8) < 0.5) continue; // the door
    const batten = box(0.06, 2.2, 0.04, dark);
    batten.position.set(x, 1.12, BZ + 0.02);
    g.add(batten);
  }
  const doorFrame = box(1.0, 2.0, 0.05, dark);
  doorFrame.position.set(0.8, 1.0, BZ + 0.02);
  g.add(doorFrame);
  const door = box(0.84, 1.9, 0.05, accentM);
  door.position.set(0.8, 0.97, BZ + 0.04);
  g.add(door);
  const handle = box(0.04, 0.16, 0.05, steel);
  handle.position.set(0.48, 0.95, BZ + 0.09);
  g.add(handle);
  const hatch = box(1.1, 0.72, 0.05, dark);
  hatch.position.set(-0.75, 1.5, BZ + 0.03);
  g.add(hatch);
  for (const sx of [-1.02, -0.48]) {
    const shutter = box(0.5, 0.62, 0.04, accentM);
    shutter.position.set(sx, 1.5, BZ + 0.07);
    g.add(shutter);
  }
  const crateM = M(0x8a6a42, 0.9);
  for (const [cz, cy] of [[0.65, 0.18], [1.15, 0.18], [0.9, 0.53]] as const) {
    const crate = box(0.38, 0.34, 0.46, crateM);
    crate.position.set(1.9, cy, cz);
    g.add(crate);
  }
  for (const kz of [0.75, 1.2]) {
    const keg = cyl(0.17, 0.17, 0.55, steel, 12);
    keg.position.set(-1.9, 0.28, kz);
    g.add(keg);
  }
  shadowed(g);
  return g;
}
