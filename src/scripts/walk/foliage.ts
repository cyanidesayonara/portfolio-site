/*
  Trees (visual roadmap step 4). Foliage is built from alpha-tested cards
  painted in code, so leaves have real gaps you see the sky through and cast
  dappled shadows, instead of the solid low-poly blobs they replace.

  - Plane trees: a mottled trunk that forks into limbs and twigs, and a canopy
    of leaf-cluster cards gathered around the twig ends.
  - Palms: arched, feathery fronds (a pinnate leaf painted on a folded strip).
  - Cypresses: a dark spindle bristling with upright foliage sprays.

  Every species shares one foliage material, and each tree's cards are one
  geometry, so `bakeStatic` merges a district's trees into a few draw calls.
  The material bends the cards in the wind (palm fronds move most at the tip),
  lights the leaves from behind when you look toward the sun, and varies the
  green slightly from tree to tree. The canopy normals point out of the crown
  rather than along each card, so a crown shades as one soft mass.
*/
import { sliced } from './slices.ts';
import * as THREE from 'three';
import { rng } from './textures';
import { CardBuilder, shrubGeometry } from './foliageGeom';

export { canopyGeometry, cypressGeometry, frondGeometry, shrubGeometry } from './foliageGeom';

/** Set by the game loop (`uFolTime`) and the sky mode (`uWind`: calm by day, gusty in rain). */
export const foliageUniforms = {
  uFolTime: { value: 0 },
  uWind: { value: 1 },
};

const canvas = (w: number, h = w) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const toTex = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
};
const hsl = (h: number, s: number, l: number) => `hsl(${h.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%)`;

// ---- Painted foliage ----------------------------------------------------------------

/** One palmate plane-tree leaf (five pointed lobes) at the origin, pointing up -y. */
function planeLeafPath(g: CanvasRenderingContext2D, size: number) {
  g.beginPath();
  const lobes = [-1.25, -0.62, 0, 0.62, 1.25];
  const pts: [number, number][] = [];
  for (let i = 0; i < lobes.length; i++) {
    const a = lobes[i] - Math.PI / 2;
    const len = size * (i === 2 ? 1 : i === 1 || i === 3 ? 0.88 : 0.62);
    pts.push([Math.cos(a) * len, Math.sin(a) * len]);
    if (i < lobes.length - 1) {
      const am = (lobes[i] + lobes[i + 1]) / 2 - Math.PI / 2;
      pts.push([Math.cos(am) * size * 0.42, Math.sin(am) * size * 0.42]);
    }
  }
  g.moveTo(0, size * 0.18);
  for (const [x, y] of pts) g.lineTo(x, y);
  g.closePath();
}

/** Four leaf-cluster variants in a 2x2 atlas, each a spray of leaves on twigs. */
function planeLeafAtlas() {
  const S = 1024, H = S / 2, c = canvas(S), g = c.getContext('2d')!;
  const r = rng(71);
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * H, oy = Math.floor(v / 2) * H;
    g.save();
    g.beginPath();
    g.rect(ox, oy, H, H);
    g.clip();
    const cx = ox + H / 2, cy = oy + H / 2;
    // Twigs from the lower middle, fanning out.
    g.strokeStyle = '#5b4a36';
    g.lineCap = 'round';
    const tips: [number, number][] = [];
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k / 5 - 0.5) * 2.6 + (r() - 0.5) * 0.3;
      const len = H * (0.28 + r() * 0.14);
      const x1 = cx + Math.cos(a) * len, y1 = cy + 40 + Math.sin(a) * len;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(cx, cy + 70);
      g.quadraticCurveTo(cx + Math.cos(a) * len * 0.4, cy + 40 + Math.sin(a) * len * 0.6, x1, y1);
      g.stroke();
      tips.push([x1, y1]);
    }
    // Leaves: back (darker) to front (lighter), denser toward the middle.
    const n = 62;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      let x: number, y: number;
      if (r() < 0.55) {
        const tip = tips[Math.floor(r() * tips.length)];
        x = tip[0] + (r() - 0.5) * 70;
        y = tip[1] + (r() - 0.5) * 70;
      } else {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * H * 0.34;
        x = cx + Math.cos(a) * d;
        y = cy + Math.sin(a) * d * 0.85;
      }
      const size = 58 + r() * 36;
      const rot = (r() - 0.5) * 2.2 + Math.atan2(y - cy, x - cx) * 0.4;
      const hue = 96 + r() * 18, sat = 34 + r() * 16, lig = 15 + t * 14 + r() * 7;
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      // A short petiole.
      g.strokeStyle = '#6e7a3a';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, size * 0.18);
      g.lineTo(0, size * 0.55);
      g.stroke();
      planeLeafPath(g, size);
      const grad = g.createLinearGradient(-size, -size, size, size);
      grad.addColorStop(0, hsl(hue, sat, lig + 7));
      grad.addColorStop(1, hsl(hue + 4, sat - 6, lig - 4));
      g.fillStyle = grad;
      g.fill();
      // Main veins.
      g.strokeStyle = hsl(hue - 6, sat - 10, lig + 14);
      g.globalAlpha = 0.55;
      g.lineWidth = 1.4;
      for (const a of [-1.25, -0.62, 0, 0.62, 1.25]) {
        g.beginPath();
        g.moveTo(0, size * 0.1);
        g.lineTo(Math.cos(a - Math.PI / 2) * size * 0.75, Math.sin(a - Math.PI / 2) * size * 0.75);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.restore();
    }
    g.restore();
  }
  return toTex(c);
}

