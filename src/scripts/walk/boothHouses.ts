/*
  The houses of the projects along the promenade, each built as what it stands for: a music shop
  (stemma), a radio studio (dopepod), an LED gallery (Coriolis), a café (About), a newsstand under an
  open book (Blog) and a workshop with a crane (How I build). The arcade is in arcade.ts.
  Each is built round (0, floor, front): +z faces the promenade, and a room is seen through the
  front; who works there is in boothLife.ts. What moves is handed back in `parts`.
*/
import * as THREE from 'three';
import { M, box, cyl, sphere, rod, shadowed } from './models';
import { paintTexture } from './textures';
import { lettering } from './arcade';
import { RADIO_STATION } from './radioStationGeom';

export const BOOTH = { h: 3.9, depth: 7, room: 3.1, floor: 0.22, post: 2.1 } as const;
/** Solid things that stand out from a front, from its middle. */
export interface Jut { x0: number; x1: number; z0: number; z1: number; top: number }
export interface BoothParts {
  record?: THREE.Object3D;
  aurora?: THREE.Texture[];
  steam?: THREE.Object3D[];
  jib?: THREE.Object3D;
  arm?: THREE.Object3D[];
  /** dopepod: the cones of the loudspeakers, the ON AIR lamp and the light on the mast. */
  cones?: THREE.Object3D[];
  onAir?: THREE.MeshStandardMaterial;
  beacon?: THREE.MeshStandardMaterial;
}
export interface BuiltBooth { group: THREE.Group; juts: Jut[]; parts: BoothParts }

const INK = 0x141a2c, CREAM = 0xf2eadc;
const steel = () => M(0xb9bec7, 0.35, 0.7), dark = () => M(INK, 0.5);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const basic = (color: number) => new THREE.MeshBasicMaterial({ color });
const glass = new THREE.MeshStandardMaterial({ color: 0xdaf0ff, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.1, depthWrite: false });
const picture = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, pw = 512, lit = false) => {
  const map = paintTexture(draw, pw, Math.round((pw * h) / w));
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map }) : new THREE.MeshStandardMaterial({ map, roughness: 0.8 }));
};

function frame() {
  const g = new THREE.Group();
  const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  return { g, put };
}
type Put = ReturnType<typeof frame>['put'];

interface Hole { x0: number; x1: number; y0: number; y1: number; glazed?: boolean }
/** A house with a hole in its front onto a lit room, and a solid back half. */
function shell(put: Put, w: number, holes: Hole[], wall: THREE.Material, side: THREE.Material, inside: number, floorColor: number) {
  const { h, depth, room, floor } = BOOTH, t = 0.2;
  put(box(w, h, depth - room, side), 0, h / 2, -(depth + room) / 2);
  for (const s of [-1, 1]) put(box(t, h, room, side), s * (w / 2 - t / 2), h / 2, -room / 2);
  put(box(w + 0.1, floor, depth + 0.1, M(0x8d8a84, 0.9)), 0, floor / 2, -depth / 2);
  put(box(w - 0.3, 0.02, room, M(floorColor, 0.8)), 0, floor + 0.01, -room / 2);
  // The room has its own light: what one sees of it must not go black under the roof.
  put(box(w - 0.3, h - 0.2, 0.04, new THREE.MeshStandardMaterial({ color: inside, emissive: inside, emissiveIntensity: 0.3, roughness: 0.9 })), 0, h / 2, -room + 0.02);
  for (const x of [-w / 4, w / 4]) put(box(w / 2 - 0.8, 0.05, 0.12, basic(0xfff0d4)), x, h - 0.2, -0.9);
  // The front round the holes, in columns.
  const xs = [-w / 2, ...holes.flatMap((q) => [q.x0, q.x1]), w / 2];
  for (let i = 0; i < xs.length - 1; i++) {
    const [a, b] = [xs[i], xs[i + 1]], hole = i % 2 ? holes[(i - 1) / 2] : null, part = (y0: number, y1: number) => { if (b - a > 0.01 && y1 - y0 > 0.01) put(box(b - a, y1 - y0, t, wall), (a + b) / 2, (y0 + y1) / 2, -t / 2); };
    if (!hole) { part(floor, h); continue; }
    part(floor, hole.y0); part(hole.y1, h);
    if (hole.glazed !== false) put(box(b - a, hole.y1 - hole.y0, 0.02, glass), (a + b) / 2, (hole.y0 + hole.y1) / 2, -0.07);
  }
}
/** Frame and bars round a hole. */
function sash(put: Put, q: Hole, m: THREE.Material, bars: number[] = []) {
  const cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2;
  for (const y of [q.y0, q.y1]) put(box(q.x1 - q.x0 + 0.12, 0.09, 0.14, m), cx, y, -0.04);
  for (const x of [q.x0, q.x1, ...bars]) put(box(0.07, q.y1 - q.y0, 0.14, m), x, cy, -0.04);
}
function door(put: Put, x: number, m: THREE.Material, pane = true) {
  const F = BOOTH.floor;
  put(box(1.34, 2.68, 0.1, M(CREAM, 0.7)), x, F + 1.34, 0);
  put(box(1.14, 2.56, 0.08, m), x, F + 1.28, 0.03);
  if (pane) { put(box(0.78, 1.45, 0.03, M(0xffe7bd, 0.3)), x, F + 1.65, 0.065); put(box(0.05, 1.45, 0.04, m), x, F + 1.65, 0.075); put(box(0.78, 0.05, 0.04, m), x, F + 1.65, 0.075); }
  put(cyl(0.018, 0.018, 0.4, M(0xd8b56a, 0.3, 0.7), 8), x + 0.46, F + 1.1, 0.12);
  put(box(1.5, 0.11, 0.5, M(0x9a9488, 0.9)), x, 0.055, 0.28);
}
const posts = (put: Put, w: number, h: number, m: THREE.Material) => { for (const s of [-1, 1]) { put(cyl(0.06, 0.06, h, m, 12), (s * w) / 2, h / 2, BOOTH.post); put(cyl(0.1, 0.12, 0.1, m, 12), (s * w) / 2, 0.05, BOOTH.post); } };
/** The booth's live screen (booths.ts), in a dark frame. */
function screen(put: Put, id: string, tex: THREE.Texture | undefined, x: number, y: number, z: number, w: number) {
  put(box(w + 0.16, w / 1.6 + 0.16, 0.06, M(0x0b1224, 0.45, 0.35)), x, y, z - 0.045);
  if (tex) put(new THREE.Mesh(new THREE.PlaneGeometry(w, w / 1.6), new THREE.MeshBasicMaterial({ map: tex })), x, y, z).name = `booth-${id}`;
}

// ---------- stemma: the music shop ----------
/** The outline of an electric guitar's body, 1 tall, its neck toward +y from (0, 0.5). */
function guitarBody() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5); s.bezierCurveTo(0.3, -0.5, 0.42, -0.36, 0.38, -0.17); s.bezierCurveTo(0.35, -0.03, 0.25, 0.02, 0.27, 0.14);
  s.bezierCurveTo(0.29, 0.27, 0.34, 0.36, 0.27, 0.44); s.bezierCurveTo(0.2, 0.49, 0.13, 0.36, 0.07, 0.3); s.lineTo(-0.07, 0.3);
  s.bezierCurveTo(-0.12, 0.4, -0.2, 0.56, -0.29, 0.53); s.bezierCurveTo(-0.37, 0.49, -0.29, 0.3, -0.28, 0.16); s.bezierCurveTo(-0.27, 0.03, -0.36, -0.03, -0.38, -0.17); s.bezierCurveTo(-0.42, -0.36, -0.3, -0.5, 0, -0.5);
  return s;
}
/** An electric guitar standing on end, `tall` from the strap button to the tuners. Faces +z, its middle at the body's. */
export function makeGuitar(color: number, tall: number) {
  const g = new THREE.Group(), k = tall / 2.35, paint = M(color, 0.25), pale = M(0xfff3d8, 0.4), neckM = M(0xa97d54, 0.5), ink = dark();
  const add = (o: THREE.Mesh, x: number, y: number, z: number, rz = 0) => { o.position.set(x * k, y * k, z * k); o.rotation.z = rz; g.add(o); return o; };
  const B = (w: number, h: number, d: number, m: THREE.Material) => box(w * k, h * k, d * k, m);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(guitarBody(), { depth: 0.11, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, -0.055).scale(k, k, k), paint);
  g.add(body);
  const plate = new THREE.Mesh(new THREE.ShapeGeometry(guitarBody(), 8).scale(0.62 * k, 0.62 * k, 1), pale); plate.position.set(0.035 * k, -0.03 * k, 0.088 * k); g.add(plate);
  add(B(0.13, 1.25, 0.06, neckM), 0, 0.86, 0.06); add(B(0.115, 1.2, 0.02, M(0x3a2418, 0.5)), 0, 0.86, 0.095);
  for (let i = 0; i < 9; i++) add(B(0.115, 0.01, 0.006, steel()), 0, 0.4 + 1.08 * (1 - 0.885 ** i), 0.107);
  for (const y of [-0.1, 0.07, 0.22]) add(B(0.17, 0.055, 0.03, ink), 0, y, 0.1);
  add(B(0.2, 0.06, 0.04, steel()), 0, -0.24, 0.1);
  add(B(0.18, 0.34, 0.045, paint), 0, 1.66, 0.045, 0.06);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(sphere(0.025 * k, steel(), 8, 6), s * 0.115, 1.55 + i * 0.1, 0.045);
  for (const x of [0.17, 0.25]) { const n = cyl(0.03 * k, 0.03 * k, 0.03 * k, ink, 12); n.rotation.x = Math.PI / 2; n.position.set(x * k, (-0.28 + (x - 0.17) * 0.6) * k, 0.1 * k); g.add(n); }
  for (const x of [-0.035, -0.012, 0.012, 0.035]) add(B(0.005, 1.85, 0.004, steel()), x, 0.68, 0.118);
  return g;
}

