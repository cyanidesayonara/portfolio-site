/*
  Draw-call reduction. The level and characters are built from many small
  meshes for clarity; these helpers merge them before rendering:

  - bakeStatic: every static, opaque, non-emissive mesh under a root is merged
    into one mesh per material "bucket". Plain-colored materials share one
    vertex-colored material (per side / flat-shading / shadow flags), so
    hundreds of props collapse into a few draw calls.
  - collapseRig: inside an animated model, the rigid meshes directly under each
    joint are merged the same way, keeping the joints themselves animatable.
*/
import * as THREE from 'three';
import { patchCharacter, surfaceOf } from './characterShaders.ts';

const vcCache = new Map<string, THREE.MeshStandardMaterial>();
/**
 * The shared vertex-colored material for merged plain-colored parts. Clearly metallic parts
 * (bronze, steel, gold) get their own shiny variant, so a bake does not turn them matte.
 */
export function vcMaterial(side: THREE.Side, flat: boolean, metal = false, character = false) {
  const key = `${side}|${flat}|${metal}|${character}`;
  let m = vcCache.get(key);
  if (!m) {
    m = character
      ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side, flatShading: flat })
      : metal
      ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.78, side, flatShading: flat })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.08, side, flatShading: flat });
    if (character) patchCharacter(m);
    vcCache.set(key, m);
  }
  return m;
}

/** Plain-colored parts at or above this metalness bake onto the shiny vertex-colored material. */
const METAL = 0.6;
const isMetal = (mat: THREE.MeshStandardMaterial) => (mat.metalness ?? 0) >= METAL;

const isEmissive = (mat: THREE.MeshStandardMaterial) =>
  !!(mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b > 0 || mat.emissiveIntensity > 0.0001) && mat.emissive.getHex() !== 0);

const mergeable = (o: THREE.Object3D): o is THREE.Mesh => {
  const m = o as THREE.Mesh;
  if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || o.userData.dynamic || o.userData.baked) return false;
  if (Array.isArray(m.material)) return false;
  const mat = m.material as THREE.MeshStandardMaterial;
  if (!mat || mat.transparent || !(mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) return false;
  return true;
};

interface Bucket { mat: THREE.Material; parts: THREE.BufferGeometry[]; cast: boolean; receive: boolean }

/**
 * Inside a character rig (`rig`), every plain part joins the surface-shaded bucket, tagged or
 * not, so a joint with skin, a shoe sole and a coffee cup is still one draw call.
 */
function bucketKey(mesh: THREE.Mesh, rig = false) {
  const mat = mesh.material as THREE.MeshStandardMaterial;
  const keepMat = !!(mat.map || mat.normalMap || mat.bumpMap || isEmissive(mat));
  const base = keepMat ? `mat|${mat.uuid}`
    : surfaceOf(mat) || (rig && !isMetal(mat)) ? `vcs|${mat.side}|${mat.flatShading}`
    : `vc|${mat.side}|${mat.flatShading}|${isMetal(mat)}`;
  return `${base}|${mesh.castShadow}|${mesh.receiveShadow}`;
}

const isCharacter = (mat: THREE.Material) => [...vcCache.entries()].some(([k, m]) => m === mat && k.endsWith('|true'));

const vcFor = (key: string, mat: THREE.MeshStandardMaterial) =>
  vcMaterial(mat.side, !!mat.flatShading, isMetal(mat), key.startsWith('vcs'));

/** Prepare one geometry: transform it, make it non-indexed, and give it the shared attributes. */
function prepared(mesh: THREE.Mesh, matrix: THREE.Matrix4, vc: boolean) {
  let g = mesh.geometry.clone();
  if (g.index) g = g.toNonIndexed();
  if (!g.attributes.normal) g.computeVertexNormals();
  g.applyMatrix4(matrix);
  const n = g.attributes.position.count;
  const mat = mesh.material as THREE.MeshStandardMaterial;
  // A part that is already merged (a collapsed rig's joint, baked again into a far stand-in)
  // carries its colors, and for character parts its surface ids, in its own attributes.
  const own = vc && mat.vertexColors && g.attributes.color ? (g.attributes.color.array as Float32Array) : null;
  const ownSurfaces = own && isCharacter(mat);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  for (const name of Object.keys(g.attributes)) {
    if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  }
  if (vc) {
    const c = mat.color;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r * (own ? own[i * 3] : 1);
      col[i * 3 + 1] = c.g * (own ? own[i * 3 + 1] : 1);
      col[i * 3 + 2] = c.b * (own ? own[i * 3 + 2] : 1);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // Character parts: the surface kind rides in uv.x for the shared surface shader (0 for
    // untagged parts, whose own uvs would otherwise read as a random surface).
    if (!ownSurfaces) {
      const surf = surfaceOf(mat);
      const uv = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) uv[i * 2] = surf;
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
  }
  g.clearGroups();
  return g;
}

function merge(parts: THREE.BufferGeometry[]) {
  let n = 0;
  for (const p of parts) n += p.attributes.position.count;
  const hasColor = !!parts[0].attributes.color;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const col = hasColor ? new Float32Array(n * 3) : null;
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array as Float32Array, o * 3);
    nor.set(p.attributes.normal.array as Float32Array, o * 3);
    uv.set(p.attributes.uv.array as Float32Array, o * 2);
    if (col) col.set(p.attributes.color.array as Float32Array, o * 3);
    o += p.attributes.position.count;
    p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

/**
 * One merged copy of an animated rig as it is posed right now, in the rig root's own space:
 * a far-away stand-in (detailCull.ts) that is a draw call or two instead of a dozen. Hidden
 * parts (a pocketed phone) and parts that cannot merge (glowing or see-through) are left
 * out. Casts no shadow: far people get a blob instead (personBlobs.ts).
 */
