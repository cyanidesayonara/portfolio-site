/*
  Generated ground floors: shop windows, sign boards, awnings, hanging signs, roller shutters
  and front doors for the procedural blocks (layout.ts). Shapes are a few boxes; the detail
  (joinery, door panels, stripes) is drawn in the shaders, and the shop interiors come from
  `patchWindowGlass` (facadeShaders.ts). One material and one instanced mesh per kind of part:
  colors, trades and sign texts are picked per instance (shopTrades.ts `encode`).
*/
import * as THREE from 'three';
import { wearUniform } from './wear';
import { NOISE, facadeUniforms, patch, patchWindowGlass } from './facadeShaders';
import { M } from './models';
import type { InstanceSink } from './layout';
import { emitArt } from './streetArt';
import { PIECES, PIECE_W } from './sideWalls';
import { NOTICES, SIGN_LIST, TRADES, encode, signIndex, spotHash, tradeAt, type Trade } from './shopTrades';

const CELL_W = 512, CELL_H = 96, COLS = 2, ROWS = Math.ceil(SIGN_LIST.length / COLS);
const SANS = "'Bricolage Grotesque Variable', 'Bricolage Grotesque', system-ui, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const paint = () => { draw(c.getContext('2d')!); t.needsUpdate = true; };
  paint();
  document.fonts?.ready.then(paint).catch(() => {});
  return t;
}

const signAtlas = () => canvasTexture(CELL_W * COLS, CELL_H * ROWS, (g) => {
  SIGN_LIST.forEach((s, i) => {
    const x = (i % COLS) * CELL_W, y = Math.floor(i / COLS) * CELL_H;
    g.fillStyle = s.bg;
    g.fillRect(x, y, CELL_W, CELL_H);
    g.strokeStyle = s.fg;
    g.globalAlpha = 0.45;
    g.lineWidth = 2;
    g.strokeRect(x + 9, y + 9, CELL_W - 18, CELL_H - 18);
    g.globalAlpha = 1;
    g.fillStyle = s.fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = s.serif ? `italic 700 52px ${SERIF}` : `800 52px ${SANS}`;
    g.fillText(s.title, x + CELL_W / 2, y + CELL_H / 2 + 3, CELL_W - 50);
  });
});

