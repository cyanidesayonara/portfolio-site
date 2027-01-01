/*
  The arcade on the promenade: an open front with a cabinet for each game (level.ts places it).
  The games are in arcadeGames.ts. Everything is built round (0, floor, front): +z faces the
  promenade, the cabinets stand flush with the front, and the room behind is only for looking into.
*/
import * as THREE from 'three';
import { M, box, cyl, sphere, shadowed } from './models';
import { paintTexture } from './textures';
import { CAT_SCREEN, CLAW, GAMES, type ArcadeGame } from './arcadeGames';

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

const INK = '#2a1710', CREAM = '#fff3d8', RED = '#d9403a', TEAL = '#1fc9b7', SUN = '#ffb020', PINK = '#e5487a';

const pawOn = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  const dot = (dx: number, dy: number, a: number, b: number) => { g.beginPath(); g.ellipse(x + dx * r, y + dy * r, a * r, b * r, dx * 0.5, 0, Math.PI * 2); g.fill(); };
  dot(0, 0.28, 0.5, 0.42);
  for (const [dx, dy] of [[-0.62, -0.16], [-0.24, -0.5], [0.24, -0.5], [0.62, -0.16]]) dot(dx, dy, 0.2, 0.27);
};

/** The painting on a cabinet's side, 128 by 320: bands on the slant in the game's color, and what the game is about. */
function sideArt(game: ArcadeGame) {
  const t = paintTexture((g) => {
    g.scale(1.5, 1.5);
    g.fillStyle = game.color; g.fillRect(0, 0, 128, 320);
    for (const [y, c] of [[250, 'rgba(0,0,0,0.28)'], [272, CREAM], [284, 'rgba(0,0,0,0.42)']] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(0, y + 30); g.lineTo(128, y - 30); g.lineTo(128, 320); g.lineTo(0, 320); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 0); g.lineTo(128, 60); g.lineTo(0, 150); g.fill();
    g.lineCap = g.lineJoin = 'round';
    if (game.art === 'paw' || game.art === 'lamp') {
      // A leash that runs up the side and round itself.
      const way = () => { g.beginPath(); g.moveTo(20, 250); g.bezierCurveTo(120, 220, 110, 150, 60, 160); g.bezierCurveTo(10, 172, 30, 215, 70, 196); g.bezierCurveTo(120, 170, 96, 100, 84, 84); };
      g.strokeStyle = INK; g.lineWidth = 13; way(); g.stroke();
      g.strokeStyle = game.art === 'paw' ? RED : SUN; g.lineWidth = 7; way(); g.stroke();
      g.fillStyle = INK; pawOn(g, 74, 62, 34); g.fillStyle = CREAM; pawOn(g, 74, 60, 29);
    } else if (game.art === 'ball') {
      const bits = [SUN, TEAL, CREAM, PINK, '#8bcb3c'];
      for (let i = 0; i < 46; i++) { g.save(); g.translate((i * 79) % 128, (i * 53) % 240); g.rotate(i); g.fillStyle = bits[i % 5]; g.fillRect(-4, -2, 8, 4); g.restore(); }
      g.fillStyle = INK; g.beginPath(); g.arc(68, 130, 42, 0, 7); g.fill();
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? CREAM : bits[i / 2]; g.beginPath(); g.moveTo(68, 130); g.arc(68, 130, 37, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3); g.fill(); }
    } else if (game.art === 'lights') {
      // Two beams from above, and a plug on its cable.
      for (const [x, c] of [[38, 'rgba(255,90,170,0.5)'], [92, 'rgba(90,170,255,0.5)']] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(x - 5, 20); g.lineTo(x + 5, 20); g.lineTo(64 + (64 - x) + 34, 250); g.lineTo(64 + (64 - x) - 34, 250); g.fill(); }
      const cable = () => { g.beginPath(); g.moveTo(66, 176); g.bezierCurveTo(66, 230, 120, 212, 104, 250); g.bezierCurveTo(90, 280, 30, 240, 10, 262); };
      g.strokeStyle = INK; g.lineWidth = 13; cable(); g.stroke(); g.strokeStyle = SUN; g.lineWidth = 7; cable(); g.stroke();
      g.fillStyle = INK; g.fillRect(50, 118, 32, 62); g.fillRect(57, 62, 18, 60);
      g.fillStyle = CREAM; g.fillRect(54, 122, 24, 54); g.fillStyle = '#c9ced8'; g.fillRect(61, 66, 10, 54); g.fillStyle = INK; g.fillRect(61, 82, 10, 4);
    } else if (game.art === 'cap') {
      // A crossing seen from above, and the bee.
      g.fillStyle = '#343a44'; g.fillRect(42, 0, 52, 244); g.fillRect(0, 132, 128, 52);
      g.fillStyle = CREAM;
      for (let i = 0; i < 4; i++) { g.fillRect(47 + i * 12, 112, 7, 16); g.fillRect(47 + i * 12, 188, 7, 16); g.fillRect(66, 8 + i * 26, 4, 14); }
      g.strokeStyle = CREAM; g.lineWidth = 2.5; g.setLineDash([5, 7]); g.beginPath(); g.moveTo(8, 232); g.bezierCurveTo(50, 250, 20, 170, 58, 166); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(255,255,255,0.85)'; for (const a of [-0.5, 0.5]) { g.beginPath(); g.ellipse(70 + a * 10, 142, 8, 15, a, 0, 7); g.fill(); }
      g.fillStyle = INK; g.beginPath(); g.ellipse(72, 158, 20, 14, 0, 0, 7); g.fill();
      g.fillStyle = SUN; for (const x of [60, 70, 80]) g.fillRect(x, 149, 5, 18);
    }
  }, 192, 480);
  return t;
}