/** A drum kit facing +z, its middle under the bass drum. */
function drumKit() {
  const { g, put } = frame(), shell = M(0xe5487a, 0.3), skin = M(0xf4f1ea, 0.7), chrome = steel(), brass = M(0xd9b04a, 0.25, 0.85);
  const drum = (r: number, h: number, x: number, y: number, z: number, rx: number) => { const d = new THREE.Group(), a = cyl(r, r, h, shell, 24), b = cyl(r * 0.97, r * 0.97, h + 0.012, skin, 24); d.add(a, b); for (const s of [-1, 1]) { const rim = cyl(r + 0.012, r + 0.012, 0.022, chrome, 24); rim.position.y = (s * h) / 2; d.add(rim); } put(d, x, y, z, rx); };
  drum(0.3, 0.4, 0, 0.31, 0, Math.PI / 2); drum(0.15, 0.17, -0.19, 0.76, -0.06, 0.35); drum(0.17, 0.19, 0.2, 0.75, -0.06, 0.35); drum(0.21, 0.32, 0.5, 0.33, -0.36, 0); drum(0.18, 0.13, -0.46, 0.58, -0.36, 0.05);
  const name = picture(0.5, 0.16, (c, w, h) => { c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#0f5f66'; c.font = `800 ${h * 0.9}px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('stemma', w / 2, h / 2); }, 192); put(name, 0, 0.31, 0.208);
  for (const [x, y, z, r, a] of [[-0.62, 1.12, -0.16, 0.23, 0.2], [0.66, 1.18, -0.2, 0.26, -0.22], [-0.74, 0.82, -0.46, 0.17, 0]]) { put(cyl(0.012, 0.012, y, chrome, 6), x, y / 2, z); put(cyl(r, r, 0.008, brass, 24), x, y, z, 0.1, 0, a); put(cyl(0.05, 0.06, 0.025, brass, 12), x, y + 0.012, z, 0.1, 0, a); }
  put(cyl(0.16, 0.16, 0.07, dark(), 16), 0.02, 0.52, -0.72); put(cyl(0.02, 0.02, 0.5, chrome, 8), 0.02, 0.25, -0.72);
  return g;
}

function amp(w: number, h: number) {
  const { g, put } = frame();
  put(box(w, h, 0.32, M(0x1b1b1f, 0.7)), 0, h / 2, 0); put(box(w - 0.06, h - 0.2, 0.02, M(0x6b5a44, 0.95)), 0, h / 2 - 0.06, 0.16); put(box(w - 0.06, 0.1, 0.02, M(0xd8b56a, 0.4, 0.4)), 0, h - 0.07, 0.165);
  for (let i = 0; i < 5; i++) put(cyl(0.016, 0.016, 0.02, dark(), 10), -w / 2 + 0.12 + i * 0.075, h - 0.07, 0.185, Math.PI / 2);
  return g;
}

function musicShop(w: number, tex?: THREE.Texture): BuiltBooth {
  const { g, put } = frame(), { h: H, floor: F, room } = BOOTH, teal = M(0x117f80, 0.5), turquoise = M(0x1fc9b7, 0.45), ivory = M(0xf7f2e6, 0.35), black = M(0x17171b, 0.3), walnut = M(0x6b4128, 0.6);
  const window0: Hole = { x0: -4.65, x1: 2.55, y0: 0.5, y1: 3.0 };
  shell(put, w, [window0], teal, M(0x0f5f66, 0.7), 0x8a4f3a, 0x8c6442);
  sash(put, window0, walnut, [-2.4, 0.02]);
  door(put, 3.55, turquoise);
  put(box(7.4, 0.1, 0.34, walnut), -1.05, 0.48, 0.06);
  // The canopy is a keyboard, hanging over the front.
  put(box(w + 0.6, 0.24, BOOTH.depth + 2.2, teal), 0, H + 0.12, -BOOTH.depth / 2 + 1.1);
  const KEYS = 22, kw = (w + 0.6) / KEYS;
  for (let i = 0; i < KEYS; i++) {
    const x = -(w + 0.6) / 2 + kw * (i + 0.5);
    put(box(kw - 0.025, 0.86, 0.12, ivory), x, H - 0.2, 2.24); put(box(kw - 0.025, 0.12, 0.86, ivory), x, H + 0.29, 1.84);
    if (![2, 6].includes(i % 7) && i < KEYS - 1) { put(box(kw * 0.58, 0.5, 0.1, black), x + kw / 2, H - 0.0, 2.33); put(box(kw * 0.58, 0.1, 0.72, black), x + kw / 2, H + 0.38, 1.95); }
  }
  posts(put, w, H, walnut);
  // On the roof: the name, a record that turns, and a guitar twice as tall as anybody.
  put(box(5.1, 1.36, 0.14, walnut), -0.55, H + 1.3, 1.1); put(lettering('stemma', 4.9, 1.16, '#0f5f66', '#fff3d8', 180), -0.55, H + 1.3, 1.18);
  for (const x of [-2.5, 1.4]) put(cyl(0.05, 0.05, 0.9, steel(), 8), x, H + 0.55, 1.0);
  const record = new THREE.Group(), disc = (r: number, d: number, m: THREE.Material, z: number, seg = 40) => { const c = cyl(r, r, d, m, seg); c.rotation.x = Math.PI / 2; c.position.z = z; record.add(c); };
  disc(0.95, 0.05, M(0x111114, 0.22, 0.1), 0, 56); for (const r of [0.86, 0.72, 0.58]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 5, 56), M(0x3a3a42, 0.2)); ring.position.z = 0.026; record.add(ring); }
  const label = picture(0.68, 0.68, (c, W) => { c.clearRect(0, 0, W, W); c.fillStyle = '#1fc9b7'; c.beginPath(); c.arc(W / 2, W / 2, W / 2, 0, 7); c.fill(); c.fillStyle = '#ffb020'; c.beginPath(); c.moveTo(W / 2, W / 2); c.arc(W / 2, W / 2, W / 2, -0.5, 1.1); c.fill(); c.fillStyle = '#e5487a'; c.beginPath(); c.moveTo(W / 2, W / 2); c.arc(W / 2, W / 2, W / 2, 1.1, 2.4); c.fill(); c.fillStyle = '#fff3d8'; c.beginPath(); c.arc(W / 2, W / 2, W * 0.2, 0, 7); c.fill(); }, 128);
  (label.material as THREE.MeshStandardMaterial).transparent = true; label.position.z = 0.03; record.add(label); disc(0.03, 0.08, black, 0, 10);
  record.userData.dynamic = true; put(record, -4.05, H + 1.38, 1.3);
  const giant = makeGuitar(0xd9403a, 4.3); put(giant, 3.55, H + 1.28, 0.9, 0, -0.12, -0.3);
  g.add(rod(V(3.6, H + 0.2, -0.4), V(3.9, H + 2.4, 0.78), 0.04, steel(), 8));
  // In the shop.
  [0xd9403a, 0x3d73c7, 0xffb020, 0xf4f1ea, 0x1fc9b7, 0x2a1a14].forEach((c, i) => put(makeGuitar(c, 1.02), [-4.2, -3.55, -2.95, 0.55, 1.2, 1.85][i], 1.95, -room + 0.14));
  screen(put, 'stemma', tex, -1.2, 1.85, -0.34, 2.15);
  for (const s of [-1, 1]) put(cyl(0.012, 0.012, 0.9, steel(), 6), -1.2 + s * 0.8, 3.0, -0.38);
  put(drumKit(), 1.65, F, -1.15, 0, -0.3);
  put(amp(0.62, 0.62), -4.15, F, -2.5, 0, 0.3); put(amp(0.5, 0.45), -4.15, F + 0.62, -2.5, 0, 0.3); put(amp(0.55, 0.55), 2.2, F, -2.65);
  // A stage piano under the screen.
  put(box(1.3, 0.1, 0.34, black), -1.25, F + 0.72, -0.85); put(box(1.2, 0.02, 0.16, ivory), -1.25, F + 0.78, -0.95);
  for (let i = 0; i < 12; i++) if (![2, 6, 9].includes(i % 12)) put(box(0.03, 0.02, 0.09, black), -1.78 + i * 0.097, F + 0.795, -0.91);
  for (const s of [-1, 1]) { g.add(rod(V(-1.25 - s * 0.45, F, -0.85), V(-1.25 + s * 0.45, F + 0.68, -0.85), 0.018, steel(), 6)); }
  // Where the four levels stand in the window (level.ts).
  put(box(1.75, 0.08, 0.26, dark()), -3.02, 0.56, 0.1);
  // Crates of records to leaf through, by the door.
  const covers = [0x1fc9b7, 0xffb020, 0xe5487a, 0xf4f1ea, 0x3d73c7, 0x8bcb3c, 0x8f7bff];
  for (const [c, x] of [-3.35, -2.6].entries()) { put(box(0.62, 0.5, 0.46, M(0xa97d54, 0.85)), x, 0.25, 0.62); for (let i = 0; i < 9; i++) put(box(0.52, 0.34, 0.018, M(covers[(i * 3 + c * 2) % 7], 0.6)), x, 0.5, 0.45 + i * 0.042, -0.18); }
  return { group: shadowed(g), juts: [{ x0: -3.7, x1: -2.25, z0: 0, z1: 0.86, top: 0.72 }, { x0: -4.75, x1: 2.65, z0: 0, z1: 0.24, top: 1 }], parts: { record } };
}

