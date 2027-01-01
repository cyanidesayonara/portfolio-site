/*
  What stands round the arcade besides the games one can open (arcade.ts): racers, a dance floor,
  hoops, moles to hit, pinball, a photo booth, toys in balls and the three tables in the middle. All of it is
  scenery; arcadeLife.ts plays on it. Every machine is built round (0, floor, front), its front to
  +z, as the cabinets are. The tables are built round their middle, their long side along x.
*/
import * as THREE from 'three';
import { M, box, cyl, sphere } from './models';
import { paintTexture } from './textures';
import { CABINET, CAPSULES } from './arcadeGames';

const INK = 0x141a2c, STEEL = () => M(0xb9bec7, 0.35, 0.7);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Adds to a group: what, where and turned how. */
const into = (g: THREE.Group) => <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): T => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
const glow = (color: number) => new THREE.MeshBasicMaterial({ color });
const picture = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, pw = 256) =>
  new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: paintTexture(draw, pw, Math.round((pw * h) / w)) }));
/** Fat capitals with a dark rim, for the small signs. */
export const shout = (g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) => {
  g.font = `800 ${size}px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = size * 0.22; g.strokeStyle = '#2a1710'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
};
const signboard = (w: number, h: number, text: string, bg: string, fg: string) => picture(w, h, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 0.6, 0); g.lineTo(W * 0.4, H); g.lineTo(0, H); g.fill(); shout(g, text, W / 2, H * 0.53, Math.min(H * 0.74, (W * 1.5) / text.length), fg); });

/** Where a driver sits in a racer, and the wheel in front of them. */
export const RACER = { depth: 2, seat: { y: 0.3, z: -0.55 }, wheel: { y: 0.7, z: -0.98, r: 0.15 } };

/** A racer to sit in: a bucket seat, a wheel and the road ahead. */
export function makeRacer(color: number, number: number) {
  const g = new THREE.Group(), put = into(g), paint = M(color, 0.35), dark = M(INK, 0.5), W = 0.86;
  put(box(W, 0.16, 1.9, dark), 0, 0.08, -1.02);
  put(box(W, 1.1, 0.5, paint), 0, 0.7, -1.68);
  put(box(W, 0.95, 0.32, dark), 0, 1.62, -1.76);
  for (const s of [-1, 1]) put(box(0.05, 0.42, 1.5, paint), s * (W / 2), 0.3, -1.0);
  // The road, seen over a red bonnet.
  put(picture(W - 0.1, 0.56, (c, w, h) => {
    c.fillStyle = '#7fd0ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(w * 0.72, h * 0.3, h * 0.11, 0, 7); c.fill();
    c.fillStyle = '#2f6f8f'; c.beginPath(); c.moveTo(0, h * 0.5); for (let i = 0; i <= 8; i++) c.lineTo((i / 8) * w, h * (0.5 - 0.13 * ((i * 5) % 3) / 2)); c.lineTo(w, h * 0.55); c.lineTo(0, h * 0.55); c.fill();
    c.fillStyle = '#5db85a'; c.fillRect(0, h * 0.5, w, h); c.fillStyle = '#3c4250'; c.beginPath(); c.moveTo(w * 0.46, h * 0.5); c.lineTo(w * 0.56, h * 0.5); c.lineTo(w * 1.02, h); c.lineTo(-w * 0.1, h); c.fill();
    c.fillStyle = '#fff'; for (const [y, t] of [[0.55, 0.01], [0.66, 0.018], [0.84, 0.03]]) c.fillRect(w * (0.505 - (y - 0.5) * 0.12 - t / 2), h * y, w * t, h * 0.07);
    c.fillStyle = '#d9403a'; c.beginPath(); c.moveTo(w * 0.24, h); c.lineTo(w * 0.34, h * 0.86); c.lineTo(w * 0.6, h * 0.86); c.lineTo(w * 0.7, h); c.fill();
    shout(c, `${number}º`, w * 0.14, h * 0.15, h * 0.17, '#fff3d8');
  }), 0, 1.52, -1.58, -0.08);
  put(signboard(W - 0.06, 0.24, 'CURSES', `#${color.toString(16).padStart(6, '0')}`, '#fff3d8'), 0, 1.97, -1.595);
  put(box(W - 0.06, 0.3, 0.34, dark), 0, 0.78, -1.3, 0.35);
  const wheel = new THREE.Group(), turn = into(wheel);
  turn(new THREE.Mesh(new THREE.TorusGeometry(RACER.wheel.r, 0.018, 8, 26), M(0x1b1b1f, 0.6)));
  for (const a of [0, 2.1, 4.2]) { const spoke = turn(box(0.03, RACER.wheel.r, 0.012, STEEL()), Math.sin(a) * 0.075, Math.cos(a) * 0.075, 0); spoke.rotation.z = -a; }
  turn(cyl(0.04, 0.04, 0.03, paint, 14), 0, 0, 0, Math.PI / 2);
  wheel.userData.dynamic = true;
  put(wheel, 0, RACER.wheel.y, RACER.wheel.z, -0.45);
  put(cyl(0.025, 0.025, 0.26, dark, 8), 0, RACER.wheel.y - 0.06, RACER.wheel.z - 0.12, Math.PI / 2 - 0.45);
  // Bucket seat.
  put(box(0.5, 0.12, 0.48, paint), 0, RACER.seat.y - 0.06, RACER.seat.z);
  put(box(0.5, 0.62, 0.1, paint), 0, 0.62, RACER.seat.z + 0.3, 0.16);
  for (const s of [-1, 1]) put(box(0.07, 0.14, 0.42, dark), s * 0.24, RACER.seat.y + 0.05, RACER.seat.z);
  put(box(0.3, 0.12, 0.08, dark), 0, 0.97, RACER.seat.z + 0.36, 0.16);
  return { group: g, wheel };
}

