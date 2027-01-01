/*
  One material for cars, buses, the tram and the train. A palette holds the color, gloss and metal of
  each painted part, so a whole vehicle is one draw call with shiny paint, dark glass and dull tires;
  `v` is the height above the road, which is where the dust is.
*/
import * as THREE from 'three';
import { wearUniform } from './wear.ts';

const COLUMNS = 64, color = new Uint8Array(COLUMNS * 4).fill(255), gloss = new Uint8Array(COLUMNS * 4).fill(255);
const columns = new Map<string, number>();
const texture = (px: Uint8Array, space: THREE.ColorSpace) => {
  const t = new THREE.DataTexture(px, COLUMNS, 1);
  t.colorSpace = space; t.needsUpdate = true;
  return t;
};
let mat: THREE.MeshStandardMaterial | undefined, map: THREE.DataTexture, rough: THREE.DataTexture;

function material() {
  if (mat) return mat;
  map = texture(color, THREE.SRGBColorSpace); rough = texture(gloss, THREE.NoColorSpace);
  const m = mat = new THREE.MeshStandardMaterial({ map, roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uWear = wearUniform;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCarP;\nvarying vec3 vCarN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCarP = position;\nvCarN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCarP;\nvarying vec3 vCarN;\nuniform sampler2D uWear;\nfloat carDust = 0.0;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float h = vMapUv.y;
          vec3 cn = abs(vCarN);
          float top = step(0.7, cn.y);
          vec2 cuv = top > 0.5 ? vCarP.xz : vec2(vCarP.x + vCarP.z, vCarP.y);
          vec4 w = texture2D(uWear, cuv / 2.6), w2 = texture2D(uWear, cuv.yx / 9.0 + 0.4);
          // Road dust thrown up by the wheels, a film all over, and rain that ran down through it.
          float low = 1.0 - smoothstep(0.22, 0.85, h + 0.3 * (w.r - 0.5));
          carDust = (0.5 * low + 0.04 + 0.2 * smoothstep(0.45, 0.8, w2.r) + 0.25 * w.g * (1.0 - top) + top * 0.3 * w.a) * texture2D(roughnessMap, vRoughnessMapUv).r;
          carDust = clamp(carDust, 0.0, 0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.172, 0.135), carDust);
          // What the pigeons think of it.
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.71, 0.66), top * 0.8 * smoothstep(0.5, 0.9, texture2D(uWear, cuv / 5.3 + 0.7).a) * step(0.55, w2.r));
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, min(1.0, carDust * 1.3));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - carDust;');
  };
  m.customProgramCacheKey = () => 'vehicle1';
  return m;
}

/** The palette column of a part's own plain material. */
function column(m: THREE.MeshStandardMaterial) {
  const key = `${m.color.getHex()}|${m.roughness}|${m.metalness}`;
  let i = columns.get(key);
  if (i === undefined) {
    i = columns.size;
    if (i >= COLUMNS) throw new Error('vehiclePaint: the palette is full');
    columns.set(key, i);
    const hex = m.color.getHex();
    color.set([hex >> 16, (hex >> 8) & 255, hex & 255, 255], i * 4);
    // Red: how much dust shows. Less on glass, which gets wiped, and on tires, which are dark anyway.
    const dust = m.roughness < 0.2 ? 0.45 : m.roughness > 0.68 ? 0.5 : 1;
    gloss.set([dust * 255, m.roughness * 255, m.metalness * 255, 255], i * 4);
    map.needsUpdate = rough.needsUpdate = true;
  }
  return i;
}

/** Gives every plain-colored part under `root` the shared material. Glowing parts and pictures keep their own. */
export function paintVehicle(root: THREE.Object3D) {
  const shared = material(), inv = new THREE.Matrix4(), toRoot = new THREE.Matrix4(), p = new THREE.Vector3();
  root.updateWorldMatrix(true, true);
  inv.copy(root.matrixWorld).invert();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh, m = mesh.material as THREE.MeshStandardMaterial;
    if (!mesh.isMesh || !m.isMeshStandardMaterial || m.map || m.emissive.getHex() !== 0 || m.transparent) return;
    const g = mesh.geometry.clone(), at = g.attributes.position, uv = new Float32Array(at.count * 2), u = (column(m) + 0.5) / COLUMNS;
    toRoot.multiplyMatrices(inv, mesh.matrixWorld);
    for (let i = 0; i < at.count; i++) { uv[i * 2] = u; uv[i * 2 + 1] = p.fromBufferAttribute(at, i).applyMatrix4(toRoot).y; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mesh.geometry = g;
    mesh.material = shared;
  });
  return root;
}
