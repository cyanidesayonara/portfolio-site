/*
  Details for Sant Pau i Prim (santpau.ts): orange trees, a round stone seat, a vine pergola and a
  domino table in the Placeta, bollards at the Rambla end of both streets and tiled street name
  plates. Positions: santpauLandmarksGeom.ts. The street paving is still a guess and is left alone.
*/
import * as THREE from 'three';
import { M, box, cyl, makeBollard, sphere } from './models';
import { makeShrub } from './foliage';
import { paintTexture, rng } from './textures';
import { addPergola, addTreeCurb, evenShadows, put, type LandmarkCtx } from './civicKit';
import { SANTPAU_BOLLARDS, SANTPAU_ORANGES, SANTPAU_PERGOLA, SANTPAU_PLATES, SANTPAU_PLATE_Y, SANTPAU_SEAT_R, SANTPAU_SEAT_TREE, SANTPAU_TABLE } from './santpauLandmarksGeom';

const plateMats = new Map<string, THREE.MeshStandardMaterial>();
/** White glazed tiles with blue lettering inside a blue line. */
export function plateMat(name: string) {
  let m = plateMats.get(name);
  if (!m) {
    const map = paintTexture((g, w, h) => {
      g.fillStyle = '#f3f0e6'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(120,120,116,0.45)'; g.lineWidth = 2;
      for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo((w * i) / 4, 0); g.lineTo((w * i) / 4, h); g.stroke(); }
      g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
      g.strokeStyle = '#24498f'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24);
      g.fillStyle = '#24498f'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const [, a, of, b] = /^(.*?) (de|del|d'en) (.*)$/.exec(name)!;
      g.font = "600 46px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', Georgia, serif";
      g.fillText(`${a} ${of}`, w / 2, h * 0.33, w - 60);
      g.font = "800 72px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', Georgia, serif";
      g.fillText(b, w / 2, h * 0.66, w - 60);
    }, 512, 256);
    m = new THREE.MeshStandardMaterial({ map, roughness: 0.32 });
    plateMats.set(name, m);
  }
  return m;
}

/** A clipped orange tree: a slim trunk, a round crown and a few oranges showing in it. */
export function makeOrangeTree(seed: number) {
  const g = new THREE.Group(), r = rng(seed), bark = M(0x6d5a47, 0.92), fruit = M(0xf08a24, 0.55);
  put(g, cyl(0.075, 0.11, 2.0, bark, 9), 0, 1.0, 0);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + r(), b = put(g, cyl(0.04, 0.06, 0.8, bark, 6), Math.cos(a) * 0.2, 2.2, Math.sin(a) * 0.2); b.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); }
  // The crown is a ball of small bushes: one big one would show its bare core between the leaves.
  put(g, makeShrub(seed, 0.8, 0.7), 0, 2.95, 0);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, up = -0.75 + (i / 8) * 1.6, c = Math.sqrt(Math.max(0.08, 1 - up * up));
    put(g, makeShrub(seed + i, 0.6, 0.52), Math.cos(a) * 0.72 * c, 2.95 + up * 0.55, Math.sin(a) * 0.72 * c, a);
  }
  for (let i = 0; i < 22; i++) {
    const a = r() * Math.PI * 2, up = (r() - 0.35) * 1.5, c = Math.sqrt(Math.max(0, 1 - (up / 1.6) ** 2));
    put(g, sphere(0.075, fruit, 7, 5), Math.cos(a) * 1.22 * c, 2.95 + up * 0.62, Math.sin(a) * 1.22 * c);
  }
  return g;
}

