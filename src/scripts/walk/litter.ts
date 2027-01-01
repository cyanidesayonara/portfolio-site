/*
  What lies on the ground (litterSpots.ts says where): one atlas, one material and one instanced mesh per
  district. Nothing in it stands in anyone's way, so nothing has a collider.
*/
import * as THREE from 'three';
import { NOISE, patch } from './facadeShaders';
import { LITTER, litterSpots, type LitterEnv, type LitterKind } from './litterSpots';
import { encode } from './shopTrades';
import { rng } from './textures';
import { wearUniform } from './wear';

type G = CanvasRenderingContext2D;
const S = 256, COLS = 4, ROWS = 4;
const dot = (g: G, x: number, y: number, rx: number, ry: number, a: number, c: string) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); g.fill(); };
/** A plane tree's leaf, five points and a stalk, dried to a curl. */
const leaf = (g: G, x: number, y: number, r: number, a: number, c: string) => {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(1, 0.72);
  g.fillStyle = 'rgba(20,14,8,0.35)'; g.beginPath(); g.ellipse(r * 0.1, r * 0.2, r * 0.85, r * 0.75, 0, 0, 6.3); g.fill();
  g.fillStyle = c; g.beginPath();
  for (let i = 0; i < 10; i++) { const q = -Math.PI / 2 + ((i - 4.5) / 10) * 5.4, d = r * (i % 2 ? 1 : 0.64); g.lineTo(Math.cos(q) * d, Math.sin(q) * d); }
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(50,30,12,0.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, r * 0.95); g.lineTo(0, -r * 0.6); g.stroke();
  g.restore();
};
const LEAF = ['#8a5a26', '#a9762f', '#6f4a22', '#b98a3c', '#7d6a2c', '#93481f'];
const leaves = (n: number, seed: number, spread: number) => (g: G) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * spread; leaf(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 9 + r() * 8, r() * 6.28, LEAF[Math.floor(r() * LEAF.length)]); }
};

