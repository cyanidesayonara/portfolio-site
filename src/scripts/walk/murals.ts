/*
  The big murals (muralsGeom.ts says where, muralArt.ts draws them): four on walls of ordinary
  blocks, and the kite house at the Montgat end of the promenade, with a fish on its gable and a line
  of neighbors along the garden wall holding its string. One picture is one texture and one material.
*/
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bakeStatic } from './bake';
import { M, box } from './models';
import { brick, wallUV } from './brickwork';
import { evenShadows, put, type LandmarkCtx } from './civicKit';
import { makeShrub } from './foliage';
import { drawBands, drawFishermen, drawKiteFish, drawKiteLine, drawPier, drawRings } from './muralArt';
import { KITE_HOUSE, KITE_WALLS, KITE_WALL_D, KITE_WALL_Z, WALL_MURALS } from './muralsGeom';

const ART = {
  fishermen: [drawFishermen, 1500, 660], pier: [drawPier, 1960, 500], bands: [drawBands, 1760, 288], rings: [drawRings, 1200, 360],
  fish: [drawKiteFish, 520, 560], line: [drawKiteLine, 2920, 224],
} as const;
const mats = new Map<keyof typeof ART, THREE.MeshStandardMaterial>();
/** A picture as matt paint, just proud of the wall behind it. */
function paint(id: keyof typeof ART) {
  let m = mats.get(id);
  if (!m) {
    const [draw, w, h] = ART[id], c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d')!);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const clear = id === 'line';
    mats.set(id, m = new THREE.MeshStandardMaterial({ map, roughness: 0.92, transparent: clear, depthWrite: !clear, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  }
  return m;
}
const RY = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 } as const;
const painted = (g: THREE.Object3D, mesh: THREE.Mesh, x: number, y: number, z: number, ry: number) => {
  mesh.castShadow = false; mesh.receiveShadow = true;
  return put(g, mesh, x, y, z, ry);
};

/** Paint district `id`'s walls. `dx` is how far its root is from world coordinates (the hill's frame). */
export function addWallMurals(root: THREE.Object3D, id: string, dx = 0): void {
  for (const m of WALL_MURALS) if (m.district === id) {
    const mid = (m.s0 + m.s1) / 2, y = (m.y0 + m.y1) / 2, off = m.at + (m.face[0] === '+' ? 0.02 : -0.02);
    const [x, z] = m.face[1] === 'z' ? [mid, off] : [off, mid];
    painted(root, new THREE.Mesh(new THREE.PlaneGeometry(m.s1 - m.s0, m.y1 - m.y0), paint(m.id)), x + dx, y, z, RY[m.face]);
  }
}

export function buildKiteHouse(root: THREE.Object3D, { groundY: Y, addBox, addCircle }: LandmarkCtx): void {
  const g = new THREE.Group(), H = KITE_HOUSE;
  g.name = 'kiteHouse';
  const W = H.z1 - H.z0, L = H.x1 - H.x0, cx = (H.x0 + H.x1) / 2, cz = (H.z0 + H.z1) / 2;
  const wall = brick('#b59a78', '#a08a6c', 0xf4ecdf), tile = M(0xb0623f, 0.9), dark = M(0x2b3138, 0.5, 0.1);
  const gable = () => { const s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, H.eaves); s.lineTo(0, H.ridge); s.lineTo(-W / 2, H.eaves); s.closePath(); return s; };
  const body = new THREE.ExtrudeGeometry(gable(), { depth: L, bevelEnabled: false });
  body.translate(0, 0, -L / 2); body.rotateY(Math.PI / 2);
  put(g, wallUV(new THREE.Mesh(body, wall)), cx, 0, cz);
  // Two slopes of roof, stopping short of the painted gable.
  const rise = H.ridge - H.eaves, slope = Math.hypot(W / 2, rise), tilt = Math.atan2(rise, W / 2);
  for (const s of [-1, 1]) put(g, box(L + 0.1, 0.12, slope + 0.24, tile), cx - 0.05, (H.eaves + H.ridge) / 2 + 0.04, cz + s * (W / 4 + 0.05)).rotation.x = s * tilt;
  // The fish. Seen from the town, its head is at the corner by the sea.
  const face = new THREE.ShapeGeometry(gable()), p = face.attributes.position, uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H.ridge);
  painted(g, new THREE.Mesh(face, paint('fish')), H.x1 + 0.02, 0, cz, RY['+x']);
  // Low windows under the eaves, over the line.
  for (const x of [H.x0 + 1.3, cx + 0.2, H.x1 - 1.4]) put(g, box(1.5, 0.62, 0.08, dark), x, 2.86, H.z0 - 0.02);
  // The string runs on along the front, then along the garden wall.
  const len = L + KITE_WALLS.reduce((n, w) => n + w.x1 - w.x0, 0);
  const strips: THREE.BufferGeometry[] = [];
  const strip = (x0: number, x1: number, z: number) => {
    const s = new THREE.PlaneGeometry(x1 - x0, 2.24), a = s.attributes.uv;
    for (let i = 0; i < a.count; i++) a.setX(i, (H.x1 - x1 + a.getX(i) * (x1 - x0)) / len);
    strips.push(s.rotateY(RY['-z']).translate((x0 + x1) / 2, 1.18, z - 0.02));
  };
  strip(H.x0, H.x1, H.z0);
  for (const w of KITE_WALLS) {
    const mid = (w.x0 + w.x1) / 2;
    put(g, wallUV(box(w.x1 - w.x0, w.h, KITE_WALL_D, wall)), mid, w.h / 2, KITE_WALL_Z + KITE_WALL_D / 2);
    put(g, box(w.x1 - w.x0 + 0.06, 0.08, KITE_WALL_D + 0.08, tile), mid, w.h + 0.04, KITE_WALL_Z + KITE_WALL_D / 2);
    strip(w.x0, w.x1, KITE_WALL_Z);
    addBox({ x0: w.x0, x1: w.x1, z0: KITE_WALL_Z, z1: KITE_WALL_Z + KITE_WALL_D, top: Y + w.h, kind: 'wall' });
  }
  painted(g, new THREE.Mesh(mergeGeometries(strips), paint('line')), 0, 0, 0, 0);
  const end = KITE_WALLS[KITE_WALLS.length - 1], back = 3.7;
  put(g, wallUV(box(KITE_WALL_D, end.h, back - KITE_WALL_Z, wall)), end.x0 + KITE_WALL_D / 2, end.h / 2, (KITE_WALL_Z + back) / 2);
  addBox({ x0: end.x0, x1: end.x0 + KITE_WALL_D, z0: KITE_WALL_Z, z1: back + 0.2, top: Y + end.h, kind: 'wall' });
  addBox({ x0: H.x0, x1: H.x1, z0: H.z0, z1: back + 0.2, top: Y + H.ridge, kind: 'wall' });
  // A garden that has outgrown its wall.
  for (const [i, [x, r]] of ([[-168.2, 1.5], [-171, 1.2], [-177.4, 1.4], [-180.2, 1.1], [-185.6, 1.6]] as const).entries()) {
    const z = 1.5 + (i % 2) * 0.5;
    put(g, makeShrub(610 + i, r, r * 1.15), x, 1.1, z);
    addCircle(x, z, r * 0.85, Y + 1.1 + r, 'planter', false, false);
  }
  evenShadows(g);
  bakeStatic(g, 0, false);
  g.position.y = Y;
  root.add(g);
}
