/*
  The tram's line down the middle of Avinguda del Marquès de Mont-roig and its stop beside the roundabout: grass
  round the rails, a platform with a shelter and a ticket machine, the buffer stop and the overhead
  wire. Positions: tramGeom.ts, in the avenue's local frame; the tram itself is in gorgLife.ts.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, makeBench } from './models';
import { makeShrub } from './foliage';
import { signTexture } from './textures';
import { lawnMat } from './gorgPark';
import type { BoxCollider } from './level';
import { TRAM, TRAM_CROSSING, TRAM_MASTS, TRAM_PLATFORM, TRAM_SHELTER, TRAM_STRIP, TRAM_TOTEM } from './tramGeom';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The tram stop's shelter, facing +z: a glass back and end, a timber soffit with a strip light, a bench's room inside. */
function makeShelter(W: number, D: number, lamp: THREE.Material) {
  const g = new THREE.Group(), put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const steel = M(0x2f3a40, 0.45, 0.45), teal = M(0x1b9c8c, 0.45, 0.1), wood = M(0xa87c50, 0.8), pale = M(0xe9e4d8, 0.8), poster = M(0xe8a02c, 0.6);
  const n = 5, zb = -D / 2 + 0.15;
  for (let i = 0; i <= n; i++) {
    const x = -W / 2 + 0.15 + (i / n) * (W - 0.3);
    put(box(0.09, 2.75, 0.12, steel), x, 1.45, zb);
    g.add(rod(V(x, 2.6, zb), V(x, 2.86, D / 2 + 0.2), 0.04, steel, 6));
  }
  for (const y of [0.3, 1.1, 2.5]) put(box(W - 0.3, 0.06, 0.08, steel), 0, y, zb);
  const glass = put(new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 2.15, 0.03), new THREE.MeshStandardMaterial({ color: 0xbfdcd8, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.28 })), 0, 1.4, zb);
  // Frosted dots at eye height keep birds and people from walking into it.
  for (let i = 0; i < 44; i++) put(box(0.07, 0.07, 0.036, pale), -W / 2 + 0.4 + (i / 43) * (W - 0.8), 1.62, zb);
  // Roof: a slab tilted back, teal edge, timber below.
  const roof = new THREE.Group();
  const lay = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); roof.add(o); };
  lay(box(W + 0.5, 0.08, D + 0.9, pale), 0, 0.08, 0); lay(box(W + 0.4, 0.05, D + 0.8, wood), 0, 0.015, 0);
  for (const s of [-1, 1]) { lay(box(W + 0.56, 0.2, 0.06, teal), 0, 0.06, s * (D / 2 + 0.46)); lay(box(0.06, 0.2, D + 0.94, teal), s * (W / 2 + 0.26), 0.06, 0); }
  lay(box(W - 1, 0.03, 0.12, lamp as THREE.MeshStandardMaterial), 0, -0.02, 0.25);
  roof.position.set(0, 2.88, 0.2); roof.rotation.x = -0.09; g.add(roof);
  // The map and timetable at one end, a poster at the other.
  put(box(1.3, 1.5, 0.08, steel), -W / 2 + 1.1, 1.65, zb + 0.08); put(box(1.18, 1.38, 0.02, pale), -W / 2 + 1.1, 1.65, zb + 0.13);
  g.add(rod(V(-W / 2 + 0.65, 1.95, zb + 0.145), V(-W / 2 + 1.55, 1.95, zb + 0.145), 0.018, teal, 5));
  for (let i = 0; i < 6; i++) put(cyl(0.035, 0.035, 0.02, i ? pale : poster, 10), -W / 2 + 0.65 + i * 0.18, 1.95, zb + 0.16).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) put(box(0.9, 0.018, 0.006, steel), -W / 2 + 1.1, 1.7 - i * 0.08, zb + 0.144);
  put(box(1.15, 1.6, 0.1, steel), W / 2 - 1.0, 1.6, zb + 0.08); put(box(1.02, 1.46, 0.02, poster), W / 2 - 1.0, 1.6, zb + 0.14);
  put(cyl(0.3, 0.3, 0.012, pale, 24), W / 2 - 1.0, 1.85, zb + 0.152).rotation.x = Math.PI / 2; put(box(0.7, 0.1, 0.012, teal), W / 2 - 1.0, 1.25, zb + 0.152);
  shadowed(g, true, true);
  glass.castShadow = false;
  return g;
}