/** One pictogram per trade, drawn in a 128 px cell. */
const ICONS: Record<Trade, (g: CanvasRenderingContext2D) => void> = {
  bakery: (g) => { g.beginPath(); g.ellipse(64, 70, 42, 24, -0.3, 0, 7); g.fill(); cut(g, () => { for (const x of [44, 62, 80]) { g.moveTo(x - 6, 78 - (x - 62) * 0.3); g.lineTo(x + 6, 56 - (x - 62) * 0.3); } }); },
  fruit: (g) => { g.beginPath(); g.arc(50, 72, 25, 0, 7); g.arc(76, 72, 25, 0, 7); g.fill(); g.beginPath(); g.ellipse(74, 36, 15, 7, -0.6, 0, 7); g.fill(); },
  books: (g) => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(64 + s * 3, 44); g.quadraticCurveTo(64 + s * 24, 28, 64 + s * 44, 40); g.lineTo(64 + s * 44, 90); g.quadraticCurveTo(64 + s * 24, 80, 64 + s * 3, 94); g.fill(); } },
  clothes: (g) => { g.beginPath(); [[46, 28], [22, 44], [32, 62], [42, 56], [42, 100], [86, 100], [86, 56], [96, 62], [106, 44], [82, 28], [64, 40]].forEach(([x, y]) => g.lineTo(x, y)); g.fill(); },
  bar: (g) => { g.beginPath(); g.moveTo(38, 26); g.lineTo(90, 26); g.quadraticCurveTo(88, 66, 68, 68); g.lineTo(68, 94); g.lineTo(84, 100); g.lineTo(44, 100); g.lineTo(60, 94); g.lineTo(60, 68); g.quadraticCurveTo(40, 66, 38, 26); g.fill(); },
  hair: (g) => { g.lineWidth = 9; g.beginPath(); g.moveTo(42, 24); g.lineTo(80, 80); g.moveTo(86, 24); g.lineTo(48, 80); g.stroke(); g.lineWidth = 7; for (const x of [40, 88]) { g.beginPath(); g.arc(x, 90, 13, 0, 7); g.stroke(); } },
  pharmacy: (g) => { g.fillRect(50, 24, 28, 80); g.fillRect(24, 50, 80, 28); },
  hardware: (g) => { g.lineWidth = 10; g.beginPath(); g.arc(42, 64, 17, 0, 7); g.stroke(); g.fillRect(58, 59, 50, 10); g.fillRect(84, 66, 8, 16); g.fillRect(98, 66, 8, 13); },
  fish: (g) => { g.beginPath(); g.ellipse(54, 64, 34, 19, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(80, 64); g.lineTo(108, 44); g.lineTo(108, 84); g.fill(); },
  flowers: (g) => { for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(64 + Math.cos(i * 1.047) * 20, 50 + Math.sin(i * 1.047) * 20, 12, 0, 7); g.fill(); } g.fillRect(61, 70, 6, 38); },
  pets: (g) => { g.beginPath(); g.ellipse(64, 78, 24, 19, 0, 0, 7); g.fill(); for (const [x, y] of [[36, 54], [54, 38], [74, 38], [92, 54]]) { g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); } },
  grocery: (g) => { g.beginPath(); g.moveTo(28, 58); g.lineTo(100, 58); g.lineTo(90, 100); g.lineTo(38, 100); g.fill(); g.lineWidth = 6; g.beginPath(); g.arc(64, 58, 28, Math.PI, 0); g.stroke(); },
};
const cut = (g: CanvasRenderingContext2D, path: () => void) => {
  const s = g.strokeStyle;
  g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 5;
  g.beginPath(); path(); g.stroke();
  g.strokeStyle = s;
};
const iconAtlas = () => canvasTexture(512, 384, (g) => {
  TRADES.forEach((t, i) => {
    const { bg, fg } = SIGN_LIST[signIndex(i, 0)];
    g.save();
    g.translate((i % 4) * 128, Math.floor(i / 4) * 128);
    g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
    g.fillStyle = g.strokeStyle = fg;
    ICONS[t](g);
    g.restore();
  });
});

/** Varyings the parts share: the geometry's own uv, position and normal, plus the encoded number. */
export function partPatch(mat: THREE.MeshStandardMaterial, key: string, axis: 0 | 2, color: string, extra: [string, string][] = []) {
  patch(mat, `shop-${key}`, (s) => {
    s.uniforms.uShopLight = facadeUniforms.uShopLight;
    s.uniforms.uWear = wearUniform;
    const vars = 'varying vec2 vPuv; varying vec3 vPpos; varying vec3 vPnor; varying float vPk; varying vec3 vPseed; varying float vPw;';
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${vars}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        {
          mat4 wm = modelMatrix;
          #ifdef USE_INSTANCING
            wm = modelMatrix * instanceMatrix;
          #endif
          vPuv = uv; vPpos = position; vPnor = normal; vPseed = wm[3].xyz;
          vPk = (length(wm[${axis}].xyz) - 1.0) * 64.0;
          vPw = length(wm[0].xyz);
        }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uShopLight;\nuniform sampler2D uWear;\n${vars}\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ float k = floor(vPk + 0.5);\n${color}\n}`);
    for (const [at, code] of extra) s.fragmentShader = s.fragmentShader.replace(`#include <${at}>`, `#include <${at}>\n${code}`);
  });
  return mat;
}

