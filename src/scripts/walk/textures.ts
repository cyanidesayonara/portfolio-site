/*
  Procedural canvas textures for the seafront level. Nothing is loaded from
  disk: panots, sand, asphalt, deck planks, masonry and the sea's ripples are
  all drawn here, the way Path of Leash Resistance draws everything in code.
*/
import { sliced } from './slices.ts';
import * as THREE from 'three';
import { drawBeachFromAbove, drawSeaLife } from './underpassArt';

const canvas = (w: number, h = w) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

// Small deterministic PRNG so textures look the same on every load.
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A district's own numbers, from the start for every build: its streets look the same on every visit and by every way in. */
export const ownRng = (id: string) => rng([...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261));

/*
  A height (bump) canvas: it is drawn here and read back once with getImageData for the
  normal and roughness maps, so it lives in CPU memory (willReadFrequently) instead of
  paying for a GPU readback, and its pixels are read only once (heightPixels).
*/
const heightCanvas = (w: number, h = w) => {
  const c = canvas(w, h);
  c.getContext('2d', { willReadFrequently: true });
  return c;
};
const heightCache = new WeakMap<HTMLCanvasElement, Uint8ClampedArray>();
function heightPixels(c: HTMLCanvasElement) {
  let px = heightCache.get(c);
  if (!px) {
    px = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    heightCache.set(c, px);
  }
  return px;
}

