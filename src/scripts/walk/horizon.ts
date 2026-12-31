/*
  Distant scenery: flat silhouettes far beyond the playable town, faded into the
  current fog color every frame so they sit in the haze by day, go gray in the
  rain and dark at night. Two layers of hills inland (+Z), and the big city's
  low outline down the coast to the southwest (+X), behind the three chimneys. From dusk
  their windows light up, and red aviation lights blink on the chimneys and masts.
  The hills run down to a headland on the coast to the northeast (-X).
  Nothing here is named on screen.
*/
import * as THREE from 'three';

type Pt2 = [number, number];

/** Linear luminance of the clear-day fog color (0xd6e6ee): the silhouettes' full brightness. */
const DAY_FOG_LUM = 0.77;

/** How lit the hour is, from the fog (horizon) brightness: 1 on a clear day, about 0.1 at night. */
function lightOfHour(scene: THREE.Scene): number {
  const fog = scene.fog as THREE.Fog | null;
  if (!fog) return 1;
  const c = fog.color;
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return Math.min(1, Math.max(0.1, Math.sqrt(lum / DAY_FOG_LUM)));
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
  Window lights on the distant silhouettes: points a little in front of the cards, warm with
  the odd cool one. Off by day; from dusk more and more windows come on, all of them at night.
*/
function windowPoints(pos: number[], haze: number): THREE.Points {
  const n = pos.length / 3;
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) seed[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const u = { uOn: { value: 0 }, uPx: { value: 1 }, uFade: { value: 1 - haze * 0.6 } };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: u,
    vertexShader: `
      attribute float aSeed; uniform float uOn; uniform float uPx; varying float vA; varying float vS;
      void main(){
        vS = aSeed;
        vA = uOn * step(aSeed, 0.2 + 0.8 * uOn);
        gl_PointSize = (1.3 + step(0.85, aSeed) * 0.7) * uPx;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uFade; varying float vA; varying float vS;
      void main(){
        if (vA < 0.01) discard;
        vec3 c = mix(vec3(1.0, 0.76, 0.42), vec3(0.82, 0.9, 1.0), step(0.82, fract(vS * 7.3)));
        gl_FragColor = vec4(c * 1.6 * uFade, vA * uFade);
      }`,
  }));
  pts.onBeforeRender = (r, scene) => {
    u.uOn.value = smooth(0.95, 0.3, lightOfHour(scene));
    u.uPx.value = r.getPixelRatio();
  };
  pts.frustumCulled = false;
  pts.userData.dynamic = true;
  pts.userData.always = true;
  return pts;
}

/**
  Red aviation lights on the tall chimneys, towers and masts: slow blink, faint by day,
  bright from dusk.
*/
export function beaconPoints(pos: number[]): THREE.Points {
  const n = pos.length / 3;
  const phase = new Float32Array(n);
  for (let i = 0; i < n; i++) phase[i] = (i % 3) * 0.07;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  const u = { uOn: { value: 0 }, uPx: { value: 1 }, uTime: { value: 0 } };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: u,
    vertexShader: `
      attribute float aPhase; uniform float uOn; uniform float uPx; uniform float uTime; varying float vA;
      void main(){
        float blink = smoothstep(0.0, 0.08, fract(uTime * 0.6 + aPhase)) * (1.0 - smoothstep(0.45, 0.55, fract(uTime * 0.6 + aPhase)));
        vA = (0.18 + 0.82 * uOn) * blink;
        gl_PointSize = 3.2 * uPx;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying float vA;
      void main(){
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.3, r) * vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(1.0, 0.12, 0.06) * 3.0, a);
      }`,
  }));
  pts.onBeforeRender = (r, scene) => {
    u.uOn.value = smooth(0.95, 0.3, lightOfHour(scene));
    u.uPx.value = r.getPixelRatio();
    u.uTime.value = performance.now() / 1000;
  };
  pts.frustumCulled = false;
  pts.userData.dynamic = true;
  pts.userData.always = true;
  return pts;
}