/** Atlas lookup with the cell's own derivatives, so mip levels do not jump between cells. */
const atlasColor = (cols: number, rows: number) => `
  vec2 cell = vec2(mod(k, ${cols}.0), ${rows - 1}.0 - floor(k / ${cols}.0));
  vec2 guv = clamp(vPuv, 0.01, 0.99);
  vec2 sc = vec2(${(1 / cols).toFixed(6)}, ${(1 / rows).toFixed(6)});
  vec3 paint = textureGrad(uAtlas, (cell + guv) * sc, dFdx(vPuv) * sc, dFdy(vPuv) * sc).rgb;`;

function atlasMaterial(key: string, texture: () => THREE.Texture, cols: number, rows: number, axis: 0 | 2, front: string) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const uAtlas = { value: texture() };
  partPatch(mat, key, axis, `
    ${atlasColor(cols, rows)}
    // Some boards are newer than others: the sun bleaches the old ones, and grime runs down from their top edge.
    vec2 sp = vec2(vPpos.x + vPpos.z, vPpos.y) * length(vec2(vPw, 0.35)) + vPseed.xz * vec2(0.73, 0.41) + vPseed.zy * 0.37;
    vec4 wa = texture2D(uWear, sp / 2.3), wb = texture2D(uWear, sp / vec2(1.1, 4.6) + 0.3);
    float age = fract(sin(dot(floor(vPseed.xz * 4.0), vec2(12.9898, 78.233))) * 43758.5453);
    paint = mix(paint, vec3(dot(paint, vec3(0.3, 0.5, 0.2))) * 0.82 + 0.1, age * age * (0.34 + 0.3 * wa.r));
    paint *= 1.0 - (0.16 + 0.3 * age) * smoothstep(0.35, 0.75, wb.r) * vPuv.y - 0.3 * age * wa.a - 0.25 * age * wa.g;
    diffuseColor.rgb = ${front} ? paint : vec3(0.05, 0.05, 0.055);`, [
    // Signs are lit after dark: nothing by day, a soft wash when the shop lights matter.
    ['emissivemap_fragment', 'totalEmissiveRadiance += diffuseColor.rgb * max(uShopLight - 0.3, 0.0) * 1.5;'],
  ]);
  const chained = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    chained.call(mat, s, r);
    s.uniforms.uAtlas = uAtlas;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uAtlas;');
  };
  return mat;
}

export function merge(parts: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  for (const p of parts) {
    const g = p.index ? p.toNonIndexed() : p;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
/** A wall-mounted part without the faces against the wall, which would show through a cut-away building. */
export function noBack(g: THREE.BufferGeometry) {
  const s = g.index ? g.toNonIndexed() : g;
  const nz = s.attributes.normal, out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = s.attributes[name], v: number[] = [];
    for (let i = 0; i < a.count; i++) {
      if (nz.getZ(i) < -0.9) continue;
      for (let j = 0; j < a.itemSize; j++) v.push(a.getComponent(i, j));
    }
    out.setAttribute(name, new THREE.Float32BufferAttribute(v, a.itemSize));
  }
  return out;
}
export const boxAt = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  return g.translate(x, y, z);
};

const SIGN_W = 2.9, SIGN_H = SIGN_W * CELL_H / CELL_W, DOOR_W = 1.3, DOOR_H = 2.6;

