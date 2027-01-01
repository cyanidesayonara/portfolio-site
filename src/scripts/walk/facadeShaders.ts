/*
  Shader patches that give the town's procedural buildings age and depth
  without new geometry or draw calls (visual roadmap step 2):

  - `patchPlaster()`: weathering on the shared plaster walls: grime and damp
    at street level, rain streaks, and broad patchy discoloration. It reads the
    height above the building's base from the wall UVs (`DirectBuilder.addBuilding`
    starts v at 0 at the base, one unit per `WALL_UV_TILE` meters).
  - `patchWindowGlass()`: interior mapping. Each window shows a room behind
    the glass (walls, floor, ceiling, a doorway, a cabinet), different per
    window, with roll-down blinds and curtains. By day the rooms are dim behind
    sky reflections; at night the lit-window material lights them warmly.
  - `patchSlats()`: louvered shutters and corrugated roller doors.
  - `terratMaterial()`: flat roofs paved with small terracotta tiles.

  Everything is keyed off world position so it stays put when districts stream,
  and each patch sets its own `customProgramCacheKey` (fade.ts chains onto it).
*/
import * as THREE from 'three';
import { wearUniform } from './wear.ts';

/** Meters per wall UV unit (`DirectBuilder.addBuilding`'s default `uvTile`). */
export const WALL_UV_TILE = 6;

/** Set per sky mode (sky.ts): how bright unlit rooms look through the glass. */
export const facadeUniforms = {
  uInteriorLight: { value: 0.32 },
  /** Shop lighting behind ground-floor glass; shops are lit by day too. */
  uShopLight: { value: 0.6 },
  /** Lit windows of the blocks far off (farBlocks.ts). */
  uFarLit: { value: 0 },
};

export interface GlassOpts {
  /** Size of the glass geometry before instance scaling, in meters. */
  width: number;
  height: number;
  /** Height of the glass center above the room's floor. */
  centerY: number;
  /** A shop (shelves, counter, strip lights, always lit) instead of a flat. */
  shop?: boolean;
}

/** Upper-floor windows: `winGeo` in layout.ts. */
export const FLAT_WINDOW: GlassOpts = { width: 1.1, height: 2.0, centerY: 1.15 };

export const NOISE = /* glsl */ `
float facHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 facHash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float facNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(facHash(i), facHash(i + vec2(1.0, 0.0)), u.x), mix(facHash(i + vec2(0.0, 1.0)), facHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float facFbm(vec2 p) { return facNoise(p) * 0.55 + facNoise(p * 2.13 + 7.1) * 0.3 + facNoise(p * 4.37 + 3.7) * 0.15; }
`;

type Shader = THREE.WebGLProgramParametersWithUniforms;

export function patch(mat: THREE.Material, key: string, fn: (s: Shader) => void) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    fn(shader);
  };
  mat.customProgramCacheKey = () => key;
  mat.needsUpdate = true;
}