/** A dance machine: a lit floor of arrows, a bar to lean on and a tall screen between two speakers. */
export function makeDancer() {
  const g = new THREE.Group(), put = into(g), dark = M(INK, 0.45), pink = M(0xe5487a, 0.4);
  put(box(1.7, 0.1, 1.1, dark), 0, 0.05, -0.6);
  const hues = [0xff6f9f, 0x4fe3d2, 0xffc552, 0x9c8bff], pads: THREE.MeshBasicMaterial[] = [];
  [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([x, z], i) => {
    const mat = glow(hues[i]); pads.push(mat);
    put(box(0.3, 0.015, 0.3, mat), x * 0.33, 0.106, -0.6 + z * 0.33);
    const arrow = new THREE.Mesh(new THREE.CircleGeometry(0.1, 3), glow(0x141a2c));
    put(arrow, x * 0.33, 0.116, -0.6 + z * 0.33, -Math.PI / 2, 0, Math.atan2(-z, x));
  });
  for (const s of [-1, 1]) { put(cyl(0.025, 0.025, 0.95, STEEL(), 10), s * 0.55, 0.55, -1.1); put(box(0.42, 1.75, 0.5, pink), s * 0.62, 0.9, -1.45); for (const y of [0.5, 0.95, 1.4]) put(cyl(0.14, 0.14, 0.02, dark, 20), s * 0.62, y, -1.195, Math.PI / 2); }
  put(cyl(0.025, 0.025, 1.1, STEEL(), 10), 0, 1.02, -1.1, 0, 0, Math.PI / 2);
  put(box(0.84, 1.75, 0.45, dark), 0, 0.9, -1.48);
  put(picture(0.76, 0.86, (c, w, h) => {
    const a = c.createLinearGradient(0, 0, w, h); a.addColorStop(0, '#3a1d6e'); a.addColorStop(1, '#c2337a'); c.fillStyle = a; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) { const x = w * (0.2 + 0.2 * ((i * 7) % 4)), y = h * (0.16 + 0.095 * i), r = w * 0.066, q = (i * 7) % 4; c.save(); c.translate(x, y); c.rotate([0, Math.PI / 2, Math.PI, -Math.PI / 2][q]); c.fillStyle = ['#ff8fb4', '#7af0e2', '#ffd57a', '#c0b4ff'][q]; c.beginPath(); c.moveTo(0, -r); c.lineTo(r, r * 0.2); c.lineTo(r * 0.4, r * 0.2); c.lineTo(r * 0.4, r); c.lineTo(-r * 0.4, r); c.lineTo(-r * 0.4, r * 0.2); c.lineTo(-r, r * 0.2); c.fill(); c.restore(); }
  }), 0, 1.36, -1.25);
  put(box(1.66, 0.4, 0.42, dark), 0, 1.98, -1.47);
  put(signboard(1.6, 0.34, 'BALLA!', '#4a2a8c', '#ffc552'), 0, 1.98, -1.255);
  return { group: g, pads };
}