const tex = (c: HTMLCanvasElement, repeat = 1, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const texCache = new Map<string, unknown>();
function memo<T>(key: string, build: () => T): T {
  let v = texCache.get(key) as T | undefined;
  if (!v) {
    v = build();
    texCache.set(key, v);
  }
  return v;
}
function cloneTex(t: THREE.CanvasTexture): THREE.CanvasTexture {
  const c = t.clone();
  c.needsUpdate = true;
  return c;
}

const speckle = (g: CanvasRenderingContext2D, w: number, h: number, n: number, colors: string[], rMax: number, r: () => number) => {
  // Same random sequence as one fillStyle switch per dot, but drawn color by color: setting
  // fillStyle thousands of times was most of the cost of the big ground textures.
  const dots: number[][] = colors.map(() => []);
  for (let i = 0; i < n; i++) {
    const k = Math.floor(r() * colors.length);
    const s = 0.5 + r() * rMax;
    dots[k].push(r() * w, r() * h, s);
  }
  for (let k = 0; k < colors.length; k++) {
    const d = dots[k];
    if (!d.length) continue;
    g.fillStyle = colors[k];
    for (let i = 0; i < d.length; i += 3) g.fillRect(d[i], d[i + 1], d[i + 2], d[i + 2]);
  }
};

/** Convert a grayscale height canvas into a seamless wrapped tangent-space normal map. */
export function heightToNormalTexture(heightCanvas: HTMLCanvasElement, strength = 2.2): THREE.CanvasTexture {
  const w = heightCanvas.width, h = heightCanvas.height;
  const out = canvas(w, h);
  const t = tex(out, 1, false);
  sliced((function* () {
  const src = heightPixels(heightCanvas);
  const g = out.getContext('2d')!;
  const dst = g.createImageData(w, h);
  const d = dst.data;
  // One height byte per pixel, then a Sobel filter with the wrap-around precomputed per row
  // and column (the textures tile).
  const hv = new Float32Array(w * h);
  for (let i = 0, j = 0; i < hv.length; i++, j += 4) hv[i] = src[j] / 255;
  yield;
  for (let y = 0; y < h; y++) {
    if (y % 64 === 63) yield;
    const ru = ((y + h - 1) % h) * w, rc = y * w, rd = ((y + 1) % h) * w;
    for (let x = 0; x < w; x++) {
      const xl = x === 0 ? w - 1 : x - 1, xr = x === w - 1 ? 0 : x + 1;
      const tl = hv[ru + xl], tc = hv[ru + x], tr = hv[ru + xr];
      const l = hv[rc + xl], r = hv[rc + xr];
      const bl = hv[rd + xl], b = hv[rd + x], br = hv[rd + xr];
      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * tc + tr);
      const nx = -dx * strength, ny = -dy * strength, nz = 1;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const i = (y * w + x) * 4;
      d[i] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  g.putImageData(dst, 0, 0);
  })());
  return t;
}

/** Map a grayscale height canvas to a roughness texture (raised surfaces smoother, joints rougher). */
export function roughnessFromHeight(heightCanvas: HTMLCanvasElement, minRough = 0.62, maxRough = 0.96): THREE.CanvasTexture {
  const w = heightCanvas.width, h = heightCanvas.height;
  const out = canvas(w, h);
  const tx = tex(out, 1, false);
  sliced((function* () {
  const src = heightPixels(heightCanvas);
  yield;
  const g = out.getContext('2d')!;
  const dst = g.createImageData(w, h);
  const d = dst.data;
  for (let i = 0; i < src.length; i += 4) {
    const t = src[i] / 255;
    const v = Math.round((maxRough - t * (maxRough - minRough)) * 255);
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  g.putImageData(dst, 0, 0);
  })());
  return tx;
}

/*
  The sidewalk tile in Badalona's own street projects: gray cement, 20 x 20 cm, four square
  pads (panot de 4 pastilles). One canvas holds 8 x 8 tiles (1.6 m), each from a slightly
  different batch, the odd one replaced since. Returns color, normal and roughness maps.
*/
export function sidewalkTextures(base = '#bdbab3') {
  return memo(`sidewalk:${base}`, () => {
  const S = 512, n = 8, T = S / n, P = T / 2;
  const col = canvas(S), h = heightCanvas(S);
  const g = col.getContext('2d')!, hg = h.getContext('2d')!, r = rng(19);
  g.fillStyle = '#8b8780';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#303030';
  hg.fillRect(0, 0, S, S);
  const baseColor = new THREE.Color(base), tone = new THREE.Color();
  for (let ty = 0; ty < n; ty++) {
    for (let tx = 0; tx < n; tx++) {
      const swapped = r() < 0.05;
      tone.copy(baseColor).multiplyScalar(swapped ? 1.1 : 0.95 + r() * 0.08).offsetHSL((r() - 0.5) * 0.02, 0, 0);
      const hv = 196 + Math.floor((r() - 0.5) * 22);
      // The tile's body shows in the groove between its pads; the joints around it are darker.
      g.fillStyle = `#${tone.clone().multiplyScalar(0.77).getHexString()}`;
      g.fillRect(tx * T + 1.5, ty * T + 1.5, T - 3, T - 3);
      hg.fillStyle = '#6a6a6a';
      hg.fillRect(tx * T + 1.5, ty * T + 1.5, T - 3, T - 3);
      g.fillStyle = `#${tone.getHexString()}`;
      hg.fillStyle = `rgb(${hv},${hv},${hv})`;
      for (const oy of [0, 1]) for (const ox of [0, 1]) {
        g.fillRect(tx * T + ox * P + 3, ty * T + oy * P + 3, P - 6, P - 6);
        hg.fillRect(tx * T + ox * P + 3, ty * T + oy * P + 3, P - 6, P - 6);
      }
    }
  }
  speckle(g, S, S, 6000, ['rgba(62,58,52,0.12)', 'rgba(255,253,248,0.13)', 'rgba(105,98,88,0.10)'], 1.3, r);
  speckle(hg, S, S, 3600, ['rgba(120,120,120,0.18)', 'rgba(235,235,235,0.14)'], 1.3, r);
  return {
    map: tex(col, 1),
    normalMap: heightToNormalTexture(h, 1.8),
    roughnessMap: roughnessFromHeight(h, 0.7, 0.96),
    tileMeters: 1.6,
  };
  });
}

export function sandTextures() {
  return memo('sand', () => {
  const S = 512, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(11);
  g.fillStyle = '#e3cf9f';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#808080';
  hg.fillRect(0, 0, S, S);
  // Soft dunes of tone.
  for (let i = 0; i < 40; i++) {
    const x = r() * S, y = r() * S, rad = 40 + r() * 120;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    const warm = r() > 0.5;
    grd.addColorStop(0, warm ? 'rgba(240,214,160,0.35)' : 'rgba(196,170,120,0.22)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
  }
  speckle(g, S, S, 11000, ['rgba(120,96,60,0.25)', 'rgba(255,248,230,0.42)', 'rgba(90,80,70,0.18)'], 1.6, r);
  speckle(hg, S, S, 7000, ['rgba(90,90,90,0.24)', 'rgba(190,190,190,0.22)'], 1.5, r);
  // Wind ripples in both color and height.
  g.strokeStyle = 'rgba(150,120,76,0.11)';
  g.lineWidth = 2;
  hg.strokeStyle = 'rgba(220,220,220,0.28)';
  hg.lineWidth = 4;
  for (let y = 0; y < S; y += 16) {
    g.beginPath();
    hg.beginPath();
    for (let x = 0; x <= S; x += 16) {
      const py = y + Math.sin((x / S) * Math.PI * 2 * 2 + y * 0.25) * 3;
      if (x === 0) { g.moveTo(x, py); hg.moveTo(x, py); }
      else { g.lineTo(x, py); hg.lineTo(x, py); }
    }
    g.stroke();
    hg.stroke();
  }
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 1.9),
    roughnessMap: roughnessFromHeight(h, 0.78, 0.98),
  };
  });
}

export function sandTexture() {
  return sandTextures().map;
}

export function asphaltTextures() {
  return memo('asphalt', () => {
  const S = 256, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(5);
  g.fillStyle = '#474a52';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#808080';
  hg.fillRect(0, 0, S, S);
  // Subtle lengthwise tire-track wear bands.
  for (const [y, a] of [[68, 0.08], [188, 0.08]] as const) {
    g.fillStyle = `rgba(28,30,36,${a})`;
    g.fillRect(0, y - 22, S, 44);
    hg.fillStyle = 'rgba(165,165,165,0.28)';
    hg.fillRect(0, y - 22, S, 44);
  }
  speckle(g, S, S, 6500, ['rgba(20,20,24,0.35)', 'rgba(140,140,150,0.25)', 'rgba(90,90,96,0.3)'], 1.4, r);
  speckle(hg, S, S, 5500, ['rgba(70,70,70,0.26)', 'rgba(200,200,200,0.22)'], 1.4, r);
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 1.8),
    roughnessMap: roughnessFromHeight(h, 0.72, 0.96),
  };
  });
}

export function asphaltTexture() {
  return asphaltTextures().map;
}

