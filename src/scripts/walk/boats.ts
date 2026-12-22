/*
  The boats moored in the port: a cruising sailboat with its sail furled, and a llaüt, the
  double-ended fishing boat of this coast. The bow points to -z and the waterline is y 0.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import { slab } from './clutter';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface HullShape {
  /** Stern and bow, along z. */
  z0: number; z1: number;
  /** Half the beam at t (0 stern, 1 bow), the gunwale's height, and the keel's. */
  beam(t: number): number; sheer(t: number): number; keel(t: number): number;
}
const SAIL: HullShape = {
  z0: 2.6, z1: -3.7,
  beam: (t) => 1.1 * Math.min(1, 0.72 + t * 1.1) * Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), 0.75),
  sheer: (t) => 0.62 + 0.34 * t * t,
  keel: (t) => -0.5 + 0.12 * (1 - t) + 0.75 * Math.pow(t, 6),
};
const LLAUT: HullShape = {
  z0: 2.9, z1: -3.1,
  beam: (t) => 1.12 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 0.96) / 1.04, 2.6)), 0.7),
  sheer: (t) => 0.55 + 0.5 * Math.pow(Math.abs(t - 0.42) * 1.72, 2),
  keel: (t) => -0.5 + 0.55 * Math.pow(Math.abs(t * 2 - 1), 7),
};