/** A pinnate palm leaf along u (base at u=0), leaflets swept toward the tip. */
function palmFrondTexture() {
  const W = 1024, H = 256, c = canvas(W, H), g = c.getContext('2d')!;
  const r = rng(83);
  const mid = H / 2;
  g.lineCap = 'round';
  for (let x = 40; x < W - 8; x += 6) {
    const t = x / W;
    // Leaflets are longest in the middle of the frond and short spines at the base.
    const len = (t < 0.12 ? 0.25 + t * 4 : 1 - Math.pow(t, 2.2) * 0.85) * (H * 0.5) * (0.9 + r() * 0.15);
    for (const side of [-1, 1]) {
      const sweep = 0.75 + r() * 0.2;
      const x1 = x + Math.cos(sweep) * len, y1 = mid + side * Math.sin(sweep) * len;
      const lig = 17 + r() * 11;
      g.strokeStyle = t < 0.12 ? hsl(70, 25, 34) : hsl(98 + r() * 14, 26 + r() * 12, lig);
      // Leaflets are folded strips: wide enough to survive mipmapping as a solid fringe.
      g.lineWidth = t < 0.12 ? 2.5 : 10 + r() * 5;
      g.beginPath();
      g.moveTo(x, mid);
      g.quadraticCurveTo(x + len * 0.3, mid + side * len * 0.55, x1, y1);
      g.stroke();
      // A paler midrib on each leaflet.
      if (t >= 0.12 && r() < 0.6) {
        g.strokeStyle = hsl(85, 30, lig + 14);
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x, mid);
        g.quadraticCurveTo(x + len * 0.3, mid + side * len * 0.55, x1, y1);
        g.stroke();
      }
    }
  }
  // The rachis, thick at the base.
  for (let x = 0; x < W - 10; x += 2) {
    const t = x / W;
    g.fillStyle = hsl(62, 30, 42 - t * 8);
    const w = 9 * (1 - t) + 2;
    g.fillRect(x, mid - w / 2, 3, w);
  }
  const t = toTex(c);
  return t;
}

/** Upright sprays of scale-like cypress foliage on a tall card. */
function cypressTexture() {
  const W = 256, H = 512, c = canvas(W, H), g = c.getContext('2d')!;
  const r = rng(97);
  for (let i = 0; i < 260; i++) {
    // Denser and wider in the middle of the card, ragged at the edges.
    const y = 20 + r() * (H - 40);
    const spread = Math.sin((y / H) * Math.PI) * W * 0.42;
    const x = W / 2 + (r() - 0.5) * 2 * spread;
    const len = 18 + r() * 26;
    const a = -Math.PI / 2 + (r() - 0.5) * 0.9;
    const lig = 13 + r() * 12;
    g.strokeStyle = hsl(118 + r() * 20, 30 + r() * 12, lig);
    g.lineWidth = 5 + r() * 4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
    // Side scales.
    g.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      const s = (k + 1) / 4;
      const bx = x + Math.cos(a) * len * s, by = y + Math.sin(a) * len * s;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(bx + Math.cos(a + side * 0.9) * 8, by + Math.sin(a + side * 0.9) * 8);
        g.stroke();
      }
    }
  }
  return toTex(c);
}