export function ballastTextures() {
  const S = 256, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(61);
  g.fillStyle = '#7b7468';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#484848';
  hg.fillRect(0, 0, S, S);
  const tones = ['#968f82', '#827b6e', '#a79f92', '#6f695e', '#b2aa9c'];
  for (let i = 0; i < 420; i++) {
    const cx = r() * S, cy = r() * S, rad = 3.5 + r() * 5.5;
    const tone = tones[Math.floor(r() * tones.length)];
    const hv = 140 + Math.floor(r() * 95);
    for (const dx of [0, -S, S]) {
      for (const dy of [0, -S, S]) {
        g.fillStyle = tone;
        g.beginPath();
        hg.fillStyle = `rgb(${hv},${hv},${hv})`;
        hg.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + r() * 0.6;
          const rr = rad * (0.65 + r() * 0.45);
          const px = cx + dx + Math.cos(a) * rr, py = cy + dy + Math.sin(a) * rr;
          if (k === 0) { g.moveTo(px, py); hg.moveTo(px, py); }
          else { g.lineTo(px, py); hg.lineTo(px, py); }
        }
        g.closePath(); g.fill();
        hg.closePath(); hg.fill();
      }
    }
  }
  speckle(g, S, S, 2400, ['rgba(30,26,22,0.22)', 'rgba(255,250,240,0.14)'], 1.3, r);
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 2.6),
  };
}

export function brickTextures(base = '#9a5b42', joint = '#b9ae9c') {
  const cached = memo(`brick:${base}:${joint}`, () => {
    const S = 256, c = canvas(S), h = heightCanvas(S);
    const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(67);
    g.fillStyle = joint;
    g.fillRect(0, 0, S, S);
    hg.fillStyle = '#2e2e2e';
    hg.fillRect(0, 0, S, S);
    const rows = 8, cols = 4, rh = S / rows, cw = S / cols;
    const baseCol = new THREE.Color(base);
    for (let y = 0; y < rows; y++) {
      const off = y % 2 ? cw / 2 : 0;
      for (let x = -1; x <= cols; x++) {
        const bc = baseCol.clone().multiplyScalar(0.82 + r() * 0.34).offsetHSL((r() - 0.5) * 0.02, 0, 0);
        g.fillStyle = `#${bc.getHexString()}`;
        g.fillRect(x * cw + off + 2, y * rh + 2, cw - 4, rh - 4);
        const hv = 185 + Math.floor((r() - 0.5) * 32);
        hg.fillStyle = `rgb(${hv},${hv},${hv})`;
        hg.fillRect(x * cw + off + 2.5, y * rh + 2.5, cw - 5, rh - 5);
      }
    }
    speckle(g, S, S, 3500, ['rgba(35,24,18,0.16)', 'rgba(255,242,224,0.10)'], 1.4, r);
    speckle(hg, S, S, 2600, ['rgba(110,110,110,0.24)', 'rgba(235,235,235,0.18)'], 1.4, r);
    return {
      map: tex(c, 1),
      normalMap: heightToNormalTexture(h, 2.1),
      roughnessMap: roughnessFromHeight(h, 0.78, 0.96),
    };
  });
  return {
    map: cloneTex(cached.map),
    normalMap: cloneTex(cached.normalMap),
    roughnessMap: cloneTex(cached.roughnessMap),
  };
}

export function grassTextures(base = '#6b9446') {
  return memo(`grass:${base}`, () => {
  const S = 256, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(73);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#808080';
  hg.fillRect(0, 0, S, S);
  for (let i = 0; i < 24; i++) {
    const x = r() * S, y = r() * S, rad = 18 + r() * 44;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, r() > 0.5 ? 'rgba(130,168,78,0.22)' : 'rgba(72,108,44,0.20)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
  }
  for (let i = 0; i < 900; i++) {
    const x = r() * S, y = r() * S, len = 3 + r() * 5, tilt = (r() - 0.5) * 2.5;
    g.strokeStyle = r() > 0.45 ? 'rgba(155,190,94,0.35)' : 'rgba(60,92,36,0.35)';
    g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + tilt, y - len); g.stroke();
    hg.strokeStyle = r() > 0.5 ? 'rgba(210,210,210,0.28)' : 'rgba(90,90,90,0.24)';
    hg.lineWidth = 1.2;
    hg.beginPath(); hg.moveTo(x, y); hg.lineTo(x + tilt, y - len); hg.stroke();
  }
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 1.4),
  };
  });
}