/** Basketball against the clock: a sloping net with balls that roll back. */
export function makeHoops() {
  const g = new THREE.Group(), put = into(g), blue = M(0x3d73c7, 0.4), dark = M(INK, 0.5), W = 1.06, D = 2.2;
  for (const s of [-1, 1]) { put(box(0.06, 0.95, D, blue), s * (W / 2), 0.5, -D / 2); for (const z of [-0.06, -D + 0.05]) put(box(0.05, 1.5, 0.05, STEEL()), s * (W / 2), 1.7, z); put(box(0.05, 0.05, D, STEEL()), s * (W / 2), 2.45, -D / 2); }
  put(box(W, 0.05, D - 0.1, M(0xd98c3f, 0.7)), 0, 0.84, -D / 2, 0.14);
  put(box(W, 0.5, 0.06, blue), 0, 0.42, -0.03);
  put(box(W, 2.45, 0.08, dark), 0, 1.25, -D);
  put(box(0.8, 0.56, 0.03, M(0xf4f1ea, 0.5)), 0, 1.98, -D + 0.1);
  put(box(0.3, 0.22, 0.032, M(0xd9403a, 0.5)), 0, 1.9, -D + 0.102); put(box(0.25, 0.17, 0.034, M(0xf4f1ea, 0.5)), 0, 1.9, -D + 0.104);
  put(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.014, 8, 26), M(0xff7a2f, 0.4, 0.4)), 0, 1.76, -D + 0.34, Math.PI / 2);
  const net = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.12, 0.3, 12, 3, true), new THREE.MeshBasicMaterial({ color: 0xf4f1ea, wireframe: true }));
  put(net, 0, 1.6, -D + 0.34);
  const orange = M(0xe0752d, 0.75);
  for (const [x, z] of [[-0.3, -0.2], [-0.02, -0.17], [0.28, -0.21], [-0.14, -0.43], [0.16, -0.45]]) put(sphere(0.115, orange, 16, 12), x, 0.86 + 0.115 + (-D / 2 - z) * -0.14, z);
  put(signboard(W, 0.34, 'CISTELLA', '#d9403a', '#fff3d8'), 0, 2.64, -0.03);
  put(box(W + 0.06, 0.38, 0.06, dark), 0, 2.64, -0.07);
  return g;
}

/** Hit the mole. */
export function makeMoles() {
  const g = new THREE.Group(), put = into(g), green = M(0x5aa84c, 0.5), W = 1.15;
  put(box(W, 0.72, 0.85, M(0x2f6b4f, 0.5)), 0, 0.36, -0.45);
  put(box(W, 0.06, 0.88, green), 0, 0.76, -0.45, 0.1);
  const moles: THREE.Object3D[] = [], fur = M(0x6b4a38, 0.95), nose = M(0xff9db5, 0.4), eye = M(0x10131a, 0.2);
  for (const [x, z] of [[-0.35, -0.25], [0, -0.2], [0.35, -0.25], [-0.18, -0.6], [0.18, -0.6]]) {
    put(cyl(0.125, 0.125, 0.02, M(0x1a130e, 1), 20), x, 0.785 - (z + 0.45) * 0.1, z, 0.1);
    const mole = new THREE.Group(), add = into(mole);
    add(sphere(0.1, fur, 14, 10), 0, 0.03, 0).scale.y = 1.25; add(sphere(0.026, nose, 8, 6), 0, 0.055, 0.098);
    for (const s of [-1, 1]) add(sphere(0.014, eye, 6, 5), s * 0.04, 0.1, 0.082);
    mole.userData.dynamic = true;
    moles.push(put(mole, x, 0.76, z));
  }
  put(box(W, 0.95, 0.1, M(0x2f6b4f, 0.5)), 0, 1.2, -0.86);
  put(signboard(W - 0.08, 0.42, 'CAÇA TALPS', '#8a5a34', '#ffc552'), 0, 1.38, -0.805);
  // The soft hammer, on its string.
  const red = M(0xd9403a, 0.5);
  put(cyl(0.055, 0.055, 0.17, red, 14), 0.44, 0.87, -0.05, 0, 0.5, Math.PI / 2); put(cyl(0.014, 0.014, 0.26, M(0xffc552, 0.5), 8), 0.36, 0.86, -0.14, Math.PI / 2, 0.4);
  return { group: g, moles };
}