/** Grass blades rising from the bottom edge of the card, some green, some sun-dried. */
function grassTexture() {
  const W = 512, H = 256, c = canvas(W, H), g = c.getContext('2d')!;
  const r = rng(113);
  g.lineCap = 'round';
  for (let i = 0; i < 120; i++) {
    const x = 10 + r() * (W - 20);
    const h = H * (0.35 + r() * 0.6);
    const bend = (r() - 0.5) * h * 0.6;
    const dry = r() < 0.06;
    const lig = 34 + r() * 14 + (dry ? 8 : 0);
    const col = dry ? hsl(52 + r() * 10, 32, lig) : hsl(98 + r() * 16, 34 + r() * 10, lig);
    // Each blade tapers: draw it as a few strokes of falling width.
    for (let k = 0; k < 3; k++) {
      const t0 = k / 3, t1 = (k + 1) / 3;
      g.strokeStyle = col;
      g.lineWidth = 9 * (1 - t0 * 0.75);
      g.beginPath();
      g.moveTo(x + bend * t0 * t0, H - h * t0);
      g.lineTo(x + bend * t1 * t1, H - h * t1);
      g.stroke();
    }
  }
  return toTex(c);
}

// ---- Materials ----------------------------------------------------------------------

export type FoliageKind = 'leaves' | 'frond' | 'cypress' | 'grass';

/**
  The foliage shader: wind, translucency and tint. `tipSway` bends geometry by
  how far along the frond it is (uv.x), for palms; otherwise cards drift as a
  whole with a small flutter.
*/
function patchFoliage(mat: THREE.MeshStandardMaterial, kind: FoliageKind) {
  // Palm fronds bend from the crown (uv.x runs along them), grass from the ground (uv.y up the blades).
  const tipWeight = kind === 'frond' ? 'uv.x * uv.x' : kind === 'grass' ? 'uv.y * uv.y' : '';
  mat.onBeforeCompile = (s) => {
    s.uniforms.uFolTime = foliageUniforms.uFolTime;
    s.uniforms.uWind = foliageUniforms.uWind;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFolTime;\nuniform float uWind;\nvarying vec3 vFolW;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
          float t = uFolTime;
          // Slow gusts that roll across town, and quick flutter per leaf.
          float gust = 0.6 + 0.4 * sin(t * 0.35 + wp.x * 0.021 + wp.z * 0.017);
          float ph = wp.x * 0.37 + wp.z * 0.29;
          vec3 sway = vec3(sin(t * 1.3 + ph), 0.0, cos(t * 1.1 + ph * 1.3)) * gust;
          vec3 flutter = vec3(sin(t * 6.3 + ph * 5.1), sin(t * 7.1 + ph * 4.3), cos(t * 5.7 + ph * 6.7));
          ${tipWeight === ''
            ? 'transformed += (sway * 0.05 + flutter * 0.018) * uWind;'
            : `float w = ${tipWeight}; transformed += (sway * ${kind === 'grass' ? '0.07' : '0.22'} + flutter * ${kind === 'grass' ? '0.012' : '0.03'}) * w * uWind;`}
          vFolW = wp;
        }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFolW;\nfloat folHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          // Each tree a slightly different green: noise over the ground plane, a few meters across.
          vec2 cell = floor(vFolW.xz * 0.2);
          float v = mix(folHash(cell), folHash(cell + 1.0), 0.5);
          diffuseColor.rgb *= mix(vec3(0.9, 0.94, 0.86), vec3(1.08, 1.05, 0.95), v);
          // Mip levels average leaves with gaps: restore coverage so far crowns stay full.
          float lod = max(0.0, log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * ${kind === 'cypress' || kind === 'grass' ? '512.0' : '1024.0'}));
          diffuseColor.a *= 1.0 + lod * 0.28;
        }`,
      )
      // Clear texels are black, and the filter mixes them into thin blades: undo their share.
      .replace('#include <map_fragment>', `#include <map_fragment>\n${kind === 'grass' ? 'diffuseColor.rgb /= max(diffuseColor.a, 0.35);' : ''}`)
      // Two-sided cards keep the crown's outward normals on both faces.
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifndef FLAT_SHADED\nnormal = normalize(vNormal);\n#endif')
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        {
          // Sunlight through the leaves when you look toward the sun.
          float back = pow(max(dot(-geometryViewDir, directionalLights[0].direction), 0.0), 4.0);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[0].color * back * ${kind === 'cypress' ? '0.08' : kind === 'grass' ? '0.2' : '0.3'};
        }
        #endif`,
      );
  };
  mat.customProgramCacheKey = () => `foliage2-${kind}`;
  // Tree crowns open up in front of the camera (fade.ts), wider than a wall does; grass stays.
  if (kind === 'grass') mat.userData.noFade = true;
  else mat.userData.canopy = true;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
