/*
  The arcade on the promenade: an open front with a cabinet for each game (level.ts places it).
  A new game is one more entry in GAMES. Everything is built round (0, floor, front): +z faces the
  promenade, the cabinets stand flush with the front, and the room behind is only for looking into.
*/
import * as THREE from 'three';
import { M, box, cyl, sphere, shadowed } from './models';
import { paintTexture } from './textures';

export interface ArcadeGame {
  id: string;
  /** On the marquee; | breaks the line. */
  title: string;
  label: string;
  kind: string;
  href: string;
  color: string;
  /** Center of the cabinet, from the middle of the arcade. */
  x: number;
  /** A picture for the screen; without one the screen is a live one (booths.ts). */
  image?: string;
  /** A wide floor-standing tablet instead of an upright cabinet, for a player with paws. */
  wide?: boolean;
}

/** The cat game's screen, in a nook of its own: where it stands, and its size. */
export const CAT_SCREEN = { x: -4.9, z: -1.25, y: 1.36, w: 2.9, h: 2.9 / 1.6 };

export const GAMES: ArcadeGame[] = [
  { id: 'eat-prey-nap', title: 'EAT PREY NAP', label: 'Eat Prey Nap', kind: 'Cat game · X', href: '/projects/eat-prey-nap', color: '#f0c44d', x: CAT_SCREEN.x, wide: true },
  { id: 'leash', title: 'PATH OF LEASH|RESISTANCE', label: 'Path of Leash Resistance', kind: 'Game', href: '/projects/path-of-leash-resistance', color: '#ffb020', x: -1.95 },
  { id: 'polr-2', title: 'PATH OF LEASH|RESISTANCE 2', label: 'Path of Leash Resistance 2', kind: 'Coming next', href: '/blog/building-polr-2-why-a-sequel', color: '#1fc9b7', x: 0.35, image: '/img/arcade/polr-2.webp' },
  { id: 'leash-party', title: 'LEASH|FIESTA', label: 'Leash Fiesta', kind: 'A Path of Leash Resistance game', href: '/blog/polr-roblox-porting-the-3d-rope-to-luau', color: '#bd4733', x: 2.65, image: '/img/arcade/leash-fiesta.webp' },
];


const HEIGHT = 3.9, DEPTH = 7;

/** An upright cabinet's side, front to the right: kick plate, control deck, screen, marquee. */
const SIDE: [number, number][] = [[-0.95, 0], [-0.1, 0], [-0.1, 0.95], [0.06, 1.05], [0.06, 1.16], [-0.3, 1.27], [-0.42, 2.32], [-0.1, 2.42], [-0.1, 2.86], [-0.95, 2.86]];

function screenMaterial(game: ArcadeGame, live: Record<string, THREE.Texture>) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff });
  if (!game.image) { m.map = live[game.id] ?? null; return m; }
  m.color.set(0x14203d);
  new THREE.TextureLoader().load(game.image, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    m.map = t; m.color.set(0xffffff); m.needsUpdate = true;
  });
  return m;
}

/** Fat painted letters with an outline and a drop, as in the series' logo, filling a lit panel. */
function lettering(text: string, w: number, h: number, bg: string, fg: string, px: number) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * px); c.height = Math.round(h * px);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const lines = text.split('|');
  const paint = () => {
    const g = c.getContext('2d')!, W = c.width, H = c.height;
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // A paler half, cut on the slant.
    g.fillStyle = 'rgba(255,255,255,0.13)';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 0.62, 0); g.lineTo(W * 0.38, H); g.lineTo(0, H); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const size = (H * 0.86) / lines.length;
    const font = (s: number) => `800 ${s}px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', sans-serif`;
    g.font = font(size);
    const fit = Math.min(1, (W * 0.9) / Math.max(...lines.map((s) => g.measureText(s).width)));
    g.font = font(size * fit);
    lines.forEach((s, i) => {
      const y = H / 2 + (i - (lines.length - 1) / 2) * size * 0.98 * Math.max(fit, 0.86) + size * 0.04, o = size * fit;
      g.lineWidth = o * 0.2;
      g.strokeStyle = '#3a1d12'; g.strokeText(s, W / 2 + o * 0.05, y + o * 0.08);
      g.strokeStyle = '#452617'; g.strokeText(s, W / 2, y);
      g.fillStyle = fg; g.fillText(s, W / 2, y);
    });
    t.needsUpdate = true;
  };
  paint();
  document.fonts?.load("800 40px 'Bricolage Grotesque Variable'").then(paint).catch(() => {});
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}