function makeTicketMachine() {
  const g = new THREE.Group(), put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const teal = M(0x1b9c8c, 0.45, 0.1), dark = M(0x232a33, 0.4, 0.2), pale = M(0xe9e4d8, 0.7);
  put(box(0.72, 1.75, 0.5, teal), 0, 0.875, 0); put(box(0.78, 0.08, 0.58, dark), 0, 1.79, 0); put(box(0.74, 0.12, 0.52, dark), 0, 0.06, 0);
  put(box(0.5, 0.36, 0.03, dark), 0, 1.35, 0.25).rotation.x = -0.12;
  put(box(0.42, 0.28, 0.02, M(0x8fd0e8, 0.3, 0, { emissive: 0x4fa8c8, emissiveIntensity: 0.4 })), 0, 1.355, 0.268).rotation.x = -0.12;
  for (let i = 0; i < 6; i++) put(box(0.05, 0.04, 0.02, pale), -0.1 + (i % 3) * 0.07, 1.06 - Math.floor(i / 3) * 0.06, 0.26);
  put(box(0.14, 0.03, 0.02, dark), 0.2, 1.05, 0.255); put(box(0.4, 0.16, 0.03, dark), 0, 0.62, 0.25); put(box(0.4, 0.1, 0.02, pale), 0, 1.65, 0.252);
  return shadowed(g, true, true);
}

export interface TramKit {
  Y: number;
  root: THREE.Object3D;
  /** From Ronda's local frame to that of `root`. */
  dx: number;
  dz: number;
  ground: (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number) => THREE.Mesh;
  pave: THREE.Material;
  tile: number;
}

