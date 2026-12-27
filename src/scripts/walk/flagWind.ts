/*
  Cloth in the wind, for every flag in town. The weather sets how hard it blows (`uWind` in foliage.ts, from
  sky.ts): on a calm night a flag hangs down its pole in folds, by day gusts lift it and let it drop, and in
  the rain it streams and snaps. All flags point the same way, whichever way their poles are turned, and
  gusts cross town, so neighbors do not move in step.
*/
import * as THREE from 'three';
import { foliageUniforms } from './foliage';

const CLOTH = (len: number) => /* glsl */ `
  uniform float uFolTime; uniform float uWind;
  /* A point of the cloth in the world's directions: p.x along it from the pole, p.y up. */
  vec3 flagAt(vec2 p) {
    float t = uFolTime, s = p.x / ${len.toFixed(3)}, u = p.y / ${len.toFixed(3)};
    float ph = modelMatrix[3].x * 0.06 + modelMatrix[3].z * 0.05;
    float gust = 1.0 + 0.32 * sin(t * 0.43 + ph) + 0.2 * sin(t * 1.17 + ph * 2.3);
    float lift = smoothstep(0.3, 1.75, uWind * gust);
    // It leaves the pole at one angle below level and bends down farther toward its free end.
    float a = mix(1.22, 0.02, lift), b = mix(0.24, 0.42, lift);
    float x = (sin(a + b * s) - sin(a)) / b, y = (cos(a + b * s) - cos(a)) / b;
    y += s * s * 0.045 * lift * sin(t * 6.3 + ph);
    // Slow folds while it hangs, running waves while it flies.
    float env = s * (1.45 - 0.45 * s);
    float side = env * ((1.0 - lift) * 0.12 * sin(s * 6.0 + u * 1.3 - t * 1.7 + ph)
      + lift * 0.1 * sin(s * 8.0 - u * 1.6 - t * 8.5) + lift * 0.028 * sin(s * 17.0 + u * 3.1 - t * 14.0));
    float way = -2.36 + 0.2 * sin(t * 0.31 + ph) + 0.12 * sin(t * 0.87 + ph * 1.7);
    vec2 d = vec2(cos(way), sin(way));
    return ${len.toFixed(3)} * vec3(d.x * x - d.y * side, y + u, d.y * x + d.x * side);
  }
  vec3 flagLocal(vec3 w) { return transpose(mat3(modelMatrix)) * w / length(modelMatrix[0].xyz); }
`;

/** Make `m` the cloth of flags `len` long, on geometry that runs from its pole at x 0 toward +x. */
export function fliesInWind<T extends THREE.Material>(m: T, len: number): T {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFolTime = foliageUniforms.uFolTime;
    sh.uniforms.uWind = foliageUniforms.uWind;
    sh.vertexShader = CLOTH(len) + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = flagLocal(normalize(cross(flagAt(position.xy + vec2(0.01, 0.0)) - flagAt(position.xy - vec2(0.01, 0.0)), flagAt(position.xy + vec2(0.0, 0.01)) - flagAt(position.xy - vec2(0.0, 0.01)))));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = flagLocal(flagAt(position.xy));');
  };
  m.customProgramCacheKey = () => `flag${len}`;
  return m;
}
const depths = new Map<number, THREE.MeshDepthMaterial>();
/** Its shadow moves with it. Call for each flag's mesh. */
export function flagShadow(o: THREE.Mesh, len: number) {
  let d = depths.get(len);
  if (!d) { d = fliesInWind(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), len); depths.set(len, d); }
  o.customDepthMaterial = d;
  o.castShadow = true;
  // It can be anywhere round its pole.
  o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), len * 1.5);
}
