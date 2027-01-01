/*
  Wear and dirt for the whole town, in one small tiling texture that the shared materials read
  (facadeShaders.ts, and `patchWorn()` below for everything baked). It costs no draw calls and no
  geometry. Its channels:

    r  blotches: where paint, paving and asphalt are older or newer
    g  rain streaks, running down (v up)
    b  cracks
    a  spots: gum, drips, chips

  Made from numbers alone, without a canvas, so tests can look at it.
*/
import * as THREE from 'three';
import { sliced } from './slices.ts';

export const WEAR_SIZE = 512;

function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fills `px` (RGBA, `n` by `n`) a few rows at a time. */
export function* drawWear(px: Uint8Array, n = WEAR_SIZE): Generator<void, void, void> {
  const r = random(77), wrap = (v: number) => ((v % n) + n) % n;
  // Blotches: noise whose lattice repeats with the tile, stretched to use the whole range.
  const octaves = [4, 8, 16, 32, 64].map((cells, i) => ({ cells, k: [0.36, 0.28, 0.18, 0.11, 0.07][i], at: Float32Array.from({ length: cells * cells }, () => r()) }));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let v = 0;
      for (const { cells, k, at } of octaves) {
        const fx = (x / n) * cells, fy = (y / n) * cells, ix = Math.floor(fx), iy = Math.floor(fy);
        const u = fx - ix, w = fy - iy, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w);
        const jx = (ix + 1) % cells, jy = ((iy + 1) % cells) * cells, ky = iy * cells;
        v += k * ((at[ky + ix] * (1 - su) + at[ky + jx] * su) * (1 - sw) + (at[jy + ix] * (1 - su) + at[jy + jx] * su) * sw);
      }
      px[(y * n + x) * 4] = Math.max(0, Math.min(255, ((v - 0.5) * 2 + 0.5) * 255));
    }
    if (y % 32 === 31) yield;
  }
  const add = (x: number, y: number, c: number, a: number) => {
    const i = (wrap(y) * n + wrap(x)) * 4 + c;
    px[i] = Math.min(255, px[i] + a * 255);
  };
  // Streaks: strongest where they start, thinning out and wandering a little on the way down.
  for (let i = 0; i < n * 0.28; i++) {
    const x0 = r() * n, y0 = r() * n, len = n * (0.08 + r() * r() * 0.6), w = 1 + r() * r() * 7, a = 0.25 + r() * 0.6, lean = (r() - 0.5) * 0.03;
    for (let d = 0; d < len; d++) {
      const t = d / len, half = w * (1 - t * 0.6), edge = a * (1 - t) * Math.min(1, d / 5);
      for (let e = -Math.ceil(half); e <= Math.ceil(half); e++) add(Math.floor(x0 + e + d * lean), Math.floor(y0 - d), 1, edge * Math.max(0, 1 - Math.abs(e) / (half + 0.5)));
    }
    if (i % 24 === 23) yield;
  }
  // Cracks: thin lines that turn now and then, and fork.
  const crack = (x: number, y: number, a: number, steps: number, w: number) => {
    for (let i = 0; i < steps; i++) {
      if (r() < 0.09) a += (r() - 0.5) * 1.5;
      a += (r() - 0.5) * 0.16;
      x += Math.cos(a); y += Math.sin(a);
      const k = w * (0.65 + 0.35 * r()) * Math.min(1, (steps - i) / 30), ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      add(ix, iy, 2, k * (1 - fx) * (1 - fy)); add(ix + 1, iy, 2, k * fx * (1 - fy));
      add(ix, iy + 1, 2, k * (1 - fx) * fy); add(ix + 1, iy + 1, 2, k * fx * fy);
      if (w > 0.5 && r() < 0.014) crack(x, y, a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.8), steps * (0.2 + r() * 0.35), w * 0.7);
    }
  };
  for (let i = 0; i < 9; i++) { crack(r() * n, r() * n, r() * Math.PI * 2, n * (0.35 + r() * 0.6), 0.9); yield; }
  // Spots: many small, few large, none quite round.
  for (let i = 0; i < n * 0.62; i++) {
    const x0 = r() * n, y0 = r() * n, R = 0.9 + 6 * r() ** 5, a = 0.45 + r() * 0.55, p = r() * 6.3, m = Math.ceil(R * 1.4);
    for (let dy = -m; dy <= m; dy++) for (let dx = -m; dx <= m; dx++) {
      const q = Math.atan2(dy, dx), edge = R * (1 + 0.22 * Math.sin(q * 3 + p) + 0.1 * Math.sin(q * 5 + p * 2));
      add(Math.floor(x0 + dx), Math.floor(y0 + dy), 3, a * Math.max(0, Math.min(1, edge - Math.hypot(dx, dy) + 0.5)));
    }
    if (i % 64 === 63) yield;
  }
}

