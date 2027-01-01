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
import { BIND_ARM, BIND_LEG, HEAD_Y, SHOULDER } from './humans.ts';
import { FACE_BONES } from './faces.ts';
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
float chH = 0.0;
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
  float jawEyes = vChB0.x, lipsFull = vChB1.x, mouthWide = vChB1.y, age = vChB2.x * 0.5 + 0.5;
  int trim = int((vChB2.y + 1.0) * 31.5 + 0.5);
  float blink = clamp(vChM.x, 0.0, 1.0), smile = vChM.y, part = clamp(vChM.z, 0.0, 1.0);
  float close = 1.0 - smoothstep(0.0012, 0.0035, foot);
  float shadow = man * front * smoothstep(0.03, 0.008, y + 0.12 * az) * smoothstep(-0.075, -0.045, y);
  skin = mix(skin, skin * vec3(0.8, 0.79, 0.8), shadow * (trim == 1 ? 1.0 : 0.45) * (1.0 - 0.5 * age));
  if (trim == 1) skin = mix(skin, hair * 0.7 + base * 0.12, shadow * 0.42 * mix(0.5, smoothstep(0.42, 0.7, chNoise(p * 1500.0)), close));
  if (trim == 6) skin *= 1.0 - vec3(0.2, 0.32, 0.36) * front * smoothstep(0.62, 0.74, chNoise(p * 330.0 + 5.0)) * close * smoothstep(0.02, 0.034, y) * smoothstep(0.078, 0.06, y) * smoothstep(0.066, 0.045, az);
  // Years: a warmer, less even skin.
  skin *= mix(vec3(1.0), vec3(0.97, 0.92, 0.89) * (0.94 + 0.12 * chNoise(p * 130.0)), age * front);

  if (front > 0.0) {
    // ---- Eyes ----
    float big = 1.1 + 0.1 * kid + 0.05 * fem + 0.09 * jawEyes;
    float u = (az - 0.0315) / (0.0148 * big);
    float v = y - 0.0755 - (0.0011 + 0.0011 * vChB0.y) * u;
    float arch = max(0.0, 1.0 - u * u);
    float up = 0.0062 * big * pow(arch, 0.75) * (1.0 - 0.12 * u), lo = -0.0045 * big * arch * (1.0 - 0.45 * max(0.0, smile));
    float rest = up;
    up = mix(up * (1.0 - 0.14 * age), lo + 0.0002, blink);
    float open = min(up - v, v - lo);
    // The socket falls into a little shade, and the upper lid folds.
    vec2 so = vec2(u * 0.72, (v - 0.003) / 0.0125);
    skin *= mix(vec3(1.0), vec3(0.84, 0.77, 0.75), front * exp(-dot(so, so) * 1.4));
    float inEye = smoothstep(1.25, 0.95, abs(u));
    skin *= 1.0 - 0.3 * inEye * smoothstep(0.0011 + aa, 0.0, abs(v - rest - 0.0034 - 0.001 * arch));
    // Lids stand proud of the eye, with a crease above.
    chH += inEye * (0.0011 * smoothstep(0.0032, 0.0, v - up) * step(up, v) + 0.0008 * smoothstep(0.003, 0.0, lo - v) * step(v, lo) - 0.0007 * smoothstep(0.0014, 0.0, abs(v - rest - 0.0034 - 0.001 * arch)));
    float bag = exp(-pow((v + 0.0125 * big) / 0.0022, 2.0) - pow(u * 0.95, 4.0));
    skin *= 1.0 - 0.17 * age * bag;
    chH -= 0.0008 * age * bag;
    skin *= 1.0 - 0.14 * inEye * smoothstep(0.0014 + aa, 0.0, abs(v - lo + 0.0008));
    float eye = smoothstep(-aa, aa, open) * step(abs(u), 1.0);
    float sg = p.z < 0.0 ? -1.0 : 1.0;
    vec2 look = vec2(-vChG.x * 0.0046, vChG.y * 0.0026);
    vec2 e = vec2(p.z - sg * 0.0313 - look.x, v - 0.0008 - look.y);
    float r = length(e), R = 0.0062 * big;
    vec3 ball = vec3(0.68, 0.63, 0.59) * (1.0 - 0.25 * u * u);
    ball = mix(ball, vec3(0.5, 0.2, 0.17), smoothstep(-0.8, -1.0, u) * 0.6);
    vec3 ring = chIris[iris] * (0.75 + 0.7 * smoothstep(0.0, R, r) * smoothstep(0.003, -0.003, e.y));
    ring *= mix(1.0, 0.35, smoothstep(R * 0.74, R, r));
    ball = mix(ball, ring, smoothstep(aa, -aa, r - R));
    ball = mix(ball, vec3(0.004), smoothstep(aa, -aa, r - R * 0.42));
    ball *= mix(0.42, 1.0, smoothstep(0.0, 0.0032, up - v));
    vec2 gl = vec2(p.z - sg * 0.0313 - look.x * 0.7 - 0.0018, v - 0.0028 - look.y * 0.7);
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
    float by = 0.0995 + 0.0034 * smoothstep(0.0, 0.6, t) - 0.0062 * smoothstep(0.55, 1.05, t) + 0.0012 * fem
      + 0.0032 * vChG.z - 0.0012 * max(0.0, -smile) * smoothstep(0.6, 0.0, t) * 2.0 + 0.0016 * vChB0.y * t;
    float th = mix(0.0031, 0.0013, smoothstep(0.3, 1.0, t)) * (0.78 + 0.42 * man - 0.12 * kid) * (1.0 + 0.32 * vChA2.y);
    float strokes = chNoise(vec3(az * 700.0 - y * 420.0, y * 160.0, 3.0));
    strokes = mix(0.62, strokes, 1.0 - smoothstep(0.0006, 0.002, foot));
    float brow = smoothstep(th + 0.0009 + aa, th * 0.35, abs(y - by)) * smoothstep(-0.05, 0.1, t) * smoothstep(1.05, 0.9, t);
    skin = mix(skin, hair * 0.55 + base * 0.04, brow * smoothstep(0.1, 0.62, strokes + 0.25) * (0.72 + 0.12 * man));

    // ---- Mouth ----
    // Lines first: from the nose to the corners of the mouth, beside the eyes, across the forehead.
    {
      vec2 q0 = vec2(0.0165, 0.041), q1 = vec2(0.031 + 0.002 * max(0.0, smile), -0.002), q = vec2(az, y);
      float k = clamp(dot(q - q0, q1 - q0) / dot(q1 - q0, q1 - q0), 0.0, 1.0);
      float fold = smoothstep(0.0062, 0.0, length(q - mix(q0, q1, k) - vec2(0.003 * k * (1.0 - k) * 4.0, 0.0)));
      float deep = clamp(age * 0.8 + 0.35 * max(0.0, smile) - 0.12 - 0.25 * kid, 0.0, 1.0);
      skin *= 1.0 - 0.2 * fold * deep;
      chH -= 0.0011 * fold * deep;
      float fine = close * age * age;
      float brow3 = smoothstep(0.2, 1.0, sin(y * 640.0 + az * 14.0 + chNoise(vec3(p.z * 40.0, 0.0, 1.0)) * 1.6)) * smoothstep(0.112, 0.12, y) * smoothstep(0.148, 0.138, y) * smoothstep(0.048, 0.03, az);
      vec2 cr = vec2(az - 0.05, y - 0.0755);
      float crow = smoothstep(0.6, 1.0, sin(atan(cr.y, max(cr.x, 0.0005)) * 9.0)) * smoothstep(0.0, 0.003, cr.x) * smoothstep(0.0125, 0.005, length(cr));
      float lines = brow3 * (fine + 0.6 * max(0.0, vChG.z) * close * (1.0 - kid)) + crow * (fine + 0.35 * max(0.0, smile) * close * age);
      skin *= 1.0 - 0.13 * lines;
      chH -= 0.00045 * lines;
    }
    float w = az / ((0.0225 + 0.0012 * man - 0.003 * kid) * (1.0 + 0.1 * mouthWide + 0.13 * smile));
    float a2 = max(0.0, 1.0 - w * w);
    float m = y - 0.0002 - (0.0022 + 0.0052 * smile) * w * w + 0.0014 * smile;
    float full = 1.0 + 0.32 * lipsFull;
    float top = (0.0044 + 0.0012 * fem) * full * a2 - 0.0011 * exp(-az * az / 0.000012), bot = -(0.0058 + 0.0014 * fem) * full * pow(a2, 0.8) - 0.002 * part * a2;
    float lips = smoothstep(-0.0009 - aa, 0.0007 + aa, min(top - m, m - bot)) * step(w, 1.0);
    vec3 lipCol = base * mix(vec3(0.88, 0.62, 0.58), vec3(0.84, 0.47, 0.45), fem);
    if (trim == 5) lipCol = mix(lipCol, vec3(0.42, 0.05, 0.07), 0.62);
    chH += 0.0013 * lips * smoothstep(0.0, 0.0022, min(top - m, m - bot));
    lipCol *= m > 0.0 ? 0.86 : 1.0 + 0.1 * smoothstep(-0.001, -0.004, m);
    skin = mix(skin, lipCol, lips * (trim == 5 ? 0.92 : 0.62 + 0.2 * fem));
    rough = mix(rough, 0.4, lips);
    skin *= 1.0 - 0.6 * smoothstep(0.0007 + aa, 0.0, abs(m)) * smoothstep(1.08, 0.85, w);
    // Parted lips: teeth above, dark below.
    float gap = 0.0042 * part * a2, inside = smoothstep(-aa, aa, min(-m, m + gap)) * step(w, 1.0) * step(0.02, part);
    vec3 within = mix(vec3(0.07, 0.016, 0.016), vec3(0.62, 0.58, 0.52), smoothstep(-0.0021 - aa, -0.0019 + aa, m) * smoothstep(0.95, 0.75, w));
    skin = mix(skin, within, inside);
    chH -= 0.0012 * inside;
    // A beard grows round the mouth, not over it.
    if (trim >= 2 && trim <= 4) {
      float grain = mix(0.55, chNoise(vec3(p.z * 520.0, y * 110.0, p.x * 520.0)), close), ragged = (grain - 0.5) * 0.006;
      float tash = smoothstep(0.004, 0.009, m + ragged + 0.004 * (1.0 - a2)) * smoothstep(0.0285, 0.023, y + 0.28 * az + ragged) * smoothstep(0.034, 0.027, az + ragged);
      float chin = smoothstep(-0.003, -0.008, m + ragged) * smoothstep(-0.07, -0.05, y) * smoothstep(1.12, 0.86, length(vec2(az / 0.031, (y + 0.017) / 0.036)) + ragged * 14.0);
      float side = smoothstep(0.012, 0.024, az + ragged) * smoothstep(0.0, -0.006, m - 0.6 * max(0.0, az - 0.022)) * smoothstep(0.01 + 0.55 * max(0.0, az - 0.03), 0.002 + 0.55 * max(0.0, az - 0.03), y + ragged) * smoothstep(-0.075, -0.055, y);
      float grown = trim == 2 ? tash : trim == 3 ? max(tash, chin) : max(max(tash, max(chin, smoothstep(-0.018, -0.026, y) * smoothstep(-0.085, -0.06, y))), side);
      grown *= front * (1.0 - lips);
      skin = mix(skin, hair * (0.55 + 0.6 * grain), grown * 0.93);
      rough = mix(rough, 0.75, grown);
      scatter *= 1.0 - grown;
      chH += grown * (0.0012 + 0.0012 * grain);
    }
    // Shade under the lower lip, and the nostrils.
    vec2 ul = vec2(az / 0.014, (m + 0.0105) / 0.0032);
    skin *= 1.0 - 0.13 * exp(-dot(ul, ul));
    vec2 ns = vec2((az - 0.0068) / 0.003, (y - 0.0362) / 0.0017);
    skin *= 1.0 - 0.32 * exp(-dot(ns, ns)) * smoothstep(0.08, 0.09, p.x);
  }

  // The rest of a full beard, back along the jaw and up in front of the ear.
  if (trim == 4 && p.x < 0.05) {
    float grain = mix(0.55, chNoise(vec3(p.z * 520.0, y * 110.0, p.x * 520.0)), close), ragged = (grain - 0.5) * 0.006;
    float line = 0.002 + 0.55 * max(0.0, az - 0.03);
    float side = smoothstep(line + 0.008, line, y + ragged) * smoothstep(-0.08, -0.06, y + 0.5 * min(0.0, p.x));
    // In front of the ear: narrow under the hair, widening down to the jaw.
    float burn = 0.025 + 0.03 * smoothstep(0.075, -0.005, y);
    side = max(side, smoothstep(burn + 0.006, burn - 0.006, p.x + ragged * 1.6) * smoothstep(0.125, 0.09, y)) * smoothstep(-0.02, -0.01, p.x + ragged) * smoothstep(-0.08, -0.06, y);
    side *= mix(smoothstep(-0.056, -0.044, y), 1.0, front);
    skin = mix(skin, hair * (0.55 + 0.6 * grain), side * (1.0 - 0.07 / (1.0 - 0.93 * front))); // only what the front has not covered: two coats would be darker
    rough = mix(rough, 0.75, side);
    scatter *= 1.0 - side;
    // As thick as the front of it, so no step shows where they meet.
    chH += side * (1.0 - front) * (0.0012 + 0.0012 * grain);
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

/**
  Prints and seams on clothes, drawn in the body's own coordinates as it was built: standing, the
  arms held out. `vChF` is packPrint() of wardrobe.ts; the numbers are its PRINTS.
*/
const PRINT = /* glsl */ `
/** How much of a band \`w\` of every 1 covers x, \`f\` being a pixel's width in x. */
float chBand(float x, float w, float f) { return mix(smoothstep(0.5 - w * 0.5 - f, 0.5 - w * 0.5 + f, 0.5 - abs(fract(x) - 0.5)), w, smoothstep(0.35, 0.9, f)); }
/** A thin line at 0. */
float chLine(float x, float w, float f) { return smoothstep(w + f, w - f * 0.3, abs(x)) * smoothstep(3.0, 1.0, f / w); }
void chPrint(vec3 p, float foot, inout vec3 col, inout float rough) {
  float code = floor(vChF - 0.5), rgb = floor(code / 32.0);
  int kind = int(code - rgb * 32.0 + 0.5);
  vec3 two = pow(vec3(floor(rgb / 1024.0), mod(floor(rgb / 32.0), 32.0), mod(rgb, 32.0)) / 31.0, vec3(2.2));
  float az = abs(p.z), f = foot * 0.75 + 0.0004, near = 1.0 - smoothstep(0.0025, 0.006, foot);
  if (kind >= 20) {
    // Down the leg and out from its middle.
    float dy = p.y - 0.9, dz = az - 0.09, down = -dy * ${Math.cos(BIND_LEG).toFixed(5)} + dz * ${Math.sin(BIND_LEG).toFixed(5)}, out1 = dy * ${Math.sin(BIND_LEG).toFixed(5)} + dz * ${Math.cos(BIND_LEG).toFixed(5)};
    if (kind == 20) {
      float worn = exp(-pow((down - 0.2) / 0.16, 2.0)) * smoothstep(0.0, 0.06, p.x) + 0.6 * exp(-pow((down - 0.46) / 0.07, 2.0)) * smoothstep(0.0, 0.05, p.x) + 0.45 * smoothstep(-0.05, -0.11, p.x) * smoothstep(0.2, 0.02, down);
      float twill = mix(0.5, chNoise(vec3((p.x + p.z) * 260.0 + p.y * 300.0, p.y * 90.0, p.x * 90.0)), near);
      col *= 0.8 + 0.3 * twill + 0.22 * (chNoise(p * vec3(30.0, 12.0, 30.0)) - 0.5);
      col = mix(col, col * 1.35 + 0.035, clamp(worn, 0.0, 1.0));
      // Seams down the outside and inside, pockets and the hem.
      float seam = chLine(p.x, 0.0022, f) * step(0.02, abs(out1));
      float pocket = chLine(length(vec2(p.x - 0.075, (down + 0.03) * 1.1)) - 0.062, 0.0016, f) * step(0.0, out1) * smoothstep(0.0, 0.02, p.x) * step(-0.02, down);
      float hem = chLine(down - 0.805, 0.0016, f);
      col *= 1.0 - 0.45 * seam;
      col = mix(col, vec3(0.42, 0.24, 0.08), 0.45 * near * max(pocket, hem));
    } else if (kind == 21) {
      float side = smoothstep(0.02, 0.03, out1);
      col = mix(col, two, side * (chLine(p.x - 0.013, 0.006, f) + chLine(p.x + 0.013, 0.006, f)));
    } else if (kind == 22) {
      col *= 1.0 - 0.28 * chLine(p.x, 0.0018, f) * step(0.02, abs(out1));
      col *= 1.0 - 0.3 * near * chLine(p.x - 0.055 + down * 0.35, 0.0016, f) * step(0.03, out1) * step(0.0, down) * step(down, 0.13);
      col *= 1.0 + 0.07 * chLine(out1, 0.006, f) * smoothstep(0.02, 0.05, p.x) * smoothstep(0.1, 0.25, down);
    } else {
      float around = atan(p.z, p.x);
      col *= 0.9 + 0.16 * sin(around * 26.0 + sin(p.y * 7.0)) * smoothstep(0.84, 0.6, p.y) * (1.0 - smoothstep(0.006, 0.016, foot)) + 0.05;
    }
    return;
  }
  // On a sleeve, measured along the arm; on the body round it.
  float dy = p.y - 1.5, dz = az - ${SHOULDER.toFixed(3)}, down = -dy * ${Math.cos(BIND_ARM).toFixed(5)} + dz * ${Math.sin(BIND_ARM).toFixed(5)}, out1 = dy * ${Math.sin(BIND_ARM).toFixed(5)} + dz * ${Math.cos(BIND_ARM).toFixed(5)};
  float hole = az - 0.158 - max(0.0, 1.33 - p.y) * 0.35;
  bool arm = hole > 0.0 && p.y > 0.95;
  float u = arm ? atan(out1, p.x) * 0.05 : atan(p.z, p.x) * 0.135, v = arm ? 1.49 - down : min(p.y, 1.49), front = arm ? 0.0 : smoothstep(0.0, 0.03, p.x);
  if (kind != 9) col *= 1.0 - 0.16 * near * chLine(hole, 0.0022, f);
  if (kind == 1) col = mix(col, two, chBand(v / 0.036, 0.36, f / 0.036) * step(v, 1.505));
  else if (kind == 2) col = mix(col, two, chBand(v / 0.13 + 0.2, 0.5, f / 0.13));
  else if (kind == 3) col = mix(col, two, 0.5 * chBand(u / 0.0257, 0.5, f / 0.0257) + 0.5 * chBand(v / 0.026, 0.5, f / 0.026));
  else if (kind == 4 || kind == 12) {
    if (kind == 4) col = mix(col, two, 0.6 * chBand(u / 0.01696, 0.2, f / 0.01696));
    else {
      float a = chBand(u / 0.08482, 0.42, f / 0.085), b = chBand(v / 0.085, 0.42, f / 0.085);
      col = mix(col, two, 0.42 * a + 0.42 * b);
      col = mix(col, vec3(0.75), 0.4 * max(chBand(u / 0.08482 + 0.5, 0.05, f / 0.085), chBand(v / 0.085 + 0.5, 0.05, f / 0.085)));
    }
    // Buttoned down the front.
    col *= 1.0 - 0.3 * front * near * chLine(p.z - 0.014, 0.0015, f);
    float b = abs(fract(p.y / 0.083) - 0.5) * 0.083;
    col = mix(col, vec3(0.8, 0.78, 0.72), front * near * smoothstep(0.0062, 0.0045, length(vec2(p.z, b))));
  } else if (kind == 5 || kind == 13) {
    float size = kind == 5 ? 0.04712 : 0.0303, wide = arm ? 1.0 : clamp(length(p.xz) / 0.135, 0.8, 1.7);
    vec2 q = vec2(u, v) / size, cell = floor(q);
    // The print goes round the body a whole number of times, so the back shows no seam.
    q = (fract(q) - 0.5) * vec2(wide, 1.0);
    cell.x = mod(cell.x, kind == 5 ? 18.0 : 28.0);
    float h = chHash(vec3(cell, 3.0)), g = chHash(vec3(cell, 8.0));
    if (kind == 5) {
      q -= (vec2(h, g) - 0.5) * 0.35;
      float r = length(q), a = atan(q.y, q.x) + h * 6.0, petal = 0.25 + 0.09 * cos(a * 5.0);
      float mark = smoothstep(petal + f / size, petal - f / size, r);
      vec3 flower = mix(two, mix(vec3(0.75, 0.2, 0.16), vec3(0.8, 0.52, 0.12), step(0.5, g)), step(0.6, h) * 0.8);
      col = mix(col, mix(flower, vec3(0.78, 0.6, 0.15), smoothstep(0.1, 0.07, r)), mix(mark, 0.24, smoothstep(0.4, 0.9, f / size)));
    } else col = mix(col, two, mix(smoothstep(0.24 + f / size, 0.24 - f / size, length(q)), 0.18, smoothstep(0.4, 0.9, f / size)));
  } else if (kind == 6) {
    // A sun going down behind the sea.
    vec2 q = vec2(p.z, p.y - 1.345);
    float disc = smoothstep(0.066 + f, 0.066 - f, length(q)), cut = q.y < 0.0 ? chBand(q.y / 0.021, 0.5 + q.y * 4.0, f / 0.021) : 1.0;
    col = mix(col, mix(two, vec3(0.72, 0.2, 0.08), smoothstep(0.05, -0.06, q.y) * 0.7), front * disc * cut);
  } else if (kind == 7) {
    // Two lines of blocks: lettering nobody can read.
    vec2 q = vec2(p.z + 0.075, p.y - 1.37);
    float line = step(0.0, q.y) + 1.0, w = line > 1.5 ? 0.15 : 0.1;
    float bar = smoothstep(0.014 + f, 0.014 - f, abs(abs(q.y) - 0.019)) * step(0.0, q.x) * step(q.x, w) * step(0.26, abs(fract(q.x / 0.019 + chHash(vec3(floor(q.x / 0.038), line, 1.0))) - 0.5) + 0.24 * step(0.5, chHash(vec3(floor(q.x / 0.019), line, 5.0))));
    col = mix(col, two, front * bar);
  } else if (kind == 8) col = mix(col, two, smoothstep(0.034 + f, 0.034 - f, abs(v - 1.345)) + chLine(v - 1.29, 0.006, f));
  else if (kind == 9) {
    // Worn open over something else.
    float gap = 0.03 + 0.05 * smoothstep(1.5, 1.0, p.y) + 0.004 * sin(p.y * 24.0), in1 = front * smoothstep(gap + f, gap - f, az);
    col *= 1.0 - 0.45 * front * chLine(az - gap, 0.0035, f);
    col = mix(col, two * (0.78 + 0.22 * smoothstep(gap, gap * 0.5, az)), in1);
  } else if (kind == 10) {
    col = mix(col, vec3(0.5, 0.5, 0.52), 0.8 * front * chLine(p.z, 0.0028, f));
    col *= 1.0 - 0.35 * front * near * chLine(az - 0.11 + (p.y - 1.0) * 0.45, 0.002, f) * step(0.96, p.y) * step(p.y, 1.1);
    col = mix(col, two, 0.9 * front * near * chLine(az - 0.026 - (1.5 - p.y) * 0.05, 0.0022, f) * step(1.33, p.y) * step(p.y, 1.53));
  } else if (kind == 11) col = mix(col, two, smoothstep(-f, f, hole + 0.09 * smoothstep(1.3, 1.55, p.y)) * step(0.95, p.y));
}
`;

/** The person's own face (faces.ts), the same at every vertex. */
const FACE_VARYINGS = /* glsl */ `
flat varying vec2 vChA0; flat varying vec2 vChA1; flat varying vec2 vChA2;
flat varying vec2 vChB0; flat varying vec2 vChB1; flat varying vec2 vChB2;
flat varying vec3 vChM; flat varying vec3 vChG;
`;

/** Bends the shared head into someone's own: jaw, length, cheeks, nose, brow, and the jaw dropping. */
const WARP = /* glsl */ `
vec2 chPair(float v) { float n = floor(v * 1024.0 + 0.5), b = floor(n / 64.0); return vec2(n - b * 64.0, b) / 31.5 - 1.0; }
vec3 chWarp(vec3 p) {
  float s = p.z < 0.0 ? -1.0 : 1.0, az = abs(p.z);
  vec3 d = vec3(0.0);
  float low = smoothstep(0.055, -0.005, p.y) * smoothstep(-0.085, -0.05, p.y) * smoothstep(-0.035, 0.02, p.x);
  d.z += p.z * 0.13 * vChA0.x * low;
  d.y -= 0.0075 * vChA0.y * low * smoothstep(0.03, -0.02, p.y) + 0.0085 * vChM.z * low * smoothstep(0.002, -0.014, p.y);
  vec3 c = (vec3(p.x, p.y, az) - vec3(0.045, 0.02, 0.045)) / vec3(0.035, 0.03, 0.026);
  float cheek = exp(-dot(c, c));
  d += vec3(0.002, 0.0, s * 0.0062) * vChA1.x * cheek;
  c = (vec3(p.x, p.y, az) - vec3(0.075, 0.036, 0.038)) / vec3(0.03, 0.017, 0.017);
  d += vec3(0.0024, 0.0022, s * 0.0018) * max(0.0, vChM.y) * exp(-dot(c, c));
  float fore = smoothstep(0.065, 0.095, p.x), ny = (p.y - 0.047) / 0.021, nz = az / 0.017;
  float nose = exp(-ny * ny - nz * nz) * fore;
  d += vec3(0.0075 * vChA1.y, -0.003 * vChA1.y, p.z * 0.34 * vChA2.x) * nose;
  ny = (p.y - 0.07) / 0.012; nz = az / 0.012;
  d.x += 0.0032 * vChA1.y * exp(-ny * ny - nz * nz) * smoothstep(0.05, 0.08, p.x);
  ny = (p.y - 0.101) / 0.011; nz = (az - 0.028) / 0.024;
  d.x += (0.0026 * vChA2.y + 0.0008) * exp(-ny * ny - nz * nz) * smoothstep(0.03, 0.06, p.x);
  // A full beard (trim 4, as in chFace) fills the hollow between the jaw and the chin.
  if (abs((vChB2.y + 1.0) * 31.5 - 4.0) < 0.5) {
    nz = (p.x - 0.038) / 0.017;
    d.z += s * 0.0065 * exp(-nz * nz) * smoothstep(0.022, -0.006, p.y) * smoothstep(-0.062, -0.04, p.y) * smoothstep(0.012, 0.03, az);
  }
  // Eyes sit back a little under the brow.
  ny = (p.y - 0.077) / 0.011; nz = (az - 0.031) / 0.015;
  d.x -= 0.0022 * exp(-ny * ny - nz * nz) * smoothstep(0.03, 0.06, p.x);
  return d;
}
`;
const WARP_USE = /* glsl */ `
vec3 chMoved = vec3(0.0);
vChA0 = vChA1 = vChA2 = vChB0 = vChB1 = vChB2 = vec2(0.0);
vChM = vChG = vec3(0.0);
#ifdef USE_SKINNING
if (uv.y > 0.5 && uv.x < 1.5 && position.y > ${(HEAD_Y - 0.11).toFixed(4)}) {
  // How far each spare bone has moved from the head joint, in the head's own space.
  mat4 chB = getBoneMatrix(2.0);
  mat3 chInv = inverse(mat3(chB));
  vec4 chO = vec4(0.0, 0.0, 0.0, 1.0);
  vec3 a = chInv * (getBoneMatrix(${FACE_BONES.shapeA}.0) * chO - chB * chO).xyz, b = chInv * (getBoneMatrix(${FACE_BONES.shapeB}.0) * chO - chB * chO).xyz;
  vChM = chInv * (getBoneMatrix(${FACE_BONES.mood}.0) * chO - chB * chO).xyz;
  vChG = chInv * (getBoneMatrix(${FACE_BONES.gaze}.0) * chO - chB * chO).xyz;
  vChA0 = chPair(a.x); vChA1 = chPair(a.y); vChA2 = chPair(a.z);
  vChB0 = chPair(b.x); vChB1 = chPair(b.y); vChB2 = chPair(b.z);
  vec3 p = position - vec3(0.0, ${HEAD_Y}, 0.0);
  chMoved = chWarp(p);
  if (p.x > -0.04 && p.y < 0.13) {
    vec3 t = normalize(cross(objectNormal, abs(objectNormal.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), u = cross(objectNormal, t);
    vec3 q = t * 0.004 + chWarp(p + t * 0.004) - chMoved, r = u * 0.004 + chWarp(p + u * 0.004) - chMoved;
    objectNormal = normalize(cross(q, r));
  }
}
#endif
`;
/** Lids, lips and lines catch the light: the height chFace() wrote, as a change of normal. */
const RELIEF = /* glsl */ `
if (vChS < 1.5 && vChF > 0.5) {
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
  float size = max(length(q0), length(q1));
  vec2 dh = clamp(vec2(dFdx(chH), dFdy(chH)), -0.4 * size, 0.4 * size) * (1.0 - smoothstep(0.00045, 0.0012, size));
  vec3 r0 = cross(q1, normal), r1 = cross(normal, q0);
  float det = dot(q0, r0);
  normal = normalize(abs(det) * normal - sign(det) * (dh.x * r0 + dh.y * r1));
}
`;

/** From where the hair grows out (the crown, or the tie) to a point, as GLSL. */
const HAIR_FROM = (p: string, face: string) => `${p} - vec3(0.0, ${HEAD_Y}, 0.0) - (${face} > 1.5 ? vec3(-0.115, 0.125, 0.0) : vec3(-0.02, 0.2, -0.004))`;

/** Patch the shared character material (vertex-colored) to shade by surface. */
export function patchCharacter(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying float vChS;\nflat varying float vChF;\nvarying vec3 vChP;\nvarying vec3 vChRun;\n${FACE_VARYINGS}\n${WARP}`)
      .replace('#include <skinbase_vertex>', `#include <skinbase_vertex>\n${WARP_USE}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += chMoved;\nvChS = uv.x;\nvChF = uv.y;\nvChP = position;
      // The way hair runs here, on screen: worked out per vertex, since per pixel it shows every triangle.
      vChRun = ${HAIR_FROM('position', 'uv.y')};
      #ifdef USE_SKINNING
      vChRun = mat3(skinMatrix) * vChRun;
      #endif
      #ifdef USE_INSTANCING
      vChRun = mat3(instanceMatrix) * vChRun;
      #endif
      vChRun = normalMatrix * vChRun;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vChS;\nflat varying float vChF;\nvarying vec3 vChP;\nvarying vec3 vChRun;\n${FACE_VARYINGS}\n${NOISE}${FACE}${PRINT}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${RELIEF}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        int chS = int(vChS + 0.5);
        float chRough = roughness;
        float chSheen = 0.0;
        vec3 chSheenCol = vec3(0.0);
        // Hair runs out from the crown, or back to the tie: how far along it this is.
        vec3 chHp = ${HAIR_FROM('vChP', 'vChF')};
        float chAlong = length(chHp), chShift = 0.0;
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
            // Cloth: a print, faint folds and weave, matte, a soft sheen at grazing angles.
            if (vChF > 0.5) chPrint(p, foot, diffuseColor.rgb, chRough);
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
              vec3 along = vChRun - normal * dot(vChRun, normal);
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
  mat.customProgramCacheKey = () => 'character6';
}