// ---------- Coriolis: the LED gallery ----------
const DOTS: Record<string, string[]> = {
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'], O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  I: ['111', '010', '010', '010', '010', '010', '111'], L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'], S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
};
const night = (u: number, v: number, seed: number) => {
  // An aurora over hills, one LED at a time: how bright and what hue at (u, v), v down.
  const wave = 0.3 + 0.1 * Math.sin(u * 7 + seed) + 0.05 * Math.sin(u * 17 + seed * 2), up = (v - wave) / 0.36, ray = 0.72 + 0.28 * Math.sin(u * 46 + Math.sin(u * 9 + seed) * 3);
  return up > 0 && up < 1 ? { l: (1 - up) * ray * Math.min(1, up * 9), h: 150 + 130 * (1 - up) ** 2 } : up <= 0 && up > -0.35 ? { l: (1 + up / 0.35) ** 2 * ray * 0.5, h: 285 } : { l: 0, h: 0 };
};
function ledPanel(w: number, h: number, seed: number) {
  const px = 9, nx = Math.round(w / 0.055), ny = Math.round(h / 0.055);
  const map = paintTexture((c) => {
    c.fillStyle = '#06080f'; c.fillRect(0, 0, nx * px, ny * px);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = i / nx, v = j / ny, hill = 0.83 + 0.05 * Math.sin(u * 5 + seed * 1.7) + 0.03 * Math.sin(u * 13), a = night(u, v, seed), star = v < 0.6 && (i * 73 + j * 151 + Math.round(seed * 37)) % 97 === 0;
      c.fillStyle = v > hill ? `hsl(165 60% ${v - hill < 0.03 ? 26 : 9}%)` : a.l > 0.05 ? `hsl(${a.h} 85% ${10 + a.l * 52}%)` : star ? '#cfe6ff' : '#0c1326';
      c.beginPath(); c.arc((i + 0.5) * px, (j + 0.5) * px, px * 0.38, 0, 7); c.fill();
    }
  }, nx * px, ny * px);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
}

function ledGallery(w: number): BuiltBooth {
  const { g, put } = frame(), H = BOOTH.h, black = M(0x0b0f1c, 0.35, 0.3), panel = M(0x161d33, 0.55, 0.2), mint = basic(0x5eea8c), teal = basic(0x38d6d0), violet = basic(0xa67bff);
  put(box(w, H + 0.5, BOOTH.depth, black), 0, (H + 0.5) / 2, -BOOTH.depth / 2);
  // Ribbed sides, a line of light down every corner.
  for (const s of [-1, 1]) { for (let i = 0; i < 14; i++) put(box(0.05, H + 0.1, 0.2, panel), s * (w / 2 + 0.02), (H + 0.1) / 2 + 0.1, -0.5 - i * 0.48); put(box(0.05, H + 0.3, 0.05, teal), s * (w / 2), (H + 0.5) / 2, 0.02); }
  // The wall itself hangs in the middle (level.ts); pictures of LEDs to both sides, lit frames round all three.
  for (const s of [-1, 1]) { put(ledPanel(2.1, 3.3, s > 0 ? 2.2 : 0.4), s * 3.55, 2.3, 0.04); }
  const ring = (cx: number, cy: number, rw: number, rh: number, m: THREE.Material, z: number) => { for (const s of [-1, 1]) { put(box(rw + 0.05, 0.05, 0.05, m), cx, cy + (s * rh) / 2, z); put(box(0.05, rh, 0.05, m), cx + (s * rw) / 2, cy, z); } };
  ring(-3.55, 2.3, 2.2, 3.4, violet, 0.05); ring(3.55, 2.3, 2.2, 3.4, violet, 0.05); ring(0, 2.3, 4.56, 4.16, mint, 0.16);
  // A thin black canopy edged in light, its soffit full of small lamps.
  put(box(w + 0.5, 0.14, 2.3, black), 0, H + 0.53, 1.15); put(box(w + 0.52, 0.05, 0.05, mint), 0, H + 0.53, 2.31); for (const s of [-1, 1]) put(box(0.05, 0.05, 2.3, teal), s * (w / 2 + 0.26), H + 0.53, 1.15);
  for (let i = 0; i < 16; i++) put(box(0.07, 0.02, 0.07, basic(0xdff7ff)), -w / 2 + 0.4 + (i % 8) * ((w - 0.8) / 7), H + 0.45, i < 8 ? 0.7 : 1.6);
  posts(put, w, H + 0.46, black);
  // The name, in dots.
  const text = 'CORIOLIS', cols = [...text].reduce((n, c) => n + DOTS[c][0].length + 1, -1), name = picture(6.4, 1.15, (c, W, Hh) => {
    c.fillStyle = '#070b16'; c.fillRect(0, 0, W, Hh); const d = (W * 0.92) / cols, x0 = W * 0.04, y0 = (Hh - 7 * d) / 2; let at = 0;
    for (let j = -2; j < 9; j++) for (let i = -2; i < cols + 2; i++) { c.fillStyle = '#121a30'; c.beginPath(); c.arc(x0 + (i + 0.5) * d, y0 + (j + 0.5) * d, d * 0.34, 0, 7); c.fill(); }
    for (const ch of text) { DOTS[ch].forEach((row, j) => [...row].forEach((on, i) => { if (on === '1') { c.fillStyle = `hsl(${140 + ((at + i) / cols) * 130} 85% 66%)`; c.beginPath(); c.arc(x0 + (at + i + 0.5) * d, y0 + (j + 0.5) * d, d * 0.44, 0, 7); c.fill(); } })); at += DOTS[ch][0].length + 1; }
  }, 1024, true);
  put(box(6.56, 1.3, 0.12, black), 0, H + 1.28, 2.0); put(name, 0, H + 1.28, 2.07);
  for (const s of [-1, 1]) put(cyl(0.04, 0.04, 0.5, black, 8), s * 2.6, H + 0.75, 1.96);
  // Northern lights over the roof.
  const aurora: THREE.Texture[] = [];
  [[0.2, 2.5, 0], [-1.7, 3.1, 1.9], [-3.6, 2.7, 4]].forEach(([z, tall, seed], k) => {
    const geo = new THREE.PlaneGeometry(w - 1.2 + k * 0.5, tall, 60, 6), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), v = p.getY(i) / tall + 0.5; p.setZ(i, 0.55 * Math.sin(x * 0.9 + seed) + 0.22 * Math.sin(x * 2.3 + seed * 2) + v * 0.35); p.setY(i, p.getY(i) + 0.28 * Math.sin(x * 0.7 + seed)); }
    const map = paintTexture((c, W, h2) => { const img = c.createImageData(W, h2); for (let y = 0; y < h2; y++) for (let x = 0; x < W; x++) { const u = x / W, v = 1 - y / h2, ray = 0.5 + 0.28 * Math.sin(u * Math.PI * 2 * 9 + 2 * Math.sin(u * Math.PI * 4 + seed)) + 0.2 * Math.sin(u * Math.PI * 2 * 23 + seed), a = Math.max(0, ray) * Math.min(1, v * 7) * (1 - v) ** 1.3, o = (x + y * W) * 4, q = v * 1.25; img.data[o] = 60 + 130 * q; img.data[o + 1] = 240 - 130 * q; img.data[o + 2] = 150 + 100 * q; img.data[o + 3] = 235 * a; } c.putImageData(img, 0, 0); }, 512, 64);
    map.wrapS = THREE.RepeatWrapping; aurora.push(map);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.userData.dynamic = true;
    put(m, 0, H + 0.5 + tall / 2 + (k ? 0.1 : 1.0), z - 0.3);
  });
  shadowed(g); g.traverse((o) => { if ((o as THREE.Mesh).isMesh && ((o as THREE.Mesh).material as THREE.Material).transparent) o.castShadow = false; });
  return { group: g, juts: [{ x0: -2.35, x1: 2.35, z0: 0, z1: 0.3, top: BOOTH.h }], parts: { aurora } };
}