/** A band of the hull's skin between two heights (0 keel, 1 gunwale), pushed out by `off`. */
function skin(h: HullShape, u0: number, u1: number, off = 0, rows = 6) {
  const cols = 22, pos: number[] = [], idx: number[] = [];
  for (const s of [-1, 1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
      const t = i / cols, u = u0 + (u1 - u0) * (j / rows), k = h.keel(t);
      pos.push(s * (h.beam(t) * Math.pow(u, 0.42) + (h.beam(t) > 0.02 ? off : off * 0.5)), k + (h.sheer(t) - k) * u, h.z0 + (h.z1 - h.z0) * t);
    }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const a = base + i * (rows + 1) + j, b = a + rows + 1;
      if (s > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A flat sheet across the hull, `down` below the gunwale, from t0 to t1. */
function sheet(h: HullShape, t0: number, t1: number, down: number, inset = 0.05) {
  const n = 18, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * (i / n), b = Math.max(0, h.beam(t) - inset);
    for (const s of [-1, 1]) pos.push(s * b, h.sheer(t) - down, h.z0 + (h.z1 - h.z0) * t);
    if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function makeMooredBoat(accent: number, kind: 'sail' | 'fisher') {
  const g = new THREE.Group();
  const h = kind === 'sail' ? SAIL : LLAUT;
  const white = M(0xf4f1ea, 0.4), trim = M(accent, 0.5), wood = M(0xa97b4c, 0.7), dark = M(0x22303c, 0.15, 0.3), steel = M(0xd3d8de, 0.3, 0.75), fender = M(0x2b3f63, 0.7), rope = M(0xd9cba6, 0.9);
  const put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const at = (t: number) => h.z0 + (h.z1 - h.z0) * t;
  put(new THREE.Mesh(skin(h, 0, 1), white), 0, 0, 0);
  put(new THREE.Mesh(skin(h, 0, 0.5, 0.012, 4), trim), 0, 0, 0);
  put(new THREE.Mesh(skin(h, 0.8, 0.87, 0.014, 1), trim), 0, 0, 0);
  // The gunwale, as a rail that follows the hull's edge.
  for (const s of [-1, 1]) {
    const line = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return V(s * h.beam(t), h.sheer(t), at(t)); }));
    put(new THREE.Mesh(new THREE.TubeGeometry(line, 24, 0.045, 5), wood), 0, 0, 0);
    // Fenders over the side, and the mooring lines at the ends.
    for (const t of [0.3, 0.62]) {
      const f = put(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 4, 8), fender), s * (h.beam(t) + 0.08), 0.22, at(t));
      g.add(rod(V(f.position.x, 0.4, f.position.z), V(s * h.beam(t), h.sheer(t), at(t)), 0.012, rope, 4));
    }
  }
  if (kind === 'sail') {
    // Transom, deck, and a cockpit with benches behind the cabin.
    const b = SAIL.beam(0), pts: [number, number][] = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push([b * Math.pow(u, 0.42), -0.38 + u]); }
    for (let i = 8; i > 0; i--) { const u = i / 8; pts.push([-b * Math.pow(u, 0.42), -0.38 + u]); }
    put(new THREE.Mesh(slab(pts, 0.06, 0), white), 0, 0, 2.6);
    put(new THREE.Mesh(sheet(h, 0.34, 0.985, 0.06), white), 0, 0, 0);
    put(new THREE.Mesh(sheet(h, 0.01, 0.34, 0.4), wood), 0, 0, 0);
    for (const s of [-1, 1]) put(box(0.34, 0.32, 1.9, wood), s * 0.72, 0.4, 1.55);
    // The cabin: a wedge that rises from the foredeck, with a dark window down each side.
    put(new THREE.Mesh(slab([[-1.5, 0], [1.6, 0], [1.6, 0.52], [1.4, 0.6], [0.1, 0.52], [-0.9, 0.26]], 1.24, 0.05).rotateY(-Math.PI / 2), white), 0, 0.6, -1.15);
    put(new THREE.Mesh(slab([[-0.7, 0.14], [1.3, 0.16], [1.3, 0.42], [0.1, 0.38]], 1.27, 0).rotateY(-Math.PI / 2), dark), 0, 0.62, -1.15);
    put(box(0.6, 0.62, 0.04, dark), 0, 0.88, 0.46);
    // Mast, spreaders, stays, and the sail furled under its cover along the boom.
    put(cyl(0.045, 0.065, 6.6, steel, 8), 0, 4.2, -0.9);
    put(box(1.1, 0.03, 0.06, steel), 0, 4.9, -0.9);
    g.add(rod(V(0, 7.4, -0.9), V(0, 0.98, -3.6), 0.012, steel, 4), rod(V(0, 7.4, -0.9), V(0, 0.65, 2.6), 0.012, steel, 4));
    for (const s of [-1, 1]) g.add(rod(V(0, 7.3, -0.9), V(s * 0.55, 4.9, -0.9), 0.01, steel, 4), rod(V(s * 0.55, 4.9, -0.9), V(s * 1.02, 0.72, -0.8), 0.01, steel, 4));
    g.add(rod(V(0, 1.72, -0.85), V(0, 1.72, 2.0), 0.045, steel, 6));
    const cover = put(new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 2.4, 4, 10), trim), 0, 1.9, 0.55);
    cover.rotation.x = Math.PI / 2 - 0.05;
    cover.scale.set(0.8, 1, 1.15);
    const jib = put(cyl(0.025, 0.055, 4.9, white, 7), 0, 3.6, -2.5);
    jib.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, 6.42, 2.7).normalize());
    // Pulpit, stanchions with a lifeline, and the wheel.
    const posts = [0.12, 0.3, 0.5, 0.68, 0.84];
    for (const s of [-1, 1]) {
      const tops = posts.map((t) => V(s * (h.beam(t) - 0.05), h.sheer(t) + 0.55, at(t)));
      posts.forEach((t, i) => g.add(rod(V(tops[i].x, h.sheer(t), tops[i].z), tops[i], 0.014, steel, 5)));
      for (let i = 0; i + 1 < tops.length; i++) g.add(rod(tops[i], tops[i + 1], 0.009, steel, 4));
      g.add(rod(tops[4], V(0, 1.55, -3.6), 0.02, steel, 5));
    }
    const wheel = put(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.018, 5, 20), steel), 0, 1.0, 1.75);
    for (const a of [0, 1.05, 2.09]) wheel.add(rod(V(-Math.cos(a) * 0.3, -Math.sin(a) * 0.3, 0), V(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0), 0.01, steel, 4));
    put(box(0.16, 0.75, 0.16, white), 0, 0.6, 1.66);
  } else {
    // Open deck, stem post, wheelhouse with windows all round, stub mast with a boom.
    put(new THREE.Mesh(sheet(h, 0.02, 0.98, 0.16), wood), 0, 0, 0);
    put(box(0.12, 0.62, 0.14, wood), 0, 1.05, -3.04);
    put(box(0.1, 0.3, 0.12, wood), 0, 1.05, 2.82);
    put(box(1.16, 1.36, 1.4, white), 0, 1.08, 0.75);
    put(box(1.19, 0.46, 1.06, dark), 0, 1.42, 0.73);
    put(box(0.92, 0.46, 1.43, dark), 0, 1.42, 0.75);
    put(box(0.05, 0.5, 1.45, white), 0, 1.42, 0.75);
    put(new THREE.Mesh(slab([[-0.98, 0], [0.98, 0], [0.9, 0.08], [0, 0.14], [-0.9, 0.08]], 1.44, 0.03).rotateY(-Math.PI / 2), trim), 0, 1.76, 0.66);
    put(box(1.2, 0.1, 1.44, trim), 0, 0.62, 0.75);
    put(cyl(0.04, 0.06, 2.6, wood, 7), 0, 1.7, -0.75);
    g.add(rod(V(0, 1.1, -0.75), V(0, 2.6, -2.5), 0.035, wood, 6), rod(V(0, 2.95, -0.75), V(0, 2.6, -2.5), 0.01, rope, 4), rod(V(0, 2.95, -0.75), V(0, 1.3, -3.04), 0.01, rope, 4));
    put(cyl(0.035, 0.035, 0.5, steel, 6), 0.4, 2.1, 1.1);
    // Nets with their floats, and fish crates on the foredeck.
    const net = put(sphere(0.5, M(0x2f6f66, 0.95), 10, 7), -0.3, 0.5, -1.35);
    net.scale.set(1, 0.42, 0.85);
    for (let i = 0; i < 6; i++) { const a = i * 1.1; put(sphere(0.07, M(0xe8803a, 0.6), 7, 5), -0.3 + Math.cos(a) * 0.38, 0.62 + (i % 2) * 0.05, -1.35 + Math.sin(a) * 0.3); }
    for (let i = 0; i < 2; i++) put(box(0.5, 0.18, 0.36, M(0x3d73c7, 0.6)), 0.5, 0.5 + i * 0.19, -1.15 + i * 0.05);
    const life = put(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 6, 16), M(0xe2502c, 0.6)), 0.62, 0.92, 0.75);
    life.rotation.y = Math.PI / 2;
  }
  shadowed(g);
  return g;
}