/**
  Shop interiors by trade (the order of `TRADES` in shopTrades.ts): 0 bakery, 1 fruit, 2 books,
  3 clothes, 4 bar, 5 hair, 6 pharmacy, 7 hardware, 8 fish, 9 flowers, 10 pets, 11 grocery.
*/
const SHOP_GLSL = /* glsl */ `
vec3 pick3(float k, vec3 a, vec3 b, vec3 c) { return k < 0.34 ? a : k < 0.67 ? b : c; }
vec3 goodsColor(float tr, float k) {
  float j = fract(k * 7.13);
  if (tr < 0.5) return pick3(k, vec3(0.62, 0.34, 0.13), vec3(0.78, 0.52, 0.24), vec3(0.5, 0.25, 0.1)) * (0.8 + 0.4 * j);
  if (tr < 1.5) return k < 0.25 ? vec3(0.9, 0.42, 0.05) : k < 0.5 ? vec3(0.75, 0.1, 0.07) : k < 0.78 ? vec3(0.3, 0.52, 0.12) : vec3(0.92, 0.75, 0.15);
  if (tr < 2.5) return (k < 0.3 ? vec3(0.5, 0.13, 0.1) : k < 0.55 ? vec3(0.12, 0.22, 0.36) : k < 0.8 ? vec3(0.78, 0.7, 0.54) : vec3(0.16, 0.32, 0.22)) * (0.75 + 0.5 * j);
  if (tr < 3.5) return k < 0.25 ? vec3(0.15, 0.2, 0.32) : k < 0.5 ? vec3(0.78, 0.72, 0.62) : k < 0.7 ? vec3(0.62, 0.24, 0.24) : k < 0.85 ? vec3(0.32, 0.42, 0.36) : vec3(0.08);
  if (tr < 4.5) return pick3(k, vec3(0.1, 0.2, 0.08), vec3(0.42, 0.2, 0.05), vec3(0.6, 0.55, 0.4)) * (0.7 + 0.6 * j);
  if (tr < 5.5) return pick3(k, vec3(0.85, 0.6, 0.65), vec3(0.9), vec3(0.3, 0.55, 0.58));
  if (tr < 6.5) return pick3(k, vec3(0.92), vec3(0.55, 0.78, 0.65), vec3(0.6, 0.72, 0.88));
  if (tr < 7.5) return pick3(k, vec3(0.35, 0.36, 0.38), vec3(0.72, 0.42, 0.06), vec3(0.5, 0.1, 0.07));
  if (tr < 8.5) return pick3(k, vec3(0.62, 0.68, 0.72), vec3(0.78, 0.42, 0.34), vec3(0.4, 0.5, 0.58));
  if (tr < 9.5) return k < 0.3 ? vec3(0.85, 0.25, 0.42) : k < 0.55 ? vec3(0.95, 0.75, 0.2) : k < 0.8 ? vec3(0.95, 0.9, 0.85) : vec3(0.55, 0.3, 0.7);
  if (tr < 10.5) return k < 0.3 ? vec3(0.85, 0.25, 0.15) : k < 0.6 ? vec3(0.2, 0.5, 0.68) : k < 0.8 ? vec3(0.9, 0.68, 0.2) : vec3(0.45, 0.62, 0.3);
  return (k < 0.2 ? vec3(0.7, 0.2, 0.15) : k < 0.45 ? vec3(0.82, 0.68, 0.34) : k < 0.65 ? vec3(0.85, 0.83, 0.76) : k < 0.85 ? vec3(0.3, 0.42, 0.25) : vec3(0.42, 0.28, 0.18));
}
vec3 shopWall(float tr, float k) {
  if (tr < 0.5) return vec3(0.72, 0.56, 0.38);
  if (tr < 1.5) return vec3(0.66, 0.72, 0.56);
  if (tr < 2.5) return vec3(0.3, 0.2, 0.13);
  if (tr < 3.5) return vec3(0.86, 0.83, 0.79);
  if (tr < 4.5) return k < 0.5 ? vec3(0.4, 0.14, 0.09) : vec3(0.3, 0.32, 0.22);
  if (tr < 5.5) return vec3(0.82, 0.8, 0.84);
  if (tr < 6.5) return vec3(0.9, 0.94, 0.91);
  if (tr < 7.5) return vec3(0.48, 0.42, 0.33);
  if (tr < 8.5) return vec3(0.78, 0.87, 0.9);
  if (tr < 9.5) return vec3(0.46, 0.54, 0.42);
  if (tr < 10.5) return vec3(0.85, 0.77, 0.6);
  return vec3(0.7, 0.62, 0.48);
}
vec3 shopFloor(float tr, vec2 q) {
  if (tr < 0.5 || (tr > 1.5 && tr < 3.5)) return vec3(0.42, 0.28, 0.17) * (0.85 + 0.3 * facHash(vec2(floor(q.x / 0.14), 3.0)));
  vec2 c = floor(q / 0.3);
  float chk = mod(c.x + c.y, 2.0);
  return tr > 3.5 && tr < 5.5 ? mix(vec3(0.1), vec3(0.72), chk) : mix(vec3(0.6, 0.57, 0.52), vec3(0.68, 0.65, 0.6), chk);
}
vec3 shopCounter(float tr) {
  return tr > 5.5 && tr < 6.5 ? vec3(0.82, 0.88, 0.84) : tr > 7.5 && tr < 8.5 ? vec3(0.6, 0.66, 0.7) : tr > 3.5 && tr < 4.5 ? vec3(0.2, 0.1, 0.05) : vec3(0.42, 0.27, 0.16);
}
/** Back and side walls: shelves, bookcases, rails, mirrors or tiles. */
vec3 shopWallGoods(float tr, vec2 q, vec3 wall, vec3 h2) {
  if (tr > 2.5 && tr < 3.5) { // two rails of hanging clothes
    float y = q.y > 1.5 ? q.y - 1.5 : q.y - 0.25;
    if (q.y > 2.7 || y < 0.0) return wall;
    if (y > 1.05 && y < 1.1) return vec3(0.25);
    float c = floor(q.x / 0.13), k = facHash(vec2(c, step(1.5, q.y) + h2.z * 9.0));
    return y < 1.05 && y > 0.15 + k * 0.4 ? goodsColor(tr, k) * (0.75 + 0.25 * abs(sin(q.x * 24.0))) : wall * 0.8;
  }
  if (tr > 4.5 && tr < 5.5) { // mirrors with bulbs
    float x = fract(q.x / 1.3) * 1.3 - 0.65;
    vec2 m = abs(vec2(x, q.y - 1.6)) - vec2(0.4, 0.55);
    if (max(m.x, m.y) < 0.0) return vec3(0.55, 0.62, 0.68) * (0.8 + 0.3 * smoothstep(-0.3, 0.5, x + q.y - 1.6));
    if (max(m.x, m.y) < 0.05) return vec3(1.5, 1.35, 1.1);
    return q.y < 0.9 && q.y > 0.84 ? vec3(0.4, 0.3, 0.24) : wall;
  }
  if (tr > 7.5 && tr < 8.5) { // white tiles with a blue band
    vec2 g = fract(q / 0.15);
    vec3 c = abs(q.y - 1.5) < 0.15 ? vec3(0.12, 0.3, 0.52) : wall;
    return c * (min(g.x, g.y) < 0.08 ? 0.82 : 1.0);
  }
  float rowH = tr > 1.5 && tr < 2.5 ? 0.34 : 0.48;
  float itemW = tr > 1.5 && tr < 2.5 ? 0.055 : tr > 3.5 && tr < 4.5 ? 0.1 : tr > 5.5 && tr < 6.5 ? 0.13 : 0.24;
  if (tr > 3.5 && tr < 4.5 && q.y < 1.25) return q.y > 1.18 ? vec3(0.7, 0.6, 0.4) : vec3(0.55, 0.5, 0.4) * (0.9 + 0.1 * step(0.5, fract(q.x * 3.0)));
  float sy = q.y - 0.3, row = floor(sy / rowH), fy = fract(sy / rowH);
  if (row < 0.0 || q.y > 2.65) return wall;
  if (fy < 0.09) return tr > 5.5 && tr < 6.5 ? vec3(0.75, 0.82, 0.78) : wall * 0.55;
  float c = floor(q.x / itemW), fx = fract(q.x / itemW) - 0.5, k = facHash(vec2(c, row + h2.z * 17.0));
  float top = 0.45 + 0.42 * fract(k * 5.3);
  bool in_ = fy < top && abs(fx) < 0.44;
  if (tr > 3.5 && tr < 4.5) in_ = fy < 0.85 && abs(fx) < (fy > 0.58 ? 0.12 : 0.32); // bottles
  if (tr < 1.5 || (tr > 8.5 && tr < 9.5)) in_ = length(vec2(fx * 1.05, (fy - 0.3) * rowH / itemW * 0.8)) < 0.46; // round loaves, fruit, bunches
  return in_ ? goodsColor(tr, k) * (0.75 + 0.35 * fy) : wall * 0.62;
}
/** Things in the window: x across, y up from the floor, layer 0 is nearest. Alpha 0 is empty. */
vec4 shopDisplay(float tr, vec2 q, float layer, vec3 h2) {
  float seed = h2.x * 31.0 + layer * 7.0;
  float base = 0.62 + layer * 0.3;
  if (tr > 2.5 && tr < 3.5) { // dressed dummies
    float c = floor(q.x / 0.95 + layer * 0.5), x = (fract(q.x / 0.95 + layer * 0.5) - 0.5) * 0.95;
    float k = facHash(vec2(c, seed));
    if (k < 0.3) return vec4(0.0);
    float w = q.y > 1.62 ? 0.0 : q.y > 1.5 ? 0.05 : q.y > 1.15 ? 0.17 + (q.y - 1.15) * 0.12 : q.y > 0.7 ? 0.17 + (1.15 - q.y) * 0.2 * step(0.6, k) : 0.02;
    if (length(vec2(x, q.y - 1.7)) < 0.09) return vec4(0.8, 0.74, 0.66, 1.0);
    return abs(x) < w ? vec4(goodsColor(tr, fract(k * 3.7)) * (0.7 + 0.5 * smoothstep(-0.2, 0.2, x)), 1.0) : vec4(0.0);
  }
  if (tr > 4.5 && tr < 5.5) base = 0.55;
  if (tr > 3.5 && tr < 4.5) { // stools at a window bar and hanging lamps
    float x = fract(q.x / 0.8 + layer * 0.5) - 0.5;
    if (layer > 0.5) return q.y > 2.2 && abs(x) < 0.01 ? vec4(0.05, 0.05, 0.05, 1.0) : q.y > 1.98 && q.y < 2.2 && abs(x) < 0.05 + (2.2 - q.y) * 0.6 ? vec4(1.6, 1.1, 0.5, 1.0) : vec4(0.0);
    return abs(q.y - 1.0) < 0.03 ? vec4(0.32, 0.18, 0.09, 1.0) : vec4(0.0);
  }
  if (q.y < base - 0.06) return layer < 0.5 ? vec4(shopWall(tr, 0.2) * 0.45, 1.0) : vec4(0.0);
  if (q.y < base) return vec4(shopWall(tr, 0.2) * 0.8, 1.0);
  float w = tr > 1.5 && tr < 2.5 ? 0.24 : tr < 1.5 ? 0.17 : tr > 7.5 && tr < 8.5 ? 0.34 : 0.27;
  float c = floor(q.x / w + layer * 0.5), x = (fract(q.x / w + layer * 0.5) - 0.5) * w, y = q.y - base;
  float k = facHash(vec2(c, seed));
  bool hit;
  if (tr < 0.5) hit = length(vec2(x, (y - 0.04) * 1.5)) < 0.08;
  else if (tr < 1.5) { // fruit in heaps: each group of columns is one kind
    k = facHash(vec2(floor(c / 4.0), seed));
    float r2 = floor(y / 0.13), xx = fract(q.x / w + r2 * 0.5) - 0.5;
    hit = r2 < 3.0 && length(vec2(xx * w, y - r2 * 0.13 - 0.07)) < 0.078;
  }
  else if (tr > 7.5 && tr < 8.5) hit = length(vec2(x * 0.55, (y - 0.05) * 1.5)) < 0.075 || (x > 0.1 && x < 0.15 && abs(y - 0.05) < (x - 0.08));
  else if (tr > 8.5 && tr < 9.5) { // pots, stems and heads
    float hh = 0.35 + k * 0.45;
    if (y < 0.16) return abs(x) < 0.07 + y * 0.2 ? vec4(0.55, 0.26, 0.15, 1.0) : vec4(0.0);
    float n = facHash(floor(vec2(q.x, y) / 0.06) + seed);
    if (length(vec2(x, (y - hh) * 0.8)) > 0.15) return vec4(0.0);
    return n > 0.42 ? vec4(n > 0.7 ? goodsColor(tr, k) : vec3(0.14, 0.34, 0.12) * (0.6 + n), 1.0) : vec4(0.0);
  }
  else hit = k > 0.2 && abs(x) < w * 0.4 && y < 0.14 + 0.3 * fract(k * 9.7);
  return hit ? vec4(goodsColor(tr, fract(k * 3.3)) * (0.75 + 1.2 * y), 1.0) : vec4(0.0);
}
vec3 shopPaint(float tr, float k) {
  float j = fract(tr * 0.37 + k * 0.9);
  return j < 0.2 ? vec3(0.03, 0.09, 0.065) : j < 0.4 ? vec3(0.17, 0.075, 0.035) : j < 0.55 ? vec3(0.035, 0.07, 0.13)
    : j < 0.7 ? vec3(0.18, 0.03, 0.03) : j < 0.85 ? vec3(0.5, 0.48, 0.42) : vec3(0.035, 0.036, 0.04);
}
/** 0 on glass; otherwise how bright the painted wood is there. p in meters from the middle. */
float shopJoinery(vec2 p, vec2 size, bool flip) {
  vec2 h = size * 0.5;
  float x = flip ? -p.x : p.x, y = p.y + h.y;
  float inX = x + h.x; // the door is the first 0.95 m
  if (inX < 0.07 || size.x - inX < 0.07 || y > size.y - 0.09) return 1.0;
  if (abs(y - 2.15) < 0.035 || abs(inX - 1.02) < 0.05) return 1.0;
  if (inX < 1.02) {
    if (y > 2.15) return 0.0;
    if (y < 0.28 || inX < 0.16 || inX > 0.88 || y > 2.03) return 0.85;
    return abs(inX - 0.8) < 0.018 && abs(y - 1.1) < 0.22 ? 3.0 : 0.0;
  }
  if (y < 0.5) {
    float u = fract((inX - 1.07) / 0.6) * 0.6;
    float e = min(min(u, 0.6 - u), min(y - 0.02, 0.5 - y)) - 0.06;
    return e > 0.0 && e < 0.025 ? 0.55 : y > 0.46 ? 1.4 : 0.95;
  }
  return size.x > 3.4 && abs(inX - (1.02 + size.x) * 0.5) < 0.03 ? 1.0 : 0.0;
}
`;

