/*
  Card geometry for the trees (foliage.ts): leaf-cluster canopies, palm fronds
  and cypress sprays. Three.js only, so the tests can import it; randomness comes
  in as a seeded generator.
*/
import * as THREE from 'three';

/** Accumulates quads with explicit normals and uvs into one geometry. */
export class CardBuilder {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  /** A quad from four corners (counter-clockwise), with one normal per corner and a uv rect. */
  quad(p: THREE.Vector3[], n: THREE.Vector3[], u0: number, v0: number, u1: number, v1: number) {
    const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(p[i].x, p[i].y, p[i].z);
      this.nor.push(n[i].x, n[i].y, n[i].z);
      this.uv.push(uvs[i][0], uvs[i][1]);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}

const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

/**
  A cloud of leaf-cluster cards filling an ellipsoid canopy. Cards are placed
  around `centers` (twig ends); normals blend the direction out of the crown
  with a little of each card's own facing.
*/
export function canopyGeometry(r: () => number, centers: THREE.Vector3[], crown: THREE.Vector3, radii: THREE.Vector3, perCluster = 7, cardSize = 1.9) {
  const b = new CardBuilder();
  const out = new THREE.Vector3();
  for (const c of centers) {
    for (let k = 0; k < perCluster; k++) {
      const p = new THREE.Vector3((r() - 0.5) * 1.5, (r() - 0.5) * 1.1, (r() - 0.5) * 1.5).add(c);
      const s = cardSize * (0.75 + r() * 0.5);
      tmpE.set((r() - 0.5) * Math.PI, r() * Math.PI * 2, (r() - 0.5) * Math.PI * 0.6);
      tmpQ.setFromEuler(tmpE);
      const ax = new THREE.Vector3(s / 2, 0, 0).applyQuaternion(tmpQ);
      const ay = new THREE.Vector3(0, s / 2, 0).applyQuaternion(tmpQ);
      const face = new THREE.Vector3(0, 0, 1).applyQuaternion(tmpQ);
      const corners = [
        p.clone().sub(ax).sub(ay), p.clone().add(ax).sub(ay), p.clone().add(ax).add(ay), p.clone().sub(ax).add(ay),
      ];
      const normals = corners.map((q) => {
        out.copy(q).sub(crown).divide(radii);
        if (out.lengthSq() < 1e-4) out.set(0, 1, 0);
        out.normalize();
        // Face the card's side that points out of the crown.
        const f = face.dot(out) < 0 ? face.clone().negate() : face.clone();
        return out.clone().multiplyScalar(0.82).add(f.multiplyScalar(0.18)).normalize();
      });
      const v = Math.floor(r() * 4);
      const u0 = (v % 2) * 0.5, v0 = Math.floor(v / 2) * 0.5;
      b.quad(corners, normals, u0, v0, u0 + 0.5, v0 + 0.5);
    }
  }
  return b.geometry();
}

/**
  Palm fronds: arched strips folded into a shallow V along the rachis, base at
  the crown. `count` fronds spread round the crown, drooping more the lower
  they sit.
*/
export function frondGeometry(r: () => number, count: number, length: number, width: number, droop = 1.6) {
  const b = new CardBuilder();
  const SEG = 9;
  for (let i = 0; i < count; i++) {
    const yaw = (i / count) * Math.PI * 2 + (r() - 0.5) * 0.4;
    // Upper fronds rise, lower ones arch out and hang.
    const tier = i % 3;
    const lift = tier === 0 ? 0.75 : tier === 1 ? 0.35 : -0.05;
    const L = length * (0.85 + r() * 0.25) * (tier === 0 ? 0.85 : 1);
    const W = width * (0.85 + r() * 0.3);
    const dr = droop * (tier === 2 ? 1.25 : tier === 1 ? 1 : 0.7);
    const fold = W * 0.22;
    const twist = (r() - 0.5) * 0.5;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const pt = (t: number, side: number) => {
      // Along the frond: out and up at the start, then arching down.
      const x = t * L;
      const y = Math.sin(lift) * x - dr * t * t * L * 0.45;
      const half = W / 2 * (t < 0.1 ? t * 10 * 0.6 + 0.4 : 1 - Math.pow((t - 0.1) / 0.9, 1.6) * 0.75);
      const sideW = side * half;
      const yy = y + Math.abs(side) * fold * (1 - t) + sideW * twist * t;
      return new THREE.Vector3(x * cy - sideW * sy, yy, x * sy + sideW * cy);
    };
    const up = new THREE.Vector3();
    for (let s = 0; s < SEG; s++) {
      const t0 = s / SEG, t1 = (s + 1) / SEG;
      for (const [sa, sb] of [[-1, 0], [0, 1]] as const) {
        const ps = [pt(t0, sa), pt(t0, sb), pt(t1, sb), pt(t1, sa)];
        // Normals: up and out of the crown, so fronds light as a soft head.
        const ns = ps.map((q) => up.set(q.x * 0.35, Math.max(0.6, 1 - q.length() * 0.05), q.z * 0.35).normalize().clone());
        const va = (sa + 1) / 2, vb = (sb + 1) / 2;
        b.quad(ps, ns, t0, va, t1, vb);
      }
    }
  }
  return b.geometry();
}

/** Cypress foliage: upright cards round a spindle, widest a third of the way up. */
export function cypressGeometry(r: () => number, height: number, radius: number) {
  const b = new CardBuilder();
  const base = 1.0, top = height;
  const prof = (t: number) => radius * Math.pow(Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI), 0.8) * (1 - t * 0.35);
  const n = Math.round(height * 7);
  const out = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = r();
    const y = base + t * (top - base);
    const rad = prof(t) * (0.55 + r() * 0.45);
    const a = r() * Math.PI * 2;
    const cx = Math.cos(a) * rad, cz = Math.sin(a) * rad;
    const h = (top - base) * (0.16 + r() * 0.1), w = h * 0.5;
    // Cards face out of the spindle, turned a little at random.
    const yaw = a + (r() - 0.5) * 1.2;
    const tx = -Math.sin(yaw) * w / 2, tz = Math.cos(yaw) * w / 2;
    const tilt = (r() - 0.5) * 0.3;
    const p0 = new THREE.Vector3(cx - tx, y - h / 2, cz - tz), p1 = new THREE.Vector3(cx + tx, y - h / 2, cz + tz);
    const p2 = new THREE.Vector3(cx + tx + tilt * cx, y + h / 2, cz + tz + tilt * cz), p3 = new THREE.Vector3(cx - tx + tilt * cx, y + h / 2, cz - tz + tilt * cz);
    const ns = [p0, p1, p2, p3].map((q) => out.set(q.x, (q.y - (base + top) * 0.45) * 0.25, q.z).normalize().clone());
    b.quad([p0, p1, p2, p3], ns, 0, 0, 1, 1);
  }
  return b.geometry();
}


