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

/** Meters per wall UV unit (`DirectBuilder.addBuilding`'s default `uvTile`). */
export const WALL_UV_TILE = 6;

/** Set per sky mode (sky.ts): how bright unlit rooms look through the glass. */
export const facadeUniforms = {
  uInteriorLight: { value: 0.32 },
  /** Shop lighting behind ground-floor glass; shops are lit by day too. */
  uShopLight: { value: 0.6 },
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

/** Weathered plaster for the shared wall material (vertex-colored, plaster maps). */
export function patchPlaster(mat: THREE.MeshStandardMaterial) {
  patch(mat, 'fac-plaster1', (s) => {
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
      .replace('#include <common>', `#include <common>\nvarying vec3 vFacW;\nvarying vec3 vFacN;\nvarying vec2 vFacUv;\n${NOISE}`)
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
  patch(mat, `fac-glass2-${f(opts.width)}-${f(opts.height)}-${f(opts.centerY)}-${shop}`, (s) => {
    s.uniforms.uInteriorLight = facadeUniforms.uInteriorLight;
    s.uniforms.uShopLight = facadeUniforms.uShopLight;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWinW;\nvarying vec3 vWinT;\nvarying vec3 vWinB;\nvarying vec3 vWinN;\nvarying vec2 vWinUv;\nvarying vec3 vWinSeed;\nvarying float vWinFront;\nvarying vec2 vWinSize;',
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
        varying vec2 vWinUv; varying vec3 vWinSeed; varying float vWinFront; varying vec2 vWinSize;
        ${NOISE}
        vec3 shopGoods(vec2 cell) {
          float k = facHash(cell);
          return k < 0.2 ? vec3(0.85, 0.25, 0.2) : k < 0.4 ? vec3(0.95, 0.8, 0.3) : k < 0.55 ? vec3(0.25, 0.45, 0.75)
            : k < 0.7 ? vec3(0.92, 0.92, 0.88) : k < 0.85 ? vec3(0.35, 0.6, 0.35) : vec3(0.55, 0.35, 0.25);
        }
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
            // Shop: pale walls, shelves of goods on the back and side walls, a counter, strip lights.
            vec3 wallC = mix(vec3(0.78, 0.76, 0.72), paint, 0.35);
            bool back = t == tz, side = t == tx;
            room = t == ty ? (d.y < 0.0 ? vec3(0.78, 0.76, 0.72) * (0.92 + 0.08 * step(0.5, fract((q.x + q.z) * 1.6))) : vec3(0.95)) : wallC;
            if (back || side) {
              float along = back ? q.x : q.z;
              float shelfY = q.y - 0.35;
              float row = floor(shelfY / 0.5);
              if (row >= 0.0 && row < 4.0 && h2.x > 0.2) {
                float fy = fract(shelfY / 0.5);
                vec3 goods = shopGoods(vec2(floor(along / 0.22), row + h.z * 17.0)) * (0.8 + 0.2 * fy);
                room = fy < 0.1 ? vec3(0.55, 0.5, 0.45) : fy < 0.78 ? goods : wallC * 0.7;
              }
            }
            if (back && abs(q.x - (h2.y - 0.5) * W) < 1.1 && q.y < 1.0) room = vec3(0.45, 0.3, 0.2) * (q.y > 0.92 ? 1.4 : 1.0);
            if (t == ty && d.y > 0.0 && abs(fract(q.z * 0.6) - 0.5) < 0.06) room = vec3(1.8, 1.75, 1.6);
            float shopDim = mix(1.0, 0.6, depth);
            // Warm-white shop light; about one shop in seven is closed and dim.
            vec3 inside = room * vec3(1.0, 0.94, 0.84) * (uShopLight * (0.2 + 0.8 * step(0.15, h.x)) * shopDim + uInteriorLight * 0.3);
            diffuseColor.rgb = vec3(0.015, 0.018, 0.022);
            totalEmissiveRadiance = inside;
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
  patch(mat, `fac-slats-${slatsPerMeter}-${depth}`, (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vSlatY;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        {
          mat4 wm = modelMatrix;
          #ifdef USE_INSTANCING
            wm = modelMatrix * instanceMatrix;
          #endif
          vSlatY = (wm * vec4(transformed, 1.0)).y;
        }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSlatY;')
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
export function patchPavement(mat: THREE.MeshStandardMaterial, key: string) {
  patch(mat, `pave1-${key}`, (s) => {
    s.uniforms.uWet = groundUniforms.uWet;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPavW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPavW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPavW;\nuniform float uWet;\n${NOISE}`)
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
        // Rain: shallow puddles in the low spots.
        float pPuddle = uWet * smoothstep(0.58, 0.66, facFbm(pw * 0.17 + 3.0));
        diffuseColor.rgb *= 1.0 - 0.38 * pPuddle;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.04, pPuddle);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize(vNormal), pPuddle));');
  });
}
