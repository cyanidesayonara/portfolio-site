/*
  The sea, the shoreline and the wet sand (visual roadmap step 3). All of it is
  shader work on existing meshes plus one thin swash strip, so it adds a single
  draw call:

  - `patchSea()`: procedural wave normals summed from a few directional swells
    and a noise ripple, each faded out once it is smaller than a pixel (no
    tiled normal map, so no moire at a distance; far water turns rougher
    instead). Water color follows the real depth over the beach slope, from
    clear turquoise over the sand to deep blue offshore, and the surface turns
    transparent in the shallows so the sand shows through. Broken waves roll in
    as foam bores over the last meters before the beach.
  - `patchSwash()`: the thin sheet of water that runs up the sand after each
    bore reaches the shore and slides back, with a foam lace on its edge.
  - `patchBeachSand()`: the sand darkens and turns glossy where the swash
    reaches, and the sand under the water gets moving caustics.

  The three share one clock and one shoreline description (`waterUniforms`), so
  the swash runs up exactly when a bore reaches the shore.
*/
import * as THREE from 'three';
import { NOISE, patch } from './facadeShaders';

export interface BeachShape {
  /** The beach's west and east ends. */
  x0: number;
  x1: number;
  /** Where the sand meets the still water level. */
  shoreZ: number;
  /** Underwater floor drop per meter seaward of the shore. */
  slope: number;
}

/** Shared by every water and sand patch; sky.ts sets the colors per sky mode. */
export const waterUniforms = {
  uSeaTime: { value: 0 },
  /** Beach x0, x1, shore z, underwater slope. */
  uBeach: { value: new THREE.Vector4(-1e5, 1e5, -1e5, 0.1) },
  /** Water color over shallow sand and far offshore. */
  uShallow: { value: new THREE.Color(0x48b5a8) },
  uDeep: { value: new THREE.Color(0x124c6a) },
  /** Short-wave chop (rain whips it up). */
  uChop: { value: 1 },
  /** How far you see into the shallows: clear under a high sun, murkier when the light is low or flat. */
  uClarity: { value: 1 },
  /** Strength of the sun caustics on the sand under the water. */
  uCaustic: { value: 1 },
};

export function setBeachShape(b: BeachShape) {
  waterUniforms.uBeach.value.set(b.x0, b.x1, b.shoreZ, b.slope);
}

/** Seconds between bores reaching the beach, and their spacing in meters. */
const PERIOD = 6.5;
const SPACING = 11;

const SHORE = /* glsl */ `
uniform float uSeaTime;
uniform vec4 uBeach;
// 1 over the beach (with soft ends), 0 for open sea, the harbor and the canals.
float shoreBand(vec3 w) {
  float bx = smoothstep(uBeach.x - 4.0, uBeach.x + 8.0, w.x) * (1.0 - smoothstep(uBeach.y - 8.0, uBeach.y + 4.0, w.x));
  return bx * (1.0 - smoothstep(uBeach.z + 2.0, uBeach.z + 6.0, w.z));
}
// Bores arrive unevenly along the beach.
float shoreWob(float x) { return facNoise(vec2(x * 0.045, 1.7)) * 5.0 + facNoise(vec2(x * 0.17, 5.3)) * 1.4; }
// Integer crossings are the moments a bore reaches the shore at this x.
float shorePhase(float x) { return uSeaTime / ${PERIOD.toFixed(1)} + shoreWob(x) / ${SPACING.toFixed(1)}; }
// How far up the sand (meters past the shore line) the swash reaches right now.
// rising is 1 while the water rushes up, 0 while it drains back.
float swashReach(float x, out float rising, out float reachMax) {
  float ph = shorePhase(x);
  float u = fract(ph);
  const float rush = 0.24;
  reachMax = 2.6 + 2.6 * facNoise(vec2(x * 0.09, floor(ph) * 7.31));
  rising = 1.0 - step(rush, u);
  float s = u < rush ? sin(u / rush * 1.5708) : 0.5 + 0.5 * cos((u - rush) / (1.0 - rush) * 3.14159);
  return s * reachMax;
}
`;