const ART: Record<LitterKind, (g: G) => void> = {
  // Darkest at the wall, which is the picture's lower edge.
  grime: (g) => {
    const f = g.createLinearGradient(0, S, 0, 0);
    f.addColorStop(0, 'rgba(36,30,22,0.9)'); f.addColorStop(0.12, 'rgba(44,37,28,0.62)'); f.addColorStop(0.4, 'rgba(52,45,35,0.28)'); f.addColorStop(1, 'rgba(56,48,38,0)');
    g.fillStyle = f; g.fillRect(0, 0, S, S);
  },
  leaves: leaves(34, 5, 112),
  fewLeaves: leaves(7, 9, 100),
  tissue: (g) => {
    dot(g, 134, 140, 80, 62, 0.3, 'rgba(20,16,12,0.35)');
    g.fillStyle = '#d9d5cb'; g.beginPath(); for (const [x, y] of [[60, 92], [104, 56], [150, 70], [200, 62], [214, 118], [188, 176], [134, 196], [84, 180], [46, 140]]) g.lineTo(x, y); g.closePath(); g.fill();
    for (const [a, b, c, d, k] of [[104, 56, 128, 130, '#b3aea2'], [200, 62, 128, 130, '#bdb8ad'], [134, 196, 128, 130, '#a7a195'], [46, 140, 128, 130, '#c4bfb4']] as const) { g.strokeStyle = k; g.lineWidth = 9; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
  },
  flyer: (g) => {
    g.save(); g.translate(128, 128); g.rotate(0.1);
    g.fillStyle = 'rgba(20,16,12,0.35)'; g.fillRect(-62, -90, 136, 190);
    g.fillStyle = '#c9b25a'; g.fillRect(-68, -98, 136, 190); g.fillStyle = '#7c2f2a'; g.fillRect(-56, -84, 112, 46);
    g.fillStyle = 'rgba(40,34,26,0.75)'; for (let i = 0; i < 6; i++) g.fillRect(-54, -22 + i * 17, 60 + ((i * 37) % 46), 6);
    g.fillStyle = 'rgba(70,60,46,0.4)'; g.beginPath(); g.ellipse(20, 40, 40, 30, 0.5, 0, 6.3); g.fill();
    g.restore();
  },
  butts: (g) => {
    const r = rng(21);
    for (let i = 0; i < 9; i++) {
      g.save(); g.translate(30 + r() * 196, 30 + r() * 196); g.rotate(r() * 6.28);
      g.fillStyle = 'rgba(20,16,12,0.4)'; g.fillRect(-9, -1, 20, 6);
      g.fillStyle = '#cfcabd'; g.fillRect(-10, -3, 10, 6); g.fillStyle = '#b9783c'; g.fillRect(0, -3, 9, 6); g.fillStyle = '#2a2622'; g.fillRect(-12, -3, 3, 6);
      g.restore();
    }
  },
  can: (g) => {
    g.save(); g.translate(128, 128); g.rotate(0.5);
    g.fillStyle = 'rgba(20,16,12,0.45)'; g.fillRect(-62, -34, 140, 86);
    g.fillStyle = '#9fa4a8'; g.fillRect(-72, -42, 140, 84); g.fillStyle = '#2f6b4f'; g.fillRect(-52, -42, 100, 84); g.fillStyle = '#d8cfa8'; g.fillRect(-20, -42, 24, 84);
    g.fillStyle = 'rgba(20,20,20,0.35)'; g.beginPath(); g.moveTo(-30, -42); g.lineTo(6, 4); g.lineTo(-18, 42); g.lineTo(-40, 42); g.closePath(); g.fill();
    g.restore();
  },
  manhole: (g) => {
    dot(g, 128, 128, 126, 126, 0, 'rgba(24,22,20,0.55)'); dot(g, 128, 128, 114, 114, 0, '#4d4a46'); dot(g, 128, 128, 104, 104, 0, '#2c2a28'); dot(g, 128, 128, 100, 100, 0, '#56524c');
    g.save(); g.beginPath(); g.arc(128, 128, 92, 0, 6.3); g.clip();
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { g.fillStyle = (x + y) % 2 ? '#6b665f' : '#3a3733'; g.fillRect(36 + x * 16, 36 + y * 16, 12, 12); }
    g.fillStyle = '#56524c'; g.fillRect(36, 108, 184, 40); g.fillStyle = '#211f1d'; g.font = 'bold 25px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CLAVEGUERAM', 128, 129, 168);
    g.restore(); dot(g, 128, 42, 7, 5, 0, '#141312'); dot(g, 128, 214, 7, 5, 0, '#141312');
  },
  cover: (g) => {
    g.fillStyle = 'rgba(24,22,20,0.55)'; g.fillRect(4, 4, 248, 248); g.fillStyle = '#5c5852'; g.fillRect(16, 16, 224, 224);
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { g.fillStyle = (x + y) % 2 ? '#736e66' : '#45413c'; g.fillRect(25 + x * 21, 25 + y * 21, 16, 16); }
    g.fillStyle = '#5c5852'; g.fillRect(56, 102, 144, 50); g.fillStyle = '#23211f'; g.font = 'bold 36px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AIGUA', 128, 129);
  },
  grate: (g) => {
    g.fillStyle = 'rgba(24,22,20,0.6)'; g.fillRect(4, 50, 248, 156); g.fillStyle = '#4f4b46'; g.fillRect(12, 58, 232, 140); g.fillStyle = '#0d0c0b';
    for (let i = 0; i < 9; i++) for (const y of [70, 134]) g.fillRect(24 + i * 24, y, 13, 52);
  },
  // From the wall (below) out over the pavement, as a dog leaves it.
  wee: (g) => {
    const c = 'rgba(38,32,20,0.42)';
    g.fillStyle = c; g.beginPath(); g.moveTo(96, 256); g.bezierCurveTo(80, 200, 104, 170, 112, 120); g.bezierCurveTo(118, 80, 132, 60, 134, 28); g.bezierCurveTo(146, 60, 140, 100, 148, 140); g.bezierCurveTo(154, 190, 186, 200, 176, 256); g.fill();
    g.beginPath(); g.moveTo(150, 190); g.bezierCurveTo(178, 160, 176, 130, 196, 96); g.bezierCurveTo(200, 130, 190, 180, 166, 220); g.fill();
    dot(g, 130, 236, 74, 26, 0, 'rgba(38,32,20,0.3)');
  },
  weeds: (g) => {
    const r = rng(33);
    for (let i = 0; i < 46; i++) {
      const x = 50 + r() * 156, h = 60 + r() * 170 * (1 - Math.abs(x - 128) / 150), lean = (x - 128) * 0.5 + (r() - 0.5) * 70;
      g.strokeStyle = ['#4f6b2c', '#68823a', '#7d8a45', '#3c5524', '#9a8f4e'][Math.floor(r() * 5)]; g.lineWidth = 3 + r() * 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, 262); g.quadraticCurveTo(x + lean * 0.2, 256 - h * 0.6, x + lean, 256 - h); g.stroke();
    }
    for (let i = 0; i < 5; i++) dot(g, 70 + r() * 116, 60 + r() * 90, 7, 7, 0, i % 2 ? '#d8c04a' : '#dcd7c6');
  },
  splash: (g) => {
    const r = rng(44);
    g.fillStyle = 'rgba(34,29,22,0.36)'; g.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * 6.283, d = 66 + 22 * Math.sin(a * 3) + 12 * Math.sin(a * 7 + 1); g.lineTo(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); } g.fill();
    for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = 84 + r() * 36; dot(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2 + r() * 6, 2 + r() * 5, a, 'rgba(34,29,22,0.36)'); }
  },
  // Xarranca, in chalk: one, two, three, four and five side by side, six, seven and eight, and heaven.
  hopscotch: (g) => {
    g.strokeStyle = 'rgba(236,232,220,0.8)'; g.fillStyle = 'rgba(236,232,220,0.8)'; g.lineWidth = 5; g.textAlign = 'center'; g.textBaseline = 'middle';
    let k = 1;
    const sq = (x: number, y: number) => { g.strokeRect(x, y, 74, 29); g.save(); g.translate(x + 37, y + 15); g.scale(2.3, 1); g.font = 'bold 20px sans-serif'; g.fillText(String(k++), 0, 1); g.restore(); };
    [0, 1, 2].forEach((i) => sq(91, 220 - i * 32)); sq(52, 124); sq(130, 124); sq(91, 92); sq(52, 60); sq(130, 60);
    g.beginPath(); g.ellipse(128, 57, 76, 42, 0, Math.PI, 0); g.stroke();
  },
  droppings: (g) => {
    const r = rng(55);
    for (let i = 0; i < 13; i++) { const x = 30 + r() * 196, y = 30 + r() * 196, d = 5 + r() * 9; dot(g, x, y, d, d * 0.8, r() * 3, 'rgba(222,220,210,0.85)'); dot(g, x + 1, y + 1, d * 0.35, d * 0.3, 0, 'rgba(70,72,62,0.8)'); }
  },
  box: (g) => {
    g.save(); g.translate(128, 128); g.rotate(-0.16);
    g.fillStyle = 'rgba(20,16,12,0.4)'; g.fillRect(-98, -66, 208, 150); g.fillStyle = '#a07a4c'; g.fillRect(-106, -76, 208, 150);
    g.fillStyle = '#8b683e'; g.fillRect(-106, -76, 208, 34); g.fillRect(-106, 42, 208, 32); g.strokeStyle = 'rgba(70,48,24,0.8)'; g.lineWidth = 3;
    for (const y of [-42, 42]) { g.beginPath(); g.moveTo(-106, y); g.lineTo(102, y); g.stroke(); }
    g.fillStyle = 'rgba(200,180,130,0.7)'; g.fillRect(-10, -76, 20, 150); g.restore();
  },
};

