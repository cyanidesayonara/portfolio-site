/*
  The station building on the Rambla, after photos of the real one (1899, Salvador Soteras): wine-red
  brick with cream stonework, round arches below, segmental ones above and small square windows
  under the cornice, its middle bays a little proud under a scrolled crest. Stands on y 0 with its front toward +z. The glass itself is
  the town's instanced windows, so `windows` lists where the level puts them.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import { slab } from './clutter';
import { wallUV } from './brickwork';

export const STATION = { w: 16, d: 5.2, h: 10.6 };

/** An arched surround, open in the middle, with its opening centered on the origin. */
function archFrame(half: number, bottom: number, spring: number, rim: number, depth: number) {
  const outline = (r: number, y0: number) => {
    const p: THREE.Vector2[] = [new THREE.Vector2(-r, y0), new THREE.Vector2(r, y0)];
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; p.push(new THREE.Vector2(Math.cos(a) * r, spring + Math.sin(a) * r)); }
    return p;
  };
  const s = new THREE.Shape(outline(half + rim, bottom));
  s.holes.push(new THREE.Path(outline(half, bottom + 0.001).reverse()));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
}

export function makeStationHouse(wall: THREE.Material, lampGlass: THREE.Material) {
  const g = new THREE.Group();
  const { w, d, h } = STATION;
  const cream = M(0xe9ddc2, 0.85), stone = M(0x9b948a, 0.9), green = M(0x2b4a3c, 0.55), iron = M(0x1f2a24, 0.45, 0.55), pane = M(0x24323c, 0.1, 0.3), brass = M(0xc9a24a, 0.35, 0.7);
  const windows: { x: number; y: number; z: number; ry: number; w: number; h: number; lit: boolean }[] = [];
  const winFrame = archFrame(0.53, -1.02, 0.44, 0.2, 0.16), doorFrame = archFrame(0.7, 0, 2.05, 0.22, 0.18);
  const body = wallUV(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall));
  body.position.y = h / 2;
  g.add(body);

  // One wall at a time: u runs along it, out points away from it.
  const side = (len: number, off: number, ry: number, bays: number, doors: number[], seed: number) => {
    const s = new THREE.Group();
    s.rotation.y = ry;
    const add = (o: THREE.Mesh, u: number, y: number, out: number) => { o.position.set(u, y, off + out); s.add(o); return o; };
    const pitch = len / bays;
    for (let i = 0; i <= bays; i++) {
      const u = -len / 2 + i * pitch + (i === 0 ? 0.25 : i === bays ? -0.25 : 0);
      add(box(0.5, h, 0.14, cream), u, h / 2, 0.07);
      add(box(0.66, 0.24, 0.22, cream), u, h - 0.42, 0.1);
      add(box(0.62, 0.66, 0.24, stone), u, 0.33, 0.1);
    }
    add(box(len, 0.5, 0.1, stone), 0, 0.25, 0.05);
    for (const y of [4.12, 7.95]) add(box(len, 0.22, 0.2, cream), 0, y, 0.1);
    add(box(len, 0.1, 0.13, cream), 0, 7.62, 0.06);
    for (let i = 0; i < bays; i++) {
      const u = -len / 2 + (i + 0.5) * pitch;
      for (const y of [1.95, 5.75]) {
        if (y < 3 && doors.includes(i)) {
          add(new THREE.Mesh(doorFrame, cream), u, 0, 0);
          add(box(1.4, 2.75, 0.04, pane), u, 1.37, 0.02);
          for (const k of [-1, 1]) {
            add(box(0.64, 0.95, 0.07, green), u + k * 0.34, 0.5, 0.06);
            for (const e of [0.05, 0.63]) add(box(0.09, 2.05, 0.07, green), u + k * e, 1.03, 0.06);
            add(box(0.64, 0.08, 0.07, green), u + k * 0.34, 1.6, 0.06);
            add(cyl(0.018, 0.018, 0.3, brass, 6), u + k * 0.1, 1.12, 0.13);
          }
          add(box(1.4, 0.12, 0.09, green), u, 2.08, 0.06);
          for (const a of [-0.6, 0, 0.6]) add(box(0.04, 0.66, 0.05, green), u - Math.sin(a) * 0.33, 2.1 + Math.cos(a) * 0.33, 0.06).rotation.z = a;
          continue;
        }
        add(new THREE.Mesh(winFrame, cream), u, y, 0);
        add(box(1.6, 0.12, 0.3, cream), u, y - 1.08, 0.13);
        add(box(0.2, 0.3, 0.24, cream), u, y + 1.12, 0.12);
        const c = Math.cos(ry), n = Math.sin(ry);
        windows.push({ x: u * c + (off + 0.02) * n, y, z: -u * n + (off + 0.02) * c, ry, w: 1, h: 1, lit: ((i * 5 + seed + (y > 3 ? 1 : 0)) % 3) !== 0 });
      }
      // The top floor: small square windows in plain cream frames.
      const y = 9.0, c = Math.cos(ry), n = Math.sin(ry);
      for (const k of [-1, 1]) add(box(0.17, 1.12, 0.14, cream), u + k * 0.48, y, 0.07);
      for (const e of [-1, 1]) add(box(1.13 + (e < 0 ? 0.16 : 0), 0.17, e < 0 ? 0.24 : 0.14, cream), u, y + e * 0.52, e < 0 ? 0.12 : 0.07);
      windows.push({ x: u * c + (off + 0.02) * n, y, z: -u * n + (off + 0.02) * c, ry, w: 0.74, h: 0.45, lit: (i * 3 + seed) % 4 === 1 });
    }
    g.add(s);
    return add;
  };
  const front = side(w, d / 2, 0, 6, [2, 3], 1);
  side(w, d / 2, Math.PI, 6, [], 3);
  side(d, w / 2, Math.PI / 2, 2, [], 2);
  side(d, w / 2, -Math.PI / 2, 2, [], 4);

  // Cornice on small brackets, and a parapet.
  for (const [y, t, o] of [[h + 0.02, 0.2, 0.36], [h + 0.2, 0.18, 0.62]] as const) { const c = box(w + o, t, d + o, cream); c.position.y = y; g.add(c); }
  for (let x = -w / 2 + 0.2; x <= w / 2; x += 0.6) for (const s of [-1, 1]) { const b = box(0.16, 0.2, 0.2, cream); b.position.set(x, h - 0.16, s * (d / 2 + 0.12)); g.add(b); }
  for (const s of [-1, 1]) {
    const a = box(w, 0.5, 0.2, cream); a.position.set(0, h + 0.54, s * (d / 2 - 0.1)); g.add(a);
    const b = box(0.2, 0.5, d - 0.4, cream); b.position.set(s * (w / 2 - 0.1), h + 0.54, 0); g.add(b);
  }
  // Stubby finials along the parapet, over the corners and the edges of the middle bays.
  for (const x of [-w / 2 + 0.3, -w / 6, w / 6, w / 2 - 0.3]) for (const s of [-1, 1]) { const p = box(0.5, 0.72, 0.36, cream); p.position.set(x, h + 0.62, s * (d / 2 - 0.08)); g.add(p); const k = box(0.62, 0.12, 0.46, cream); k.position.set(x, h + 1.02, s * (d / 2 - 0.08)); g.add(k); }
  // The clock's gable: a stepped base with a rounded head.
  const gable: [number, number][] = [[-2.4, 0], [2.4, 0], [2.4, 0.35], [1.5, 0.55], [0.95, 0.85]];
  for (let i = 0; i <= 10; i++) { const a = 0.12 + (i / 10) * (Math.PI - 0.24); gable.push([Math.cos(a) * 0.86, 0.95 + Math.sin(a) * 0.86]); }
  gable.push([-0.95, 0.85], [-1.5, 0.55], [-2.4, 0.35]);
  const head = new THREE.Mesh(slab(gable, 0.3), cream);
  head.position.set(0, h + 0.28, d / 2 - 0.06);
  g.add(head);

  // The canopy over the doors: glass on iron ribs, hung from two stays.
  front(box(5.4, 0.1, 0.06, iron), 0, 3.12, 1.24);
  front(box(5.4, 0.1, 0.06, iron), 0, 3.3, 0.18);
  for (let i = 0; i <= 6; i++) g.add(rod(new THREE.Vector3(-2.65 + i * 0.883, 3.3, d / 2 + 0.16), new THREE.Vector3(-2.65 + i * 0.883, 3.12, d / 2 + 1.24), 0.025, iron, 5));
  for (const x of [-2.6, 2.6]) g.add(rod(new THREE.Vector3(x, 4.0, d / 2 + 0.18), new THREE.Vector3(x, 3.14, d / 2 + 1.2), 0.018, iron, 5));
  const roof = front(box(5.3, 0.02, 1.08, M(0x9fb8bd, 0.12, 0.25)), 0, 3.24, 0.71);
  roof.rotation.x = 0.165;
  // Globe lamps on brackets either side of the doors.
  for (const x of [-2.6, 0, 2.6]) {
    front(box(0.05, 0.05, 0.34, iron), x, 2.62, 0.3);
    front(sphere(0.13, lampGlass, 12, 9), x, 2.5, 0.46);
    front(cyl(0.05, 0.1, 0.08, iron, 8), x, 2.64, 0.46);
  }
  // Downpipes at the back corners.
  for (const s of [-1, 1]) { const p = cyl(0.06, 0.06, h - 0.3, iron, 8); p.position.set(s * (w / 2 - 0.62), h / 2, -d / 2 - 0.1); g.add(p); }
  shadowed(g, true, true);
  return { group: g, windows };
}

