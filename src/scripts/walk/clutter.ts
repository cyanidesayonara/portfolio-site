/*
  Street clutter that repeats all over town: parked scooters, recycling containers and washing on
  balconies. One geometry, one material and one instanced mesh per kind (the color number rides in
  the instance scale, shopTrades.ts `encode`). Where they stand is data: tools/clutter-spots.mjs
  picks the spots in the running game and writes data/clutter.json.
*/
import * as THREE from 'three';
import raw from './data/clutter.json';
import type { BoxCollider } from './level';
import type { InstanceSink } from './layout';
import { boxAt, merge, partPatch } from './shopfronts';
import { encode } from './shopTrades';

/** kind (0 scooter, 1 container), x, z, turn about y, color number, district that builds it. */
export type ClutterSpot = [0 | 1, number, number, number, number, string];
export const CLUTTER = raw as unknown as ClutterSpot[];
/** Half length (local x) and half depth of each kind, and its height. */
export const CLUTTER_SIZE = [[0.95, 0.34, 1.1], [0.72, 0.62, 1.6]] as const;

/** Marks which color a part takes, in uv.x: see the shader below. */
const part = (g: THREE.BufferGeometry, id: number) => {
  const n = g.attributes.position.count, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) uv[i * 2] = id;
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
};
const PAINT = 0, BLACK = 1, CHROME = 2, SEAT = 3, LAMP = 4, RED = 5, BODY = 6;

/** A profile in the x-y plane, `w` wide across z, with soft edges. */
export const slab = (pts: [number, number][], w: number, bevel = 0.025) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
  return g.translate(0, 0, -(w - bevel * 2) / 2);
};
const rodAt = (a: [number, number, number], b: [number, number, number], r: number, seg = 6) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
};

function scooterGeometry() {
  const wheel = (x: number) => [
    part(rodAt([x, 0.24, -0.055], [x, 0.24, 0.055], 0.24, 16), BLACK),
    part(rodAt([x, 0.24, -0.064], [x, 0.24, 0.064], 0.13, 10), CHROME),
  ];
  const fender = Array.from({ length: 6 }, (_, i) => { const a = 0.15 + i * 0.52; return [0.62 + Math.cos(a) * 0.29, 0.24 + Math.sin(a) * 0.29] as [number, number]; });
  const inner = [...fender].reverse().map(([x, y]) => [0.62 + (x - 0.62) * 0.9, 0.24 + (y - 0.24) * 0.9] as [number, number]);
  const g = merge([
    ...wheel(-0.6), ...wheel(0.62),
    part(slab([[-0.84, 0.6], [-0.76, 0.72], [-0.16, 0.7], [0.0, 0.52], [-0.02, 0.3], [-0.3, 0.26], [-0.42, 0.44], [-0.62, 0.52]], 0.32, 0.05), PAINT),
    part(slab([[-0.74, 0.76], [-0.7, 0.86], [-0.42, 0.82], [-0.14, 0.82], [-0.08, 0.75]], 0.27, 0.03), SEAT),
    part(boxAt(0.44, 0.07, 0.34, 0.18, 0.29, 0), BLACK),
    part(slab([[0.33, 0.27], [0.44, 0.27], [0.5, 0.62], [0.44, 0.96], [0.36, 0.96], [0.4, 0.62]], 0.4, 0.02), PAINT),
    part(slab([...fender, ...inner], 0.13, 0), PAINT),
    part(rodAt([0.62, 0.24, 0.075], [0.47, 0.8, 0.075], 0.018), CHROME), part(rodAt([0.62, 0.24, -0.075], [0.47, 0.8, -0.075], 0.018), CHROME),
    part(slab([[0.32, 0.94], [0.5, 0.92], [0.53, 1.02], [0.46, 1.09], [0.34, 1.07]], 0.24, 0.03), PAINT),
    part(rodAt([0.53, 1.0, 0], [0.555, 0.995, 0], 0.07, 12), LAMP),
    part(rodAt([0.38, 1.05, -0.33], [0.38, 1.05, 0.33], 0.015), CHROME),
    ...[-1, 1].flatMap((s) => [
      part(rodAt([0.38, 1.05, s * 0.23], [0.36, 1.05, s * 0.35], 0.024), BLACK),
      part(rodAt([0.39, 1.06, s * 0.2], [0.4, 1.24, s * 0.29], 0.008, 4), CHROME),
      part(rodAt([0.392, 1.26, s * 0.3], [0.412, 1.26, s * 0.3], 0.055, 10), BLACK),
    ]),
    part(boxAt(0.03, 0.07, 0.14, -0.86, 0.6, 0), RED), part(boxAt(0.02, 0.13, 0.17, -0.85, 0.45, 0), LAMP),
    part(rodAt([-0.72, 0.28, -0.15], [-0.3, 0.27, -0.15], 0.045, 8), CHROME),
    part(rodAt([0.02, 0.27, 0.1], [-0.04, 0.02, 0.24], 0.014, 4), BLACK),
  ]);
  // Leaning on its stand.
  return g.rotateX(0.09);
}

