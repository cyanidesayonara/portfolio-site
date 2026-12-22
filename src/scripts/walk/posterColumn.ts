/* An advertising column on the promenade, with Leash Party's poster on it (a door to its post). */
import * as THREE from 'three';
import { M, box, cyl, sphere, shadowed } from './models';

const INK = '#452617', RED = '#bd4733', CREAM = '#fff7e0', DROP = '#734024';

type G = CanvasRenderingContext2D;

/** One dog from the side, facing right, tugging: legs, body, head low, tail up. */
function dog(g: G, x: number, y: number, flip: number, coat: string, head: string, collar: string) {
  g.save();
  g.translate(x, y); g.scale(flip, Math.abs(flip)); g.rotate(-0.08);
  g.lineCap = g.lineJoin = 'round';
  const line = (w: number, c: string, pts: number[][]) => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.quadraticCurveTo(p[0], p[1], p[2], p[3]); g.stroke(); };
  line(11, coat, [[-46, -8], [-84, -20, -78, -62]]); // tail
  for (const [a, b] of [[-38, -58], [-24, -30], [30, 46], [40, 66]]) line(12, coat, [[a, 8], [(a + b) / 2 + 6, 34, b, 62]]);
  g.fillStyle = coat;
  g.beginPath(); g.moveTo(-52, -14); g.bezierCurveTo(-40, -34, 30, -44, 54, -34); g.bezierCurveTo(72, -12, 56, 26, 34, 24); g.bezierCurveTo(4, 12, -14, 10, -36, 20); g.bezierCurveTo(-58, 18, -62, 0, -52, -14); g.fill();
  line(24, coat, [[46, -18], [58, -36, 72, -44]]); // neck
  g.fillStyle = head;
  g.beginPath(); g.ellipse(84, -56, 25, 20, 0.15, 0, Math.PI * 2); g.ellipse(106, -48, 18, 11, 0.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = coat;
  g.beginPath(); g.moveTo(66, -68); g.quadraticCurveTo(40, -92, 36, -70); g.quadraticCurveTo(48, -58, 68, -54); g.fill(); // one ear flying
  g.beginPath(); g.moveTo(80, -74); g.quadraticCurveTo(86, -98, 100, -88); g.quadraticCurveTo(108, -76, 96, -70); g.fill(); // one folded
  g.fillStyle = '#16181d'; g.beginPath(); g.arc(122, -50, 5.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(94, -60, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#16181d'; g.beginPath(); g.arc(96, -59, 4, 0, Math.PI * 2); g.fill();
  line(10, collar, [[52, -40], [66, -32, 70, -22]]);
  g.restore();
}

function posterTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 768;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const paint = () => {
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffb020'; g.fillRect(0, 0, 512, 768);
    // Rays from between the two dogs.
    g.fillStyle = '#ffc24d';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(256, 520); g.arc(256, 520, 720, a, a + Math.PI / 12); g.fill(); }
    g.fillStyle = '#e8d6ab'; g.fillRect(0, 648, 512, 120);
    g.fillStyle = '#d9c391'; for (let i = 0; i < 7; i++) g.fillRect(i * 78 - 10, 648, 4, 120);
    // The lettering, as in the series' logo: tilted up, cream outline, brown drop.
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    const word = (s: string, y: number, px: number, color: string) => {
      g.font = `800 ${px}px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', sans-serif`;
      for (const [dx, dy, w, k] of [[5, 9, 20, DROP], [0, 0, 20, CREAM]] as const) { g.strokeStyle = k; g.lineWidth = w; g.strokeText(s, dx, y + dy, 370); }
      g.fillStyle = color; g.fillText(s, 0, y, 370);
    };
    g.save(); g.translate(256, 0); g.rotate(-0.07);
    word('LEASH', 178, 158, RED); word('PARTY', 306, 132, INK);
    g.font = "700 25px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', sans-serif"; g.fillStyle = INK;
    g.fillText('A Path of Leash Resistance game', 0, 358, 350);
    g.restore();
    // One post, two dogs, and both leashes round it.
    g.fillStyle = '#2f5a46'; g.fillRect(247, 408, 18, 262); g.fillRect(236, 652, 40, 20); g.beginPath(); g.arc(256, 404, 17, 0, Math.PI * 2); g.fill();
    const rope = (color: string, pts: [number, number, number, number, number, number][], x: number, y: number) => { g.lineWidth = 9; g.lineCap = 'round'; g.strokeStyle = color; g.beginPath(); g.moveTo(x, y); for (const p of pts) g.bezierCurveTo(...p); g.stroke(); };
    rope('#1fc9b7', [[330, 530, 300, 505, 242, 528], [236, 552, 280, 560, 270, 540], [230, 520, 236, 590, 276, 582]], 330, 572);
    rope(RED, [[200, 510, 220, 480, 270, 500], [280, 524, 236, 530, 242, 512], [270, 486, 290, 560, 238, 566]], 182, 572);
    dog(g, 148, 606, -0.72, '#242124', '#8d8780', RED);
    dog(g, 364, 606, 0.72, '#b9763f', '#e6c79a', '#1fc9b7');
    t.needsUpdate = true;
  };
  paint();
  document.fonts?.load("800 40px 'Bricolage Grotesque Variable'").then(paint).catch(() => {});
  return t;
}

/** The column, 3.6 m tall and 0.55 m in radius; the poster faces +z. */
export function makePosterColumn() {
  const g = new THREE.Group();
  const green = M(0x2f5a46, 0.55, 0.2), deep = M(0x234636, 0.6, 0.2), brass = M(0xd8b56a, 0.4, 0.5), paper = M(0xe9dfc6, 0.9);
  const put = (o: THREE.Mesh, y: number) => { o.position.y = y; g.add(o); return o; };
  put(cyl(0.66, 0.7, 0.16, M(0x8f8a80, 0.9), 24), 0.08);
  put(cyl(0.58, 0.62, 0.46, green, 24), 0.39);
  put(cyl(0.61, 0.61, 0.05, brass, 24), 0.64);
  put(cyl(0.53, 0.53, 2.1, paper, 24), 1.7);
  put(cyl(0.62, 0.56, 0.16, green, 24), 2.82);
  put(cyl(0.7, 0.7, 0.05, brass, 24), 2.92);
  put(new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1), deep), 2.94);
  put(sphere(0.09, brass, 10, 8), 3.46);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rib = put(box(0.05, 0.34, 0.03, deep), 0.39); rib.position.x = Math.sin(a) * 0.605; rib.position.z = Math.cos(a) * 0.605; rib.rotation.y = a; }
  // Round the back: older sheets, colors only.
  for (const [a, w, y, h, c] of [[2.0, 0.9, 1.75, 1.5, 0x2b7d82], [3.15, 0.95, 1.62, 1.3, 0xc3563f], [4.25, 0.85, 1.8, 1.45, 0xf0d9a2]]) {
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.536, 0.536, h, 10, 1, true, a - w / 2, w), M(c, 0.9)), y);
  }
  const arc = 2.42;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.542, 0.542, 1.96, 20, 1, true, -arc / 2, arc), new THREE.MeshStandardMaterial({ map: posterTexture(), roughness: 0.85 })), 1.7);
  shadowed(g);
  return g;
}
