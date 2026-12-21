/*
  Surfaces for people and Millie (visual roadmap step 5). Character parts are
  plain-colored and merge onto one shared vertex-colored material per joint
  (bake.ts), which used to make skin, clothes and hair the same matte plastic.
  A part's material can now name its surface (`surface()`); the merge keeps one
  draw call per joint and writes the surface into the geometry's uv.x, and this
  shader shades each kind on its own terms:

  - skin: smoother, with warm light scattered back out at the edges.
  - cloth: matte, with a soft sheen at grazing angles and faint folds.
  - hair: strands that break up the highlight.
  - fur: like hair but softer, with a cool sheen so a black coat reads as fur.
  - leather (shoes, collar): a satin shine.
  - eye: glossy, so the eyes catch the light.

  Patterns are keyed off the geometry's own coordinates (each joint's space), so
  they move with the body.
*/
import * as THREE from 'three';

export const SURFACES = { plain: 0, skin: 1, cloth: 2, hair: 3, fur: 4, leather: 5, eye: 6 } as const;
export type Surface = keyof typeof SURFACES;

/** Extra material parameters that tag a part's surface (for `M(color, rough, metal, surface('skin'))`). */
export function surface(s: Surface): Partial<THREE.MeshStandardMaterialParameters> {
  return { userData: { surface: s } } as Partial<THREE.MeshStandardMaterialParameters>;
}

export const surfaceOf = (m: THREE.Material): number => SURFACES[(m.userData?.surface as Surface) ?? 'plain'] ?? 0;

const NOISE = /* glsl */ `
float chHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float chNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(chHash(i), chHash(i + vec3(1, 0, 0)), f.x), mix(chHash(i + vec3(0, 1, 0)), chHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(chHash(i + vec3(0, 0, 1)), chHash(i + vec3(1, 0, 1)), f.x), mix(chHash(i + vec3(0, 1, 1)), chHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;

/** Patch the shared character material (vertex-colored) to shade by surface. */
export function patchCharacter(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vChS;\nvarying vec3 vChP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvChS = uv.x;\nvChP = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vChS;\nvarying vec3 vChP;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        int chS = int(vChS + 0.5);
        float chRough = roughness;
        float chSheen = 0.0;
        vec3 chSheenCol = vec3(0.0);
        float chScatter = 0.0;
        {
          vec3 p = vChP;
          float foot = max(length(dFdx(p)), length(dFdy(p)));
          if (chS == 1) {
            // Skin: faint mottling, smooth sheen, light scattered back out at the edges.
            diffuseColor.rgb *= 0.96 + 0.06 * chNoise(p * 60.0);
            chRough = 0.52;
            chScatter = 1.0;
          } else if (chS == 2) {
            // Cloth: faint folds and weave, matte, a soft sheen at grazing angles.
            float folds = chNoise(p * vec3(9.0, 22.0, 9.0));
            float weave = mix(0.5, chNoise(p * 420.0), 1.0 - smoothstep(0.0015, 0.004, foot));
            diffuseColor.rgb *= 0.9 + 0.12 * folds + 0.05 * (weave - 0.5);
            chRough = 0.9;
            chSheen = 0.5;
            chSheenCol = diffuseColor.rgb * 0.8 + 0.1;
          } else if (chS == 3 || chS == 4) {
            // Hair and fur: strands along the body, breaking up the highlight.
            float fine = 1.0 - smoothstep(0.002, 0.006, foot);
            float strand = chNoise(p * vec3(140.0, 14.0, 140.0)) * fine + 0.5 * (1.0 - fine);
            float clump = chNoise(p * 26.0);
            diffuseColor.rgb *= 0.78 + 0.3 * strand + 0.12 * (clump - 0.5);
            chRough = mix(chS == 3 ? 0.36 : 0.62, 0.85, strand * 0.7);
            chSheen = chS == 4 ? 0.4 : 0.3;
            chSheenCol = chS == 4 ? vec3(0.1, 0.11, 0.14) + diffuseColor.rgb * 0.5 : diffuseColor.rgb * 0.7 + 0.08;
          } else if (chS == 5) {
            chRough = 0.42;
          } else if (chS == 6) {
            chRough = 0.06;
          }
        }`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = chRough;')
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          float nv = clamp(dot(normal, geometryViewDir), 0.0, 1.0);
          vec3 ambient = irradiance;
          #if defined( USE_ENVMAP ) && defined( STANDARD )
          ambient += iblIrradiance;
          #endif
          // Cloth and fur: light caught by fibers at grazing angles.
          reflectedLight.indirectDiffuse += chSheenCol * chSheen * pow(1.0 - nv, 3.0) * ambient * 0.6;
          // Skin: warm light bleeding through thin edges (ears, nose, fingers).
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.42, 0.3) * chScatter * pow(1.0 - nv, 2.0) * ambient * 0.35;
          #if NUM_DIR_LIGHTS > 0
          {
            float wrap = max(0.0, (dot(normal, directionalLights[0].direction) + 0.35) / 1.35) - max(0.0, dot(normal, directionalLights[0].direction));
            reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.36, 0.25) * directionalLights[0].color * wrap * chScatter * 0.45;
          }
          #endif
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'character1';
}