// ---------- About: the café ----------
const mug = (r: number, color: number) => { const { g, put } = frame(), m = M(color, 0.35); put(cyl(r, r * 0.8, r * 1.9, m, 16), 0, r * 0.95, 0); put(new THREE.Mesh(new THREE.TorusGeometry(r * 0.55, r * 0.17, 6, 14), m), r * 1.1, r, 0); return g; };
function coffeeMachine() {
  const { g, put } = frame(), chrome = steel(), red = M(0xc4363f, 0.3);
  put(box(0.95, 0.16, 0.5, chrome), 0, 0.08, 0); put(box(0.95, 0.3, 0.3, red), 0, 0.4, -0.08); put(box(0.95, 0.06, 0.5, chrome), 0, 0.58, 0);
  for (const s of [-1, 1]) { put(box(0.05, 0.5, 0.5, chrome), s * 0.46, 0.3, 0); put(cyl(0.045, 0.045, 0.08, chrome, 12), s * 0.22, 0.34, 0.16); put(cyl(0.014, 0.018, 0.2, M(0x1b1b1f, 0.5), 8), s * 0.22, 0.3, 0.28, Math.PI / 2); }
  for (let i = 0; i < 6; i++) put(mug(0.035, 0xf4f1ea), -0.33 + i * 0.13, 0.61, 0.02);
  return g;
}
function cafe(w: number, tex?: THREE.Texture): BuiltBooth {
  const { g, put } = frame(), { h: H, floor: F, room } = BOOTH, leaf = M(0x5f9c33, 0.5), cream = M(CREAM, 0.85), wood = M(0x8c5a34, 0.65), deep = M(0x2f5a3a, 0.6);
  const hatch: Hole = { x0: -1.35, x1: 2.4, y0: 1.12, y1: 2.85, glazed: false };
  shell(put, w, [hatch], cream, M(0xe6dcc6, 0.9), 0x9c6a44, 0xb98a58);
  sash(put, hatch, deep); door(put, 3.55, leaf);
  // Green tiles up to the counter.
  const tiles = picture(w - 0.02, 0.84, (c, W, Hh) => { const s = Hh / 4; c.fillStyle = '#e9e2cf'; c.fillRect(0, 0, W, Hh); for (let j = 0; j < 4; j++) for (let i = -1; i < W / s / 1.9; i++) { c.fillStyle = `hsl(${98 + ((i * 7 + j * 5) % 9)} 42% ${34 + ((i * 11 + j * 7) % 8)}%)`; c.fillRect((i + (j % 2) / 2) * s * 1.9 + 2, j * s + 2, s * 1.9 - 4, s - 4); } }, 1024); put(tiles, 0, F + 0.42, 0.015);
  // The counter, with cakes under glass and the machine behind.
  put(box(3.95, 0.08, 0.72, wood), 0.52, 1.12, 0.1); for (const x of [-1.2, 0.5, 2.2]) put(box(0.07, 0.3, 0.28, wood), x, 0.95, 0.24, 0.5);
  put(coffeeMachine(), 1.65, 1.16, -0.4, 0, Math.PI);
  put(box(1.05, 0.03, 0.34, M(0xf4f1ea, 0.4)), -0.65, 1.18, 0.06); put(box(1.05, 0.34, 0.36, glass), -0.65, 1.34, 0.06);
  [0xc98a4a, 0xe5a0b4, 0x6b3a22, 0xc98a4a, 0xf0d080, 0xd9403a].forEach((c, i) => { const x = -1.02 + (i % 3) * 0.36, y = 1.2 + Math.floor(i / 3) * 0.16; if (i === 3) put(box(0.95, 0.012, 0.3, steel()), -0.65, y - 0.012, 0.06); for (const z of [-0.02, 0.14]) put(i % 3 === 0 ? new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.028, 8, 14, 4.4), M(c, 0.7)) : cyl(0.055, 0.045, 0.06, M(c, 0.7), 14), x, y + 0.035, z, i % 3 === 0 ? Math.PI / 2 : 0, i); });
  put(mug(0.045, 0x8bcb3c), 0.25, 1.16, 0.2, 0, 0.6); put(mug(0.045, 0xf4f1ea), 0.5, 1.16, 0.12, 0, -0.9);
  // Shelves of cups, jars and plants behind, and lamps over the counter.
  const jar = [0x3a2014, 0xc98a4a, 0x8bcb3c, 0xe5487a, 0x6b3a22];
  for (const [r, y] of [1.75, 2.25, 2.75].entries()) { put(box(4.3, 0.05, 0.28, wood), 0.4, y, -room + 0.2); for (let i = 0; i < 13; i++) { const x = -1.55 + i * 0.325; if ((i + r) % 4 === 0) { put(cyl(0.07, 0.055, 0.12, M(0xc4604a, 0.9), 12), x, y + 0.085, -room + 0.22); for (let k = 0; k < 4; k++) put(sphere(0.07, deep, 7, 5), x + Math.cos(k * 1.6) * 0.05, y + 0.19 + (k % 2) * 0.05, -room + 0.22 + Math.sin(k * 1.6) * 0.05); } else if ((i + r) % 2) put(mug(0.055, i % 3 ? 0xf4f1ea : 0x8bcb3c), x, y + 0.025, -room + 0.22, 0, 0.7); else put(cyl(0.06, 0.06, 0.2, M(jar[(i + r) % 5], 0.5), 12), x, y + 0.125, -room + 0.22); } }
  for (const x of [-0.7, 0.5, 1.7]) { put(cyl(0.006, 0.006, 0.9, dark(), 5), x, 3.15, -0.55); put(new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.16, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x5f9c33, roughness: 0.5, side: THREE.DoubleSide })), x, 2.68, -0.55); put(sphere(0.055, basic(0xffe3ad), 10, 8), x, 2.61, -0.55); }
  // The blackboard.
  screen(put, 'about', tex, -3.02, 2.0, 0.07, 2.7); put(box(3.0, 0.07, 0.09, wood), -3.02, 1.07, 0.06); put(box(3.0, 0.07, 0.09, wood), -3.02, 2.93, 0.06);
  // A striped awning with a scalloped edge.
  const TOP = 3.62, LOW = 3.02, OUT = 2.25, n = 18, sw = (w + 0.5) / n, len = Math.hypot(OUT, TOP - LOW), tilt = Math.atan2(TOP - LOW, OUT), stripe = [M(0x5f9c33, 0.85), M(0xf7f2e6, 0.85)];
  for (let i = 0; i < n; i++) { const x = -(w + 0.5) / 2 + sw * (i + 0.5); put(box(sw, 0.035, len, stripe[i % 2]), x, (TOP + LOW) / 2, OUT / 2, tilt); put(box(sw, 0.2, 0.03, stripe[i % 2]), x, LOW - 0.1, OUT); put(cyl(sw / 2, sw / 2, 0.03, stripe[i % 2], 20), x, LOW - 0.2, OUT, Math.PI / 2); }
  posts(put, w, LOW, M(0xf4f1ea, 0.5, 0.2));
  put(box(w + 0.4, 0.26, BOOTH.depth + 0.5, M(0xd9cdb4, 0.85)), 0, H + 0.13, -BOOTH.depth / 2 + 0.05); put(box(w + 0.5, 0.1, BOOTH.depth + 0.6, deep), 0, H + 0.3, -BOOTH.depth / 2 + 0.05);
  // The name, and a cup of coffee for the whole beach.
  put(box(4.9, 1.3, 0.14, deep), -1.9, H + 1.12, -0.1); put(lettering('ABOUT', 3.2, 1.1, '#2f5a3a', '#fff3d8', 180), -2.65, H + 1.12, -0.02); put(lettering('CAFÉ', 1.45, 0.62, '#2f5a3a', '#b6e06a', 220), -0.28, H + 1.06, -0.02);
  const cx = 2.7, cz = -1.3, y0 = H + 0.36, white = M(0xfaf6ec, 0.25);
  put(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.7, 0], [1.3, 0.1], [1.85, 0.26], [1.87, 0.32], [1.3, 0.2], [0, 0.16]].map(([x, y]) => new THREE.Vector2(x, y)), 48), white), cx, y0, cz);
  put(new THREE.Mesh(new THREE.LatheGeometry([[0, 0.16], [0.6, 0.16], [0.66, 0.3], [0.98, 0.62], [1.2, 1.1], [1.28, 1.7], [1.22, 1.72], [1.14, 1.5], [0, 1.5]].map(([x, y]) => new THREE.Vector2(x, y)), 48), white), cx, y0, cz);
  put(cyl(1.245, 1.215, 0.26, leaf, 48), cx, y0 + 1.2, cz); put(cyl(1.15, 1.15, 0.03, M(0x4a2a18, 0.3), 40), cx, y0 + 1.52, cz);
  // A leaf drawn in the milk.
  for (let i = 0; i < 5; i++) { const s = 0.62 - i * 0.11; put(new THREE.Mesh(new THREE.TorusGeometry(s * 0.6, 0.045, 6, 20, Math.PI), M(0xf0dcc0, 0.5)), cx, y0 + 1.54, cz + 0.45 - i * 0.24, -Math.PI / 2).scale.z = 0.25; }
  put(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 10, 24), white), cx + 1.5, y0 + 1.0, cz).scale.x = 0.85;
  const steam = [-0.45, 0, 0.45].map((dx, i) => { const pts = Array.from({ length: 9 }, (_, k) => V(0.16 * Math.sin(k * 0.95 + i * 2), k * 0.2, 0.05 * Math.cos(k + i))), m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.055, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 1, depthWrite: false })); m.userData.dynamic = true; return put(m, cx + dx, y0 + 1.65, cz); });
  return { group: shadowed(g), juts: [{ x0: -1.5, x1: 2.55, z0: 0, z1: 0.46, top: 1.25 }], parts: { steam } };
}