/** One wheeled container: gray tapered tub, colored lid and slot panel. Opens toward +z. */
function containerGeometry() {
  const side = (pts: [number, number][], w: number, b: number) => slab(pts, w, b).rotateY(-Math.PI / 2);
  return merge([
    part(side([[-0.46, 0.18], [0.46, 0.18], [0.54, 1.12], [-0.54, 1.12]], 1.32, 0.04), BODY),
    part(side([[-0.6, 1.12], [0.6, 1.12], [0.58, 1.24], [0.3, 1.46], [-0.1, 1.54], [-0.5, 1.46], [-0.6, 1.3]], 1.42, 0.03), PAINT),
    part(boxAt(0.74, 0.16, 0.03, 0, 1.31, 0.47, -0.92), BLACK),
    part(boxAt(0.8, 0.5, 0.03, 0, 0.72, 0.56, 0.085), PAINT),
    part(boxAt(0.42, 0.24, 0.02, 0, 0.74, 0.585, 0.085), LAMP),
    ...[-0.45, 0, 0.45].map((x) => part(boxAt(0.05, 0.86, 0.05, x, 0.62, -0.53, -0.085), BODY)),
    ...[[-0.5, -0.36], [0.5, -0.36], [-0.5, 0.36], [0.5, 0.36]].map(([x, z]) => part(rodAt([x - 0.04, 0.1, z], [x + 0.04, 0.1, z], 0.1, 10), BLACK)),
    part(rodAt([-0.45, 0.13, 0.6], [0.45, 0.13, 0.6], 0.025), CHROME),
    ...[-1, 1].map((s) => part(rodAt([s * 0.66, 1.02, 0], [s * 0.78, 1.02, 0], 0.05, 8), CHROME)),
  ]);
}

/** `dirt` 0..1: how badly it is kept. */
const PARTS = (paint: string, dirt: string) => `
  float id = floor(vPuv.x + 0.5);
  vec3 c = id < 0.5 ? (${paint}) : id < 1.5 ? vec3(0.018) : id < 2.5 ? vec3(0.42, 0.43, 0.45) : id < 3.5 ? vec3(0.03, 0.025, 0.022)
    : id < 4.5 ? vec3(0.78, 0.78, 0.74) : id < 5.5 ? vec3(0.45, 0.02, 0.02) : vec3(0.085, 0.095, 0.1);
  diffuseColor.rgb = c * (0.8 + 0.3 * facFbm(vPseed.xz + vPpos.xy * 2.5 + vPpos.z)) * mix(0.6, 1.0, smoothstep(0.0, 0.5, vPpos.y));
  {
    // Dust on what faces up, splashes from below, runs down the sides and scrapes through the paint.
    vec2 wp = (abs(vPnor.y) > 0.7 ? vPpos.xz : vec2(vPpos.x * abs(vPnor.z) + vPpos.z * abs(vPnor.x), vPpos.y)) + vPseed.xz * vec2(0.73, 0.41);
    vec4 wa = texture2D(uWear, wp / 2.1), wd = texture2D(uWear, wp / 0.83 + 0.2), wb = texture2D(uWear, wp / vec2(0.9, 3.4) + 0.4);
    float kept = ${dirt}, paint = step(id, 0.5) + step(5.5, id);
    vec3 dust = vec3(0.3, 0.26, 0.2);
    diffuseColor.rgb = mix(diffuseColor.rgb, dust, kept * (0.42 * smoothstep(0.5, 0.95, vPnor.y) * (0.4 + wa.r) + 0.14 * wd.r + 0.55 * smoothstep(0.55, 0.1, vPpos.y) * (0.3 + wb.r)));
    diffuseColor.rgb *= 1.0 - kept * (0.3 * wd.a + 0.45 * smoothstep(0.45, 0.75, wb.r) * (1.0 - abs(vPnor.y)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.19, 0.18), kept * paint * 0.55 * smoothstep(0.35, 0.7, wa.g));
  }`;

