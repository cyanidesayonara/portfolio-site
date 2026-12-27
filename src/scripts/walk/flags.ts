/*
  Flags: Badalona's own, quartered in red and yellow bars and blue waves, and those of Catalonia, Spain
  and the European Union. On a pole they fly in the wind (flagWind.ts); on a balcony they hang and sway.
*/
import * as THREE from 'three';
import { flagShadow, fliesInWind } from './flagWind';
import { foliageUniforms } from './foliage';
import { M, cyl, sphere } from './models';
import { paintTexture } from './textures';

export type FlagKind = 'badalona' | 'catalunya' | 'espanya' | 'europa';
const RED = '#c9252c', GOLD = '#f7c51e', BLUE = '#1a4aa6', WHITE = '#f7f6f1';

type G2 = CanvasRenderingContext2D;
/** Yellow with `n` red bars. */
function bars(g: G2, x: number, y: number, w: number, h: number, n: number) {
  g.fillStyle = GOLD; g.fillRect(x, y, w, h);
  g.fillStyle = RED;
  for (let i = 0; i < n; i++) g.fillRect(x, y + (h * (i * 2 + 1)) / (n * 2 + 1), w, h / (n * 2 + 1));
}
/** White with two thick, round blue waves, three crests to each. */
function waves(g: G2, x: number, y: number, w: number, h: number) {
  g.fillStyle = WHITE; g.fillRect(x, y, w, h);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.strokeStyle = BLUE; g.lineWidth = h * 0.21; g.lineJoin = 'round';
  for (const at of [0.25, 0.75]) {
    g.beginPath();
    for (let i = -2; i <= 62; i++) g.lineTo(x + (w * i) / 60, y + h * (at - 0.125 * Math.cos((i / 20) * Math.PI * 2)));
    g.stroke();
  }
  g.restore();
}
function paint(kind: FlagKind, g: G2, w: number, h: number) {
  if (kind === 'badalona') {
    bars(g, 0, 0, w / 2, h / 2, 2); waves(g, w / 2, 0, w / 2, h / 2);
    waves(g, 0, h / 2, w / 2, h / 2); bars(g, w / 2, h / 2, w / 2, h / 2, 2);
  } else if (kind === 'catalunya') bars(g, 0, 0, w, h, 4);
  else if (kind === 'espanya') {
    g.fillStyle = RED; g.fillRect(0, 0, w, h);
    g.fillStyle = GOLD; g.fillRect(0, h / 4, w, h / 2);
    // The arms, as far as they can be read at this size: shield, crown and the two columns.
    const x = w * 0.34, y = h / 2, u = h * 0.1;
    g.fillStyle = '#9d2a26'; g.fillRect(x - u, y - u * 1.1, u, u * 1.2); g.fillRect(x, y, u, u * 1.2);
    g.fillStyle = '#efe7da'; g.fillRect(x, y - u * 1.1, u, u * 1.1);
    g.fillStyle = '#d9a22a'; g.fillRect(x - u, y + u * 0.1, u, u * 1.1);
    g.fillStyle = '#d8d2c4'; g.fillRect(x - u * 1.75, y - u, u * 0.36, u * 2.1); g.fillRect(x + u * 1.4, y - u, u * 0.36, u * 2.1);
    g.fillStyle = '#b3382f'; g.fillRect(x - u * 0.8, y - u * 1.75, u * 1.6, u * 0.55);
    g.strokeStyle = '#9d2a26'; g.lineWidth = 1.5; g.strokeRect(x - u, y - u * 1.1, u * 2, u * 2.3);
  } else {
    g.fillStyle = '#1b3f94'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fbd116';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, cx = w / 2 + Math.sin(a) * h / 3, cy = h / 2 - Math.cos(a) * h / 3;
      g.beginPath();
      for (let k = 0; k < 10; k++) { const b = (k / 10) * Math.PI * 2, q = (k % 2 ? 0.022 : 0.056) * h; g.lineTo(cx + Math.sin(b) * q, cy - Math.cos(b) * q); }
      g.fill();
    }
  }
}

const maps = new Map<FlagKind, THREE.CanvasTexture>(), flying = new Map<FlagKind, THREE.MeshStandardMaterial>();
const mapOf = (kind: FlagKind) => { let t = maps.get(kind); if (!t) { t = paintTexture((g, w, h) => paint(kind, g, w, h), 384, 256); maps.set(kind, t); } return t; };

/** The cloth of a flag on a pole, one long and two thirds high. */
function flyingMat(kind: FlagKind) {
  let m = flying.get(kind);
  if (!m) { m = fliesInWind(new THREE.MeshStandardMaterial({ map: mapOf(kind), roughness: 0.8, side: THREE.DoubleSide }), 1); flying.set(kind, m); }
  return m;
}
let cloth: THREE.PlaneGeometry | undefined;
/** A flag `w` wide on a white pole `h` high: the pole's foot at the origin, the flag flying with the wind (flagWind.ts). */
export function makeFlagpole(kind: FlagKind, h: number, w: number): THREE.Group {
  const g = new THREE.Group(), white = M(0xeef0ee, 0.45, 0.2);
  const pole = cyl(0.016 * w + 0.012, 0.024 * w + 0.016, h, white, 8);
  pole.position.y = h / 2;
  const knob = sphere(0.035 * w + 0.03, M(0xd9b24a, 0.5), 8, 6);
  knob.position.y = h;
  cloth ??= new THREE.PlaneGeometry(1, 2 / 3, 24, 6).translate(0.5, -1 / 3, 0);
  const flag = new THREE.Mesh(cloth, flyingMat(kind));
  flag.scale.set(w, w, w);
  flag.position.set(0.03 * w, h - 0.12 * w, 0);
  flagShadow(flag, 1);
  flag.userData.dynamic = true; // keep it out of the bake: animated
  g.add(pole, knob, flag);
  return g;
}

/** Badalona's flag over a balcony's railing: 1.05 wide, hanging from the origin and facing +z. */
export const balconyFlagGeo = () => {
  const g = new THREE.PlaneGeometry(1.05, 0.7, 6, 2).translate(0, -0.35, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.02 + Math.sin(p.getX(i) * 9) * 0.018 * -p.getY(i));
  g.computeVertexNormals();
  return g;
};
let hanging: THREE.MeshStandardMaterial | undefined;
export const balconyFlagMat = () => {
  if (hanging) return hanging;
  hanging = new THREE.MeshStandardMaterial({ map: mapOf('badalona'), roughness: 0.85, side: THREE.DoubleSide });
  hanging.onBeforeCompile = (sh) => {
    sh.uniforms.uFolTime = foliageUniforms.uFolTime;
    sh.uniforms.uWind = foliageUniforms.uWind;
    // Tied to the rail along its top, so only the bottom swings, and never into the balcony.
    sh.vertexShader = 'uniform float uFolTime; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.4 + instanceMatrix[3].y;
      #else
        float ph = 0.0;
      #endif
      float low = -position.y / 0.7, blow = max(0.0, uWind - 0.55);
      transformed.z += low * blow * (0.07 + 0.05 * sin(uFolTime * 1.3 + ph) + 0.035 * sin(uFolTime * 5.1 + position.x * 5.0 + ph));`);
  };
  hanging.customProgramCacheKey = () => 'balconyFlag1';
  return hanging;
};
