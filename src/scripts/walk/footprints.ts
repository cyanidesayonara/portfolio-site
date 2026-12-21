/*
  Prints in the sand: Millie's paws and her human's shoes, pressed into the beach as they
  walk and slowly smoothed away (faster in the rain). One instanced draw call: a ring of
  small quads lying on the sand, each with the time it was made, faded in the shader.
*/
import * as THREE from 'three';

const MAX = 320;
/** Seconds a print lasts (dry sand); rain smooths them out in a third of that. */
const LIFE = 40;

/** A two-cell atlas: a paw (left) and a shoe sole (right), white on transparent. */
function printAtlas() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  // Paw: the main pad and four toes, pointing up (+v, the direction of travel).
  g.beginPath(); g.ellipse(32, 40, 11, 9, 0, 0, Math.PI * 2); g.fill();
  for (const [x, y] of [[19, 26], [27, 18], [37, 18], [45, 26]]) { g.beginPath(); g.ellipse(x, y, 4.6, 5.6, 0, 0, Math.PI * 2); g.fill(); }
  // Shoe: the sole and the heel, a gap between.
  g.beginPath(); g.ellipse(96, 21, 15, 17, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(96, 50, 12, 10, 0, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export function createFootprints(scene: THREE.Scene) {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const born = new THREE.InstancedBufferAttribute(new Float32Array(MAX).fill(-1e4), 1);
  const kind = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1);
  born.setUsage(THREE.DynamicDrawUsage);
  kind.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aBorn', born);
  geo.setAttribute('aKind', kind);
  const u = { uTime: { value: 0 }, uLife: { value: LIFE }, uMap: { value: printAtlas() } };
  const mat = new THREE.ShaderMaterial({
    // Multiply onto the sand below, so a print reads as a shaded hollow under any light.
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.ZeroFactor,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: u,
    vertexShader: `
      attribute float aBorn; attribute float aKind; uniform float uTime; uniform float uLife;
      varying vec2 vUv; varying float vFade;
      void main(){
        vUv = vec2(uv.x * 0.5 + aKind * 0.5, uv.y);
        float age = uTime - aBorn;
        // Pressed in over a moment, then smoothed out over the last two-thirds of its life.
        vFade = smoothstep(0.0, 0.15, age) * (1.0 - smoothstep(uLife * 0.33, uLife, age));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uMap; varying vec2 vUv; varying float vFade;
      void main(){
        float a = texture2D(uMap, vUv).r * vFade;
        if (a < 0.01) discard;
        // Darker, damp sand in the hollow: a warm shade multiplied onto the sand.
        gl_FragColor = vec4(mix(vec3(1.0), vec3(0.42, 0.37, 0.3), a), 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.frustumCulled = false;
  mesh.userData.dynamic = true;
  mesh.renderOrder = 1;
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX; i++) mesh.setMatrixAt(i, hidden);
  scene.add(mesh);

  let next = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  /** Press one print at (x, y, z), pointing along `heading` (radians, atan2(dz, dx)). */
  const press = (x: number, y: number, z: number, heading: number, shoe: boolean) => {
    // The quad's +v (texture up) is -z; turn it to point along the heading.
    q.setFromAxisAngle(up, -heading - Math.PI / 2);
    p.set(x, y, z);
    if (shoe) s.set(0.17, 1, 0.3); else s.set(0.13, 1, 0.13);
    mesh.setMatrixAt(next, m.compose(p, q, s));
    born.setX(next, u.uTime.value);
    kind.setX(next, shoe ? 1 : 0);
    next = (next + 1) % MAX;
    mesh.instanceMatrix.needsUpdate = true;
    born.needsUpdate = true;
    kind.needsUpdate = true;
  };

  // Stride trackers: a print every so many meters, alternating left and right.
  const walker = (stride: number, side: number, shoe: boolean) => {
    let lx = NaN, lz = NaN, acc = 0, left = false;
    return (x: number, y: number, z: number, heading: number, onSand: boolean) => {
      if (!onSand || Number.isNaN(lx)) { lx = x; lz = z; acc = 0; return; }
      acc += Math.hypot(x - lx, z - lz);
      lx = x; lz = z;
      if (acc < stride) return;
      acc = 0;
      left = !left;
      const o = left ? side : -side;
      press(x - Math.sin(heading) * o, y, z + Math.cos(heading) * o, heading, shoe);
    };
  };
  const paws = walker(0.2, 0.07, false);
  const shoes = walker(0.62, 0.11, true);

  return {
    mesh,
    /** Advance the clock; rain smooths prints out three times as fast. */
    update(time: number, rain: boolean) {
      u.uTime.value = time;
      u.uLife.value = rain ? LIFE / 3 : LIFE;
    },
    dog: paws,
    human: shoes,
  };
}