const WAVES = /* glsl */ `
uniform float uChop;
vec2 seaWave(vec2 p, vec2 d, float L, float A, float t, float foot) {
  float k = 6.28318 / L;
  float w = sqrt(9.81 * k);
  // A wave narrower than a couple of pixels only aliases: fade it out.
  float fade = 1.0 - smoothstep(0.22, 0.6, foot / L);
  return d * (A * k * cos(k * dot(d, p) - w * t) * fade);
}
// Surface slope (dh/dx, dh/dz) at p, with foot the pixel footprint in meters.
vec2 seaSlope(vec2 p, float t, float foot) {
  // A slow warp bends the long crests so they never read as straight lines.
  vec2 q = p + vec2(facNoise(p * 0.019 + vec2(t * 0.012, 0.0)), facNoise(p * 0.019 + vec2(17.0, t * 0.01))) * 10.0;
  vec2 s = seaWave(q, vec2(0.177, 0.984), 17.0, 0.17, t, foot);
  s += seaWave(q, vec2(-0.388, 0.922), 9.7, 0.085, t, foot);
  s += seaWave(q, vec2(0.567, 0.824), 5.9, 0.048, t, foot);
  s *= SWELL;
  s += (seaWave(p, vec2(-0.839, 0.545), 3.4, 0.025, t, foot)
    + seaWave(p, vec2(0.938, 0.346), 2.2, 0.015, t, foot)
    + seaWave(q, vec2(-0.243, -0.970), 1.35, 0.0085, t, foot)
    + seaWave(p, vec2(0.707, -0.707), 0.83, 0.005, t, foot)) * uChop * (0.4 + 0.6 * SWELL);
  // Fine ripples: the gradient of drifting noise.
  float rf = 1.0 - smoothstep(0.1, 0.3, foot);
  if (rf > 0.0) {
    vec2 r = p * 1.15 + vec2(t * 0.31, t * 0.19);
    vec2 r2 = p * 2.3 - vec2(t * 0.22, t * 0.41);
    float e = 0.06;
    float n0 = facNoise(r), n1 = facNoise(r2);
    vec2 g = vec2(facNoise(r + vec2(e, 0.0)) - n0, facNoise(r + vec2(0.0, e)) - n0) * 1.15
      + vec2(facNoise(r2 + vec2(e, 0.0)) - n1, facNoise(r2 + vec2(0.0, e)) - n1) * 1.15;
    s += g / e * 0.022 * rf * uChop * (0.55 + 0.45 * SWELL);
  }
  return s;
}
`;