/** Non-indexed triangles with per-vertex shade, filled in world space. */
class Silhouettes {
  pos: number[] = [];
  col: number[] = [];
  lights: number[] = [];
  beacons: number[] = [];

  /** World position of (u across, v up) on a card at (cx, cz), nudged `fwd` meters toward town. */
  private at(cx: number, cz: number, baseY: number, u: number, v: number, scale: number, fwd = 0): [number, number, number] {
    const d = Math.hypot(cx, cz) || 1;
    const ux = -cz / d, uz = cx / d;
    return [cx + ux * u * scale - (cx / d) * fwd, baseY + v * scale, cz + uz * u * scale - (cz / d) * fwd];
  }

  /** A red aviation light at (u, v) on a card. */
  beacon(cx: number, cz: number, baseY: number, u: number, v: number, scale = 1) {
    this.beacons.push(...this.at(cx, cz, baseY, u, v, scale, 3));
  }

  private push(x: number, y: number, z: number, shade: number) {
    this.pos.push(x, y, z);
    this.col.push(shade, shade, shade);
  }

  /**
    A flat card at (cx, cz), turned to face the origin (where the town is), with a
    profile in local (u across, v up) meters. Profiles are simple polygons.
  */
  card(cx: number, cz: number, baseY: number, profile: Pt2[], shade: number, scale = 1, lit = 0) {
    // Lit windows: `lit` per 100 m² of the card, scattered inside the profile above street level.
    if (lit > 0) {
      let area = 0, u0 = Infinity, u1 = -Infinity, v1 = -Infinity;
      for (let i = 0; i < profile.length; i++) {
        const [a, b] = profile[i], [c, e] = profile[(i + 1) % profile.length];
        area += a * e - c * b;
        u0 = Math.min(u0, a); u1 = Math.max(u1, a); v1 = Math.max(v1, b);
      }
      const want = Math.min(500, Math.round((Math.abs(area) / 2) * scale * scale * lit / 100));
      const inside = (u: number, v: number) => {
        let inn = false;
        for (let i = 0, j = profile.length - 1; i < profile.length; j = i++) {
          const [xi, yi] = profile[i], [xj, yj] = profile[j];
          if ((yi > v) !== (yj > v) && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) inn = !inn;
        }
        return inn;
      };
      for (let k = 0, tries = 0; k < want && tries < want * 6; tries++) {
        const u = u0 + Math.random() * (u1 - u0), v = 2 + Math.random() * (v1 - 3);
        if (!inside(u, v)) continue;
        this.lights.push(...this.at(cx, cz, baseY, u, v, scale, 2));
        k++;
      }
    }
    const d = Math.hypot(cx, cz) || 1;
    // Unit vector along the card: perpendicular to the line of sight.
    const ux = -cz / d, uz = cx / d;
    const contour = profile.map(([u, v]) => new THREE.Vector2(u, v));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const t of tris) {
      for (const idx of t) {
        const [u, v] = profile[idx];
        this.push(cx + ux * u * scale, baseY + v * scale, cz + uz * u * scale, shade);
      }
    }
  }

  /** A ridge along an arc around the origin: angle phi from +Z toward +X. */
  ridge(radius: number, phi0: number, phi1: number, steps: number, baseY: number, height: (phi: number) => number, topShade: number, footShade: number) {
    for (let i = 0; i < steps; i++) {
      const a = phi0 + ((phi1 - phi0) * i) / steps;
      const b = phi0 + ((phi1 - phi0) * (i + 1)) / steps;
      const ax = Math.sin(a) * radius, az = Math.cos(a) * radius;
      const bx = Math.sin(b) * radius, bz = Math.cos(b) * radius;
      const ha = baseY + height(a), hb = baseY + height(b);
      // The foot runs well below the horizon so no sky shows between the town and the hills.
      const foot = baseY - 160;
      this.push(ax, foot, az, footShade); this.push(bx, foot, bz, footShade); this.push(bx, hb, bz, topShade);
      this.push(ax, foot, az, footShade); this.push(bx, hb, bz, topShade); this.push(ax, ha, az, topShade);
    }
  }

  mesh(base: number, haze: number): THREE.Object3D {
    const m = this.cardMesh(base, haze);
    if (!this.lights.length && !this.beacons.length) return m;
    const g = new THREE.Group();
    g.add(m);
    if (this.lights.length) g.add(windowPoints(this.lights, haze));
    if (this.beacons.length) g.add(beaconPoints(this.beacons));
    g.userData.always = true;
    g.userData.dynamic = true;
    return g;
  }

  private cardMesh(base: number, haze: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
    const baseColor = new THREE.Color(base);
    const m = new THREE.Mesh(g, mat);
    // Atmospheric perspective: lean toward whatever the fog (horizon) color is now.
    // Unlit, so dim it with the light of the hour too: judged by how bright the fog (the
    // horizon) is against a clear day's, or the night's exposure lifts the hills to lime.
    // Haze lies thickest low down, so the land's foot melts into the sea and the town.
    const u = { uHazeCol: { value: new THREE.Color() } };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uHazeCol = u.uHazeCol;
      sh.vertexShader = 'varying float vHzY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHzY = (modelMatrix * vec4(position, 1.0)).y;');
      sh.fragmentShader = 'varying float vHzY; uniform vec3 uHazeCol;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(uHazeCol, outgoingLight, smoothstep(-6.0, 34.0, vHzY) * 0.85 + 0.15 * smoothstep(20.0, 90.0, vHzY));\n#include <opaque_fragment>');
    };
    mat.customProgramCacheKey = () => 'horizonHaze1';
    m.onBeforeRender = (_r, scene) => {
      const fog = scene.fog as THREE.Fog | null;
      mat.color.copy(baseColor);
      if (fog) u.uHazeCol.value.copy(fog.color);
      // In the rain (the shortest fog) far land all but dissolves into the murk.
      // At night the land goes blue with the sky rather than staying green.
      if (!fog) return;
      const light = lightOfHour(scene);
      mat.color.multiplyScalar(light).lerp(fog.color, haze + (1 - haze) * Math.max(0.8 * smooth(188, 152, fog.far), 0.6 * smooth(0.6, 0.2, light)));
    };
    m.frustumCulled = false;
    m.userData.always = true;
    m.userData.dynamic = true; // never merged by the baker: it has its own material logic
    return m;
  }
}