export function deckTextures() {
  return memo('deck', () => {
  const S = 512, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(13);
  const planks = 8, pw = S / planks;
  for (let i = 0; i < planks; i++) {
    const tone = 0.85 + r() * 0.3;
    g.fillStyle = `rgb(${Math.round(150 * tone)},${Math.round(118 * tone)},${Math.round(86 * tone)})`;
    g.fillRect(i * pw, 0, pw, S);
    const hv = 190 + Math.floor((r() - 0.5) * 22);
    hg.fillStyle = `rgb(${hv},${hv},${hv})`;
    hg.fillRect(i * pw, 0, pw, S);

    g.strokeStyle = 'rgba(70,48,30,0.25)';
    g.lineWidth = 1;
    hg.strokeStyle = 'rgba(130,130,130,0.28)';
    hg.lineWidth = 1.2;
    for (let k = 0; k < 6; k++) {
      const x = i * pw + 4 + r() * (pw - 8);
      g.beginPath(); hg.beginPath();
      g.moveTo(x, 0); hg.moveTo(x, 0);
      for (let y = 0; y <= S; y += 32) {
        const px = x + Math.sin(y * 0.03 + k) * 2;
        g.lineTo(px, y); hg.lineTo(px, y);
      }
      g.stroke(); hg.stroke();
    }
    g.fillStyle = 'rgba(30,22,16,0.72)';
    g.fillRect(i * pw, 0, 3, S);
    hg.fillStyle = '#202020';
    hg.fillRect(i * pw, 0, 3.5, S);
    // Plank ends and screws.
    const cut = r() * S;
    g.fillRect(i * pw, cut, pw, 2);
    hg.fillRect(i * pw, cut, pw, 2.5);
    g.fillStyle = 'rgba(60,60,64,0.8)';
    hg.fillStyle = '#dcdcdc';
    for (const y of [cut - 10, cut + 12]) {
      g.beginPath(); g.arc(i * pw + 12, (y + S) % S, 2, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(i * pw + pw - 12, (y + S) % S, 2, 0, Math.PI * 2); g.fill();
      hg.beginPath(); hg.arc(i * pw + 12, (y + S) % S, 2.2, 0, Math.PI * 2); hg.fill();
      hg.beginPath(); hg.arc(i * pw + pw - 12, (y + S) % S, 2.2, 0, Math.PI * 2); hg.fill();
    }
  }
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 2.4),
    roughnessMap: roughnessFromHeight(h, 0.72, 0.96),
  };
  });
}

export function deckTexture() {
  return deckTextures().map;
}

export function masonryTextures(base = '#b9ab92') {
  return memo(`masonry:${base}`, () => {
  const S = 256, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(17);
  g.fillStyle = '#8a7e6a';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#2e2e2e';
  hg.fillRect(0, 0, S, S);
  const rows = 8, rh = S / rows;
  for (let y = 0; y < rows; y++) {
    let x = y % 2 ? -rh : 0;
    while (x < S) {
      const w = rh * (1.4 + r() * 0.9);
      const t = 0.85 + r() * 0.25;
      const bc = new THREE.Color(base).multiplyScalar(t);
      g.fillStyle = `#${bc.getHexString()}`;
      g.fillRect(x + 1.5, y * rh + 1.5, w - 3, rh - 3);
      const hv = 185 + Math.floor((r() - 0.5) * 32);
      hg.fillStyle = `rgb(${hv},${hv},${hv})`;
      hg.fillRect(x + 2, y * rh + 2, w - 4, rh - 4);
      x += w;
    }
  }
  speckle(g, S, S, 2400, ['rgba(40,34,28,0.12)', 'rgba(255,255,255,0.08)'], 1.6, r);
  speckle(hg, S, S, 1800, ['rgba(105,105,105,0.22)', 'rgba(235,235,235,0.16)'], 1.5, r);
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 2.2),
    roughnessMap: roughnessFromHeight(h, 0.76, 0.96),
  };
  });
}

export function masonryTexture(base = '#b9ab92') {
  return masonryTextures(base).map;
}

export function plasterTextures() {
  return memo('plaster', () => {
  const S = 256, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(23);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#909090';
  hg.fillRect(0, 0, S, S);
  for (let i = 0; i < 36; i++) {
    const x = r() * S, y = r() * S, rad = 18 + r() * 54;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, `rgba(120,100,80,${0.04 + r() * 0.05})`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);

    const hgrd = hg.createRadialGradient(x, y, 0, x, y, rad);
    hgrd.addColorStop(0, r() > 0.5 ? 'rgba(215,215,215,0.22)' : 'rgba(95,95,95,0.22)');
    hgrd.addColorStop(1, 'rgba(0,0,0,0)');
    hg.fillStyle = hgrd;
    hg.fillRect(0, 0, S, S);
  }
  speckle(g, S, S, 2600, ['rgba(0,0,0,0.05)', 'rgba(255,255,255,0.3)'], 1.5, r);
  speckle(hg, S, S, 2400, ['rgba(100,100,100,0.2)', 'rgba(220,220,220,0.2)'], 1.4, r);
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 1.3),
    roughnessMap: roughnessFromHeight(h, 0.80, 0.96),
  };
  });
}

export function plasterTexture() {
  return plasterTextures().map;
}

export function barkTextures() {
  return memo('bark', () => {
  // Plane-tree bark: olive and cream camouflage patches with peeling-plate relief.
  const S = 256, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(29);
  g.fillStyle = '#9b9474';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#808080';
  hg.fillRect(0, 0, S, S);
  const cols = ['#c9c1a0', '#6f6a52', '#b3ad8c', '#857e60', '#d8d2b8'];
  const hvals = [200, 95, 165, 125, 220];
  for (let i = 0; i < 70; i++) {
    const idx = Math.floor(r() * cols.length);
    const x = r() * S, y = r() * S, rx = 8 + r() * 22, ry = 6 + r() * 16, rot = r() * Math.PI;
    const hv = hvals[idx];
    for (const dx of [0, -S, S]) {
      for (const dy of [0, -S, S]) {
        g.fillStyle = cols[idx];
        g.beginPath();
        g.ellipse(x + dx, y + dy, rx, ry, rot, 0, Math.PI * 2);
        g.fill();
        hg.fillStyle = `rgb(${hv},${hv},${hv})`;
        hg.beginPath();
        hg.ellipse(x + dx, y + dy, rx, ry, rot, 0, Math.PI * 2);
        hg.fill();
      }
    }
  }
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 1.8),
  };
  });
}

export function barkTexture() {
  return barkTextures().map;
}

