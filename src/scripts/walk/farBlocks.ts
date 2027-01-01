/*
  Apartment blocks seen only from a distance: the rows beyond the map's edges, and the stand-ins
  for districts that are not built yet. All of a group's blocks are one mesh; windows, balconies,
  shops and weathering are drawn by the shader, and lights come on behind the windows after dark.
*/
import * as THREE from 'three';
import { NOISE, facadeUniforms, patch } from './facadeShaders';
import { wearUniform } from './wear';

export interface FarBlock {
  x0: number; x1: number; z0: number; z1: number;
  y0: number; h: number;
  color: number; roof?: number;
  /** Which sides have windows; the others are bare party walls. All of them when left out. */
  faces?: readonly string[];
}

/** Height of the ground floor and of each floor above it, as in the town's own blocks (layout.ts). */
const GROUND_H = 4.2, FLOOR_H = 3.05;

let mat: THREE.MeshStandardMaterial | undefined;
function farMaterial() {
  if (mat) return mat;
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  mat.userData.noFade = true;
  patch(mat, 'far-blocks2', (s) => {
    s.uniforms.uFarLit = facadeUniforms.uFarLit;
    s.uniforms.uWear = wearUniform;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWall;\nattribute vec2 aWallB;\nvarying vec4 vWall;\nvarying vec2 vWallB;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall;\nvWallB = aWallB;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uFarLit;
        uniform sampler2D uWear;
        varying vec4 vWall; // along the wall from its middle, height, half width, seed
        varying vec2 vWallB; // wall height, 1 with windows
        ${NOISE}
        float farGlass = 0.0; vec3 farGlow = vec3(0.0);
        float farBox(vec2 p, vec2 c, vec2 h, vec2 w) { vec2 d = smoothstep(h + w, h - w, abs(p - c)); return d.x * d.y; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 farUv = vec2(vWall.x + vWall.w * 61.0, vWall.y);
        vec4 farA = texture2D(uWear, farUv / vec2(24.0, 36.0)), farB = texture2D(uWear, farUv / 41.0 + 0.3);
        if (vWall.z > 0.5) {
          float s = vWall.x, y = vWall.y, hw = vWall.z, sd = floor(vWall.w * 64.0 + 0.5) / 64.0, H = vWallB.x;
          vec2 w = max(fwidth(vec2(s, y)), vec2(0.004));
          vec3 wall = diffuseColor.rgb;
          // Damp at the foot, streaks down from the top, and patchy plaster.
          float streak = facNoise(vec2(s * 1.7 + sd * 40.0, y * 0.12));
          wall *= 0.86 + 0.16 * facFbm(vec2(s, y) * 0.35 + sd * 20.0) + 0.08 * streak;
          wall *= mix(0.84, 1.0, smoothstep(0.0, 2.2, y));
          wall *= 1.0 - 0.16 * smoothstep(0.55, 0.9, streak) * smoothstep(H - 7.0, H, y);
          // Render showing through, soot down the walls, and a repaired stretch in the wrong color.
          float farWorn = 0.55 + 0.45 * facHash(vec2(sd, 5.7)), farLum = dot(wall, vec3(0.299, 0.587, 0.114));
          wall = mix(wall, vec3(farLum) * vec3(0.84, 0.82, 0.78), 0.8 * farWorn * smoothstep(0.52, 0.6, farA.r * 0.6 + farB.r * 0.4));
          wall *= 1.0 - 0.6 * farWorn * farA.g;
          wall = mix(wall, wall * vec3(1.1, 1.04, 0.94), step(0.62, farB.r));
          vec3 trim = mix(vec3(0.80, 0.76, 0.68), wall, 0.25) * (1.0 - 0.25 * farA.g);
          if (vWallB.y > 0.5) {
            float fl = (y - ${GROUND_H.toFixed(2)}) / ${FLOOR_H.toFixed(2)}, iy = floor(fl), fy = fract(fl) * ${FLOOR_H.toFixed(2)};
            float floors = floor((H - ${GROUND_H.toFixed(2)}) / ${FLOOR_H.toFixed(2)} + 0.02);
            float pitch = 2.5 + facHash(vec2(sd, 3.1)) * 0.9;
            float n = floor((2.0 * hw - 0.9) / pitch);
            float c = s / pitch + n * 0.5, ix = floor(c), fx = (fract(c) - 0.5) * pitch;
            if (iy >= 0.0 && iy < floors) {
              wall = mix(wall, trim, farBox(vec2(0.0, fy), vec2(0.0, 0.05), vec2(1.0, 0.09), vec2(0.01, w.y)) * 0.6);
              if (ix >= 0.0 && ix < n) {
                vec2 p = vec2(fx, fy);
                float h = facHash(vec2(ix + sd * 91.0, iy * 1.7 + 0.3)), h2 = facHash(vec2(iy + sd * 37.0, ix * 2.3 + 5.0));
                bool balcony = facHash(vec2(sd * 13.0, mod(ix, 2.0))) > 0.35;
                float lo = balcony ? 0.2 : 0.95, mid = (lo + 2.35) * 0.5, hh = (2.35 - lo) * 0.5;
                wall = mix(wall, trim, farBox(p, vec2(0.0, mid), vec2(0.62, hh + 0.12), w));
                float g = farBox(p, vec2(0.0, mid), vec2(0.5, hh), w);
                vec3 glass = mix(vec3(0.05, 0.07, 0.10), vec3(0.30, 0.31, 0.30), step(0.62, h) * step(fy, 2.35 - hh * 2.0 * (1.0 - h2)));
                wall = mix(wall, glass, g);
                // Shutters: folded back at the sides, or closed over the window.
                float kind = facHash(vec2(sd, 8.8));
                vec3 sh = kind < 0.45 ? vec3(0.07, 0.20, 0.12) : kind < 0.7 ? vec3(0.24, 0.13, 0.07) : vec3(0.46, 0.45, 0.42);
                sh *= 0.85 + 0.15 * step(0.5, fract(fy * 9.0));
                float shut = h2 < 0.3 ? farBox(p, vec2(0.0, mid), vec2(0.5, hh), w) : kind < 0.7 ? farBox(vec2(abs(fx), fy), vec2(0.8, mid), vec2(0.24, hh), w) : 0.0;
                wall = mix(wall, sh, shut);
                farGlass = g * (h2 < 0.3 ? 0.0 : 1.0);
                farGlow = farGlass * step(h, 0.42) * mix(vec3(1.0, 0.72, 0.38), vec3(1.0, 0.86, 0.62), h2) * (0.6 + 0.5 * h2);
                if (balcony) {
                  float rail = farBox(p, vec2(0.0, 0.66), vec2(0.98, 0.46), w);
                  float bars = mix(0.5, smoothstep(0.30, 0.36, abs(fract(fx * 7.0) - 0.5)), clamp(1.0 - w.x * 9.0, 0.0, 1.0));
                  float top = farBox(p, vec2(0.0, 1.1), vec2(0.98, 0.035), w);
                  wall = mix(wall, vec3(0.05, 0.055, 0.065), max(rail * bars * 0.8, top));
                  farGlow *= 1.0 - rail * bars * 0.8;
                  wall = mix(wall, trim * 0.8, farBox(p, vec2(0.0, 0.13), vec2(1.02, 0.08), w));
                }
              }
            } else if (iy < 0.0) {
              // Shops: a sign over a glazed or shuttered front.
              float m = floor((2.0 * hw - 0.6) / 3.6), cs = s / 3.6 + m * 0.5, is = floor(cs);
              if (is >= 0.0 && is < m) {
                vec2 p = vec2((fract(cs) - 0.5) * 3.6, y);
                float h = facHash(vec2(is + sd * 53.0, 1.9)), h2 = facHash(vec2(is * 3.1, sd * 17.0));
                vec3 hue = 0.5 + 0.42 * cos(6.283 * (h2 + vec3(0.0, 0.33, 0.67)));
                float front = farBox(p, vec2(0.0, 1.4), vec2(1.45, 1.4), w);
                wall = mix(wall, h < 0.35 ? vec3(0.36, 0.38, 0.40) * (0.85 + 0.15 * step(0.5, fract(y * 6.0))) : vec3(0.07, 0.08, 0.10), front);
                wall = mix(wall, mix(vec3(dot(hue, vec3(0.33))), hue, 0.55) * 0.42, farBox(p, vec2(0.0, 3.2), vec2(1.5, 0.3), w));
                farGlass = h < 0.35 ? 0.0 : front;
                farGlow = farGlass * vec3(1.0, 0.85, 0.62) * step(h, 0.8);
              }
            }
          }
          wall = mix(wall, trim, smoothstep(H - 0.42 - w.y, H - 0.42 + w.y, y));
          diffuseColor.rgb = wall;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, farGlass);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += farGlow * uFarLit;');
  });
  return mat;
}

/** One mesh for all the blocks given. */
export function makeFarBlocks(blocks: readonly FarBlock[]): THREE.Mesh {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], wall: number[] = [], wallB: number[] = [], idx: number[] = [];
  const c = new THREE.Color();
  const quad = (p: number[][], n: number[], rgb: THREE.Color, w: (i: number) => number[], b: number[]) => {
    const k = pos.length / 3;
    p.forEach((v, i) => { pos.push(...v); nor.push(...n); col.push(rgb.r, rgb.g, rgb.b); wall.push(...w(i)); wallB.push(...b); });
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const solid = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, color: number, roof: number, side: (f: string) => number, seed: number) => {
    const H = y1 - y0;
    for (const [f, a, b, n] of [
      ['+z', [x0, z1], [x1, z1], [0, 0, 1]], ['-z', [x1, z0], [x0, z0], [0, 0, -1]],
      ['+x', [x1, z1], [x1, z0], [1, 0, 0]], ['-x', [x0, z0], [x0, z1], [-1, 0, 0]],
    ] as [string, number[], number[], number[]][]) {
      const hw = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, win = side(f);
      c.setHex(color);
      quad([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], n, c,
        (i) => [i === 0 || i === 3 ? -hw : hw, i < 2 ? 0 : H, win < 0 ? 0 : hw, seed], [H, Math.max(0, win)]);
    }
    c.setHex(roof);
    quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], c, () => [0, 0, 0, 0], [0, 0]);
  };
  for (const b of blocks) {
    const v = Math.sin(b.x0 * 12.99 + b.z0 * 78.23) * 43758.5, seed = v - Math.floor(v), top = b.y0 + b.h;
    solid(b.x0, b.x1, b.z0, b.z1, b.y0, top, b.color, b.roof ?? 0xa86a4c, (f) => (!b.faces || b.faces.includes(f) ? 1 : 0), seed);
    // On the roof: the stairhead and a water tank or two.
    const w = b.x1 - b.x0, d = b.z1 - b.z0, x = b.x0 + w * (0.25 + seed * 0.4), z = b.z0 + d * (0.35 + seed * 0.2);
    if (w < 7 || d < 7) continue;
    solid(x, x + 3, z, z + 2.6, top, top + 2.4, b.color, 0x9a948a, () => -1, seed);
    solid(x + 4, x + 5.2, z + 0.4, z + 1.6, top, top + 1.3, 0xb8b2a6, 0xa8a298, () => -1, seed);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aWall', new THREE.Float32BufferAttribute(wall, 4));
  g.setAttribute('aWallB', new THREE.Float32BufferAttribute(wallB, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, farMaterial());
  m.userData.baked = true;
  m.receiveShadow = true;
  return m;
}
