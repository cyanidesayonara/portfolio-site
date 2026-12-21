/*
  Lofted surfaces for the characters (visual roadmap step 5): a smooth closed
  tube through a list of elliptical rings, so a dog's body or a person's head is
  one continuous shape with smooth normals instead of overlapping spheres and
  capsules. Three.js only, so the tests can import it.
*/
import * as THREE from 'three';

export interface Ring {
  /** Center of the ring. */
  c: THREE.Vector3;
  /** Half-axes: `a` along `u`, `b` along `v` (both unit, perpendicular to the spine). */
  a: number;
  b: number;
  u: THREE.Vector3;
  v: THREE.Vector3;
}

/**
  A closed loft: rings joined by quads, with both ends capped by a point on the
  spine. Vertices are shared round each ring (no seam), so normals come out
  smooth everywhere.
*/
export function loftGeometry(rings: Ring[], seg = 14) {
  const pos: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  for (const r of rings) {
    for (let k = 0; k < seg; k++) {
      const t = (k / seg) * Math.PI * 2;
      p.copy(r.c).addScaledVector(r.u, Math.cos(t) * r.a).addScaledVector(r.v, Math.sin(t) * r.b);
      pos.push(p.x, p.y, p.z);
    }
  }
  const n = rings.length;
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < seg; k++) {
      const a = i * seg + k, b = i * seg + ((k + 1) % seg), c = (i + 1) * seg + k, d = (i + 1) * seg + ((k + 1) % seg);
      idx.push(a, c, b, b, c, d);
    }
  }
  // End caps: a vertex on the spine just past each end ring.
  const spineEnd = (r: Ring, toward: Ring) => p.copy(r.c).addScaledVector(toward.c.clone().sub(r.c).normalize(), -Math.min(r.a, r.b) * 0.6);
  const first = pos.length / 3;
  spineEnd(rings[0], rings[1]);
  pos.push(p.x, p.y, p.z);
  const last = pos.length / 3;
  spineEnd(rings[n - 1], rings[n - 2]);
  pos.push(p.x, p.y, p.z);
  for (let k = 0; k < seg; k++) {
    const k1 = (k + 1) % seg;
    idx.push(first, k, k1);
    idx.push(last, (n - 1) * seg + k1, (n - 1) * seg + k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/**
  Rings along a spine in the x-y plane (z is sideways), each turned to face
  along the spine: `[x, y, a, b]` with `a` the half-height in the spine's plane
  and `b` the half-width. For a dog's body and neck.
*/
export function spineRings(pts: [number, number, number, number][]): Ring[] {
  // -z keeps (tangent, u, v) the same handedness as stackRings, so faces wind outward.
  const z = new THREE.Vector3(0, 0, -1);
  return pts.map(([x, y, a, b], i) => {
    const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
    const tan = new THREE.Vector3(next[0] - prev[0], next[1] - prev[1], 0).normalize();
    // In-plane normal: the tangent turned a quarter turn (up for a spine running along +x).
    const u = new THREE.Vector3(-tan.y, tan.x, 0);
    return { c: new THREE.Vector3(x, y, 0), a, b, u, v: z.clone() };
  });
}

/**
  Horizontal rings stacked up y: `[y, x, a, b]` with the center pushed forward
  by `x`, `a` the half-depth (front to back, along +x) and `b` the half-width.
  For a head with a jaw and chin.
*/
export function stackRings(pts: [number, number, number, number][]): Ring[] {
  const u = new THREE.Vector3(1, 0, 0), v = new THREE.Vector3(0, 0, 1);
  return pts.map(([y, x, a, b]) => ({ c: new THREE.Vector3(x, y, 0), a, b, u: u.clone(), v: v.clone() }));
}

/** Rings with `n - 1` extra rings blended in between each pair, for a finer loft. */
export function densify(rings: Ring[], n: number): Ring[] {
  const out: Ring[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i], r1 = rings[i + 1];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push({
        c: r0.c.clone().lerp(r1.c, t),
        a: r0.a + (r1.a - r0.a) * t,
        b: r0.b + (r1.b - r0.b) * t,
        u: r0.u.clone().lerp(r1.u, t).normalize(),
        v: r0.v.clone().lerp(r1.v, t).normalize(),
      });
    }
  }
  out.push(rings[rings.length - 1]);
  return out;
}

/**
  A shell over a lofted shape, such as hair over a head: each vertex is pushed
  out from its ring's center by `out` where `cover(x, y, z)` is 1 and pulled in
  by `inner` (hidden inside the shape) where it is 0, so the shell ends in a
  soft line (a hairline) instead of a hard brim.
*/
export function shellGeometry(rings: Ring[], seg: number, cover: (x: number, y: number, z: number) => number, out = 1.07, inner = 0.9) {
  const g = loftGeometry(rings, seg);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const ringCount = rings.length;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const r = i < ringCount * seg ? rings[Math.floor(i / seg)] : rings[i === ringCount * seg ? 0 : ringCount - 1];
    p.fromBufferAttribute(pos, i);
    const w = Math.max(0, Math.min(1, cover(p.x, p.y, p.z)));
    p.sub(r.c).multiplyScalar(inner + (out - inner) * w).add(r.c);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
