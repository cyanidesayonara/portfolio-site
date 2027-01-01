/*
  Shared street furniture for the landmark builders (rondaLandmarks.ts, santpauLandmarks.ts,
  canSoleiLandmarks.ts): slatted pergolas, wayfinding posts, tree curbs, compacted-earth
  paths, planters and bike hoops. Everything is placed relative to y 0 inside the caller's
  group. The group gets evenShadows() and is left to the district's own bake, which merges its
  plain parts into the meshes already there. No shared-rng calls.
*/
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, box, cyl } from './models';
import { foliageMaterial, makeShrub } from './foliage';
import { sauloTexture, signTexture } from './textures';
import { patchGround } from './wear';

export interface Rect { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }
export type AddCircle = (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => void;
export type AddBox = (b: { x0: number; x1: number; z0: number; z1: number; top: number; kind: string }) => void;
export interface LandmarkCtx { groundY: number; addCircle: AddCircle; addBox: AddBox }
export type GroundFn = (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number) => THREE.Mesh;

export const put = <T extends THREE.Object3D>(g: THREE.Object3D, o: T, x: number, y: number, z: number, ry = 0): T => {
  o.position.set(x, y, z);
  if (ry) o.rotation.y = ry;
  g.add(o);
  return o;
};

/**
  Give everything under `root` the same shadow flags by kind, so the district's bake makes one
  mesh per material and chunk instead of one per combination of flags: plain parts cast and take
  shadows, shiny metal and foliage only cast, and thin slabs lying on the ground (path edges, painted
  lines) only take them, or a low sun speckles the ground just above. Textured parts stay as they are.
*/
export function evenShadows(root: THREE.Object3D) {
  root.updateWorldMatrix(true, true);
  evenOut(root);
}

/** A slab whose middle is under this (world y; the town's ground is at 0.12) lies on the ground. */
const GROUND_LEVEL = 0.2;

function evenOut(root: THREE.Object3D) {
  if (root.userData.dynamic) return;
  const m = root as THREE.Mesh, mat = m.material as THREE.MeshStandardMaterial | undefined;
  if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !m.userData.baked && mat?.isMeshStandardMaterial && !mat.transparent) {
    const plain = !mat.map && !mat.normalMap && !mat.emissive.getHex();
    if (plain || mat === foliageMaterial('leaves') || mat === foliageMaterial('cypress')) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      const size = m.geometry.boundingBox!.getSize(new THREE.Vector3()).multiply(m.scale);
      const flat = plain && mat.metalness < 0.6 && m.matrixWorld.elements[13] < GROUND_LEVEL && size.y < 0.04 && Math.min(size.x, size.z) > 0.1 && !m.rotation.x && !m.rotation.z;
      m.castShadow = !flat;
      m.receiveShadow = plain && mat.metalness < 0.6;
    } else if (!mat.map && mat.emissive.getHex()) m.castShadow = false; // lamp glass: the lantern round it casts the shadow
  }
  for (const c of root.children) evenOut(c);
}

/**
  Join the mesh panels of straight works-fence runs (makeHeras) placed directly under `root`. They
  are see-through, so the bake leaves each one as its own draw call. Panels of a run share a plane,
  so one mesh per run draws the same picture.
*/
export function joinFenceNets(root: THREE.Object3D) {
  const runs = new Map<string, THREE.Mesh[]>();
  for (const panel of root.children) for (const o of panel.children) {
    const m = o as THREE.Mesh, mat = m.material as THREE.MeshStandardMaterial | undefined;
    if (!m.isMesh || !mat?.transparent || !mat.map || m.geometry.type !== 'PlaneGeometry') continue;
    const along = Math.abs(Math.sin(panel.rotation.y)) > 0.5, line = along ? panel.position.x : panel.position.z;
    const key = `${mat.uuid}|${along}|${line.toFixed(2)}`;
    runs.set(key, [...(runs.get(key) ?? []), m]);
  }
  for (const nets of runs.values()) {
    if (nets.length < 2) continue;
    const parts = nets.map((m) => { m.updateMatrix(); m.parent!.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix).applyMatrix4(m.parent!.matrix); });
    const run = new THREE.Mesh(mergeGeometries(parts), nets[0].material);
    run.castShadow = nets[0].castShadow;
    run.receiveShadow = nets[0].receiveShadow;
    for (const m of nets) { m.removeFromParent(); m.geometry.dispose(); }
    for (const p of parts) p.dispose();
    root.add(run);
  }
}

