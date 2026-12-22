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

import { SURFACES } from './surfaces.ts';
import { HEAD_Y } from './humans.ts';
export { SURFACES };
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

/**
  A person's face, drawn over the smooth head of humans.ts in its own coordinates (meters from
  the head joint at rest: x forward, y up, z sideways). `vChF` is packFace() of humans.ts.
*/
const FACE = /* glsl */ `
const vec3 chIris[5] = vec3[5](vec3(0.09, 0.036, 0.014), vec3(0.055, 0.022, 0.01), vec3(0.14, 0.07, 0.022), vec3(0.1, 0.12, 0.05), vec3(0.09, 0.15, 0.2));
void chFace(vec3 p, float foot, inout vec3 skin, inout float rough, inout float scatter) {
  float code = floor(vChF - 0.5), kind = mod(code, 30.0), rgb = floor(code / 30.0);
  float bald = mod(kind, 2.0), build = mod(floor(kind / 2.0), 3.0);
  int iris = int(floor(kind / 6.0));
  vec3 hair = pow(vec3(floor(rgb / 4096.0), mod(floor(rgb / 64.0), 64.0), mod(rgb, 64.0)) / 63.0, vec3(2.2));
  float fem = build == 0.0 ? 1.0 : 0.0, kid = build == 2.0 ? 1.0 : 0.0, man = 1.0 - fem - kid;
  float az = abs(p.z), y = p.y, aa = foot * 0.75 + 0.00015;
  vec3 base = skin;
  float front = smoothstep(0.02, 0.045, p.x);

  // Color that lives under the skin: cheeks, nose, and a beard's shadow.
  vec2 ch = (vec2(az, y) - vec2(0.043, 0.036)) / vec2(0.024, 0.019);
  vec2 no = (vec2(az, y) - vec2(0.0, 0.046)) / vec2(0.014, 0.013);
  skin *= mix(vec3(1.0), vec3(1.03, 0.86, 0.83), front * (0.55 * exp(-dot(ch, ch)) + 0.22 * exp(-dot(no, no))));
  float beard = man * front * smoothstep(0.03, 0.008, y + 0.12 * az) * smoothstep(-0.075, -0.045, y);
  skin = mix(skin, skin * vec3(0.8, 0.79, 0.8), beard * 0.7);

  if (front > 0.0) {
    // ---- Eyes ----
    float big = 1.1 + 0.1 * kid + 0.05 * fem;
    float u = (az - 0.0315) / (0.0148 * big);
    float v = y - 0.0755 - 0.0011 * u;
    float arch = max(0.0, 1.0 - u * u);
    float up = 0.0062 * big * pow(arch, 0.75) * (1.0 - 0.12 * u), lo = -0.0045 * big * arch;
    float open = min(up - v, v - lo);
    // The socket falls into a little shade, and the upper lid folds.
    vec2 so = vec2(u * 0.72, (v - 0.003) / 0.0125);
    skin *= mix(vec3(1.0), vec3(0.84, 0.77, 0.75), front * exp(-dot(so, so) * 1.4));
    float inEye = smoothstep(1.25, 0.95, abs(u));
    skin *= 1.0 - 0.3 * inEye * smoothstep(0.0011 + aa, 0.0, abs(v - up - 0.0034 - 0.001 * arch));
    skin *= 1.0 - 0.14 * inEye * smoothstep(0.0014 + aa, 0.0, abs(v - lo + 0.0008));
    float eye = smoothstep(-aa, aa, open) * step(abs(u), 1.0);
    vec2 e = vec2(az - 0.0313, v - 0.0008);
    float r = length(e), R = 0.0062 * big;
    vec3 ball = vec3(0.68, 0.63, 0.59) * (1.0 - 0.25 * u * u);
    ball = mix(ball, vec3(0.5, 0.2, 0.17), smoothstep(-0.8, -1.0, u) * 0.6);
    vec3 ring = chIris[iris] * (0.75 + 0.7 * smoothstep(0.0, R, r) * smoothstep(0.003, -0.003, e.y));
    ring *= mix(1.0, 0.35, smoothstep(R * 0.74, R, r));
    ball = mix(ball, ring, smoothstep(aa, -aa, r - R));
    ball = mix(ball, vec3(0.004), smoothstep(aa, -aa, r - R * 0.42));
    ball *= mix(0.42, 1.0, smoothstep(0.0, 0.0032, up - v));
    vec2 gl = vec2(p.z - sign(p.z) * 0.0313 - 0.0018, v - 0.0028);
    ball += vec3(0.75) * smoothstep(0.0009 + aa, 0.0007 - aa * 0.4, length(gl));
    skin = mix(skin, ball, eye);
    rough = mix(rough, 0.12, eye);
    scatter *= 1.0 - eye;
    // Lashes: a soft dark line that thickens outward.
    float lash = (0.0007 + 0.0007 * fem) * (0.7 + 0.5 * smoothstep(-0.6, 0.9, u));
    float line = smoothstep(lash + aa, lash - aa, abs(v - up - lash * 0.5)) * smoothstep(1.1, 0.96, abs(u));
    skin = mix(skin, vec3(0.018, 0.012, 0.01), line * (0.55 + 0.26 * fem));

    // ---- Brows: short strokes that thin out toward the temple ----
    float t = (az - 0.0145) / 0.037;
    float by = 0.0995 + 0.0034 * smoothstep(0.0, 0.6, t) - 0.0062 * smoothstep(0.55, 1.05, t) + 0.0012 * fem;
    float th = mix(0.0031, 0.0013, smoothstep(0.3, 1.0, t)) * (0.78 + 0.42 * man - 0.12 * kid);
    float strokes = chNoise(vec3(az * 700.0 - y * 420.0, y * 160.0, 3.0));
    strokes = mix(0.62, strokes, 1.0 - smoothstep(0.0006, 0.002, foot));
    float brow = smoothstep(th + 0.0009 + aa, th * 0.35, abs(y - by)) * smoothstep(-0.05, 0.1, t) * smoothstep(1.05, 0.9, t);
    skin = mix(skin, hair * 0.55 + base * 0.04, brow * smoothstep(0.1, 0.62, strokes + 0.25) * (0.72 + 0.12 * man));

    // ---- Mouth ----
    float w = az / (0.0225 + 0.0012 * man - 0.003 * kid);
    float a2 = max(0.0, 1.0 - w * w);
    float m = y - 0.0002 - 0.0042 * w * w;
    float top = (0.0044 + 0.0012 * fem) * a2 - 0.0011 * exp(-az * az / 0.000012), bot = -(0.0058 + 0.0014 * fem) * pow(a2, 0.8);
    float lips = smoothstep(-0.0009 - aa, 0.0007 + aa, min(top - m, m - bot)) * step(w, 1.0);
    vec3 lipCol = base * mix(vec3(0.88, 0.62, 0.58), vec3(0.84, 0.47, 0.45), fem);
    lipCol *= m > 0.0 ? 0.86 : 1.0 + 0.1 * smoothstep(-0.001, -0.004, m);
    skin = mix(skin, lipCol, lips * (0.62 + 0.2 * fem));
    rough = mix(rough, 0.4, lips);
    skin *= 1.0 - 0.6 * smoothstep(0.0007 + aa, 0.0, abs(m)) * smoothstep(1.08, 0.85, w);
    // Shade under the lower lip, and the nostrils.
    vec2 ul = vec2(az / 0.014, (m + 0.0105) / 0.0032);
    skin *= 1.0 - 0.13 * exp(-dot(ul, ul));
    vec2 ns = vec2((az - 0.0068) / 0.003, (y - 0.0362) / 0.0017);
    skin *= 1.0 - 0.32 * exp(-dot(ns, ns)) * smoothstep(0.08, 0.09, p.x);
  }

  // ---- Hairline: strands growing out of the skin, just past the edge of the hair itself ----
  if (bald < 0.5) {
    float around = atan(az, p.x + 0.012);
    float edge = 0.169 - 0.07 * smoothstep(0.5, 1.2, around) - 0.11 * smoothstep(1.6, 2.2, around);
    float n = chNoise(vec3(p.z * 420.0, y * 60.0, p.x * 420.0)) * 0.7 + 0.3 * chNoise(p * 90.0);
    float grown = smoothstep(-0.008, 0.003, y - edge + (n - 0.5) * 0.009);
    skin = mix(skin, hair * 0.8, grown * 0.92);
    rough = mix(rough, 0.7, grown);
    scatter *= 1.0 - grown;
  }
}
`;

