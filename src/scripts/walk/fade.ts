/*
  See-through occluders: anything between the camera and Millie (and anything
  brushing the camera itself) dissolves with an ordered dither, so lampposts,
  palms, awnings and walls never hide her. Shadows are unaffected (the depth
  pass is untouched). Update `fadeUniforms` every frame.

  Opt out per mesh (`mesh.userData.noFade`) or per material
  (`material.userData.noFade`). Walkable ground materials opt out: dissolving
  them near the camera would show the sky through the paving. Leaves
  (`material.userData.canopy`) open a wider hole, so a crown never fills the picture.
*/
import * as THREE from 'three';
import { WHOLE, type Whole } from './sightline';

export const fadeUniforms = {
  uFadeA: { value: new THREE.Vector3() }, // camera
  uFadeB: { value: new THREE.Vector3() }, // the thing to keep visible
  uFadeC: { value: new THREE.Vector3(0, -999, 0) }, // feet of someone who never fades (the human)
  uFadeCut: { value: new THREE.Vector3(0, 0, 0) }, // a house front the street camera is behind: its z, the ground there, and how far cut away (0-1)
  uWho: { value: Array.from({ length: WHOLE }, () => new THREE.Vector4(0, 0, 0, 0)) }, // people who fade whole or not at all: x, feet, z, reach
  uWhoKeep: { value: Array.from({ length: WHOLE }, () => new THREE.Vector2(1, 0)) }, // how much of each is left, and their height
};

/** The people the hole must not cut into (sightline.ts). */
export function setWhole(people: readonly Whole[]) {
  for (let i = 0; i < WHOLE; i++) {
    const p = people[i];
    if (p) { fadeUniforms.uWho.value[i].set(p.x, p.y, p.z, p.r); fadeUniforms.uWhoKeep.value[i].set(p.keep, p.top); }
    else fadeUniforms.uWho.value[i].w = 0;
  }
}

let wholePeople = false;
/** Call before the first `applyNearFade`: the shaders then know whole people too. */
export const knowWholePeople = () => { wholePeople = true; };

const patched = new WeakSet<THREE.Material>();

export function applyNearFade(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || o.userData.noFade) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m || patched.has(m) || m.userData.noFade || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
      patched.add(m);
      const canopy = !!m.userData.canopy;
      const prev = m.onBeforeCompile;
      // Keep any patch already on the material (facadeShaders.ts) in the program's cache key,
      // or two differently patched materials with the same parameters would share a shader.
      const prevKey = m.customProgramCacheKey.bind(m);
      m.onBeforeCompile = (shader, renderer) => {
        prev?.call(m, shader, renderer);
        shader.uniforms.uFadeA = fadeUniforms.uFadeA;
        shader.uniforms.uFadeB = fadeUniforms.uFadeB;
        shader.uniforms.uFadeC = fadeUniforms.uFadeC;
        shader.uniforms.uFadeCut = fadeUniforms.uFadeCut;
        if (wholePeople) { shader.uniforms.uWho = fadeUniforms.uWho; shader.uniforms.uWhoKeep = fadeUniforms.uWhoKeep; }
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vFadeW;')
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>
            #ifdef USE_INSTANCING
              vFadeW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
            #else
              vFadeW = (modelMatrix * vec4(transformed, 1.0)).xyz;
            #endif`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vFadeW;\nuniform vec3 uFadeA;\nuniform vec3 uFadeB;\nuniform vec3 uFadeC;\nuniform vec3 uFadeCut;' + (wholePeople ? `\nuniform vec4 uWho[${WHOLE}];\nuniform vec2 uWhoKeep[${WHOLE}];` : ''))
          .replace(
            '#include <clipping_planes_fragment>',
            `#include <clipping_planes_fragment>
            {
              float keep = 1.0;
              // Close to the camera (but never Millie or her human themselves).
              vec3 hc = vFadeW - uFadeC;
              bool isHuman = length(hc.xz) < 0.55 && hc.y > -0.05 && hc.y < 2.0;
              bool isDog = distance(vFadeW, uFadeB) < 0.95;
              float dc = distance(vFadeW, uFadeA);
              if (!isHuman && !isDog) keep = min(keep, clamp((dc - ${canopy ? '2.5' : '2.0'}) / ${canopy ? '4.0' : '2.6'}, 0.0, 1.0));
              // Between the camera and Millie (but not right around her).
              vec3 ab = uFadeB - uFadeA;
              float len2 = max(dot(ab, ab), 0.0001);
              float t = clamp(dot(vFadeW - uFadeA, ab) / len2, 0.0, 1.0);
              float tMax = 1.0 - 1.6 / sqrt(len2);
              float whole = -1.0;
              ${wholePeople ? `
              float reach = 1.0;
              for (int i = 0; i < ${WHOLE}; i++) {
                vec4 w = uWho[i];
                float up = vFadeW.y - w.y, d = w.w > 0.0 ? distance(vFadeW.xz, w.xz) / w.w : 2.0;
                if (d < reach && up > -0.1 && up < uWhoKeep[i].y) { reach = d; whole = uWhoKeep[i].x; }
              }` : ''}
              if (whole >= 0.0) keep = min(keep, whole);
              else if (t < tMax && !isHuman) {
                float ds = distance(vFadeW, uFadeA + ab * t);
                float radius = ${canopy ? '2.6 - t * 0.6' : '0.7 + t * 0.7'};
                keep = min(keep, clamp((ds - radius * 0.55) / (radius * 0.45), 0.0, 1.0));
              }
              // The street camera behind a house front: cut the house away, with the shutters, balconies
              // and awnings that stick out of it over the heads of anyone in the street.
              if (uFadeCut.z > 0.0 && !isHuman && !isDog && (vFadeW.z > uFadeCut.x - 0.3 || (vFadeW.z > uFadeCut.x - 1.9 && vFadeW.y > uFadeCut.y + 2.1)))
                keep = min(keep, 1.0 - uFadeCut.z);
              if (keep < 1.0) {
                vec2 p = mod(floor(gl_FragCoord.xy), 4.0);
                float bayer = (mod(p.x + p.y * 2.0, 4.0) * 4.0 + mod(p.x * 2.0 + p.y, 4.0)) / 16.0;
                if (keep * 0.85 < bayer + 0.02) discard;
              }
            }`,
          );
      };
      m.customProgramCacheKey = () => `seethrough6${canopy ? 'c' : ''}${wholePeople ? 'w' : ''}|${prevKey()}`;
      m.needsUpdate = true;
    }
  });
}
