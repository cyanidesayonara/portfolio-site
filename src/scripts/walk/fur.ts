/*
  Real fur, in layers. An animal's skin (bodyMesh.ts) is drawn several times
  over, each copy lifted a little farther along the coat, and each copy keeps
  only the pixels where a strand is still that long. Seen together the slices
  read as hair: scruffy edges, light tips over dark roots, a parting where the
  coat lies flat. It is one instanced draw call per animal, and the number of
  copies falls with distance; the shadow pass draws just the skin.

  Per vertex: `color`, `aFur` (length in m, how flat it lies 0..1, how grizzled
  0..1, surface: 0 fur, 1 bare skin or leather, 2 webbing, where
  the length is instead the distance to its rim) and `aComb` (which
  way it lies, unit).
*/
import * as THREE from 'three';

/** Fur copies at each graphics tier, close up. */
export const FUR_LAYERS = 16;
let quality = 1;
/** 0..1: scales how many copies are drawn (lower graphics tiers ask for fewer). */
export function setFurQuality(q: number) { quality = q; }

/** Copies to draw for an animal `d` meters away, on a view `fov` degrees tall. */
export function furLayersAt(d: number, fov: number, q = quality) {
  const near = 1 - Math.min(1, Math.max(0, (d * Math.tan((fov * Math.PI) / 360) - 1.5) / 14));
  return 1 + Math.max(3, Math.round((FUR_LAYERS - 1) * q * (0.25 + 0.75 * near)));
}

/** The skin first, then copies in an order whose every prefix is spread evenly over the coat. */
export function layerOrder(n: number): number[] {
  const out = [0], used = new Set<number>();
  for (let step = n - 1; out.length < n; step = Math.max(1, step >> 1)) {
    for (let i = n - 1; i > 0; i -= step) if (!used.has(i)) { used.add(i); out.push(i / (n - 1)); }
    if (step === 1) break;
  }
  return out;
}

