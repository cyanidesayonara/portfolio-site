/*
  The roadway of Avinguda d'Alfons XIII, which is Avinguda del Marquès de Mont-roig from Pep Ventura on, and of the two smaller streets that meet it:
  asphalt between two low curbs, with its painted lines. The
  districts it runs through each lay their own length (blocksDistrict.ts, tarradellas.ts, ronda.ts, townEdges.ts).
*/
import * as THREE from 'three';
import { patchRoad, patchWorn } from './wear';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, box } from './models';
import { asphaltTextures } from './textures';
import { put, type GroundFn } from './civicKit';
import { ALFONS, AVENUE_HALF, CROSSINGS, ROAD, ROUNDABOUT, STREET_HALF, offsetLine, onRoad, type Pt } from './avenueGeom';
import { AVENUE_DZ, RONDA_DX } from './marinaOffset';
import { TRAM_STRIP } from './tramGeom';

let mat: THREE.MeshStandardMaterial | undefined, paint: THREE.MeshStandardMaterial | undefined;
export function avenueAsphalt() {
  if (!mat) {
    const a = asphaltTextures();
    mat = new THREE.MeshStandardMaterial({ map: a.map, normalMap: a.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: a.roughnessMap, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    mat.userData.noFade = true;
    patchRoad(mat);
  }
  return mat;
}
/**
  Painted lines: `line(w, d, x, z, ry)` marks one, and `lay` adds them all as one mesh. Like the road
  it stays solid when the camera comes close, so it is kept out of the bake.
*/
export function roadLines(y: number) {
  const parts: THREE.BufferGeometry[] = [];
  return {
    line(w: number, d: number, x: number, z: number, ry = 0) { parts.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY(ry).translate(x, y, z)); },
    lay(root: THREE.Object3D) {
      if (!parts.length) return;
      paint ??= new THREE.MeshStandardMaterial({ color: 0xe4e1d6, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      if (!paint.userData.noFade) patchWorn(paint, 'paint', true);
      paint.userData.noFade = true;
      const m = new THREE.Mesh(mergeGeometries(parts), paint);
      m.receiveShadow = true;
      m.userData.baked = true;
      root.add(m);
    },
  };
}

/** Make one mesh of all the asphalt under `root`, and one of all its painted lines. Call it when the roads are laid. */
export function joinRoads(root: THREE.Object3D) {
  root.updateWorldMatrix(true, true);
  const back = root.matrixWorld.clone().invert();
  for (const m of [mat, paint]) {
    const found: THREE.Mesh[] = [];
    root.traverse((o) => { if (m && o instanceof THREE.Mesh && o.material === m) found.push(o); });
    if (found.length < 2) continue;
    const parts = found.map((o) => {
      const g: THREE.BufferGeometry = o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      return g.applyMatrix4(back.clone().multiply(o.matrixWorld));
    });
    for (const o of found) { o.removeFromParent(); o.geometry.dispose(); }
    const one = new THREE.Mesh(mergeGeometries(parts.some((p) => !p.index) ? parts.map((p) => (p.index ? p.toNonIndexed() : p)) : parts), m);
    one.receiveShadow = true;
    one.userData.baked = true;
    root.add(one);
  }
}

/** Lay the street from x0 to x1 about `z`; no lines or curbs inside `gaps` (the roundabout, the crossings), no seaward curb inside `mouths` and no inland one inside `back`, and from `tramFrom` on nothing in the middle, which the tram has (tramStop.ts). */
export function layAvenue(root: THREE.Object3D, ground: GroundFn, Y: number, x0: number, x1: number, z: number, gaps: readonly (readonly [number, number])[] = [], mouths: readonly (readonly [number, number])[] = [], tramFrom = Infinity, back: readonly (readonly [number, number])[] = []) {
  const half = TRAM_STRIP.z1 - ROAD.z, split = Math.min(x1, Math.max(x0, tramFrom));
  for (const [a, b, z0, z1] of [[x0, split, -AVENUE_HALF, AVENUE_HALF], [split, x1, -AVENUE_HALF, -half], [split, x1, half, AVENUE_HALF]]) {
    if (b - a < 0.01) continue;
    const road = ground(a, b, z + z0, z + z1, Y + 0.004, avenueAsphalt(), 6);
    road.userData.baked = true;
    root.add(road);
  }
  const lines = roadLines(Y + 0.018), curb = M(0xbdb7aa, 0.9);
  const flat = (o: THREE.Mesh) => { o.castShadow = false; o.receiveShadow = true; return o; };
  // The stretches between the gaps.
  const between = (holes: readonly (readonly [number, number])[]) => {
    const runs: [number, number][] = [];
    let a = x0;
    for (const [g0, g1] of [...holes].sort((p, q) => p[0] - q[0])) { if (g0 > a) runs.push([a, Math.min(g0, x1)]); a = Math.max(a, g1); }
    if (a < x1) runs.push([a, x1]);
    return runs;
  };
  for (const s of [-1, 1]) for (const [p, q] of between([...gaps, ...(s < 0 ? mouths : back)])) put(root, flat(box(q - p, 0.1, 0.22, curb)), (p + q) / 2, Y + 0.04, z + s * (AVENUE_HALF + 0.05));
  for (const [p, to] of between(gaps)) {
    const q = Math.min(to, tramFrom - 1);
    if (q <= p) continue;
    const l = q - p, m = (p + q) / 2;
    for (const s of [-1, 1]) {
      lines.line(l, 0.11, m, z + s * 0.14);
      for (let x = Math.ceil(p / 7) * 7; x + 3 < q; x += 7) lines.line(3, 0.12, x + 1.5, z + s * 3.2);
    }
  }
  lines.lay(root);
}

/**
  One of the two smaller streets (ARM_LINES), as far as `inside` says: asphalt, curbs and a dashed
  middle line. `line` is in the frame of `root`, which is `dx`, `dz` from the avenue's local one. Where `open`
  says so another street comes in at one side: 1 is the right of the way the line runs.
*/
export function layStreet(root: THREE.Object3D, Y: number, line: readonly Pt[], inside: (x: number, z: number) => boolean, dx = RONDA_DX, dz = AVENUE_DZ, open: (x: number, z: number, side: 1 | -1) => boolean = () => false) {
  const L = offsetLine(line, STREET_HALF), R = offsetLine(line, -STREET_HALF), L2 = offsetLine(line, STREET_HALF + 0.2), R2 = offsetLine(line, -STREET_HALF - 0.2);
  /** A strip between two lines over the stretches where `keep` holds. */
  const strip = (a: readonly Pt[], b: readonly Pt[], ya: number, yb: number, keep: (i: number) => boolean) => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i + 1 < line.length; i++) {
      if (!keep(i) || !keep(i + 1)) continue;
      const k = pos.length / 3;
      for (const [q, y] of [[a[i], ya], [b[i], yb], [b[i + 1], yb], [a[i + 1], ya]] as const) { pos.push(q[0], y, q[1]); uv.push(q[0] / 6, q[1] / 6); }
      idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const here = (i: number) => inside(line[i][0], line[i][1]);
  // The roadway starts under the roundabout's own asphalt; its curbs and line start clear of it.
  const clear = (i: number) => {
    const x = line[i][0] - dx, z = line[i][1] - dz;
    return here(i) && !onRoad(x, z) && Math.hypot(x - ROUNDABOUT.x, z - ROUNDABOUT.z) > 15.3 && !(x < -140 && z > 128.8 && z < 134) && Math.abs(z + AVENUE_DZ - ALFONS.z) > ALFONS.half
      && !CROSSINGS.some((c) => x > c.x0 - 0.4 && x < c.x1 + 0.4 && z > c.z0 - 0.4 && z < c.z1 + 0.4);
  };
  const right = (i: number) => clear(i) && !open(line[i][0], line[i][1], 1), left = (i: number) => clear(i) && !open(line[i][0], line[i][1], -1);
  const road = new THREE.Mesh(strip(L, R, Y + 0.012, Y + 0.012, here), avenueAsphalt());
  road.receiveShadow = true;
  road.userData.baked = true;
  root.add(road);
  const curb = M(0xbdb7aa, 0.9);
  for (const g of [strip(L2, L, Y + 0.09, Y + 0.09, right), strip(L, L, Y + 0.09, Y, right), strip(L2, L2, Y, Y + 0.09, right),
    strip(R, R2, Y + 0.09, Y + 0.09, left), strip(R, R, Y, Y + 0.09, left), strip(R2, R2, Y + 0.09, Y, left)]) {
    const c = new THREE.Mesh(g, curb);
    c.receiveShadow = true;
    root.add(c);
  }
  const lines = roadLines(Y + 0.026);
  for (let i = 4; i + 3 < line.length; i += 9) if ([i - 4, i, i + 3].every((k) => right(k) && left(k))) lines.line(2.2, 0.12, line[i][0], line[i][1], -Math.atan2(line[i + 1][1] - line[i - 1][1], line[i + 1][0] - line[i - 1][0]));
  lines.lay(root);
}

/** The bars and ribbed paving of zebra `c`, moved by `dx`, `dz` into the frame of `root`. */
export function layCrossing(root: THREE.Object3D, Y: number, c: (typeof CROSSINGS)[number], dx = 0, dz = 0) {
  const lines = roadLines(Y + 0.03), tac = M(0xb06a54, 0.9), wide = c.along === 'x' && c.z1 - c.z0 > 10;
  const half = wide ? AVENUE_HALF : STREET_HALF, mx = (c.x0 + c.x1) / 2 + dx, mz = (c.z0 + c.z1) / 2 + dz;
  const w = c.along === 'x' ? c.x1 - c.x0 : c.z1 - c.z0;
  const tram = wide && c.x0 > TRAM_STRIP.x0 ? TRAM_STRIP.z1 - ROAD.z : 0;
  for (let q = -half + 0.55; q < half - 0.3; q += 1) { if (Math.abs(q) < tram) continue; if (c.along === 'x') lines.line(w - 1, 0.5, mx, mz + q); else lines.line(0.5, w - 1, mx + q, mz); }
  // Where traffic stops: the right half of the road, coming in.
  if (wide) for (const s of [-1, 1]) lines.line(0.4, half - 0.4 - tram, mx + s * (w / 2 + 0.6), mz - s * (half + tram) / 2);
  lines.lay(root);
  for (const s of [-1, 1]) {
    const t = c.along === 'x' ? box(w - 1, 0.02, 0.7, tac) : box(0.7, 0.02, w - 1, tac);
    t.castShadow = false;
    t.receiveShadow = true;
    if (c.along === 'x') put(root, t, mx, Y + 0.012, mz + s * (half + 0.6)); else put(root, t, mx + s * (half + 0.6), Y + 0.012, mz);
  }
}