const ROW: HullShape = {
  z0: 1.7, z1: -1.9,
  beam: (t) => 0.66 * Math.min(1, 0.7 + t * 0.9) * Math.pow(Math.max(0, 1 - Math.pow(t, 3)), 0.7),
  sheer: (t) => 0.34 + 0.2 * t * t,
  keel: (t) => -0.16 + 0.3 * Math.pow(t, 6),
};

/** A small rowing boat with its oars shipped; it floats at y 0. */
export function makeRowboat(color: number) {
  const g = new THREE.Group(), h = ROW;
  const paint = M(color, 0.55, 0, { side: THREE.DoubleSide }), wood = M(0xa97b4c, 0.75), pale = M(0xe9dfc8, 0.7);
  const put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const at = (t: number) => h.z0 + (h.z1 - h.z0) * t;
  put(new THREE.Mesh(skin(h, 0, 1), paint), 0, 0, 0);
  put(new THREE.Mesh(sheet(h, 0, 0.9, 0.36, 0.1), wood), 0, 0, 0);
  put(box(h.beam(0) * 1.9, 0.46, 0.05, pale), 0, 0.1, h.z0);
  for (const s of [-1, 1]) {
    const line = new THREE.CatmullRomCurve3(Array.from({ length: 10 }, (_, i) => V(s * h.beam(i / 9), h.sheer(i / 9), at(i / 9))));
    put(new THREE.Mesh(new THREE.TubeGeometry(line, 18, 0.03, 5), pale), 0, 0, 0);
    g.add(rod(V(s * 0.24, 0.3, 1.3), V(s * 0.16, 0.32, -1.0), 0.02, wood, 5));
    put(box(0.12, 0.02, 0.5, wood), s * 0.24, 0.3, 1.35);
  }
  for (const t of [0.12, 0.42, 0.7]) put(box(h.beam(t) * 1.92, 0.04, 0.24, wood), 0, h.sheer(t) - 0.09, at(t));
  shadowed(g, true, true);
  return g;
}
