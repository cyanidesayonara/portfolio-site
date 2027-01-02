/*
  Sky dome shader (gradient, sun, moon, Milky Way, city glow, lit cumulus and cirrus),
  twinkling stars, sun + rim directional lights, and the weather: slanted rain streaks
  and, in the rain, lightning out at sea with thunder.

  Changing the sky is a transition, not a cut: `applySky()` writes the new hour's values,
  then `go()` winds them back and eases every one of them over a few seconds (the "channels"
  below), so the sun really sinks into the sunset. In between the sun and the moon move on along their
  paths (sunPath.ts), and the shadows turn with them. Rain leaves the streets wet, and they dry
  slowly; if the sun comes out behind it, a rainbow stands over the sea.
*/
import * as THREE from 'three';
import { waterUniforms } from './waterShaders';
import { foliageUniforms } from './foliage';
import { isNightTheme, onThemeChange, SKY, type SkyMode } from './theme';
import { facadeUniforms, groundUniforms } from './facadeShaders';
import { firstHour, HOURS, moonAt, nextHour, sunAt } from './sunPath';

export interface SkyTargets {
  waterMat: THREE.MeshStandardMaterial;
  lampGlass: THREE.MeshStandardMaterial[];
  litWindowMat: THREE.MeshStandardMaterial;
  underpassLight: THREE.PointLight;
  wetMats: THREE.MeshStandardMaterial[];
  phoneScreen: THREE.MeshStandardMaterial | null | undefined;
  riderLights: THREE.MeshStandardMaterial[];
}

const RAIN_COUNT = 900;
const RAIN_OPACITY = 0.55;
/** The horizon opposite the sun: only the sunset's differs (the dusky band over the sea). */
const awayHex = (mode: SkyMode) => (mode === 'sunset' ? 0x9a86ac : SKY[mode].skyHorizon);
/** How far off the sunlight's camera stands (m). */
const SUN_AT = 58;
/** How far shadows fall round the player, toward the sun and away from it, and how high up walls (m). */
const SHADOW_REACH = 36, SHADOW_WALLS = 14;
/** Seconds a change of hour or weather takes. */
const FADE = 5;
/** Seconds for the ground to soak in the rain, and to dry after it. */
const SOAK = 5, DRY = 55;
/** Rain falls slanted by the sea wind: x drift per meter of fall. */
const RAIN_SLANT = 0.24;

