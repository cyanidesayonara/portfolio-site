/*
  What stands around the canal in Gorg: the road bridge, the quay walls and what hangs on them,
  the Galeria's glazed front, and the court's hoops. Built from the shared M()
  materials, so the scenery bake merges it. Window glass is the town's instanced windows: a
  building returns where its panes go, and the district adds them.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed } from './models';
import { slab } from './clutter';
import { winGeo } from './layout';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const adder = (g: THREE.Object3D) => <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };

/** A window pane: its center in the building's frame, its turn, size, and whether it is lit at night. */
export interface Pane { x: number; y: number; z: number; ry: number; w: number; h: number; lit: boolean }

type Sink = { add(key: string, geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4, cast?: boolean): void };
/** Add a building's panes, the building standing at (x, y, z), to a district's instanced windows. */
export function addPanes(inst: Sink, panes: readonly Pane[], x: number, y: number, z: number, lit: THREE.Material, dark: THREE.Material) {
  for (const p of panes) {
    const m = new THREE.Matrix4().makeRotationY(p.ry).scale(V(p.w / 1.1, p.h / 2, 1)).setPosition(x + p.x, y + p.y, z + p.z);
    inst.add(p.lit ? 'winL' : 'winD', winGeo, p.lit ? lit : dark, m, false);
  }
}

/**
  The road bridge along x, its pavements at y 0: a white concrete slab, its edge curving up a little
  over the water, with solid white parapets. The roadway on it is Carrer de la Indústria's (streetRoads.ts).
*/
export function makeCanalBridge(len: number, width: number) {
  const g = new THREE.Group(), put = adder(g);
  const white = M(0xf3f1ea, 0.72), pale = M(0xe2dfd5, 0.8), shade = M(0xc9c5ba, 0.9);
  const under: [number, number][] = [[-len / 2, 0.02], [-len / 2, -1.25]];
  for (let i = 0; i <= 14; i++) { const t = i / 14; under.push([-len / 2 + 0.5 + t * (len - 1), -1.2 + 0.62 * Math.sin(Math.PI * t)]); }
  under.push([len / 2, -1.25], [len / 2, 0.02]);
  // The slab, set in a little under its edge beams.
  put(new THREE.Mesh(slab(under, width - 0.5, 0), shade), 0, -0.03, 0);
  const run = len + 1.6;
  for (const s of [-1, 1]) {
    const z = s * (width / 2 - 0.15);
    put(box(len, 0.42, 0.34, white), 0, -0.17, z + s * 0.03);
    // The parapet: a wall with shallow panels both sides under a wider cope, and a pier at each end.
    put(box(run, 0.86, 0.18, white), 0, 0.45, z);
    put(box(run + 0.1, 0.1, 0.32, white), 0, 0.93, z);
    const n = 8;
    for (let i = 0; i < n; i++) for (const k of [-1, 1]) put(box(run / n - 0.42, 0.5, 0.012, pale), -run / 2 + (i + 0.5) * (run / n), 0.48, z + k * 0.094);
    for (const e of [-1, 1]) { put(box(0.44, 1.08, 0.44, white), e * (run / 2), 0.54, z); put(box(0.54, 0.09, 0.54, white), e * (run / 2), 1.12, z); }
  }
  shadowed(g, true, true);
  return g;
}

/** One quay wall along z, facing the water on side `s` (+1: the water is toward +x); y 0 is the pavement. */
export function makeQuayWall(z0: number, z1: number, s: number, waterY: number, skip: readonly { z0: number; z1: number }[]) {
  const g = new THREE.Group(), put = adder(g);
  const cope = M(0xd6cebd, 0.85), stone = M(0xa9a192, 0.92), weed = M(0x3f4d3a, 0.95), steel = M(0x5a626c, 0.45, 0.6);
  const open = (z: number, m: number) => !skip.some((k) => z > k.z0 - m && z < k.z1 + m);
  for (let z = z0 + 1; z < z1; z += 2) if (open(z, 0.9)) put(box(0.62, 0.2, 1.97, cope), s * -0.16, -0.075, z);
  for (let z = z0 + 3; z < z1; z += 6) if (open(z, 0.4)) put(box(0.3, 1.9, 0.6, stone), s * 0.06, -1.1, z);
  put(box(0.2, 0.12, z1 - z0, stone), s * 0.06, -0.72, (z0 + z1) / 2);
  put(box(0.24, 0.5, z1 - z0, weed), s * 0.05, waterY + 0.06, (z0 + z1) / 2);
  // Mooring rings, and a ladder down to the water.
  for (let z = z0 + 6; z < z1; z += 12) if (open(z, 1)) put(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 5, 14), steel), s * 0.22, -0.5, z).rotation.y = Math.PI / 2;
  for (const f of [0.42, 0.86]) {
    const z = z0 + (z1 - z0) * f;
    if (!open(z, 1)) continue;
    for (const k of [-0.2, 0.2]) g.add(rod(V(s * 0.3, waterY - 0.2, z + k), V(s * 0.3, 0.1, z + k), 0.022, steel, 6));
    for (let y = waterY; y < 0.05; y += 0.28) put(box(0.03, 0.03, 0.4, steel), s * 0.3, y, z);
  }
  shadowed(g, true, true);
  return g;
}