let tex: THREE.DataTexture | undefined;
export function wearTexture(): THREE.DataTexture {
  if (tex) return tex;
  const px = new Uint8Array(WEAR_SIZE * WEAR_SIZE * 4), t = new THREE.DataTexture(px, WEAR_SIZE, WEAR_SIZE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  sliced((function* () { yield* drawWear(px); t.needsUpdate = true; })());
  return (tex = t);
}

/** The uniform every worn material shares. */
export const wearUniform = { get value() { return wearTexture(); } };

type Shader = THREE.WebGLProgramParametersWithUniforms;

/**
  Everything baked from plain colors: curbs, walls, planters, benches, painted lines. Streaks run down
  what stands upright, spots and chips mark what lies flat, and the color is uneven all over.

  It is keyed off the position inside the baked mesh, not in the world, so that a thing which is baked
  and then moves takes its dirt along. Road `paint` wears through to the asphalt instead.
*/
export function patchWorn(mat: THREE.MeshStandardMaterial, key: string, paint = false) {
  mat.onBeforeCompile = (s: Shader) => {
    s.uniforms.uWear = wearUniform;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWornP;\nvarying vec3 vWornN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWornP = position;\nvWornN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWornP;\nvarying vec3 vWornN;\nuniform sampler2D uWear;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 wn = abs(vWornN);
          float flat_ = step(0.7, wn.y / max(length(wn), 1e-4));
          vec2 wuv = flat_ > 0.5 ? vWornP.xz : vec2(wn.x > wn.z ? vWornP.z + vWornP.x * 0.37 : vWornP.x + vWornP.z * 0.37, vWornP.y);
          vec4 w = texture2D(uWear, wuv / 4.3), w2 = texture2D(uWear, wuv.yx / 13.0 + 0.31);
          vec3 c = diffuseColor.rgb;
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          c *= 0.8 + 0.2 * w.r + 0.16 * w2.r;
          vec3 dirt = mix(vec3(lum), c, 0.5) * vec3(0.5, 0.46, 0.4);
${paint ? `
          float worn = w.r * 0.45 + w2.r * 0.55;
          vec4 fine = texture2D(uWear, wuv / 1.1);
          c = mix(c * 0.92, vec3(0.085, 0.088, 0.1), clamp(0.85 * smoothstep(0.44, 0.66, worn + 0.5 * (fine.r - 0.5)) + 0.7 * fine.a + 0.8 * max(w.b, fine.b), 0.0, 0.88));` : `
          float d = mix(w.g * (0.5 + 0.6 * w2.r) + 0.3 * smoothstep(0.5, 0.85, w2.r), w.a * 0.5 + 0.4 * smoothstep(0.5, 0.85, w.r), flat_);
          // No cracks: this is wood, iron and cloth as well as stone.
          c = mix(c, dirt, clamp(d, 0.0, 0.8));`}
          diffuseColor.rgb = c;
        }`);
  };
  mat.customProgramCacheKey = () => `worn1-${key}`;
}

/**
  Asphalt: sun-bleached and newer stretches, patches where somebody dug up a pipe, cracks filled with
  tar, oil where cars stop.
*/
export function patchRoad(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (s: Shader) => {
    s.uniforms.uWear = wearUniform;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoadW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRoadW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRoadW;
        uniform sampler2D uWear;
        vec3 roadHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
        /** x: inside a dug-up patch, y: on its tarred edge, z: its tone. */
        vec3 roadPatch(vec2 p, vec2 cell, float chance, float aa) {
          vec2 id = floor(p / cell);
          vec3 h = roadHash(id + 17.0), g = roadHash(id + 91.0);
          if (h.x > chance) return vec3(0.0);
          vec2 size = cell * vec2(0.2 + 0.3 * h.y, 0.12 + 0.28 * h.z);
          vec2 q = abs(p - (id + 0.5) * cell - (g.xy - 0.5) * (cell - 2.0 * size) * 0.9) - size;
          float d = max(q.x, q.y);
          return vec3(smoothstep(aa, -aa, d), smoothstep(0.05 + aa, 0.05 - aa, abs(d)) * min(1.0, 0.05 / aa), g.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 rp = vRoadW.xz;
        float rAa = max(length(fwidth(rp)) * 0.7, 0.004);
        vec4 rA = texture2D(uWear, rp / 23.0), rB = texture2D(uWear, rp.yx / 7.0 + 0.37);
        vec3 rDug = roadPatch(rp, vec2(9.0, 6.0), 0.3, rAa), rDug2 = roadPatch(rp + 40.0, vec2(13.0, 17.0), 0.3, rAa);
        float rIn = max(rDug.x, rDug2.x), rTone = rDug.x > rDug2.x ? rDug.z : rDug2.z;
        float rOld = smoothstep(0.25, 0.8, rA.r);
        {
          vec3 c = diffuseColor.rgb * (0.78 + 0.5 * rOld + 0.2 * (rB.r - 0.5));
          c = mix(c, c * vec3(1.08, 1.02, 0.92), rOld);
          // Newer asphalt is darker, and older repairs have bleached past the road around them.
          c = mix(c, diffuseColor.rgb * mix(0.62, 1.22, rTone * rTone), rIn * 0.85);
          // Cracks, tarred over, thickest where the road is oldest.
          float crack = max(rA.b * 0.9, rB.b * smoothstep(0.5, 0.75, rA.r)) * (1.0 - rIn);
          c *= 1.0 - 0.6 * crack;
          c *= 1.0 - 0.5 * max(rDug.y, rDug2.y);
          // Oil and old gum.
          c *= 1.0 - 0.5 * rA.a * smoothstep(0.3, 0.6, rB.r) - 0.2 * rB.a;
          diffuseColor.rgb = c;
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor - 0.08 * rA.a, 0.2, 1.0);`);
  };
  mat.customProgramCacheKey = () => 'road1';
  mat.userData.hard = true;
}