let parts: ReturnType<typeof makeParts> | undefined;
function makeParts() {
  const glass = new THREE.MeshStandardMaterial({ color: 0x354d66, roughness: 0.06, metalness: 0.1, envMapIntensity: 0.9 });
  patchWindowGlass(glass, { width: 1, height: 2.75, centerY: 1.4, shop: true });
  const awning = partPatch(new THREE.MeshStandardMaterial({ roughness: 0.92, side: THREE.DoubleSide }), 'awning', 2, `
    float hue = floor(k * 0.5);
    vec3 cloth = hue < 0.5 ? vec3(0.028, 0.147, 0.078) : hue < 1.5 ? vec3(0.254, 0.028, 0.025) : hue < 2.5 ? vec3(0.023, 0.102, 0.392)
      : hue < 3.5 ? vec3(0.462, 0.162, 0.013) : vec3(0.047, 0.047, 0.06);
    // Odd numbers are striped with cream; stripes average out once they are too fine to see.
    float sx = (vPpos.x + 0.5) * floor(vPw / 0.36) * 0.5;
    float w = max(fwidth(sx), 1e-4);
    float stripe = clamp((abs(fract(sx) - 0.5) - 0.25) / w + 0.5, 0.0, 1.0);
    if (mod(k, 2.0) > 0.5) cloth = mix(cloth, vec3(0.80, 0.76, 0.66), mix(stripe, 0.5, clamp(w * 1.5 - 0.5, 0.0, 1.0)));
    cloth *= 0.86 + 0.14 * facNoise(vPseed.xz + vPpos.xz * vec2(vPw, 1.0) * 3.0);
    vec4 aw = texture2D(uWear, vec2(vPpos.x * vPw + vPseed.x + vPseed.z, vPpos.z) / 2.6);
    cloth = mix(cloth, vec3(dot(cloth, vec3(0.34))) + 0.03, 0.3 * aw.r) * (1.0 - 0.3 * aw.g - 0.25 * aw.a);
    diffuseColor.rgb = cloth * (vPpos.z > 1.02 && vPpos.y < -0.36 ? 0.7 : 1.0);`);
  const roller = partPatch(new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.35 }), 'roller', 2, `
    vec3 tone = k < 0.5 ? vec3(0.33, 0.35, 0.37) : k < 1.5 ? vec3(0.52, 0.51, 0.47) : k < 2.5 ? vec3(0.06, 0.13, 0.11)
      : k < 3.5 ? vec3(0.07, 0.12, 0.2) : vec3(0.2, 0.075, 0.05);
    float y = vPpos.y;
    if (abs(vPpos.x) > 0.475 || y > 1.2) tone *= 0.62; // side rails and the housing
    else if (y < -1.42) tone *= 0.5; // bottom bar
    else {
      float sy = (y + 2.0) * 11.0, f = fract(sy);
      float slat = mix(0.62, 1.08, smoothstep(0.0, 0.35, f)) - 0.08 * smoothstep(0.6, 1.0, f);
      tone *= mix(0.86, slat, clamp(1.0 - fwidth(sy) * 1.5, 0.0, 1.0));
      if (length(vec2(vPpos.x * vPw, (y + 1.28))) < 0.05) tone = vec3(0.03); // lock
    }
    // Street dirt along the bottom and streaks from the housing.
    float dirt = facFbm(vec2(vPpos.x * vPw * 2.0, y * 0.7) + vPseed.xz);
    tone = mix(tone, vec3(0.12, 0.10, 0.08), smoothstep(-0.4, -1.5, y) * dirt * 0.7);
    // Scratched, bleached and rusting, each in its own way.
    vec2 ruv = vec2(vPpos.x * vPw + vPseed.x * 0.73 + vPseed.z * 0.41, y);
    vec4 rw = texture2D(uWear, ruv / 3.1), rb = texture2D(uWear, ruv / 8.3 + 0.21);
    tone *= 0.82 + 0.34 * rb.r;
    tone = mix(tone, vec3(0.16, 0.13, 0.1), 0.55 * rw.g * (0.4 + rb.r));
    // Rust starts at the bottom bar and in the scratches, and runs.
    float rust = 0.35 * rw.a * smoothstep(0.5, 0.7, rb.r) + 0.22 * rw.g * smoothstep(0.55, 0.75, rb.r) + 0.8 * smoothstep(0.5, 0.68, rw.r) * smoothstep(-1.1, -1.5, y);
    tone = mix(tone, vec3(0.13, 0.062, 0.03), min(0.7, rust));
    diffuseColor.rgb = tone * (0.88 + 0.2 * dirt);`);
  const door = partPatch(new THREE.MeshStandardMaterial({ roughness: 0.6 }), 'door', 2, `
    vec3 wood = k < 0.5 ? vec3(0.13, 0.058, 0.028) : k < 1.5 ? vec3(0.016, 0.07, 0.05) : k < 2.5 ? vec3(0.03, 0.07, 0.14)
      : k < 3.5 ? vec3(0.23, 0.11, 0.05) : k < 4.5 ? vec3(0.17, 0.028, 0.028) : vec3(0.36, 0.38, 0.36);
    vec2 p = vec2(vPuv.x * ${DOOR_W.toFixed(2)}, vPuv.y * ${DOOR_H.toFixed(2)});
    float lx = mod(p.x, 0.65);
    vec2 e = vec2(min(lx, 0.65 - lx), 0.0);
    if (vPnor.z > 0.5) {
      wood *= 0.9 + 0.2 * facNoise(vec2(p.x * 30.0, p.y * 2.0) + vPseed.xz);
      if (p.y > 2.14) { // fanlight with an iron grille
        bool bar = e.x < 0.05 || p.y < 2.2 || p.y > 2.54 || abs(fract(p.x * 6.15) - 0.5) < 0.07;
        wood = bar ? wood * 0.6 : vec3(0.05, 0.065, 0.08);
      } else {
        // Two leaves, each with a tall panel over a short one: light top edge, dark lower edge.
        float bot = p.y > 0.82 ? 0.92 : 0.16, top = p.y > 0.82 ? 2.02 : 0.76;
        float d = min(e.x - 0.09, min(p.y - bot, top - p.y));
        if (d > 0.0 && d < 0.03) wood *= (top - p.y) < 0.035 ? 0.45 : (p.y - bot) < 0.035 ? 1.6 : 0.7;
        else if (d >= 0.03) wood *= 1.12;
        if (e.x < 0.008) wood *= 0.3;
        if (p.y < 0.1) wood *= 0.6;
        if (length(p - vec2(0.72, 1.05)) < 0.035) wood = vec3(0.62, 0.42, 0.14); // brass knob
        if (abs(p.y - 1.25) < 0.02 && abs(p.x - 0.33) < 0.12) wood = vec3(0.62, 0.42, 0.14); // letter slot
      }
    }
    diffuseColor.rgb = wood;`);
  const named = (name: string, g: THREE.BufferGeometry) => { g.name = name; return g; }; // tools/front-spots.mjs looks for these
  return {
    glass, awning, roller, door,
    sign: atlasMaterial('sign', signAtlas, COLS, ROWS, 2, 'vPnor.z > 0.5'),
    blade: atlasMaterial('blade', iconAtlas, 4, 3, 0, 'abs(vPnor.x) > 0.5 && abs(vPpos.y) < 0.29'),
    stone: M(0xc9c0b0, 0.88),
    glassGeo: named('front-shop', noBack(new THREE.BoxGeometry(1, 2.75, 0.08))),
    signGeo: noBack(new THREE.BoxGeometry(SIGN_W, SIGN_H, 0.07).translate(0, 0, 0.035)),
    // A sloping sheet with a hanging edge, hinged on the wall at y = 0.
    awningGeo: merge([boxAt(1, 0.03, 1.12, 0, -0.17, 0.53, 0.3), boxAt(1, 0.2, 0.02, 0, -0.42, 1.06)]),
    bladeGeo: merge([boxAt(0.05, 0.58, 0.58, 0, 0, 0.42), boxAt(0.03, 0.03, 0.72, 0, 0.32, 0.36)]),
    rollerGeo: named('front-roller', noBack(merge([boxAt(1, 2.72, 0.05, 0, -0.14, 0), boxAt(1.03, 0.3, 0.22, 0, 1.36, 0.06)]))),
    doorGeo: named('front-door', noBack(new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.06))),
    surroundGeo: noBack(merge([
      boxAt(0.18, DOOR_H + 0.05, 0.14, -(DOOR_W / 2 + 0.09), 0, 0.03),
      boxAt(0.18, DOOR_H + 0.05, 0.14, DOOR_W / 2 + 0.09, 0, 0.03),
      boxAt(DOOR_W + 0.5, 0.22, 0.2, 0, DOOR_H / 2 + 0.12, 0.06),
      boxAt(DOOR_W + 0.3, 0.06, 0.3, 0, -DOOR_H / 2 - 0.02, 0.1),
    ])),
  };
}