/** A pinball table, on thin legs. */
export function makePinball(title: string, color: string) {
  const g = new THREE.Group(), put = into(g), body = M(parseInt(color.slice(1), 16), 0.4), W = 0.66;
  put(box(W, 0.3, 1.25, body), 0, 0.84, -0.64, 0.09);
  for (const x of [-W / 2 + 0.04, W / 2 - 0.04]) for (const z of [-0.06, -1.2]) put(box(0.045, 0.78, 0.045, STEEL()), x, 0.39, z);
  const top = put(picture(W - 0.07, 1.14, (c, w, h) => {
    c.fillStyle = '#1b2a5c'; c.fillRect(0, 0, w, h); c.fillStyle = color; c.beginPath(); c.arc(w / 2, h * 0.3, w * 0.42, 0, 7); c.fill();
    c.fillStyle = '#fff3d8'; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; c.beginPath(); c.arc(w / 2 + Math.cos(a) * w * 0.42, h * 0.3 + Math.sin(a) * w * 0.42, 5, 0, 7); c.fill(); }
    [[0.32, 0.22, '#e5487a'], [0.68, 0.22, '#1fc9b7'], [0.5, 0.38, '#ffb020']].forEach(([x, y, k]) => { c.fillStyle = '#2a1710'; c.beginPath(); c.arc(w * (x as number), h * (y as number), w * 0.12, 0, 7); c.fill(); c.fillStyle = k as string; c.beginPath(); c.arc(w * (x as number), h * (y as number), w * 0.092, 0, 7); c.fill(); });
    c.strokeStyle = '#ffc552'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(w * 0.24, h * 0.8); c.lineTo(w * 0.44, h * 0.88); c.moveTo(w * 0.76, h * 0.8); c.lineTo(w * 0.56, h * 0.88); c.stroke();
  }), 0, 0.998, -0.64);
  top.rotation.set(-Math.PI / 2 + 0.09, 0, 0);
  for (const s of [-1, 1]) put(box(0.03, 0.06, 1.25, STEEL()), s * (W / 2), 1.0, -0.64, 0.09);
  put(box(W + 0.06, 0.66, 0.2, body), 0, 1.45, -1.2);
  put(signboard(W - 0.02, 0.56, title, color, '#fff3d8'), 0, 1.46, -1.095);
  return g;
}

/** A photo booth: a stool behind half a curtain, and the strips it takes on the outside. */
export function makePhotoBooth() {
  const g = new THREE.Group(), put = into(g), W = 1.7, D = 0.95, teal = M(0x1fa5a0, 0.45), cream = M(0xf2e7cf, 0.6), dark = M(INK, 0.5);
  put(box(W, 0.1, D, dark), 0, 0.05, -D / 2); put(box(W, 2.0, 0.05, cream), 0, 1.05, -D + 0.03);
  for (const s of [-1, 1]) put(box(0.05, 2.0, D, teal), s * (W / 2 - 0.025), 1.05, -D / 2);
  put(box(0.72, 2.0, D - 0.06, teal), W / 2 - 0.36, 1.05, -D / 2);
  put(box(W, 0.3, D, teal), 0, 2.15, -D / 2); put(signboard(W - 0.08, 0.27, 'FOTOS', '#e5487a', '#fff3d8'), 0, 2.15, 0.008);
  put(cyl(0.16, 0.16, 0.05, M(0xd9403a, 0.5), 20), -0.36, 0.52, -0.5); put(cyl(0.03, 0.03, 0.42, STEEL(), 10), -0.36, 0.3, -0.5);
  // The curtain hangs in folds to knee height.
  const red = M(0xc23a5e, 0.85); put(cyl(0.012, 0.012, 0.92, STEEL(), 8), -0.37, 1.97, -0.05, 0, 0, Math.PI / 2);
  for (let i = 0; i < 9; i++) put(cyl(0.042, 0.05, 1.22, red, 10), -0.78 + i * 0.062, 1.34, -0.05);
  put(picture(0.5, 1.12, (c, w, h) => {
    c.fillStyle = '#fff6e4'; c.fillRect(0, 0, w, h);
    const grounds = ['#7fd0ff', '#ffc552', '#f7a3bd', '#9fdc9a'];
    for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) {
      const x = w * (0.08 + k * 0.45), y = h * (0.03 + i * 0.24), q = w * 0.39; c.fillStyle = grounds[(i + k * 2) % 4]; c.fillRect(x, y, q, h * 0.22);
      // A dog, and somebody next to it.
      const lean = ((i * 7 + k * 3) % 3 - 1) * q * 0.06, dog = (i + k) % 2 === 0; c.fillStyle = dog ? '#2b2f3a' : '#e0ac7e'; c.beginPath(); c.arc(x + q * 0.5 + lean, y + h * 0.115, q * 0.27, 0, 7); c.fill();
      if (dog) { c.beginPath(); c.ellipse(x + q * 0.24 + lean, y + h * 0.1, q * 0.1, q * 0.2, 0.3, 0, 7); c.ellipse(x + q * 0.76 + lean, y + h * 0.1, q * 0.1, q * 0.2, -0.3, 0, 7); c.fill(); c.fillStyle = '#e5487a'; c.fillRect(x + q * 0.45 + lean, y + h * 0.145, q * 0.12, q * 0.16); }
      else { c.fillStyle = '#4a2f1e'; c.beginPath(); c.arc(x + q * 0.5 + lean, y + h * 0.1, q * 0.29, Math.PI, 0); c.fill(); }
      c.fillStyle = dog ? '#f4f1ea' : '#2a1710'; for (const e of [-1, 1]) { c.beginPath(); c.arc(x + q * (0.5 + e * 0.1) + lean, y + h * 0.105, q * 0.035, 0, 7); c.fill(); }
    }
  }, 200), W / 2 - 0.36, 1.25, 0.006);
  return g;
}