const wave = (phi: number, terms: [number, number, number][]) => terms.reduce((h, [amp, freq, ph]) => h + amp * Math.sin(phi * freq + ph), 0);
const DEG = Math.PI / 180;

/** The coastal range inland: a near, darker ridge in front of a taller, hazier one. */
export function makeInlandHills(baseY: number): THREE.Object3D {
  const g = new THREE.Group();
  // Both ridges run down to the sea at the ends: to the northeast they meet the headland, so the
  // coast reads as one line of land instead of stopping in a cliff.
  const taper = (p: number, sea: number, foot: number) => smooth(sea * DEG, foot * DEG, p) * smooth(58 * DEG, 44 * DEG, p);
  const far = new Silhouettes();
  far.ridge(1320, -101 * DEG, 58 * DEG, 120, baseY, (p) => 2 + taper(p, -101, -62) * (148 + wave(-p, [[38, 3.1, 0.6], [22, 7.3, 1.9], [9, 15.7, 0.3]])), 0.92, 1.08);
  g.add(far.mesh(0x6c8a74, 0.5));
  const near = new Silhouettes();
  near.ridge(1120, -113 * DEG, 58 * DEG, 130, baseY, (p) => 2 + (0.3 * smooth(-113 * DEG, -100 * DEG, p) + 0.7 * taper(p, -98, -58)) * (76 + wave(-p, [[26, 4.3, 2.2], [14, 9.1, 0.4], [6, 21.0, 1.1]])), 0.88, 1.06);
  // A wooded headland where the coast bends seaward to the northeast.
  near.card(-1150, -330, baseY, [[-190, 0], [190, 0], [150, 16], [90, 46], [40, 66], [0, 72], [-50, 64], [-110, 40], [-160, 14]], 0.86);
  g.add(near.mesh(0x557a4e, 0.3));
  g.userData.always = true;
  return g;
}

