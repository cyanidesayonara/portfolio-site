/*
  Procedural canvas textures for the seafront level. Nothing is loaded from
  disk: panots, sand, asphalt, deck planks, masonry and the sea's ripples are
  all drawn here, the way Path of Leash Resistance draws everything in code.
*/
import * as THREE from 'three';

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

/*
  Panot de flor: 20 cm tiles, four petal grooves on the diagonals around a
  ringed button (geometry from world/panot.gd). One canvas holds 2×2 tiles,
  so the texture repeats every 0.4 m. Returns a color map and a bump map.
*/
export function panotTextures(base = '#d8d0c0') {
  const S = 512, T = 256;
  const col = canvas(S), bump = canvas(S);
  const g = col.getContext('2d')!, b = bump.getContext('2d')!;
  const r = rng(7);
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const x0 = tx * T, y0 = ty * T, cx = x0 + T / 2, cy = y0 + T / 2;
      // Each tile weathers a little differently.
      const v = (r() - 0.5) * 14;
      g.fillStyle = base;
      g.fillRect(x0, y0, T, T);
      g.fillStyle = v > 0 ? `rgba(255,252,244,${v / 90})` : `rgba(60,48,36,${-v / 90})`;
      g.fillRect(x0, y0, T, T);
      b.fillStyle = '#808080';
      b.fillRect(x0, y0, T, T);
      speckle(g, T, T, 900, ['rgba(80,70,58,0.10)', 'rgba(255,255,255,0.10)', 'rgba(40,34,28,0.07)'], 2.2, r);
      g.save();
      g.translate(x0, y0);
      g.restore();

      const R = 0.37 * T;
      const groove = (draw: (ctx: CanvasRenderingContext2D) => void, w: number) => {
        // Color: dark groove with a light lip offset toward the light.
        g.lineWidth = w;
        g.strokeStyle = 'rgba(40,30,22,0.20)';
        g.beginPath(); draw(g); g.stroke();
        g.save(); g.translate(-1.5, -1.5);
        g.strokeStyle = 'rgba(255,250,240,0.22)';
        g.lineWidth = w * 0.45;
        g.beginPath(); draw(g); g.stroke();
        g.restore();
        b.lineWidth = w;
        b.strokeStyle = '#3c3c3c';
        b.beginPath(); draw(b); b.stroke();
      };
      const ringW = 0.115 * R * 0.8;
      // Four petals on the diagonals.
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + (k * Math.PI) / 2;
        const px = cx + Math.cos(a) * 0.59 * R * 1.25;
        const py = cy + Math.sin(a) * 0.59 * R * 1.25;
        groove((ctx) => {
          ctx.moveTo(px + 0.415 * R, py);
          ctx.arc(px, py, 0.415 * R, 0, Math.PI * 2);
        }, ringW);
      }
      // Ringed button in the middle.
      groove((ctx) => {
        ctx.moveTo(cx + 0.34 * R, cy);
        ctx.arc(cx, cy, 0.34 * R, 0, Math.PI * 2);
      }, ringW);
      g.fillStyle = 'rgba(255,250,240,0.16)';
      g.beginPath(); g.arc(cx - 2, cy - 2, 0.14 * R, 0, Math.PI * 2); g.fill();
      b.fillStyle = '#a8a8a8';
      b.beginPath(); b.arc(cx, cy, 0.14 * R, 0, Math.PI * 2); b.fill();
      // Joints between tiles.
      g.strokeStyle = 'rgba(70,58,46,0.38)';
      g.lineWidth = 3;
      g.strokeRect(x0 + 1.5, y0 + 1.5, T - 3, T - 3);
      b.strokeStyle = '#202020';
      b.lineWidth = 4;
      b.strokeRect(x0 + 2, y0 + 2, T - 4, T - 4);
    }
  }
  // Grime and gum spots.
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(50,42,34,${0.04 + r() * 0.06})`;
    g.beginPath(); g.arc(r() * S, r() * S, 4 + r() * 18, 0, Math.PI * 2); g.fill();
  }
  const map = tex(col, 1);
  const bumpMap = tex(bump, 1, false);
  return { map, bumpMap, tileMeters: 0.4 };
}

/** Convert a grayscale height canvas into a seamless wrapped tangent-space normal map. */
export function heightToNormalTexture(heightCanvas: HTMLCanvasElement, strength = 2.2): THREE.CanvasTexture {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightPixels(heightCanvas);
  const out = canvas(w, h);
  const g = out.getContext('2d')!;
  const dst = g.createImageData(w, h);
  const d = dst.data;
  // One height byte per pixel, then a Sobel filter with the wrap-around precomputed per row
  // and column (the textures tile).
  const hv = new Float32Array(w * h);
  for (let i = 0, j = 0; i < hv.length; i++, j += 4) hv[i] = src[j] / 255;
  for (let y = 0; y < h; y++) {
    const ru = ((y + h - 1) % h) * w, rc = y * w, rd = ((y + 1) % h) * w;
    for (let x = 0; x < w; x++) {
      const xl = x === 0 ? w - 1 : x - 1, xr = x === w - 1 ? 0 : x + 1;
      const tl = hv[ru + xl], t = hv[ru + x], tr = hv[ru + xr];
      const l = hv[rc + xl], r = hv[rc + xr];
      const bl = hv[rd + xl], b = hv[rd + x], br = hv[rd + xr];
      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      const nx = -dx * strength, ny = -dy * strength, nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const i = (y * w + x) * 4;
      d[i] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  g.putImageData(dst, 0, 0);
  return tex(out, 1, false);
}

/** Map a grayscale height canvas to a roughness texture (raised surfaces smoother, joints rougher). */
export function roughnessFromHeight(heightCanvas: HTMLCanvasElement, minRough = 0.62, maxRough = 0.96): THREE.CanvasTexture {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightPixels(heightCanvas);
  const out = canvas(w, h);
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
  return tex(out, 1, false);
}

/*
  Badalona urban paving: staggered 60 × 30 cm pale Mediterranean stone-concrete pavers.
  4 rows × 2 columns on a 512 × 512 canvas (covers 1.8 m). Returns color, normal, and
  roughness maps so sunlight catches worn paver centers while joints stay matte.
*/
export function badalonaPaverTextures(base = '#cfc9be') {
  return memo(`badalona:${base}`, () => {
  const S = 512, rows = 4, cols = 2, rh = S / rows, cw = S / cols;
  const col = canvas(S), h = heightCanvas(S);
  const g = col.getContext('2d')!, hg = h.getContext('2d')!;
  const r = rng(19);
  g.fillStyle = '#7b756b';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#262626';
  hg.fillRect(0, 0, S, S);

  const baseColor = new THREE.Color(base);
  for (let y = 0; y < rows; y++) {
    const off = y % 2 ? cw / 2 : 0;
    for (let x = -1; x < cols + 1; x++) {
      const px = x * cw + off, py = y * rh;
      const shade = 0.93 + r() * 0.14;
      const warm = (r() - 0.5) * 0.025;
      const c = baseColor.clone().multiplyScalar(shade).offsetHSL(warm, 0, 0);
      g.fillStyle = `#${c.getHexString()}`;
      g.fillRect(px + 2.5, py + 2.5, cw - 5, rh - 5);
      // Chamfered highlight & subtle shadow on each paver edge.
      g.fillStyle = 'rgba(255,252,245,0.20)';
      g.fillRect(px + 2.5, py + 2.5, cw - 5, 2);
      g.fillRect(px + 2.5, py + 2.5, 2, rh - 5);
      g.fillStyle = 'rgba(40,36,30,0.14)';
      g.fillRect(px + 2.5, py + rh - 4.5, cw - 5, 2);
      g.fillRect(px + cw - 4.5, py + 2.5, 2, rh - 5);

      const hv = 195 + Math.floor((r() - 0.5) * 28);
      hg.fillStyle = `rgb(${hv},${hv},${hv})`;
      hg.fillRect(px + 3, py + 3, cw - 6, rh - 6);
    }
  }
  speckle(g, S, S, 7500, ['rgba(55,50,44,0.12)', 'rgba(255,252,246,0.15)', 'rgba(105,98,88,0.10)'], 1.6, r);
  speckle(hg, S, S, 5000, ['rgba(120,120,120,0.22)', 'rgba(235,235,235,0.18)'], 1.5, r);
  // Subtle pedestrian wear patches.
  for (let i = 0; i < 16; i++) {
    const wx = r() * S, wy = r() * S, rad = 14 + r() * 34;
    const grd = g.createRadialGradient(wx, wy, 0, wx, wy, rad);
    grd.addColorStop(0, r() > 0.45 ? 'rgba(65,58,48,0.06)' : 'rgba(255,252,246,0.07)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
  }
  return {
    map: tex(col, 1),
    normalMap: heightToNormalTexture(h, 2.3),
    roughnessMap: roughnessFromHeight(h, 0.66, 0.96),
    tileMeters: 1.8,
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

export function brickTextures(base = '#9a5b42') {
  const cached = memo(`brick:${base}`, () => {
    const S = 256, c = canvas(S), h = heightCanvas(S);
    const g = c.getContext('2d')!, hg = h.getContext('2d')!, r = rng(67);
    g.fillStyle = '#b9ae9c';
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
  const H = new Float64Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) H[y * S + x] = h(x, y);
  const at = (x: number, y: number) => H[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) {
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
  return tex(c, 1, false);
  }));
}

/* Seamless horizontal lacy seafoam alpha map (white = opaque foam, black = transparent). */
export function foamTexture() {
  const W = 512, H = 128, c = canvas(W, H), g = c.getContext('2d')!, r = rng(53);
  g.fillStyle = '#000000';
  g.fillRect(0, 0, W, H);
  // Soft undulating shoreline band fading toward sand (top) and deeper water (bottom).
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.82, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // Lacy organic bubbles/gaps wrapped horizontally.
  for (let i = 0; i < 140; i++) {
    const x = r() * W, y = H * (0.18 + r() * 0.64), rad = 6 + r() * 20;
    const isHole = r() > 0.48;
    const rg = g.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, isHole ? 'rgba(0,0,0,0.75)' : 'rgba(255,255,255,0.65)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    for (const dx of [0, -W, W]) {
      g.beginPath(); g.arc(x + dx, y, rad, 0, Math.PI * 2); g.fill();
    }
  }
  return tex(c, 1, false);
}