const WORLD_V = (name: string) => (s: Shader) => {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 v${name}P;\nvarying vec3 v${name}N;`)
    .replace('#include <project_vertex>', `#include <project_vertex>\nv${name}P = (modelMatrix * vec4(transformed, 1.0)).xyz;\nv${name}N = mat3(modelMatrix) * normal;`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 v${name}P;\nvarying vec3 v${name}N;\nuniform sampler2D uWear;`);
};

/** What soft ground is made of. */
export type SoftGround = 'grass' | 'earth' | 'sand' | 'wood';

const GROUND: Record<SoftGround, string> = {
  // Dry stretches, and bare earth where everybody cuts the corner.
  grass: `
    c *= 0.84 + 0.3 * gB.r;
    c = mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114))) * vec3(1.5, 1.22, 0.62), 0.6 * smoothstep(0.48, 0.85, gA.r));
    float bare = smoothstep(0.6, 0.7, gA.g * 0.12 + gB.r * 0.6 + gA.r * 0.3 + (gC.r - 0.5) * 0.36);
    c = mix(c, vec3(0.34, 0.25, 0.155) * (0.75 + 0.5 * gC.r), bare * 0.85);
    c *= 1.0 - 0.3 * gC.a * (1.0 - bare);`,
  earth: `
    c *= 0.82 + 0.3 * gA.r + 0.14 * (gB.r - 0.5);
    c *= 1.0 - 0.3 * smoothstep(0.6, 0.85, gB.r) - 0.3 * gC.a;`,
  // Yesterday's footprints, thickest where people lie and play, and little things left in the sand.
  sand: `
    c *= 0.9 + 0.18 * gA.r;
    float near = 1.0 - smoothstep(0.02, 0.07, max(length(dFdx(p)), length(dFdy(p))));
    if (near > 0.0) {
      float trod = smoothstep(0.3, 0.65, gA.r * 0.6 + gB.r * 0.4), dent = 0.0;
      for (int i = 0; i < 2; i++) {
        vec2 q = p / 0.46 + float(i) * vec2(7.37, 3.71), id = floor(q);
        vec3 h = softHash(id + float(i) * 31.0);
        float a = h.x * 6.283, ca = cos(a), sa = sin(a);
        vec2 l = (fract(q) - 0.5 - (h.yz - 0.5) * 0.3) * 0.46;
        l = vec2(ca * l.x + sa * l.y, ca * l.y - sa * l.x) / vec2(0.13, 0.062);
        float r = length(l);
        // A dent: dark on the side away from the light, a bright rim on the other.
        vec2 w = vec2(ca * l.x * 0.13 - sa * l.y * 0.062, sa * l.x * 0.13 + ca * l.y * 0.062) * 9.0;
        dent += step(h.z * 0.9 + 0.08, trod) * ((1.0 - smoothstep(0.55, 1.0, r)) * (-0.16 + 0.22 * w.x) + 0.1 * smoothstep(0.85, 1.05, r) * (1.0 - smoothstep(1.05, 1.45, r)));
      }
      c *= 1.0 + 1.9 * dent * near;
    }
    c *= 1.0 - 0.28 * gB.a * step(0.5, gA.r);`,
  // Boards bleached by the sun, with sand blown over them.
  wood: `
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c, vec3(lum) * vec3(1.16, 1.1, 1.02), 0.75 * smoothstep(0.35, 0.75, gA.r));
    c *= 0.88 + 0.22 * gB.r - 0.25 * gB.a;
    c = mix(c, vec3(0.60, 0.47, 0.30), 0.5 * smoothstep(0.58, 0.9, gB.r * 0.6 + gA.r * 0.25 + gC.r * 0.25));`,
};