/** Three machines on one stand, each with a globe of toys in colored balls and a crank. */
export function makeCapsules() {
  const g = new THREE.Group(), put = into(g), colors = [0xffb020, 0xd9403a, 0x3d73c7], balls = [0xe5487a, 0x1fc9b7, 0xffb020, 0xf4f1ea, 0x8bcb3c, 0x8f7bff];
  const shell = new THREE.MeshStandardMaterial({ color: 0xe8f6ff, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false });
  put(box(1.3, 0.08, 0.5, M(INK, 0.5)), 0, 0.62, -0.25);
  for (const x of [-0.58, 0.58]) for (const z of [-0.05, -0.45]) put(box(0.05, 0.6, 0.05, STEEL()), x, 0.3, z);
  colors.forEach((c, i) => {
    const x = (i - 1) * 0.4, paint = M(c, 0.35);
    put(box(0.34, 0.46, 0.36, paint), x, 0.89, -0.22); put(cyl(0.15, 0.17, 0.05, paint, 20), x, 1.14, -0.22); put(cyl(0.05, 0.13, 0.07, paint, 20), x, 1.53, -0.22);
    put(sphere(0.2, shell, 24, 16), x, 1.33, -0.22);
    for (let k = 0; k < 16; k++) { const a = k * 2.4, d = 0.13 * Math.sqrt(((k * 5) % 11) / 11); put(sphere(0.04, M(balls[(k + i) % 6], 0.35), 10, 8), x + Math.cos(a) * d, 1.2 + 0.055 * Math.floor(k / 6), -0.22 + Math.sin(a) * d); }
    put(cyl(0.055, 0.055, 0.02, STEEL(), 18), x, CAPSULES.crank.y, -0.03, Math.PI / 2); put(box(0.1, 0.028, 0.04, STEEL()), x, CAPSULES.crank.y, 0, 0, 0, 0.4 + i);
    put(box(0.13, 0.11, 0.03, M(INK, 0.4)), x, 0.77, -0.035);
  });
  return g;
}