/**
  A shrub: leaf cards scattered through an ellipsoid (half-axes `rx`, `ry`) centered
  on the origin, thickest toward the surface, with normals pointing out of the
  bush so it shades as one rounded mass.
*/
export function shrubGeometry(r: () => number, rx: number, ry: number, cards = 28, cardSize = rx * 0.75) {
  const b = new CardBuilder();
  const radii = new THREE.Vector3(rx, ry, rx);
  const out = new THREE.Vector3();
  for (let k = 0; k < cards; k++) {
    // A direction biased upward (a bush is fullest on top), pushed out toward the surface.
    const th = r() * Math.PI * 2, y = r() * 1.6 - 0.6;
    const d = new THREE.Vector3(Math.cos(th) * Math.sqrt(Math.max(0, 1 - y * y)), y, Math.sin(th) * Math.sqrt(Math.max(0, 1 - y * y)));
    const p = d.clone().multiply(radii).multiplyScalar(0.55 + r() * 0.42);
    const s = cardSize * (0.75 + r() * 0.5);
    tmpE.set((r() - 0.5) * Math.PI, r() * Math.PI * 2, (r() - 0.5) * Math.PI * 0.6);
    tmpQ.setFromEuler(tmpE);
    const ax = new THREE.Vector3(s / 2, 0, 0).applyQuaternion(tmpQ);
    const ay = new THREE.Vector3(0, s / 2, 0).applyQuaternion(tmpQ);
    const face = new THREE.Vector3(0, 0, 1).applyQuaternion(tmpQ);
    const corners = [p.clone().sub(ax).sub(ay), p.clone().add(ax).sub(ay), p.clone().add(ax).add(ay), p.clone().sub(ax).add(ay)];
    const normals = corners.map((q) => {
      out.copy(q).divide(radii);
      if (out.lengthSq() < 1e-4) out.set(0, 1, 0);
      out.normalize();
      const f = face.dot(out) < 0 ? face.clone().negate() : face.clone();
      return out.clone().multiplyScalar(0.82).add(f.multiplyScalar(0.18)).normalize();
    });
    const v = Math.floor(r() * 4);
    const u0 = (v % 2) * 0.5, v0 = Math.floor(v / 2) * 0.5;
    b.quad(corners, normals, u0, v0, u0 + 0.5, v0 + 0.5);
  }
  return b.geometry();
}