/* Soft radial glow sprite for night/rain streetlights. */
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

/* Shop sign. Redrawn once webfonts are ready so it never sticks in a fallback face. */
export function signTexture(title: string, subtitle: string, accent: string, opts: { bg?: string; fg?: string; aspect?: number } = {}) {
  const { bg = '#f4f1ea', fg = '#0b1430', aspect = 4 } = opts;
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
  g.fillStyle = '#383a3f';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#222222';
  hg.fillRect(0, 0, S, S);
  const rows = 6, rh = S / rows;
  for (let y = 0; y < rows; y++) {
    let x = -r() * 80;
    while (x < S) {
      const w = 60 + r() * 120;
      const v = 82 + Math.floor((r() - 0.5) * 24);
      g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      g.fillRect(x + 2, y * rh + 2, w - 4, rh - 4);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(x + 2, y * rh + 2, w - 4, 2);
      const hv = 195 + Math.floor((r() - 0.5) * 26);
      hg.fillStyle = `rgb(${hv},${hv},${hv})`;
      hg.fillRect(x + 2.5, y * rh + 2.5, w - 5, rh - 5);
      x += w;
    }
  }
  speckle(g, S, S, 6000, ['rgba(20,20,24,0.25)', 'rgba(200,200,205,0.14)'], 1.5, r);
  speckle(hg, S, S, 4000, ['rgba(120,120,120,0.2)', 'rgba(235,235,235,0.18)'], 1.4, r);
  return {
    map: tex(c, 1),
    normalMap: heightToNormalTexture(h, 2.4),
    roughnessMap: roughnessFromHeight(h, 0.58, 0.94),
    tileMeters: 2,
  };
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

/* A sea-and-pier mural for the underpass wall. */
export function muralTexture() {
  const c = canvas(1024, 256), g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 150);
  sky.addColorStop(0, '#1fc9b7');
  sky.addColorStop(1, '#bfeee6');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#ffb020';
  g.beginPath(); g.arc(820, 70, 40, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2f6fb0';
  g.fillRect(0, 150, 1024, 106);
  g.strokeStyle = '#e8f6ff';
  g.lineWidth = 6;
  for (let y = 165; y < 256; y += 22) {
    g.beginPath();
    for (let x = 0; x <= 1024; x += 20) g.lineTo(x, y + Math.sin(x * 0.03 + y) * 5);
    g.stroke();
  }
  // The pier striding out to sea.
  g.fillStyle = '#f4f1ea';
  g.fillRect(80, 132, 640, 12);
  for (let x = 110; x < 720; x += 60) {
    g.beginPath(); g.moveTo(x - 14, 256); g.lineTo(x, 144); g.lineTo(x + 14, 256); g.closePath(); g.fill();
  }
  // A black dog pulling a human along it.
  g.fillStyle = '#141417';
  g.beginPath(); g.ellipse(560, 118, 26, 12, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(590, 104, 10, 0, Math.PI * 2); g.fill();
  g.fillRect(540, 124, 6, 10); g.fillRect(575, 124, 6, 10);
  g.strokeStyle = '#e5487a';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(582, 112); g.quadraticCurveTo(520, 70, 470, 92); g.stroke();
  g.fillStyle = '#b85c70';
  g.fillRect(455, 88, 18, 34);
  g.fillStyle = '#f2c49e';
  g.beginPath(); g.arc(464, 80, 9, 0, Math.PI * 2); g.fill();
  g.font = "800 46px 'Bricolage Grotesque Variable', system-ui, sans-serif";
  g.fillStyle = '#0b1430';
  g.fillText('MAR', 40, 70);
  return tex(c, 1);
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