/**
  The city down the coast, as little of it as there is to see from here: a long low hill by the sea with the
  sail-shaped hotel before it, a low uneven band of houses, and the ridge inland. A photo from the beach is to
  settle what else belongs in it (Santtu's note).
*/
export function makeCitySkyline(baseY: number): THREE.Object3D {
  const sil = new Silhouettes();
  // Placed down the coast to the southwest (+X); profiles are drawn as if seen from town, so
  // flip their across axis to keep the sea on the left and the ridge on the right.
  const card = (cx: number, cz: number, profile: Pt2[], shade: number, scale = 1, lit = 0) => sil.card(cx, cz, baseY, profile.map(([u, v]) => [-u, v] as Pt2), shade, scale, lit);
  card(1500, -250, [[-170, 0], [170, 0], [140, 10], [80, 22], [20, 29], [-30, 27], [-90, 18], [-140, 8]], 1.04, 1, 0.3);
  // The sail-shaped hotel at the harbor mouth.
  card(1440, -335, [[-11, 0], [12, 0], [10, 20], [6, 36], [-2, 48], [-8, 52], [-9, 30]], 0.97, 0.5, 6);
  const band: Pt2[] = [[-330, 0], [330, 0]];
  for (let u = 330, i = 0; u > -330; u -= 11, i++) { const h = 5 + ((i * 37) % 11) * 0.45 + ((i * 13) % 5) * 0.5 + (i % 9 === 4 ? 3.5 : 0); band.push([u, h], [u - 11, h]); }
  card(1390, -80, band, 1.0, 1, 2.5);
  card(1560, 330, [[-400, 0], [400, 0], [320, 26], [220, 48], [150, 62], [60, 76], [-30, 74], [-100, 64], [-200, 46], [-300, 22]], 1.08, 0.8, 0.1);
  return sil.mesh(0x4c5768, 0.5);
}

/** Mid-distance urban fabric past Gorg and Palau i Parc (+X/+Z): Sant Roc's slab blocks and towers on the horizon. */
export function makeSantRocHorizon(baseY: number): THREE.Object3D {
  const sil = new Silhouettes(), OFF = 510; // well past Carrer de la Indústria and the coast
  const band = (cx: number, cz: number, halfW: number, baseH: number, seed: number) => {
    const pts: Pt2[] = [[-halfW, -12], [halfW, -12]];
    for (let u = halfW, i = 0; u > -halfW; u -= 18, i++) {
      const h = baseH + (((i + seed) * 17) % 9);
      pts.push([u, h], [u - 18, h]);
    }
    sil.card(cx + OFF, cz, baseY, pts, 1.04, 1, 3);
  };
  // Continuous low-rise base so the neighborhood sits on a grounded urban band.
  band(540, 120, 180, 10, 1);
  band(570, 260, 170, 11, 4);
  // Characteristic wide mid-century slab blocks and taller residential towers.
  for (const [cx, cz, w, h, shade] of [
    [515, 70, 38, 24, 0.94],
    [535, 130, 44, 28, 0.92],
    [555, 185, 34, 26, 0.95],
    [575, 240, 46, 30, 0.91],
    [590, 305, 40, 27, 0.94],
    [505, 95, 14, 38, 0.88],
    [545, 160, 13, 42, 0.87],
    [565, 215, 15, 40, 0.89],
    [605, 275, 14, 45, 0.86],
  ] as [number, number, number, number, number][]) {
    sil.card(cx + OFF, cz, baseY, [[-w / 2, -12], [w / 2, -12], [w / 2, h], [-w / 2, h]], shade, 1, 5);
  }
  return sil.mesh(0x8a8e94, 0.78); // hardly more than a shade of the haze, for from out on the pier one sees them without the ground under them
}