// ---------- Blog: the newsstand ----------
/** A magazine cover: a masthead, a picture and some lines. */
const COVERS = [0xe5487a, 0x3d73c7, 0xffb020, 0x1fc9b7, 0xf4f1ea, 0x8f7bff, 0xd9403a, 0x8bcb3c];
function coverSheet() {
  return paintTexture((c, W, H) => { const w = W / 8, h = H / 2; for (let n = 0; n < 16; n++) { const x = (n % 8) * w, y = Math.floor(n / 8) * h, hue = (i: number) => `#${COVERS[i % 8].toString(16).padStart(6, '0')}`;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = hue(n * 3); c.fillRect(x, y, w, h); c.fillStyle = n % 3 ? '#fff7e6' : '#14203d'; c.fillRect(x + w * 0.08, y + h * 0.06, w * 0.84, h * 0.13);
    c.fillStyle = hue(n * 5 + 2); if (n % 4 === 0) { c.beginPath(); c.arc(x + w * 0.5, y + h * 0.56, w * 0.3, 0, 7); c.fill(); } else if (n % 4 === 1) { c.beginPath(); c.moveTo(x + w * 0.1, y + h * 0.85); c.lineTo(x + w * 0.45, y + h * 0.3); c.lineTo(x + w * 0.9, y + h * 0.85); c.fill(); } else if (n % 4 === 2) { for (let k = 0; k < 4; k++) c.fillRect(x + w * (0.12 + k * 0.21), y + h * (0.75 - k * 0.12), w * 0.15, h * (0.1 + k * 0.12)); } else c.fillRect(x + w * 0.15, y + h * 0.3, w * 0.7, h * 0.4);
    c.fillStyle = 'rgba(20,26,44,0.75)'; for (let k = 0; k < 2; k++) c.fillRect(x + w * 0.1, y + h * (0.88 + k * 0.045), w * (0.6 - k * 0.2), h * 0.022); c.restore(); } }, 1024, 340);
}
function newsstand(w: number, tex?: THREE.Texture): BuiltBooth {
  const { g, put } = frame(), { h: H, floor: F, room } = BOOTH, pink = M(0xd23b6b, 0.5), wood = M(0xa9764a, 0.7), cream = M(0xf6efe0, 0.85), ink = dark(), sheet = coverSheet(), glossy = new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.45 });
  const mag = (n: number, mw: number, x: number, y: number, z: number, rx = 0, ry = 0) => { const geo = new THREE.PlaneGeometry(mw, mw * 1.33), uv = geo.attributes.uv, k = n % 16; for (let i = 0; i < 4; i++) uv.setXY(i, ((k % 8) + uv.getX(i)) / 8, (1 - Math.floor(k / 8) + uv.getY(i)) / 2); put(new THREE.Mesh(geo, glossy), x, y, z, rx, ry); };
  const hatch: Hole = { x0: 0.62, x1: 2.72, y0: 1.06, y1: 2.9, glazed: false };
  shell(put, w, [hatch], pink, M(0xb5325b, 0.7), 0x8a5a3c, 0xa9764a);
  sash(put, hatch, cream);
  // The front page of the day.
  screen(put, 'blog', tex, -1.25, 2.08, 0.07, 2.95);
  // Racks below it, three deep, and piles of papers tied with string.
  put(box(3.2, 1.06, 0.06, wood), -1.25, 0.55, 0.2, -0.3); for (const s of [-1, 1]) put(box(0.05, 1.0, 0.42, wood), -1.25 + s * 1.6, 0.5, 0.22);
  for (let r = 0; r < 3; r++) { const y = 0.24 + r * 0.33, z = 0.34 - r * 0.1; put(box(3.15, 0.07, 0.03, wood), -1.25, y - 0.13, z + 0.06, -0.3); for (let i = 0; i < 11; i++) mag(i * 5 + r * 3, 0.235, -2.62 + i * 0.274, y, z + 0.02, -0.3); }
  // The counter and what is behind it.
  put(box(2.35, 0.08, 0.6, wood), 1.67, 1.05, 0.12); put(box(2.2, 0.8, 0.06, cream), 1.67, F + 0.42, 0.03);
  for (let i = 0; i < 7; i++) mag(i * 3 + 1, 0.25, 0.78 + i * 0.295, 0.78, 0.075); for (let i = 0; i < 7; i++) mag(i * 7 + 2, 0.25, 0.78 + i * 0.295, 0.42, 0.075);
  [[0.85, 5], [1.25, 3], [2.5, 6]].forEach(([x, n], k) => { for (let i = 0; i < n; i++) put(box(0.3, 0.018, 0.4, M(i % 3 ? 0xf1ead9 : 0xdcd3bf, 0.95)), x + ((i * 7) % 3) * 0.006, 1.1 + i * 0.019, 0.14, 0, k * 0.15 + i * 0.02); mag(k * 6 + 3, 0.28, x, 1.1 + n * 0.019 - 0.006, 0.14, -Math.PI / 2, 0); });
  for (let r = 0; r < 4; r++) { put(box(w - 0.5, 0.03, 0.2, wood), 0, 1.05 + r * 0.5, -room + 0.14); for (let i = 0; i < 17; i++) mag(i * 5 + r * 7, 0.28, -2.55 + i * 0.32, 1.27 + r * 0.5, -room + 0.17, -0.12); }
  // Papers pegged along the top of the hatch.
  g.add(rod(V(0.66, 2.78, 0.06), V(2.68, 2.78, 0.06), 0.008, ink, 5)); for (let i = 0; i < 6; i++) mag(i * 7 + 4, 0.27, 0.86 + i * 0.325, 2.58, 0.07, 0.04);
  for (const [x, n] of [[-2.35, 9], [-1.9, 6]]) for (let i = 0; i < n; i++) put(box(0.38, 0.034, 0.3, M(i % 2 ? 0xf1ead9 : 0xd9cfb9, 0.95)), x, 0.02 + i * 0.035, 0.92, 0, 0.1 + i * 0.01);
  // A rack of postcards that turns.
  put(cyl(0.03, 0.03, 1.6, steel(), 8), 2.35, 0.8, 0.85); put(cyl(0.22, 0.26, 0.05, ink, 18), 2.35, 0.03, 0.85); for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.2; mag(r * 5 + k * 3, 0.15, 2.35 + Math.sin(a) * 0.17, 0.62 + r * 0.26, 0.85 + Math.cos(a) * 0.17, 0, a); }
  // The roof is a book lying open on its face.
  const half = w / 2 + 0.75, rise = 1.5, slope = Math.atan2(rise, half), slant = Math.hypot(half, rise), long = BOOTH.depth + 2.7, mz = -BOOTH.depth / 2 + 1.15, E = H - 0.3;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) put(box(slant - 0.12 - i * 0.05, 0.065, long - 0.3 - i * 0.05, M(i % 2 ? 0xfbf6ea : 0xe6dcc6, 0.95)), (s * half) / 2, E + rise / 2 - 0.02 - i * 0.07, mz, 0, 0, -s * slope);
    put(box(slant, 0.09, long, pink), (s * half) / 2, E + rise / 2 + 0.06, mz, 0, 0, -s * slope);
    put(box(0.5, 0.02, long + 0.01, M(0xffb020, 0.5)), s * (half - 0.45) , E + rise * (0.45 / half) + 0.115, mz, 0, 0, -s * slope);
  }
  put(cyl(0.2, 0.2, long + 0.02, M(0x9c2a4d, 0.5), 18), 0, E + rise - 0.02, mz, Math.PI / 2);
  // A ribbon to keep the page.
  put(box(0.2, 1.5, 0.02, M(0xffb020, 0.6)), 2.1, E - 0.1, mz + long / 2 + 0.01); put(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.18, 4), M(0xffb020, 0.6)), 2.1, E - 0.86, mz + long / 2 + 0.01).scale.z = 0.1;
  // The gables.
  const gable = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, 0.16), new THREE.Vector2(0, 1.38), new THREE.Vector2(-w / 2, 0.16)]), ends = new THREE.ExtrudeGeometry(gable, { depth: 0.1, bevelEnabled: false });
  put(new THREE.Mesh(ends, cream), 0, H - 0.3, -0.1); put(new THREE.Mesh(ends, cream), 0, H - 0.3, -BOOTH.depth);
  posts(put, w, H - 0.14, cream);
  put(box(3.0, 1.0, 0.12, ink), 0, H + 0.42, 2.06); put(lettering('BLOG', 2.84, 0.86, '#14203d', '#ff8fb4', 220), 0, H + 0.42, 2.13); for (const s of [-1, 1]) put(cyl(0.02, 0.02, 0.5, ink, 6), s * 0.9, H + 0.95, 2.06);
  put(box(w - 0.1, 0.16, 0.12, wood), 0, H - 0.16, 2.06);
  return { group: shadowed(g), juts: [{ x0: -2.9, x1: 0.4, z0: 0, z1: 0.48, top: 1 }, { x0: 0.5, x1: 2.85, z0: 0, z1: 0.42, top: 1.2 }, { x0: 2.1, x1: 2.6, z0: 0.6, z1: 1.1, top: 1.75 }, { x0: -2.56, x1: -1.68, z0: 0.74, z1: 1.1, top: 0.35 }], parts: {} };
}