const worldPosVertex = (v: string) => (s: THREE.WebGLProgramParametersWithUniforms) => {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 ${v};`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${v} = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
};

/**
  The sea, the harbor and the canals. The material's color is the open-water
  color (sky.ts sets it per mode); remove its normal map, the shader makes the
  waves.
*/
/** `swell` scales the long waves (1 on the open sea, little inside the port, none on a pond). */
export function patchSea(mat: THREE.MeshStandardMaterial, swell = 1) {
  patch(mat, `water-sea3-${swell}`, (s) => {
    Object.assign(s.uniforms, waterUniforms);
    worldPosVertex('vSeaW')(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSeaW;\nuniform vec3 uShallow;\nuniform vec3 uDeep;\nuniform float uClarity;\n${NOISE}\n${SHORE}\n#define SWELL ${swell.toFixed(3)}\n${WAVES}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 seaN;
        float seaFoam, seaFoot;
        {
          vec3 w = vSeaW;
          // Footprint across the view and along it, blended: the pure maximum flattens grazing water into a mirror.
          float fa = length(dFdx(w.xz)), fb = length(dFdy(w.xz));
          seaFoot = max(mix(sqrt(fa * fb), max(fa, fb), 0.35), 1e-4);
          // Depth over the beach slope; everywhere else counts as deep.
          float band = shoreBand(w);
          float dz = max(uBeach.z - w.z, 0.0) * uBeach.w;
          float d = mix(max(dz, 10.0), dz, band);
          vec2 sl = seaSlope(w.xz, uSeaTime, seaFoot);
          // Waves feel the bottom and steepen in the shallows, then flatten out at the edge.
          sl *= mix(1.0, 0.35 + 0.9 * smoothstep(0.0, 1.2, d), band);
          // Bores: broken waves rolling in over the last meters.
          float sea = uBeach.z - w.z;
          float ph = fract(sea / ${SPACING.toFixed(1)} + shorePhase(w.x) + 0.03);
          float bore = smoothstep(0.0, 0.035, ph) * pow(1.0 - ph, 5.0);
          // Some stretches break harder than others.
          float breakZone = smoothstep(1.3, 0.7, d) * smoothstep(0.0, 0.1, d) * band
            * (0.35 + 0.65 * smoothstep(0.2, 0.7, facNoise(vec2(w.x * 0.035, floor(shorePhase(w.x) + sea / ${SPACING.toFixed(1)}) * 3.7))));
          float tex = facFbm(w.xz * vec2(0.75, 1.6) + vec2(0.0, uSeaTime * 0.25));
          float tex2 = facNoise(w.xz * vec2(2.6, 3.4) - vec2(uSeaTime * 0.2, 0.0));
          float foamA = bore * breakZone;
          seaFoam = smoothstep(0.34, 0.66, foamA * 0.95 + (tex - 0.5) * 0.95 + (tex2 - 0.5) * 0.35) * (0.55 + 0.45 * smoothstep(0.25, 0.6, tex));
          // Lingering lace between bores, densest near the water's edge.
          float lace = smoothstep(0.62, 0.78, facFbm(w.xz * 1.3 + vec2(uSeaTime * 0.06, -uSeaTime * 0.04)) + tex2 * 0.12);
          seaFoam = max(seaFoam, lace * smoothstep(0.7, 0.08, d) * band * 0.55);
          seaFoam *= 1.0 - smoothstep(0.25, 1.1, seaFoot);
          // The fronts of the bores lift the surface.
          sl.y -= bore * breakZone * 0.22;
          seaN = normalize(vec3(-sl.x, 1.0, -sl.y));

          vec3 body = mix(uShallow, diffuseColor.rgb, smoothstep(0.15, 2.4, d));
          body = mix(body, uDeep, smoothstep(3.0, 14.0, d) * 0.8);
          // Water's body color is scattered light, much darker than a painted surface.
          body *= mix(0.9, 0.34, smoothstep(0.1, 3.0, d));
          // Still water is green with algae.
          if (SWELL < 0.01) body = mix(body, vec3(0.03, 0.075, 0.045), 0.75);
          vec3 V = normalize(cameraPosition - w);
          float fres = pow(1.0 - clamp(dot(seaN, V), 0.0, 1.0), 5.0);
          // Clear over the sand, opaque once deep or seen at a glancing angle.
          float a = mix(mix(0.62, 0.18, uClarity), 1.0, smoothstep(0.05, 0.6 + 2.6 * uClarity, d));
          a = max(a, fres * 0.95);
          diffuseColor.rgb = mix(body, vec3(0.92, 0.95, 0.95), seaFoam);
          diffuseColor.a = max(a, seaFoam * 0.95) * opacity;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Waves smaller than a pixel still scatter the reflection.
        roughnessFactor = mix(roughnessFactor + smoothstep(0.08, 3.0, seaFoot) * 0.22, 0.85, seaFoam);`,
      )
      // The unshadowed rim light (sky.ts) is a fake fill that hangs over the sea; on water it would
      // light up every wave crest as a glitter path toward nothing. Only the shadow-casting sun reflects.
      .replace(
        '#include <lights_fragment_begin>',
        THREE.ShaderChunk.lights_fragment_begin.replace(
          'getDirectionalLightInfo( directionalLight, directLight );',
          `getDirectionalLightInfo( directionalLight, directLight );
          #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX >= NUM_DIR_LIGHT_SHADOWS )
          directLight.color = vec3(0.0);
          #endif`,
        ),
      )
      .replace(
        '#include <normal_fragment_maps>',
        `normal = normalize((viewMatrix * vec4(normalize(mix(seaN, vec3(0.0, 1.0, 0.0), seaFoam * 0.7)), 0.0)).xyz);`,
      );
  });
}