const marquee = (game: ArcadeGame, w: number, h: number) => lettering(game.title, w, h, game.color, '#fff7e0', 340);

function upright(game: ArcadeGame, live: Record<string, THREE.Texture>) {
  const g = new THREE.Group(), W = 1.72, accent = parseInt(game.color.slice(1), 16);
  const side = new THREE.Shape(SIDE.map(([z, y]) => new THREE.Vector2(z, y)));
  // Extruded along x: the shape's x is the cabinet's depth.
  const panel = new THREE.ExtrudeGeometry(side, { depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }).rotateY(-Math.PI / 2);
  for (const x of [-W / 2 + 0.07, W / 2]) { const p = new THREE.Mesh(panel, M(accent, 0.42)); p.position.x = x; g.add(p); }
  const dark = M(0x141a2c, 0.5), steel = M(0xb9bec7, 0.35, 0.7), inner = W - 0.14;
  const add = (o: THREE.Mesh, x: number, y: number, z: number, rx = 0) => { o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  add(box(inner, 0.95, 0.78, dark), 0, 0.475, -0.53);
  add(box(inner, 1.9, 0.4, dark), 0, 1.9, -0.72);
  // Deck, tipped toward the player: a stick and six buttons.
  add(box(inner, 0.07, 0.42, M(0x232c46, 0.4)), 0, 1.13, -0.12, 0.3);
  const stick = add(cyl(0.02, 0.02, 0.17, steel, 8), -0.42, 1.25, -0.08, 0.3);
  add(sphere(0.055, M(0xd9403a, 0.25), 12, 8), stick.position.x, 1.34, -0.055);
  for (let i = 0; i < 6; i++) add(cyl(0.042, 0.046, 0.05, M([0xffb020, 0x1fc9b7, 0xe5487a][i % 3], 0.3), 12), 0.12 + (i % 3) * 0.15, 1.18 - (i < 3 ? 0 : 0.035), -0.16 + (i < 3 ? 0 : 0.13), 0.3);
  // Screen, leaning back in a black surround.
  const lean = Math.atan2(0.12, 1.05);
  add(box(inner, 1.08, 0.05, M(0x07090e, 0.35, 0.2)), 0, 1.8, -0.39, -lean);
  const screen = add(new THREE.Mesh(new THREE.PlaneGeometry(1.46, 1.46 / 1.6), screenMaterial(game, live)), 0, 1.8, -0.36, -lean);
  screen.name = `booth-${game.id}`;
  // Lit marquee over it, on a lip that shades the screen.
  add(box(inner, 0.44, 0.3, dark), 0, 2.64, -0.27);
  const top = marquee(game, inner - 0.02, 0.4);
  top.position.set(0, 2.64, -0.112);
  g.add(top);
  // Coin door and a worn metal kick plate.
  add(box(0.5, 0.42, 0.03, M(0x2b334c, 0.45, 0.4)), 0, 0.56, -0.13);
  for (const x of [-0.1, 0.1]) add(box(0.075, 0.12, 0.02, M(0xffb020, 0.35)), x, 0.62, -0.112);
  add(box(inner, 0.16, 0.02, steel), 0, 0.09, -0.135);
  return { group: g, screen };
}

/** Eat Prey Nap's: a big tablet on a low stand, straw colored like the game. */
function floorTablet(game: ArcadeGame, live: Record<string, THREE.Texture>) {
  const g = new THREE.Group(), { y, w, h } = CAT_SCREEN;
  const frame = M(0x171b26, 0.35, 0.3), wood = M(0xb08a64, 0.8);
  const put = (o: THREE.Mesh, x: number, yy: number, z: number) => { o.position.set(x, yy, z); g.add(o); return o; };
  put(box(w + 0.5, 0.36, 0.9, wood), 0, 0.18, -0.46);
  put(box(w + 0.22, h + 0.2, 0.16, frame), 0, y, 0);
  put(box(w + 0.1, 1.9, 0.5, M(0x2b334c, 0.6)), 0, 1.3, -0.4);
  const screen = put(new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMaterial(game, live)), 0, y, 0.09);
  screen.name = `booth-${game.id}`;
  put(box(w + 0.22, 0.44, 0.3, frame), 0, 2.64, -0.1);
  const top = marquee(game, w * 0.94, 0.4);
  top.position.set(0, 2.64, 0.055);
  g.add(top);
  // Two ears on top, so nobody takes it for a television.
  for (const s of [-1, 1]) {
    const ear = put(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.32, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.35), M(0xf0c44d, 0.5)), s * (w / 2 - 0.35), 3.0, -0.1);
    ear.rotation.z = -s * 0.16;
  }
  return { group: g, screen };
}

