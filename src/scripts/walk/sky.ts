/*
  Sky dome gradient shader, stars, moon, sun + rim directional lights,
  and rain streak particle system for the 3D seafront walk.
*/
import * as THREE from 'three';
import { waterUniforms } from './waterShaders';
import { foliageUniforms } from './foliage';
import { isNightTheme, onThemeChange, SKY, type SkyMode } from './theme';
import { facadeUniforms, groundUniforms } from './facadeShaders';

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

/** Builds sky dome, lighting rig, rain streaks, and theme/sky mode switching. */
export function createSkySystem(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  root: HTMLElement,
  /** Told the sky mode on every change, for the post-processing look (exposure lives there). */
  onApply?: (mode: SkyMode) => void,
) {
  const skyUniforms = {
    top: { value: new THREE.Color() },
    horizon: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(30, 48, 22).normalize() },
    sunCol: { value: new THREE.Color(0xfff0c4) },
    cloudCol: { value: new THREE.Color(0xf8fbff) },
    cloudAmt: { value: 0.36 },
    sunGlow: { value: 1.0 },
    uTime: { value: 0 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(600, 24, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader:
        'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol;
        uniform vec3 cloudCol; uniform float cloudAmt; uniform float sunGlow; uniform float uTime;
        varying vec3 vP;
        void main(){
          vec3 d = normalize(vP);
          float h = clamp(d.y * 1.6, 0.0, 1.0);
          vec3 col = mix(horizon, top, pow(h, 0.72));
          if (sunGlow > 0.01) {
            float sc = max(dot(d, normalize(sunDir)), 0.0);
            float horizonWarm = exp(-abs(d.y) * 7.0) * pow(sc, 2.5) * 0.18;
            col += sunCol * (horizonWarm + pow(sc, 12.0) * 0.28 + smoothstep(0.9965, 0.9992, sc) * 1.35) * sunGlow;
          }
          if (d.y > 0.02) {
            vec2 uv = d.xz / (max(d.y, 0.06) + 0.14);
            float t = uTime * 0.016;
            float warp = sin(uv.x * 0.6 + uv.y * 0.5 + t) * 0.35;
            float c1 = sin((uv.x + warp) * 1.15 + t) * cos((uv.y - warp) * 0.95 - t * 0.7);
            float c2 = sin(uv.x * 2.5 - uv.y * 1.9 + t * 1.4) * 0.52;
            float c3 = cos(uv.x * 4.8 + uv.y * 4.1 - t * 2.1) * 0.24;
            float cl = smoothstep(0.18, 0.92, (c1 + c2 + c3) * 0.48 + 0.32) * smoothstep(0.02, 0.24, d.y);
            vec3 litCloud = mix(cloudCol, sunCol, sunGlow * 0.16);
            col = mix(col, litCloud, cl * cloudAmt);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  sky.renderOrder = -1;
  scene.add(sky);

  const starGeo = new THREE.BufferGeometry();
  const starPos: number[] = [];
  for (let i = 0; i < 500; i++) {
    const a = Math.random() * Math.PI * 2;
    const e = Math.random() * 0.9 + 0.08;
    starPos.push(
      Math.cos(a) * Math.cos(e) * 500,
      Math.sin(e) * 500,
      Math.sin(a) * Math.cos(e) * 500,
    );
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.6,
      sizeAttenuation: false,
      fog: false,
      transparent: true,
      opacity: 0.85,
    }),
  );
  scene.add(stars);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(9, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xf4efe0, fog: false }),
  );
  moon.position.set(-120, 140, -420);
  scene.add(moon);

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
  sun.shadow.mapSize.set(2048, 2048);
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
        ground: { value: new THREE.Color(s.hemiGround) },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; varying vec3 vP; void main(){ vec3 c = vP.y >= 0.0 ? mix(horizon, top, pow(vP.y, 0.65)) : mix(horizon, ground, pow(-vP.y, 0.7)); gl_FragColor = vec4(c, 1.0); }',
    });
    es.add(new THREE.Mesh(eGeo, eMat));
    const discGeo = new THREE.SphereGeometry(2.6, 10, 8);
    const discMat = new THREE.MeshBasicMaterial({
      color: mode === 'night' ? 0xd2dcff : mode === 'sunset' ? 0xffc684 : mode === 'rain' ? 0xd0d8e0 : 0xfff5d6,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.set(mode === 'night' ? -6 : mode === 'sunset' ? 14 : 9, mode === 'sunset' ? 4.5 : 12, mode === 'night' ? -14 : 6);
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

  const rim = new THREE.DirectionalLight(0xffe1b8, 0.72);
  scene.add(rim, rim.target);

  const rainGeo = new THREE.BufferGeometry();
  const rainArr = new Float32Array(RAIN_COUNT * 6);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const x = -25 + Math.random() * 50;
    const y = Math.random() * 18;
    const z = -25 + Math.random() * 50;
    rainArr.set([x, y, z, x + 0.05, y - 0.7, z], i * 6);
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainArr, 3));
  const rain = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: 0xb8c6d6, transparent: true, opacity: 0.55 }),
  );
  rain.visible = false;
  scene.add(rain);

  let skyMode: SkyMode = isNightTheme() ? 'night' : 'day';
  let bound: SkyTargets | null = null;

  const applySky = (mode: SkyMode) => {
    skyMode = mode;
    const s = SKY[mode];
    skyUniforms.top.value.setHex(s.skyTop);
    skyUniforms.horizon.value.setHex(s.skyHorizon);
    skyUniforms.sunCol.value.setHex(mode === 'day' ? 0xfff0c4 : mode === 'sunset' ? 0xffc07a : mode === 'night' ? 0xdbe6ff : 0xc9d4e0);
    skyUniforms.sunGlow.value = mode === 'day' ? 1.0 : mode === 'sunset' ? 1.25 : mode === 'night' ? 0.2 : 0.0;
    skyUniforms.sunDir.value.set(
      mode === 'night' ? -120 : mode === 'sunset' ? 46 : 30,
      mode === 'night' ? 140 : mode === 'sunset' ? 15 : 48,
      mode === 'night' ? -420 : mode === 'sunset' ? 20 : 22,
    ).normalize();
    skyUniforms.cloudCol.value.setHex(mode === 'day' ? 0xf8fbff : mode === 'sunset' ? 0xffcfb0 : mode === 'rain' ? 0x7f8a96 : 0x2c3c68);
    skyUniforms.cloudAmt.value = mode === 'day' ? 0.36 : mode === 'sunset' ? 0.42 : mode === 'rain' ? 0.55 : 0.16;
    glintUniforms.glintCol.value.setHex(mode === 'sunset' ? 0xffbe76 : mode === 'night' ? 0xd2e0ff : 0xfff5dc);
    glintUniforms.glintAmt.value = mode === 'sunset' ? 0.85 : mode === 'day' ? 0.45 : mode === 'night' ? 0.36 : 0.0;
    glintUniforms.glintDir.value.set(
      mode === 'night' ? -120 : mode === 'sunset' ? 46 : 30,
      mode === 'night' ? 140 : mode === 'sunset' ? 13 : 32,
      mode === 'night' ? -420 : mode === 'sunset' ? -24 : -28,
    ).normalize();
    seaGlint.visible = mode !== 'rain';
    scene.environment = getEnv(mode).texture;
    // The sky-colored environment is the main fill; the hemisphere light only lifts the ground bounce.
    scene.environmentIntensity = mode === 'day' ? 0.95 : mode === 'sunset' ? 0.8 : mode === 'rain' ? 0.78 : 0.55;
    scene.fog = new THREE.Fog(s.fog, s.fogNear, s.fogFar);
    sun.color.setHex(s.sunColor);
    sun.intensity = s.sunIntensity;
    rim.color.setHex(mode === 'night' ? 0x8bb6ff : mode === 'sunset' ? 0xffb47a : mode === 'rain' ? 0xc2d0de : 0xffe7c2);
    // An unshadowed rim light fills shadows flatly, so keep it a subtle edge light.
    rim.intensity = mode === 'day' ? 0.32 : mode === 'sunset' ? 0.5 : mode === 'rain' ? 0.45 : 0.4;
    hemi.color.setHex(s.hemiSky);
    hemi.groundColor.setHex(s.hemiGround);
    hemi.intensity = s.hemiIntensity;
    onApply?.(mode);
    // Unlit rooms behind the glass: dim by day, near black at night (lit rooms use the emissive).
    facadeUniforms.uInteriorLight.value = mode === 'day' ? 0.34 : mode === 'sunset' ? 0.24 : mode === 'rain' ? 0.2 : 0.015;
    facadeUniforms.uShopLight.value = mode === 'day' ? 0.3 : mode === 'sunset' ? 0.42 : mode === 'rain' ? 0.4 : 0.55;
    stars.visible = mode === 'night';
    moon.visible = mode === 'night';
    rain.visible = mode === 'rain';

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
      bound.wetMats.forEach((m) => {
        m.roughness = mode === 'rain' ? 0.35 : 0.92;
      });
      groundUniforms.uWet.value = mode === 'rain' ? 1 : 0;
    }

    root.querySelectorAll<HTMLButtonElement>('[data-sky]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.sky === mode));
    });
  };

  const bindTargets = (targets: SkyTargets) => {
    bound = targets;
    applySky(skyMode);
    onThemeChange((night) => {
      applySky(night ? 'night' : skyMode === 'rain' || skyMode === 'sunset' ? skyMode : 'day');
    });
    root.querySelectorAll<HTMLButtonElement>('[data-sky]').forEach((b) => {
      b.addEventListener('click', () => applySky(b.dataset.sky as SkyMode));
    });
  };

  const updateRain = (dt: number, camLook: THREE.Vector3) => {
    skyUniforms.uTime.value += dt;
    glintUniforms.uTime.value = skyUniforms.uTime.value;
    if (!rain.visible) return;
    rain.position.set(camLook.x, Math.max(0, camLook.y - 2), camLook.z);
    for (let i = 0; i < RAIN_COUNT; i++) {
      rainArr[i * 6 + 1] -= 16 * dt;
      rainArr[i * 6 + 4] -= 16 * dt;
      if (rainArr[i * 6 + 1] < -1) {
        rainArr[i * 6 + 1] += 18;
        rainArr[i * 6 + 4] += 18;
      }
    }
    rainGeo.attributes.position.needsUpdate = true;
  };

  const followTarget = (camLook: THREE.Vector3) => {
    const low = skyMode === 'sunset';
    sun.position.set(camLook.x + (low ? 46 : 30), camLook.y + (low ? 15 : 48), camLook.z + (low ? 20 : 22));
    sun.target.position.copy(camLook);
    sun.target.updateMatrixWorld();
    rim.position.set(camLook.x - 24, camLook.y + 18, camLook.z - 28);
    rim.target.position.copy(camLook);
    rim.target.updateMatrixWorld();
  };

  const dispose = () => {
    envCache.forEach((rt) => rt.dispose());
    envCache.clear();
    pmrem.dispose();
  };

  return {
    sky,
    sun,
    rim,
    hemi,
    rain,
    getMode: () => skyMode,
    applySky,
    bindTargets,
    updateRain,
    followTarget,
    dispose,
  };
}