let kit: ReturnType<typeof makeKit> | undefined;
const makeKit = () => ({
  geo: [scooterGeometry(), containerGeometry()],
  mat: [
    partPatch(new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.12 }), 'scooter', 2, PARTS(`k < 0.5 ? vec3(0.62, 0.61, 0.57) : k < 1.5 ? vec3(0.5, 0.03, 0.025)
      : k < 2.5 ? vec3(0.03, 0.035, 0.045) : k < 3.5 ? vec3(0.25, 0.5, 0.45) : k < 4.5 ? vec3(0.03, 0.09, 0.28) : k < 5.5 ? vec3(0.72, 0.42, 0.06) : vec3(0.28, 0.3, 0.32)`, '0.45 + 0.75 * fract(vPseed.x * 1.37 + vPseed.z * 2.11)')),
    partPatch(new THREE.MeshStandardMaterial({ roughness: 0.62 }), 'container', 2, PARTS(`k < 0.5 ? vec3(0.78, 0.5, 0.02) : k < 1.5 ? vec3(0.03, 0.12, 0.42)
      : k < 2.5 ? vec3(0.03, 0.24, 0.07) : k < 3.5 ? vec3(0.2, 0.085, 0.03) : vec3(0.16, 0.17, 0.18)`, '1.0')),
  ],
  cloth: partPatch(new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), 'cloth', 2, `
    vec3 c = k < 0.5 ? vec3(0.8, 0.79, 0.75) : k < 1.5 ? vec3(0.06, 0.16, 0.42) : k < 2.5 ? vec3(0.58, 0.07, 0.1) : k < 3.5 ? vec3(0.75, 0.45, 0.1)
      : k < 4.5 ? vec3(0.28, 0.5, 0.52) : vec3(0.12, 0.12, 0.14);
    if (mod(k, 2.0) < 0.5 && fract(vPseed.x * 3.7) > 0.5) c = mix(c, vec3(0.8, 0.79, 0.75), step(0.5, fract(vPpos.y * 9.0)));
    diffuseColor.rgb = c * (0.88 + 0.12 * sin(vPpos.x * 34.0 + vPseed.x));`),
  /** Hung over a rail: its top edge at y 0. */
  clothGeo: boxAt(0.4, 0.62, 0.015, 0, -0.31, 0),
});

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const at = (x: number, y: number, z: number, ry: number, sx: number, sy: number, k: number) =>
  M4.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), new THREE.Vector3(sx, sy, encode(k)));

/** One scooter (kind 0) or container (kind 1) for a district that places its own; its colliders are the caller's. */
export function addClutter(inst: InstanceSink, kind: 0 | 1, x: number, y: number, z: number, ry: number, k: number) {
  kit ??= makeKit();
  inst.add(kind ? 'container' : 'scooter', kit.geo[kind], kit.mat[kind], at(x, y, z, ry, 1, 1, k));
}

/** A district's scooters and containers. */
export function emitClutter(inst: InstanceSink, boxes: BoxCollider[], id: string, y: number) {
  for (const [kind, x, z, ry, k, owner] of CLUTTER) {
    if (owner !== id) continue;
    kit ??= makeKit();
    inst.add(kind ? 'container' : 'scooter', kit.geo[kind], kit.mat[kind], at(x, y, z, ry, 1, 1, k));
    const [hx, hz, top] = CLUTTER_SIZE[kind], turned = Math.abs(Math.sin(ry)) > 0.5;
    const ex = turned ? hz : hx, ez = turned ? hx : hz;
    boxes.push({ x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez, top: y + top, kind: kind ? 'containers' : 'scooter', district: id });
  }
}

/** A few clothes over a balcony rail. `place(off, drop)` gives the world spot along the rail. */
export function emitWashing(inst: InstanceSink, h: number, ry: number, place: (off: number) => [number, number, number]) {
  kit ??= makeKit();
  const n = 2 + Math.floor(h * 3);
  for (let i = 0; i < n; i++) {
    const v = (h * 97.3 + i * 0.381) % 1;
    inst.add('cloth', kit.clothGeo, kit.cloth, at(...place((i - (n - 1) / 2) * 0.46), ry, 0.7 + v * 0.35, 0.7 + ((v * 7.7) % 1) * 0.5, Math.floor(v * 6)), false);
  }
}