/** `tint` multiplies the leaves' own green, for silver, copper or flowering plants: one material for each tint. */
export function foliageMaterial(kind: FoliageKind, tint?: readonly [number, number, number]) {
  const key = tint ? `${kind}|${tint}` : kind;
  let m = matCache.get(key);
  if (!m) {
    const map = kind === 'leaves' ? planeLeafAtlas() : kind === 'frond' ? palmFrondTexture() : kind === 'grass' ? grassTexture() : cypressTexture();
    m = new THREE.MeshStandardMaterial({
      map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: kind === 'frond' ? 0.62 : kind === 'grass' ? 0.9 : 0.78, metalness: 0,
    });
    m.alphaToCoverage = true;
    patchFoliage(m, kind);
    if (tint) m.color.setRGB(...tint);
    matCache.set(key, m);
  }
  return m;
}

/**
  Grass tufts scattered over lawn rectangles: two crossed cards each, about
  knee-high to a dog. `skip` keeps them off paths; `y` gives the lawn height.
*/
export function grassTufts(seed: number, rects: readonly (readonly [number, number, number, number])[], y: (x: number, z: number) => number, perSqm = 0.55, skip?: (x: number, z: number) => boolean) {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), foliageMaterial('grass'));
  mesh.receiveShadow = true;
  sliced((function* () {
  const r = rng(seed);
  const b = new CardBuilder();
  const up = new THREE.Vector3(0, 1, 0);
  for (const [x0, x1, z0, z1] of rects) {
    const n = Math.round((x1 - x0) * (z1 - z0) * perSqm);
    for (let i = 0; i < n; i++) {
      if (i % 100 === 99) yield;
      const x = x0 + 0.4 + r() * (x1 - x0 - 0.8), z = z0 + 0.4 + r() * (z1 - z0 - 0.8);
      if (skip?.(x, z)) continue;
      const base = y(x, z) - 0.02;
      const h = 0.1 + r() * 0.14, w = 0.24 + r() * 0.22;
      const yaw = r() * Math.PI;
      for (const a of [yaw, yaw + Math.PI / 2]) {
        const dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2;
        const lean = (r() - 0.5) * 0.12;
        const ps = [
          new THREE.Vector3(x - dx, base, z - dz), new THREE.Vector3(x + dx, base, z + dz),
          new THREE.Vector3(x + dx + lean, base + h, z + dz), new THREE.Vector3(x - dx + lean, base + h, z - dz),
        ];
        const u0 = r() < 0.5 ? 0 : 0.5;
        b.quad(ps, [up, up, up, up], u0, 0, u0 + 0.5, 1);
      }
    }
  }
  yield;
  mesh.geometry = b.geometry();
  })());
  return mesh;
}

const shrubGeos = new Map<string, THREE.BufferGeometry>();
const coreGeo = new THREE.SphereGeometry(1, 12, 8);
const coreMats = new Map<string, THREE.MeshStandardMaterial>();
/**
  A leafy bush for planters and beds: a dark rounded core (so it never looks
  hollow) wrapped in leaf cards. `kind` 'cypress' gives the feathery sprays
  (tamarisk, rosemary). Geometry is shared between bushes of the same size.
*/
export function makeShrub(seed: number, rx: number, ry = rx * 0.85, kind: 'leaves' | 'cypress' = 'leaves') {
  const key = `${seed % 5}|${rx.toFixed(2)}|${ry.toFixed(2)}|${kind}`;
  let geo = shrubGeos.get(key);
  if (!geo) {
    const cards = Math.round(Math.min(64, Math.max(14, 30 * rx * ry / 0.09)));
    geo = shrubGeometry(rng(seed % 5 * 17 + 3), rx, ry, cards, Math.min(0.55, rx * (kind === 'cypress' ? 0.9 : 0.75)));
    shrubGeos.set(key, geo);
  }
  let coreMat = coreMats.get(kind);
  if (!coreMat) {
    coreMat = new THREE.MeshStandardMaterial({ color: kind === 'cypress' ? 0x44523a : 0x2f4a27, roughness: 0.95 });
    coreMats.set(kind, coreMat);
  }
  const g = new THREE.Group();
  const core = new THREE.Mesh(coreGeo, coreMat);
  // The feathery sprays are sparse: a smaller core stays hidden inside them.
  const k = kind === 'cypress' ? 0.45 : 0.72;
  core.scale.set(rx * k, ry * k, rx * k);
  core.castShadow = true;
  g.add(core);
  const leaves = new THREE.Mesh(geo, foliageMaterial(kind));
  // Small pot shrubs let the core cast their shadow: it reads the same at that size and
  // saves a shadow draw per bake chunk.
  leaves.castShadow = rx >= 0.6;
  leaves.receiveShadow = true;
  g.add(leaves);
  return g;
}