export function palmTrunkTexture() {
  const S = 128, c = canvas(32, S), g = c.getContext('2d')!;
  for (let y = 0; y < S; y += 8) {
    g.fillStyle = '#8f7350';
    g.fillRect(0, y, 32, 8);
    g.fillStyle = '#6e5538';
    g.fillRect(0, y + 6, 32, 2);
  }
  return tex(c, 1);
}

/* Tileable ripple normal map for the sea (sum of periodic sines). */
export function waterNormalTexture() {
  return cloneTex(memo('waterNormal', () => {
  const S = 256, c = canvas(S), g = c.getContext('2d')!;
  const img = g.createImageData(S, S);
  const h = (x: number, y: number) => {
    const u = (x / S) * Math.PI * 2, v = (y / S) * Math.PI * 2;
    return (
      Math.sin(u * 2 + v * 2) * 0.45 +
      Math.sin(u * 5 - v * 3 + 0.9) * 0.30 +
      Math.sin(u * 7 - v * 5 + 1.3) * 0.22 +
      Math.sin(-u * 11 + v * 13 + 0.4) * 0.14 +
      Math.sin(u * 17 + v * 19 + 2.1) * 0.09 +
      Math.sin(u * 23 - v * 29 + 0.7) * 0.05
    );
  };
  // h() repeats every S pixels, so sample it once into a wrapped grid.
  const H = new Float64Array(S * S), t = tex(c, 1, false);
  sliced((function* () {
  for (let y = 0; y < S; y++) {
    if (y % 48 === 47) yield;
    for (let x = 0; x < S; x++) H[y * S + x] = h(x, y);
  }
  yield;
  const at = (x: number, y: number) => H[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) {
    if (y % 128 === 127) yield;
    for (let x = 0; x < S; x++) {
      const nx = -(at(x + 1, y) - at(x - 1, y)) * 2.4, ny = -(at(x, y + 1) - at(x, y - 1)) * 2.4;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * S + x) * 4;
      img.data[i] = (nx / len * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny / len * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  })());
  return t;
  }));
}

/* Soft radial glow sprite for night/rain streetlights. */
/** A round drop with a soft rim, so points of water are not squares. */
export function dropTexture() {
  const S = 32, c = canvas(S), g = c.getContext('2d')!;
  const rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  rg.addColorStop(0, '#fff');
  rg.addColorStop(0.55, '#fff');
  rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function lampHaloTexture() {
  const S = 64, c = canvas(S), g = c.getContext('2d')!;
  const rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  rg.addColorStop(0.0, 'rgba(255, 247, 220, 0.95)');
  rg.addColorStop(0.28, 'rgba(255, 202, 106, 0.45)');
  rg.addColorStop(0.65, 'rgba(255, 190, 90, 0.10)');
  rg.addColorStop(1.0, 'rgba(255, 190, 90, 0.0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function herasMeshTexture() {
  return cloneTex(memo('herasMesh', () => {
  const S = 128, c = canvas(S), g = c.getContext('2d')!;
  g.clearRect(0, 0, S, S);
  g.strokeStyle = 'rgba(205,210,210,0.95)';
  g.lineWidth = 2;
  for (let i = 0; i <= S; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke();
  }
  for (let i = 0; i <= S; i += 32) {
    g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke();
  }
  return tex(c, 1);
  }));
}

export function hazardTexture() {
  const c = canvas(128, 16), g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 128, 16);
  g.fillStyle = '#f0751f';
  for (let x = -16; x < 128; x += 32) {
    g.beginPath();
    g.moveTo(x, 16); g.lineTo(x + 16, 0); g.lineTo(x + 32, 0); g.lineTo(x + 16, 16);
    g.fill();
  }
  return tex(c, 1);
}

/* Shop sign, one per wording: a rebuilt district gets the same one back. Redrawn once webfonts are ready so it never sticks in a fallback face. */
export function signTexture(title: string, subtitle: string, accent: string, opts: { bg?: string; fg?: string; aspect?: number } = {}) {
  const { bg = '#f4f1ea', fg = '#0b1430', aspect = 4 } = opts;
  return memo(`sign:${title}|${subtitle}|${accent}|${bg}|${fg}|${aspect.toFixed(3)}`, () => {
  const c = canvas(Math.round(160 * aspect), 160);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const draw = () => {
    const g = c.getContext('2d')!;
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = accent;
    g.lineWidth = 12;
    g.strokeRect(6, 6, c.width - 12, c.height - 12);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const size = title.length > 16 ? 40 : title.length > 10 ? 50 : 60;
    g.font = `800 ${size}px 'Bricolage Grotesque Variable', 'Bricolage Grotesque', system-ui, sans-serif`;
    g.fillText(title, c.width / 2, subtitle ? 66 : 82, c.width - 40);
    if (subtitle) {
      g.fillStyle = fg === '#0b1430' ? '#3a4a75' : fg;
      g.globalAlpha = fg === '#0b1430' ? 1 : 0.8;
      g.font = "700 22px 'Inter Variable', 'Inter', system-ui, sans-serif";
      g.fillText(subtitle.toUpperCase(), c.width / 2, 120, c.width - 40);
      g.globalAlpha = 1;
    }
    t.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw).catch(() => {});
  return t;
  });
}

/* Large saw-cut stone slabs (the Rambla): ~1.2 × 0.6 m, light grey. Canvas covers 2.4 m. */
export function slabTexture(base = '#bdbab2', joint = 'rgba(70,66,60,0.45)') {
  return memo(`slab:${base}:${joint}`, () => {
  const S = 512, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(31);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#303030';
  hg.fillRect(0, 0, S, S);
  const rows = 4, rh = S / rows, cw = S / 2;
  for (let y = 0; y < rows; y++) {
    const off = y % 2 ? cw / 2 : 0;
    for (let x = -1; x < 3; x++) {
      const t = (r() - 0.5) * 16;
      g.fillStyle = t > 0 ? `rgba(255,255,250,${t / 110})` : `rgba(40,36,30,${-t / 110})`;
      g.fillRect(x * cw + off, y * rh, cw, rh);
      const hv = 200 + Math.floor((r() - 0.5) * 20);
      hg.fillStyle = `rgb(${hv},${hv},${hv})`;
      hg.fillRect(x * cw + off + 2, y * rh + 2, cw - 4, rh - 4);
    }
  }
  speckle(g, S, S, 7000, ['rgba(60,56,50,0.12)', 'rgba(255,255,255,0.12)'], 1.6, r);
  speckle(hg, S, S, 4500, ['rgba(140,140,140,0.2)', 'rgba(235,235,235,0.16)'], 1.4, r);
  g.strokeStyle = joint;
  g.lineWidth = 3;
  hg.strokeStyle = '#242424';
  hg.lineWidth = 4;
  for (let y = 0; y <= rows; y++) {
    g.beginPath(); g.moveTo(0, y * rh); g.lineTo(S, y * rh); g.stroke();
    hg.beginPath(); hg.moveTo(0, y * rh); hg.lineTo(S, y * rh); hg.stroke();
  }
  for (let y = 0; y < rows; y++) {
    const off = y % 2 ? cw / 2 : 0;
    for (let x = 0; x <= 2; x++) {
      g.beginPath(); g.moveTo(x * cw + off, y * rh); g.lineTo(x * cw + off, (y + 1) * rh); g.stroke();
      hg.beginPath(); hg.moveTo(x * cw + off, y * rh); hg.lineTo(x * cw + off, (y + 1) * rh); hg.stroke();
    }
  }
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 2.0),
    roughnessMap: roughnessFromHeight(h, 0.66, 0.95),
    tileMeters: 2.4,
  };
  });
}

/* Dark grey flagstones (Carrer del Mar): random-length courses. Canvas covers 2 m. */
export function flagstoneTexture() {
  return memo('flagstone', () => {
  const S = 512, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(37);
  g.fillStyle = '#7c7a76';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#222222';
  hg.fillRect(0, 0, S, S);
  const rows = 6, rh = S / rows;
  for (let y = 0; y < rows; y++) {
    let x = -r() * 80;
    while (x < S) {
      const w = 84 + r() * 110;
      const v = 148 + Math.floor((r() - 0.5) * 22);
      g.fillStyle = `rgb(${v + 1},${v},${v - 3})`;
      g.fillRect(x + 1.25, y * rh + 1.25, w - 2.5, rh - 2.5);
      g.fillStyle = 'rgba(255,250,242,0.14)';
      g.fillRect(x + 2, y * rh + 2, w - 4, 2);
      const hv = 195 + Math.floor((r() - 0.5) * 26);
      hg.fillStyle = `rgb(${hv},${hv},${hv})`;
      hg.fillRect(x + 2.5, y * rh + 2.5, w - 5, rh - 5);
      x += w;
    }
  }
  speckle(g, S, S, 5000, ['rgba(52,46,40,0.16)', 'rgba(255,250,242,0.14)'], 1.5, r);
  speckle(hg, S, S, 3600, ['rgba(120,120,120,0.2)', 'rgba(235,235,235,0.18)'], 1.4, r);
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 2.4),
    roughnessMap: roughnessFromHeight(h, 0.58, 0.94),
    tileMeters: 2,
  };
  });
}