/** What stands on a cabinet, its foot at the origin. */
function topper(art: ArcadeGame['art']) {
  const g = new THREE.Group();
  const put = (o: THREE.Mesh, x: number, y: number, z: number, rx = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); return o; };
  const ink = M(0x171b26, 0.5), steel = M(0xb9bec7, 0.35, 0.7);
  if (art === 'paw') {
    const pad = M(0xfff3d8, 0.5);
    put(sphere(0.2, pad, 16, 12), 0, 0.2, 0).scale.set(1.2, 0.95, 0.5);
    [[-0.27, 0.37], [-0.1, 0.52], [0.1, 0.52], [0.27, 0.37]].forEach(([x, y]) => put(sphere(0.085, pad, 12, 10), x, y, 0).scale.set(1, 1.25, 0.6));
  } else if (art === 'lamp') {
    const green = M(0x1f4a3c, 0.5), rope = M(0xd9403a, 0.6);
    put(cyl(0.1, 0.13, 0.08, green, 14), 0, 0.04, 0);
    put(cyl(0.028, 0.034, 0.5, green, 10), 0, 0.3, 0);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe9b8 })), 0, 0.64, 0);
    for (let i = 0; i < 4; i++) put(new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.016, 6, 18), rope), 0, 0.2 + i * 0.045, 0, Math.PI / 2 + 0.16);
    const loose = new THREE.CatmullRomCurve3([[0.05, 0.2, 0], [0.2, 0.06, 0.03], [0.42, 0.025, 0], [0.62, 0.03, 0.06]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(loose, 20, 0.016, 6), rope));
  } else if (art === 'ball') {
    const colors = [0xffb020, 0xfff3d8, 0x1fc9b7, 0xfff3d8, 0xe5487a, 0xfff3d8];
    colors.forEach((c, i) => put(new THREE.Mesh(new THREE.SphereGeometry(0.29, 6, 16, (i * Math.PI) / 3, Math.PI / 3), M(c, 0.4)), 0, 0.29, 0, 0.35, 0.5));
  } else if (art === 'lights') {
    // Three stage lamps on a bar.
    put(cyl(0.02, 0.02, 1.3, steel, 8), 0, 0.42, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) put(cyl(0.02, 0.02, 0.42, steel, 8), s * 0.6, 0.21, 0);
    [0xff5aa5, 0xffc552, 0x5aa9ff].forEach((c, i) => {
      const x = (i - 1) * 0.4, lean = (1 - i) * 0.25;
      const can = new THREE.Group();
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.083, 18), new THREE.MeshBasicMaterial({ color: c }));
      lens.position.z = 0.141;
      const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.28, 16, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x171b26, roughness: 0.5, side: THREE.DoubleSide }));
      can.add(tin, lens, sphere(0.075, ink, 12, 8).translateZ(-0.14));
      can.position.set(x, 0.28, 0.05); can.rotation.set(0.35, lean, 0);
      g.add(can);
    });
  } else if (art === 'cap') {
    // A conductor's cap: band, crown wider than the head, peak, piping and badge.
    const cloth = M(0x46505f, 0.85), red = M(0xc4363f, 0.6), gold = M(0xe0b04a, 0.3, 0.8);
    put(cyl(0.24, 0.235, 0.13, red, 26), 0, 0.1, 0);
    put(cyl(0.37, 0.245, 0.13, cloth, 26), 0, 0.23, 0, 0.1);
    put(cyl(0.33, 0.37, 0.05, cloth, 26), 0, 0.315, 0.008, 0.1);
    put(new THREE.Mesh(new THREE.TorusGeometry(0.368, 0.012, 6, 32), red), 0, 0.293, 0.006, Math.PI / 2 + 0.1);
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), M(0x10131a, 0.2));
    peak.scale.z = 1.3; put(peak, 0, 0.04, 0.05, 0.28);
    put(sphere(0.045, gold, 12, 8), 0, 0.2, 0.285).scale.z = 0.4;
  }
  return g;
}

