/*
  Millie's outline through whoever stands in front of her (sightline.ts). Her skin is drawn twice
  more, only where something is nearer the camera: once a little larger and light, then once in her
  own dark. She herself is drawn after both, so the outline never shows on her own far legs.
  Two draw calls while somebody is in the way, none otherwise.
*/
import * as THREE from 'three';

export function makeOutline(group: THREE.Object3D) {
  const show = { value: 0 }, floor = { value: 0 };
  const passes: THREE.SkinnedMesh[] = [];
  const skins: THREE.SkinnedMesh[] = [];
  const drawn: THREE.Object3D[] = [];
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) drawn.push(o);
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh);
  });
  const pass = (skin: THREE.SkinnedMesh, color: number, grow: number, order: number) => {
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'aFur']) if (skin.geometry.attributes[k]) g.setAttribute(k, skin.geometry.attributes[k]);
    g.setIndex(skin.geometry.index);
    const mat = new THREE.MeshBasicMaterial({ color, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false });
    mat.userData.noFade = true;
    mat.onBeforeCompile = (s) => {
      s.uniforms.uShow = show; s.uniforms.uFloor = floor;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aFur;\nvarying float vOutY;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normal * (aFur.x * 0.5 + ${grow.toFixed(3)});`)
        .replace('#include <project_vertex>', '#include <project_vertex>\nvOutY = (modelMatrix * vec4(transformed, 1.0)).y;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uShow;\nuniform float uFloor;\nvarying float vOutY;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          // Not through the paving she stands on.
          if (vOutY < uFloor) discard;
          vec2 p = mod(floor(gl_FragCoord.xy), 4.0);
          if (uShow < (mod(p.x + p.y * 2.0, 4.0) * 4.0 + mod(p.x * 2.0 + p.y, 4.0) + 0.5) / 16.0) discard;`);
    };
    mat.customProgramCacheKey = () => `outline${grow}`;
    const m = new THREE.SkinnedMesh(g, mat);
    m.bind(skin.skeleton, skin.bindMatrix);
    m.boundingSphere = skin.boundingSphere;
    m.position.copy(skin.position); m.quaternion.copy(skin.quaternion); m.scale.copy(skin.scale);
    m.userData.dynamic = m.userData.noCull = m.userData.noFade = true;
    m.renderOrder = order;
    m.visible = false;
    skin.parent!.add(m);
    passes.push(m);
  };
  for (const s of skins) { pass(s, 0xffe3b0, 0.022, 5); pass(s, 0x1b2030, 0, 6); }
  return (amount: number, ground: number) => {
    show.value = amount; floor.value = ground + 0.03;
    for (const m of passes) m.visible = amount > 0.01;
    for (const o of drawn) o.renderOrder = amount > 0.01 ? 7 : 0;
  };
}