/** Dark blue-gray slabs, 0.4 m deep and up to a meter long, in even courses (Carrer del Mar, Plaça de la Vila). Covers 2.4 m. */
export function slateTexture() {
  return memo('slate', () => {
  const S = 512, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(83);
  g.fillStyle = '#4b4e52'; g.fillRect(0, 0, S, S);
  hg.fillStyle = '#3a3a3a'; hg.fillRect(0, 0, S, S);
  const rows = 6, rh = S / rows;
  for (let y = 0; y < rows; y++) {
    // Three or four slabs that fill the width, so a course meets itself at the tile's edge.
    const cuts = Array.from({ length: 3 + (y % 2) }, () => 0.7 + r() * 0.6), sum = cuts.reduce((a, b) => a + b, 0), from = r() * S;
    let x = from;
    for (const cut of cuts) {
      const w = (cut / sum) * S, v = 104 + Math.floor((r() - 0.5) * 26), hv = 200 + Math.floor((r() - 0.5) * 22);
      for (const o of [0, -S]) {
        g.fillStyle = `rgb(${v - 2},${v + 1},${v + 6})`; g.fillRect(x + o + 1, y * rh + 1, w - 2, rh - 2);
        hg.fillStyle = `rgb(${hv},${hv},${hv})`; hg.fillRect(x + o + 2, y * rh + 2, w - 4, rh - 4);
      }
      x += w; if (x >= S) x -= S;
    }
  }
  speckle(g, S, S, 4200, ['rgba(28,30,34,0.16)', 'rgba(214,220,228,0.09)'], 1.5, r);
  speckle(hg, S, S, 3000, ['rgba(120,120,120,0.16)', 'rgba(235,235,235,0.14)'], 1.4, r);
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 1.6),
    roughnessMap: roughnessFromHeight(h, 0.46, 0.9),
    tileMeters: 2.4,
  };
  });
}

