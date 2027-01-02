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
import { patchWorn } from './wear.ts';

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
    else patchWorn(m, metal ? 'metal' : 'plain');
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
  if (!m.isMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || o.userData.dynamic || o.userData.baked) return false;
  if (Array.isArray(m.material)) return false;
  const mat = m.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
  if (!mat || mat.transparent) return false;
  return !!(mat as THREE.MeshStandardMaterial).isMeshStandardMaterial || !!(mat as THREE.MeshBasicMaterial).isMeshBasicMaterial;
};

interface Part { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial; matrix: THREE.Matrix4 }
interface Bucket { mat: THREE.Material; vc: boolean; parts: Part[]; cast: boolean; receive: boolean }

/**
 * Inside a character rig (`rig`), every plain part joins the surface-shaded bucket, tagged or
 * not, so a joint with skin, a shoe sole and a coffee cup is still one draw call.
 */
function bucketKey(mesh: THREE.Mesh, rig = false) {
  const mat = mesh.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
  if ((mat as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
    return `mat|${mat.uuid}|${mesh.castShadow}|${mesh.receiveShadow}`;
  }
  const sm = mat as THREE.MeshStandardMaterial;
  const keepMat = !!(sm.map || sm.normalMap || sm.bumpMap || isEmissive(sm));
  const base = keepMat ? `mat|${sm.uuid}`
    : surfaceOf(sm) || (rig && !isMetal(sm)) ? `vcs|${sm.side}|${sm.flatShading}`
    : `vc|${sm.side}|${sm.flatShading}|${isMetal(sm)}`;
  return `${base}|${mesh.castShadow}|${mesh.receiveShadow}`;
}

const isCharacter = (mat: THREE.Material) => [...vcCache.entries()].some(([k, m]) => m === mat && k.endsWith('|true'));

const vcFor = (key: string, mat: THREE.MeshStandardMaterial) =>
  vcMaterial(mat.side, !!mat.flatShading, isMetal(mat), key.startsWith('vcs'));

const vertexCount = (g: THREE.BufferGeometry) => g.index ? g.index.count : g.attributes.position.count;

/** An attribute's values as one tight array (packed and interleaved ones are unpacked). */
function values(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, size: number): ArrayLike<number> {
  if (a.array instanceof Float32Array && a.itemSize === size && !(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) return a.array;
  const out = new Float32Array(a.count * size);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k);
  return out;
}

/** Vertices written per slice of a merge: about a millisecond's work. */
const SLICE = 9000;

/**
 * Write every part, moved into place, straight into one geometry. No copies on the way: a
 * district has thousands of parts, and the garbage from cloning each one stalled frames.
 */
function* mergeSteps(parts: Part[], vc: boolean): Generator<void, THREE.BufferGeometry, void> {
  let n = 0;
  for (const p of parts) n += vertexCount(p.geo);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const col = vc ? new Float32Array(n * 3) : null;
  const nm = new THREE.Matrix3();
  let o = 0, since = 0;
  for (const { geo, mat, matrix } of parts) {
    let g = geo;
    if (!g.attributes.normal) { g = g.index ? g.toNonIndexed() : g.clone(); g.computeVertexNormals(); }
    const count = vertexCount(g), index = g.index?.array;
    const P = values(g.attributes.position, 3), N = values(g.attributes.normal, 3);
    const e = matrix.elements, m = nm.getNormalMatrix(matrix).elements;
    // A part that is already merged (a collapsed rig's joint, baked again into a far stand-in)
    // carries its colors, and for character parts its surface ids, in its own attributes.
    const own = vc && mat.vertexColors && g.attributes.color ? values(g.attributes.color, 3) : null;
    const keepUv = !vc || (own && isCharacter(mat));
    const T = keepUv && g.attributes.uv ? values(g.attributes.uv, 2) : null;
    // Character parts: the surface kind rides in uv.x for the shared surface shader (0 for
    // untagged parts, whose own uvs would otherwise read as a random surface).
    const surf = keepUv ? 0 : surfaceOf(mat);
    const c = mat.color;
    for (let i = 0; i < count; i++, o++) {
      const v = index ? index[i] : i, a = v * 3, b = o * 3;
      const x = P[a], y = P[a + 1], z = P[a + 2];
      pos[b] = e[0] * x + e[4] * y + e[8] * z + e[12];
      pos[b + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      pos[b + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = N[a], ny = N[a + 1], nz = N[a + 2];
      const ux = m[0] * nx + m[3] * ny + m[6] * nz, uy = m[1] * nx + m[4] * ny + m[7] * nz, uz = m[2] * nx + m[5] * ny + m[8] * nz;
      const inv = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1);
      nor[b] = ux * inv; nor[b + 1] = uy * inv; nor[b + 2] = uz * inv;
      if (T) { uv[o * 2] = T[v * 2]; uv[o * 2 + 1] = T[v * 2 + 1]; } else if (surf) uv[o * 2] = surf;
      if (col) {
        col[b] = c.r * (own ? own[a] : 1);
        col[b + 1] = c.g * (own ? own[a + 1] : 1);
        col[b + 2] = c.b * (own ? own[a + 2] : 1);
      }
      if (++since >= SLICE) { since = 0; yield; }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

const CHUNK = 36;
const tmpPos = new THREE.Vector3();

/**
 * Merge every static mesh under `root` (marked-dynamic subtrees are left alone).
 * `originZ` starts the chunk grid at a district's edge, so districts don't leave sliver chunks.
 * `chunk` false merges by material only: for a small rig part, which would otherwise split into
 * up to four meshes where it straddles a chunk line (x or z = 0 when it is baked unplaced).
 * A number is a chunk size of its own, for a wide open place that is seen all at once.
 *
 * A generator, so the work can be spread over frames: it yields every few meshes
 * and every merged bucket. The scene only changes at the very end, in one step
 * (victims out, merged meshes in), so a half-done bake never shows. The return
 * value is the number of meshes merged.
 */
export function* bakeSteps(root: THREE.Object3D, originZ = 0, chunk: boolean | number = true): Generator<void, number, void> {
  const size = typeof chunk === 'number' ? chunk : CHUNK;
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
    const key = chunk ? `${bucketKey(o)}|${Math.floor(tmpPos.x / size)},${Math.floor((tmpPos.z - originZ) / size)}` : bucketKey(o);
    const mat = o.material as THREE.MeshStandardMaterial;
    const vc = key.startsWith('vc');
    let b = buckets.get(key);
    if (!b) { b = { mat: vc ? vcFor(key, mat) : mat, vc, parts: [], cast: o.castShadow, receive: o.receiveShadow }; buckets.set(key, b); }
    b.parts.push({ geo: o.geometry, mat, matrix: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld) });
    victims.push(o);
    if (++n % 64 === 0) yield;
  }
  const merged: THREE.Mesh[] = [];
  for (const b of buckets.values()) {
    if (!b.parts.length) continue;
    const mesh = new THREE.Mesh(yield* mergeSteps(b.parts, b.vc), b.mat);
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
  // Freed in case they were drawn before their merge was done (a jump lands next to a new district).
  for (const v of victims) { v.parent = null; v.geometry.dispose(); }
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
        if (!b) { b = { mat: vc ? vcFor(key, mat) : mat, vc, parts: [], cast: m.castShadow, receive: m.receiveShadow }; buckets.set(key, b); }
        b.parts.push({ geo: m.geometry, mat, matrix: m.matrix });
        node.remove(m);
      }
      buckets.forEach((b) => {
        const mesh = new THREE.Mesh(drain(mergeSteps(b.parts, b.vc)), b.mat);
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