/** A strip of glazing: panes between fins, framed top and bottom. Returns the panes in the building's frame. */
export function glazing(g: THREE.Object3D, o: { x: number; z: number; ry: number; len: number; y: number; h: number; n: number; seed: number; frame: THREE.Material }) {
  const c = Math.cos(o.ry), s = Math.sin(o.ry), panes: Pane[] = [], w = o.len / o.n;
  const bar = (bw: number, bh: number, bd: number, u: number, y: number, out: number) => { const m = box(bw, bh, bd, o.frame); m.position.set(o.x + u * c + out * s, y, o.z - u * s + out * c); m.rotation.y = o.ry; g.add(m); };
  bar(o.len + 0.1, 0.1, 0.16, 0, o.y - o.h / 2, 0.06);
  bar(o.len + 0.1, 0.1, 0.16, 0, o.y + o.h / 2, 0.06);
  for (let i = 0; i <= o.n; i++) bar(0.08, o.h, 0.14, -o.len / 2 + i * w, o.y, 0.05);
  for (let i = 0; i < o.n; i++) {
    const u = -o.len / 2 + (i + 0.5) * w;
    panes.push({ x: o.x + u * c - 0.01 * s, y: o.y, z: o.z - u * s - 0.01 * c, ry: o.ry, w, h: o.h, lit: (i * 7 + o.seed * 3) % 5 !== 0 });
  }
  return panes;
}