/** The strip from x0 to x1 (local): grass, rails, curbs, shrubs, and the wire from pole to pole. */
export function layTramway(k: TramKit, x0: number, x1: number) {
  const { Y, dx, dz } = k, T = TRAM_STRIP, C = TRAM_CROSSING, g = new THREE.Group();
  g.name = 'tramway';
  g.position.set(dx, Y, dz);
  k.root.add(g);
  const flat = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); o.castShadow = false; o.receiveShadow = true; g.add(o); return o; };
  const stone = M(0xd0c8b8, 0.88), metal = M(0x8f96a0, 0.35, 0.8), band = M(0xb3ada0, 0.92), steel = M(0x2f3a40, 0.45, 0.45);
  const a = Math.max(x0, T.x0), b = Math.min(x1, T.x1);
  // Paving all along, showing where people cross and at the end of the line.
  k.root.add(k.ground(a + dx, b + dx, T.z0 + dz, T.z1 + dz, Y + 0.004, k.pave, k.tile));
  /** What is left of a stretch without the zebra. */
  const off = (p: number, q: number) => [[Math.max(p, a), Math.min(q, C.x0, b)], [Math.max(p, C.x1, a), Math.min(q, b)]].filter(([u, v]) => v - u > 0.1);
  const lawn = (p: number, q: number, z0: number, z1: number) => { const m = k.ground(p + dx, q + dx, z0 + dz, z1 + dz, Y + 0.03, lawnMat(), 3); m.userData.baked = true; k.root.add(m); };
  for (const [p, q] of off(TRAM.bufferX, T.x1)) lawn(p, q, T.z0 + 0.1, TRAM_PLATFORM.z0);
  for (const [p, q] of off(TRAM_PLATFORM.x1, T.x1)) {
    lawn(p, q, TRAM_PLATFORM.z0, T.z1 - 0.1);
    // A loose row of low shrubs between the track and the cars.
    for (let x = Math.ceil((p + 1.2) / 2.6) * 2.6, i = 0; x < q - 0.8; x += 2.6, i++) {
      const n = Math.round(x), m = makeShrub(90 + (((n * 7) % 23) + 23) % 23, 0.62, 0.5, n % 3 ? 'leaves' : 'cypress');
      m.position.set(x, 0.34, T.z1 - 0.95 - (i % 2) * 0.35); m.rotation.y = n * 1.3; g.add(m);
    }
  }
  for (const [p, q] of off(T.x0, T.x1)) for (const z of [T.z0, T.z1]) flat(box(q - p, 0.13, 0.2, stone), (p + q) / 2, 0.045, z);
  if (a < b) for (const s of [-0.72, 0.72]) {
    const p = Math.max(a, TRAM.bufferX - 0.2);
    flat(box(b - p, 0.05, 0.34, band), (p + b) / 2, 0.012, TRAM.z + s);
    flat(box(b - p, 0.05, 0.08, metal), (p + b) / 2, 0.028, TRAM.z + s);
  }
  // Poles, an arm over the track from each, and a contact wire under a slack one.
  const wireY = 4.1, reach = T.z1 - 0.35 - TRAM.z;
  for (const [i, x] of TRAM_MASTS.entries()) {
    if (x < x0 || x >= x1) continue;
    const m = new THREE.Group(), add = (o: THREE.Object3D) => m.add(o);
    const pole = cyl(0.07, 0.11, 5.6, steel, 10); pole.position.y = 2.8; add(pole);
    const foot = cyl(0.2, 0.24, 0.2, steel, 12); foot.position.y = 0.1; add(foot);
    add(rod(V(0, 4.55, 0), V(0, 4.55, -reach - 0.3), 0.035, steel, 6)); add(rod(V(0, 5.4, 0), V(0, 4.62, -reach), 0.018, steel, 5)); add(rod(V(0, 4.55, -reach), V(0, wireY, -reach), 0.018, steel, 5));
    m.position.set(x, 0, T.z1 - 0.35);
    g.add(shadowed(m));
    const next = TRAM_MASTS[i + 1];
    if (next === undefined) continue;
    let prev = V(x, 4.55, TRAM.z);
    for (let j = 1; j <= 8; j++) { const t = j / 8, p = V(x + (next - x) * t, 4.55 - Math.sin(t * Math.PI) * 0.28, TRAM.z); g.add(rod(prev, p, 0.012, steel, 4)); if (j % 2 && j < 8) g.add(rod(p, V(p.x, wireY, TRAM.z), 0.007, steel, 3)); prev = p; }
    g.add(rod(V(x, wireY, TRAM.z), V(next, wireY, TRAM.z), 0.014, steel, 4));
  }
  return g;
}

/** What solid things the stop adds, in the local frame. */
export interface TramSolids {
  addBox: (b: Omit<BoxCollider, 'district'>) => void;
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => void;
}

