/*
  Post-processing for the 3D walk: ambient occlusion (N8AO), HDR bloom, and one
  grading pass that does exposure, AgX tone mapping, a filmic look, split toning
  and a vignette. pmndrs/postprocessing merges the screen effects into a single
  fullscreen pass, and N8AO reads the composer's depth buffer, so none of this
  draws the scene a second time: the cost is fill rate, not draw calls.

  Quality comes in tiers. `high` is for desktops, `medium` for phones and
  tablets, `low` drops bloom and runs AO at half resolution with FXAA, and `off`
  renders straight to the screen with three's own AgX (no AO, no bloom). The
  walk starts on a tier picked from the device and steps down by itself when
  frames run long (see `frame()`). `?fx=high|medium|low|off` pins a tier.
*/
import * as THREE from 'three';
import {
  BlendFunction,
  BloomEffect,
  Effect,
  EffectComposer,
  EffectPass,
  FXAAEffect,
  RenderPass,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import type { SkyMode } from './theme';
import { FrameBudget } from './frameBudget';
import { setFurQuality } from './fur';

/*
  three mixes the fog in after tone mapping. Through the composer that makes no difference (tone
  mapping happens at the end), but on the `off` tier the fog keeps its raw color while the sky is
  tone mapped, and distant things glow against it. So where three itself tone maps, fog goes in
  first; its color arrives converted for the screen there, and has to be made linear again.
*/
const chunks = THREE.ShaderChunk;
if (!chunks.tonemapping_fragment.includes('USE_FOG')) {
  const fog = chunks.fog_fragment;
  const early = fog.replace('mix( gl_FragColor.rgb, fogColor, fogFactor )', 'mix( gl_FragColor.rgb, sRGBTransferEOTF( vec4( fogColor, 1.0 ) ).rgb, fogFactor )');
  if (early !== fog) {
    chunks.tonemapping_fragment = `#if defined( TONE_MAPPING )\n${early}\n#endif\n${chunks.tonemapping_fragment}`;
    chunks.fog_fragment = `#if ! defined( TONE_MAPPING )\n${fog}\n#endif`;
  }
}

export type FxTier = 'high' | 'medium' | 'low' | 'off';
export const FX_TIERS: readonly FxTier[] = ['high', 'medium', 'low', 'off'];

/** Per time-of-day look for the grading pass, bloom and AO. */
export interface FxLook {
  exposure: number;
  /** Multiplies the color before tone mapping (white balance). */
  balance: [number, number, number];
  /** Tint mixed into the shadows and the highlights after tone mapping. */
  shadowTint: [number, number, number];
  highlightTint: [number, number, number];
  /** Saturation and contrast after tone mapping (1 = unchanged). */
  saturation: number;
  contrast: number;
  bloom: number;
  bloomThreshold: number;
  aoIntensity: number;
  vignette: number;
}

export const FX_LOOK: Record<SkyMode, FxLook> = {
  day: {
    exposure: 1.54,
    balance: [1.02, 1.0, 0.97],
    // Warm light, cool navy-blue shadows: the series look.
    shadowTint: [0.9, 0.95, 1.1],
    highlightTint: [1.06, 1.01, 0.93],
    saturation: 1.16,
    contrast: 1.07,
    bloom: 0.22,
    bloomThreshold: 1.6,
    aoIntensity: 5,
    vignette: 0.24,
  },
  sunset: {
    exposure: 1.44,
    balance: [1.01, 0.99, 0.97],
    shadowTint: [0.84, 0.91, 1.16],
    highlightTint: [1.08, 1.01, 0.9],
    saturation: 1.1,
    contrast: 1.07,
    bloom: 0.4,
    bloomThreshold: 1.15,
    aoIntensity: 4.6,
    vignette: 0.3,
  },
  rain: {
    exposure: 1.4,
    balance: [0.98, 1.0, 1.03],
    shadowTint: [0.97, 0.99, 1.03],
    highlightTint: [1.0, 1.0, 1.0],
    saturation: 1.0,
    contrast: 1.05,
    bloom: 0.38,
    bloomThreshold: 1.0,
    aoIntensity: 5.4,
    vignette: 0.28,
  },
  night: {
    exposure: 1.8,
    balance: [0.98, 1.0, 1.03],
    shadowTint: [0.94, 0.97, 1.08],
    highlightTint: [1.05, 1.0, 0.94],
    saturation: 1.08,
    contrast: 1.05,
    bloom: 0.7,
    bloomThreshold: 0.8,
    aoIntensity: 4,
    vignette: 0.36,
  },
};

/** Part-way from one look to another, for a change of hour or weather. */
function mixLook(a: FxLook, b: FxLook, k: number): FxLook {
  const out = {} as Record<string, number | number[]>;
  for (const key of Object.keys(b) as (keyof FxLook)[]) {
    const x = a[key], y = b[key];
    out[key] = Array.isArray(x) ? x.map((v, i) => v + ((y as number[])[i] - v) * k) : (x as number) + ((y as number) - (x as number)) * k;
  }
  return out as unknown as FxLook;
}

interface TierSpec {
  pixelRatio: number;
  msaa: number;
  ao: 'Medium' | 'Low' | 'Performance' | null;
  aoHalfRes: boolean;
  bloom: boolean;
  fxaa: boolean;
}

/** How much of an animal's fur each tier draws (fur.ts). */
const FUR_QUALITY: Record<FxTier, number> = { high: 1, medium: 0.8, low: 0.55, off: 0.4 };

const TIER_SPEC: Record<FxTier, TierSpec> = {
  high: { pixelRatio: 1.5, msaa: 4, ao: 'Medium', aoHalfRes: true, bloom: true, fxaa: false },
  medium: { pixelRatio: 1.25, msaa: 4, ao: 'Low', aoHalfRes: true, bloom: true, fxaa: false },
  low: { pixelRatio: 1.25, msaa: 0, ao: null, aoHalfRes: true, bloom: false, fxaa: true },
  off: { pixelRatio: 1.25, msaa: 0, ao: null, aoHalfRes: true, bloom: false, fxaa: false },
};

/** The tier a device starts on: phones and tablets render directly (`off`), desktop starts on `high`. */
export function defaultTier(): FxTier {
  const pinned = new URLSearchParams(location.search).get('fx');
  if (pinned && (FX_TIERS as readonly string[]).includes(pinned)) return pinned as FxTier;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 820;
  return coarse || small ? 'off' : 'high';
}

const GRADE_FRAG = /* glsl */ `
uniform float exposure;
uniform vec3 balance;
uniform vec3 shadowTint;
uniform vec3 highlightTint;
uniform float saturation;
uniform float contrast;
uniform float vignette;

// AgX (Filament / Blender, as in three's tonemapping chunk) with a "punchy" look.
const mat3 SRGB_TO_REC2020 = mat3(
  vec3(0.6274, 0.0691, 0.0164),
  vec3(0.3293, 0.9195, 0.0880),
  vec3(0.0433, 0.0113, 0.8956)
);
const mat3 REC2020_TO_SRGB = mat3(
  vec3(1.6605, -0.1246, -0.0182),
  vec3(-0.5876, 1.1329, -0.1006),
  vec3(-0.0728, -0.0083, 1.1187)
);
const mat3 AGX_INSET = mat3(
  vec3(0.856627153315983, 0.137318972929847, 0.11189821299995),
  vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903),
  vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859)
);
const mat3 AGX_OUTSET = mat3(
  vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826),
  vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294),
  vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405)
);
vec3 agxContrast(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx(vec3 color) {
  const float minEv = -12.47393;
  const float maxEv = 4.026069;
  color = AGX_INSET * (SRGB_TO_REC2020 * color);
  color = clamp((log2(max(color, 1e-10)) - minEv) / (maxEv - minEv), 0.0, 1.0);
  color = agxContrast(color);
  // Punchy look: a touch more contrast in the curve and saturation in AgX space.
  color = pow(max(color, 0.0), vec3(1.25));
  float l = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = l + 1.3 * (color - l);
  color = AGX_OUTSET * color;
  color = pow(max(color, 0.0), vec3(2.2));
  return clamp(REC2020_TO_SRGB * color, 0.0, 1.0);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = agx(inputColor.rgb * exposure * balance);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Split toning: cool the shadows, warm the highlights, leave the mids alone.
  c *= mix(shadowTint, vec3(1.0), smoothstep(0.0, 0.35, l));
  c *= mix(vec3(1.0), highlightTint, smoothstep(0.45, 1.0, l));
  l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, saturation);
  // Contrast around mid grey in display-ish space keeps the shadows from crushing.
  vec3 g = pow(max(c, 0.0), vec3(1.0 / 2.2));
  g = (g - 0.5) * contrast + 0.5;
  c = pow(max(g, 0.0), vec3(2.2));
  // Soft oval vignette.
  vec2 d = (uv - 0.5) * vec2(1.0, 0.82);
  c *= 1.0 - vignette * smoothstep(0.18, 0.62, dot(d, d) * 2.0);
  outputColor = vec4(clamp(c, 0.0, 1.0), inputColor.a);
}
`;

class GradeEffect extends Effect {
  constructor() {
    super('GradeEffect', GRADE_FRAG, {
      blendFunction: BlendFunction.SRC,
      uniforms: new Map<string, THREE.Uniform>([
        ['exposure', new THREE.Uniform(1)],
        ['balance', new THREE.Uniform(new THREE.Vector3(1, 1, 1))],
        ['shadowTint', new THREE.Uniform(new THREE.Vector3(1, 1, 1))],
        ['highlightTint', new THREE.Uniform(new THREE.Vector3(1, 1, 1))],
        ['saturation', new THREE.Uniform(1)],
        ['contrast', new THREE.Uniform(1)],
        ['vignette', new THREE.Uniform(0)],
      ]),
    });
  }
  setLook(look: FxLook): void {
    const u = this.uniforms;
    u.get('exposure')!.value = look.exposure;
    (u.get('balance')!.value as THREE.Vector3).fromArray(look.balance);
    (u.get('shadowTint')!.value as THREE.Vector3).fromArray(look.shadowTint);
    (u.get('highlightTint')!.value as THREE.Vector3).fromArray(look.highlightTint);
    u.get('saturation')!.value = look.saturation;
    u.get('contrast')!.value = look.contrast;
    u.get('vignette')!.value = look.vignette;
  }
}

export interface PostFx {
  readonly tier: FxTier;
  render(): void;
  setSize(width: number, height: number): void;
  /** Take on a mode's look; `k` below 1 is that far on from the look at the last `k` of 0. */
  setLook(mode: SkyMode, k?: number): void;
  setTier(tier: FxTier): void;
  /** Feed the last frame's duration; steps the tier down when frames run long. */
  frame(frameMs: number): void;
  /** `?walktest` only: show the AO buffer alone (N8AO render mode 1) to tune it. */
  aoView(on: boolean): void;
  /** Call after the WebGL context comes back. */
  restore(): void;
  dispose(): void;
}

export function createPostFx(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  opts: { tier?: FxTier; adaptive?: boolean; onTierChange?: (tier: FxTier) => void } = {},
): PostFx {
  let tier: FxTier = opts.tier ?? defaultTier();
  setFurQuality(FUR_QUALITY[tier]);
  const adaptive = opts.adaptive ?? !new URLSearchParams(location.search).has('fx');
  let width = 1;
  let height = 1;
  let look: FxLook = FX_LOOK.day;
  // Several passes call renderer.render(); count one frame's work as a whole.
  renderer.info.autoReset = false;

  let composer: EffectComposer | null = null;
  let ao: N8AOPostPass | null = null;
  let bloom: BloomEffect | null = null;
  let lookFrom = look;
  const grade = new GradeEffect();
  const budget = new FrameBudget();

  const teardown = () => {
    composer?.dispose();
    composer = null;
    ao = null;
    bloom = null;
  };

  const applyLookToPasses = () => {
    grade.setLook(look);
    if (bloom) {
      bloom.intensity = look.bloom;
      bloom.luminanceMaterial.threshold = look.bloomThreshold;
    }
    if (ao) ao.configuration.intensity = look.aoIntensity;
    // The direct path has no grading pass: hand exposure to three's AgX instead.
    renderer.toneMappingExposure = look.exposure;
  };

  const build = () => {
    teardown();
    const spec = TIER_SPEC[tier];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, spec.pixelRatio));
    if (tier === 'off') {
      renderer.toneMapping = THREE.AgXToneMapping;
      renderer.setSize(width, height, false);
      applyLookToPasses();
      return;
    }
    // The composer's buffers are linear HDR; the grading pass tone maps at the end.
    renderer.toneMapping = THREE.NoToneMapping;
    composer = new EffectComposer(renderer, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: spec.msaa,
    });
    composer.addPass(new RenderPass(scene, camera));
    if (spec.ao) {
      ao = new N8AOPostPass(scene, camera, width, height);
      ao.setQualityMode(spec.ao);
      const c = ao.configuration;
      c.halfRes = spec.aoHalfRes;
      // World-space radius: contact shadows under benches, in doorways and along kerbs.
      c.aoRadius = 3;
      c.distanceFalloff = 0.8;
      // Navy, never grey: contact shadows pick up the series' shadow color.
      c.color = new THREE.Color(0x0e1630);
      // Transparent things (water, glass, halos) would be drawn twice; ignore them.
      c.transparencyAware = false;
      c.gammaCorrection = false;
      composer.addPass(ao);
    }
    const effects: Effect[] = [];
    if (spec.bloom) {
      bloom = new BloomEffect({
        mipmapBlur: true,
        luminanceThreshold: look.bloomThreshold,
        luminanceSmoothing: 0.35,
        intensity: look.bloom,
        radius: 0.72,
      });
      effects.push(bloom);
    }
    effects.push(grade);
    if (spec.fxaa) effects.push(new FXAAEffect());
    composer.addPass(new EffectPass(camera, ...effects));
    composer.setSize(width, height, false);
    applyLookToPasses();
  };

  const fx: PostFx = {
    get tier() { return tier; },
    render() {
      renderer.info.reset();
      if (composer) composer.render();
      else renderer.render(scene, camera);
    },
    setSize(w, h) {
      width = Math.max(1, Math.round(w));
      height = Math.max(1, Math.round(h));
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TIER_SPEC[tier].pixelRatio));
      if (composer) composer.setSize(width, height, false);
      else renderer.setSize(width, height, false);
    },
    setLook(mode, k = 1) {
      if (k <= 0) { lookFrom = look; return; }
      look = k >= 1 ? FX_LOOK[mode] : mixLook(lookFrom, FX_LOOK[mode], k);
      applyLookToPasses();
    },
    setTier(next) {
      if (next === tier && (composer || next === 'off')) return;
      tier = next;
      setFurQuality(FUR_QUALITY[tier]);
      budget.reset();
      try {
        build();
      } catch (err) {
        // A driver that can't do half-float targets or MSAA still gets a picture.
        console.warn('Post-processing unavailable, rendering directly.', err);
        tier = 'off';
        setFurQuality(FUR_QUALITY.off);
        build();
      }
      opts.onTierChange?.(tier);
    },
    frame(frameMs) {
      if (!adaptive || tier === 'off') return;
      if (!budget.push(frameMs)) return;
      fx.setTier(tier === 'high' ? 'low' : 'off');
    },
    aoView(on) {
      if (ao) (ao.configuration as unknown as { renderMode: number }).renderMode = on ? 1 : 0;
    },
    restore() {
      const t = tier;
      tier = 'off';
      fx.setTier(t);
    },
    dispose() {
      teardown();
    },
  };

  try {
    build();
  } catch (err) {
    console.warn('Post-processing unavailable, rendering directly.', err);
    tier = 'off';
    build();
  }
  return fx;
}