/** The Galeria: two glazed floors between terracotta fins, a canopy along the front, a skylight on the roof. */
export function makeGaleria(G: { x0: number; x1: number; z0: number; z1: number }) {
  const g = new THREE.Group(), put = adder(g), panes: Pane[] = [];
  const W = G.x1 - G.x0, D = G.z1 - G.z0, H = 9.4;
  const cream = M(0xefe6d5, 0.85), teal = M(0x2b6e78, 0.5, 0.2), fin = M(0xb8623f, 0.75), stone = M(0xa39b8d, 0.9), pale = M(0xe2dccf, 0.7), frame = M(0x2f3a40, 0.45, 0.4), glass = M(0x8fb4bd, 0.15, 0.25), amber = M(0xe8a02c, 0.5);
  put(box(W, H, D, cream), 0, H / 2, 0);
  for (const [w, h, y] of [[0.6, 0.35, H + 0.17], [0.3, 0.5, H + 0.55]] as const) put(box(W + w, h, D + w, teal), 0, y, 0);
  // Each open side: [center x, center z, turn, length, bays].
  for (const [cx, cz, ry, len, bays] of [[W / 2, 0, Math.PI / 2, D, 6], [-W / 2, 0, -Math.PI / 2, D, 6], [0, -D / 2, Math.PI, W, 4], [0, D / 2, 0, W, 4]] as const) {
    const c = Math.cos(ry), s = Math.sin(ry), pitch = len / bays;
    const at = (o: THREE.Mesh, u: number, y: number, out: number) => { o.position.set(cx + u * c + out * s, y, cz - u * s + out * c); o.rotation.y = ry; g.add(o); };
    at(box(len, 0.4, 0.12, stone), 0, 0.2, 0.06);
    at(box(len, 0.5, 0.18, pale), 0, 4.2, 0.09);
    at(box(len, 0.3, 0.14, pale), 0, 8.5, 0.07);
    for (let i = 0; i <= bays; i++) at(box(0.32, H - 0.1, 0.5, fin), -len / 2 + i * pitch + (i === 0 ? 0.16 : i === bays ? -0.16 : 0), H / 2, 0.25);
    for (let i = 0; i < bays; i++) {
      const u = -len / 2 + (i + 0.5) * pitch, x = cx + u * c, z = cz - u * s, l = pitch - 0.9;
      panes.push(...glazing(g, { x, z, ry, len: l, y: 2.1, h: 3.1, n: 3, seed: i, frame }), ...glazing(g, { x, z, ry, len: l, y: 6.4, h: 3.1, n: 3, seed: i + 5, frame }));
      at(box(l, 0.12, 0.7, fin), u, 8.15, 0.35);
    }
  }
  // The canopy over the esplanade: a thin roof on slim columns, with an amber edge.
  put(box(2.3, 0.14, D, pale), W / 2 + 1.15, 3.92, 0);
  put(box(0.08, 0.3, D + 0.04, amber), W / 2 + 2.3, 3.9, 0);
  for (let i = 0; i <= 6; i++) {
    const z = -D / 2 + 0.4 + i * ((D - 0.8) / 6);
    put(cyl(0.08, 0.08, 3.85, teal, 10), W / 2 + 2.0, 1.92, z);
    put(cyl(0.16, 0.18, 0.08, teal, 10), W / 2 + 2.0, 0.04, z);
    put(box(2.2, 0.16, 0.1, teal), W / 2 + 1.1, 3.78, z);
  }
  // Skylight: a glazed ridge.
  const L = D - 16;
  put(new THREE.Mesh(slab([[-5, 0], [5, 0], [5, 0.7], [0, 2.4], [-5, 0.7]], L, 0).rotateY(0), glass), 1, H + 0.75, 0);
  for (let z = -L / 2; z <= L / 2 + 0.01; z += L / 8) for (const s of [-1, 1]) g.add(rod(V(1 + s * 5.02, H + 1.45, z), V(1, H + 3.17, z), 0.06, frame, 5));
  put(box(0.16, 0.14, L + 0.2, frame), 1, H + 3.17, 0);
  shadowed(g, true, true);
  return { group: g, panes };
}

/** A street basketball hoop facing +x, the pole at the origin. */
export function makeHoop() {
  const g = new THREE.Group(), put = adder(g);
  const steel = M(0x2a2f3d, 0.5, 0.4), white = M(0xf4f1ea, 0.45), orange = M(0xe8601c, 0.45, 0.2), net = M(0xeeeae0, 0.9), blue = M(0x3a69b4, 0.7);
  put(cyl(0.08, 0.1, 3.2, steel, 10), 0, 1.6, 0);
  put(cyl(0.2, 0.2, 1.7, blue, 12), 0, 0.88, 0);
  g.add(rod(V(0, 3.1, 0), V(0.7, 3.4, 0), 0.06, steel, 8), rod(V(0, 2.5, 0), V(0.68, 3.05, 0), 0.04, steel, 6));
  put(box(0.05, 1.05, 1.75, white), 0.74, 3.32, 0);
  for (const [h, w, y, z] of [[0.06, 1.78, 3.84, 0], [0.06, 1.78, 2.8, 0], [1.08, 0.06, 3.32, 0.87], [1.08, 0.06, 3.32, -0.87], [0.05, 0.6, 3.5, 0], [0.05, 0.6, 3.1, 0], [0.42, 0.05, 3.3, 0.28], [0.42, 0.05, 3.3, -0.28]]) put(box(0.07, h, w, orange), 0.745, y, z);
  put(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 6, 20), orange), 1.08, 3.05, 0).rotation.x = Math.PI / 2;
  put(box(0.1, 0.05, 0.18, orange), 0.8, 3.04, 0);
  for (let i = 0; i < 12; i++) for (const d of [-1, 1]) {
    const a = (i / 12) * Math.PI * 2, b = a + d * 0.5;
    g.add(rod(V(1.08 + Math.cos(a) * 0.23, 3.04, Math.sin(a) * 0.23), V(1.08 + Math.cos(b) * 0.13, 2.62, Math.sin(b) * 0.13), 0.006, net, 3));
  }
  shadowed(g);
  return g;
}