/** A cabinet that has not been opened yet: a dust sheet over it, tied with rope, and a tag. */
export function makeCovered(color: number) {
  const g = new THREE.Group(), put = into(g), N = 132, ROWS = 30, at: number[] = [], index: number[] = [], H = 2.62;
  // Rings of cloth. In front it runs from the lip over the screen out to the deck, and hangs from there; the folds grow on the way down.
  const BACK = -0.93, front = (y: number) => (y > 2.3 ? -0.1 - 0.12 * ((y - 2.3) / 0.34) ** 3 : y > 1.1 ? -0.1 + 0.2 * ((2.3 - y) / 1.2) ** 1.4 : 0.1 + 0.03 * ((1.1 - y) / 1.1));
  for (let j = 0; j <= ROWS; j++) {
    const v = j / ROWS, y = H * (1 - v) + 0.02, tied = Math.exp(-(((y - 0.8) / 0.1) ** 2)), loose = (0.006 + 0.05 * v * v) * (1 - tied * 0.75), zf = front(y) - 0.05 * tied, hd = (zf - BACK) / 2, cz = (zf + BACK) / 2, hw = CABINET / 2 - 0.06 - 0.03 * tied - 0.1 * Math.max(0, (y - 2.45) / 0.2) ** 3;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 6 + Math.abs(s) ** 6) ** (-1 / 6), f = loose * (Math.sin(a * 13 + color) + 0.7 * Math.sin(a * 21 + 1.7 + v * 1.3) - 0.5);
      // The hem does not hang level.
      at.push(c * k * (hw + f * 0.7), Math.max(0.015, y + (j === ROWS ? 0.05 * Math.max(0, Math.sin(a * 3 + color)) : 0)), cz + s * k * (hd + f));
    }
  }
  const top = at.length / 3; at.push(0, H + 0.05, -0.52);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  for (let i = 0; i < N; i++) index.push(i, top, i + 1);
  const cloth = new THREE.BufferGeometry(); cloth.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); cloth.setIndex(index); cloth.computeVertexNormals();
  put(new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide })));
  const rope = M(0xa8814f, 0.9), loop: THREE.Vector3[] = [];
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** -0.2; loop.push(V(c * k * (CABINET / 2 - 0.075), 0.8 - 0.03 * Math.cos(a * 2), -0.425 + s * k * 0.51)); }
  put(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 90, 0.014, 6, true), rope));
  const tag = put(picture(0.62, 0.3, (c, w, h) => { c.fillStyle = '#fff3d8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9403a'; c.lineWidth = 6; c.strokeRect(9, 9, w - 18, h - 18); shout(c, 'AVIAT', w / 2, h * 0.54, h * 0.5, '#ffb020'); }), 0.05, 1.86, 0.0, -0.13, 0, -0.06);
  (tag.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
  return g;
}

// ---------- The tables ----------
export const HOCKEY = { x: 1.15, z: 0.6, y: 0.74, goalX: 0.9 };
/** Air hockey. The puck and the two strikers move (arcadeLife.ts). */
export function makeHockey() {
  const g = new THREE.Group(), put = into(g), { x: L, z: H, y: Y } = HOCKEY, rim = M(0xd9403a, 0.4);
  put(box(L * 2 - 0.3, Y - 0.16, H * 2 - 0.3, M(0x26336b, 0.5)), 0, (Y - 0.16) / 2, 0);
  put(box(L * 2, 0.14, H * 2, M(0xf4f1ea, 0.35)), 0, Y - 0.08, 0);
  const ice = put(picture(L * 2 - 0.12, H * 2 - 0.12, (c, w, h) => {
    c.fillStyle = '#f2f7fb'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9403a'; c.lineWidth = 5; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke();
    c.strokeStyle = '#3d73c7'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.2, 0, 7); c.stroke(); for (const x of [0, w]) { c.beginPath(); c.arc(x, h / 2, h * 0.27, 0, 7); c.stroke(); }
    c.fillStyle = 'rgba(40,60,90,0.25)'; for (let i = 6; i < w; i += 14) for (let j = 6; j < h; j += 14) c.fillRect(i, j, 1.6, 1.6);
  }, 512), 0, Y - 0.005, 0);
  ice.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) { put(box(L * 2 + 0.06, 0.075, 0.07, rim), 0, Y + 0.02, s * H); put(box(0.07, 0.075, H * 2, rim), s * L, Y + 0.02, 0); put(box(0.075, 0.03, 0.36, M(0x10131a, 0.6)), s * (L - 0.002), Y + 0.004, 0); }
  // The scoreboard, on two posts over the middle.
  for (const s of [-1, 1]) put(cyl(0.02, 0.02, 0.95, STEEL(), 8), 0, Y + 0.47, s * (H + 0.02));
  const board = (ry: number, z: number) => put(signboard(0.7, 0.24, '3 : 2', '#141a2c', '#ff6a5a'), 0, Y + 0.98, z, 0, ry);
  put(box(0.76, 0.28, 0.1, M(INK, 0.5)), 0, Y + 0.98, 0); board(0, 0.055); board(Math.PI, -0.055);
  put(box(0.06, 0.05, H * 2 + 0.08, STEEL()), 0, Y + 0.84, 0);
  const moving = <T extends THREE.Object3D>(o: T) => { o.userData.dynamic = true; return o; };
  const puck = moving(put(cyl(0.045, 0.045, 0.016, M(0x10131a, 0.4), 20), 0, Y + 0.006, 0));
  const strikers = [0x3d73c7, 0xffb020].map((c) => { const k = new THREE.Group(), add = into(k), m = M(c, 0.35); add(cyl(0.058, 0.062, 0.03, m, 20), 0, 0.015, 0); add(cyl(0.02, 0.026, 0.06, m, 12), 0, 0.055, 0); add(sphere(0.027, m, 12, 8), 0, 0.09, 0); return moving(put(k, 0, Y, 0)); });
  return { group: g, puck, strikers };
}