// ---------- How I build: the workshop ----------
function blueprint(w: number, h: number, kind: number) {
  return picture(w, h, (c, W, H) => {
    const u = H / 12; c.fillStyle = '#2459a8'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 1; for (let x = 0; x < W; x += u / 2) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += u / 2) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.strokeStyle = '#eaf3ff'; c.lineWidth = 3; c.lineJoin = 'round'; const line = (p: number[][], close = false) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x * u, y * u) : c.moveTo(x * u, y * u))); if (close) c.closePath(); c.stroke(); };
    if (kind === 0) { // the dog, with her measures
      const o = W / u / 2 - 4; line([[o + 1.4, 9], [o + 1.4, 5.2], [o + 5.6, 5.2], [o + 6.4, 3.2], [o + 7, 4], [o + 8.4, 4.4], [o + 8.3, 5.2], [o + 7.1, 5.4], [o + 6.5, 6.9], [o + 6.5, 9], [o + 5.9, 9], [o + 5.7, 7.2], [o + 2.2, 7.2], [o + 2, 9]], true); line([[o + 1.4, 5.3], [o + 0.4, 3.6]]); line([[o + 1.4, 10.1], [o + 6.5, 10.1]]); for (const x of [1.4, 6.5]) line([[o + x, 9.8], [o + x, 10.4]]);
    } else { const n = Math.floor(W / u / 3.4); for (let i = 0; i < n; i++) { const x = 0.9 + i * 3.4; line([[x, 3], [x + 2, 3], [x + 2, 5], [x, 5]], true); if (i < n - 1) line([[x + 2, 4], [x + 3.4, 4]]); line([[x + 1, 5], [x + 1, 7]]); c.beginPath(); c.arc((x + 1) * u, 8 * u, u, 0, 7); c.stroke(); } }
  }, 768);
}
function workshop(w: number, tex?: THREE.Texture): BuiltBooth {
  const { g, put } = frame(), { h: H, floor: F, room, depth: D } = BOOTH, blue = M(0x2459a8, 0.55), tin = M(0x9fb0c4, 0.4, 0.5), saffron = M(0xffb020, 0.45), ink = dark(), ply = M(0xd0a468, 0.8);
  const gate: Hole = { x0: -4.6, x1: 2.3, y0: F, y1: 3.0, glazed: false };
  shell(put, w, [gate], blue, tin, 0xd0a468, 0x8d9097);
  sash(put, { ...gate, y0: F + 0.01 }, saffron); door(put, 3.55, saffron);
  for (const s of [-1, 1]) { const print = blueprint(D - 0.3, 3.2, 1); put(print, s * (w / 2 + 0.012), 2.1, -D / 2, 0, (s * Math.PI) / 2); }
  // The shutter, rolled most of the way up.
  for (let i = 0; i < 5; i++) put(box(6.86, 0.1, 0.05, i % 2 ? tin : M(0x8a9bb0, 0.45, 0.5)), -1.15, 2.95 - i * 0.1, -0.24);
  // A bench, tools on a pegboard, and the town on a trolley.
  put(box(3.4, 0.07, 0.72, ply), -2.5, F + 0.86, -room + 0.5); for (const x of [-4.1, -0.9]) put(box(0.08, 0.84, 0.6, ink), x, F + 0.42, -room + 0.5);
  put(box(3.1, 1.25, 0.04, M(0xe8dcc0, 0.9)), -2.6, 2.1, -room + 0.07);
  const handle = M(0xd9403a, 0.5), metal = steel();
  for (let i = 0; i < 8; i++) { const x = -3.95 + i * 0.39, y = 2.3 - (i % 2) * 0.12, z = -room + 0.12; if (i % 4 === 0) { put(box(0.05, 0.42, 0.04, M(0x8c5a34, 0.7)), x, y - 0.1, z); put(box(0.22, 0.08, 0.06, metal), x, y + 0.12, z); } else if (i % 4 === 1) { put(box(0.05, 0.4, 0.02, metal), x, y, z); put(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.022, 6, 14, 4.6), metal), x, y + 0.24, z, 0, 0, 2.6); } else if (i % 4 === 2) { put(box(0.07, 0.2, 0.06, handle), x, y - 0.14, z); put(cyl(0.012, 0.012, 0.28, metal, 6), x, y + 0.1, z); } else { const saw = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0, -0.3], [0.16, -0.25], [0.1, 0.26], [0, 0.26]].map(([a, b]) => new THREE.Vector2(a, b)))), metal); put(saw, x - 0.05, y, z); put(box(0.18, 0.13, 0.03, handle), x + 0.02, y - 0.33, z); } }
  for (const [x, c] of [[-3.9, 0xffb020], [-3.5, 0x3d73c7], [-1.2, 0xe5487a]]) put(cyl(0.09, 0.08, 0.2, M(c, 0.5), 14), x, F + 1.0, -room + 0.35);
  put(box(0.5, 0.28, 0.3, handle), -1.75, F + 1.03, -room + 0.45); put(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 14, Math.PI), ink), -1.75, F + 1.17, -room + 0.45);
  screen(put, 'how', tex, -2.95, 1.98, -0.42, 2.6); for (const s of [-1, 1]) put(cyl(0.012, 0.012, 0.8, metal, 6), -2.95 + s * 0.9, 3.2, -0.46);
  // A small block of the town being put together by an arm.
  put(box(1.9, 0.08, 1.1, ply), 0.95, F + 0.72, -1.25); for (const x of [0.15, 1.75]) for (const z of [-1.7, -0.8]) put(cyl(0.03, 0.03, 0.7, metal, 8), x, F + 0.35, z);
  const houses: [number, number, number, number, number][] = [[0.3, -1.05, 0.26, 0.34, 0xf1dfc0], [0.6, -1.05, 0.24, 0.46, 0xe7a98a], [0.3, -1.45, 0.26, 0.5, 0xdfe6ea], [0.62, -1.47, 0.26, 0.28, 0xf0c9a0], [1.05, -1.48, 0.28, 0.4, 0xe2c48c]];
  for (const [x, z, s, h, c] of houses) { put(box(s, h, s, M(c, 0.8)), x, F + 0.76 + h / 2, z); put(box(s + 0.03, 0.03, s + 0.03, M(0xb5533c, 0.8)), x, F + 0.775 + h, z); for (let k = 0; k < 4; k++) put(box(0.05, 0.065, 0.01, M(0x3a5a78, 0.3)), x + (k % 2 ? 0.055 : -0.055), F + 0.9 + Math.floor(k / 2) * 0.13, z + s / 2 + 0.002); }
  const arm: THREE.Object3D[] = [], base = new THREE.Group(), upper = new THREE.Group(), lower = new THREE.Group(), hinge = (r: number) => { const c = cyl(r, r, 0.15, ink, 16); c.rotation.x = Math.PI / 2; return c; };
  base.add(cyl(0.16, 0.2, 0.16, ink, 20).translateY(0.08), cyl(0.12, 0.12, 0.16, saffron, 20).translateY(0.22)); upper.position.y = 0.32; upper.add(hinge(0.09), box(0.11, 0.56, 0.1, saffron).translateY(0.28)); lower.position.y = 0.56; lower.add(hinge(0.075), box(0.085, 0.5, 0.08, saffron).translateY(0.25), box(0.15, 0.03, 0.1, ink).translateY(0.5), box(0.16, 0.16, 0.16, M(0xe5487a, 0.7)).translateY(0.62)); for (const s of [-1, 1]) { const f = box(0.02, 0.14, 0.05, metal); f.position.set(s * 0.09, 0.57, 0); lower.add(f); }
  upper.add(lower); base.add(upper); for (const o of [base, upper, lower]) { o.userData.dynamic = true; arm.push(o); } put(base, 1.55, F + 0.76, -1.05);
  // Shelves of parts at the far end.
  for (let r = 0; r < 4; r++) { put(box(1.3, 0.04, 0.4, tin), 1.55, F + 0.3 + r * 0.62, -room + 0.28); for (let i = 0; i < 4; i++) put(box(0.25, 0.24, 0.32, M([0x3d73c7, 0xffb020, 0xe5487a, 0x1fc9b7, 0xf4f1ea][(i * 2 + r * 3) % 5], 0.7)), 1.08 + i * 0.31, F + 0.44 + r * 0.62, -room + 0.28); }
  // A saw-toothed roof with glass to the promenade, and a lip over the front in hazard stripes.
  put(box(w + 0.3, 0.2, D + 0.2, tin), 0, H + 0.1, -D / 2);
  const tooth = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(D / 3, 0), new THREE.Vector2(D / 3, 1.0)]);
  for (let i = 0; i < 3; i++) { put(new THREE.Mesh(new THREE.ExtrudeGeometry(tooth, { depth: w, bevelEnabled: false }).rotateY(-Math.PI / 2), blue), w / 2, H + 0.2, -D + (i * D) / 3); put(box(w - 0.4, 0.66, 0.03, M(0xcfe6f5, 0.15, 0.2)), 0, H + 0.68, -D + ((i + 1) * D) / 3 + 0.01); for (let k = 0; k < 9; k++) put(box(0.05, 0.7, 0.05, tin), -w / 2 + 0.25 + k * ((w - 0.5) / 8), H + 0.68, -D + ((i + 1) * D) / 3 + 0.02); }
  put(box(w + 0.5, 0.16, 2.3, tin), 0, H - 0.08, 1.15);
  put(picture(w + 0.5, 0.42, (c, W, h) => { c.fillStyle = '#ffb020'; c.fillRect(0, 0, W, h); c.fillStyle = '#141a2c'; for (let x = -h; x < W + h; x += h * 1.5) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h, 0); c.lineTo(x + h * 1.75, 0); c.lineTo(x + h * 0.75, h); c.fill(); } }, 1024), 0, H - 0.1, 2.31);
  posts(put, w, H - 0.16, saffron);
  put(box(6.3, 1.16, 0.14, blue), -1.3, H + 0.72, 1.9); put(lettering('HOW I BUILD', 6.1, 0.96, '#1d4a90', '#fff3d8', 160), -1.3, H + 0.72, 1.98); for (const x of [-3.6, 1]) put(cyl(0.05, 0.05, 0.5, ink, 8), x, H + 0.2, 1.85);
  // The crane: a lattice mast on the roof, and a jib that swings its load.
  const mx = 3.7, mz = -1.2, MH = 3.9, beam = (a: THREE.Vector3, b: THREE.Vector3, r: number, to: THREE.Object3D = g) => to.add(rod(a, b, r, saffron, 6));
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(V(mx + x * 0.24, H + 0.1, mz + z * 0.24), V(mx + x * 0.24, H + MH, mz + z * 0.24), 0.035);
  for (let i = 0; i < 6; i++) { const y0 = H + 0.2 + i * 0.6, y1 = y0 + 0.6, f = i % 2 ? 1 : -1; for (const s of [-1, 1]) { beam(V(mx - f * 0.24, y0, mz + s * 0.24), V(mx + f * 0.24, y1, mz + s * 0.24), 0.02); beam(V(mx + s * 0.24, y0, mz - f * 0.24), V(mx + s * 0.24, y1, mz + f * 0.24), 0.02); } }
  const jib = new THREE.Group(), J = 6.2, B = 2.1, load = new THREE.Group();
  jib.add(box(0.7, 0.16, 0.7, ink)); const cab = box(0.55, 0.6, 0.5, saffron); cab.position.set(-0.45, -0.25, 0.35); const pane = box(0.57, 0.3, 0.4, M(0x9fd0e8, 0.15)); pane.position.set(-0.46, -0.16, 0.38); jib.add(cab, pane);
  for (const z of [-0.18, 0.18]) beam(V(B, 0.15, z), V(-J, 0.15, z), 0.03, jib); beam(V(0, 0.55, 0), V(-J, 0.42, 0), 0.025, jib); beam(V(0, 0.15, 0), V(0, 1.35, 0), 0.045, jib); beam(V(0, 1.33, 0), V(-J * 0.72, 0.45, 0), 0.015, jib); beam(V(0, 1.33, 0), V(B, 0.2, 0), 0.015, jib);
  for (let i = 0; i < 12; i++) { const a = -(i / 12) * J, b = -((i + 1) / 12) * J; for (const z of [-0.18, 0.18]) beam(V(a, 0.15, z), V((a + b) / 2, 0.5, 0), 0.014, jib), beam(V((a + b) / 2, 0.5, 0), V(b, 0.15, z), 0.014, jib); }
  const weight = box(0.6, 0.55, 0.44, M(0x8d9097, 0.9)); weight.position.set(B - 0.3, -0.1, 0); jib.add(weight);
  const LX = -4.6; load.position.set(LX, 0.1, 0); load.add(box(0.3, 0.1, 0.3, ink)); for (const z of [-0.05, 0.05]) load.add(rod(V(0, 0, z), V(0, -0.75, z), 0.01, ink, 5)); const hook = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 14, 4.6), steel()); hook.position.y = -0.84; load.add(hook);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) load.add(rod(V(0, -0.9, 0), V(x * 0.38, -1.35, z * 0.38), 0.01, ink, 5));
  const crate = box(0.9, 0.9, 0.9, M(0xe5487a, 0.6)); crate.position.y = -1.8; load.add(crate); for (let k = 0; k < 4; k++) { const face = lettering('{ }', 0.84, 0.84, '#d23b6b', '#fff3d8', 180); face.position.set(Math.sin((k * Math.PI) / 2) * 0.455, -1.8, Math.cos((k * Math.PI) / 2) * 0.455); face.rotation.y = (k * Math.PI) / 2; load.add(face); }
  jib.add(load); jib.userData.dynamic = true; shadowed(jib); put(jib, mx, H + MH + 0.08, mz);
  return { group: shadowed(g), juts: [], parts: { jib, arm } };
}