/** Lawns, park paths, the beach and the boardwalks: trodden, dried out, blown about. */
export function patchGround<T extends THREE.MeshStandardMaterial>(mat: T, kind: SoftGround): T {
  const world = WORLD_V('Soft');
  mat.onBeforeCompile = (s: Shader) => {
    s.uniforms.uWear = wearUniform;
    world(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        float softSmooth = 0.0; // set by patchBeachSand(), whose code runs first: the sea wipes the sand smooth
        vec3 softHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 p = vSoftP.xz;
          vec4 gA = texture2D(uWear, p / 37.0), gB = texture2D(uWear, p.yx / 11.0 + 0.23), gC = texture2D(uWear, p / 2.7 + 0.6);
          vec3 c = diffuseColor.rgb;
          ${GROUND[kind]}
          diffuseColor.rgb = mix(c, diffuseColor.rgb, softSmooth);
        }`);
  };
  mat.customProgramCacheKey = () => `soft1-${kind}`;
  return mat;
}

/** Brick and cut stone: soot and rain down the walls, salt blooming through, patches that were laid again. */
export function patchMasonry<T extends THREE.MeshStandardMaterial>(mat: T): T {
  const world = WORLD_V('Mas');
  mat.onBeforeCompile = (s: Shader) => {
    s.uniforms.uWear = wearUniform;
    world(s);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 mn = abs(vMasN);
          float flat_ = step(0.7, mn.y / max(length(mn), 1e-4));
          vec2 uvm = flat_ > 0.5 ? vMasP.xz : vec2(mn.x > mn.z ? vMasP.z + vMasP.x * 0.37 : vMasP.x + vMasP.z * 0.37, vMasP.y);
          vec4 mA = texture2D(uWear, uvm / vec2(5.5, 8.0)), mB = texture2D(uWear, uvm.yx / 17.0 + 0.41), mC = texture2D(uWear, uvm / 2.1 + 0.17);
          vec3 c = diffuseColor.rgb;
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          c *= 0.78 + 0.3 * mB.r + 0.2 * (mC.r - 0.5);
          // Salt, mostly where the wall is damp.
          float salt = smoothstep(0.5, 0.8, mA.r * 0.55 + mB.r * 0.3 + mC.r * 0.25) * (1.0 - flat_);
          c = mix(c, mix(c, vec3(lum), 0.45) * 1.45 + 0.025, 0.55 * salt);
          float soot = mix(mA.g * (0.45 + 0.7 * mB.r), 0.6 * mA.a + 0.35 * smoothstep(0.55, 0.85, mA.r), flat_);
          c = mix(c, c * vec3(0.36, 0.34, 0.32), clamp(soot, 0.0, 0.8));
          c *= 1.0 - 0.45 * mB.b - 0.25 * mC.a;
          diffuseColor.rgb = c;
        }`);
  };
  mat.customProgramCacheKey = () => 'masonry1';
  return mat;
}