export interface Bay {
  kind: 'shop' | 'closed' | 'door';
  /** Position along the face and world spot, for steady per-bay choices. */
  bay: number; seed: number; x: number; z: number;
  pitch: number;
  /** Which way the wall faces, as a turn about y. */
  ry: number;
  /** A quest shop with a hand-placed sign: its trade is fixed and it gets no board of its own. */
  fixed?: Trade;
  /** Trades of the hand-placed shops on this block, not to be repeated. */
  taken?: Trade[];
  /** A hand-placed sign covers this bay's board. */
  noSign?: boolean;
  awning?: number;
  blade?: boolean;
}

export function emitGroundBay(
  inst: InstanceSink, b: Bay,
  at: (along: number, y: number, out: number, sx?: number, sy?: number, sz?: number) => THREE.Matrix4,
) {
  const p = (parts ??= makeParts());
  const h = (salt: number) => spotHash(b.x, b.z, salt);
  const width = b.pitch * 0.82, fit = Math.min(1, width / SIGN_W);
  const trade = b.fixed ? TRADES.indexOf(b.fixed) : tradeAt(b.seed, b.bay, b.taken);
  const sign = (k: number, y: number, out: number, size: number, off = 0) =>
    inst.add('shopSign', p.signGeo, p.sign, at(off, y, out, size, size, encode(k)), false);
  const board = !b.noSign && !b.fixed;
  if (b.kind === 'shop') {
    inst.add('shopGlass', p.glassGeo, p.glass, at(0, 1.4, 0.04, width, 1, encode(trade)), false);
    if (board) sign(signIndex(trade, Math.floor(h(1) * 3)), 3.52, 0, fit);
    if (b.awning !== undefined) inst.add('shopAwning', p.awningGeo, p.awning, at(0, 3.16, 0, b.pitch * 0.86, 1, encode(b.awning * 2 + (h(2) < 0.45 ? 1 : 0))));
    if (b.blade) inst.add('shopBlade', p.bladeGeo, p.blade, at(-b.pitch * 0.46, 3.55, 0, encode(trade)), false);
  } else if (b.kind === 'closed') {
    inst.add('shopRoller', p.rollerGeo, p.roller, at(0, 1.52, 0.04, width, 1, encode(Math.floor(h(3) * 5))), false);
    if (board && h(4) < 0.45) sign(signIndex(trade, Math.floor(h(1) * 3)), 3.52, 0, fit);
    if (h(7) < 0.42) {
      const m = at(0, 1.35, 0.072).elements;
      emitArt(inst, 'piece', Math.floor(h(8) * PIECES), [m[12], m[13], m[14]], b.ry, Math.min(1, (width * 0.93) / PIECE_W), true);
    } else if (h(4) > 0.9) sign(SIGN_LIST.length - NOTICES.length + (h(5) < 0.6 ? 0 : 1), 1.75, 0.065, 0.42, width * 0.12);
  } else {
    inst.add('doorLeaf', p.doorGeo, p.door, at(0, 1.33, 0.03, 1, 1, encode(Math.floor(h(6) * 6))), false);
    inst.add('doorStone', p.surroundGeo, p.stone, at(0, 1.33, 0.02), false);
  }
}

/** A shop's name painted large on a party wall. */
export function emitWallAdvert(
  inst: InstanceSink, sign: number,
  mtx: (x: number, y: number, z: number, ry: number, sx: number, sy: number, sz: number) => THREE.Matrix4,
  [x, y, z]: [number, number, number], ry: number,
) {
  const p = (parts ??= makeParts());
  inst.add('shopSign', p.signGeo, p.sign, mtx(x, y, z, ry, 2.1, 2.1, encode(sign)), false);
}