/** The stop: Gorg, where the T5 and T6 end. `root` is in the local frame. */
export function buildTramStop(k: TramKit, solids: TramSolids, lamp: THREE.Material) {
  const { Y, root } = k, { addBox, addCircle } = solids, P = TRAM_PLATFORM, H = TRAM_SHELTER, C = TRAM_CROSSING;
  const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; root.add(o); return o; };
  const stone = M(0xd6cdbb, 0.88), dark = M(0x2b323c, 0.44, 0.56), yellow = M(0xf0c93a, 0.7), red = M(0x8a2f2a, 0.7), white = M(0xf4f1ea, 0.7), teal = M(0x1b9c8c, 0.45, 0.1);
  const slab = new THREE.Group(), w = P.x1 - P.x0, d = P.z1 - P.z0;
  const put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); slab.add(o); };
  put(box(w, 0.07, d, stone), 0, 0.035, 0); put(box(w, 0.075, 0.12, yellow), 0, 0.04, -d / 2 + 0.5);
  for (let i = 0; i < Math.floor(w / 0.3) - 1; i++) for (const o of [0.2, 0.32]) put(cyl(0.04, 0.05, 0.02, M(0xbdb3a0, 0.85), 6), -w / 2 + 0.3 + i * 0.3, 0.078, -d / 2 + o);
  place(shadowed(slab, false, true), (P.x0 + P.x1) / 2, Y, (P.z0 + P.z1) / 2);
  put(box(0.2, 0.13, TRAM_STRIP.z1 - TRAM_STRIP.z0, stone), TRAM_STRIP.x0 - (P.x0 + P.x1) / 2, 0.045, (TRAM_STRIP.z0 + TRAM_STRIP.z1) / 2 - (P.z0 + P.z1) / 2);

  // The shelter, its back to the cars, with a bench, and the ticket machine beside it.
  const cx = (H.x0 + H.x1) / 2, cz = (H.z0 + H.z1) / 2;
  place(makeShelter(H.x1 - H.x0, H.z1 - H.z0, lamp), cx, Y + 0.05, cz, Math.PI);
  addBox({ x0: H.x0, x1: H.x1, z0: H.z1 - 0.4, z1: H.z1, top: Y + 3.2, kind: 'wall' });
  place(makeBench(), cx, Y + 0.06, cz + 0.35, Math.PI);
  addBox({ x0: cx - 0.9, x1: cx + 0.9, z0: cz, z1: cz + 0.7, top: Y + 0.55, kind: 'bench' });
  place(makeTicketMachine(), H.x1 + 1.5, Y + 0.05, H.z1 - 0.35, Math.PI);
  addBox({ x0: H.x1 + 1.1, x1: H.x1 + 1.9, z0: H.z1 - 0.65, z1: H.z1 - 0.05, top: Y + 1.8, kind: 'wall' });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.46, 0.07), new THREE.MeshStandardMaterial({ map: signTexture('Tramvia', 'Gorg', '#1fc9b7', { aspect: 4.0 / 0.46 }), roughness: 0.65 }));
  place(sign, cx, Y + 3.42, H.z0 - 0.62, Math.PI);

  // The end of the line: a red block with a white stripe between two dark posts.
  const bx = TRAM.bufferX, stop = new THREE.Group();
  const on = (o: THREE.Mesh, y: number, z: number) => { o.position.set(0, y, z); stop.add(o); };
  on(box(0.6, 0.95, 2.4, red), 0.475, 0); on(box(0.7, 0.22, 2.1, white), 0.71, 0);
  for (const z of [-0.95, 0.95]) on(box(0.16, 1.1, 0.16, dark), 0.55, z);
  place(shadowed(stop), bx, Y, TRAM.z);
  addBox({ x0: bx - 0.4, x1: bx + 0.4, z0: TRAM.z - 1.25, z1: TRAM.z + 1.25, top: Y + 1.1, kind: 'wall' });

  // A totem with the line's numbers, at the roundabout's end of the platform.
  const { x: tx, z: tz } = TRAM_TOTEM, totem = new THREE.Group();
  for (const [o, y] of [[box(0.16, 2.5, 0.68, dark), 1.25], [box(0.18, 0.32, 0.7, teal), 2.38], [box(0.28, 0.12, 0.8, dark), 0.06]] as const) { o.position.y = y; totem.add(o); }
  place(shadowed(totem), tx, Y, tz);
  addCircle(tx, tz, 0.4, Y + 2.55, 'pole', true, true);
  const face = new THREE.MeshStandardMaterial({ map: signTexture('TRAM T5 · T6', 'Gorg', '#1b9c8c', { aspect: 0.6 / 1.12 }), roughness: 0.55 });
  for (const s of [-1, 1]) place(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.12), face), tx + s * 0.085, Y + 1.56, tz, s * Math.PI / 2);

  // Bollards by the zebra, and one at the nose of the strip.
  for (const [x, z] of [[C.x0 - 0.3, TRAM_STRIP.z1 - 0.35], [C.x1 + 0.3, TRAM_STRIP.z1 - 0.35], [TRAM_STRIP.x0 + 0.5, TRAM_STRIP.z0 + 0.5]] as const) {
    const b = new THREE.Group(), post = cyl(0.055, 0.06, 0.82, dark, 8), ring = cyl(0.06, 0.06, 0.12, yellow, 8);
    post.position.y = 0.41; ring.position.y = 0.68; b.add(post, ring);
    place(shadowed(b), x, Y, z);
    addCircle(x, z, 0.1, Y + 0.85, 'pole', true, false);
  }
  for (const x of TRAM_MASTS) if (x < -104) addCircle(x, TRAM_STRIP.z1 - 0.35, 0.13, Y + 5.6, 'pole', true, true);
}