// ---------- dopepod: the radio studio ----------
/** dopepod's own colors: teal on cream with thin teal outlines, and ink for the letters. */
const POD = { teal: '#00c0a8', cream: '#fffaf0', ink: '#14201e' };
/** Its square letters, drawn with a pen: each in a box 0.8 by 0.8 from (x, y), the stems standing out of that by 0.36. Put every box at one height: the bowls are what has to line up. */
function podLetter(g: CanvasRenderingContext2D, ch: string, x: number, y: number, k: number) {
  const P = (u: number, v: number) => [x + u * k, y + v * k] as const, r = 0.17 * k;
  g.lineWidth = 0.17 * k; g.lineCap = 'butt'; g.lineJoin = 'round'; g.beginPath();
  if (ch === 'e') { g.moveTo(...P(0.78, 0.8)); g.arcTo(...P(0, 0.8), ...P(0, 0), r); g.arcTo(...P(0, 0), ...P(0.8, 0), r); g.arcTo(...P(0.8, 0), ...P(0.8, 0.42), r); g.lineTo(...P(0.8, 0.42)); g.lineTo(...P(0.04, 0.42)); }
  else { g.roundRect(...P(0, 0), 0.8 * k, 0.8 * k, r); if (ch === 'd') { g.moveTo(...P(0.8, -0.36)); g.lineTo(...P(0.8, 0.7)); } if (ch === 'p') { g.moveTo(...P(0, 0.1)); g.lineTo(...P(0, 1.16)); } }
  g.stroke();
}
/** A round dial between two square buttons, as the site has for its categories: here the front of a loudspeaker. */
function podDial(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, line: number) {
  g.strokeStyle = POD.teal; g.lineWidth = line;
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  const b = r * 0.54;
  for (const s of [-1, 1]) {
    const y = cy + s * (r + b * 0.9);
    g.strokeStyle = POD.teal; g.lineWidth = line; g.beginPath(); g.roundRect(cx - b / 2, y - b / 2, b, b, b * 0.1); g.stroke();
    g.strokeStyle = POD.ink; g.lineWidth = line * 0.8; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(cx - b * 0.17, y - s * b * 0.08); g.lineTo(cx, y + s * b * 0.1); g.lineTo(cx + b * 0.17, y - s * b * 0.08); g.stroke();
  }
}

function radioStudio(w: number, tex?: THREE.Texture): BuiltBooth {
  const { g, put } = frame(), { h: H, floor: F, room, depth } = BOOTH, { window: win, screen: scr, desk, speakers, door: doorX } = RADIO_STATION;
  const cream = M(0xfaf3e4, 0.75), teal = M(0x00bfa5, 0.45), deep = M(0x0c8f7e, 0.5), ink = M(0x1b2625, 0.5), oak = M(0xb98d62, 0.7);
  const hole: Hole = { ...win };
  shell(put, w, [hole], cream, M(0xf0e8d6, 0.8), 0xd9ccb2, 0xa57c55);
  sash(put, hole, teal, [-1.95, 0.45]);
  door(put, doorX, teal);
  put(box(4.9, 0.09, 0.3, M(0xe6dcc6, 0.8)), (win.x0 + win.x1) / 2, win.y0 - 0.06, 0.05);
  // A thin teal line round the whole front, as round every panel of the site.
  const L = 0.045, x1 = w / 2 - 0.16, y0 = F + 0.14, y1 = H - 0.16;
  for (const s of [-1, 1]) put(box(L, y1 - y0, 0.03, teal), s * x1, (y0 + y1) / 2, 0.01);
  for (const [a, b] of [[-x1, doorX - 0.7], [doorX + 0.7, x1]]) put(box(b - a, L, 0.03, teal), (a + b) / 2, y0, 0.01);
  put(box(x1 * 2 + L, L, 0.03, teal), 0, y1, 0.01);
  // The loudspeakers.
  const cones: THREE.Object3D[] = [];
  for (const x of speakers.x) {
    const r = speakers.r, face = picture(r * 2.2, r * 4.3, (c, W, h) => { c.clearRect(0, 0, W, h); podDial(c, W / 2, h / 2, (W / 2.2) * 0.94, W * 0.022); }, 320);
    (face.material as THREE.MeshStandardMaterial).transparent = true; put(face, x, speakers.y, 0.012);
    const mesh = cyl(r * 0.84, r * 0.84, 0.03, ink, 40); put(mesh, x, speakers.y, 0.02, Math.PI / 2);
    const cone = new THREE.Group(), cup = new THREE.Mesh(new THREE.ConeGeometry(r * 0.66, 0.1, 36, 1, true), new THREE.MeshStandardMaterial({ color: 0x31403e, roughness: 0.6, side: THREE.DoubleSide }));
    cup.rotation.x = -Math.PI / 2; cup.position.z = 0.02;
    const cap = sphere(r * 0.2, teal, 18, 12); cap.scale.z = 0.5; cap.position.z = 0.01;
    cone.add(cup, cap); cone.userData.dynamic = true; put(cone, x, speakers.y, 0.05); cones.push(cone);
    for (const q of [0.68, 0.84]) put(new THREE.Mesh(new THREE.TorusGeometry(r * q, 0.014, 6, 44), teal), x, speakers.y, 0.045);
  }
  // A flat roof with a teal edge, and the name on it in seven small tiles.
  put(box(w + 0.6, 0.2, depth + 2.2, cream), 0, H + 0.1, -depth / 2 + 1.1);
  put(box(w + 0.64, 0.3, 0.06, teal), 0, H + 0.08, 2.23);
  for (const s of [-1, 1]) put(box(0.06, 0.3, depth + 2.2, teal), s * (w / 2 + 0.3), H + 0.08, -depth / 2 + 1.1);
  put(box(w + 0.36, 0.02, 2.0, M(0xe9dcc0, 0.8)), 0, H - 0.01, 1.1);
  posts(put, w, H, deep);
  const TILE = 0.84, GAP = 0.13, rail = 7 * (TILE + GAP);
  for (const y of [0.24, 0.24 + TILE + 0.12]) put(box(rail + 0.1, 0.045, 0.05, ink), 0, H + y, 1.9);
  for (const s of [-1, 0, 1]) put(cyl(0.025, 0.025, TILE + 0.16, ink, 8), s * (rail / 2), H + 0.24 + TILE / 2, 1.88);
  [...'dopepod'].forEach((ch, i) => {
    const x = (i - 3) * (TILE + GAP), y = H + 0.3 + TILE / 2, sign = picture(TILE, TILE, (c, W) => { c.fillStyle = POD.teal; c.fillRect(0, 0, W, W); c.strokeStyle = POD.ink; const k = W * 0.44; podLetter(c, ch, W / 2 - 0.4 * k, W / 2 - 0.4 * k, k); }, 160, true);
    put(box(TILE, TILE, 0.09, teal), x, y, 1.93); put(sign, x, y, 1.99);
  });
  // A thin mast at the back.
  const mx = -3.9, mz = -4.6; put(box(0.34, 0.1, 0.34, ink), mx, H + 0.24, mz); put(cyl(0.018, 0.035, 1.9, steel(), 8), mx, H + 1.2, mz);
  for (const [y, l, a] of [[1.5, 0.8, 0.5], [1.85, 0.55, -0.6]]) put(cyl(0.01, 0.01, l, steel(), 6), mx, H + y, mz, 0, a, Math.PI / 2);
  const beacon = new THREE.MeshStandardMaterial({ color: 0x00c0a8, emissive: 0x00e0c0, emissiveIntensity: 0.6, roughness: 0.3 }), lamp = sphere(0.05, beacon, 10, 8); lamp.userData.dynamic = true; put(lamp, mx, H + 2.17, mz);
  // ON AIR, over the window.
  const cx = (win.x0 + win.x1) / 2, sign = picture(0.98, 0.26, (c, W, h) => { c.fillStyle = '#d8343f'; c.fillRect(0, 0, W, h); c.fillStyle = '#fff7f2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.66}px system-ui, sans-serif`; c.fillText('ON AIR', W / 2, h * 0.54); }, 256);
  const onAir = sign.material as THREE.MeshStandardMaterial; onAir.emissive.set(0xff5a5a); onAir.emissiveMap = onAir.map; onAir.emissiveIntensity = 0.5; sign.userData.dynamic = true;
  put(box(1.08, 0.36, 0.12, ink), cx, 3.35, 0.07); put(sign, cx, 3.35, 0.145);

  // ---- The studio: oak slats, the live screen, the desk with two microphones.
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) put(box(0.07, 2.7, 0.05, oak), scr.x + s * (1.55 + i * 0.14), 1.75, -room + 0.07);
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) put(box(0.4, 0.4, 0.05, (i + k) % 2 ? teal : deep), 2.6 + i * 0.44, 1.1 + k * 0.44, -room + 0.07);
  put(box(scr.w + 0.16, scr.h + 0.16, 0.06, ink), scr.x, scr.y, scr.z - 0.045);
  if (tex) put(new THREE.Mesh(new THREE.PlaneGeometry(scr.w, scr.h), new THREE.MeshBasicMaterial({ map: tex })), scr.x, scr.y, scr.z).name = 'booth-dopepod';
  const { x: DX, y: DY, z: DZ } = desk;
  put(box(desk.w, 0.07, desk.d, oak), DX, DY, DZ); for (const s of [-1, 1]) put(box(0.1, DY - F, desk.d - 0.14, cream), DX + s * (desk.w / 2 - 0.12), (DY + F) / 2, DZ);
  // Its front is a panel with a thin line round it.
  put(box(desk.w - 0.3, 0.6, 0.05, cream), DX, 0.6, DZ + 0.42);
  for (const s of [-1, 1]) { put(box(desk.w - 0.44, 0.025, 0.02, teal), DX, 0.6 + s * 0.24, DZ + 0.45); put(box(0.025, 0.5, 0.02, teal), DX + s * (desk.w / 2 - 0.22), 0.6, DZ + 0.45); }
  put(box(1.05, 0.12, 0.5, ink), DX, DY + 0.09, DZ + 0.02); put(box(1.0, 0.03, 0.46, M(0x35433f, 0.45, 0.3)), DX, DY + 0.16, DZ + 0.02, 0.14);
  for (let i = 0; i < 9; i++) { const x = DX - 0.42 + i * 0.105; put(box(0.03, 0.03, 0.05, i % 3 ? M(0xfaf3e4, 0.4) : teal), x, DY + 0.18, DZ + 0.1 - ((i * 5) % 4) * 0.04); put(cyl(0.013, 0.013, 0.03, M(0xffb020, 0.4), 8), x, DY + 0.2, DZ - 0.12); }
  for (const s of [-1, 1]) {
    const bx = DX + s * 0.78, bz = DZ - 0.3, a = V(bx, DY + 0.06, bz), b = V(bx - s * 0.04, DY + 0.5, bz + 0.04), c = V(DX + s * 0.98, DY + 0.4, DZ - 0.42);
    put(cyl(0.05, 0.06, 0.05, ink, 12), bx, DY + 0.06, bz); g.add(rod(a, b, 0.012, ink, 6), rod(b, c, 0.011, ink, 6));
    put(cyl(0.032, 0.03, 0.13, M(0x2c3634, 0.4, 0.5), 12), c.x, c.y - 0.06, c.z, 0, 0, s * 0.5); put(sphere(0.05, teal, 14, 10), c.x + s * 0.035, c.y - 0.13, c.z - 0.01);
  }
  put(cyl(0.04, 0.034, 0.1, teal, 14), DX - 1.2, DY + 0.085, DZ + 0.24); put(cyl(0.04, 0.034, 0.1, M(0xfaf3e4, 0.4), 14), DX + 1.16, DY + 0.085, DZ + 0.16);
  // A swivel chair for each of the hosts.
  for (const h of RADIO_STATION.hosts) {
    put(cyl(0.26, 0.26, 0.04, ink, 14), h.x, F + 0.04, h.z); put(cyl(0.035, 0.04, 0.44, steel(), 8), h.x, 0.5, h.z);
    const seat = new THREE.Group(), cushion = box(0.48, 0.09, 0.48, teal), back = box(0.46, 0.56, 0.07, teal);
    cushion.position.y = 0.74; back.position.set(0, 1.08, -0.25); seat.add(cushion, back); put(seat, h.x, 0, h.z, 0, h.turn);
  }
  return { group: shadowed(g), juts: [], parts: { cones, onAir, beacon } };
}