export const FUTBOL = { x: 0.7, z: 0.38, rodY: 0.86, rods: 8, gap: 0.157, grip: 0.54 };
/** A futbolín: eight bars of players with wooden legs, four to a side. */
export function makeFutbolin() {
  const g = new THREE.Group(), put = into(g), { x: L, z: H, rodY, gap } = FUTBOL, wood = M(0x8a5630, 0.5), dark = M(0x4a2c18, 0.6);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(box(0.1, 0.62, 0.1, dark), x * (L - 0.08), 0.31, z * (H - 0.06));
  for (const s of [-1, 1]) { put(box(L * 2, 0.34, 0.05, wood), 0, 0.77, s * H); put(box(0.05, 0.34, H * 2, wood), s * L, 0.77, 0); }
  const field = put(picture(L * 2, H * 2, (c, w, h) => { c.fillStyle = '#2f8f4e'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.07)'; for (let i = 0; i < 10; i += 2) c.fillRect((i * w) / 10, 0, w / 10, h); c.strokeStyle = '#eef5ea'; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, h * 0.17, 0, 7); c.stroke(); for (const x of [-1, w - h * 0.25 + 1]) c.strokeRect(x, h * 0.24, h * 0.25, h * 0.52); }, 384), 0, 0.7, 0);
  field.rotation.x = -Math.PI / 2;
  const SIDES = [0, 0, 1, 0, 1, 0, 1, 1], MEN = [1, 2, 3, 5, 5, 3, 2, 1], kit = [M(0xc8322b, 0.5), M(0xf4f1ea, 0.5)], legs = M(0x2a1a10, 0.6), head = M(0xd8a77e, 0.6), grip = M(0x1b1b1f, 0.5);
  const rods = MEN.map((n, i) => {
    const r = new THREE.Group(), add = into(r), s = SIDES[i] ? -1 : 1;
    add(cyl(0.008, 0.008, 1.22, STEEL(), 8), 0, 0, 0, Math.PI / 2); add(cyl(0.017, 0.017, 0.12, grip, 12), 0, 0, s * (FUTBOL.grip + 0.02), Math.PI / 2);
    for (let k = 0; k < n; k++) { const z = (k - (n - 1) / 2) * (n > 3 ? 0.125 : 0.2); add(box(0.026, 0.075, 0.04, kit[SIDES[i]]), 0, -0.005, z); add(box(0.022, 0.07, 0.034, legs), 0, -0.075, z); add(sphere(0.017, head, 8, 6), 0, 0.048, z); }
    r.userData.dynamic = true;
    return put(r, (i - 3.5) * gap, rodY, 0);
  });
  const ball = put(sphere(0.017, M(0xf4f1ea, 0.4), 10, 8), 0, 0.717, 0);
  ball.userData.dynamic = true;
  return { group: g, rods, ball };
}

export const POOL = { x: 1.2, z: 0.68, y: 0.82 };
/** A pool table in the middle of a game. */
export function makePool() {
  const g = new THREE.Group(), put = into(g), { x: L, z: H, y: Y } = POOL, wood = M(0x6b3a22, 0.4), felt = M(0x1c7a5a, 0.95);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(cyl(0.07, 0.05, 0.6, wood, 12), x * (L - 0.18), 0.3, z * (H - 0.16));
  put(box(L * 2 - 0.1, 0.18, H * 2 - 0.1, wood), 0, Y - 0.15, 0); put(box(L * 2 - 0.16, 0.02, H * 2 - 0.16, felt), 0, Y - 0.045, 0);
  for (const s of [-1, 1]) { put(box(L * 2, 0.07, 0.11, wood), 0, Y - 0.02, s * (H - 0.05)); put(box(0.11, 0.07, H * 2, wood), s * (L - 0.05), Y - 0.02, 0); put(box(L * 2 - 0.34, 0.045, 0.04, felt), 0, Y - 0.018, s * (H - 0.12)); put(box(0.04, 0.045, H * 2 - 0.34, felt), s * (L - 0.12), Y - 0.018, 0); }
  const hole = M(0x080808, 1); for (const x of [-1, 0, 1]) for (const z of [-1, 1]) put(cyl(0.055, 0.055, 0.006, hole, 16), x * (L - 0.105), Y + 0.014, z * (H - 0.105));
  const balls = [0xf4f1ea, 0xffb020, 0x3d73c7, 0xd9403a, 0x6b3a8c, 0xff7a2f, 0x2f8f4e, 0x8a2f2c, 0x10131a];
  [[-0.62, 0.08], [0.3, 0.02], [0.52, -0.22], [0.66, 0.24], [0.12, -0.34], [0.44, 0.1], [0.82, -0.06], [-0.1, 0.3], [0.58, 0.02]].forEach(([x, z], i) => put(sphere(0.028, M(balls[i], 0.15), 14, 10), x, Y - 0.007, z));
  // One cue left lying across the corner.
  const cue = put(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.013, 1.4, 8), M(0xd8b47c, 0.4)), -0.35, Y + 0.026, -0.44); cue.rotation.set(0, 0.5, Math.PI / 2);
  return g;
}

