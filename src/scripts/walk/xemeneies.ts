/*
  Les Tres Xemeneies (xemeneiesGeom.ts): the shell of the power station, in a few meshes that are always there,
  because its chimneys stand over the whole coast. The haze takes most of its color from far off, never all of it.
  What one only sees close by (doors, pipes, the ground round it) is in chimneysDistrict.ts.
*/
import * as THREE from 'three';
import { landEdge, shoreLine } from './farCoastGeom';
import { NOISE, patch } from './facadeShaders';
import { beaconPoints } from './horizon';
import { XEM_BAY, XEM_BAYS, XEM_BEACONS, XEM_BODY, XEM_CHIMNEY, XEM_DOORS, XEM_HALL, XEM_PASS, XEM_TOWERS } from './xemeneiesGeom';

/** The haze stops getting thicker this far into it: from the pier it is a pale shape, but it is there. */
const HAZE = 0.6;
const capFog = (s: { vertexShader: string; fragmentShader: string }) => {
  // Low down, the coastal mist still takes the base when seen from far off, so the towers rise out of it instead of floating.
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vXemY;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvXemY = (modelMatrix * vec4(transformed, 1.0)).y;');
  // The depth itself is held back, since the fog goes on in one of two places (postfx.ts).
  s.fragmentShader = s.fragmentShader
    .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>
  varying float vXemY;
  #ifdef USE_FOG
    #define vFogDepth min(vFogDepth, mix(fogNear, fogFar, mix(1.0, ${HAZE.toFixed(2)}, smoothstep(2.0, 34.0, vXemY))))
  #endif`)
    // Against the light and far away, concrete is darker than the sky behind it.
    .replace('#include <roughnessmap_fragment>', `#ifdef USE_FOG
    diffuseColor.rgb *= mix(1.0, 0.3, smoothstep(fogNear, fogFar * 1.1, vFogDepth));
  #endif
  #include <roughnessmap_fragment>`);
};

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** Raw concrete: pours one above the other, the marks of the boards, rain down it from every ledge. `uv.x` runs along the wall in meters. */
export function xemConcrete(color: number, key = 'body'): THREE.MeshStandardMaterial {
  const id = `${key}${color}`;
  let mat = mats.get(id);
  if (mat) return mat;
  mat = new THREE.MeshStandardMaterial({ color, roughness: 0.94 });
  patch(mat, 'xem-concrete2', (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vXw; varying vec2 vXu; varying float vXn;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvXw = (modelMatrix * vec4(transformed, 1.0)).xyz; vXu = uv; vXn = normalize(mat3(modelMatrix) * objectNormal).y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vXw; varying vec2 vXu; varying float vXn;\n${NOISE}
        float xemLine(float v, float half_, float w) { float d = abs(fract(v) - 0.5); return smoothstep(0.5 - half_ - w, 0.5 - half_ + w, d); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float s = vXu.x, y = vXw.y, wall = 1.0 - smoothstep(0.5, 0.8, abs(vXn));
          vec2 w = max(fwidth(vec2(s, y)), vec2(0.002));
          vec3 c = diffuseColor.rgb;
          c *= 0.86 + 0.24 * facFbm(vec2(s * 0.09, y * 0.07) + 3.7);
          float pour = floor(y / 1.65), lift = facHash(vec2(pour, 7.3));
          c *= 1.0 + wall * (lift - 0.5) * 0.09;
          // Boards, as long as they can be told apart.
          float board = facHash(vec2(floor(s / 0.42), pour));
          c *= 1.0 + wall * (board - 0.5) * 0.10 * clamp(1.4 - w.x * 4.0, 0.0, 1.0);
          c *= 1.0 - wall * 0.30 * xemLine(y / 1.65, 0.018, w.y / 1.65) * clamp(1.6 - w.y * 2.2, 0.0, 1.0);
          c *= 1.0 - wall * 0.12 * xemLine(s / 0.42, 0.03, w.x / 0.42) * clamp(1.0 - w.x * 6.0, 0.0, 1.0);
          // Holes of the ties, four to a sheet.
          vec2 t = vec2(fract(s / 1.26) - 0.5, fract(y / 1.65) - 0.5);
          c *= 1.0 - wall * 0.35 * smoothstep(0.05, 0.035, length(vec2(abs(t.x) - 0.25, abs(t.y) - 0.24) * vec2(1.26, 1.65))) * clamp(1.0 - w.y * 7.0, 0.0, 1.0);
          // Rain: long dark runs, and a little rust in some.
          float run = facNoise(vec2(s * 0.75, y * 0.035 + 9.0)), fine = facNoise(vec2(s * 3.1, y * 0.09));
          c *= 1.0 - wall * 0.26 * smoothstep(0.52, 0.86, run) * (0.55 + 0.45 * fine);
          c = mix(c, c * vec3(1.05, 0.86, 0.70), wall * 0.6 * smoothstep(0.72, 0.92, facNoise(vec2(s * 0.42 + 31.0, y * 0.05))));
          c *= mix(0.80, 1.0, smoothstep(0.0, 3.5, y));
          // Downward soffits under ledges and slots sit in shade, not warm ground bounce.
          c *= mix(vec3(1.0), vec3(0.38, 0.42, 0.48), smoothstep(-0.3, -0.8, vXn));
          diffuseColor.rgb = c;
        }`);
    capFog(s);
  });
  mats.set(id, mat);
  return mat;
}
const plain = new Map<number, THREE.MeshStandardMaterial>();
/** A plain color in the same haze: roofs, openings, ironwork. */
export function xemPlain(color: number, rough = 0.95): THREE.MeshStandardMaterial {
  let m = plain.get(color);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough }); patch(m, 'xem-plain2', capFog); plain.set(color, m); }
  return m;
}

type P2 = readonly [number, number];
/** Triangles gathered into one geometry; `uv.x` is meters along the wall. */
class Shell {
  pos: number[] = []; nor: number[] = []; uv: number[] = [];
  /** An upright quad from a to b, with a normal at each end. */
  quad(a: P2, b: P2, na: P2, nb: P2, y0: number, y1: number, s0: number, s1: number) {
    const v = (p: P2, y: number, n: P2, s: number) => { this.pos.push(p[0], y, p[1]); this.nor.push(n[0], 0, n[1]); this.uv.push(s, y); };
    v(a, y0, na, s0); v(b, y0, nb, s1); v(b, y1, nb, s1); v(a, y0, na, s0); v(b, y1, nb, s1); v(a, y1, na, s0);
  }
  /** A wall along a line, its face on the right of the way it runs; round where the line is. */
  wall(line: readonly P2[], y0: number, y1: number) {
    const n = line.slice(1).map((b, i): P2 => { const a = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const at = (i: number, k: number): P2 => { const o = n[k]; if (!o || n[i][0] * o[0] + n[i][1] * o[1] < 0.9) return n[i]; const x = n[i][0] + o[0], z = n[i][1] + o[1], l = Math.hypot(x, z); return [x / l, z / l]; };
    let s = 0;
    for (let i = 0; i + 1 < line.length; i++) { const l = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]); this.quad(line[i], line[i + 1], at(i, i - 1), at(i, i + 1), y0, y1, s, s + l); s += l; }
  }
  /** A box, without its underside. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, under = false) {
    this.wall([[x0, z1], [x1, z1]], y0, y1); this.wall([[x1, z1], [x1, z0]], y0, y1); this.wall([[x1, z0], [x0, z0]], y0, y1); this.wall([[x0, z0], [x0, z1]], y0, y1);
    this.flat([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], y1);
    if (under) this.flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, -1);
  }
  /** A flat top over a convex outline. */
  flat(o: readonly P2[], y: number, up = 1) {
    for (let i = 1; i + 1 < o.length; i++) for (const p of [o[0], o[i], o[i + 1]]) { this.pos.push(p[0], y, p[1]); this.nor.push(0, up, 0); this.uv.push(p[0], p[1]); }
  }
  mesh(m: THREE.Material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const q = new THREE.Mesh(g, m);
    q.castShadow = q.receiveShadow = true;
    return q;
  }
}

/** One rounded half of a tower, seen from above: from its cut face round the end and back. `s` is the side of it, +1 inland. */
function halfOutline(x: number, s: number): P2[] {
  const B = XEM_BODY, from = s > 0 ? XEM_PASS.z1 : XEM_PASS.z0, out: P2[] = [[x + s * B.w, from]];
  const n = 22, deep = B.d - B.flat;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; out.push([x + s * B.w * Math.cos(a), B.z + s * (B.flat + deep * Math.sin(a) ** 0.86)]); }
  out.push([x - s * B.w, from]);
  return out.reverse(); // the way round that puts the face on the outside
}

/** The whole shell, standing on the ground at `Y`. */
export function makeXemeneiesShell(Y: number, waterY: number): THREE.Group {
  const g = new THREE.Group(), body = new Shell(), hall = new Shell(), roof = new Shell(), dark = new Shell(), stack = new Shell();
  const B = XEM_BODY, P = XEM_PASS, H = XEM_HALL, foot = -1.2;

  // ---- The towers ----
  for (const x of XEM_TOWERS) {
    for (const s of [-1, 1]) {
      const o = halfOutline(x, s);
      body.wall(o, foot, B.h);
      body.wall([o[o.length - 1], o[0]], foot, B.h); // the face in the slot
      // A narrow slit high up beside each edge of the slot, and one low down.
      for (const e of [-1, 1]) {
        const fx = x + e * (B.w + 0.02), z = B.z + s * 3.9;
        for (const [y0, y1] of [[29, 43.5], [6, 14]]) dark.wall(e > 0 ? [[fx, z + 0.3], [fx, z - 0.3]] : [[fx, z - 0.3], [fx, z + 0.3]], y0, y1);
      }
      roof.flat(o, B.h - 0.55);
      // The edge stands up round the roof.
      const inner = o.map(([a, b]): P2 => [x + (a - x) * 0.94, B.z + (b - B.z) * 0.96]);
      body.wall([...inner].reverse(), B.h - 0.6, B.h);
      for (let i = 0; i + 1 < o.length; i++) for (const p of [o[i], o[i + 1], inner[i], o[i + 1], inner[i + 1], inner[i]]) { body.pos.push(p[0], B.h, p[1]); body.nor.push(0, 1, 0); body.uv.push(p[0], p[1]); }
    }
    // Between the halves: solid but for the slot at the foot, a small hole over it and a big one high up, each right through.
    const w = B.w - 0.55, z0 = P.z0, z1 = P.z1, mid = (z0 + z1) / 2;
    const fill: [number, number, number, number][] = [
      [P.h, 18.6, z0, z1], [18.6, 20.6, z0, mid - 0.9], [18.6, 20.6, mid + 0.7, z1], [20.6, 28.6, z0, z1],
      [28.6, 35.4, z0, mid - 1.1], [35.4, B.h - 0.5, z0, z1],
    ];
    for (const [y0, y1, a, b] of fill) body.box(x - w, y0, a, x + w, y1, b, true);
    // Beside the open slot, toward the sea, its closed twin.
    for (const e of [-1, 1]) { const fx = x + e * (B.w + 0.02), a = B.z - B.slot, b = B.z - 0.3; dark.wall(e > 0 ? [[fx, b], [fx, a]] : [[fx, a], [fx, b]], foot, P.h); }
    roof.flat([[x - w, z0], [x - w, z1], [x + w, z1], [x + w, z0]], B.h - 0.45);
    // Ledges across the slot.
    for (const y of [P.h + 0.2, 18.4, 20.9, 28.2, 35.8]) body.box(x - B.w - 0.18, y - 0.25, z0 - 0.35, x + B.w + 0.18, y + 0.25, z1 + 0.35, true);

    // The chimney: a turned profile, with the step in near the top, and two galleries round it.
    const seg = 28, ring = (r: number, k: number): P2 => { const a = (k / seg) * Math.PI * 2; return [x + Math.cos(a) * r, B.z + Math.sin(a) * r]; };
    const turn = (prof: readonly (readonly [number, number])[]) => {
      for (let i = 0; i + 1 < prof.length; i++) {
        const [y0, r0] = prof[i], [y1, r1] = prof[i + 1], tilt = (r0 - r1) / Math.max(0.001, Math.hypot(y1 - y0, r1 - r0)), out = (y1 - y0) / Math.max(0.001, Math.hypot(y1 - y0, r1 - r0));
        for (let k = 0; k < seg; k++) {
          const v = (r: number, y: number, j: number) => { const q = ring(r, j), a = (j / seg) * Math.PI * 2; stack.pos.push(q[0], y, q[1]); stack.nor.push(Math.cos(a) * out, tilt, Math.sin(a) * out); stack.uv.push(((j / seg) * Math.PI * 2) * 2.6, y); };
          v(r0, y0, k + 1); v(r0, y0, k); v(r1, y1, k); v(r0, y0, k + 1); v(r1, y1, k); v(r1, y1, k + 1);
        }
      }
    };
    turn(XEM_CHIMNEY);
    for (const [y, r] of [[60.5, 2.76], [82, 2.2]] as const) turn([[y, r - 0.1], [y, r + 0.55], [y + 0.16, r + 0.55], [y + 0.16, r - 0.1]]);
    dark.flat(Array.from({ length: seg }, (_, k) => ring(0.8, seg - k)), XEM_CHIMNEY[XEM_CHIMNEY.length - 1][0] - 0.05);
  }

  // ---- The hall: concrete posts, tall windows between them, a band of wall over them, and slots of light in its roof ----
  const long = (doors: readonly { x0: number; x1: number }[], z0: number, z1: number, out: number) => {
    // Seven windows to every two bays; a doorway takes the wall away under them.
    const n = XEM_BAYS * 4, step = (H.x1 - H.x0) / n, sill = 7.4, head = H.h - 1.5;
    for (let i = 0; i < n; i++) {
      const a = H.x0 + i * step, b = a + step;
      hall.box(a, foot, z0, a + 0.7, H.h, z1);
      hall.box(a + 0.7, sill - 0.6, z0, b, sill, z1, true); hall.box(a + 0.7, head, z0, b, H.h, z1, true);
      // Under the windows: closed, but for where a doorway is.
      let x = a + 0.7;
      for (const d of doors) if (d.x1 > x && d.x0 < b) { if (d.x0 > x) hall.box(x, foot, z0 + 0.12, d.x0, sill - 0.5, z1 - 0.12); x = Math.min(b, d.x1); }
      if (x < b) hall.box(x, foot, z0 + 0.12, b, sill - 0.5, z1 - 0.12);
      // Iron bars in the window, and what panes are left in it.
      const zm = (z0 + z1) / 2;
      for (let k = 1; k < 4; k++) dark.box(a + 0.7 + ((step - 0.7) * k) / 4 - 0.04, sill, zm - 0.05, a + 0.7 + ((step - 0.7) * k) / 4 + 0.04, head, zm + 0.05);
      for (let k = 1; k < 3; k++) dark.box(a + 0.7, sill + ((head - sill) * k) / 3 - 0.04, zm - 0.05, b, sill + ((head - sill) * k) / 3 + 0.04, zm + 0.05, true);
    }
    // A post on the outside at every joint.
    for (let i = 0; i <= XEM_BAYS; i++) { const x = H.x0 + i * XEM_BAY; const [a, b] = out < 0 ? [z0 - 0.55, z0] : [z1, z1 + 0.55]; hall.box(Math.max(H.x0, x - 0.55), foot, a, Math.min(H.x1, x + 0.55), H.h + 0.5, b); }
  };
  long(XEM_DOORS.sea, H.z0, H.z0 + H.wall, -1);
  long(XEM_DOORS.land, H.z1 - H.wall, H.z1, 1);
  for (const [x0, x1] of [[H.x0, H.x0 + H.wall], [H.x1 - H.wall, H.x1]]) {
    const E = XEM_DOORS.ends;
    hall.box(x0, foot, H.z0, x1, H.h, E.z0); hall.box(x0, foot, E.z1, x1, H.h, H.z1); hall.box(x0, XEM_DOORS.endH, E.z0, x1, H.h, E.z1, true);
  }
  // The roof: a slab with a long slot in every half bay, an upstand round each, and red along the joints.
  const red = new Shell(), rz0 = H.z0 + 5.4, rz1 = H.z1 - 5.4;
  hall.box(H.x0, H.h, H.z0, H.x1, H.h + 0.45, rz0, true); hall.box(H.x0, H.h, rz1, H.x1, H.h + 0.45, H.z1, true);
  for (let i = 0; i < XEM_BAYS * 2; i++) {
    const a = H.x0 + (i * XEM_BAY) / 2, w = XEM_BAY / 2;
    hall.box(a, H.h, rz0, a + w / 2 - 0.9, H.h + 0.45, rz1, true); hall.box(a + w / 2 + 0.9, H.h, rz0, a + w, H.h + 0.45, rz1, true);
    for (const e of [-1, 1]) hall.box(a + w / 2 + e * 1.0 - 0.1, H.h + 0.45, rz0 - 0.2, a + w / 2 + e * 1.0 + 0.1, H.h + 0.95, rz1 + 0.2);
    for (const z of [rz0 - 0.1, rz1 + 0.1]) hall.box(a + w / 2 - 1.1, H.h + 0.45, z - 0.1, a + w / 2 + 1.1, H.h + 0.95, z + 0.1);
  }
  for (let i = 0; i <= XEM_BAYS; i++) { const x = Math.min(H.x1 - 0.2, Math.max(H.x0 + 0.2, H.x0 + i * XEM_BAY)); red.box(x - 0.2, H.h + 0.45, H.z0 + 0.1, x + 0.2, H.h + 0.6, H.z1 - 0.1); }
  // The low edge round it.
  for (const [a, b, c, d] of [[H.x0, H.z0, H.x1, H.z0 + 0.3], [H.x0, H.z1 - 0.3, H.x1, H.z1], [H.x0, H.z0, H.x0 + 0.3, H.z1], [H.x1 - 0.3, H.z0, H.x1, H.z1]]) hall.box(a, H.h + 0.4, b, c, H.h + 0.9, d);

  // The land it stands on and the beach before it, just under the real ones, for whoever sees it from the far side of town.
  const land = new Shell(), low = -0.36, sea = waterY - Y - 0.15, xs = [680, 740, 800, 810, 820, 830, 940, 1230];
  for (let i = 0; i + 1 < xs.length; i++) {
    const [a, b] = [xs[i], xs[i + 1]], up = [0, 1, 0], v = (x: number, y: number, z: number) => { land.pos.push(x, y, z); land.nor.push(...up); land.uv.push(x, z); };
    const strip = (za: (x: number) => number, ya: number, zb: (x: number) => number, yb: number) => { v(a, ya, za(a)); v(a, yb, zb(a)); v(b, yb, zb(b)); v(a, ya, za(a)); v(b, yb, zb(b)); v(b, ya, za(b)); };
    strip(shoreLine, sea, landEdge, low); strip(landEdge, low, () => 200, low);
  }
  const ground = land.mesh(xemPlain(0xb8a98c));
  ground.castShadow = false;
  g.add(ground, body.mesh(xemConcrete(0xb8ada0)), hall.mesh(xemConcrete(0xa8a49c, 'hall')), stack.mesh(xemConcrete(0x9c958c, 'stack')), roof.mesh(xemPlain(0x8a7a6c)), dark.mesh(xemPlain(0x1b1d20)), red.mesh(xemPlain(0x9a4634)));
  for (const c of g.children) c.userData.baked = true;
  g.position.y = Y;
  g.userData.always = true;
  g.name = 'xemeneies';
  return g;
}
/** The red lights on the chimneys. */
export const xemBeacons = (Y: number) => beaconPoints(XEM_TOWERS.flatMap((x) => XEM_BEACONS.flatMap((y) => { const p = [...XEM_CHIMNEY].reverse().find(([h]) => h <= y) ?? XEM_CHIMNEY[0]; const r = y > 109 ? 0 : p[1] + 0.2; return [x - r, Y + y, XEM_BODY.z - (r ? 0.3 : 0)]; })));