/** A claw machine full of plush balls and bones. */
function clawMachine() {
  const g = new THREE.Group(), W = 1.3, D = 1.0;
  const pink = M(0xe5487a, 0.42), steel = M(0xb9bec7, 0.35, 0.7);
  const put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  put(box(W, 0.95, D, pink), 0, 0.475, -0.6);
  put(box(W, 0.5, D, pink), 0, 2.6, -0.6);
  for (const x of [-W / 2 + 0.03, W / 2 - 0.03]) for (const z of [-0.13, -1.07]) put(box(0.06, 1.45, 0.06, steel), x, 1.65, z);
  put(box(W - 0.1, 1.42, 0.03, M(0xfff1d6, 0.8)), 0, 1.65, -1.05);
  const toys = [0xffb020, 0x1fc9b7, 0xf4f1ea, 0x8bcb3c, 0x3d73c7, 0xe5487a];
  for (let i = 0; i < 26; i++) {
    const a = (i * 0.618) % 1, b = (i * 0.414) % 1;
    put(sphere(0.1 + 0.035 * ((i * 7) % 3), M(toys[i % 6], 0.9), 10, 8), (a - 0.5) * 1.0, 1.04 + 0.2 * ((i * 0.27) % 1), -0.28 - b * 0.66);
  }
  put(cyl(0.012, 0.012, 0.5, steel, 6), 0.12, 2.12, -0.55);
  for (let i = 0; i < 3; i++) { const f = put(box(0.03, 0.22, 0.03, steel), 0.12 + Math.cos(i * 2.1) * 0.07, 1.8, -0.55 + Math.sin(i * 2.1) * 0.07); f.rotation.set(Math.sin(i * 2.1) * 0.4, 0, -Math.cos(i * 2.1) * 0.4); }
  put(box(0.42, 0.3, 0.03, M(0x141a2c, 0.5)), -0.34, 0.42, -0.09);
  put(box(0.5, 0.06, 0.22, M(0x232c46, 0.4)), 0.3, 0.93, 0);
  put(sphere(0.045, M(0xffb020, 0.3), 10, 8), 0.3, 1.05, 0.02);
  return g;
}

/** A round bed with a fat rim, for Tofu. */
export function makeCatBed() {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.085, 12, 28).rotateX(-Math.PI / 2).scale(1, 0.85, 1), M(0xcdb08c, 0.95));
  rim.position.y = 0.07;
  const pad = cyl(0.31, 0.31, 0.05, M(0xc4604a, 0.95), 28);
  pad.position.y = 0.025;
  g.add(rim, pad);
  return shadowed(g, true, true);
}

