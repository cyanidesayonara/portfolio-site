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
  exposure: number;
}

export const SKY: Record<SkyMode, SkyLook> = {
  day: {
    skyTop: 0x4b94d8,
    skyHorizon: 0xd8eaf4,
    fog: 0xd6e6ee,
    fogNear: 80,
    fogFar: 290,
    sunColor: 0xfff2d4,
    sunIntensity: 3.1,
    hemiSky: 0xdff0ff,
    hemiGround: 0xd2ac82,
    hemiIntensity: 1.44,
    sea: 0x2187ab,
    seaDeep: 0x124c6a,
    lampsOn: false,
    windowsLit: 0,
    exposure: 1.14,
  },
  sunset: {
    skyTop: 0x2c487c,
    skyHorizon: 0xf49d6e,
    fog: 0xe6a882,
    fogNear: 70,
    fogFar: 260,
    sunColor: 0xffb366,
    sunIntensity: 2.75,
    hemiSky: 0x9ab0e0,
    hemiGround: 0xd48a5c,
    hemiIntensity: 1.28,
    sea: 0x1c658a,
    seaDeep: 0x0e3352,
    lampsOn: true,
    windowsLit: 0.35,
    exposure: 1.15,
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
    hemiIntensity: 1.2,
    sea: 0x4d6a78,
    seaDeep: 0x2a3e4a,
    lampsOn: true,
    windowsLit: 0.35,
    exposure: 1.0,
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
    hemiIntensity: 1.4,
    sea: 0x0e2340,
    seaDeep: 0x050d1f,
    lampsOn: true,
    windowsLit: 0.55,
    exposure: 1.24,
  },
};