/** Several sign faces of one size stacked in one texture, so a post of signs is one draw call. */
export function signSheet(faces: readonly THREE.CanvasTexture[], roughness: number) {
  const images = faces.map((t) => t.image as HTMLCanvasElement), sheet = document.createElement('canvas');
  sheet.width = images[0].width;
  sheet.height = images.reduce((h, c) => h + c.height, 0);
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const draw = () => {
    let y = 0;
    for (const c of images) { sheet.getContext('2d')!.drawImage(c, 0, y); y += c.height; }
    map.needsUpdate = true;
  };
  draw();
  // The faces are drawn again once their fonts are in; they asked first, so they are ready by then.
  document.fonts?.ready.then(draw).catch(() => {});
  const mat = new THREE.MeshStandardMaterial({ map, roughness });
  return (i: number, w: number, h: number) => {
    const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv, n = faces.length;
    for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
    return new THREE.Mesh(geo, mat);
  };
}

const STONE = () => M(0xd8d1c2, 0.86);
const EARTH = () => M(0x7c6248, 0.96);
const STEEL = () => M(0x2b323c, 0.44, 0.56);
const TIMBER = () => M(0xa97b4c, 0.8);

let earthMat: THREE.MeshStandardMaterial | undefined;
/** Sauló, the compacted sandy earth of Catalan park paths. Walkable ground, so it never fades. */
export function sauloMat() {
  if (!earthMat) {
    earthMat = patchGround(new THREE.MeshStandardMaterial({ map: sauloTexture().map, roughness: 0.97 }), 'earth');
    earthMat.userData.noFade = true;
  }
  return earthMat;
}

/** Height of the path surface and of the stone edging that shows around it, over the lawn. */
const PATH_Y = 0.026, EDGE_Y = 0.016, EDGE_W = 0.12;

/**
 * Paths of compacted earth with a flush stone edge. The edge is a slightly larger slab under
 * each rectangle, so where two paths cross, the upper surface hides it and no edge cuts across.
 */
export function addPaths(g: THREE.Object3D, ground: GroundFn, rects: readonly Rect[], tile = 6) {
  for (const p of rects) {
    const edge = box(p.x1 - p.x0 + EDGE_W * 2, 0.02, p.z1 - p.z0 + EDGE_W * 2, STONE());
    put(g, edge, (p.x0 + p.x1) / 2, EDGE_Y - 0.01, (p.z0 + p.z1) / 2);
    g.add(ground(p.x0, p.x1, p.z0, p.z1, PATH_Y, sauloMat(), tile));
  }
}

/** Is (x, z) on one of these rectangles, `m` meters of margin included? */
export const onRects = (rects: readonly Rect[], x: number, z: number, m = 0) =>
  rects.some((p) => x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m);

/** Granite curb and earth round a paved tree. */
export function addTreeCurb(g: THREE.Object3D, x: number, z: number, half = 0.81) {
  put(g, box(half * 2 - 0.26, 0.02, half * 2 - 0.26, EARTH()), x, 0.024, z);
  for (const s of [-1, 1]) {
    put(g, box(half * 2, 0.07, 0.13, STONE()), x, 0.035, z + s * (half - 0.065));
    put(g, box(0.13, 0.07, half * 2 - 0.26, STONE()), x + s * (half - 0.065), 0.035, z);
  }
}

/** Steel posts and a slatted timber roof over `p`, slats running along x. */
export function addPergola(g: THREE.Object3D, p: Rect, ctx: LandmarkCtx, h = 3.0) {
  const w = p.x1 - p.x0, d = p.z1 - p.z0, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
  for (const x of [p.x0 + 0.14, p.x1 - 0.14]) {
    for (const z of [p.z0 + 0.2, p.z1 - 0.2]) {
      put(g, box(0.11, h, 0.11, STEEL()), x, h / 2, z);
      put(g, box(0.26, 0.03, 0.26, STEEL()), x, 0.035, z);
      ctx.addCircle(x, z, 0.1, ctx.groundY + h, 'pole', true, false);
    }
    put(g, box(0.1, 0.14, d + 0.2, STEEL()), x, h + 0.04, cz);
  }
  for (const z of [p.z0 + 0.2, p.z1 - 0.2]) put(g, box(w, 0.12, 0.1, STEEL()), cx, h - 0.06, z);
  const n = Math.max(2, Math.round((d - 0.2) / 0.34));
  for (let i = 0; i <= n; i++) put(g, box(w + 0.24, 0.055, 0.13, TIMBER()), cx, h + 0.14, p.z0 + 0.1 + (d - 0.2) * (i / n));
}