/** Weathered plaster for the shared wall material (vertex-colored, plaster maps). */
export function patchPlaster(mat: THREE.MeshStandardMaterial) {
  patch(mat, 'fac-plaster2', (s) => {
    s.uniforms.uWear = wearUniform;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFacW;\nvarying vec3 vFacN;\nvarying vec2 vFacUv;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vFacW = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vFacN = normalize(mat3(modelMatrix) * objectNormal);
        vFacUv = uv;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFacW;\nvarying vec3 vFacN;\nvarying vec2 vFacUv;\nuniform sampler2D uWear;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float vertical = 1.0 - abs(vFacN.y);
          float hgt = vFacUv.y * ${WALL_UV_TILE.toFixed(1)};
          float along = vFacUv.x * ${WALL_UV_TILE.toFixed(1)};
          vec3 c = diffuseColor.rgb;
          // Broad patches where the paint has faded or been touched up.
          float blot = facFbm(vec2(along * 0.16, vFacW.y * 0.2) + vFacW.xz * 0.013);
          c *= 0.9 + 0.17 * blot;
          // Rain streaks: narrow columns that run down from random heights.
          float colId = floor(along * 1.7);
          float hc = facHash(vec2(colId, floor(vFacW.x * 0.07 + vFacW.z * 0.05)));
          float colX = fract(along * 1.7);
          float start = 6.0 + hc * 14.0;
          float lenS = 2.5 + facHash(vec2(colId, 9.0)) * 6.0;
          float streak = step(0.6, hc) * smoothstep(0.0, 0.25, colX) * smoothstep(1.0, 0.65, colX)
            * smoothstep(start - lenS, start - lenS * 0.4, hgt) * smoothstep(start + 0.3, start - 0.4, hgt)
            * (0.55 + 0.45 * facNoise(vec2(along * 9.0, hgt * 0.8)));
          c *= 1.0 - 0.16 * streak * vertical;
          // Street level: splash grime and rising damp, uneven along the wall.
          float edge = 0.75 + 0.55 * facFbm(vec2(along * 0.9, 2.0));
          float grime = (1.0 - smoothstep(0.0, edge, hgt)) * vertical * step(-0.05, hgt);
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          vec3 dirt = mix(vec3(lum), c, 0.55) * vec3(0.7, 0.67, 0.62);
          c = mix(c, dirt, grime * (0.55 + 0.35 * facNoise(vec2(along * 3.0, hgt * 4.0))));
          c *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.14, hgt)) * vertical * step(-0.05, hgt);
          // Each wall has its own history: some were painted last year, some never.
          float plane = dot(vFacW.xz, vFacN.xz);
          float neglect = facHash(vec2(floor(plane * 3.0), dot(floor(diffuseColor.rgb * 40.0), vec3(1.0, 7.0, 3.0))));
          float age = 0.35 + 0.65 * neglect;
          vec2 wuv = vec2(along + plane * 0.61, hgt);
          vec4 wa = texture2D(uWear, wuv / 7.3), wb = texture2D(uWear, wuv / 2.9 + 0.43), wc = texture2D(uWear, wuv / 19.0 + 0.17);
          // Soot and rain run down from the sills and the cornice.
          float run = wa.g * (0.3 + 0.9 * wc.r) + 0.5 * wb.g * smoothstep(0.45, 0.8, wc.r);
          vec3 soot = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 0.45) * vec3(0.52, 0.5, 0.46);
          c = mix(c, soot, clamp(run * age * 0.62, 0.0, 0.7) * vertical);
          // Graffiti painted over in a color that is almost right.
          float bid = floor(along / 4.3);
          vec3 bh = facHash3(vec3(bid, floor(plane), 5.0));
          vec2 bq = abs(vec2(along - (bid + 0.3 + 0.4 * bh.y) * 4.3, hgt - 1.1 - 0.4 * bh.z)) - vec2(0.5 + 0.7 * bh.z, 0.35 + 0.35 * bh.y) + 0.12 * (wb.r - 0.5);
          float buff = step(bh.x, 0.34) * smoothstep(0.03, -0.03, max(bq.x, bq.y)) * vertical;
          c = mix(c, mix(c, vec3(dot(c, vec3(0.34))), 0.35) * (bh.y > 0.5 ? 1.13 : 0.84), buff * 0.85);
          // Paint that has come off: mostly low down, where the damp climbs, down to the gray render.
          float off = wb.r * 0.55 + wc.r * 0.45 + 0.24 * exp(-max(hgt, 0.0) * 0.9) + 0.1 * neglect - 0.05;
          float bare = smoothstep(0.70, 0.715, off) * vertical * step(-0.05, hgt), lip = smoothstep(0.675, 0.70, off) * vertical * step(-0.05, hgt) - bare;
          c = mix(c, vec3(0.43, 0.39, 0.33) * (0.72 + 0.5 * wb.r), bare * 0.88);
          c *= 1.0 - 0.28 * lip;
          c *= 1.0 - 0.5 * age * max(wa.b * smoothstep(0.42, 0.6, wc.r), wb.b * bare) * vertical;
          diffuseColor.rgb = c;
        }`,
      );
  });
}

/**
  Interior-mapped glass on box geometry whose front face is local +z. The glass
  size comes from `opts` times the instance's scale, so shop windows stretched
  to a bay's width get a room as wide as they are.
*/
export function patchWindowGlass(mat: THREE.MeshStandardMaterial, opts: GlassOpts = FLAT_WINDOW) {
  const f = (v: number) => v.toFixed(3);
  const shop = !!opts.shop;
  patch(mat, `fac-glass3-${f(opts.width)}-${f(opts.height)}-${f(opts.centerY)}-${shop}`, (s) => {
    s.uniforms.uInteriorLight = facadeUniforms.uInteriorLight;
    s.uniforms.uShopLight = facadeUniforms.uShopLight;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWinW;\nvarying vec3 vWinT;\nvarying vec3 vWinB;\nvarying vec3 vWinN;\nvarying vec2 vWinUv;\nvarying vec3 vWinSeed;\nvarying float vWinFront;\nvarying vec2 vWinSize;\nvarying float vWinTrade;',
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        {
          mat4 wm = modelMatrix;
          #ifdef USE_INSTANCING
            wm = modelMatrix * instanceMatrix;
          #endif
          vWinW = (wm * vec4(transformed, 1.0)).xyz;
          vWinT = normalize(mat3(wm) * vec3(1.0, 0.0, 0.0));
          vWinB = normalize(mat3(wm) * vec3(0.0, 1.0, 0.0));
          vWinN = normalize(mat3(wm) * vec3(0.0, 0.0, 1.0));
          vWinUv = uv;
          vWinSeed = wm[3].xyz;
          vWinFront = objectNormal.z;
          vWinTrade = (length(wm[2].xyz) - 1.0) * 64.0;
          vWinSize = vec2(length(wm[0].xyz) * ${f(opts.width)}, length(wm[1].xyz) * ${f(opts.height)});
        }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uInteriorLight;
        uniform float uShopLight;
        varying vec3 vWinW; varying vec3 vWinT; varying vec3 vWinB; varying vec3 vWinN;
        varying vec2 vWinUv; varying vec3 vWinSeed; varying float vWinFront; varying vec2 vWinSize; varying float vWinTrade;
        ${NOISE}
        ${shop ? SHOP_GLSL : ''}
        vec3 winPaint(float k) {
          return k < 0.2 ? vec3(0.86, 0.80, 0.68) : k < 0.4 ? vec3(0.62, 0.72, 0.78)
            : k < 0.6 ? vec3(0.66, 0.73, 0.60) : k < 0.8 ? vec3(0.90, 0.88, 0.84) : vec3(0.84, 0.66, 0.60);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (vWinFront > 0.5) {
          vec3 h = facHash3(floor(vWinSeed * 2.0) + 0.5);
          vec3 h2 = facHash3(h * 91.7 + 3.1);
          vec3 V = normalize(vWinW - cameraPosition);
          vec3 d = vec3(dot(V, vWinT), dot(V, vWinB), min(dot(V, vWinN), -0.02));
          vec3 p = vec3((vWinUv.x - 0.5) * vWinSize.x, (vWinUv.y - 0.5) * vWinSize.y + ${f(opts.centerY)}, 0.0);
          #if ${shop ? 1 : 0}
            float W = vWinSize.x * 0.5 + 0.5 + h.x * 0.8, H = 3.3, D = 3.5 + h.y * 3.0;
          #else
            float W = 1.4 + h.x * 0.9, H = 2.85, D = 2.6 + h.y * 2.4;
          #endif
          float tx = ((d.x > 0.0 ? W : -W) - p.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x);
          float ty = ((d.y > 0.0 ? H : 0.0) - p.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y);
          float tz = (-D - p.z) / d.z;
          float t = min(min(tx, ty), tz);
          vec3 q = p + d * t;
          float depth = clamp(-q.z / D, 0.0, 1.0);
          vec3 paint = winPaint(h.z);
          vec3 room;
          if (t == tz) {
            room = paint;
            float doorX = (h2.x - 0.5) * (W * 1.2);
            if (abs(q.x - doorX) < 0.42 && q.y < 2.05) room = vec3(0.07, 0.06, 0.05);
            float cabX = (h2.y - 0.5) * W;
            if (abs(q.x - cabX) < 0.6 && q.y < 0.85 && abs(q.x - doorX) > 0.5) room = vec3(0.36, 0.24, 0.15);
            if (h2.z > 0.5 && abs(q.x + doorX * 0.4) < 0.35 && abs(q.y - 1.6) < 0.25) room = vec3(0.25, 0.3, 0.36);
          } else if (t == ty) {
            if (d.y < 0.0) {
              vec2 tile = floor(q.xz / 0.22);
              float chk = mod(tile.x + tile.y, 2.0);
              room = h2.z < 0.55 ? mix(vec3(0.55, 0.42, 0.32), vec3(0.72, 0.62, 0.5), chk)
                : vec3(0.46, 0.31, 0.2) * (0.85 + 0.3 * facHash(vec2(floor(q.x / 0.16), 1.0)));
            } else {
              room = vec3(0.92);
              room += vec3(1.6, 1.35, 1.0) * smoothstep(0.35, 0.05, length(q.xz - vec2(0.0, -D * 0.5)));
            }
          } else {
            room = paint * 0.82;
            if (h.x > 0.55 && q.y > 1.1 && q.y < 1.7 && abs(q.z + D * 0.5) < 0.4) room = vec3(0.3, 0.28, 0.24);
          }
          #if ${shop ? 1 : 0}
            float trade = floor(vWinTrade + 0.5);
            vec3 wallC = shopWall(trade, h.z);
            bool back = t == tz, side = t == tx;
            // About one shop in seven is closed and dim.
            float open = 0.2 + 0.8 * step(0.15, h.x);
            float lightK = uShopLight * open;
            if (t == ty) {
              room = d.y < 0.0 ? shopFloor(trade, q.xz) : vec3(0.92);
              if (d.y > 0.0 && abs(fract(q.z * 0.6) - 0.5) < 0.06) room = vec3(1.8, 1.75, 1.6);
            } else {
              room = shopWallGoods(trade, vec2(back ? q.x : q.z + 40.0, q.y), wallC, h2);
              if (back && abs(q.x - (h2.y - 0.5) * W) < 1.2 && q.y < 1.05) room = shopCounter(trade) * (q.y > 0.96 ? 1.5 : 1.0);
            }
            vec3 inside = room * vec3(1.0, 0.94, 0.84) * (lightK * mix(1.25, 0.65, depth) + uInteriorLight * 0.25);
            // Two layers of display just behind the glass, so the window has things in it up close.
            for (int i = 1; i >= 0; i--) {
              float dz = 0.35 + float(i) * 0.45;
              vec2 dq = p.xy + d.xy * (dz / -d.z);
              vec4 item = abs(dq.x) < W ? shopDisplay(trade, dq, float(i), h2) : vec4(0.0);
              if (item.a > 0.5) inside = item.rgb * (lightK * 1.6 + uInteriorLight * 0.5);
            }
            diffuseColor.rgb = vec3(0.015, 0.018, 0.022);
            totalEmissiveRadiance = inside;
            // Joinery on the glass plane: frame, base panel, a transom and a glazed door at one side.
            float joinery = shopJoinery((vWinUv - 0.5) * vWinSize, vWinSize, h2.y > 0.5);
            if (joinery > 0.0) { diffuseColor.rgb = min(shopPaint(trade, h.y) * joinery, vec3(0.62)); totalEmissiveRadiance = vec3(0.0); }
          #else
          // Daylight falls off into the room; the ceiling lamp lights it evenly at night.
          float day = mix(1.0, 0.4, depth) * (0.85 + 0.15 * smoothstep(0.0, 2.0, q.y));
          float night = mix(1.0, 0.7, depth);
          vec3 lamp = emissive * 1.1;
          vec3 inside = room * (uInteriorLight * day + lamp * night);
          // Sheer curtains at the sides of some windows, lit from behind.
          float u = vWinUv.x;
          float curtain = step(0.45, h2.x) * (smoothstep(0.24, 0.19, u) + smoothstep(0.76, 0.81, u));
          // Folds and slats fade to their average once they get finer than a pixel (no moire).
          float foldAA = clamp(1.0 - fwidth(u * 11.0) * 2.0, 0.0, 1.0);
          float slatAA = clamp(1.0 - fwidth(vWinUv.y * 44.0) * 1.5, 0.0, 1.0);
          curtain *= 0.875 + 0.125 * foldAA * sin(u * 70.0);
          inside = mix(inside, vec3(0.95, 0.93, 0.88) * (uInteriorLight * 1.2 + lamp * 0.9), clamp(curtain, 0.0, 1.0) * 0.8);
          // Roll-down blinds (persianes) from the top: outside the glass, lit by the sun.
          float blindAmt = h.y < 0.3 ? 0.0 : (h2.y * 0.75 + 0.1);
          float blind = step(1.0 - blindAmt, vWinUv.y);
          vec3 blindCol = h2.z < 0.4 ? vec3(0.82, 0.76, 0.62) : h2.z < 0.7 ? vec3(0.78, 0.79, 0.77) : vec3(0.38, 0.5, 0.36);
          float slat = mix(0.9, 0.8 + 0.2 * smoothstep(0.1, 0.5, fract(vWinUv.y * 44.0)), slatAA);
          diffuseColor.rgb = mix(vec3(0.015, 0.018, 0.022), blindCol * slat, blind);
          totalEmissiveRadiance = inside * (1.0 - blind) + lamp * 0.25 * blind * mix(0.1, smoothstep(0.2, 0.0, fract(vWinUv.y * 44.0)), slatAA);
          #endif
        }`,
      )
      // Blinds are not glass: rough and dull where they cover the window.
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        ${shop ? 'if (vWinFront < 0.5 || shopJoinery((vWinUv - 0.5) * vWinSize, vWinSize, facHash3(facHash3(floor(vWinSeed * 2.0) + 0.5) * 91.7 + 3.1).y > 0.5) > 0.0) roughnessFactor = 0.7;' : ''}
        if (${shop ? 'false' : 'true'} && vWinFront > 0.5) {
          vec3 hb = facHash3(floor(vWinSeed * 2.0) + 0.5);
          vec3 hb2 = facHash3(hb * 91.7 + 3.1);
          float amt = hb.y < 0.3 ? 0.0 : (hb2.y * 0.75 + 0.1);
          roughnessFactor = mix(roughnessFactor, 0.85, step(1.0 - amt, vWinUv.y));
        }`,
      );
  });
}

/**
  Horizontal slats on box-shaped shutters and roller doors (front face, local +z).
  `slatsPerMeter` sets the pitch; `depth` how dark the gaps between slats get.
*/
export function patchSlats(mat: THREE.MeshStandardMaterial, slatsPerMeter: number, depth = 0.35) {
  patch(mat, `fac-slats2-${slatsPerMeter}-${depth}`, (s) => {
    s.uniforms.uWear = wearUniform;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vSlatY;\nvarying vec2 vSlatA;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        {
          mat4 wm = modelMatrix;
          #ifdef USE_INSTANCING
            wm = modelMatrix * instanceMatrix;
          #endif
          vec3 sw = (wm * vec4(transformed, 1.0)).xyz;
          vSlatY = sw.y;
          vSlatA = vec2(sw.x + sw.z, uv.y);
        }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSlatY;\nvarying vec2 vSlatA;\nuniform sampler2D uWear;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float sy = vSlatY * ${slatsPerMeter.toFixed(2)};
          float f = fract(sy);
          // Each slat is lit at its top edge and shadowed under the one above; far away the
          // stripes average out instead of shimmering.
          float slat = mix(1.0 - ${depth.toFixed(2)}, 1.08, smoothstep(0.0, 0.35, f)) - 0.08 * smoothstep(0.6, 1.0, f);
          float aa = clamp(1.0 - fwidth(sy) * 1.5, 0.0, 1.0);
          diffuseColor.rgb *= mix(1.0 - ${depth.toFixed(2)} * 0.5, slat, aa);
          // Bleached by the sun, unevenly, and dusty toward the bottom; here and there bare wood.
          vec4 w = texture2D(uWear, vec2(vSlatA.x, vSlatY) / 3.7), wb = texture2D(uWear, vec2(vSlatA.x, vSlatY) / 11.0);
          float sl = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(sl) * vec3(1.3, 1.25, 1.12) + 0.02, 0.5 * smoothstep(0.3, 0.85, wb.r));
          diffuseColor.rgb *= 0.84 + 0.3 * w.r;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.17, 0.13), 0.4 * w.g + 0.3 * smoothstep(0.35, 0.0, vSlatA.y) * w.r);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.2, 0.13), 0.6 * w.a);
        }`,
      );
  });
}