const NOISE = /* glsl */ `
float fuHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float fuNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fuHash(i), fuHash(i + vec3(1, 0, 0)), f.x), mix(fuHash(i + vec3(0, 1, 0)), fuHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(fuHash(i + vec3(0, 0, 1)), fuHash(i + vec3(1, 0, 1)), f.x), mix(fuHash(i + vec3(0, 1, 1)), fuHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;

let shared: THREE.MeshStandardMaterial | null = null;
/** The one material every furred animal shares. */
export function furMaterial() {
  if (shared) return shared;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aLayer; attribute vec4 aFur; attribute vec3 aComb;
        varying vec3 vFuP; varying vec4 vFur; varying float vFuL;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFuP = position; vFur = aFur; vFuL = aLayer;
        transformed += (normal * (1.0 - 0.82 * aFur.y) + aComb * aLayer * (0.35 + 0.75 * aFur.y)) * aFur.x * aLayer;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFuP; varying vec4 vFur; varying float vFuL;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fuRough = 0.72, fuSheen = 0.0;
        float fuKink = 0.0;
        {
          float foot = max(length(dFdx(vFuP)), length(dFdy(vFuP)));
          float len = vFur.x;
          bool bare = vFur.w > 0.5;
          if (vFuL > 0.0 && (bare || len < 0.0015)) discard;
          if (!bare) {
            float fineK = 1.0 - smoothstep(0.0018, 0.0055, foot);
            float tuftK = 1.0 - smoothstep(0.008, 0.022, foot);
            float wiry = smoothstep(0.009, 0.022, len);
            float fine = mix(0.5, fuNoise(vFuP * 380.0), fineK);
            float tuft = mix(0.5, fuNoise(vFuP * mix(190.0, 105.0, wiry)), tuftK);
            float strand = mix(fine * 0.75 + tuft * 0.25, fine * 0.5 + tuft * 0.5, wiry);
            if (vFuL > 0.0 && strand < 0.16 + 0.56 * vFuL) discard;
            float deep = clamp(len / 0.012, 0.0, 1.0);
            diffuseColor.rgb *= mix(1.0, mix(0.42, 1.12, vFuL), deep * 0.85) * (0.8 + 0.4 * strand);
            // Grizzled coats: some strands go pale toward the tip.
            float pale = fuNoise(vFuP * 190.0 + 7.0) * fineK + 0.5 * (1.0 - fineK);
            float g = vFur.z * smoothstep(0.62 - 0.3 * vFur.z, 0.8, pale * 0.7 + tuft * 0.3 + 0.12) * mix(0.35, 1.0, vFuL);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.25, 0.22) + diffuseColor.rgb * 0.5, g);
            fuRough = mix(0.5, 0.82, wiry) + 0.12 * (strand - 0.5);
            fuSheen = mix(0.5, 0.9, wiry);
            fuKink = mix(0.35, 0.95, wiry);
          } else if (vFur.w < 1.5) {
            fuRough = 0.36;
          } else {
            float weave = sin(vFuP.x * 1500.0) * sin(vFuP.y * 1500.0) * (1.0 - smoothstep(0.0008, 0.002, foot));
            diffuseColor.rgb *= 0.96 + 0.08 * weave;
            // Binding along the rim (here vFur.x is the distance to it, negative inside): black webbing on a
            // dog's harness; on a cat's vest (vFur.z 1) a narrow one of its own color, a row of stitches and a strap down the back.
            vec3 cloth = diffuseColor.rgb;
            float seam = smoothstep(0.0008, 0.0, abs(len + 0.0092) - 0.0005) * step(0.0, sin((vFuP.x + vFuP.y) * 900.0)) * (1.0 - smoothstep(0.001, 0.003, foot));
            float webbing = smoothstep(0.0075, 0.0068, abs(vFuP.z)) * step(0.41, vFuP.y);
            vec3 vest = mix(cloth, cloth * 0.5, max(webbing * 0.8, smoothstep(-0.0062, -0.0054, len)));
            vest = mix(vest, cloth * 1.5 + 0.1, seam * 0.6 * (1.0 - webbing));
            diffuseColor.rgb = mix(mix(cloth, vec3(0.009), smoothstep(-0.0095, -0.0085, len)), vest, vFur.z);
            fuRough = 0.8; fuSheen = 0.1;
          }
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = fuRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (fuKink > 0.0) {
          float ft = max(length(dFdx(vFuP)), length(dFdy(vFuP)));
          float k = fuKink * (1.0 - smoothstep(0.004, 0.016, ft));
          vec3 j = vec3(fuNoise(vFuP * 120.0), fuNoise(vFuP * 120.0 + 31.0), fuNoise(vFuP * 120.0 + 67.0)) - 0.5;
          normal = normalize(normal + j * k);
        }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          float nv = clamp(dot(normal, geometryViewDir), 0.0, 1.0);
          vec3 ambient = irradiance;
          #if defined( USE_ENVMAP ) && defined( STANDARD )
          ambient += iblIrradiance;
          #endif
          // Light caught in the coat at its edges, so a black dog reads as fur and not a hole.
          vec3 rim = (vec3(0.045, 0.048, 0.058) + diffuseColor.rgb * 0.45) * fuSheen * pow(1.0 - nv, 2.5);
          reflectedLight.indirectDiffuse += rim * ambient * 0.7;
          #if NUM_DIR_LIGHTS > 0
          {
            float back = max(0.0, dot(-geometryViewDir, directionalLights[0].direction));
            float wrap = clamp(dot(normal, directionalLights[0].direction) * 0.6 + 0.4, 0.0, 1.0);
            reflectedLight.directDiffuse += rim * directionalLights[0].color * wrap * (0.25 + back * back) * 0.5;
          }
          #endif
        }`);
  };
  mat.customProgramCacheKey = () => 'fur1';
  shared = mat;
  return mat;
}

const eye = new THREE.Vector3(), own = new THREE.Vector3();

/** One skinned, furred mesh from a finished geometry with `color`, `aFur` and `aComb`. */
export function furMesh(base: THREE.BufferGeometry, skeleton: THREE.Skeleton, r: number) {
  let geo = base.userData.furred as THREE.InstancedBufferGeometry | undefined;
  if (!geo) {
    geo = new THREE.InstancedBufferGeometry();
    for (const [k, a] of Object.entries(base.attributes)) geo.setAttribute(k, a as THREE.BufferAttribute);
    geo.setIndex(base.index);
    geo.setAttribute('aLayer', new THREE.InstancedBufferAttribute(new Float32Array(layerOrder(FUR_LAYERS)), 1));
    geo.instanceCount = FUR_LAYERS;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, r * 0.5, 0), r);
    base.userData.furred = geo;
  }
  const g = geo;
  const m = new THREE.SkinnedMesh(g, furMaterial());
  m.bind(skeleton, new THREE.Matrix4());
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, r * 0.5, 0), r);
  // It has its own bones and its own layers: nothing may merge it.
  m.userData.dynamic = true;
  m.castShadow = true;
  m.receiveShadow = true;
  m.onBeforeRender = (_r, _s, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    own.setFromMatrixPosition(m.matrixWorld);
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 50;
    g.instanceCount = Math.min(FUR_LAYERS, furLayersAt(eye.distanceTo(own), fov));
  };
  m.onBeforeShadow = () => { g.instanceCount = 1; };
  return m;
}