export function buildSantPauExtras(root: THREE.Group, ctx: LandmarkCtx): void {
  const { groundY: Y, addCircle } = ctx;
  const g = new THREE.Group();
  g.name = 'santpauExtras';
  const stone = M(0xcfc6b4, 0.88), stoneDark = M(0xa9a08f, 0.92);

  SANTPAU_ORANGES.forEach(([x, z], i) => {
    put(g, makeOrangeTree(50 + i), x, 0, z, i * 1.9);
    if (i !== SANTPAU_SEAT_TREE) {
      addTreeCurb(g, x, z, 0.7);
      addCircle(x, z, 0.2, Y + 3.6, 'tree', true, true);
      return;
    }
    // The round seat: a ring of stone blocks on a darker foot, with earth inside.
    const R = SANTPAU_SEAT_R, n = 14;
    put(g, cyl(R - 0.4, R - 0.4, 0.3, M(0x7c6248, 0.96), 24), x, 0.15, z);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, w = 2 * R * Math.sin(Math.PI / n);
      put(g, box(w * 0.94, 0.36, 0.34, stoneDark), x + Math.sin(a) * (R - 0.24), 0.18, z + Math.cos(a) * (R - 0.24), a);
      put(g, box(w * 0.985, 0.11, 0.48, stone), x + Math.sin(a) * (R - 0.24), 0.41, z + Math.cos(a) * (R - 0.24), a);
    }
    addCircle(x, z, R, Y + 0.48, 'bench', true, false);
  });

  // The pergola, with a vine along its roof and up one post.
  addPergola(g, SANTPAU_PERGOLA, ctx, 2.75);
  const P = SANTPAU_PERGOLA;
  for (let i = 0; i < 6; i++) put(g, makeShrub(60 + i, 0.7, 0.26, 'cypress'), P.x0 + 0.45 + i * 0.76, 3.0, P.z0 + 0.75 + (i % 2) * 1.15, i);
  for (let i = 0; i < 4; i++) put(g, makeShrub(66 + i, 0.55, 0.24), P.x0 + 0.5 + i * 1.2, 3.02, P.z0 + 1.25 + (i % 2) * 0.5, i);
  const stem = M(0x5d4a38, 0.95);
  for (const s of [-1, 1]) {
    const v = put(g, cyl(0.02, 0.035, 2.85, stem, 6), P.x0 + 0.14 + s * 0.08, 1.43, P.z1 - 0.12);
    v.rotation.z = -s * 0.05;
  }
  put(g, makeShrub(71, 0.3, 0.62), P.x0 + 0.2, 2.5, P.z1 - 0.15);

  // The domino table and its four stools.
  const T = SANTPAU_TABLE;
  put(g, cyl(0.16, 0.24, 0.66, stoneDark, 12), T.x, 0.33, T.z);
  put(g, box(0.92, 0.09, 0.92, stone), T.x, 0.71, T.z, Math.PI / 4);
  [[-0.12, 0.04], [0.0, 0.04], [0.12, 0.04], [0.12, -0.1]].forEach(([dx, dz], i) => put(g, box(0.09, 0.025, 0.045, M(i % 2 ? 0xf4f1ea : 0x26262a, 0.5)), T.x + dx, 0.768, T.z + dz, i === 3 ? Math.PI / 2 : 0));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4, x = T.x + Math.cos(a) * 0.95, z = T.z + Math.sin(a) * 0.95;
    put(g, cyl(0.19, 0.15, 0.44, stone, 12), x, 0.22, z);
    addCircle(x, z, 0.2, Y + 0.45, 'bench', false, false);
  }
  addCircle(T.x, T.z, 0.52, Y + 0.76, 'table', true, false);

  for (const [x, z] of SANTPAU_BOLLARDS) {
    put(g, makeBollard(), x, 0, z);
    addCircle(x, z, 0.12, Y + 0.9, 'pole', true, false);
  }

  evenShadows(g);
  for (const p of SANTPAU_PLATES) {
    const s = Math.sin(p.ry);
    put(g, new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.05), plateMat(p.name)), p.x + s * 0.03, SANTPAU_PLATE_Y, p.z, p.ry);
  }
  g.position.y = Y;
  root.add(g);
}