/** Patch the shared character material (vertex-colored) to shade by surface. */
export function patchCharacter(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vChS;\nflat varying float vChF;\nvarying vec3 vChP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvChS = uv.x;\nvChF = uv.y;\nvChP = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vChS;\nflat varying float vChF;\nvarying vec3 vChP;\n${NOISE}${FACE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        int chS = int(vChS + 0.5);
        float chRough = roughness;
        float chSheen = 0.0;
        vec3 chSheenCol = vec3(0.0);
        // Hair runs out from the crown, or back to the tie: how far along it this is, and how that changes on screen.
        vec3 chHp = vChP - vec3(0.0, ${HEAD_Y}, 0.0) - (vChF > 1.5 ? vec3(-0.115, 0.125, 0.0) : vec3(-0.02, 0.2, -0.004));
        float chAlong = length(chHp), chShift = 0.0;
        vec2 chAlongD = vec2(dFdx(chAlong), dFdy(chAlong));
        float chScatter = 0.0;
        {
          vec3 p = vChP;
          float foot = max(length(dFdx(p)), length(dFdy(p)));
          if (chS == 1) {
            // Skin: faint mottling, smooth sheen, light scattered back out at the edges.
            diffuseColor.rgb *= 0.96 + 0.06 * chNoise(p * 60.0);
            chRough = 0.52;
            chScatter = 1.0;
            if (vChF > 0.5) chFace(p - vec3(0.0, ${HEAD_Y}, 0.0), foot, diffuseColor.rgb, chRough, chScatter);
          } else if (chS == 2) {
            // Cloth: faint folds and weave, matte, a soft sheen at grazing angles.
            float folds = chNoise(p * vec3(9.0, 22.0, 9.0));
            float weave = mix(0.5, chNoise(p * 420.0), 1.0 - smoothstep(0.0015, 0.004, foot));
            diffuseColor.rgb *= 0.9 + 0.12 * folds + 0.05 * (weave - 0.5);
            chRough = 0.9;
            chSheen = 0.5;
            chSheenCol = diffuseColor.rgb * 0.8 + 0.1;
          } else if (chS == 3) {
            // Hair: fine strands with lighter and darker ones among them.
            vec2 dir = normalize(vChF > 1.5 ? chHp.zy : chHp.zx + 1e-5);
            float close = 1.0 - smoothstep(0.0008, 0.003, foot), mid = 1.0 - smoothstep(0.002, 0.008, foot);
            float strand = mix(0.5, chNoise(vec3(dir * 95.0, chAlong * 14.0)), close);
            float ribbon = mix(0.5, chNoise(vec3(dir * 24.0, chAlong * 6.0) + 7.0), mid);
            diffuseColor.rgb *= 0.62 + 0.42 * strand + 0.4 * ribbon;
            chRough = 0.72;
            chShift = (strand - 0.5) * 0.3 + (ribbon - 0.5) * 0.22;
            chSheen = 0.25;
            chSheenCol = diffuseColor.rgb * 0.7 + 0.05;
          } else if (chS == 4) {
            // Fur: strands along the body, breaking up the highlight.
            float fine = 1.0 - smoothstep(0.002, 0.006, foot);
            float strand = chNoise(p * vec3(140.0, 14.0, 140.0)) * fine + 0.5 * (1.0 - fine);
            float clump = chNoise(p * 26.0);
            diffuseColor.rgb *= 0.78 + 0.3 * strand + 0.12 * (clump - 0.5);
            chRough = mix(0.62, 0.85, strand * 0.7);
            chSheen = 0.4;
            chSheenCol = vec3(0.1, 0.11, 0.14) + diffuseColor.rgb * 0.5;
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
            if (chS == 3) {
              // Hair shines in bands across the strands: a pale one, and a wider one in its own color.
              vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
              vec3 r0 = cross(q1, normal), r1 = cross(normal, q0);
              vec3 along = (r0 * chAlongD.x + r1 * chAlongD.y) * sign(dot(q0, r0));
              along /= max(length(along), 1e-9);
              vec3 lit = directionalLights[0].color, half3 = normalize(directionalLights[0].direction + geometryViewDir);
              float a = dot(normalize(along + normal * (chShift - 0.08)), half3), b = dot(normalize(along + normal * (chShift + 0.14)), half3);
              // How much sun gets here, shadows included.
              float sun = min(1.0, dot(reflectedLight.directDiffuse, vec3(PI)) / max(dot(diffuseColor.rgb * lit, vec3(1.0)), 1e-4));
              reflectedLight.directSpecular += lit * sun * (0.045 * pow(max(0.0, 1.0 - a * a), 45.0) + diffuseColor.rgb * 0.32 * pow(max(0.0, 1.0 - b * b), 12.0));
            }
          }
          #endif
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'character3';
}