/** Rubble wall: rounded tan and pinkish stones of all sizes in wide pale mortar. Covers 2.2 x 2.2 m. */
export function rubbleTextures() {
  return memo('rubble', () => {
  const S = 256, N = 9, cell = S / N, c = canvas(S), h = heightCanvas(S), r = rng(1912);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!;
  const px = Array.from({ length: N * N }, () => [0.15 + r() * 0.7, 0.15 + r() * 0.7]);
  const tone = Array.from({ length: N * N }, () => new THREE.Color(['#b89f7c', '#a98f70', '#c0a98a', '#b08d76', '#9c8a72'][Math.floor(r() * 5)]).multiplyScalar(0.9 + r() * 0.2));
  const img = g.createImageData(S, S), him = hg.createImageData(S, S), mortar = new THREE.Color('#d3c6ab');
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    // Nearest and second nearest stone, on a grid that wraps round.
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    let a = 1e9, b = 1e9, who = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = ((cy + j + N) % N) * N + ((cx + i + N) % N);
      const d = Math.hypot((cx + i + px[k][0]) * cell - x, (cy + j + px[k][1]) * cell - y);
      if (d < a) { b = a; a = d; who = k; } else if (d < b) b = d;
    }
    const edge = Math.min(1, Math.max(0, (b - a - 2.2) / 3)), n = 1 + (r() - 0.5) * 0.12, o = (y * S + x) * 4, t = tone[who];
    for (const [q, key] of (['r', 'g', 'b'] as const).entries()) img.data[o + q] = Math.pow(mortar[key] * (1 - edge) + t[key] * edge, 1 / 2.2) * 255 * n;
    him.data[o] = him.data[o + 1] = him.data[o + 2] = 70 + 130 * edge * n;
    img.data[o + 3] = him.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  hg.putImageData(him, 0, 0);
  return { map: tex(c, 1), normalMap: heightToNormalTexture(h, 2), roughnessMap: roughnessFromHeight(h, 0.82, 0.98), tileMeters: 2.2 };
  });
}

/** Red paint on old iron after years by the sea: faded in clouds, with rust coming through. Covers 2 x 2 m. */
export function wornRedTexture() {
  return memo('worn-red', () => {
  const S = 256, c = canvas(S), g = c.getContext('2d')!, r = rng(25);
  g.fillStyle = '#87393c';
  g.fillRect(0, 0, S, S);
  const blot = (n: number, rgb: string, alpha: number, r0: number, r1: number) => {
    for (let i = 0; i < n; i++) {
      const x = r() * S, y = r() * S, rad = r0 + r() * (r1 - r0);
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        if (x + ox < -rad || x + ox > S + rad || y + oy < -rad || y + oy > S + rad) continue;
        const cloud = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        cloud.addColorStop(0, `rgba(${rgb},${alpha})`);
        cloud.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = cloud;
        g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      }
    }
  };
  blot(28, '172,106,102', 0.34, 18, 52);
  blot(18, '92,28,34', 0.28, 14, 40);
  blot(60, '98,58,38', 0.6, 3, 13);
  speckle(g, S, S, 900, ['rgba(96,54,34,0.45)', 'rgba(214,150,140,0.2)', 'rgba(60,24,24,0.25)'], 2, r);
  return tex(c, 1);
  });
}

export function concreteTexture(base = '#d8d2c4') {
  return memo(`concrete:${base}`, () => {
  const S = 256, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(41);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#c8c8c8';
  hg.fillRect(0, 0, S, S);
  speckle(g, S, S, 5000, ['rgba(90,84,74,0.12)', 'rgba(255,255,255,0.2)'], 1.3, r);
  speckle(hg, S, S, 3500, ['rgba(120,120,120,0.22)', 'rgba(230,230,230,0.18)'], 1.3, r);
  g.strokeStyle = 'rgba(90,84,74,0.3)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, S - 2, S - 2);
  hg.strokeStyle = '#303030';
  hg.lineWidth = 3;
  hg.strokeRect(1.5, 1.5, S - 3, S - 3);
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 1.8),
    roughnessMap: roughnessFromHeight(h, 0.72, 0.96),
    tileMeters: 3,
  };
  });
}

/*
  Smooth poured concrete for the seafront's big slabs: clouds from the trowel and fine
  aggregate, with no joints. patchPavement() cuts those in world space.
*/
export function smoothConcreteTexture() {
  return memo('smooth-concrete', () => {
  const S = 512, c = canvas(S), g = c.getContext('2d')!, r = rng(47);
  g.fillStyle = '#d2cdc3';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 46; i++) {
    const x = r() * S, y = r() * S, rad = 30 + r() * 80;
    const tone = r() > 0.5 ? '255,253,247' : '96,90,80';
    // Drawn on every side it hangs over, so the texture repeats without a seam.
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const cx = x + ox, cy = y + oy;
      if (cx < -rad || cx > S + rad || cy < -rad || cy > S + rad) continue;
      const cloud = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      cloud.addColorStop(0, `rgba(${tone},0.075)`);
      cloud.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = cloud;
      g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
  }
  speckle(g, S, S, 5200, ['rgba(84,78,68,0.13)', 'rgba(255,255,252,0.16)', 'rgba(60,56,50,0.08)'], 1.2, r);
  return { map: tex(c, 1), tileMeters: 4 };
  });
}