export function bakeRigSnapshot(root: THREE.Object3D): THREE.Group {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  const buckets = new Map<string, Bucket>();
  const shown = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (!p.visible) return false;
    return true;
  };
  root.traverse((o) => {
    if (o.userData.snapshot || !mergeable(o) || !shown(o)) return;
    const m = o as THREE.Mesh;
    const key = bucketKey(m, true);
    const mat = m.material as THREE.MeshStandardMaterial;
    const vc = key.startsWith('vc');
    let b = buckets.get(key);
    if (!b) { b = { mat: vc ? vcFor(key, mat) : mat, parts: [], cast: false, receive: false }; buckets.set(key, b); }
    rel.multiplyMatrices(inv, m.matrixWorld);
    b.parts.push(prepared(m, rel, vc));
  });
  const g = new THREE.Group();
  g.userData.snapshot = true;
  buckets.forEach((b) => g.add(new THREE.Mesh(merge(b.parts), b.mat)));
  return g;
}

const CHUNK = 36;
const tmpPos = new THREE.Vector3();

/**
 * Merge every static mesh under `root` (marked-dynamic subtrees are left alone).
 * `originZ` starts the chunk grid at a district's edge, so districts don't leave sliver chunks.
 * `chunk` false merges by material only: for a small rig part, which would otherwise split into
 * up to four meshes where it straddles a chunk line (x or z = 0 when it is baked unplaced).
 *
 * A generator, so the work can be spread over frames: it yields every few meshes
 * and every merged bucket. The scene only changes at the very end, in one step
 * (victims out, merged meshes in), so a half-done bake never shows. The return
 * value is the number of meshes merged.
 */
export function* bakeSteps(root: THREE.Object3D, originZ = 0, chunk = true): Generator<void, number, void> {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, Bucket>();
  const victims: THREE.Mesh[] = [];
  const found: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    if (o.userData.dynamic) return;
    if (mergeable(o)) found.push(o);
    for (const c of o.children) walk(c);
  };
  walk(root);
  let n = 0;
  for (const o of found) {
    // Chunk by position so off-screen parts of the level still get culled.
    o.getWorldPosition(tmpPos);
    const key = chunk ? `${bucketKey(o)}|${Math.floor(tmpPos.x / CHUNK)},${Math.floor((tmpPos.z - originZ) / CHUNK)}` : bucketKey(o);
    const mat = o.material as THREE.MeshStandardMaterial;
    const vc = key.startsWith('vc');
    let b = buckets.get(key);
    if (!b) { b = { mat: vc ? vcFor(key, mat) : mat, parts: [], cast: o.castShadow, receive: o.receiveShadow }; buckets.set(key, b); }
    b.parts.push(prepared(o, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), vc));
    victims.push(o);
    if (++n % 8 === 0) yield;
  }
  const merged: THREE.Mesh[] = [];
  for (const b of buckets.values()) {
    if (!b.parts.length) continue;
    const mesh = new THREE.Mesh(merge(b.parts), b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    merged.push(mesh);
    yield;
  }
  // The swap: one step, no half-baked frames. One filter pass per parent (remove()
  // one by one is quadratic in a big district).
  const gone = new Set<THREE.Object3D>(victims);
  const parents = new Set<THREE.Object3D>();
  for (const v of victims) if (v.parent) parents.add(v.parent);
  for (const p of parents) p.children = p.children.filter((c) => !gone.has(c));
  for (const v of victims) v.parent = null;
  for (const m of merged) root.add(m);
  yield;
  // Empty groups left behind cost a little traversal; drop them.
  const prune = (o: THREE.Object3D) => {
    for (const c of [...o.children]) {
      prune(c);
      if (!(c as THREE.Mesh).isMesh && !(c as THREE.Light).isLight && c.children.length === 0 && c.type === 'Group' && !c.userData.dynamic) o.remove(c);
    }
  };
  prune(root);
  return victims.length;
}

/** Run a generator to the end right now. */
export function drain<R>(g: Generator<unknown, R, void>): R {
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}

/** Bake all at once (small things: statics, horizon). */
export function bakeStatic(root: THREE.Object3D, originZ = 0, chunk = true) {
  return drain(bakeSteps(root, originZ, chunk));
}

/** Inside an animated model: merge the leaf meshes directly under each joint. */
export function collapseRig(root: THREE.Object3D) {
  const visit = (node: THREE.Object3D) => {
    const leaves = node.children.filter((c) => c.children.length === 0 && mergeable(c)) as THREE.Mesh[];
    if (leaves.length > 1 || leaves.some((m) => surfaceOf(m.material as THREE.Material))) {
      const buckets = new Map<string, Bucket>();
      for (const m of leaves) {
        m.updateMatrix();
        const key = bucketKey(m, true);
        const mat = m.material as THREE.MeshStandardMaterial;
        const vc = key.startsWith('vc');
        let b = buckets.get(key);
        if (!b) { b = { mat: vc ? vcFor(key, mat) : mat, parts: [], cast: m.castShadow, receive: m.receiveShadow }; buckets.set(key, b); }
        b.parts.push(prepared(m, m.matrix, vc));
        node.remove(m);
      }
      buckets.forEach((b) => {
        const mesh = new THREE.Mesh(merge(b.parts), b.mat);
        mesh.castShadow = b.cast;
        mesh.receiveShadow = b.receive;
        node.add(mesh);
      });
    }
    for (const c of node.children) visit(c);
  };
  visit(root);
  return root;
}