/** Builds sky dome, lighting rig, rain streaks, and theme/sky mode switching. */
export function createSkySystem(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  root: HTMLElement,
  /**
   * Told the sky mode and how far into it the change is (0 at the start, 1 when done), for the
   * post-processing look (exposure lives there).
   */
  onApply?: (mode: SkyMode, k: number) => void,
) {
  const skyUniforms = {
    top: { value: new THREE.Color() },
    horizon: { value: new THREE.Color() },
    /** The horizon away from the sun: at sunset the cooler, violet side over the sea. */
    horizonAway: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(30, 48, 22).normalize() },
    /** Compass bearing of the warm side of the horizon, and of the light on the clouds. */
    glowXZ: { value: new THREE.Vector2(30, 22).normalize() },
    lightXZ: { value: new THREE.Vector2(30, 22).normalize() },
    /** The rainbow after rain: strength, and the direction it is centered on (below the horizon). */
    bow: { value: 0 },
    bowDir: { value: new THREE.Vector3(-30, -9.3, -22).normalize() },
    sunCol: { value: new THREE.Color(0xfff0c4) },
    cloudCol: { value: new THREE.Color(0xf8fbff) },
    cloudShade: { value: new THREE.Color(0xa9b6c8) },
    cloudAmt: { value: 0.38 },
    cirrus: { value: 0.35 },
    sunGlow: { value: 1.0 },
    moonDir: { value: new THREE.Vector3(-120, 140, -420).normalize() },
    night: { value: 0 },
    cityCol: { value: new THREE.Color(0xd08a4a) },
    cityAmt: { value: 0 },
    flash: { value: 0 },
    uTime: { value: 0 },
  };
  /*
    The sky is one shader on a big back-faced sphere: a gradient with sun haze, the sun's
    disc, the moon (with maria) and a faint Milky Way at night, a warm glow over the city to
    the southwest, and two cloud layers projected onto a plane overhead: lit cumulus (each
    texel looks a step toward the sun, so the sunward sides brighten and the far sides fall
    into shade, with a silver edge against the sun) and thin high cirrus.
  */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(600, 32, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader:
        'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 horizonAway; uniform vec3 sunDir; uniform vec3 sunCol;
        uniform vec3 cloudCol; uniform vec3 cloudShade; uniform float cloudAmt; uniform float cirrus;
        uniform float sunGlow; uniform vec3 moonDir; uniform float night;
        uniform vec3 cityCol; uniform float cityAmt; uniform float flash; uniform float uTime;
        uniform vec2 glowXZ; uniform vec2 lightXZ; uniform float bow; uniform vec3 bowDir;
        varying vec3 vP;
        // A spectral ramp, violet (0) to red (1), soft at both ends.
        vec3 spectrum(float t){
          vec3 c = vec3(smoothstep(0.42, 0.72, t) + 0.35 * (1.0 - smoothstep(0.0, 0.22, t)),
                        smoothstep(0.2, 0.48, t) * (1.0 - smoothstep(0.62, 0.92, t)),
                        1.0 - smoothstep(0.24, 0.5, t));
          return c * smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.84, 1.0, t));
        }
        float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vnoise(vec2 p){
          vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        // Fractal noise; the lighting and cirrus lookups use fewer octaves (cheaper on phones).
        float fbmN(vec2 p, int oct){
          float a = 0.5, s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
          for (int i = 0; i < 5; i++) { if (i >= oct) break; s += a * vnoise(p); p = m * p; a *= 0.5; }
          return s;
        }
        float fbm(vec2 p){ return fbmN(p, 5); }
        void main(){
          vec3 d = normalize(vP);
          float h = max(d.y, 0.0);
          vec3 S = normalize(sunDir);
          float sc = max(dot(d, S), 0.0);
          float toSun = dot(normalize(d.xz + 1e-4), normalize(glowXZ)) * 0.5 + 0.5;
          vec3 hz = mix(horizonAway, horizon, smoothstep(0.15, 0.85, toSun));
          vec3 col = mix(hz, top, pow(smoothstep(0.0, 1.0, h * 1.35), 0.62));
          // Haze around the sun, warmest low on the horizon beneath it.
          col += sunCol * (pow(sc, 8.0) * 0.22 + pow(sc, 90.0) * 0.4 + exp(-h * 9.0) * pow(sc, 3.0) * 0.25) * sunGlow;
          // The city's light dome, low over the coast to the southwest (+X).
          vec2 dx = normalize(d.xz + 1e-4);
          col += cityCol * cityAmt * exp(-h * 12.0) * pow(max(dot(dx, vec2(0.97, 0.24)), 0.0), 5.0);
          if (night > 0.0) {
            // A faint Milky Way: a soft band across the sky, mottled.
            float band = exp(-pow(dot(d, normalize(vec3(0.35, 0.55, -0.76))) * 5.0, 2.0));
            // Mottled in coordinates along the band itself, which have no seam.
            float mw = fbmN(vec2(dot(d, vec3(0.844, -0.536, 0.0)) * 5.0, dot(d, vec3(-0.41, -0.64, -0.65)) * 5.0) + 11.0, 4);
            col += vec3(0.5, 0.56, 0.78) * band * smoothstep(0.3, 0.85, mw) * 0.06 * night * smoothstep(0.02, 0.3, d.y);
            // The moon: a crisp disc with darker maria, limb-shaded, and a small halo.
            vec3 M = normalize(moonDir);
            float mc = dot(d, M);
            vec3 t1 = normalize(cross(M, vec3(0.0, 1.0, 0.0))), t2 = cross(t1, M);
            vec2 q = vec2(dot(d, t1), dot(d, t2)) / 0.024;
            float r = length(q);
            if (mc > 0.0 && r < 1.0) {
              float maria = fbm(q * 1.8 + 7.0);
              vec3 mcol = vec3(0.96, 0.94, 0.88) * (1.45 - 0.55 * smoothstep(0.42, 0.66, maria)) * (0.78 + 0.22 * sqrt(1.0 - r * r));
              col = mix(col, mcol, smoothstep(1.0, 0.94, r) * night);
            }
            col += vec3(0.55, 0.65, 0.9) * (pow(max(mc, 0.0), 900.0) * 0.18 + pow(max(mc, 0.0), 60.0) * 0.035) * night;
          }
          // The sun's disc, limb-darkened; bright enough for the bloom to carry its glare.
          float sr = acos(clamp(dot(d, S), -1.0, 1.0)) / 0.018;
          if (sr < 1.0 && sunGlow > 0.3 && night < 0.5) col = mix(col, sunCol * (3.2 + 1.6 * sqrt(1.0 - sr * sr)), smoothstep(1.0, 0.9, sr) * smoothstep(0.3, 0.7, sunGlow));
          float dens = 0.0;
          if (d.y > 0.0) {
            vec2 uv = d.xz / (d.y + 0.1);
            vec2 wind = vec2(uTime * 0.008, uTime * 0.003);
            vec2 p = uv * 1.25 + wind;
            float n = fbm(p);
            float thr = mix(0.74, 0.26, cloudAmt);
            float fade = smoothstep(0.0, 0.1, d.y);
            dens = smoothstep(thr, thr + 0.2, n) * fade;
            float n2 = fbmN(p + normalize(lightXZ) * 0.16, 3);
            float lit = clamp(0.6 + (n - n2) * 5.0, 0.0, 1.0);
            vec3 cc = mix(cloudShade, cloudCol, lit);
            // Silver lining on the thin edges against the sun.
            cc += sunCol * pow(sc, 5.0) * (1.0 - smoothstep(thr, thr + 0.35, n)) * 1.4 * sunGlow;
            // Far clouds sink into the horizon haze.
            cc = mix(cc, hz, (1.0 - smoothstep(0.02, 0.4, d.y)) * 0.5);
            col = mix(col, cc, dens);
            // Thin, streaky cirrus high above.
            vec2 pc = vec2(uv.x * 0.32 + uv.y * 0.22, uv.y * 1.7 - uv.x * 0.45) + wind * 1.6;
            float ci = smoothstep(0.52, 0.82, fbmN(pc * 1.3, 4)) * cirrus * fade * (1.0 - dens);
            col = mix(col, cloudCol + sunCol * 0.25 * sunGlow, ci * 0.55);
          }
          if (bow > 0.0 && d.y > -0.02) {
            // The primary bow at 42 degrees (red outside), a fainter, reversed secondary at 51,
            // the sky a touch brighter inside the first and darker between the two.
            float ang = degrees(acos(clamp(dot(d, bowDir), -1.0, 1.0)));
            float uneven = 0.75 + 0.5 * vnoise(d.xz * 5.0 + 3.0);
            vec3 rb = spectrum((ang - 39.8) / 3.0) + spectrum((54.4 - ang) / 4.2) * 0.16;
            // Only the colors in the sunlight can come back: a low sun's bow is redder.
            rb *= mix(vec3(1.0), sunCol, 0.75);
            float inside = (1.0 - smoothstep(37.0, 40.5, ang)) * smoothstep(10.0, 38.0, ang);
            float gap = smoothstep(42.6, 43.6, ang) * (1.0 - smoothstep(49.0, 50.4, ang));
            col = col * (1.0 - 0.09 * gap * bow) + (rb * 0.25 * uneven + inside * 0.035) * bow * smoothstep(-0.02, 0.03, d.y);
          }
          // Lightning lights the cloud deck from inside.
          col += flash * vec3(0.72, 0.78, 1.0) * (0.25 + dens * 0.9);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  sky.renderOrder = -1;
  scene.add(sky);

  // Stars: per-star size, brightness and a slow twinkle, fading toward the horizon haze.
  const starGeo = new THREE.BufferGeometry();
  const starPos: number[] = [], starSize: number[] = [], starPhase: number[] = [];
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * Math.PI * 2;
    const e = Math.asin(Math.random() * 0.96 + 0.03);
    starPos.push(Math.cos(a) * Math.cos(e) * 500, Math.sin(e) * 500, Math.sin(a) * Math.cos(e) * 500);
    const big = Math.random();
    starSize.push(big > 0.97 ? 3.2 : big > 0.85 ? 2.2 : 1.4);
    starPhase.push(Math.random() * 6.28);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  starGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(starSize, 1));
  starGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(starPhase, 1));
  const starUniforms = { uTime: { value: 0 }, uPx: { value: 1 }, uOn: { value: 0 } };
  const stars = new THREE.Points(
    starGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: starUniforms,
      vertexShader: `
        attribute float aSize; attribute float aPhase; uniform float uTime; uniform float uPx; uniform float uOn;
        varying float vA;
        void main(){
          vec3 d = normalize(position);
          float tw = 0.75 + 0.25 * sin(uTime * (1.3 + aPhase * 0.4) + aPhase * 7.0);
          vA = tw * smoothstep(0.02, 0.22, d.y) * (0.45 + aSize * 0.22) * uOn;
          gl_PointSize = aSize * uPx;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying float vA;
        void main(){
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.2, r) * vA;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vec3(0.92, 0.95, 1.0) * a, a);
        }`,
    }),
  );
  stars.frustumCulled = false;
  scene.add(stars);

  // Lightning: a forked bolt far out over the sea, rebuilt for every strike.
  const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.4, 6.5), fog: false, side: THREE.DoubleSide });
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), boltMat);
  bolt.visible = false;
  bolt.frustumCulled = false;
  scene.add(bolt);
  const buildBolt = () => {
    const x0 = (Math.random() - 0.5) * 900, z0 = -420 - Math.random() * 200;
    // The ribbon faces the town (origin).
    const len = Math.hypot(x0, z0);
    const ax = -z0 / len, az = x0 / len;
    const pos: number[] = [];
    const strand = (sx: number, sy: number, ey: number, w: number, depth: number) => {
      let x = sx, y = sy;
      const steps = Math.max(5, Math.round((sy - ey) / 6));
      let lean = (Math.random() - 0.5) * 4;
      for (let i = 0; i < steps; i++) {
        // Short jagged steps with the odd sharp kink, thinning as it goes down.
        if (Math.random() < 0.2) lean = (Math.random() - 0.5) * 8;
        const ny = y - ((sy - ey) / steps) * (0.6 + Math.random() * 0.8);
        const nx = x + lean + (Math.random() - 0.5) * (Math.random() < 0.15 ? 26 : 9);
        const wa = w * (1 - (i / steps) * 0.5), wb = w * (1 - ((i + 1) / steps) * 0.5);
        const pts = [[x - wa, y], [x + wa, y], [nx + wb, ny], [x - wa, y], [nx + wb, ny], [nx - wb, ny]];
        for (const [u, v] of pts) pos.push(x0 + ax * u, v, z0 + az * u);
        if (depth < 2 && Math.random() < 0.22) strand(nx, ny, ny - (ny - ey) * (0.25 + Math.random() * 0.35), wa * 0.5, depth + 1);
        x = nx; y = ny;
        if (y <= ey) break;
      }
    };
    strand(0, 170, -2, 1.1, 0);
    bolt.geometry.dispose();
    bolt.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return Math.hypot(x0, z0);
  };
  let nextStrike = 5 + Math.random() * 6;
  let strikeT = -1;
  let onThunder: ((distance: number) => void) | null = null;

  // Shimmering Mediterranean sun/moon-path reflection across the open sea (1 draw call).
  const glintUniforms = {
    uTime: { value: 0 },
    glintDir: { value: new THREE.Vector3(30, 32, -28).normalize() },
    glintCol: { value: new THREE.Color(0xfff4d6) },
    glintAmt: { value: 0.48 },
  };
  const seaGlint = new THREE.Mesh(
    new THREE.PlaneGeometry(920, 520),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      uniforms: glintUniforms,
      vertexShader:
        'varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: `
        uniform float uTime; uniform vec3 glintDir; uniform vec3 glintCol; uniform float glintAmt;
        varying vec3 vW;
        void main(){
          if (glintAmt <= 0.01) discard;
          vec3 V = normalize(cameraPosition - vW);
          float t = uTime * 1.35;
          float w1 = cos(vW.x * 0.24 + vW.z * 0.38 + t) * 0.055;
          float w2 = sin(vW.x * 0.42 - vW.z * 0.55 - t * 1.2) * 0.045;
          float w3 = cos(vW.x * 0.85 + vW.z * 0.92 + t * 1.7) * 0.025;
          vec3 N = normalize(vec3(w1 + w3, 1.0, w2 - w3));
          vec3 R = reflect(-normalize(glintDir), N);
          float d = max(dot(V, R), 0.0);
          float spec = pow(d, 56.0) * 1.1 + pow(d, 14.0) * 0.16;
          float shoreFade = smoothstep(-60.0, -76.0, vW.z);
          float distFade = 1.0 - smoothstep(260.0, 540.0, length(vW.xz - cameraPosition.xz));
          float alpha = spec * glintAmt * shoreFade * distFade;
          if (alpha <= 0.004) discard;
          gl_FragColor = vec4(glintCol * alpha, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  seaGlint.rotation.x = -Math.PI / 2;
  seaGlint.position.set(140, -1.57, -320);
  seaGlint.frustumCulled = false;
  scene.add(seaGlint);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  const shadowRes = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 820 ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowRes, shadowRes);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 120;
  sun.shadow.camera.left = -34;
  sun.shadow.camera.right = 34;
  sun.shadow.camera.top = 34;
  sun.shadow.camera.bottom = -34;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.025;
  // Soft penumbrae: three's PCF samples a rotated Vogel disk this many texels wide.
  sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envCache = new Map<SkyMode, THREE.WebGLRenderTarget>();
  const getEnv = (mode: SkyMode) => {
    const cached = envCache.get(mode);
    if (cached) return cached;
    const s = SKY[mode];
    const es = new THREE.Scene();
    const eGeo = new THREE.SphereGeometry(20, 16, 10);
    const eMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        top: { value: new THREE.Color(s.skyTop) },
        horizon: { value: new THREE.Color(s.skyHorizon) },
        away: { value: new THREE.Color(awayHex(mode)) },
        // The sun is on +x here; aimLight() turns the whole map to where it stands now.
        sunXZ: { value: new THREE.Vector2(1, 0) },
        ground: { value: new THREE.Color(s.hemiGround) },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      // The same sun-side / far-side horizon as the sky, so the sea reflects violet, not orange, at sunset.
      fragmentShader: 'uniform vec3 top; uniform vec3 horizon; uniform vec3 away; uniform vec2 sunXZ; uniform vec3 ground; varying vec3 vP; void main(){ float k = smoothstep(0.15, 0.85, dot(normalize(vP.xz + 1e-4), sunXZ) * 0.5 + 0.5); vec3 hz = mix(away, horizon, k); vec3 c = vP.y >= 0.0 ? mix(hz, top, pow(vP.y, 0.65)) : mix(hz, ground, pow(-vP.y, 0.7)); gl_FragColor = vec4(c, 1.0); }',
    });
    es.add(new THREE.Mesh(eGeo, eMat));
    const discGeo = new THREE.SphereGeometry(2.6, 10, 8);
    const discMat = new THREE.MeshBasicMaterial({
      color: mode === 'night' ? 0xd2dcff : mode === 'sunset' ? 0xffc684 : mode === 'rain' ? 0xd0d8e0 : 0xfff5d6,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.set(mode === 'night' || mode === 'sunset' ? 15.2 : 10.8, mode === 'sunset' ? 4.5 : 12, 0);
    es.add(disc);
    const bandGeo = new THREE.RingGeometry(19.4, 19.6, 24);
    const bandMat = new THREE.MeshBasicMaterial({
      color: mode === 'night' ? 0x243463 : mode === 'sunset' ? 0xf6a97b : mode === 'rain' ? 0x9aa4ae : 0xe9f3f8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    });
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.rotation.x = Math.PI / 2;
    es.add(band);
    const rt = pmrem.fromScene(es, 0.04);
    eGeo.dispose(); eMat.dispose(); discGeo.dispose(); discMat.dispose(); bandGeo.dispose(); bandMat.dispose();
    envCache.set(mode, rt);
    return rt;
  };

  /*
    The scene always reads one environment texture, `envOut`; the per-hour maps are copied
    into it. A transition mixes the old map with the new one there, so no material ever sees
    its environment swapped (which would make three re-check them all). three keeps these maps
    as cubes with a mip per roughness, so the mix is one small square per face and mip.
  */
  let envOut: THREE.WebGLRenderTarget | null = null;
  let envFrom: THREE.WebGLRenderTarget | null = null;
  const mixUniforms = {
    a: { value: null as THREE.Texture | null }, b: { value: null as THREE.Texture | null },
    k: { value: 1 }, face: { value: 0 }, lod: { value: 0 },
  };
  const mixScene = new THREE.Scene();
  const mixQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: mixUniforms,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // The direction of each texel on its own cube face, so every texel reads its counterpart.
    fragmentShader: `
      uniform samplerCube a; uniform samplerCube b; uniform float k; uniform int face; uniform float lod;
      varying vec2 vP;
      void main(){
        vec3 d = face == 0 ? vec3(1.0, -vP.y, -vP.x) : face == 1 ? vec3(-1.0, -vP.y, vP.x)
          : face == 2 ? vec3(vP.x, 1.0, vP.y) : face == 3 ? vec3(vP.x, -1.0, -vP.y)
          : face == 4 ? vec3(vP.x, -vP.y, 1.0) : vec3(-vP.x, -vP.y, -1.0);
        gl_FragColor = mix(textureLod(a, d, lod), textureLod(b, d, lod), k);
      }`,
  }));
  mixQuad.frustumCulled = false;
  mixScene.add(mixQuad);
  const mixCam = new THREE.Camera();
  /** An empty environment map, laid out like the generator's own. */
  const envTarget = () => pmrem.fromScene(new THREE.Scene());
  const mixEnv = (a: THREE.Texture, b: THREE.Texture, k: number, out: THREE.WebGLRenderTarget) => {
    mixUniforms.a.value = a; mixUniforms.b.value = b; mixUniforms.k.value = k;
    const prev = renderer.getRenderTarget();
    const mips = Math.max(1, out.texture.mipmaps?.length ?? 1);
    for (let lod = 0; lod < mips; lod++) {
      const size = out.width >> lod;
      out.viewport.set(0, 0, size, size);
      mixUniforms.lod.value = lod;
      for (let face = 0; face < 6; face++) {
        mixUniforms.face.value = face;
        renderer.setRenderTarget(out, face, lod);
        renderer.render(mixScene, mixCam);
      }
    }
    out.viewport.set(0, 0, out.width, out.height);
    renderer.setRenderTarget(prev);
  };
  /** Keep the environment as it looks now, to fade away from. */
  const holdEnv = () => {
    if (!envOut) return;
    envFrom ??= envTarget();
    mixEnv(envOut.texture, envOut.texture, 0, envFrom);
  };
  let envSkip = 0;
  const setEnv = (mode: SkyMode, k: number) => {
    // Every third frame of a transition is plenty for something this soft.
    if (k > 0 && k < 1 && ++envSkip % 3) return;
    const to = getEnv(mode);
    envOut ??= envTarget();
    mixEnv(k < 1 && envFrom ? envFrom.texture : to.texture, to.texture, k, envOut);
    scene.environment = envOut.texture;
  };

  const rim = new THREE.DirectionalLight(0xffe1b8, 0.72);
  scene.add(rim, rim.target);

  const rainGeo = new THREE.BufferGeometry();
  const rainArr = new Float32Array(RAIN_COUNT * 6);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const x = -25 + Math.random() * 50;
    const y = Math.random() * 18;
    const z = -25 + Math.random() * 50;
    const len = 0.5 + Math.random() * 0.5;
    rainArr.set([x, y, z, x + RAIN_SLANT * len, y - len, z], i * 6);
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainArr, 3));
  const rain = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: 0xb8c6d6, transparent: true, opacity: RAIN_OPACITY }),
  );
  rain.visible = false;
  scene.add(rain);

  /** The mode asked for, and the one the town goes by (lamps, people): it flips mid-transition. */
  let skyMode: SkyMode = isNightTheme() ? 'night' : 'day';
  let shownMode: SkyMode = skyMode;
  let bound: SkyTargets | null = null;
  /** Plain numbers that ease with the rest: hemisphere light, the rain. */
  const eased = { hemi: 1, rain: 0 };
  /** The hour of the sun, or of the moon at night. */
  let hour = HOURS[skyMode].from, moonUp = skyMode === 'night';
  let wet = 0, wetShown = -1;
  let bowT = -1;
  const fog = new THREE.Fog(0xffffff, 80, 290);
  scene.fog = fog;

  // ---- Transitions ----
  interface Channel { get(): number[]; set(v: number[]): void }
  const num = <K extends string>(o: { [P in K]: number }, k: K): Channel => ({ get: () => [o[k]], set: (v) => { (o as Record<K, number>)[k] = v[0]; } });
  const vec = (c: THREE.Color | THREE.Vector2 | THREE.Vector3): Channel => ({ get: () => c.toArray() as number[], set: (v) => { c.fromArray(v); } });
  /** Everything `applySky` writes that should ease rather than jump. */
  const makeChannels = (): Channel[] => {
    const u = skyUniforms, w = waterUniforms;
    const list: Channel[] = [
      ...[u.top, u.horizon, u.horizonAway, u.sunCol, u.cloudCol, u.cloudShade, u.cityCol, glintUniforms.glintCol, w.uDeep, w.uShallow].map((x) => vec(x.value)),
      ...[u.cloudAmt, u.cirrus, u.night, u.cityAmt, w.uClarity, w.uChop, w.uCaustic, foliageUniforms.uWind, facadeUniforms.uInteriorLight, facadeUniforms.uShopLight, facadeUniforms.uFarLit, starUniforms.uOn].map((x) => num(x, 'value')),
      vec(fog.color), num(fog, 'near'), num(fog, 'far'),
      vec(sun.color), num(sun, 'intensity'), vec(rim.color), num(rim, 'intensity'), vec(hemi.color), vec(hemi.groundColor),
      num(eased, 'hemi'), num(eased, 'rain'), num(scene, 'environmentIntensity'),
    ];
    if (bound) {
      list.push(vec(bound.waterMat.color), num(bound.waterMat, 'envMapIntensity'), num(bound.litWindowMat, 'emissiveIntensity'), num(bound.underpassLight, 'intensity'));
      for (const m of [...bound.lampGlass, ...bound.riderLights]) list.push(num(m, 'emissiveIntensity'));
    }
    return list;
  };
  /*
    The hour, and the sun's (or moon's) glare. By day the sun runs along its path from one hour to
    the next; to and from the night the light fades out, changes places, and comes up again.
  */
  interface Glare { hour: number; glow: number; amt: number; turn: number }
  const glare = (): Glare => ({ hour, glow: skyUniforms.sunGlow.value, amt: glintUniforms.glintAmt.value, turn: scene.environmentRotation.y });
  /** Put the sun or the moon, and all that depends on where it is, at the present hour. */
  const aimLight = () => {
    const dir = skyUniforms.sunDir.value.fromArray(moonUp ? moonAt(hour) : sunAt(hour)), flat = Math.hypot(dir.x, dir.z) || 1;
    if (moonUp) skyUniforms.moonDir.value.copy(dir);
    else {
      skyUniforms.glowXZ.value.set(dir.x / flat, dir.z / flat);
      if (bowT < 0) skyUniforms.bowDir.value.set(-dir.x / flat, -0.25, -dir.z / flat).normalize();
    }
    skyUniforms.lightXZ.value.set(dir.x / flat, dir.z / flat);
    // The glitter lies on the sea even when the sun has gone round behind the town.
    glintUniforms.glintDir.value.set(dir.x, Math.min(dir.y, 0.56), Math.min(dir.z, -0.4)).normalize();
    // The reflections have the sun on +x.
    if (!fade) scene.environmentRotation.y = Math.atan2(-dir.z, dir.x);
  };
  interface Fade { t: number; channels: Channel[]; from: number[][]; to: number[][]; g0: Glare; g1: Glare; swap: boolean; before: SkyMode }
  let fade: Fade | null = null;
  const stepFade = (dt: number) => {
    if (!fade) return;
    fade.t = Math.min(FADE, fade.t + dt);
    const x = fade.t / FADE, k = x * x * (3 - 2 * x);
    fade.channels.forEach((c, i) => {
      const a = fade!.from[i], b = fade!.to[i];
      c.set(a.map((v, j) => v + (b[j] - v) * k));
    });
    const { g0, g1, swap } = fade;
    hour = swap ? (k < 0.5 ? g0.hour : g1.hour) : g0.hour + (g1.hour - g0.hour) * k;
    moonUp = (k < 0.5 ? fade.before : skyMode) === 'night';
    const mix = (a: number, b: number) => (swap ? (k < 0.5 ? a * (1 - 2 * k) : b * (2 * k - 1)) : a + (b - a) * k);
    skyUniforms.sunGlow.value = mix(g0.glow, g1.glow);
    glintUniforms.glintAmt.value = mix(g0.amt, g1.amt);
    if (swap) sun.intensity *= Math.min(1, Math.abs(1 - 2 * k) * 1.4);
    aimLight();
    const turn = g1.turn - g0.turn;
    scene.environmentRotation.y = g0.turn + (turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2) * k;
    shownMode = k < 0.5 ? fade.before : skyMode;
    setEnv(skyMode, k);
    onApply?.(skyMode, k);
    if (x >= 1) fade = null;
  };
  /** Change the sky over a few seconds. Falls back to a cut while the game isn't being drawn. */
  let lastFrame = -1e9;
  const go = (mode: SkyMode, force = false) => {
    if (mode === skyMode && !fade) return;
    if (!force && (reduced.matches || performance.now() - lastFrame > 400)) { applySky(mode, skyMode); return; }
    const before = shownMode, was = skyMode;
    const channels = makeChannels();
    const from = channels.map((c) => c.get()), g0 = glare();
    holdEnv();
    onApply?.(mode, 0);
    const keepWet = wet, bowOn = was === 'rain' && (mode === 'day' || mode === 'sunset');
    applySky(mode, was);
    wet = keepWet;
    if (bowOn) bowT = 0;
    fade = { t: 0, channels, from, to: channels.map((c) => c.get()), g0, g1: glare(), swap: (before === 'night') !== (mode === 'night'), before };
    stepFade(0);
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  /** What follows from the eased numbers: the rain, the sea glint, the stars, the wet ground. */
  const showWeather = () => {
    hemi.intensity = eased.hemi + skyUniforms.flash.value * 0.9;
    rain.visible = eased.rain > 0.01;
    rain.material.opacity = RAIN_OPACITY * eased.rain;
    stars.visible = starUniforms.uOn.value > 0.01;
    seaGlint.visible = glintUniforms.glintAmt.value > 0.01;
    // In over a few seconds as the shower clears, there for about a minute.
    const sm = (a: number, b: number) => { const t = Math.min(1, Math.max(0, (bowT - a) / (b - a))); return t * t * (3 - 2 * t); };
    skyUniforms.bow.value = bowT < 0 ? 0 : sm(2.5, 8) * (1 - sm(50, 70)) * Math.min(1, Math.max(0, (skyUniforms.sunGlow.value - 0.25) / 0.6));
    if (Math.abs(wet - wetShown) > 0.004 || (wet !== wetShown && (wet === 0 || wet === 1))) {
      wetShown = wet;
      groundUniforms.uWet.value = wet;
      bound?.wetMats.forEach((m) => { const dry = (m.userData.dryRoughness ??= m.roughness) as number; m.roughness = dry + (0.35 - dry) * wet; });
    }
  };

  /** Set the sky at once, everything at its final value. */
  const applySky = (mode: SkyMode, was?: SkyMode) => {
    skyMode = shownMode = mode;
    fade = null;
    hour = firstHour(mode, was);
    moonUp = mode === 'night';
    aimLight();
    wet = mode === 'rain' ? 1 : 0;
    const s = SKY[mode];
    skyUniforms.top.value.setHex(s.skyTop);
    skyUniforms.horizon.value.setHex(s.skyHorizon);
    skyUniforms.horizonAway.value.setHex(awayHex(mode));
    skyUniforms.sunCol.value.setHex(mode === 'day' ? 0xfff0c4 : mode === 'sunset' ? 0xffc07a : mode === 'night' ? 0xdbe6ff : 0xc9d4e0);
    skyUniforms.sunGlow.value = mode === 'day' ? 1.0 : mode === 'sunset' ? 1.2 : mode === 'night' ? 0.2 : 0.0;
    // Clouds: lit tops and shaded bases per time of day; the rain is a full, low deck.
    skyUniforms.cloudCol.value.setHex(mode === 'day' ? 0xffffff : mode === 'sunset' ? 0xffc39a : mode === 'rain' ? 0x8e98a4 : 0x3a4a76);
    skyUniforms.cloudShade.value.setHex(mode === 'day' ? 0xa6b4c8 : mode === 'sunset' ? 0x6c5878 : mode === 'rain' ? 0x4c5664 : 0x131b34);
    skyUniforms.cloudAmt.value = mode === 'day' ? 0.4 : mode === 'sunset' ? 0.46 : mode === 'rain' ? 0.97 : 0.26;
    skyUniforms.cirrus.value = mode === 'day' ? 0.35 : mode === 'sunset' ? 0.75 : mode === 'rain' ? 0 : 0.2;
    skyUniforms.night.value = mode === 'night' ? 1 : 0;
    skyUniforms.cityCol.value.setHex(mode === 'rain' ? 0x9a8a78 : 0xd08a4a);
    skyUniforms.cityAmt.value = mode === 'night' ? 0.32 : mode === 'rain' ? 0.12 : mode === 'sunset' ? 0.06 : 0;
    glintUniforms.glintCol.value.setHex(mode === 'sunset' ? 0xffbe76 : mode === 'night' ? 0xd2e0ff : 0xfff5dc);
    glintUniforms.glintAmt.value = mode === 'sunset' ? 0.85 : mode === 'day' ? 0.45 : mode === 'night' ? 0.36 : 0.0;
    setEnv(mode, 1);
    // The sky-colored environment is the main fill; the hemisphere light only lifts the ground bounce.
    scene.environmentIntensity = mode === 'day' ? 0.9 : mode === 'sunset' ? 0.78 : mode === 'rain' ? 0.78 : 0.55;
    fog.color.setHex(s.fog);
    fog.near = s.fogNear;
    fog.far = s.fogFar;
    sun.color.setHex(s.sunColor);
    sun.intensity = s.sunIntensity;
    rim.color.setHex(mode === 'night' ? 0x8bb6ff : mode === 'sunset' ? 0x7c9ce0 : mode === 'rain' ? 0xc2d0de : 0xbcd4f2);
    // An unshadowed rim light reaches into cast shadows, so keep it cool and gentle.
    rim.intensity = mode === 'day' ? 0.26 : mode === 'sunset' ? 0.38 : mode === 'rain' ? 0.45 : 0.4;
    hemi.color.setHex(s.hemiSky);
    hemi.groundColor.setHex(s.hemiGround);
    eased.hemi = s.hemiIntensity;
    eased.rain = mode === 'rain' ? 1 : 0;
    onApply?.(mode, 1);
    // Unlit rooms behind the glass: dim by day, near black at night (lit rooms use the emissive).
    facadeUniforms.uInteriorLight.value = mode === 'day' ? 0.34 : mode === 'sunset' ? 0.24 : mode === 'rain' ? 0.2 : 0.015;
    facadeUniforms.uFarLit.value = mode === 'day' ? 0 : mode === 'sunset' ? 0.35 : mode === 'rain' ? 0.2 : 0.9;
    facadeUniforms.uShopLight.value = mode === 'day' ? 0.3 : mode === 'sunset' ? 0.42 : mode === 'rain' ? 0.4 : 0.55;
    starUniforms.uOn.value = mode === 'night' ? 1 : 0;
    if (mode !== 'rain') { strikeT = -1; bolt.visible = false; skyUniforms.flash.value = 0; }
    showWeather();

    if (bound) {
      bound.waterMat.color.setHex(s.sea);
      waterUniforms.uDeep.value.setHex(s.seaDeep);
      // A low sun leaves the sky over the sea dim: keep the reflection from washing the water out.
      bound.waterMat.envMapIntensity = mode === 'day' ? 1.25 : mode === 'sunset' ? 0.55 : mode === 'rain' ? 1.1 : 1;
      waterUniforms.uShallow.value.setHex(mode === 'day' ? 0x48b5a8 : mode === 'sunset' ? 0x24566a : mode === 'rain' ? 0x5f8584 : 0x123844);
      waterUniforms.uClarity.value = mode === 'day' ? 1 : mode === 'sunset' ? 0.35 : mode === 'rain' ? 0.5 : 0.35;
      waterUniforms.uChop.value = mode === 'rain' ? 1.6 : 1;
      foliageUniforms.uWind.value = mode === 'rain' ? 1.9 : mode === 'night' ? 0.7 : 1;
      waterUniforms.uCaustic.value = mode === 'day' ? 1 : mode === 'sunset' ? 0.5 : mode === 'rain' ? 0.12 : 0;
      bound.lampGlass.forEach((m) => {
        m.emissiveIntensity = mode === 'sunset' ? 1.5 : s.lampsOn ? 2.6 : 0.05;
      });
      bound.litWindowMat.emissiveIntensity = mode === 'night' ? 1.3 : mode === 'sunset' ? 0.55 : mode === 'rain' ? 0.5 : 0;
      bound.underpassLight.intensity = mode === 'day' ? 6 : mode === 'sunset' ? 8 : 10;
      if (bound.phoneScreen) bound.phoneScreen.emissiveIntensity = mode === 'night' ? 1.6 : 0.6;
      bound.riderLights.forEach((l) => {
        l.emissiveIntensity = s.lampsOn ? 2 : 0.2;
      });
    }

    root.querySelectorAll<HTMLButtonElement>('[data-sky]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.sky === mode));
    });
  };

  const bindTargets = (targets: SkyTargets) => {
    bound = targets;
    wetShown = -1;
    applySky(skyMode);
    onThemeChange((night) => {
      go(night ? 'night' : skyMode === 'rain' || skyMode === 'sunset' ? skyMode : 'day');
    });
    root.querySelectorAll<HTMLButtonElement>('[data-sky]').forEach((b) => {
      b.addEventListener('click', () => go(b.dataset.sky as SkyMode));
    });
  };

  const updateRain = (dt: number, camLook: THREE.Vector3) => {
    skyUniforms.uTime.value += dt;
    glintUniforms.uTime.value = skyUniforms.uTime.value;
    starUniforms.uTime.value = skyUniforms.uTime.value;
    starUniforms.uPx.value = renderer.getPixelRatio();
    lastFrame = performance.now();
    if (fade) stepFade(dt);
    else { hour = nextHour(skyMode, hour, dt); aimLight(); }
    if (shownMode === 'rain') wet = Math.min(1, wet + dt / SOAK);
    else if (wet > 0) wet = Math.max(0, wet - dt / DRY);
    if (bowT >= 0) { bowT += dt; if (bowT > 72) bowT = -1; }
    showWeather();
    if (!rain.visible) return;
    // Thunderstorm: every 9-23 s a strike out at sea, a double flicker, then thunder.
    if (skyMode === 'rain') nextStrike -= dt;
    if (nextStrike <= 0) {
      nextStrike = 9 + Math.random() * 14;
      strikeT = 0;
      const dist = buildBolt();
      onThunder?.(dist);
    }
    if (strikeT >= 0) {
      strikeT += dt;
      const t = strikeT;
      const f = t < 0.07 ? 1 : t < 0.13 ? 0.15 : t < 0.22 ? 0.85 : Math.max(0, 0.85 - (t - 0.22) * 3);
      skyUniforms.flash.value = f;
      bolt.visible = t < 0.3 && f > 0.3;
      if (t > 0.6) { strikeT = -1; skyUniforms.flash.value = 0; bolt.visible = false; }
    }
    rain.position.set(camLook.x, Math.max(0, camLook.y - 2), camLook.z);
    const fall = 17 * dt, drift = fall * RAIN_SLANT;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const o = i * 6;
      rainArr[o + 1] -= fall; rainArr[o + 4] -= fall;
      rainArr[o] += drift; rainArr[o + 3] += drift;
      if (rainArr[o + 1] < -1) {
        rainArr[o + 1] += 18; rainArr[o + 4] += 18;
        rainArr[o] -= 18 * RAIN_SLANT; rainArr[o + 3] -= 18 * RAIN_SLANT;
      }
    }
    rainGeo.attributes.position.needsUpdate = true;
  };

  const followTarget = (camLook: THREE.Vector3) => {
    const dir = skyUniforms.sunDir.value, flat = Math.hypot(dir.x, dir.z) || 1;
    sun.position.copy(camLook).addScaledVector(dir, SUN_AT);
    // The shadow map's box covers the same stretch of ground whatever the sun's height, plus the walls that stand on it.
    const box = sun.shadow.camera, bottom = -SHADOW_REACH * dir.y, top = Math.min(34, -bottom + SHADOW_WALLS * flat);
    if (Math.abs(box.top - top) + Math.abs(box.bottom - bottom) > 0.02) { box.top = top; box.bottom = bottom; box.updateProjectionMatrix(); }
    sun.target.position.copy(camLook);
    sun.target.updateMatrixWorld();
    // The cool fill comes from the other side.
    rim.position.set(camLook.x - (dir.x / flat) * 37, camLook.y + 18, camLook.z - (dir.z / flat) * 37);
    rim.target.position.copy(camLook);
    rim.target.updateMatrixWorld();
  };

  const dispose = () => {
    envCache.forEach((rt) => rt.dispose());
    envCache.clear();
    envOut?.dispose();
    envFrom?.dispose();
    envOut = envFrom = null;
    pmrem.dispose();
  };

  return {
    sky,
    sun,
    rim,
    hemi,
    rain,
    /** The mode the town goes by; during a transition it flips halfway. */
    getMode: () => shownMode,
    /** How hard it is raining, 0 to 1. */
    raining: () => eased.rain,
    /** Walktest: the hour, and how to set it. */
    getHour: () => hour,
    setHour: (h: number) => { hour = h; aimLight(); },
    /** Change the sky over a few seconds (the buttons and the theme do this too). */
    go,
    /** After a lost graphics context: the reflection maps lived on the GPU, so draw them again. */
    restore: () => { const at = hour; envCache.forEach((rt) => rt.dispose()); envCache.clear(); applySky(skyMode); hour = at; aimLight(); },
    /** Walktest: strike on the next rain frame. */
    strikeSoon: () => { nextStrike = 0; },
    /** Called at each lightning strike with its distance (m), for the thunder. */
    set onThunder(fn: ((distance: number) => void) | null) { onThunder = fn; },
    applySky,
    bindTargets,
    updateRain,
    followTarget,
    dispose,
  };
}