let terrat: THREE.MeshStandardMaterial | null = null;
/** Flat roofs (terrats) paved with small terracotta tiles, vertex-colored by the roof color. */
export function terratMaterial(): THREE.MeshStandardMaterial {
  if (terrat) return terrat;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02 });
  patch(m, 'fac-terrat1', (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTerW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTerW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vTerW;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 g = vTerW.xz / vec2(0.3, 0.15);
          g.x += step(1.0, mod(floor(g.y), 2.0)) * 0.5;
          vec2 f = fract(g);
          float joint = smoothstep(0.0, 0.07, f.x) * smoothstep(1.0, 0.93, f.x) * smoothstep(0.0, 0.1, f.y) * smoothstep(1.0, 0.9, f.y);
          float tileVar = 0.9 + 0.2 * facHash(floor(g));
          float stain = facFbm(vTerW.xz * 0.18);
          diffuseColor.rgb *= mix(0.72, 1.0, joint) * tileVar * (0.82 + 0.3 * stain);
        }`,
      );
  });
  terrat = m;
  return m;
}

/** Shared by the patched paving: 1 in the rain (puddles), 0 otherwise (sky.ts). */
export const groundUniforms = { uWet: { value: 0 } };

/**
  Paved ground (slabs, pavers, flagstones, concrete): the tiled texture repeats
  every meter or two, which reads as a clean sheet from a distance. Large soft
  patches of older and newer paving, scattered stains, and in the rain shallow
  puddles in the low spots break it up. Everything is keyed off world position,
  so neighboring meshes of the same paving line up.
*/
export interface SlabGrid {
  /** Slab size in meters along x and z, and a world point where four slabs meet. */
  size: readonly [number, number];
  corner: readonly [number, number];
}

/**
  Big poured slabs: each its own tone and polish, with thin sawn joints between them. A joint
  narrower than a pixel fades instead of flickering.
*/
const slabGlsl = ({ size, corner }: SlabGrid) => {
  const v = (p: readonly [number, number]) => `vec2(${p[0].toFixed(3)}, ${p[1].toFixed(3)})`;
  return `
        vec2 sG = (pw - ${v(corner)}) / ${v(size)};
        vec2 sD = abs(fract(sG + 0.5) - 0.5) * ${v(size)};
        vec2 sPx = max(fwidth(pw), vec2(1e-4));
        vec2 sLine = clamp((0.011 - sD) / sPx + 0.5, 0.0, 1.0) * min(vec2(1.0), 0.022 / sPx);
        float sJoint = max(sLine.x, sLine.y);
        float sTone = facHash(floor(sG) + 3.0);
        diffuseColor.rgb *= 0.95 + 0.08 * sTone;
        // Dirt gathers along the edges of a slab.
        diffuseColor.rgb *= 1.0 - 0.07 * smoothstep(0.16, 0.0, min(sD.x, sD.y));
        diffuseColor.rgb *= 1.0 - 0.55 * sJoint;`;
};

export function patchPavement(mat: THREE.MeshStandardMaterial, key: string, slabs?: SlabGrid) {
  mat.userData.hard = true; // Ground that can have a cover let into it (litter.ts).
  patch(mat, `pave2-${key}`, (s) => {
    s.uniforms.uWear = wearUniform;
    s.uniforms.uWet = groundUniforms.uWet;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPavW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPavW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPavW;\nuniform float uWet;\nuniform sampler2D uWear;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 pw = vPavW.xz;
        // Old and new paving, sun-bleached and trodden-in patches.
        float pMacro = facFbm(pw * 0.045);
        float pMid = facFbm(pw * 0.21 + 13.0);
        float pM = smoothstep(0.32, 0.68, pMacro);
        diffuseColor.rgb *= 0.8 + 0.2 * pM + 0.12 * (smoothstep(0.3, 0.7, pMid) - 0.5);
        // A faint warm-grey grime in the broad dips.
        float pLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(pLum) * vec3(0.92, 0.88, 0.82), 0.3 * (1.0 - pM));
        // Scattered stains: drips, old gum, the odd spill.
        float pSpot = facNoise(pw * 2.3 + 41.0);
        float pSpot2 = facNoise(pw * 0.7 + 7.0);
        diffuseColor.rgb *= 1.0 - 0.14 * smoothstep(0.78, 0.9, pSpot) * step(0.5, pSpot2);
        vec4 pA = texture2D(uWear, pw / 2.7), pB = texture2D(uWear, pw.yx / 11.0 + 0.19);
        {
          // Trodden-in gum and drips, thick in some places and gone in others.
          float gum = pA.a * smoothstep(0.35, 0.65, pB.r);
          // A few paving stones at a time were lifted and laid again, and never quite matched.
          vec2 cell = vec2(5.6, 4.0), id = floor(pw / cell);
          vec3 h = facHash3(vec3(id, 3.0)), g = facHash3(vec3(id, 8.0));
          vec2 size = floor(cell * vec2(0.14 + 0.3 * h.y, 0.12 + 0.3 * h.z) * 5.0) / 5.0;
          vec2 q = abs(pw - (id + 0.5) * cell - (g.xy - 0.5) * (cell - 2.0 * size) * 0.9) - size;
          float relaid = ${slabs ? '0.0' : 'step(h.x, 0.26) * smoothstep(0.02, -0.02, max(q.x, q.y))'};
          diffuseColor.rgb *= 1.0 + relaid * (g.z > 0.45 ? 0.13 : -0.17);
          diffuseColor.rgb *= 1.0 - 0.3 * gum - 0.3 * pB.a * (1.0 - relaid);
          // Spills that soaked in, and cracks across several stones.
          float spill = pB.r * 0.6 + pA.r * 0.4;
          diffuseColor.rgb *= 1.0 - 0.2 * smoothstep(0.62, 0.68, spill);
          // The way everybody walks is gray; the corners keep their color, and their dirt.
          diffuseColor.rgb *= 0.87 + 0.26 * smoothstep(0.3, 0.7, texture2D(uWear, pw / 31.0).r) - 0.1 * smoothstep(0.55, 0.3, spill);
          diffuseColor.rgb *= 1.0 - 0.42 * max(pB.b, pA.b * smoothstep(0.5, 0.7, pB.r)) * (1.0 - relaid);
        }
        // Rain: shallow puddles in the low spots.
        float pPuddle = uWet * smoothstep(0.58, 0.66, facFbm(pw * 0.17 + 3.0));${slabs ? slabGlsl(slabs) : ''}
        diffuseColor.rgb *= 1.0 - 0.38 * pPuddle;`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
${slabs ? 'roughnessFactor = min(1.0, roughnessFactor * (0.85 + 0.3 * sTone) + 0.25 * (1.0 - pM) + 0.4 * sJoint);' : ''}
roughnessFactor = mix(roughnessFactor, 0.04, pPuddle);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize(vNormal), pPuddle));');
  });
}