/** A dark post with wide name plates one above the other, readable from both sides. */
export function addWaySign(g: THREE.Object3D, plates: readonly { title: string; sub: string; color: string }[], x: number, z: number, ctx: LandmarkCtx, ry = 0) {
  const post = put(g, new THREE.Group(), x, 0, z, ry);
  const top = 1.55 + plates.length * 0.42;
  put(post, box(0.1, top, 0.1, STEEL()), -0.78, top / 2, 0);
  put(post, box(0.1, top, 0.1, STEEL()), 0.78, top / 2, 0);
  put(post, box(1.86, 0.08, 0.3, STEEL()), 0, 0.04, 0);
  const face = signSheet(plates.map((p) => signTexture(p.title, p.sub, p.color, { aspect: 1.46 / 0.36 })), 0.55);
  plates.forEach((_, i) => {
    const y = top - 0.24 - i * 0.42;
    put(post, box(1.46, 0.38, 0.05, STEEL()), 0, y, 0);
    for (const s of [-1, 1]) put(post, face(i, 1.46, 0.36), 0, y, s * 0.028, s < 0 ? Math.PI : 0);
  });
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const u of [-0.78, -0.26, 0.26, 0.78]) ctx.addCircle(x + u * c, z - u * s, 0.16, ctx.groundY + top, 'pole', u === -0.78, false);
}

/** A long concrete planter with leafy shrubs, `len` along x (or along z with `alongZ`). */
export function addPlanter(g: THREE.Object3D, x: number, z: number, len: number, wid: number, ctx: LandmarkCtx, alongZ = false, seed = 1, kind: 'leaves' | 'cypress' = 'leaves') {
  const sx = alongZ ? wid : len, sz = alongZ ? len : wid;
  put(g, box(sx, 0.5, sz, M(0xc9c2b4, 0.9)), x, 0.25, z);
  put(g, box(sx - 0.16, 0.04, sz - 0.16, EARTH()), x, 0.5, z);
  const n = Math.max(1, Math.round(len / 0.75));
  for (let i = 0; i < n; i++) {
    const u = -len / 2 + (i + 0.5) * (len / n);
    put(g, makeShrub(seed + i, 0.42, 0.36, kind), x + (alongZ ? 0 : u), 0.72, z + (alongZ ? u : 0), i * 1.3);
  }
  ctx.addBox({ x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2, top: ctx.groundY + 0.9, kind: 'planter' });
}

/** `n` steel hoops to lock bikes to, side by side along x. */
export function addBikeHoops(g: THREE.Object3D, x: number, z: number, n: number, ctx: LandmarkCtx) {
  const m = M(0xaeb6bd, 0.34, 0.75);
  for (let i = 0; i < n; i++) {
    const hx = x + i * 0.8;
    for (const s of [-1, 1]) put(g, cyl(0.025, 0.025, 0.72, m, 8), hx, 0.36, z + s * 0.32);
    const bar = put(g, cyl(0.025, 0.025, 0.64, m, 8), hx, 0.72, z);
    bar.rotation.x = Math.PI / 2;
  }
  ctx.addBox({ x0: x - 0.08, x1: x + (n - 1) * 0.8 + 0.08, z0: z - 0.36, z1: z + 0.36, top: ctx.groundY + 0.75, kind: 'rail' });
}

/** A raised concrete curb all round a play area; low enough to step over. */
export function addCurbFrame(g: THREE.Object3D, p: Rect, w = 0.18, h = 0.12) {
  const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
  for (const z of [p.z0 - w / 2, p.z1 + w / 2]) put(g, box(p.x1 - p.x0 + w * 2, h, w, STONE()), cx, h / 2, z);
  for (const x of [p.x0 - w / 2, p.x1 + w / 2]) put(g, box(w, h, p.z1 - p.z0, STONE()), x, h / 2, cz);
}