/*
  Sauló, the compacted sandy earth of park paths: fine grit over faint, broad changes of tone,
  so that a long path shows no repeat.
*/
export function sauloTexture() {
  return memo('saulo', () => {
  const S = 512, c = canvas(S), g = c.getContext('2d')!, r = rng(53);
  g.fillStyle = '#d6bf98';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 34; i++) {
    const x = r() * S, y = r() * S, rad = 50 + r() * 90, tone = r() > 0.5 ? '244,226,190' : '168,136,96';
    // Drawn on every side it hangs over, so the texture repeats without a seam.
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const cx = x + ox, cy = y + oy;
      if (cx < -rad || cx > S + rad || cy < -rad || cy > S + rad) continue;
      const cloud = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      cloud.addColorStop(0, `rgba(${tone},0.09)`);
      cloud.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = cloud;
      g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
  }
  speckle(g, S, S, 9000, ['rgba(112,84,52,0.22)', 'rgba(255,244,218,0.3)', 'rgba(84,72,58,0.16)'], 1.3, r);
  return { map: tex(c, 1), tileMeters: 6 };
  });
}

/* Beige stone-look wall panels for the underpass (~0.6 × 0.4 m). Canvas covers 2.4 × 1.6 m. */
export function wallPanelTextures() {
  const S = 256, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(43);
  g.fillStyle = '#8f8573';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#2e2e2e';
  hg.fillRect(0, 0, S, S);
  const cols = 4, rows = 4, cw = S / cols, rh = S / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const v = (r() - 0.5) * 18;
      const bc = new THREE.Color('#cfc3a8').offsetHSL(0, 0, v / 255);
      g.fillStyle = `#${bc.getHexString()}`;
      g.fillRect(x * cw + 1.5, y * rh + 1.5, cw - 3, rh - 3);
      const hv = 195 + Math.floor((r() - 0.5) * 24);
      hg.fillStyle = `rgb(${hv},${hv},${hv})`;
      hg.fillRect(x * cw + 2, y * rh + 2, cw - 4, rh - 4);
    }
  }
  speckle(g, S, S, 2400, ['rgba(80,70,56,0.15)', 'rgba(255,255,255,0.12)'], 1.4, r);
  speckle(hg, S, S, 1800, ['rgba(120,120,120,0.2)', 'rgba(230,230,230,0.16)'], 1.3, r);
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 2.0),
    roughnessMap: roughnessFromHeight(h, 0.65, 0.95),
  };
}

export function wallPanelTexture() {
  return wallPanelTextures().map;
}

/* Beige running-bond floor tiles for the underpass. Canvas covers 1.2 m. */
export function tileFloorTextures() {
  const S = 256, c = canvas(S), h = heightCanvas(S);
  const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(47);
  g.fillStyle = '#8a7c66';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#262626';
  hg.fillRect(0, 0, S, S);
  const rows = 4, rh = S / rows, cw = S / 2;
  for (let y = 0; y < rows; y++) {
    const off = y % 2 ? cw / 2 : 0;
    for (let x = -1; x < 3; x++) {
      const v = (r() - 0.5) * 14;
      const bc = new THREE.Color('#c9b9a0').offsetHSL(0, 0, v / 255);
      g.fillStyle = `#${bc.getHexString()}`;
      g.fillRect(x * cw + off + 1.5, y * rh + 1.5, cw - 3, rh - 3);
      const hv = 205 + Math.floor((r() - 0.5) * 18);
      hg.fillStyle = `rgb(${hv},${hv},${hv})`;
      hg.fillRect(x * cw + off + 2, y * rh + 2, cw - 4, rh - 4);
    }
  }
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 2.1),
    roughnessMap: roughnessFromHeight(h, 0.42, 0.88),
  };
}

export function tileFloorTexture() {
  return tileFloorTextures().map;
}

/** The murals in the underpasses (underpassArt.ts). */
export function underpassMural(which: 'beach' | 'sealife') {
  return memo(`underpass:${which}`, () => {
    const c = which === 'beach' ? canvas(1536, 400) : canvas(2560, 720);
    (which === 'beach' ? drawBeachFromAbove : drawSeaLife)(c.getContext('2d')!);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  });
}

/* A flat painted marking (bike glyph, arrows, text) as an alpha texture. */
export function paintTexture(drawFn: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 256, h = 256) {
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  drawFn(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Derive a grayscale bump map from a procedural canvas texture's luminance. */
export function lumaBumpTexture(source: THREE.CanvasTexture, contrast = 1.6): THREE.CanvasTexture {
  const src = source.image as HTMLCanvasElement;
  const w = src.width, h = src.height;
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  const srcData = src.getContext('2d')!.getImageData(0, 0, w, h).data;
  const dst = g.createImageData(w, h);
  const d = dst.data;
  for (let i = 0; i < srcData.length; i += 4) {
    const luma = srcData[i] * 0.299 + srcData[i + 1] * 0.587 + srcData[i + 2] * 0.114;
    const v = Math.max(0, Math.min(255, Math.round((luma - 128) * contrast + 128)));
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  g.putImageData(dst, 0, 0);
  const t = tex(c, 1, false);
  t.repeat.copy(source.repeat);
  return t;
}