export function makeArcade(width: number, live: Record<string, THREE.Texture>) {
  const g = new THREE.Group();
  const put = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const W = width, navy = M(0x18234a, 0.75), cream = M(0xf0e8d8, 0.85), coral = M(0xc9553f, 0.6), saffron = M(0xffb020, 0.55);
  // Shell: back, sides, roof, and a checkered floor running out under the canopy.
  put(box(W, HEIGHT, 0.2, cream), 0, HEIGHT / 2, -DEPTH + 0.1);
  put(box(W - 0.4, HEIGHT - 0.3, 0.05, navy), 0, HEIGHT / 2, -3.4);
  for (const s of [-1, 1]) {
    put(box(0.25, HEIGHT, DEPTH, cream), s * (W / 2 - 0.125), HEIGHT / 2, -DEPTH / 2);
    put(box(0.02, HEIGHT - 0.3, 3.3, navy), s * (W / 2 - 0.27), HEIGHT / 2, -1.7);
    put(box(0.27, 0.5, DEPTH + 0.02, coral), s * (W / 2 - 0.125), 0.25, -DEPTH / 2);
  }
  put(box(W + 0.6, 0.25, DEPTH + 2.2, cream), 0, HEIGHT + 0.12, -DEPTH / 2 + 1.1);
  put(box(W + 0.66, 0.07, DEPTH + 2.26, M(0x8a8d92, 0.5, 0.5)), 0, HEIGHT + 0.27, -DEPTH / 2 + 1.1);
  put(box(W + 0.5, 0.03, 5.4, navy), 0, HEIGHT - 0.015, -0.6);
  const floorTex = paintTexture((c) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#e8dfcc' : '#2b3a63'; c.fillRect(i * 32, j * 32, 32, 32); } });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(W / 3.2, 5.2 / 3.2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, 5.2), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.45 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  put(floor, 0, 0.016, -0.9);
  // Ceiling tubes, and a painted leash looping along the back wall.
  const tube = new THREE.MeshBasicMaterial({ color: 0xfff1d6 });
  for (const x of [-4.6, 0, 4.6]) put(box(2.6, 0.05, 0.12, tube), x, HEIGHT - 0.07, -1.6);
  const loop = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = t * Math.PI * 8; return new THREE.Vector3((t - 0.5) * (W - 2) + Math.sin(a) * 0.55, 3.2 + Math.cos(a) * 0.32, 0); }));
  put(new THREE.Mesh(new THREE.TubeGeometry(loop, 160, 0.035, 6), new THREE.MeshBasicMaterial({ color: 0xe5564a })), 0, 0, -3.34);
  // Striped fascia with a row of bulbs, on two posts.
  const front = 2.24, stripes = 14, sw = (W + 0.62) / stripes;
  for (let i = 0; i < stripes; i++) put(box(sw, 0.55, 0.08, i % 2 ? cream : coral), -(W + 0.62) / 2 + sw * (i + 0.5), HEIGHT - 0.05, front);
  put(box(W + 0.66, 0.06, 0.12, saffron), 0, HEIGHT - 0.35, front);
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffe6b0 }), bulbGeo = new THREE.SphereGeometry(0.055, 8, 6);
  for (let i = 0; i < stripes; i++) put(new THREE.Mesh(bulbGeo, bulb), -(W + 0.62) / 2 + sw * (i + 0.5), HEIGHT - 0.35, front + 0.07);
  for (const s of [-1, 1]) put(cyl(0.07, 0.07, HEIGHT, saffron, 10), s * W / 2, HEIGHT / 2, 2.1);
  const signW = 8.4, signH = 1.15;
  put(box(signW + 0.16, signH + 0.16, 0.14, coral), 0, HEIGHT + 0.95, 1.6);
  put(lettering('RECREATIUS', signW, signH, '#1c2c5e', '#ffc552', 150), 0, HEIGHT + 0.95, 1.68);
  // Bulbs all the way round it.
  const nx = 22, ny = 4;
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) put(new THREE.Mesh(bulbGeo, bulb), (i / nx - 0.5) * (signW + 0.02), HEIGHT + 0.95 + s * (signH / 2 + 0.01), 1.7);
  for (let i = 1; i < ny; i++) for (const s of [-1, 1]) put(new THREE.Mesh(bulbGeo, bulb), s * (signW / 2 + 0.01), HEIGHT + 0.95 + (i / ny - 0.5) * signH, 1.7);
  for (const s of [-1, 1]) put(cyl(0.04, 0.04, 0.5, navy, 8), s * 3.6, HEIGHT + 0.4, 1.6);

  let catScreen: THREE.Mesh | null = null;
  for (const game of GAMES) {
    const made = game.wide ? floorTablet(game, live) : upright(game, live);
    put(made.group, game.x, 0, game.wide ? CAT_SCREEN.z : 0);
    if (game.wide) catScreen = made.screen;
  }
  put(clawMachine(), 5.0, 0, 0);
  // A change machine in the last corner.
  put(box(0.8, 1.7, 0.6, M(0x1fc9b7, 0.45)), 6.25, 0.85, -0.5);
  put(box(0.5, 0.35, 0.02, M(0x141a2c, 0.4)), 6.25, 1.3, -0.19);
  put(box(0.3, 0.12, 0.05, M(0xb9bec7, 0.35, 0.7)), 6.25, 0.8, -0.18);
  shadowed(g);
  return { group: g, catScreen: catScreen! };
}