/** What is painted on the back of each, toward the beach: big flat shapes, so it reads from the water. */
const MURALS: Record<string, [ground: string, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void]> = {
  // A song as a sound wave, in the colors of its four stems.
  stemma: ['#0f5f66', (g, w, h) => {
    const colors = ['#e5487a', '#ffb020', '#1fc9b7', '#8bcb3c'];
    for (let i = 0; i < 36; i++) {
      const u = i / 35, tall = h * (0.12 + 0.62 * Math.abs(Math.sin(u * 9.4) * Math.sin(u * 3.1 + 0.4)) + 0.1 * Math.abs(Math.sin(i * 2.7)));
      g.fillStyle = colors[Math.floor(u * 3.999)]; g.beginPath(); g.roundRect(w * (0.05 + 0.9 * u) - w * 0.008, h / 2 - tall / 2, w * 0.016, tall, w * 0.008); g.fill();
    }
  }],
  // Things thrown across a turning table, as the toy draws them.
  coriolis: ['#101322', (g, w, h) => {
    const colors = ['#3dffb0', '#36c8ff', '#8f7bff', '#ff5fa8', '#ffc93c'];
    g.lineCap = 'round';
    for (let i = 0; i < 15; i++) {
      const a = i * 0.4189, far = h * (0.34 + 0.5 * ((i * 0.618) % 1));
      for (let k = 0; k < 40; k++) { const q = (u: number) => [w / 2 + Math.cos(a + u * 1.9) * far * u * 1.5, h / 2 + Math.sin(a + u * 1.9) * far * u] as const; g.strokeStyle = colors[i % 5]; g.globalAlpha = 0.15 + 0.85 * (k / 40); g.lineWidth = h * (0.006 + 0.022 * (k / 40)); g.beginPath(); g.moveTo(...q(0.12 + k / 46)); g.lineTo(...q(0.12 + (k + 1) / 46)); g.stroke(); }
    }
    g.globalAlpha = 1;
  }],
  // The name in its tiles, between two dials.
  dopepod: [POD.cream, (g, w, h) => {
    const t = h * 0.27, gap = t * 0.16, all = 7 * t + 6 * gap;
    for (const s of [-1, 1]) podDial(g, w / 2 + s * w * 0.41, h / 2, h * 0.19, h * 0.014);
    [...'dopepod'].forEach((ch, i) => {
      const x = w / 2 - all / 2 + i * (t + gap), y = h / 2 - t / 2, k = t * 0.44; g.fillStyle = POD.teal; g.beginPath(); g.roundRect(x, y, t, t, t * 0.1); g.fill();
      g.strokeStyle = POD.ink; podLetter(g, ch, x + t / 2 - 0.4 * k, y + t / 2 - 0.4 * k, k);
    });
    g.strokeStyle = POD.teal; g.lineWidth = h * 0.014; g.strokeRect(h * 0.05, h * 0.06, w - h * 0.1, h * 0.88);
  }],
  // Cups, and the rings they leave.
  about: ['#f2eadc', (g, w, h) => {
    g.fillStyle = '#5f9c33'; g.fillRect(0, h * 0.72, w, h * 0.28);
    const colors = ['#d9553a', '#ffb020', '#1f6b45', '#3d73c7'];
    for (let i = 0; i < 4; i++) {
      const x = w * (0.16 + i * 0.225), r = h * 0.15, y = h * 0.46;
      g.fillStyle = g.strokeStyle = colors[i]; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.quadraticCurveTo(x + r, h * 0.72, x, h * 0.72); g.quadraticCurveTo(x - r, h * 0.72, x - r, y); g.fill();
      g.lineWidth = h * 0.035; g.beginPath(); g.arc(x + r, h * 0.56, h * 0.06, -1.5, 1.7); g.stroke();
      g.lineWidth = h * 0.022; for (const k of [-0.5, 0.5]) { g.beginPath(); g.moveTo(x + k * r, h * 0.39); g.bezierCurveTo(x + k * r - h * 0.07, h * 0.3, x + k * r + h * 0.07, h * 0.24, x + k * r, h * 0.14); g.stroke(); }
    }
  }],
  // An open book, with the lines running off it as waves.
  blog: ['#e5487a', (g, w, h) => {
    g.fillStyle = '#fff6e4';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, h * 0.3); g.bezierCurveTo(w / 2 + s * w * 0.08, h * 0.17, w / 2 + s * w * 0.2, h * 0.17, w / 2 + s * w * 0.27, h * 0.24); g.lineTo(w / 2 + s * w * 0.27, h * 0.8); g.bezierCurveTo(w / 2 + s * w * 0.2, h * 0.73, w / 2 + s * w * 0.08, h * 0.73, w / 2, h * 0.86); g.fill(); }
    g.lineCap = 'round'; g.lineWidth = h * 0.028;
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const y = h * (0.36 + i * 0.09); g.strokeStyle = ['#3d73c7', '#ffb020', '#1fc9b7', '#8f7bff', '#d9403a'][i];
      g.beginPath(); for (let k = 0; k <= 60; k++) { const u = k / 60, x = w / 2 + s * w * (0.035 + u * (i % 2 ? 0.43 : 0.36)), yy = y - h * 0.05 * Math.sin(Math.min(1, u * 1.9) * 2.6) + (u > 0.5 ? h * 0.05 * Math.sin((u - 0.5) * 22 + i) * Math.min(1, (u - 0.5) * 4) : 0); if (k) g.lineTo(x, yy); else g.moveTo(x, yy); } g.stroke();
    }
  }],
  // The plan of a town: streets, blocks and one being drawn.
  how: ['#1d5fb8', (g, w, h) => {
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.5;
    for (let x = 0; x < w; x += h / 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += h / 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = '#ffffff'; g.lineWidth = h * 0.014; g.lineJoin = 'round';
    [0.34, 0.52, 0.42, 0.62, 0.3, 0.56, 0.4].forEach((tall, i) => {
      const x = w * (0.06 + i * 0.128), bw = w * 0.112, y = h * (0.86 - tall); g.setLineDash(i === 3 ? [h * 0.03, h * 0.022] : []); g.fillStyle = i === 3 ? '#ffb020' : 'rgba(255,255,255,0.12)';
      g.beginPath(); g.moveTo(x, h * 0.86); g.lineTo(x, y); if (i % 2) g.lineTo(x + bw / 2, y - h * 0.09); g.lineTo(x + bw, y); g.lineTo(x + bw, h * 0.86); g.closePath(); if (i === 3) g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1; g.stroke(); g.setLineDash([]);
      for (let r = 0; r < Math.floor(tall * 7); r++) for (const c of [0.22, 0.6]) g.strokeRect(x + bw * c, y + h * (0.05 + r * 0.13), bw * 0.2, h * 0.07);
    });
  }],
};

export function makeBooth(id: string, w: number, tex?: THREE.Texture): BuiltBooth {
  const b = id === 'stemma' ? musicShop(w, tex) : id === 'coriolis' ? ledGallery(w) : id === 'about' ? cafe(w, tex) : id === 'blog' ? newsstand(w, tex) : id === 'dopepod' ? radioStudio(w, tex) : workshop(w, tex);
  const [ground, draw] = MURALS[id] ?? MURALS.how, mural = picture(w - 0.3, 3.1, (g, pw, ph) => { g.fillStyle = ground; g.fillRect(0, 0, pw, ph); draw(g, pw, ph); }, 768);
  mural.rotation.y = Math.PI; mural.position.set(0, 1.95, -BOOTH.depth - 0.02); b.group.add(mural);
  return b;
}