/** What stands on a platform: benches back to the fence, ticket machines, a two-sided clock, canopy beams. The tracks are toward +z. */
export function makePlatformKit() {
  const g = new THREE.Group();
  const steel = M(0x8a9098, 0.5, 0.6), wood = M(0xa9743f, 0.7), red = M(0xb8342e, 0.5), dark = M(0x20262c, 0.3, 0.2), white = M(0xf4f1ea, 0.6), screen = M(0x7fb6c4, 0.3);
  const put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  for (const x of [-16, -8, 10, 16]) {
    for (const k of [-0.7, 0.7]) { put(box(0.06, 0.44, 0.4, steel), x + k, 0.22, -0.55); put(box(0.05, 0.5, 0.05, steel), x + k, 0.66, -0.76); }
    for (const z of [-0.7, -0.55, -0.4]) put(box(1.8, 0.05, 0.12, wood), x, 0.46, z);
    for (const y of [0.68, 0.84]) put(box(1.8, 0.12, 0.04, wood), x, y, -0.73);
  }
  for (const x of [-3.4, -2.4]) {
    put(box(0.8, 1.75, 0.5, red), x, 0.875, -0.6);
    put(box(0.5, 0.36, 0.03, screen), x, 1.3, -0.34);
    put(box(0.56, 0.42, 0.02, dark), x, 1.3, -0.345);
    put(box(0.36, 0.14, 0.03, dark), x, 0.62, -0.34);
    put(box(0.12, 0.18, 0.03, steel), x + 0.24, 0.98, -0.34);
  }
  // The clock hangs from the canopy; its hands match the one on the gable.
  put(box(0.05, 0.5, 0.05, dark), 0.6, 3.05, 0);
  const rim = put(cyl(0.34, 0.34, 0.16, dark, 24), 0.6, 2.5, 0);
  const dial = put(cyl(0.3, 0.3, 0.18, white, 24), 0.6, 2.5, 0);
  for (const o of [rim, dial]) o.rotation.set(0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    const hr = put(box(0.015, 0.17, 0.03, dark), 0.6 + s * 0.095, 2.55, s * 0.06), mn = put(box(0.015, 0.25, 0.02, dark), 0.6 + s * 0.095, 2.6, -s * 0.06);
    hr.rotation.x = s * 0.85; mn.rotation.x = -s * 0.6;
  }
  // Beams under the canopy, one at each post.
  for (let x = -20; x <= 20; x += 8) { put(box(0.1, 0.16, 3.0, steel), x, 3.2, 0) }
  for (const z of [-0.9, 0.9]) put(box(43.6, 0.08, 0.08, steel), 0, 3.24, z);
  shadowed(g, true, true);
  return g;
}