function upright(game: ArcadeGame, live: Record<string, THREE.Texture>) {
  const g = new THREE.Group(), W = 1.72, accent = parseInt(game.color.slice(1), 16);
  const side = new THREE.Shape(SIDE.map(([z, y]) => new THREE.Vector2(z, y)));
  // Extruded along x: the shape's x is the cabinet's depth.
  const panel = new THREE.ExtrudeGeometry(side, { depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }).rotateY(-Math.PI / 2);
  for (const x of [-W / 2 + 0.07, W / 2]) { const p = new THREE.Mesh(panel, M(accent, 0.42)); p.position.x = x; g.add(p); }
  // Painted sides, and a lit strip down both front edges.
  const art = new THREE.ShapeGeometry(side), at = art.getAttribute('position'), uv = art.getAttribute('uv');
  for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) + 0.95) / 1.02, at.getY(i) / 2.86);
  const paint = new THREE.MeshStandardMaterial({ map: sideArt(game), roughness: 0.5, side: THREE.DoubleSide });
  const edge = new THREE.CurvePath<THREE.Vector3>(), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.35) });
  for (let i = 1; i < SIDE.length - 2; i++) edge.add(new THREE.LineCurve3(new THREE.Vector3(0, SIDE[i][1], SIDE[i][0] + 0.018), new THREE.Vector3(0, SIDE[i + 1][1], SIDE[i + 1][0] + 0.018)));
  for (const s of [-1, 1]) {
    const face = new THREE.Mesh(art.clone().rotateY(-Math.PI / 2), paint);
    face.position.x = s * (W / 2 + 0.018) + (s < 0 ? -0.001 : 0);
    const strip = new THREE.Mesh(new THREE.TubeGeometry(edge, 56, 0.014, 5), glow);
    strip.position.x = s * (W / 2 - 0.035);
    g.add(face, strip);
  }
  const dark = M(0x141a2c, 0.5), steel = M(0xb9bec7, 0.35, 0.7), inner = W - 0.14;
  const add = (o: THREE.Mesh, x: number, y: number, z: number, rx = 0) => { o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  add(box(inner, 0.95, 0.78, dark), 0, 0.475, -0.53);
  add(box(inner, 1.9, 0.4, dark), 0, 1.9, -0.72);
  // Deck, tipped toward the player.
  add(box(inner, 0.07, 0.42, M(0x232c46, 0.4)), 0, 1.13, -0.12, 0.3);
  const colors = [0xffb020, 0x1fc9b7, 0xe5487a];
  const button = (x: number, z: number, c: number) => add(cyl(0.042, 0.046, 0.05, M(c, 0.3), 12), x, 1.18 - (z + 0.16) * 0.27, z, 0.3);
  const stick = (x: number, c: number, tall = 0.17) => { add(cyl(0.02, 0.02, tall, steel, 8), x, 1.165 + tall / 2, -0.08, 0.3); add(sphere(0.055, M(c, 0.25), 12, 8), x, 1.17 + tall, -0.1 + tall * 0.27); };
  if (game.deck === 'levers') {
    // One tall lever for each arm, with a white glove's worth of grip.
    for (const s of [-1, 1]) { add(cyl(0.085, 0.1, 0.04, steel, 16), s * 0.38, 1.17, -0.12, 0.3); add(cyl(0.022, 0.026, 0.3, steel, 8), s * 0.38, 1.31, -0.09, 0.15); add(cyl(0.045, 0.04, 0.17, M(0xf4f1ea, 0.6), 14), s * 0.38, 1.49, -0.06, 0.15); add(sphere(0.045, M(0xf4f1ea, 0.6), 14, 8), s * 0.38, 1.575, -0.048); }
    button(0, -0.08, 0xd9403a);
  } else if (game.deck === 'mixer') {
    // Channel strips: a knob and a fader each, and a microphone on a bent neck.
    for (let i = 0; i < 7; i++) {
      const x = -0.6 + i * 0.16, up = [0.05, -0.02, 0.07, 0, 0.03, -0.04, 0.06][i];
      add(cyl(0.024, 0.028, 0.035, M(colors[i % 3], 0.35), 10), x, 1.215, -0.25, 0.3);
      add(box(0.014, 0.004, 0.22, M(0x07090e, 0.5)), x, 1.157, -0.085, 0.3);
      add(box(0.05, 0.035, 0.035, M(0xf4f1ea, 0.4)), x, 1.172 + up * 0.28, -0.085 - up, 0.3);
    }
    const neck = new THREE.CatmullRomCurve3([[0.66, 1.16, -0.2], [0.68, 1.32, -0.18], [0.63, 1.43, -0.06]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(neck, 14, 0.011, 6), M(0x07090e, 0.5)));
    add(sphere(0.048, steel, 14, 10), 0.62, 1.455, -0.035);
  } else if (game.deck === 'party') {
    // Room for two: a stick and two buttons each, Plant and Bark.
    for (const s of [-1, 1]) { stick(s * 0.6, s < 0 ? 0x1fc9b7 : 0xffb020); button(s * 0.38, -0.1, 0xe5487a); button(s * 0.22, -0.1, 0xf4f1ea); }
  } else {
    stick(-0.42, 0xd9403a);
    for (let i = 0; i < 6; i++) button(0.12 + (i % 3) * 0.15, i < 3 ? -0.16 : -0.03, colors[i % 3]);
  }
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
  add(box(W, 0.04, 0.86, dark), 0, 2.875, -0.525);
  const hat = topper(game.art);
  hat.position.set(0, 2.895, -0.42);
  g.add(hat);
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
  const name = lettering('PESCA-HO', W - 0.1, 0.36, '#fff1d6', '#e5487a', 260);
  name.position.set(0, 2.6, -0.085);
  g.add(name);
  for (const x of [-W / 2 + 0.03, W / 2 - 0.03]) for (const z of [-0.13, -1.07]) put(box(0.06, 1.45, 0.06, steel), x, 1.65, z);
  put(box(W - 0.1, 1.42, 0.03, M(0xfff1d6, 0.8)), 0, 1.65, -1.05);
  // Inside the glass, and piled toward the back.
  const toys = [0xffb020, 0x1fc9b7, 0xf4f1ea, 0x8bcb3c, 0x3d73c7, 0xe5487a];
  for (let i = 0; i < 34; i++) {
    const a = (i * 0.618) % 1, b = (i * 0.414) % 1, r = 0.075 + 0.014 * ((i * 7) % 3), plush = M(toys[i % 6], 0.95);
    const x = (a - 0.5) * 0.96, y = 1.0 + 0.24 * ((i * 0.27) % 1), z = -0.27 - b * 0.66;
    put(sphere(r, plush, 10, 8), x, y, z);
    // Every other one is a little bear, or as good as.
    if (i % 2) for (const s of [-1, 1]) put(sphere(r * 0.42, plush, 7, 5), x + s * r * 0.68, y + r * 0.78, z);
  }
  put(cyl(0.012, 0.012, 0.5, steel, 6), 0.12, 2.12, -0.55);
  for (let i = 0; i < 3; i++) { const f = put(box(0.03, 0.22, 0.03, steel), 0.12 + Math.cos(i * 2.1) * 0.07, 1.8, -0.55 + Math.sin(i * 2.1) * 0.07); f.rotation.set(Math.sin(i * 2.1) * 0.4, 0, -Math.cos(i * 2.1) * 0.4); }
  put(box(0.42, 0.3, 0.03, M(0x141a2c, 0.5)), -0.34, 0.42, -0.09);
  put(box(0.62, 0.06, 0.22, M(0x232c46, 0.4)), 0.22, 0.93, 0);
  put(cyl(0.012, 0.012, 0.1, steel, 8), CLAW.stick.x, 1.0, CLAW.stick.z);
  put(sphere(0.045, M(0xffb020, 0.3), 12, 10), CLAW.stick.x, CLAW.stick.y, CLAW.stick.z);
  put(cyl(0.035, 0.038, 0.03, M(0x1fc9b7, 0.3), 12), CLAW.button.x, 0.97, CLAW.button.z);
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

/** The end walls' painting, one letter to a pixel. */
const PIXELS = [
  '............................................',
  '..dd........................................',
  '.dddd....................................k.k',
  '.dwdddr..........................kk......kkk',
  '.dddddrr........................k........kwk',
  'n.ddddr.rr..............yy......k........kkk',
  '.....ddd..rrr..........yyoy......k.......kkk',
  '.....ddddddddrr........oyyy.......kkkkkkkkkk',
  '.....dddddddddd.........yy........kkkkkkkkk.',
  '.....dddddddddd..b.b..............kkkkkkkkk.',
  '.....dd.....dd..bbbbb.............kk.....kk.',
  '.....dd.....dd...b.b..............kk.....kk.',
  'gggggggggggggggggggggggggggggggggggggggggggg',
  'tttttttttttttttttttttttttttttttttttttttttttt',
];

function pixelMural() {
  const hue: Record<string, string> = { d: '#f4f1ea', w: '#161d3f', n: '#161d3f', r: RED, y: '#d7e84a', o: CREAM, k: '#ff9a3d', b: CREAM, g: TEAL, t: '#138a80' };
  const t = paintTexture((c) => {
    const W = c.canvas.width, H = c.canvas.height, u = W / PIXELS[0].length, v = H / 21;
    c.fillStyle = '#26336b'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#31407f'; for (let i = 0; i < 44; i++) for (let j = i % 2; j < 21; j += 2) c.fillRect(i * u, j * v, u, v);
    c.fillStyle = CREAM; for (const [i, j] of [[4, 2], [15, 4], [23, 1], [31, 3], [39, 2], [10, 1], [28, 6], [19, 7]]) c.fillRect(i * u, j * v, u, v);
    PIXELS.forEach((row, j) => [...row].forEach((ch, i) => { if (hue[ch]) { c.fillStyle = hue[ch]; c.fillRect(i * u, (j + 7) * v, u + 0.5, v + 0.5); } }));
  }, 352, 168);
  t.magFilter = THREE.NearestFilter;
  return t;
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
  // The carpet every arcade has: shapes strewn over midnight blue.
  const floorTex = paintTexture((c) => {
    const S = c.canvas.width, u = S / 256, ink = [PINK, TEAL, SUN, '#8f7bff', CREAM];
    c.fillStyle = '#161d3f'; c.fillRect(0, 0, S, S);
    c.lineCap = c.lineJoin = 'round';
    for (let i = 0; i < 30; i++) {
      // Kept off the border, so that it repeats without a seam.
      const x = (22 + ((i % 6) * 42 + ((i * 29) % 17))) * u, y = (24 + Math.floor(i / 6) * 50 + ((i * 41) % 21)) * u, r = (7 + ((i * 13) % 6)) * u;
      c.save(); c.translate(x, y); c.rotate(i * 2.4); c.fillStyle = c.strokeStyle = ink[(i * 3) % 5]; c.lineWidth = 3.4 * u;
      c.beginPath();
      if (i % 5 === 0) pawOn(c, 0, 0, r * 1.15);
      else if (i % 5 === 1) { c.arc(0, 0, r * 0.8, 0, 7); c.stroke(); }
      else if (i % 5 === 2) { c.moveTo(-r, r * 0.7); c.lineTo(r, r * 0.7); c.lineTo(0, -r); c.closePath(); c.stroke(); }
      else if (i % 5 === 3) { for (let k = -3; k <= 3; k++) c.lineTo((k * r) / 2.4, (k % 2 ? 1 : -1) * r * 0.4); c.stroke(); }
      else { c.fillRect(-r, -r * 0.24, r * 2, r * 0.48); for (const s of [-1, 1]) for (const q of [-1, 1]) { c.beginPath(); c.arc(s * r, q * r * 0.3, r * 0.36, 0, 7); c.fill(); } }
      c.restore();
    }
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 70; i++) c.fillRect(((i * 97) % 251) * u, ((i * 61) % 253) * u, 1.6 * u, 1.6 * u);
  }, 512, 512);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(W / 2.6, 2);
  floorTex.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, 5.2), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.92 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  put(floor, 0, 0.016, -0.9);
  // Colored tubes along the ceiling, and a neon leash looping along the back wall.
  const neon = [0xff6f9f, 0x4fe3d2, 0xffc552].map((color) => new THREE.MeshBasicMaterial({ color }));
  const bays = Math.round(W / 1.9);
  for (let i = 0; i < bays; i++) {
    const t = put(box(0.07, 0.05, 4.4, neon[i % 3]), ((i + 0.5) / bays - 0.5) * (W - 0.6), HEIGHT - 0.06, -0.5);
    t.rotation.y = i % 2 ? 0.3 : -0.3;
  }
  const loop = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = t * Math.PI * 8; return new THREE.Vector3((t - 0.5) * (W - 2) + Math.sin(a) * 0.55, 3.2 + Math.cos(a) * 0.32, 0); }));
  put(new THREE.Mesh(new THREE.TubeGeometry(loop, 160, 0.035, 6), new THREE.MeshBasicMaterial({ color: 0xe5564a })), 0, 0, -3.34);
  // Striped fascia with a row of bulbs, on two posts.
  const front = 2.24, stripes = 18, sw = (W + 0.62) / stripes;
  for (let i = 0; i < stripes; i++) put(box(sw, 0.55, 0.08, i % 2 ? cream : coral), -(W + 0.62) / 2 + sw * (i + 0.5), HEIGHT - 0.05, front);
  put(box(W + 0.66, 0.06, 0.12, saffron), 0, HEIGHT - 0.35, front);
  // Three sets of bulbs, lit in turn, so the light runs along the row.
  const bulbs = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: 0xffe6b0 })), bulbGeo = new THREE.SphereGeometry(0.055, 8, 6);
  for (let i = 0; i < stripes; i++) put(new THREE.Mesh(bulbGeo, bulbs[i % 3]), -(W + 0.62) / 2 + sw * (i + 0.5), HEIGHT - 0.35, front + 0.07);
  for (const s of [-1, 1]) put(cyl(0.07, 0.07, HEIGHT, saffron, 10), s * W / 2, HEIGHT / 2, 2.1);
  const signW = 8.4, signH = 1.15;
  put(box(signW + 0.16, signH + 0.16, 0.14, coral), 0, HEIGHT + 0.95, 1.6);
  put(lettering('RECREATIUS', signW, signH, '#1c2c5e', '#ffc552', 150), 0, HEIGHT + 0.95, 1.68);
  // Bulbs all the way round it.
  const rim = 2 * (signW + signH), many = 54;
  for (let i = 0; i < many; i++) {
    let d = (i / many) * rim, x = -signW / 2, y = signH / 2;
    const go = (l: number) => { const k = Math.min(d, l); d -= k; return k; };
    x += go(signW); y -= go(signH); x -= go(signW); y += go(signH);
    put(new THREE.Mesh(bulbGeo, bulbs[i % 3]), x, HEIGHT + 0.95 + y, 1.7);
  }
  // A stick as tall as a person beside the sign, to find the place by.
  const jx = signW / 2 + 1.35;
  put(box(1.5, 0.3, 1.1, navy), jx, HEIGHT + 0.42, 1.2);
  put(box(1.56, 0.06, 1.16, saffron), jx, HEIGHT + 0.58, 1.2);
  put(cyl(0.26, 0.32, 0.12, M(0x10131a, 0.4), 20), jx - 0.2, HEIGHT + 0.66, 1.2);
  const pole = put(cyl(0.075, 0.085, 1.05, M(0xb9bec7, 0.35, 0.7), 14), jx - 0.11, HEIGHT + 1.15, 1.2);
  pole.rotation.z = -0.17;
  put(sphere(0.33, M(0xd9403a, 0.22), 26, 18), jx, HEIGHT + 1.8, 1.2);
  for (const k of [0, 1]) put(cyl(0.11, 0.12, 0.1, M(k ? 0x1fc9b7 : 0xffb020, 0.3), 18), jx + 0.34 + k * 0.2, HEIGHT + 0.66, 1.42 - k * 0.34);
  // Both ends of the building painted over in big square pixels: the dog, the ball and the cat.
  const mural = new THREE.MeshStandardMaterial({ map: pixelMural(), roughness: 0.9 });
  for (const s of [-1, 1]) { const m = put(new THREE.Mesh(new THREE.PlaneGeometry(DEPTH - 0.1, HEIGHT - 0.55), mural), s * (W / 2 + 0.012), 0.5 + (HEIGHT - 0.55) / 2, -DEPTH / 2); m.rotation.y = (s * Math.PI) / 2; }
  for (const s of [-1, 1]) put(cyl(0.04, 0.04, 0.5, navy, 8), s * 3.6, HEIGHT + 0.4, 1.6);


  let catScreen: THREE.Mesh | null = null;
  for (const game of GAMES) {
    const made = game.wide ? floorTablet(game, live) : upright(game, live);
    put(made.group, game.x, 0, game.wide ? CAT_SCREEN.z : 0);
    if (game.wide) catScreen = made.screen;
  }
  put(clawMachine(), CLAW.x, 0, 0);
  // A change machine in the last corner.
  put(box(0.8, 1.7, 0.6, M(0x1fc9b7, 0.45)), 7.72, 0.85, -0.5);
  put(box(0.5, 0.35, 0.02, M(0x141a2c, 0.4)), 7.72, 1.3, -0.19);
  put(box(0.3, 0.12, 0.05, M(0xb9bec7, 0.35, 0.7)), 7.72, 0.8, -0.18);
  const canvi = lettering('CANVI', 0.7, 0.2, '#14203d', '#ffc552', 260);
  put(canvi, 7.72, 1.58, -0.195);
  shadowed(g);
  const lit = new THREE.Color(0xfff0c8), dim = new THREE.Color(0xa8713a);
  let step = -1;
  /** The bulbs: one set in three is out at a time, a step every fifth of a second. */
  const update = (time: number) => {
    const now = Math.floor(time * 5) % 3;
    if (now === step) return;
    step = now;
    bulbs.forEach((b, i) => b.color.copy(i === now ? dim : lit));
  };
  return { group: g, catScreen: catScreen!, update };
}
