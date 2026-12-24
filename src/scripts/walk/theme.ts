/*
  Day/night follows the site theme, exactly like the 2D street: an explicit
  data-theme on <html> wins, otherwise the OS preference.
*/

export const isNightTheme = (): boolean => {
  const t = document.documentElement.dataset.theme;
  if (t) return t === 'dark';
  return matchMedia('(prefers-color-scheme: dark)').matches;
};

export function onThemeChange(cb: (night: boolean) => void): void {
  const fire = () => cb(isNightTheme());
  new MutationObserver(fire).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', fire);
}

export type SkyMode = 'day' | 'sunset' | 'rain' | 'night';

export interface SkyLook {
  skyTop: number;
  skyHorizon: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sea: number;
  seaDeep: number;
  lampsOn: boolean;
  windowsLit: number; // share of windows lit, 0..1
}

export const SKY: Record<SkyMode, SkyLook> = {
  day: {
    skyTop: 0x4b94d8,
    skyHorizon: 0xd8eaf4,
    fog: 0xd6e6ee,
    fogNear: 80,
    fogFar: 290,
    // Warm sun, blue sky fill: shade reads cool against sunlit stone.
    sunColor: 0xffe4b5,
    sunIntensity: 3.7,
    hemiSky: 0x9ec0ee,
    hemiGround: 0xd0b89c,
    hemiIntensity: 0.66,
    sea: 0x2187ab,
    seaDeep: 0x124c6a,
    lampsOn: false,
    windowsLit: 0,
  },
  sunset: {
    skyTop: 0x2c487c,
    skyHorizon: 0xf49d6e,
    // Rosier and farther than the horizon glow, so the sea still reads under the low sun.
    fog: 0xdca892,
    fogNear: 110,
    fogFar: 420,
    sunColor: 0xffb86a,
    sunIntensity: 3.4,
    hemiSky: 0x7094dc,
    hemiGround: 0xb08a74,
    hemiIntensity: 0.65,
    sea: 0x1c658a,
    seaDeep: 0x0e3352,
    lampsOn: true,
    windowsLit: 0.35,
  },
  rain: {
    skyTop: 0x6b7686,
    skyHorizon: 0xa9b2bc,
    fog: 0x9aa4ae,
    fogNear: 30,
    fogFar: 150,
    sunColor: 0xc9d4e0,
    sunIntensity: 0.95,
    hemiSky: 0xb7c2cf,
    hemiGround: 0x5a5e64,
    hemiIntensity: 0.85,
    sea: 0x4d6a78,
    seaDeep: 0x2a3e4a,
    lampsOn: true,
    windowsLit: 0.35,
  },
  night: {
    skyTop: 0x060c22,
    skyHorizon: 0x1b2a55,
    fog: 0x111c3d,
    fogNear: 40,
    fogFar: 190,
    sunColor: 0xa6baf0, // moonlight
    sunIntensity: 0.92,
    hemiSky: 0x5a72b8,
    hemiGround: 0x303042,
    hemiIntensity: 0.8,
    sea: 0x0e2340,
    seaDeep: 0x050d1f,
    lampsOn: true,
    windowsLit: 0.55,
  },
};