/** A cue, standing on its butt. */
export const makeCue = () => { const g = new THREE.Group(), put = into(g); put(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.014, 1.42, 8), M(0xd8b47c, 0.4)), 0, 0.71, 0); put(cyl(0.0145, 0.015, 0.34, M(0x2a1710, 0.4), 10), 0, 0.17, 0); return g; };

/** A big top over a rectangle round (0, 0): striped, sagging toward the edge, with a scalloped border. `inside` is lit from below. */
export function makeBigTop(w: number, d: number, eave: number, peak: number, colors: [number, number]) {
  const g = new THREE.Group(), hx = w / 2, hz = d / 2, ROWS = 9, soup: number[][] = [[], []], frill: number[][] = [[], []];
  const corners: [number, number][] = [[-hx, hz], [hx, hz], [hx, -hz], [-hx, -hz]];
  const at = (x: number, z: number, t: number): [number, number, number] => [x * (1 - t), eave + (peak - eave) * t ** 1.5, z * (1 - t)];
  let n = 0;
  corners.forEach(([ax, az], k) => {
    const [bx, bz] = corners[(k + 1) % 4], many = 2 * Math.round(Math.hypot(bx - ax, bz - az) / 2.2) + 1;
    for (let i = 0; i < many; i++, n++) {
      const u = i / many, v = (i + 1) / many, p = [ax + (bx - ax) * u, az + (bz - az) * u], q = [ax + (bx - ax) * v, az + (bz - az) * v], out = soup[(i + k) % 2], rim = frill[(i + k) % 2];
      for (let r = 0; r < ROWS; r++) { const a = r / ROWS, b = (r + 1) / ROWS, A = at(p[0], p[1], a), B = at(q[0], q[1], a), C = at(q[0], q[1], b), D = at(p[0], p[1], b); out.push(...A, ...B, ...C); if (r < ROWS - 1) out.push(...A, ...C, ...D); }
      // Each stripe ends in a round tongue.
      const LOBE = 8, edge = (s: number): [number, number, number] => [p[0] + (q[0] - p[0]) * s, eave - 0.3 - 0.2 * Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 2)), p[1] + (q[1] - p[1]) * s];
      for (let s = 0; s < LOBE; s++) { const a = s / LOBE, b = (s + 1) / LOBE, A = edge(a), B = edge(b); rim.push(...A, ...B, B[0], eave, B[2], ...A, B[0], eave, B[2], A[0], eave, A[2]); }
    }
  });
  [0, 1].forEach((i) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([...soup[i], ...frill[i]], 3)); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.85, side: THREE.DoubleSide }))); });
  /** A point under the cloth on the way from the eaves at (x, z) to the peak. */
  return { group: g, under: (x: number, z: number, t: number) => V(...at(x, z, t)) };
}