/** The swash strip over the sand at the water's edge. */
export function patchSwash(mat: THREE.MeshStandardMaterial) {
  patch(mat, 'water-swash1', (s) => {
    Object.assign(s.uniforms, waterUniforms);
    worldPosVertex('vSwW')(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSwW;\nuniform vec3 uShallow;\nuniform float uClarity;\n${NOISE}\n${SHORE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float swFoam;
        {
          vec3 w = vSwW;
          float rising, reachMax;
          float reach = swashReach(w.x, rising, reachMax);
          float up = w.z - uBeach.z;
          // The ragged front of the sheet.
          float front = reach + (facNoise(vec2(w.x * 1.7, uSeaTime * 0.6)) - 0.5) * 0.5;
          float inside = smoothstep(front + 0.05, front - 0.05, up);
          float band = smoothstep(uBeach.x - 2.0, uBeach.x + 6.0, w.x) * (1.0 - smoothstep(uBeach.y - 6.0, uBeach.y + 2.0, w.x));
          float foot = max(length(dFdx(w.xz)), length(dFdy(w.xz)));
          // Foam lace: a bright line at the front while it rushes up, bubbly trails as it drains.
          float edge = smoothstep(front - 0.7 - rising * 0.5, front - 0.04, up) * inside;
          float tex = facFbm(w.xz * vec2(2.2, 3.4) + vec2(0.0, uSeaTime * 0.15));
          float trail = smoothstep(0.58, 0.74, facFbm(w.xz * 2.6 - vec2(0.0, uSeaTime * 0.3))) * inside * (1.0 - rising);
          swFoam = clamp(smoothstep(0.25, 0.7, edge * (0.6 + rising * 0.5) + (tex - 0.5) * 0.8) + trail * 0.7, 0.0, 1.0);
          swFoam *= 1.0 - smoothstep(0.2, 0.9, foot);
          // A thin sheet: barely tinted, mostly a moving reflection.
          // It thins toward the still-water line, where the sea's own shallows take over.
          float sheet = inside * (0.14 + 0.12 * smoothstep(reach, 0.0, up)) * (1.6 - 0.6 * uClarity) * mix(0.55, 1.0, smoothstep(0.0, 1.4, up));
          float a = max(sheet, swFoam * 0.9) * band * smoothstep(-0.6, 0.0, up);
          if (a < 0.004) discard;
          diffuseColor.rgb = mix(uShallow, vec3(0.93, 0.95, 0.95), swFoam);
          diffuseColor.a = a;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.85, swFoam);`,
      );
  });
}

/** Wet sand at the water's edge and caustics under the water, on the beach only. */
export function patchBeachSand(mat: THREE.MeshStandardMaterial) {
  patch(mat, 'water-sand2', (s) => {
    Object.assign(s.uniforms, waterUniforms);
    worldPosVertex('vSdW')(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSdW;\nuniform float uCaustic;\n${NOISE}\n${SHORE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float sdWet = 0.0;
        {
          vec3 w = vSdW;
          float bx = smoothstep(uBeach.x - 2.0, uBeach.x + 6.0, w.x) * (1.0 - smoothstep(uBeach.y - 6.0, uBeach.y + 2.0, w.x));
          float up = w.z - uBeach.z;
          if (bx > 0.0 && up < 9.0) {
            float rising, reachMax;
            float reach = swashReach(w.x, rising, reachMax);
            // Damp up to where the bigger swashes reach, soaked where the water just drained.
            float line = 4.6 + 1.6 * facNoise(vec2(w.x * 0.07, 3.3)) + 0.4 * facNoise(vec2(w.x * 0.6, 8.1));
            float damp = 1.0 - smoothstep(line - 2.2, line, up);
            float soaked = smoothstep(reachMax + 0.6, reach, up) * (1.0 - rising) + smoothstep(reach + 0.4, reach, up);
            sdWet = clamp(max(damp * 0.72, soaked), 0.0, 1.0) * bx;
            // The sea smooths the sand, and leaves a line of weed and bits of shell at its highest.
            softSmooth = max(sdWet, smoothstep(line + 0.5, line - 0.5, up)) * bx;
            float wrack = smoothstep(0.9, 0.0, abs(up - line - 0.5)) * smoothstep(0.35, 0.65, facNoise(vec2(w.x * 0.16, 21.0)));
            float weed = smoothstep(0.55, 0.68, facNoise(w.xz * vec2(7.0, 15.0)) * 0.6 + facNoise(w.xz * 23.0) * 0.4);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.085, 0.05), wrack * weed * 0.8 * bx);
            diffuseColor.rgb *= mix(1.0, 0.5, sdWet);
            // Caustics on the sea floor, fading with depth.
            float depth = max(-up, 0.0) * uBeach.w;
            // Water soaks up red light first: submerged sand turns darker and bluer with depth.
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.62, 0.68), smoothstep(0.0, 1.6, depth) * bx);
            if (up < 0.0 && uCaustic > 0.0) {
              vec2 p = w.xz * 0.9;
              float c1 = facNoise(p + vec2(uSeaTime * 0.35, uSeaTime * 0.21));
              float c2 = facNoise(p * 1.31 - vec2(uSeaTime * 0.27, uSeaTime * 0.38) + 5.0);
              float c = pow(1.0 - abs(c1 - c2), 9.0);
              float foot = max(length(dFdx(w.xz)), length(dFdy(w.xz)));
              c *= (1.0 - smoothstep(0.08, 0.35, foot)) * smoothstep(0.0, 0.25, depth) * exp(-depth * 0.55);
              diffuseColor.rgb *= 1.0 + c * 1.6 * uCaustic * bx;
            }
          }
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.32, sdWet);`,
      );
  });
}