const makeKit = () => {
  const c = document.createElement('canvas');
  c.width = S * COLS; c.height = S * ROWS;
  const g = c.getContext('2d')!;
  LITTER.forEach((kind, i) => {
    g.save(); g.translate((i % COLS) * S, Math.floor(i / COLS) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip();
    ART[kind](g); g.restore();
  });
  const art = new THREE.CanvasTexture(c);
  art.colorSpace = THREE.SRGBColorSpace;
  art.anisotropy = 8;
  // Drawn over the paving, the curbs' edge and the painted lines, and it leaves no mark in the depth buffer.
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  mat.userData.noFade = true;
  const uArt = { value: art };
  patch(mat, 'litter1', (s) => {
    s.uniforms.uArt = uArt;
    s.uniforms.uWear = wearUniform;
    const vars = 'varying vec2 vLuv; varying vec3 vLw; varying float vLk;';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${vars}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        {
          mat4 wm = modelMatrix * instanceMatrix;
          vLuv = uv; vLw = (wm * vec4(transformed, 1.0)).xyz; vLk = (length(wm[2].xyz) - 1.0) * 64.0;
        }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uArt;\nuniform sampler2D uWear;\n${vars}\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float k = floor(vLk + 0.5);
          vec2 sc = vec2(${1 / COLS}, ${1 / ROWS}), cell = vec2(mod(k, ${COLS}.0), ${ROWS - 1}.0 - floor(k / ${COLS}.0));
          vec4 art = textureGrad(uArt, (cell + clamp(vLuv, 0.01, 0.99)) * sc, dFdx(vLuv) * sc, dFdy(vLuv) * sc);
          // The grime is one long strip along every wall: let it come and go.
          if (k < 0.5) art.a *= 0.25 + 1.1 * smoothstep(0.25, 0.75, texture2D(uWear, vLw.xz / 3.1).r);
          else art.rgb *= 0.78 + 0.3 * facNoise(vLw.xz * 0.9);
          diffuseColor = art;
        }`);
  });
  return { mat, geo: new THREE.PlaneGeometry(1, 1) };
};
let kit: ReturnType<typeof makeKit> | undefined;

const ray = new THREE.Raycaster(), box = new THREE.Box3(), DOWN = new THREE.Vector3(0, -1, 0);
/** Looks up what ground one sees under `root`: paving and roadways (`userData.hard`) pass, a lawn on top of them does not. */
function* hardGround(root: THREE.Object3D): Generator<void, LitterEnv['hard'], void> {
  const found: { mesh: THREE.Mesh; box: THREE.Box3 }[] = [], all: THREE.Mesh[] = [];
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh && !(mesh as THREE.SkinnedMesh).isSkinnedMesh && !Array.isArray(mesh.material)) all.push(mesh);
  });
  yield;
  for (const [i, mesh] of all.entries()) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
    if (box.max.x - box.min.x > 0.7 && box.max.z - box.min.z > 0.7) found.push({ mesh, box: box.clone() });
    if (i % 100 === 99) yield;
  }
  return (x, z, y) => {
    ray.set(P.set(x, y + 0.3, z), DOWN);
    ray.near = 0; ray.far = 0.6;
    const over = found.filter(({ box: b }) => x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && b.min.y < y + 0.3 && b.max.y > y - 0.3).map((f) => f.mesh);
    const hit = ray.intersectObjects(over, false)[0];
    return !!hit && !!((hit.object as THREE.Mesh).material as THREE.Material).userData.hard;
  };
}

const M4 = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3();
/** Lays a district's litter under `root`, which may sit in a frame of its own. */
export function* layLitter(root: THREE.Object3D, env: Omit<LitterEnv, 'hard'>): Generator<void, void, void> {
  const spots = yield* litterSpots({ ...env, hard: yield* hardGround(root) });
  if (!spots.length) return;
  kit ??= makeKit();
  yield;
  root.updateWorldMatrix(true, false);
  const back = root.matrixWorld.clone().invert(), mesh = new THREE.InstancedMesh(kit.geo, kit.mat, spots.length);
  spots.forEach((s, i) => mesh.setMatrixAt(i, M4.compose(
    P.set(s.x, s.y + (s.up ? s.h / 2 : 0.022), s.z), Q.setFromEuler(E.set(s.up ? 0 : -Math.PI / 2, s.ry, 0)), Z.set(s.w, s.h, encode(LITTER.indexOf(s.kind))),
  ).premultiply(back)));
  mesh.computeBoundingSphere();
  mesh.receiveShadow = true;
  mesh.name = 'litter';
  root.add(mesh);
}
