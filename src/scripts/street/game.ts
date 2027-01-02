/*
  The playable street on the home page. A tip of the hat to Path of Leash
  Resistance: you are Millie, your human is glued to their phone on the
  other end of a rope leash, and every shop is a page of the site.

  Controls match the real game's defaults: WASD or arrows move, Shift (or ])
  runs, Space digs in, Q marks a spot, F squats when nature calls, G picks
  up, E (or Ctrl) barks, Tab shows the goals, R starts again and Esc leaves.
  Enter digs in too, except at a shop door, where it goes in. On touch
  screens a tap walks there and on-screen buttons run, dig, pee and bark.
*/
import { PodcastPlayer } from '../podcast/player';
import { setGameLocale, t as tr } from '../../i18n/game';
import { mountPodControls, readPodLabels } from '../podcast/controls';
import {
  WH, FACADE, WALK_TOP, LANE, CAR_LANES, FAR_CURB, FAR_EDGE,
  buildWorld, drawStatic, drawTops, drawMetroTop, drawNightLights, doorX, doorY,
  type Stop, type StopLot, type Circle,
} from './world';
import { StreetSound, STREET_STEMS, type StreetStem } from './audio';
import { trackVisibleViewport } from '../viewport';
import {
  EatPreyNapSim, DopepodSim, CAT_PALETTES, CAT_SIZES,
} from '../walk/boothSims';
import { CoriolisSimulator, type SimKey, type SimCommand } from '../coriolis/sim';
import { Leash, capStretch, WhirlDetector, whirlBudget, type Obstacle } from '../walk/leash';

type P = { x: number; y: number };
type Bubble = { text: string; ttl: number; who: P; lift: number; loud: boolean };
type Ped = {
  x: number; y: number; ly: number; side: 'north' | 'south'; dir: 1 | -1; speed: number; pause: number; said: boolean;
  coat: string; hair: string; prop: 'phone' | 'coffee' | 'bag' | 'dog' | 'jogger';
  pet?: { x: number; y: number; heading: number; color: string; greeted: boolean };
};
type Pigeon = { x: number; y: number; hx: number; hy: number; flying: boolean; vx: number; vy: number; t: number; hop: number };
type Vehicle = { kind: 'bike' | 'car'; x: number; y: number; dir: 1 | -1; speed: number; max: number; color: string; alerted: number; wobble: number };
type Stain = { x: number; y: number; r: number };
type Fx = { kind: 'ring' | 'dust' | 'splash' | 'heart' | 'crumb'; x: number; y: number; vx: number; vy: number; t: number; max: number };
type Confetti = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; w: number; h: number; color: string; t: number; max: number };

/**
  The leash is the real game's, shared with the 3D walk (walk/leash.ts works in meters):
  the 130 px leash is its 5 m, so 26 px = 1 m. It wraps lampposts with stick-slip and
  can swing the human round a pole (the pole spin).
*/
const PX = 26;
const ROPE_N = 23; // Leash.N - 1
/** Solids the rope wraps like poles; the rest (bins, tables, the fountain) it slides over like furniture. */
const POLE_KINDS = new Set(['lamp', 'bollard', 'hydrant', 'tree']);
const TAU = Math.PI * 2;
const ROPE_BASE = 130;
const DOG_R = 9;
const HUMAN_R = 13;
const PED_R = 11;

const MOVE: Record<string, P> = {
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
};
const COATS = ['#e5487a', '#3a4a75', '#ffb020', '#8bcb3c', '#c9cfdf', '#b0674a', '#1fc9b7'];
const HAIRS = ['#5b3a29', '#1b1b1f', '#c98b4a', '#8a8a8a', '#7a2e1d'];
const FONT = "'Bricolage Grotesque Variable', 'Bricolage Grotesque', system-ui, sans-serif";
const BODY = "'Inter Variable', 'Inter', system-ui, sans-serif";

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function startStreet(fig: HTMLElement, stops: Stop[]) {
  // Drawn UI text follows the page's locale (src/i18n/game.ts).
  setGameLocale(fig.dataset.locale);
  const canvas = fig.querySelector('canvas');
  const ctx = canvas?.getContext('2d');
  const caption = fig.querySelector<HTMLElement>('[data-caption]');
  const soundBtn = fig.querySelector<HTMLButtonElement>('[data-sound]');
  if (!canvas || !ctx || !caption) return;
  const c = ctx;
  const links = new Map([...fig.querySelectorAll<HTMLAnchorElement>('[data-stop]')].map((a) => [a.dataset.stop ?? '', a]));
  fig.classList.add('live');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const streetTest = new URLSearchParams(location.search).has('streettest');
  let coarse = matchMedia('(pointer: coarse)').matches || matchMedia('(any-pointer: coarse)').matches;
  const darkMq = matchMedia('(prefers-color-scheme: dark)');
  const isNight = () => {
    const t = document.documentElement.dataset.theme;
    return t ? t === 'dark' : darkMq.matches;
  };

  const world = buildWorld(stops);
  const W = world.width;

  // ---- State ----------------------------------------------------------------------
  const dog = { x: 70, y: 168, heading: 0, moving: false, sprint: false, peeing: 0, step: 0, dig: false, squat: 0, idle: 0 };
  const human = { x: 34, y: 150, heading: 0, walking: false, patience: 1, stop: 0, step: 0, stuck: 0, ghost: 0, vx: 0, vy: 0, stumble: 0, bagging: 0 };
  const toM = (q: P) => ({ x: q.x / PX, z: q.y / PX });
  // The rope in meters (walk/leash.ts: pts[0] is Millie, the last is the hand) and a
  // pixel view of it, human end first, for drawing and for the human to follow.
  const line = new Leash(toM(dog), toM(human));
  const rope: P[] = Array.from({ length: ROPE_N + 1 }, () => ({ x: 0, y: 0 }));
  const leashObstacles: Obstacle[] = world.solids
    .filter((o): o is Circle => o.shape === 'circle')
    .map((o) => ({ x: o.x / PX, z: o.y / PX, r: o.r / PX, kind: POLE_KINDS.has(o.what) ? 'pole' : 'furniture' }));
  const nearObs: Obstacle[] = [];
  const whirlDet = new WhirlDetector();
  type Whirl = { pole: Obstacle; theta: number; omega: number; swept: number; budget: number; dir: number; r: number; t: number; extra: number };
  let whirl: Whirl | null = null;
  let whooshAcc = 0;
  let shakeT = 0;
  let spins = 0, flings = 0;
  let leash = ROPE_BASE;
  let heyT = 0;
  let pee = 0.6, zoom = 1, barkCd = 0, digSfxCd = 0, marked = 0;
  const goals = { mark: false, pigeons: false, dog: false, bones: false, bakery: false, booth: false, free: false };
  let offLeash = false, offT = 0, clippedInPark = false;
  let nature = 35, natureCalls = false;
  const poops: { x: number; y: number; t: number }[] = [];
  const ball = { x: world.park.x + 210, y: 110, vx: 0, vy: 0, held: false };
  const croissant = { x: world.croissant.x, y: world.croissant.y, got: false };
  const alleyCat = { x: world.alleyCat.x, y: world.alleyCat.y, startled: 0, hop: 0, vy: 0 };
  let nearBall = false;
  let nearCroissant = false;
  let nearDrink = false;
  let touchDig: number | null = null, touchSquat: number | null = null;
  const bones = world.bones.map((b) => ({ ...b, got: false }));
  let bonesGot = 0;
  let toast: { text: string; t: number } | null = null;
  let allDone = false;
  let celebrateT = 0;
  let goalsOpen: boolean | null = null;
  let goalsRect = { x: 0, y: 0, w: 0, h: 0 };
  const sound = new StreetSound();
  let wantSound = false;
  try { wantSound = localStorage.getItem('street-sound') === 'on'; } catch { /* storage blocked */ }
  const stains: Stain[] = [];
  const bubbles: Bubble[] = [];
  const fx: Fx[] = [];
  const confetti: Confetti[] = [];
  const spawnFx = (kind: Fx['kind'], x: number, y: number, vx = 0, vy = 0, max = 0.45) => {
    if (fx.length >= 80) fx.shift();
    fx.push({ kind, x, y, vx, vy, t: 0, max });
  };
  const peds: Ped[] = [];
  const vehicles: Vehicle[] = [];
  const pigeons: Pigeon[] = [];
  world.benches.slice(0, 3).forEach((b, bi) => {
    for (let i = 0; i < 4; i++) {
      const hx = b.x + 6 + i * 12 + (bi % 2) * 4, hy = 190 + ((i * 7) % 9);
      pigeons.push({ x: hx, y: hy, hx, hy, flying: false, vx: 0, vy: 0, t: 0, hop: Math.random() * 3 });
    }
  });
  world.farBenches.slice(0, 2).forEach((b, bi) => {
    for (let i = 0; i < 3; i++) {
      const hx = b.x + 8 + i * 13 + (bi % 2) * 3, hy = 376 + ((i * 5) % 10);
      pigeons.push({ x: hx, y: hy, hx, hy, flying: false, vx: 0, vy: 0, t: 0, hop: Math.random() * 3 });
    }
  });
  let pedTimer = 1, bikeTimer = 2, carTimer = 5;
  const held = new Set<string>();
  let touchSprint: number | null = null;
  let target: P | null = null;
  let playing = false;
  let near: StopLot | null = null;
  let wander = { lot: 0, wait: 1.2 };
  let camX = 0;
  // The train and the metro both link to the 3D walk: a short cutscene, then a page change.
  type Ride = 'train' | 'metro';
  const BOARD_S: Record<Ride, number> = { train: 0.45, metro: 0.75 };
  const ARRIVE_S: Record<Ride, number> = { train: 0.45, metro: 1.1 };
  let boarding: { href: string; t: number; sent: boolean; ride: Ride } | null = null;
  // Coming back with the browser's Back button can restore this page mid-boarding.
  window.addEventListener('pageshow', (e) => { if (e.persisted) boarding = null; });
  let arriving = 0;
  let arrivedBy: Ride = 'train';

  // ---- Retro 8/16-bit mini-booth drawer & animated shopfront sims --------------------
  type RetroBoothId = 'eat-prey-nap' | 'dopepod' | 'coriolis' | 'stemma';
  const isRetroId = (id: string): id is RetroBoothId =>
    id === 'eat-prey-nap' || id === 'dopepod' || id === 'coriolis' || id === 'stemma';
  const eatSim = new EatPreyNapSim({ width: 160, height: 100, pixelated: true });
  const podcast = new PodcastPlayer();
  const podLabels = readPodLabels(fig.querySelector('[data-retro-booth]'));
  const podSim = new DopepodSim({ player: podcast, labels: podLabels, width: 160, height: 100, pixelated: true });
  const coriolis = new CoriolisSimulator('coriolis');
  const cCor = document.createElement('canvas');
  cCor.width = cCor.height = 128;
  const cCorCtx = cCor.getContext('2d')!;
  const streetTofu = { offX: 0, hop: 0, vy: 0, cd: 1.2 };
  let retroOpen: RetroBoothId | null = null;
  let retroClock = 0;

  const rbEl = fig.querySelector<HTMLElement>('[data-retro-booth]');
  const rbTitle = fig.querySelector<HTMLElement>('[data-retro-title]');
  const rbLink = fig.querySelector<HTMLAnchorElement>('[data-retro-link]');
  const rbCanvas = fig.querySelector<HTMLCanvasElement>('[data-retro-canvas]');
  const rbCtrl = fig.querySelector<HTMLElement>('[data-retro-controls]');
  const rbCtx = rbCanvas?.getContext('2d') ?? null;
  let syncPod: (() => void) | null = null;
  let ducked = false;
  podcast.onChange = () => {
    syncPod?.();
    if (podcast.active !== ducked) {
      ducked = podcast.active;
      sound.setMusicLevel(ducked ? 0.1 : 1);
    }
    renderRetroDrawer();
  };
  /** Play or pause, turning the street's sound on first if it is off. */
  const togglePod = () => {
    if (podcast.feed !== 'ready') {
      void podcast.open();
      return;
    }
    if (!podcast.active && !wantSound) setSound(true);
    podcast.toggle();
  };

  const syncRetroControls = () => {
    if (!rbCtrl || !retroOpen) return;
    const stat = rbCtrl.querySelector<HTMLElement>('[data-rb-stat]');
    if (retroOpen === 'eat-prey-nap') {
      const ms = eatSim.getMouseState();
      const palB = rbCtrl.querySelector<HTMLButtonElement>('[data-rb="pal"]');
      const sizeB = rbCtrl.querySelector<HTMLButtonElement>('[data-rb="size"]');
      const watchB = rbCtrl.querySelector<HTMLButtonElement>('[data-rb="watch"]');
      if (palB) palB.textContent = `${tr('Pal')}: ${tr(CAT_PALETTES[ms.palette].name)}`;
      if (sizeB) sizeB.textContent = CAT_SIZES[ms.size].label;
      watchB?.setAttribute('aria-pressed', String(ms.watchOnly));
      if (stat) stat.textContent = tr(`Catches: ${ms.catches} · Tap screen to pounce`);
    } else if (retroOpen === 'dopepod') {
      syncPod?.();
    } else if (retroOpen === 'stemma') {
      STREET_STEMS.forEach((k) => {
        rbCtrl.querySelector<HTMLButtonElement>(`[data-rb="stem-${k}"]`)?.setAttribute('aria-pressed', String(!sound.muted[k]));
      });
      const sndB = rbCtrl.querySelector<HTMLButtonElement>('[data-rb="sound"]');
      if (sndB) {
        sndB.textContent = tr(wantSound ? 'Sound: ON' : 'Sound: OFF');
        sndB.setAttribute('aria-pressed', String(wantSound));
      }
      if (stat) stat.textContent = tr(wantSound ? '8-bit 4-stem deck · click lanes or 1–4' : 'Sound is off · click a stem or Sound to play');
    }
    renderRetroDrawer();
  };

  const closeRetroBooth = () => {
    if (!retroOpen) return;
    retroOpen = null;
    podcast.stop();
    coriolis.clearHeld();
    if (rbEl) {
      rbEl.hidden = true;
      delete rbEl.dataset.boothId;
    }
    sayCaption();
  };

  const openRetroBooth = (id: RetroBoothId) => {
    takeLeash();
    if (id !== 'dopepod') podcast.stop();
    retroOpen = id;
    syncPod = null;
    held.clear();
    target = null;
    complete('booth', 'try an app booth');
    const stopObj = stops.find((s) => s.id === id);
    if (rbEl) rbEl.dataset.boothId = id;
    if (rbCanvas) {
      const square = id === 'coriolis';
      rbCanvas.width = square ? 128 : 160;
      rbCanvas.height = square ? 128 : 100;
      rbCanvas.classList.toggle('square', square);
    }
    if (rbTitle) rbTitle.textContent = stopObj?.label ?? id;
    if (rbLink) rbLink.href = links.get(id)?.getAttribute('href') ?? stopObj?.href ?? '#';
    if (rbCtrl) {
      rbCtrl.classList.toggle('pod', id === 'dopepod');
      // The podcast controls announce themselves; the ticking clock must not.
      rbCtrl.setAttribute('aria-live', id === 'dopepod' ? 'off' : 'polite');
      if (id === 'eat-prey-nap') {
        rbCtrl.innerHTML = [
          `<button type="button" data-rb="pal">${tr('Pal')}</button>`,
          `<button type="button" data-rb="size">40 mm</button>`,
          `<button type="button" data-rb="watch" aria-pressed="false">${tr('Watch')}</button>`,
          `<button type="button" class="rb-accent" data-rb="pounce">${tr('Pounce')}</button>`,
          `<span class="rb-stat" data-rb-stat></span>`,
        ].join('');
      } else if (id === 'dopepod') {
        syncPod = mountPodControls(rbCtrl, {
          player: podcast,
          labels: podLabels,
          onToggle: togglePod,
          onClick: () => sound.hey(),
          onClose: () => {
            closeRetroBooth();
            fig.focus({ preventScroll: true });
          },
        });
        void podcast.open();
      } else if (id === 'coriolis') {
        rbCtrl.innerHTML = [
          `<div class="rb-coriolis">`,
          `  <div class="rb-dpad">`,
          `    <button type="button" data-rb="key-Up" aria-label="${tr('Up')}">▲</button>`,
          `    <button type="button" data-rb="key-Left" aria-label="${tr('Left')}">◀</button>`,
          `    <button type="button" class="rb-ok" data-rb="key-Select">OK</button>`,
          `    <button type="button" data-rb="key-Right" aria-label="${tr('Right')}">▶</button>`,
          `    <button type="button" data-rb="key-Down" aria-label="${tr('Down')}">▼</button>`,
          `  </div>`,
          `  <div class="rb-cmds">`,
          `    <button type="button" data-rb="cmd-Menu">${tr('Menu')}</button>`,
          `    <button type="button" data-rb="cmd-Settings">${tr('Settings')}</button>`,
          `    <button type="button" data-rb="cmd-Next">${tr('Next')}</button>`,
          `    <button type="button" data-rb="key-Back">${tr('Back')}</button>`,
          `  </div>`,
          `</div>`,
        ].join('');
      } else {
        rbCtrl.innerHTML = [
          `<div class="rb-stems">`,
          `  <button type="button" data-rb="stem-vox" aria-pressed="true"><i class="rb-dot" style="--c:#e5487a"></i>${tr('Vox')}</button>`,
          `  <button type="button" data-rb="stem-drums" aria-pressed="true"><i class="rb-dot" style="--c:#ffb020"></i>${tr('Drums')}</button>`,
          `  <button type="button" data-rb="stem-bass" aria-pressed="true"><i class="rb-dot" style="--c:#1fc9b7"></i>${tr('Bass')}</button>`,
          `  <button type="button" data-rb="stem-keys" aria-pressed="true"><i class="rb-dot" style="--c:#8bcb3c"></i>${tr('Keys')}</button>`,
          `</div>`,
          `<button type="button" data-rb="sound">${tr('Sound')}</button>`,
          `<span class="rb-stat" data-rb-stat></span>`,
        ].join('');
      }
    }
    if (rbEl) rbEl.hidden = false;
    syncRetroControls();
    sayCaption();
  };

  rbEl?.querySelector<HTMLButtonElement>('[data-retro-close]')?.addEventListener('click', () => {
    closeRetroBooth();
    fig.focus({ preventScroll: true });
  });
  let heldCorBtn: SimKey | null = null;
  rbCtrl?.addEventListener('pointerdown', (e) => {
    if (retroOpen !== 'coriolis') return;
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-rb^="key-"]');
    if (!btn) return;
    const k = btn.dataset.rb!.slice(4) as SimKey;
    heldCorBtn = k;
    coriolis.setHeld(k, true);
    coriolis.key(k, performance.now());
    sound.hey();
    renderRetroDrawer();
  });
  const releaseCorBtn = () => {
    if (!heldCorBtn) return;
    coriolis.setHeld(heldCorBtn, false);
    heldCorBtn = null;
  };
  rbCtrl?.addEventListener('pointerup', releaseCorBtn);
  rbCtrl?.addEventListener('pointercancel', releaseCorBtn);
  rbCtrl?.addEventListener('pointerleave', releaseCorBtn);
  rbCtrl?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-rb]');
    if (!btn || !retroOpen) return;
    const act = btn.dataset.rb!;
    const nowMs = performance.now();
    if (act === 'pal') { eatSim.cyclePalette(); sound.pickup(); }
    else if (act === 'size') { eatSim.cycleSize(); sound.pickup(); }
    else if (act === 'watch') { eatSim.toggleWatchOnly(); sound.hey(); }
    else if (act === 'pounce') {
      const ms = eatSim.getMouseState();
      if (eatSim.pawAt(ms.u, ms.v) === 'catch') sound.pickup(); else sound.hey();
    } else if (act.startsWith('key-')) {
      // Pointer clicks already ran via pointerdown; handle keyboard Enter/Space activation here.
      if (e.detail === 0) {
        const k = act.slice(4) as SimKey;
        coriolis.setHeld(k, true);
        coriolis.key(k, nowMs);
        setTimeout(() => coriolis.setHeld(k, false), 110);
        sound.hey();
      }
    } else if (act.startsWith('cmd-')) {
      coriolis.command(act.slice(4) as SimCommand, nowMs);
      sound.pickup();
    } else if (act.startsWith('stem-')) {
      const k = act.slice(5) as StreetStem;
      if (!wantSound) setSound(true);
      sound.toggleStem(k);
      sound.hey();
    } else if (act === 'sound') {
      setSound(!wantSound);
    }
    syncRetroControls();
  });
  rbCanvas?.addEventListener('pointerdown', (e) => {
    const rect = rbCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (retroOpen === 'stemma') {
      const py = clamp((e.clientY - rect.top) / rect.height, 0, 0.999);
      const lane = Math.max(0, Math.min(3, Math.floor((py * 100 - 20) / 19)));
      if (!wantSound) setSound(true);
      sound.toggleStem(STREET_STEMS[lane]);
      sound.hey();
      syncRetroControls();
      return;
    }
    if (retroOpen !== 'eat-prey-nap') return;
    const pu = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const pv = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    if (eatSim.pawAt(pu, pv) === 'catch') sound.pickup(); else sound.hey();
    syncRetroControls();
  });

  // ---- Sizing and the static layer ---------------------------------------------------
  let cssW = 0, cssH = 0, dpr = 1, scale = 1, viewW = 0, offY = 0;
  const bg = document.createElement('canvas');
  const bgc = bg.getContext('2d')!;
  let bgScale = 1;
  function buildBg() {
    bgScale = Math.min(scale * dpr, 12000 / W);
    bg.width = Math.ceil(W * bgScale);
    bg.height = Math.ceil(WH * bgScale);
    bgc.setTransform(bgScale, 0, 0, bgScale, 0, 0);
    drawStatic(bgc, world);
  }
  function resize() {
    const r = canvas!.getBoundingClientRect();
    if (!r.width || !r.height) return;
    cssW = r.width;
    cssH = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas!.width = Math.round(cssW * dpr);
    canvas!.height = Math.round(cssH * dpr);
    scale = cssH / WH;
    // Fullscreen on a tall screen would zoom right in; keep a decent stretch
    // of street in view and letterbox the rest.
    if (fig.classList.contains('immersive') || document.fullscreenElement === fig) scale = Math.min(scale, cssW / 640);
    offY = Math.max(0, (cssH - WH * scale) / 2);
    viewW = cssW / scale;
    buildBg();
  }

  // ---- Collision ---------------------------------------------------------------------
  function pushOut(p: P, r: number, ghost = false) {
    if (!ghost) for (const s of world.solids) {
      if (s.shape === 'circle') {
        const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy), min = s.r + r;
        if (d < min && d > 1e-4) { p.x = s.x + (dx / d) * min; p.y = s.y + (dy / d) * min; }
      } else {
        const cx = clamp(p.x, s.x, s.x + s.w), cy = clamp(p.y, s.y, s.y + s.h);
        const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
        if (d < r) {
          if (d > 1e-4) { p.x = cx + (dx / d) * r; p.y = cy + (dy / d) * r; }
          else p.y = p.y < s.y + s.h / 2 ? s.y - r : s.y + s.h + r;
        }
      }
    }
    const inPark = p.x > world.park.x + 12;
    const xPad = Math.max(r, 18);
    p.x = clamp(p.x, xPad, W - xPad);
    p.y = clamp(p.y, (inPark ? 30 : WALK_TOP) + r * 0.6, FAR_EDGE - r * 0.6);
  }

  function complete(key: keyof typeof goals, label: string) {
    if (goals[key] || !playing) return;
    goals[key] = true;
    toast = { text: `Goal done: ${label}`, t: 2.6 };
    sound.goal();
    if (Object.values(goals).every(Boolean)) finale();
  }

  // Every goal done: confetti celebration, fanfare jingle, and a nudge toward Estació / Metro.
  function finale() {
    allDone = true;
    celebrateT = 5.5;
    sound.fanfare();
    say(dog, 'BEST WALK!', 22, true, 2.8);
    say(human, 'GOODEST GIRL!', 28, true, 2.8);
    for (const p of peds) {
      if (p.x > camX && p.x < camX + viewW) say(p, pick(['Yay!', 'Bravo!', 'Good girl!']), 24, false, 1.8);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      spawnFx('heart', dog.x + Math.cos(a) * 10, dog.y - 12 + Math.sin(a) * 6, Math.cos(a) * 38, -28 + Math.sin(a) * 14, 1.4);
    }
    const confCols = ['#ffb020', '#1fc9b7', '#e5487a', '#8bcb3c', '#f4f1ea', '#5eea8c'];
    const wScreen = cssW || 800;
    confetti.length = 0;
    for (let i = 0; i < 65 && confetti.length < 80; i++) {
      confetti.push({
        x: Math.random() * wScreen,
        y: -12 - Math.random() * 80,
        vx: (Math.random() - 0.5) * 90,
        vy: 65 + Math.random() * 95,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 9,
        w: 5 + Math.random() * 4,
        h: 3 + Math.random() * 3,
        color: confCols[i % confCols.length],
        t: 0,
        max: 4.5 + Math.random() * 1.4,
      });
    }
    window.setTimeout(() => {
      if (!playing) return;
      sound.stationChime();
      toast = { text: 'Best walk ever! Next stop: Estació or Metro to 3D', t: 4.5 };
    }, 2200);
  }

  // ---- Talking -----------------------------------------------------------------------
  function say(who: P, text: string, lift: number, loud = false, ttl = 1.4) {
    for (const b of bubbles) if (b.who === who) b.ttl = 0;
    bubbles.push({ text: tr(text), ttl, who, lift, loud });
  }

  // ---- Input -------------------------------------------------------------------------
  function input(): P | null {
    let ix = 0, iy = 0;
    for (const k of held) if (MOVE[k]) { ix += MOVE[k].x; iy += MOVE[k].y; }
    if (ix || iy) { target = null; const l = Math.hypot(ix, iy); return { x: ix / l, y: iy / l }; }
    if (target) {
      const dx = target.x - dog.x, dy = target.y - dog.y, l = Math.hypot(dx, dy);
      if (l < 5) { target = null; return null; }
      return { x: dx / l, y: dy / l };
    }
    return null;
  }

  // Before anyone takes the leash, Millie visits the shops on her own (not the
  // park, and not across the road to the metro).
  const tour = world.stops.filter((l) => l.type !== 'park' && l.type !== 'metro');
  function autopilot(dt: number): P | null {
    if (wander.wait > 0) { wander.wait -= dt; return null; }
    const l = tour[wander.lot % tour.length];
    const dx = doorX(l) - dog.x, dy = doorY(l) - dog.y, d = Math.hypot(dx, dy);
    if (d < 6) {
      wander = { lot: (wander.lot + 1) % tour.length, wait: 1.8 };
      return null;
    }
    return { x: dx / d, y: dy / d };
  }

  function doPee() {
    if (dog.peeing > 0) return;
    if (pee < 0.25) { say(dog, '...', 18); toast = { text: 'Out of pee! Find a water bowl', t: 2 }; return; }
    let best: Circle | null = null, bd = Infinity;
    for (const s of world.peeSpots) {
      const d = Math.hypot(s.x - dog.x, s.y - dog.y) - s.r - DOG_R;
      if (d < 16 && d < bd) { best = s; bd = d; }
    }
    dog.peeing = 0.9;
    pee -= 0.25;
    sound.pee();
    const sx = best ? best.x + (dog.x - best.x) * 0.5 : dog.x - Math.cos(dog.heading) * DOG_R;
    const sy = best ? best.y + (dog.y - best.y) * 0.5 + 4 : dog.y - Math.sin(dog.heading) * DOG_R;
    stains.push({ x: sx, y: sy, r: 6 + Math.random() * 3 });
    if (stains.length > 30) stains.shift();
    if (best && !best.marked) {
      best.marked = true;
      marked++;
      if (marked >= 5 && !goals.mark) { complete('mark', 'mark 5 spots'); say(human, 'Good girl!', 24); }
    }
  }

  function doPickup() {
    if (ball.held) {
      ball.held = false;
      ball.vx = Math.cos(dog.heading) * 190;
      ball.vy = Math.sin(dog.heading) * 190;
      sound.pickup();
      return;
    }
    if (nearCroissant) {
      croissant.got = true;
      nearCroissant = false;
      zoom = 1;
      sound.pickup();
      for (let i = 0; i < 6; i++) {
        spawnFx('crumb', croissant.x, croissant.y - 3, (Math.random() - 0.5) * 36, -16 - Math.random() * 20, 0.5);
      }
      say(dog, 'CRUNCH!', 20, true, 1.3);
      say(human, 'Hey! Drop that!', 26, false, 1.8);
      complete('bakery', 'snag the croissant');
      return;
    }
    if (nearBall) {
      ball.held = true;
      ball.vx = 0;
      ball.vy = 0;
      nearBall = false;
      sound.pickup();
    }
  }

  function syncRope() {
    const n = line.pts.length;
    for (let i = 0; i < n; i++) {
      const q = line.pts[n - 1 - i];
      rope[i].x = q.x * PX;
      rope[i].y = q.z * PX;
    }
    rope[0].x = human.x; rope[0].y = human.y;
    rope[ROPE_N].x = dog.x; rope[ROPE_N].y = dog.y;
  }

  function resetRope() {
    whirl = null;
    line.whirl = false;
    line.freeSlip = 0;
    whirlDet.reset(0);
    human.stumble = 0;
    human.vx = human.vy = 0;
    line.reset(toM(dog), toM(human));
    syncRope();
  }
  resetRope();

  // R starts the walk again, like the real game.
  function restart() {
    Object.assign(dog, { x: 70, y: 168, heading: 0, peeing: 0, squat: 0, idle: 0 });
    Object.assign(human, { x: 34, y: 150, heading: 0, patience: 1, stop: 0, stuck: 0, ghost: 0, bagging: 0 });
    resetRope();
    leash = ROPE_BASE; heyT = 0; pee = 0.6; zoom = 1; marked = 0; bonesGot = 0;
    offLeash = false; clippedInPark = false; nature = 35; natureCalls = false;
    for (const k of Object.keys(goals) as (keyof typeof goals)[]) goals[k] = false;
    for (const sp of world.peeSpots) sp.marked = false;
    for (const b of bones) b.got = false;
    croissant.got = false;
    Object.assign(ball, { x: world.park.x + 210, y: 110, vx: 0, vy: 0, held: false });
    Object.assign(alleyCat, { startled: 0, hop: 0, vy: 0 });
    allDone = false;
    celebrateT = 0;
    confetti.length = 0;
    stains.length = 0; poops.length = 0; bubbles.length = 0; fx.length = 0; target = null;
    boarding = null; arriving = 0;
    Object.assign(ball, { x: world.park.x + 210, y: 110, vx: 0, vy: 0 });
    camX = 0;
    toast = { text: 'New walk', t: 1.5 };
  }

  function doBark() {
    if (barkCd > 0) return;
    barkCd = 0.5;
    say(dog, 'WOOF!', 20, true, 0.9);
    sound.bark();
    scatter(150, true);
    if (Math.random() < 0.6) { say(human, pick(['Shh!', 'Millie!', 'What?']), 26); human.stop = 0.5; }
    for (const p of peds) {
      const d = Math.hypot(p.x - dog.x, p.y - dog.y);
      if (d < 90) { p.pause = Math.max(p.pause, 0.6); if (!p.said) { say(p, 'Oh!', 24); p.said = true; } }
      if (p.pet && Math.hypot(p.pet.x - dog.x, p.pet.y - dog.y) < 160) say(p.pet, 'Woof!', 16, true, 0.9);
    }
  }

  function scatter(radius: number, byPlayer: boolean) {
    let any = false;
    for (const g of pigeons) {
      if (g.flying || Math.hypot(g.x - dog.x, g.y - dog.y) > radius) continue;
      g.flying = true;
      g.t = 0;
      g.vx = (g.x >= dog.x ? 1 : -1) * (80 + Math.random() * 80);
      g.vy = -120 - Math.random() * 80;
      any = true;
    }
    if (any && byPlayer && playing) { sound.flutter(); complete('pigeons', 'scatter the pigeons'); }
  }

  // ---- Simulation ----------------------------------------------------------------------
  // The rope is walk/leash.ts (the real game's leash, in meters): it wraps lampposts with
  // stick-slip and its segments can't slip through a thin pole. Millie and her human move
  // on their own; the rope then caps how far apart they can get along it.
  function solveRope(dt: number) {
    line.rest = leash / PX;
    const cx = (dog.x + human.x) / 2, cy = (dog.y + human.y) / 2, reach = leash / 2 + 40;
    nearObs.length = 0;
    for (const o of leashObstacles) {
      if (Math.abs(o.x * PX - cx) < reach && Math.abs(o.z * PX - cy) < reach) nearObs.push(o);
    }
    const d = toM(dog), h = toM(human);
    const hxBefore = h.x, hzBefore = h.z;
    line.step(d, h, nearObs, dt);
    // Tight, like the old pixel leash: a few percent of give, Millie light, her human heavy.
    capStretch(line, d, h, dog.dig ? 14 : 1, 4, 1.04);
    // Near a pole, redirect the into-pole pull component along the tangent so the human
    // slides round the lamppost instead of catching on it while wrapping.
    if (!whirl) {
      let mx = h.x - hxBefore, mz = h.z - hzBefore;
      if (mx * mx + mz * mz > 1e-8) {
        for (const o of nearObs) {
          if (o.kind !== 'pole') continue;
          const dx = o.x - hxBefore, dz = o.z - hzBefore;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.7 + o.r || dist < 1e-4) continue;
          const nx = dx / dist, nz = dz / dist;
          const into = mx * nx + mz * nz;
          if (into <= 0) continue;
          mx -= nx * into; mz -= nz * into;
          let tx = -nz, tz = nx;
          if (tx * mx + tz * mz < 0) { tx = -tx; tz = -tz; }
          mx += tx * into; mz += tz * into;
        }
        h.x = hxBefore + mx; h.z = hzBefore + mz;
      }
    }
    dog.x = d.x * PX; dog.y = d.z * PX;
    pushOut(dog, DOG_R);
    if (!whirl) {
      human.x = h.x * PX; human.y = h.z * PX;
      pushOut(human, HUMAN_R, human.ghost > 0 || human.stumble > 0);
    }
    syncRope();
    if (playing && !whirl && human.stumble <= 0) {
      const hit = whirlDet.update(line, toM(human), dt);
      if (hit) startWhirl(hit.pole, hit.coil);
    }
  }

  // ---- Pole spin (the real game's whirl) ------------------------------------------------
  // Wind the leash round a lamppost and pull: the human swings round the pole, and with
  // enough wraps gets flung off it.
  function startWhirl(pole: Obstacle, coil: number) {
    const hx = human.x / PX, hz = human.y / PX;
    const r = Math.max(0.56, Math.hypot(hx - pole.x, hz - pole.z) - pole.r);
    const sp = Math.hypot(human.vx, human.vy) / PX;
    const rx = hx - pole.x, rz = hz - pole.z;
    const carry = rx * human.vy - rz * human.vx;
    // Spin the way that unwinds the rope's coil round the pole.
    const dir = Math.abs(coil) > 0.1 ? -Math.sign(coil) : carry >= 0 ? 1 : -1;
    whirl = {
      pole, r, t: 0, swept: 0, extra: 0, dir,
      theta: Math.atan2(hz - pole.z, hx - pole.x),
      omega: clamp(sp / r, 5.5, 9.5),
      budget: whirlBudget(coil),
    };
    line.whirl = true;
    whooshAcc = 0;
    spins++;
    say(human, 'Wheee!', 28, true, 1.4);
    toast = { text: 'Pole spin!', t: 1.6 };
    sound.whoosh(1);
  }

  function updateWhirl(dt: number) {
    const w = whirl!;
    w.t += dt;
    const tension = Math.max(0, line.stretch - 1) * 60;
    w.omega = Math.min(20, w.omega + (7 + tension) * dt);
    w.r += (0.56 - w.r) * Math.min(1, (dt * 2.9) / Math.max(0.1, w.r));
    const dTheta = w.dir * w.omega * dt;
    w.theta += dTheta;
    w.swept += Math.abs(dTheta);
    whooshAcc += Math.abs(dTheta);
    if (whooshAcc > Math.PI) { whooshAcc = 0; sound.whoosh(0.75 + (w.omega / 20) * 0.75); }
    const ox = w.pole.x + Math.cos(w.theta) * (w.r + w.pole.r);
    const oz = w.pole.z + Math.sin(w.theta) * (w.r + w.pole.r);
    human.vx = (ox * PX - human.x) / dt; human.vy = (oz * PX - human.y) / dt;
    human.x = ox * PX; human.y = oz * PX;
    human.heading = w.theta + Math.PI; // hand toward the pole
    human.walking = true;
    human.step += dt * 14;
    if (Math.random() < dt * 16) {
      spawnFx('dust', human.x + (Math.random() - 0.5) * 8, human.y + 4, (Math.random() - 0.5) * 14, -8 - Math.random() * 8, 0.32);
    }
    const tx = -Math.sin(w.theta) * w.dir, tz = Math.cos(w.theta) * w.dir;
    const toDogX = dog.x / PX - ox, toDogZ = dog.y / PX - oz;
    const dl = Math.hypot(toDogX, toDogZ) || 1;
    const dot = (tx * toDogX + tz * toDogZ) / dl;
    const end = (lx: number, lz: number, speed: number, stumble: number, slip: number) => {
      human.vx = lx * speed * PX; human.vy = lz * speed * PX;
      human.stumble = stumble;
      whirl = null; line.whirl = false; line.freeSlip = slip;
      whirlDet.reset(1.4);
    };
    const fling = (lx: number, lz: number) => {
      end(lx, lz, clamp(0.94 * w.omega, 5.3, 14), 1, 1.4);
      flings++;
      shakeT = 0.28;
      say(human, 'Aaaah!', 28, true, 1.4);
      toast = { text: 'Pole spin: FLING!', t: 2 };
      sound.fling();
      for (let i = 0; i < 6; i++) spawnFx('dust', human.x, human.y + 4, -lx * 30 + (Math.random() - 0.5) * 30, -10 - Math.random() * 12, 0.45);
    };
    if (w.swept >= w.budget && dot > 0.35) { fling(tx, tz); return; }
    if (w.swept >= w.budget) {
      w.extra += Math.abs(dTheta);
      if (w.extra > 0.45 * TAU) {
        // Launch leaning toward Millie, by at most 60 degrees.
        const a = Math.atan2(tz, tx), b = Math.atan2(toDogZ, toDogX);
        let dd = b - a;
        while (dd > Math.PI) dd -= TAU;
        while (dd < -Math.PI) dd += TAU;
        const lean = clamp(dd, -Math.PI / 3, Math.PI / 3);
        fling(Math.cos(a + lean), Math.sin(a + lean));
        return;
      }
    }
    if (w.t > 3.5 || Math.hypot(ox - w.pole.x, oz - w.pole.z) > 2.2) {
      // Bail: stagger off, dizzy.
      end(tx, tz, clamp(w.omega * w.r, 0.9, 3.8), 0.7, 0.8);
      say(human, "Ugh, I'm dizzy", 28);
    }
  }

  /** After a fling the human slides to a stop and gathers themself before walking on. */
  function updateStumble(dt: number) {
    const f = Math.max(0, 1 - dt * 3.2);
    human.vx *= f; human.vy *= f;
    human.x += human.vx * dt; human.y += human.vy * dt;
    human.walking = false;
    pushOut(human, HUMAN_R);
  }

  function updatePlayer(dt: number) {
    barkCd -= dt;
    heyT -= dt;
    human.stop -= dt;
    human.stumble -= dt;

    let dir = playing ? input() : autopilot(dt);
    if (dog.peeing > 0) { dog.peeing -= dt; dir = null; }
    // Dig in: Millie plants her feet and the leash holds her human instead.
    dog.dig = playing && (held.has('Space') || held.has('Enter') || held.has('NumpadEnter') || touchDig !== null);
    if (dog.dig) { dir = null; target = null; }
    // Nature calls every so often: hold F (or POOP) to squat.
    if (playing && !natureCalls && (nature -= dt) <= 0) natureCalls = true;
    const squatting = natureCalls && (held.has('KeyF') || held.has('End') || touchSquat !== null);
    if (squatting) {
      dir = null;
      dog.squat += dt;
      if (dog.squat >= 1.1) {
        poops.push({ x: dog.x - Math.cos(dog.heading) * DOG_R * 1.2, y: dog.y - Math.sin(dog.heading) * DOG_R * 1.2, t: 0 });
        natureCalls = false;
        nature = 40 + Math.random() * 30;
        dog.squat = 0;
        if (!offLeash) { human.stop = 0.45; say(human, pick(['Ugh. Bag time.', 'Really? Here?', 'Fine...']), 26); }
      }
    } else dog.squat = Math.max(0, dog.squat - dt * 2);
    const wantSprint = playing && (held.has('ShiftLeft') || held.has('ShiftRight') || held.has('BracketRight') || touchSprint !== null);
    dog.sprint = !!dir && wantSprint && zoom > 0.04;
    zoom = dog.sprint ? Math.max(0, zoom - dt * 0.42) : Math.min(1, zoom + dt * 0.16);
    const speed = (!playing ? 70 : dog.sprint ? 235 : 140) * (offLeash ? 1.15 : 1);
    dog.moving = !!dir;
    if (dog.moving || dog.dig || dog.peeing > 0 || dog.squat > 0) dog.idle = 0;
    else dog.idle += dt;
    if (dir) {
      dog.x += dir.x * speed * dt;
      dog.y += dir.y * speed * dt;
      dog.heading = Math.atan2(dir.y, dir.x);
      dog.step += dt * (dog.sprint ? 24 : 15);
      if (dog.sprint && Math.random() < dt * 22) {
        spawnFx('dust', dog.x - dir.x * 8 + (Math.random() - 0.5) * 6, dog.y + 3, -dir.x * 18, -6 - Math.random() * 8, 0.36);
      }
    } else if (dog.dig && Math.random() < dt * 16) {
      spawnFx('dust', dog.x - Math.cos(dog.heading) * 9 + (Math.random() - 0.5) * 6, dog.y + 2, -Math.cos(dog.heading) * 20, -10 - Math.random() * 8, 0.32);
    }
    if (dog.dig) {
      digSfxCd -= dt;
      if (digSfxCd <= 0) { sound.dig(); digSfxCd = 0.34 + Math.random() * 0.16; }
    } else digSfxCd = 0;
    pushOut(dog, DOG_R);
    // Floating bones are stat collectibles: auto-collect on touch.
    for (const b of bones) {
      if (!b.got && Math.hypot(b.x - dog.x, b.y - dog.y) < DOG_R + 15) {
        b.got = true;
        bonesGot++;
        sound.pickup();
        spawnFx('ring', b.x, b.y, 0, 0, 0.35);
        if (bonesGot >= 5) complete('bones', 'find 5 bones');
      }
    }
    nearBall = !ball.held && Math.hypot(ball.x - dog.x, ball.y - dog.y) < DOG_R + 18;
    nearCroissant = !croissant.got && Math.hypot(croissant.x - dog.x, croissant.y - dog.y) < DOG_R + 18;
    if (offLeash) dog.x = Math.max(dog.x, world.park.x + 14);
    // Drinking refills the pee meter; nothing else does.
    const drink = world.drinks.find((d) => Math.hypot(d.x - dog.x, d.y - dog.y) < DOG_R + (d.kind === 'fountain' ? 16 : 10));
    if (drink && playing && pee < 1) {
      if (pee < 0.97 && !bubbles.some((b) => b.who === dog)) { say(dog, 'slurp', 16, false, 0.7); sound.slurp(); }
      pee = Math.min(1, pee + dt * 0.45);
      if (Math.random() < dt * 14) spawnFx('splash', drink.x + (Math.random() - 0.5) * 8, drink.y - 2, (Math.random() - 0.5) * 18, -22, 0.35);
    }
    nearDrink = !!drink;
    updateBall(dt);
    if (dog.sprint) scatter(70, true);
    else scatter(36, playing);

    // The park is an off-leash area: the human unclips her at the gate and
    // waits there, and clips her back on when she comes back to them.
    // Once clipped back on, she has to leave through the gate before the park unclips her again.
    if (clippedInPark && dog.x < world.park.x + 8) clippedInPark = false;
    if (!offLeash && !clippedInPark && playing && dog.x > world.park.x + 26 && dog.y < 212) {
      offLeash = true;
      offT = 0;
      say(human, 'Off you go!', 28);
      toast = { text: 'Off the leash!', t: 2 };
      sound.pickup();
      complete('free', 'run free in the park');
    }
    if (offLeash) {
      offT += dt;
      if (whirl) { whirl = null; line.whirl = false; }
      dog.y = Math.min(dog.y, 212 - DOG_R);
      // Walk to the gate, squeezing past anything she wedges against (a lamp and a
      // bench can leave a gap Millie fits through but her human doesn't).
      walkHuman(world.park.x + 26, 168, 70, dt);
      human.heading = Math.atan2(dog.y - human.y, dog.x - human.x);
      if (offT > 1.5 && Math.hypot(dog.x - human.x, dog.y - human.y) < DOG_R + HUMAN_R + 8) {
        offLeash = false;
        clippedInPark = true;
        resetRope();
        say(human, 'Come on, Millie.', 28);
      }
      return;
    }

    // Patience: haul on them constantly and they snap and shorten the leash.
    const dx = dog.x - human.x, dy = dog.y - human.y, straight = Math.hypot(dx, dy) || 1;
    const taut = straight > leash * 0.9 || line.stretch > 0.98;
    const away = dir ? (dir.x * dx + dir.y * dy) / straight : 0;
    if (playing && taut && away > 0.3 && !whirl) human.patience -= dt * (dog.sprint ? 0.45 : 0.22);
    else human.patience = Math.min(1, human.patience + dt * 0.12);
    if (human.patience <= 0) {
      say(human, 'HEY!', 28, true, 1.6);
      sound.hey();
      toast = { text: 'Leash shortened!', t: 2 };
      heyT = 3.5;
      human.patience = 1;
      human.stop = 0.7;
    }
    const want = heyT > 0 ? ROPE_BASE * 0.6 : ROPE_BASE;
    leash += (want - leash) * Math.min(1, dt * 3);

    // The human walks on autopilot along the leash, eyes on the phone (unless they're
    // swinging round a pole or still staggering from it).
    const hx0 = human.x, hy0 = human.y;
    if (whirl) { human.bagging = 0; updateWhirl(dt); }
    else if (human.stumble > 0) { human.bagging = 0; updateStumble(dt); }
    else {
      let poopIdx = -1, poopDist = 220;
      for (let i = 0; i < poops.length; i++) {
        const d = Math.hypot(poops[i].x - human.x, poops[i].y - human.y);
        if (d < poopDist) { poopDist = d; poopIdx = i; }
      }
      // Only go for the bag while Millie stays within slack of it: the human never pins her
      // or drags her back against the player; a poop she pulls away from waits (or expires).
      if (poopIdx >= 0 && Math.hypot(poops[poopIdx].x - dog.x, poops[poopIdx].y - dog.y) > leash * 0.8) poopIdx = -1;
      if (poopIdx >= 0 && human.stop <= 0) {
        const p = poops[poopIdx];
        human.heading = Math.atan2(p.y - human.y, p.x - human.x);
        if (poopDist < 24) {
          walkHuman(human.x, human.y, 0, dt);
          human.bagging += dt;
          if (human.bagging >= 1.1) {
            poops.splice(poopIdx, 1);
            human.bagging = 0;
            sound.pickup();
            say(human, 'Bagged it.', 26);
            for (let k = 0; k < 4; k++) {
              const a = (k / 4) * TAU + 0.4;
              spawnFx('dust', p.x, p.y, Math.cos(a) * 16, Math.sin(a) * 12 - 8, 0.35);
            }
          }
        } else {
          human.bagging = Math.max(0, human.bagging - dt * 2);
          walkHuman(p.x, p.y, playing ? 96 : 55, dt);
        }
      } else {
        human.bagging = Math.max(0, human.bagging - dt * 2);
        const ropeLen = line.length * PX;
        if (human.stop <= 0 && (ropeLen > leash * 0.8 || straight > leash * 0.6)) {
          const guide = rope[5];
          walkHuman(guide.x, guide.y, playing ? 112 : 55, dt);
          human.heading = Math.atan2(guide.y - human.y, guide.x - human.x);
        } else walkHuman(human.x, human.y, 0, dt);
      }
    }
    solveRope(dt);
    if (!whirl && human.stumble <= 0 && dt > 0) { human.vx = (human.x - hx0) / dt; human.vy = (human.y - hy0) / dt; }
  }

  /**
    Walk Millie's human toward (tx, ty). A gap Millie or the leash fits through can be
    too narrow for a person: if they stop making progress, let them squeeze past
    (a short ghost through solids) instead of sticking.
  */
  function walkHuman(tx: number, ty: number, speed: number, dt: number) {
    const gx = tx - human.x, gy = ty - human.y, gd = Math.hypot(gx, gy);
    human.walking = speed > 0 && gd > 2;
    const hx0 = human.x, hy0 = human.y;
    let hs = 0;
    if (human.walking) {
      hs = Math.min(speed * dt, gd);
      human.x += (gx / gd) * hs;
      human.y += (gy / gd) * hs;
      human.step += dt * 9;
    }
    human.ghost -= dt;
    pushOut(human, HUMAN_R, human.ghost > 0);
    const moved = Math.hypot(human.x - hx0, human.y - hy0);
    if (human.walking && hs > 0.5 && moved < hs * 0.3) human.stuck += dt;
    else human.stuck = Math.max(0, human.stuck - dt * 2);
    if (human.stuck > 0.4) { human.ghost = 0.9; human.stuck = 0; }
  }

  function updateBall(dt: number) {
    if (ball.held) {
      ball.x = dog.x + Math.cos(dog.heading) * 11;
      ball.y = dog.y + Math.sin(dog.heading) * 11;
      ball.vx = 0;
      ball.vy = 0;
      return;
    }
    const d = Math.hypot(ball.x - dog.x, ball.y - dog.y);
    if (d < DOG_R + 5 && d > 1e-4) {
      const kick = dog.sprint ? 260 : 190;
      ball.vx = ((ball.x - dog.x) / d) * kick;
      ball.vy = ((ball.y - dog.y) / d) * kick;
      ball.x = dog.x + ((ball.x - dog.x) / d) * (DOG_R + 5);
      ball.y = dog.y + ((ball.y - dog.y) / d) * (DOG_R + 5);
    }
    const f = Math.max(0, 1 - dt * 1.4);
    ball.vx *= f;
    ball.vy *= f;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const minX = world.park.x + 10, maxX = W - 6, minY = 34, maxY = 208;
    if (ball.x < minX) { ball.x = minX; ball.vx = Math.abs(ball.vx) * 0.6; }
    if (ball.x > maxX) { ball.x = maxX; ball.vx = -Math.abs(ball.vx) * 0.6; }
    if (ball.y < minY) { ball.y = minY; ball.vy = Math.abs(ball.vy) * 0.6; }
    if (ball.y > maxY) { ball.y = maxY; ball.vy = -Math.abs(ball.vy) * 0.6; }
    const bx = ball.x, by = ball.y;
    pushOut(ball, 4);
    if (bx !== ball.x || by !== ball.y) { ball.vx *= -0.5; ball.vy *= -0.5; }
  }

  function updatePeds(dt: number) {
    pedTimer -= dt;
    if (pedTimer <= 0 && peds.length < 5) {
      pedTimer = 1.6 + Math.random() * 2.4;
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const southCount = peds.filter((p) => p.side === 'south').length;
      const side: 'north' | 'south' = southCount < 2 || Math.random() < 0.5 ? 'south' : 'north';
      const x = clamp(dir === 1 ? camX - 30 : camX + viewW + 30, 20, W - 20);
      const prop = pick<Ped['prop']>(['phone', 'coffee', 'bag', 'dog', 'jogger', 'phone']);
      const ly = side === 'north' ? (dir === 1 ? 153 : 148) : (dir === 1 ? 378 : 370);
      const speed = prop === 'jogger' ? 54 + Math.random() * 14 : 26 + Math.random() * 14;
      const p: Ped = { x, y: ly, ly, side, dir, speed, pause: 0, said: false, coat: pick(COATS), hair: pick(HAIRS), prop };
      if (prop === 'dog') p.pet = { x: x - dir * 22, y: p.y + (side === 'north' ? 12 : -10), heading: dir === 1 ? 0 : Math.PI, color: pick(['#c98b4a', '#f4f1ea', '#8a6a4a', '#d9c3a0']), greeted: false };
      peds.push(p);
    }
    for (let i = peds.length - 1; i >= 0; i--) {
      const p = peds[i];
      // Make way for Millie and her human.
      for (const o of [dog, human]) {
        const ahead = (o.x - p.x) * p.dir;
        if (ahead > 0 && ahead < 34 && Math.abs(o.y - p.y) < 22) {
          p.pause = Math.max(p.pause, 0.4);
          if (o === dog && !p.said && Math.random() < 0.02) { say(p, pick(['Aww!', 'Hi doggy!', 'Cute!']), 24); p.said = true; }
        }
      }
      if (p.pet) {
        const pet = p.pet;
        if (!pet.greeted && Math.hypot(pet.x - dog.x, pet.y - dog.y) < 36) {
          pet.greeted = true;
          p.pause = 2.4;
          say(pet, 'Woof!', 16, true, 1);
          spawnFx('heart', (dog.x + pet.x) / 2, Math.min(dog.y, pet.y) - 10, 0, -18, 1.0);
          complete('dog', 'say hi to another dog');
        }
        const tx = p.x - p.dir * 22, ty = p.y + (p.side === 'north' ? 12 : -10);
        const wantX = pet.greeted && p.pause > 0 ? dog.x - Math.cos(dog.heading) * 14 : tx;
        const wantY = pet.greeted && p.pause > 0 ? dog.y : ty;
        const ddx = wantX - pet.x, ddy = wantY - pet.y, dd = Math.hypot(ddx, ddy);
        if (dd > 3) {
          const step = Math.min(dd - 2, 60 * dt);
          pet.x += (ddx / dd) * step;
          pet.y += (ddy / dd) * step;
          // Ease the turn instead of snapping to every small correction.
          const want = Math.atan2(ddy, ddx);
          let turn = want - pet.heading;
          turn = Math.atan2(Math.sin(turn), Math.cos(turn));
          pet.heading += turn * Math.min(1, dt * 6);
        } else if (p.pause <= 0) {
          const want = p.dir === 1 ? 0 : Math.PI;
          let turn = want - pet.heading;
          turn = Math.atan2(Math.sin(turn), Math.cos(turn));
          pet.heading += turn * Math.min(1, dt * 4);
        }
        const lx = pet.x - p.x, ly = pet.y - p.y, ld = Math.hypot(lx, ly);
        if (ld > 34) { pet.x = p.x + (lx / ld) * 34; pet.y = p.y + (ly / ld) * 34; }
        pushOut(pet, 7);
      }
      if (p.pause > 0) p.pause -= dt;
      else p.x += p.dir * p.speed * dt;
      // Pedestrians are never in the way for long: Millie and her human
      // nudge them aside, and they drift back to their line afterwards.
      for (const [o, r] of [[dog, DOG_R], [human, HUMAN_R]] as const) {
        const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy), min = r + PED_R;
        if (d < min && d > 1e-4) { p.x = o.x + (dx / d) * min; p.y = o.y + (dy / d) * min; }
      }
      let laneY = p.ly;
      if (p.side === 'south' && world.metro && p.x > world.metro.x - 16 && p.x < world.metro.x + world.metro.w + 16) {
        laneY = FAR_EDGE - PED_R - 2;
      }
      p.y += (laneY - p.y) * Math.min(1, dt * 2.5);
      p.y = p.side === 'north' ? clamp(p.y, WALK_TOP + PED_R, 210 - PED_R) : clamp(p.y, FAR_CURB + PED_R, FAR_EDGE - PED_R);
      if (p.x < -40 || p.x > W + 40 || p.x < camX - 200 || p.x > camX + viewW + 200) peds.splice(i, 1);
    }
  }

  function updatePigeons(dt: number) {
    for (const g of pigeons) {
      if (g.flying) {
        g.t += dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        if (g.t > 9 && Math.hypot(g.hx - dog.x, g.hy - dog.y) > 140) {
          g.flying = false; g.x = g.hx; g.y = g.hy;
        }
      } else {
        g.hop -= dt;
        if (g.hop < 0) {
          g.hop = 0.6 + Math.random() * 2;
          g.x = g.hx + (Math.random() - 0.5) * 10;
          g.y = g.hy + (Math.random() - 0.5) * 6;
        }
      }
    }
  }

  function updateTraffic(dt: number) {
    bikeTimer -= dt;
    carTimer -= dt;
    const spawn = (kind: Vehicle['kind']) => {
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const sx = dir === 1 ? camX - 60 : camX + viewW + 60;
      const minGap = kind === 'bike' ? 150 : 220;
      if (vehicles.some((v) => v.kind === kind && v.dir === dir && Math.abs(v.x - sx) < minGap)) return false;
      const max = kind === 'bike' ? 100 + Math.random() * 50 : 120 + Math.random() * 40;
      const y = kind === 'bike' ? LANE + dir * 10 : dir === 1 ? CAR_LANES.east : CAR_LANES.west;
      vehicles.push({ kind, x: sx, y, dir, speed: max, max, color: pick(kind === 'bike' ? COATS : ['#e5487a', '#1fc9b7', '#ffb020', '#f4f1ea', '#3a4a75', '#5c6473']), alerted: 0, wobble: 0 });
      return true;
    };
    if (bikeTimer <= 0) bikeTimer = spawn('bike') ? 3 + Math.random() * 5 : 1.2;
    if (carTimer <= 0) carTimer = spawn('car') ? 6 + Math.random() * 6 : 1.5;

    const bodies: P[] = [dog, human, ...peds];
    for (let i = vehicles.length - 1; i >= 0; i--) {
      const v = vehicles[i];
      const reach = v.kind === 'car' ? 120 : 85, stopAt = v.kind === 'car' ? 38 : 26, band = v.kind === 'car' ? 24 : 16;
      let blocked = false, close = false;
      for (const o of bodies) {
        const ahead = (o.x - v.x) * v.dir;
        if (Math.abs(o.y - v.y) < band && ahead > 0 && ahead < reach) { blocked = true; if (ahead < stopAt) close = true; }
      }
      for (const u of vehicles) {
        if (u === v || u.y !== v.y) continue;
        const ahead = (u.x - v.x) * v.dir;
        if (ahead > 0 && ahead < (v.kind === 'car' ? 60 : 36)) { blocked = true; close = close || ahead < 44; }
      }
      v.alerted -= dt;
      if (blocked && v.alerted <= 0 && bodies.some((o) => Math.abs(o.y - v.y) < band && (o.x - v.x) * v.dir > 0 && (o.x - v.x) * v.dir < reach)) {
        say(v, v.kind === 'car' ? 'HONK!' : 'Ring ring!', 22, true, 1.1);
        if (v.x > camX && v.x < camX + viewW) { if (v.kind === 'car') sound.honk(); else sound.bell(); }
        v.alerted = 3;
        v.wobble = 0.6;
      }
      const targetSpeed = close ? 0 : blocked ? v.max * 0.25 : v.max;
      v.speed += clamp(targetSpeed - v.speed, -320 * dt, 120 * dt);
      if (close) v.speed = Math.min(v.speed, 10);
      v.x += v.dir * v.speed * dt;
      v.wobble = Math.max(0, v.wobble - dt);
      if (v.x < camX - 260 || v.x > camX + viewW + 260) vehicles.splice(i, 1);
    }
  }

  // Boarding the metro: Millie leads her human down the stairs while the cutscene plays.
  function walkDownStairs(dt: number) {
    const m = world.metro;
    if (!m) return;
    const midY = m.y + m.h / 2;
    const end = m.x + m.w - 12;
    dog.x = Math.min(end, dog.x + 70 * dt);
    dog.y += (midY - 4 - dog.y) * Math.min(1, dt * 6);
    dog.heading = 0; dog.moving = dog.x < end; dog.step += dt * 15;
    human.x = Math.min(end - 22, Math.max(human.x, dog.x - 34) + 40 * dt);
    human.y += (midY + 5 - human.y) * Math.min(1, dt * 5);
    human.heading = 0; human.walking = true; human.step += dt * 9;
    resetRope();
  }

  function update(dt: number) {
    if (boarding) {
      boarding.t += dt;
      if (boarding.ride === 'metro') walkDownStairs(dt);
      if (boarding.t >= BOARD_S[boarding.ride] && !boarding.sent) {
        boarding.sent = true;
        location.href = boarding.href;
      }
      return;
    }
    if (arriving > 0) arriving = Math.max(0, arriving - dt);
    retroClock += dt;
    eatSim.update(dt);
    podSim.update(dt);
    coriolis.tick(performance.now());
    // Sidewalk pixel Tofu tracks the mouse inside Eat Prey Nap and hops playfully.
    {
      const ms = eatSim.getMouseState();
      streetTofu.offX += ((ms.u - 0.5) * 44 - streetTofu.offX) * Math.min(1, dt * 4);
      streetTofu.cd -= dt;
      if (streetTofu.hop <= 0 && streetTofu.cd <= 0 && (ms.state === 'creep' || ms.state === 'dart')) {
        streetTofu.vy = 78;
        streetTofu.cd = 1.6 + Math.random() * 1.3;
      }
      if (streetTofu.hop > 0 || streetTofu.vy > 0) {
        streetTofu.hop += streetTofu.vy * dt;
        streetTofu.vy -= 260 * dt;
        if (streetTofu.hop <= 0) { streetTofu.hop = 0; streetTofu.vy = 0; }
      }
    }
    updatePlayer(dt);
    updatePeds(dt);
    updatePigeons(dt);
    updateTraffic(dt);
    // South alley cat startled by close approaches or loud barks.
    {
      const dCat = Math.hypot(dog.x - alleyCat.x, dog.y - alleyCat.y);
      if (alleyCat.startled <= 0 && (dCat < 42 || (barkCd > 0.35 && dCat < 120))) {
        alleyCat.startled = 3.8;
        alleyCat.vy = 92;
        say(alleyCat, Math.random() < 0.5 ? 'Mrrp!' : 'Hiss!', 18, false, 1.2);
      }
      if (alleyCat.startled > 0) alleyCat.startled = Math.max(0, alleyCat.startled - dt);
      if (alleyCat.hop > 0 || alleyCat.vy > 0) {
        alleyCat.hop += alleyCat.vy * dt;
        alleyCat.vy -= 280 * dt;
        if (alleyCat.hop <= 0) { alleyCat.hop = 0; alleyCat.vy = 0; }
      }
    }
    if (celebrateT > 0) celebrateT = Math.max(0, celebrateT - dt);
    for (let i = confetti.length - 1; i >= 0; i--) {
      const cf = confetti[i];
      cf.vy += 120 * dt;
      cf.vx *= 1 - dt * 0.35;
      cf.x += cf.vx * dt;
      cf.y += cf.vy * dt;
      cf.rot += cf.vr * dt;
      if ((cf.t += dt) >= cf.max || cf.y > cssH + 30) confetti.splice(i, 1);
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.x += f.vx * dt; f.y += f.vy * dt;
      if ((f.t += dt) >= f.max) fx.splice(i, 1);
    }
    for (let i = bubbles.length - 1; i >= 0; i--) if ((bubbles[i].ttl -= dt) <= 0) bubbles.splice(i, 1);
    if (toast && (toast.t -= dt) <= 0) toast = null;
    if (shakeT > 0) shakeT = Math.max(0, shakeT - dt);
    for (let i = poops.length - 1; i >= 0; i--) if ((poops[i].t += dt) > 35) poops.splice(i, 1);

    const want = clamp(dog.x - viewW * 0.45, 0, Math.max(0, W - viewW));
    camX = viewW >= W ? (W - viewW) / 2 : camX + (want - camX) * Math.min(1, dt * 4);

    let best: StopLot | null = null;
    for (const l of world.stops) {
      const ok = l.type === 'park' ? dog.x > l.x + 8 && dog.x < l.x + 160 && dog.y < 148
        : l.type === 'metro' ? Math.abs(dog.x - doorX(l)) < 26 && Math.abs(dog.y - doorY(l)) < 30
        : Math.abs(dog.x - doorX(l)) < 40 && dog.y < WALK_TOP + 32;
      if (ok) best = l;
    }
    if (best !== near) {
      if (near) links.get(near.stop.id)?.classList.remove('near');
      if (best) links.get(best.stop.id)?.classList.add('near');
      near = best;
      sayCaption();
    }
  }

  function sayCaption() {
    let text: string;
    if (near && playing) {
      if (near.stop.id === 'station') text = coarse ? 'Tap GO IN or Estació again to board the train to 3D.' : 'Press Enter at Estació to board the train to the 3D walk.';
      else if (near.stop.id === 'metro') text = coarse ? 'Tap GO IN or the stairs again to take the metro to 3D.' : 'Press Enter at the stairs to take the metro to the 3D walk.';
      else if (isRetroId(near.stop.id)) text = coarse ? `Tap TRY for the retro booth or GO IN for ${near.stop.label}.` : `Press X to try ${near.stop.label}, or Enter to open the project page.`;
      else text = coarse ? `Tap ${near.stop.label} again to go in.` : `Press Enter to go into ${near.stop.label}.`;
    } else if (playing) text = coarse ? 'Tap to walk, tap a shop to visit it. RUN and DIG are held; PEE marks a spot (POOP when nature calls), BARK scatters the pigeons, GRAB picks up.' : 'Walk Millie up to a shop door to go in. Arrow keys work too.';
    else text = coarse ? 'Tap the street to take Millie for a walk.' : 'Click the street to take Millie for a walk.';
    text = tr(text);
    if (caption!.textContent !== text) caption!.textContent = text;
  }

  // ---- Drawing ----------------------------------------------------------------------
  function shadowAt(x: number, y: number, rx: number, ry: number, rot = 0) {
    c.fillStyle = 'rgba(30, 20, 10, 0.2)';
    c.beginPath();
    c.ellipse(x + 3, y + 3, rx, ry, rot, 0, Math.PI * 2);
    c.fill();
  }

  function drawPerson(x: number, y: number, heading: number, r: number, coat: string, hair: string, step: number, walking: boolean, prop: Ped['prop'], night: boolean, bagging = 0) {
    shadowAt(x, y, r, r * 0.8);
    c.save();
    c.translate(x, y);
    c.rotate(heading);
    if (bagging > 0) {
      // Lean slightly forward toward the ground while bagging poop.
      const lean = Math.min(1, bagging / 0.25);
      c.translate(lean * 2.5, 0);
      c.scale(1 + lean * 0.06, 1 - lean * 0.06);
    }
    // Feet, striding
    const s = walking ? Math.sin(step) * r * 0.45 : 0;
    c.fillStyle = '#2a2f3d';
    c.beginPath();
    c.ellipse(s, -r * 0.35, r * 0.32, r * 0.2, 0, 0, Math.PI * 2);
    c.ellipse(-s, r * 0.35, r * 0.32, r * 0.2, 0, 0, Math.PI * 2);
    c.fill();
    // Shoulders and arms
    c.fillStyle = coat;
    c.beginPath();
    c.ellipse(0, 0, r * 0.62, r, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(r * (bagging > 0 ? 0.68 : 0.45), -r * 0.5, r * 0.24, 0, Math.PI * 2);
    c.arc(r * (bagging > 0 ? 0.68 : 0.45), r * 0.5, r * 0.24, 0, Math.PI * 2);
    c.fill();
    // Head
    c.fillStyle = hair;
    c.beginPath();
    c.arc(-r * 0.04, 0, r * 0.47, 0, Math.PI * 2);
    c.fill();
    if (bagging > 0) {
      // Green poop bag in hand while scooping.
      const bob = Math.sin(bagging * 14) * 1.1;
      c.fillStyle = '#38a169';
      c.beginPath();
      c.ellipse(r * 0.92 + bob, 0, r * 0.32, r * 0.26, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#1f6f47';
      c.lineWidth = 1;
      c.stroke();
    } else if (prop === 'phone') {
      c.save();
      c.shadowColor = night ? '#bfe6ff' : 'rgba(255,255,255,0.8)';
      c.shadowBlur = night ? 16 : 5;
      c.fillStyle = '#e9f6ff';
      c.fillRect(r * 0.62, -r * 0.24, r * 0.34, r * 0.48);
      c.restore();
    } else if (prop === 'coffee') {
      c.fillStyle = '#f4f1ea';
      c.beginPath();
      c.arc(r * 0.72, r * 0.5, r * 0.22, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#6b4a32';
      c.beginPath();
      c.arc(r * 0.72, r * 0.5, r * 0.12, 0, Math.PI * 2);
      c.fill();
    } else if (prop === 'bag') {
      c.fillStyle = '#e8dcc6';
      c.fillRect(-r * 0.2, r * 0.75, r * 0.7, r * 0.45);
    } else if (prop === 'jogger') {
      c.strokeStyle = '#ff5733';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(-r * 0.04, 0, r * 0.44, -1.1, 1.1);
      c.stroke();
    }
    c.restore();
  }

  function drawDogBody(x: number, y: number, heading: number, r: number, color: string, step: number, moving: boolean, peeing: boolean, collar: string, idle = 0, dig = false) {
    const sitting = !moving && !peeing && !dig && idle > 3.2;
    shadowAt(x, y, r * (sitting ? 1.05 : 1.3), r * 0.75, heading);
    const t = performance.now() / 1000;
    c.save();
    c.translate(x, y);
    c.rotate(heading);
    if (dig) {
      // Planted feet, leaning slightly back against the leash.
      c.translate(-r * 0.14, 0);
      c.scale(0.94, 1.06);
    } else if (sitting) {
      // Tucked cozy idle sit.
      c.scale(0.84, 1.04);
    }
    // Legs
    c.fillStyle = color;
    const legs: [number, number, number][] = [[0.55, -0.5, 0], [0.55, 0.5, Math.PI], [-0.65, -0.5, Math.PI], [-0.65, 0.5, 0]];
    for (const [lx, ly, ph] of legs) {
      if (sitting && lx < 0) continue;
      const swing = moving ? Math.sin(step + ph) * r * 0.35 : 0;
      const lift = peeing && lx < 0 && ly > 0 ? r * 0.45 : 0;
      c.beginPath();
      c.ellipse(lx * r + swing, ly * r + lift, r * 0.26, r * 0.17, 0, 0, Math.PI * 2);
      c.fill();
    }
    // Tail
    const wag = moving ? Math.sin(t * 18) * 0.6 : sitting ? Math.sin(t * 2.5) * 0.22 : Math.sin(t * 5) * 0.35;
    c.strokeStyle = color;
    c.lineWidth = r * 0.34;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-r * 1.05, 0);
    c.quadraticCurveTo(-r * 1.5, Math.sin(wag) * r * 0.6, -r * 1.9 * Math.cos(wag * 0.5), Math.sin(wag) * r);
    c.stroke();
    // Body, head, snout, ears
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(-r * 0.1, 0, r * 1.15, r * 0.62, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(r * 0.98, 0, r * 0.56, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(r * 1.42, 0, r * 0.32, r * 0.24, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.beginPath();
    c.ellipse(-r * 0.2, -r * 0.18, r * 0.7, r * 0.22, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(r * 0.82, -r * 0.56, r * 0.36, r * 0.2, -0.5, 0, Math.PI * 2);
    c.ellipse(r * 0.82, r * 0.56, r * 0.36, r * 0.2, 0.5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = collar;
    c.lineWidth = r * 0.26;
    c.beginPath();
    c.moveTo(r * 0.5, -r * 0.5);
    c.lineTo(r * 0.5, r * 0.5);
    c.stroke();
    c.restore();
  }

  function drawVehicle(v: Vehicle, night: boolean) {
    c.save();
    c.translate(v.x, v.y);
    c.scale(v.dir, 1);
    if (v.kind === 'bike') {
      const wob = v.wobble > 0 ? Math.sin(performance.now() / 40) * 0.15 : 0;
      c.rotate(wob);
      shadowAt(0, 0, 16, 6);
      // Tires & rims
      c.fillStyle = '#1b1b1f';
      c.beginPath();
      c.ellipse(-11, 0, 5.2, 2, 0, 0, Math.PI * 2);
      c.ellipse(11, 0, 5.2, 2, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(220, 224, 232, 0.45)';
      c.lineWidth = 0.7;
      c.beginPath();
      c.moveTo(-14, 0); c.lineTo(-8, 0);
      c.moveTo(8, 0); c.lineTo(14, 0);
      c.stroke();
      // Frame crossbar and handlebars
      c.fillStyle = '#2a2f3d';
      c.fillRect(-11, -1, 22, 2);
      c.strokeStyle = '#3b4560';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(8, -6.5); c.lineTo(8, 6.5);
      c.stroke();
      // Rider arms reaching to handlebars
      c.strokeStyle = v.color;
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(0, -5); c.lineTo(7.5, -5.5);
      c.moveTo(0, 5); c.lineTo(7.5, 5.5);
      c.stroke();
      // Rider shoulders & helmet
      c.fillStyle = v.color;
      c.beginPath();
      c.ellipse(-2, 0, 6.5, 7.5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e8e4da';
      c.beginPath();
      c.arc(1, 0, 4.1, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.beginPath();
      c.arc(2, -1, 1.6, 0, Math.PI * 2);
      c.fill();
      // Lights: white at the front, red at the back.
      c.fillStyle = night ? '#fffbe6' : '#f4f1ea';
      c.beginPath();
      c.arc(15, 0, 1.8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ff3b30';
      c.beginPath();
      c.arc(-15, 0, 1.6, 0, Math.PI * 2);
      c.fill();
    } else {
      shadowAt(0, 1, 27, 13.5);
      // Subtle tire peeks
      c.fillStyle = '#1b1b1f';
      c.fillRect(10, -14, 9, 2.2);
      c.fillRect(10, 11.8, 9, 2.2);
      c.fillRect(-19, -14, 9, 2.2);
      c.fillRect(-19, 11.8, 9, 2.2);
      // Chassis body
      c.fillStyle = v.color;
      c.beginPath();
      c.roundRect(-25, -13, 50, 26, 7);
      c.fill();
      // Side mirrors
      c.fillRect(7, -15, 3, 2.5);
      c.fillRect(7, 12.5, 3, 2.5);
      // Hood crease & subtle metallic highlight
      c.fillStyle = 'rgba(255, 255, 255, 0.14)';
      c.fillRect(14, -9, 8, 18);
      // Tinted front & rear windshields with diagonal glass glint
      c.fillStyle = 'rgba(18, 28, 52, 0.78)';
      c.beginPath();
      c.roundRect(4, -10.2, 9.5, 20.4, 3);
      c.roundRect(-18.5, -10.2, 6.2, 20.4, 3);
      c.fill();
      c.strokeStyle = 'rgba(210, 232, 255, 0.3)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(6, -8); c.lineTo(11, -3);
      c.moveTo(6, -2); c.lineTo(11, 3);
      c.stroke();
      // Roof panel with subtle bevel
      c.fillStyle = 'rgba(255, 255, 255, 0.24)';
      c.beginPath();
      c.roundRect(-11.5, -9.8, 14.5, 19.6, 3.2);
      c.fill();
      c.strokeStyle = 'rgba(0, 0, 0, 0.14)';
      c.lineWidth = 0.8;
      c.stroke();
      // Headlights & brake lights
      c.fillStyle = night ? '#fff3c4' : '#f4f1ea';
      c.beginPath();
      c.roundRect(22.5, -10.5, 3, 5, 1);
      c.roundRect(22.5, 5.5, 3, 5, 1);
      c.fill();
      c.fillStyle = night ? '#ff4a3d' : '#d9403a';
      c.beginPath();
      c.roundRect(-26, -11, 3, 6, 1);
      c.roundRect(-26, 5, 3, 6, 1);
      c.fill();
    }
    c.restore();
  }

  function drawPigeon(g: Pigeon) {
    const flap = g.flying ? Math.sin(performance.now() / 50) : 0;
    if (!g.flying) shadowAt(g.x - 2, g.y - 2, 4, 2.5);
    else {
      c.fillStyle = 'rgba(30, 20, 10, 0.12)';
      c.beginPath();
      c.ellipse(g.x + 10, g.y + 24 + g.t * 20, 4, 2.5, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.save();
    c.translate(g.x, g.y);
    c.scale(g.vx < 0 ? -1 : 1, 1);
    c.fillStyle = '#8a92a3';
    if (g.flying) {
      c.beginPath();
      c.ellipse(0, -4 * flap, 3, 7, 0, 0, Math.PI * 2);
      c.ellipse(0, 4 * flap, 3, 7, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.beginPath();
    c.ellipse(0, 0, 5, 3.2, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5c6473';
    c.beginPath();
    c.arc(4, 0, 2.2, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawRope() {
    const trace = (ox: number, oy: number) => {
      c.beginPath();
      c.moveTo(rope[0].x + ox, rope[0].y + oy);
      for (let i = 1; i < ROPE_N; i++) {
        const mx = (rope[i].x + rope[i + 1].x) / 2, my = (rope[i].y + rope[i + 1].y) / 2;
        c.quadraticCurveTo(rope[i].x + ox, rope[i].y + oy, mx + ox, my + oy);
      }
      c.lineTo(rope[ROPE_N].x + ox, rope[ROPE_N].y + oy);
      c.stroke();
    };
    const strain = clamp(line.taut * 0.8 + (whirl ? 0.45 : 0), 0, 1);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // Soft ground shadow beneath the leash.
    c.strokeStyle = 'rgba(28, 20, 12, 0.2)';
    c.lineWidth = 2.4;
    trace(2, 3);
    // Rope body shifts from coral-red toward warm amber as tension builds.
    const r = Math.round(217 + (255 - 217) * strain);
    const g = Math.round(64 + (176 - 64) * strain);
    const b = Math.round(58 + (32 - 58) * strain);
    c.strokeStyle = `rgb(${r},${g},${b})`;
    c.lineWidth = 2.2 + strain * 0.45;
    trace(0, 0);
  }

  function drawBubble(b: Bubble) {
    const a = Math.min(1, b.ttl * 4);
    c.save();
    c.globalAlpha = a;
    c.font = b.loud ? `800 12px ${FONT}` : `700 10px ${BODY}`;
    const tw = c.measureText(b.text).width;
    const w = tw + 14, h = b.loud ? 20 : 17;
    const x = clamp(b.who.x, camX + w / 2 + 4, camX + viewW - w / 2 - 4), y = Math.max(h / 2 + 4, b.who.y - b.lift - h / 2);
    c.fillStyle = b.loud ? '#ffb020' : '#f4f1ea';
    c.strokeStyle = '#0b1430';
    c.lineWidth = 1.5;
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, 6);
    c.fill();
    c.stroke();
    c.fillStyle = '#0b1430';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(b.text, x, y + 0.5);
    c.restore();
  }

  // ---- HUD, in the style of Path of Leash Resistance's -----------------------------------
  const HUD_BG = 'rgba(20, 27, 44, 0.86)';
  function hudPanel(x: number, y: number, w: number, h: number) {
    c.fillStyle = HUD_BG;
    c.beginPath();
    c.roundRect(x, y, w, h, 8);
    c.fill();
  }
  function iconDrop(x: number, y: number, color: string, s = 1) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y - 5 * s);
    c.quadraticCurveTo(x + 4.5 * s, y + 0.5 * s, x + 3.6 * s, y + 2 * s);
    c.arc(x, y + 1.5 * s, 3.6 * s, 0.1, Math.PI - 0.1);
    c.quadraticCurveTo(x - 4.5 * s, y + 0.5 * s, x, y - 5 * s);
    c.fill();
  }
  function iconBolt(x: number, y: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x + 1.5, y - 6);
    c.lineTo(x - 3.5, y + 1);
    c.lineTo(x - 0.2, y + 1);
    c.lineTo(x - 1.5, y + 6);
    c.lineTo(x + 3.5, y - 1);
    c.lineTo(x + 0.2, y - 1);
    c.closePath();
    c.fill();
  }
  function iconRing(x: number, y: number, color: string) {
    c.strokeStyle = color;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(x, y, 4.2, 0, Math.PI * 2);
    c.stroke();
  }
  function iconPhone(x: number, y: number, color: string) {
    c.strokeStyle = color;
    c.lineWidth = 1.4;
    c.beginPath();
    c.roundRect(x - 3.5, y - 6, 7, 12, 1.5);
    c.stroke();
  }
  function iconBone(x: number, y: number, color: string, s = 1) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x - 5 * s, y - 1.6 * s, 10 * s, 3.2 * s, 1.5 * s);
    for (const [ox, oy] of [[-5, -1.8], [-5, 1.8], [5, -1.8], [5, 1.8]]) {
      c.moveTo(x + ox * s + 2.2 * s, y + oy * s);
      c.arc(x + ox * s, y + oy * s, 2.2 * s, 0, Math.PI * 2);
    }
    c.fill();
  }
  function keyBadge(x: number, y: number, label: string) {
    c.font = `700 9px ${BODY}`;
    const w = Math.max(16, c.measureText(label).width + 8);
    c.strokeStyle = 'rgba(232, 228, 218, 0.7)';
    c.lineWidth = 1;
    c.beginPath();
    c.roundRect(x - w, y - 7, w, 14, 3);
    c.stroke();
    c.fillStyle = 'rgba(232, 228, 218, 0.85)';
    c.textAlign = 'center';
    c.fillText(label, x - w / 2, y + 0.5);
    c.textAlign = 'left';
  }

  function goalItems(): [string, boolean][] {
    return [
      [`Mark 5 spots${goals.mark ? '' : ` (${Math.min(marked, 5)}/5)`}`, goals.mark],
      ['Scatter the pigeons', goals.pigeons],
      ['Say hi to another dog', goals.dog],
      [`Find 5 bones${goals.bones ? '' : ` (${Math.min(bonesGot, 5)}/5)`}`, goals.bones],
      ['Snag the south-side croissant', goals.bakery],
      ['Try an app booth (X)', goals.booth],
      ['Run free in the park', goals.free],
    ];
  }

  function bannerText(): string | null {
    if (toast) return toast.text;
    if (near) {
      if (near.stop.id === 'station') return coarse ? 'Tap GO IN: Board train to 3D' : 'Enter: ride train to 3D seafront';
      if (near.stop.id === 'metro') return coarse ? 'Tap GO IN: Metro down to 3D' : 'Enter: take the metro to 3D';
      if (isRetroId(near.stop.id)) return coarse ? `TRY: ${near.stop.label} · GO IN: page` : `X: try ${near.stop.label} · Enter: go in`;
      return coarse ? `Tap GO IN or sign: ${near.stop.label}` : `Enter: go into ${near.stop.label}`;
    }
    if (ball.held) return coarse ? 'GRAB: drop the ball' : 'G: drop the ball';
    if (nearCroissant) return coarse ? 'GRAB: snag the croissant' : 'G: snag the croissant';
    if (nearBall) return coarse ? 'GRAB: pick up the ball' : 'G: pick up the ball';
    if (natureCalls) return coarse ? 'Nature calls! Hold the POOP button' : 'Nature calls! Hold F to poop';
    if (pee < 0.25 && !nearDrink) return 'Thirsty! Find a water bowl';
    if (offLeash) return 'Off the leash! Go back to your human to clip on';
    if (pee > 0.97 && !goals.mark) return 'Bursting! Go mark a spot';
    if (allDone) return 'All done! Next: train to 3D at Estació';
    return null;
  }

  function drawHud() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!playing) return;
    const small = cssW < 520;
    const k = small ? 0.78 : 1;
    c.textBaseline = 'middle';
    c.textAlign = 'left';

    // Stats, top left
    c.save();
    c.translate(small ? 6 : 10, small ? 6 : 10);
    c.scale(k, k);
    hudPanel(0, 0, 176, 86);
    const label = (y: number, text: string) => {
      c.fillStyle = '#e8e4da';
      c.font = `700 9px ${BODY}`;
      c.fillText(tr(text), 26, y);
    };
    const bar = (y: number, v: number, color: string) => {
      c.fillStyle = 'rgba(255,255,255,0.14)';
      c.fillRect(92, y - 3.5, 74, 7);
      c.fillStyle = color;
      c.fillRect(92, y - 3.5, 74 * clamp(v, 0, 1), 7);
    };
    iconPhone(14, 15, '#e8e4da');
    label(15, 'PATIENCE');
    for (let i = 0; i < 3; i++) {
      c.fillStyle = human.patience > i / 3 + 0.02 ? '#1fc9b7' : 'rgba(255,255,255,0.14)';
      c.fillRect(92 + i * 13, 11, 10, 8);
    }
    iconBone(140, 15, '#f4ecd8', 0.9);
    c.fillStyle = '#f4f1ea';
    c.font = `800 11px ${FONT}`;
    c.fillText(String(bonesGot), 151, 15.5);
    iconDrop(14, 34, '#ffb020');
    label(34, 'PEE');
    bar(34, pee, '#ffb020');
    iconRing(14, 52, '#ffb020');
    label(52, 'MARKED');
    for (let i = 0; i < 5; i++) iconDrop(98 + i * 14, 52, i < marked ? '#ffb020' : 'rgba(255,255,255,0.22)', 0.85);
    iconBolt(14, 70, '#8bcb3c');
    label(70, 'ZOOMIES');
    bar(70, zoom, '#8bcb3c');
    c.restore();

    // Goals, top right; G or a tap opens and closes the list
    if (goalsOpen === null) goalsOpen = !small;
    const items = goalItems();
    const done = items.filter(([, d]) => d).length;
    const gw = 196, gh = goalsOpen ? 30 + items.length * 17 : 26;
    c.save();
    const gx = cssW - (gw + 10) * k - (small ? -4 : 0), gy = small ? 6 : 10;
    c.translate(gx, gy);
    c.scale(k, k);
    goalsRect = { x: gx, y: gy, w: gw * k, h: gh * k };
    hudPanel(0, 0, gw, gh);
    if (allDone) {
      c.strokeStyle = '#ffb020';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(1, 1, gw - 2, gh - 2, 7);
      c.stroke();
    }
    c.fillStyle = allDone ? '#ffb020' : '#f4f1ea';
    c.font = `800 11px ${FONT}`;
    c.textAlign = 'left';
    c.fillText(tr(allDone ? `ALL ${items.length}/${items.length} DONE!` : `GOALS ${done}/${items.length}`), 10, 13.5);
    keyBadge(gw - 8, 13, coarse ? (goalsOpen ? '–' : '+') : 'TAB');
    if (goalsOpen) {
      c.font = `600 10px ${BODY}`;
      items.forEach(([text, d], i) => {
        const y = 34 + i * 17;
        c.strokeStyle = d ? '#8bcb3c' : 'rgba(232, 228, 218, 0.8)';
        c.lineWidth = 1.2;
        c.strokeRect(10, y - 5, 10, 10);
        if (d) {
          c.beginPath();
          c.moveTo(12, y);
          c.lineTo(14.5, y + 3);
          c.lineTo(18.5, y - 3);
          c.stroke();
        }
        c.fillStyle = d ? 'rgba(232, 228, 218, 0.45)' : '#f4f1ea';
        c.textAlign = 'left';
        c.fillText(tr(text), 28, y + 0.5);
      });
    }
    c.restore();

    // Banner: prompts and toasts, top center (below the panels on phones)
    const text = bannerText();
    if (text) {
      c.font = `800 ${small ? 10 : 12}px ${FONT}`;
      const t = tr(text).toUpperCase();
      const tw = c.measureText(t).width;
      const bw = tw + 34, bh = small ? 22 : 26;
      const bx = cssW / 2 - bw / 2, by = small ? 6 + 86 * k + 6 : 12;
      hudPanel(bx, by, bw, bh);
      c.fillStyle = toast ? '#8bcb3c' : '#ffb020';
      c.beginPath();
      c.arc(bx + 13, by + bh / 2, 3.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f4f1ea';
      c.textAlign = 'left';
      c.fillText(t, bx + 23, by + bh / 2 + 0.5);
    }

    // Touch buttons
    if (coarse && !retroOpen) for (const b of buttons()) {
      const on = (b.id === 'run' && touchSprint !== null) || (b.id === 'dig' && touchDig !== null) || (b.id === 'pee' && touchSquat !== null);
      const accent = b.id === 'grab' || b.id === 'enter' || b.id === 'try';
      c.fillStyle = on ? '#8bcb3c' : accent ? 'rgba(255, 176, 32, 0.94)' : HUD_BG;
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      c.fill();
      if (b.id === 'pee') iconDrop(b.x, b.y - 5, natureCalls ? '#b0674a' : '#ffb020', 1.1);
      else if (b.id === 'run') iconBolt(b.x, b.y - 5, on ? '#0b1430' : '#8bcb3c');
      else if (b.id === 'grab') iconBone(b.x, b.y - 5, '#0b1430', 0.9);
      c.fillStyle = on || accent ? '#0b1430' : '#f4f1ea';
      c.font = `800 9px ${FONT}`;
      c.textAlign = 'center';
      const plain = b.id === 'bark' || b.id === 'dig' || b.id === 'enter' || b.id === 'try';
      c.fillText(tr(b.label), b.x, b.y + (plain ? 0.5 : 8));
    }

    // Confetti & bold celebration card when all quests complete
    if (confetti.length) {
      for (const cf of confetti) {
        const a = 1 - clamp((cf.t - (cf.max - 0.8)) / 0.8, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.translate(cf.x, cf.y);
        c.rotate(cf.rot);
        c.fillStyle = cf.color;
        c.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
        c.restore();
      }
    }
    if (celebrateT > 0) {
      const elapsed = 5.5 - celebrateT;
      const pop = 1 - Math.pow(1 - clamp(elapsed / 0.28, 0, 1), 3);
      const fade = clamp(celebrateT / 0.6, 0, 1);
      const cw = Math.min(cssW - 24, small ? 310 : 410);
      const ch = small ? 64 : 74;
      const cx = cssW / 2;
      const cy = small ? 98 + ch / 2 : 52 + ch / 2;
      c.save();
      c.globalAlpha = fade;
      c.translate(cx, cy);
      c.scale(0.84 + 0.16 * pop, 0.84 + 0.16 * pop);
      c.fillStyle = 'rgba(11, 20, 48, 0.95)';
      c.beginPath();
      c.roundRect(-cw / 2, -ch / 2, cw, ch, 14);
      c.fill();
      c.strokeStyle = '#ffb020';
      c.lineWidth = 2.5;
      c.stroke();
      c.strokeStyle = '#5eea8c';
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(-cw / 2 + 5, -ch / 2 + 5, cw - 10, ch - 10, 10);
      c.stroke();
      // Star emblem on left
      const sx = -cw / 2 + (small ? 26 : 34);
      c.fillStyle = '#ffb020';
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? (small ? 11 : 13) : (small ? 5 : 6);
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) c.moveTo(sx + Math.cos(ang) * r, Math.sin(ang) * r);
        else c.lineTo(sx + Math.cos(ang) * r, Math.sin(ang) * r);
      }
      c.closePath();
      c.fill();
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const tx = sx + (small ? 20 : 24);
      c.fillStyle = '#ffb020';
      c.font = `800 ${small ? 14 : 17}px ${FONT}`;
      c.fillText(tr('ALL 7 GOALS COMPLETE!'), tx, -10, cw - (tx + cw / 2) - 14);
      c.fillStyle = '#f4f1ea';
      c.font = `600 ${small ? 10.5 : 12}px ${BODY}`;
      c.fillText(tr('Best walk ever! Next stop: Estació or Metro to 3D'), tx, 12, cw - (tx + cw / 2) - 14);
      c.restore();
    }
    c.textAlign = 'left';
  }

  function buttons() {
    const r = cssW < 520 ? 22 : 24, y = cssH - r - 10, step = r * 2 + 8;
    const x = (i: number) => cssW - r - 12 - step * i;
    const list = [
      { id: 'bark', label: 'BARK', x: x(0), y, r },
      { id: 'pee', label: natureCalls ? 'POOP' : 'PEE', x: x(1), y, r },
      { id: 'dig', label: 'DIG', x: x(2), y, r },
      { id: 'run', label: 'RUN', x: x(3), y, r },
    ];
    const grabActive = ball.held || nearBall || nearCroissant;
    if (grabActive) list.push({ id: 'grab', label: 'GRAB', x: x(0), y: y - step, r });
    if (near) {
      const col = grabActive ? 1 : 0;
      list.push({ id: 'enter', label: 'GO IN', x: x(col), y: y - step, r });
      if (isRetroId(near.stop.id)) {
        const tryLbl = (fig.dataset.tryBooth ?? 'TRY').toUpperCase();
        list.push({ id: 'try', label: tryLbl.slice(0, 5), x: x(col + 1), y: y - step, r });
      }
    }
    return list;
  }

  function drawParkThings(x0: number, x1: number) {
    if (!croissant.got && croissant.x > x0 - 20 && croissant.x < x1 + 20) {
      const t = performance.now() / 1000;
      shadowAt(croissant.x, croissant.y + 2, 7, 3);
      c.save();
      c.translate(croissant.x, croissant.y);
      c.fillStyle = '#e69f28';
      c.beginPath();
      c.ellipse(0, 0, 7, 4.2, -0.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f8cb62';
      c.beginPath();
      c.ellipse(0, -1, 4.5, 2.5, -0.2, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(255, 250, 220, 0.75)';
      c.lineWidth = 1;
      for (const wx of [-3, 3]) {
        const wave = Math.sin(t * 4 + wx) * 1.5;
        c.beginPath();
        c.moveTo(wx, -5);
        c.quadraticCurveTo(wx + wave, -9, wx - wave * 0.5, -13);
        c.stroke();
      }
      c.restore();
    }
    if (alleyCat.x > x0 - 30 && alleyCat.x < x1 + 30) {
      const t = performance.now() / 1000;
      const arch = alleyCat.startled > 0;
      const cy = alleyCat.y - alleyCat.hop * 0.4;
      shadowAt(alleyCat.x, alleyCat.y + 2, 6, 3);
      c.save();
      c.translate(alleyCat.x, cy);
      c.strokeStyle = '#9c4618';
      c.lineWidth = 2;
      c.lineCap = 'round';
      c.beginPath();
      const wag = Math.sin(t * (arch ? 14 : 4)) * 3;
      c.moveTo(5, arch ? -2 : 0);
      c.quadraticCurveTo(10, -4 + wag * 0.5, 11, -8 + wag);
      c.stroke();
      c.fillStyle = '#d97236';
      c.beginPath();
      c.ellipse(0, arch ? -2 : 0, arch ? 5 : 6.5, arch ? 4.5 : 3.5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#9c4618';
      c.fillRect(-3, -2, 2, 4);
      c.fillRect(0, -2, 2, 4);
      c.fillStyle = '#d97236';
      c.beginPath();
      c.arc(-5, arch ? -3 : -1, 3.6, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(-7.5, -4); c.lineTo(-6, -8); c.lineTo(-4.5, -4);
      c.moveTo(-4, -4); c.lineTo(-2.5, -8); c.lineTo(-1.5, -4);
      c.fill();
      c.restore();
    }
    for (const p of poops) {
      if (p.x < x0 - 10 || p.x > x1 + 10) continue;
      c.fillStyle = '#6b4a32';
      c.beginPath();
      c.arc(p.x, p.y, 3, 0, Math.PI * 2);
      c.arc(p.x + 2.5, p.y - 1.5, 2.4, 0, Math.PI * 2);
      c.arc(p.x + 1, p.y - 3.5, 1.8, 0, Math.PI * 2);
      c.fill();
    }
    if (ball.x > x0 - 10 && ball.x < x1 + 10) {
      shadowAt(ball.x, ball.y, 4.5, 3);
      c.fillStyle = '#d4e157';
      c.beginPath();
      c.arc(ball.x, ball.y, 4.5, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.8)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(ball.x - 3, ball.y, 3.5, -0.9, 0.9);
      c.stroke();
    }
  }

  function drawBones(x0: number, x1: number) {
    const t = performance.now() / 1000;
    for (const b of bones) {
      if (b.got || b.x < x0 - 20 || b.x > x1 + 20) continue;
      const bob = Math.sin(t * 3 + b.x) * 1.2;
      shadowAt(b.x, b.y + 2, 6, 2.5);
      c.save();
      c.translate(b.x, b.y + bob);
      c.rotate(-0.4);
      iconBone(0, 0, '#f4ecd8', 1.25);
      c.strokeStyle = 'rgba(80, 60, 40, 0.5)';
      c.lineWidth = 0.8;
      c.stroke();
      c.restore();
    }
  }

  function drawFx(x0: number, x1: number) {
    for (const f of fx) {
      if (f.x < x0 - 20 || f.x > x1 + 20) continue;
      const p = clamp(f.t / f.max, 0, 1);
      const a = 1 - p;
      c.save();
      c.globalAlpha = a;
      if (f.kind === 'ring') {
        c.strokeStyle = 'rgba(255, 176, 32, 0.95)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(f.x, f.y, 4 + p * 12, (4 + p * 12) * 0.55, 0, 0, Math.PI * 2);
        c.stroke();
      } else if (f.kind === 'dust') {
        c.fillStyle = 'rgba(210, 194, 165, 0.7)';
        c.beginPath();
        c.arc(f.x, f.y, 2 + p * 3, 0, Math.PI * 2);
        c.fill();
      } else if (f.kind === 'crumb') {
        c.fillStyle = '#f0b840';
        c.fillRect(f.x - 1.5, f.y - 1.5, 3, 3);
      } else if (f.kind === 'splash') {
        c.fillStyle = '#6ec6e8';
        c.beginPath();
        c.arc(f.x, f.y, 1.8 * (1 - p * 0.4), 0, Math.PI * 2);
        c.fill();
      } else {
        c.fillStyle = '#e5487a';
        c.beginPath();
        c.arc(f.x - 2.2, f.y, 2.2, 0, Math.PI * 2);
        c.arc(f.x + 2.2, f.y, 2.2, 0, Math.PI * 2);
        c.moveTo(f.x - 4.3, f.y + 0.8);
        c.lineTo(f.x, f.y + 5.2);
        c.lineTo(f.x + 4.3, f.y + 0.8);
        c.fill();
      }
      c.restore();
    }
  }

  // The train's doors (red stripe) or the metro's (stainless, purple stripe),
  // sliding shut over the street when boarding and open again on arrival.
  function drawDoors(closed: number, ride: Ride) {
    const halfW = (cssW / 2) * closed;
    const metro = ride === 'metro';
    for (const side of [-1, 1] as const) {
      const x = side < 0 ? 0 : cssW - halfW;
      c.fillStyle = metro ? '#c3c8d0' : '#cfd4dc';
      c.fillRect(x, 0, halfW + 1, cssH);
      c.fillStyle = metro ? '#9b2d8f' : '#e5302a';
      c.fillRect(x, cssH * (metro ? 0.62 : 0.48), halfW + 1, Math.max(metro ? 8 : 12, cssH * (metro ? 0.045 : 0.08)));
      c.fillStyle = '#14203d';
      const winW = Math.min(metro ? 64 : 84, halfW * 0.55);
      if (winW > 12) {
        const wx = side < 0 ? Math.max(8, halfW - winW - 22) : Math.min(cssW - winW - 8, x + 22);
        c.beginPath();
        c.roundRect(wx, cssH * (metro ? 0.12 : 0.16), winW, cssH * (metro ? 0.4 : 0.28), metro ? 6 : 10);
        c.fill();
      }
      c.fillStyle = metro ? '#1d1f26' : '#2a2f3d';
      c.fillRect(side < 0 ? halfW - 6 : x, 0, 6, cssH);
    }
  }
  // Going down the metro stairs: the steps rise over the view from the bottom
  // (cover 0..1), scrolling as if walking down them.
  function drawStairCover(cover: number, scroll: number) {
    const h = cssH * cover;
    if (h <= 0) return;
    const top = cssH - h;
    const g = c.createLinearGradient(0, top, 0, cssH);
    g.addColorStop(0, '#5b5e68');
    g.addColorStop(1, '#16171c');
    c.fillStyle = g;
    c.fillRect(0, top, cssW, h);
    const step = Math.max(16, cssH / 14);
    c.fillStyle = 'rgba(205, 210, 218, 0.5)';
    for (let y = top + (((scroll * step * 4) % step) + step) % step; y < cssH; y += step) c.fillRect(0, y, cssW, 2);
    c.fillStyle = '#e6c23a';
    c.fillRect(0, top, cssW, 3);
  }
  function drawRidePill(text: string) {
    text = tr(text);
    c.font = `800 12px ${FONT}`;
    const w = Math.min(cssW - 24, c.measureText(text).width + 40);
    c.fillStyle = 'rgba(20, 27, 44, 0.92)';
    c.beginPath();
    c.roundRect(cssW / 2 - w / 2, cssH / 2 - 20, w, 40, 20);
    c.fill();
    c.fillStyle = '#f4f1ea';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, cssW / 2, cssH / 2 + 0.5, w - 24);
  }
  function drawTransitDoors() {
    if (!boarding && arriving <= 0) return;
    const ride: Ride = boarding ? boarding.ride : arrivedBy;
    c.save();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ride === 'train') {
      const raw = boarding ? clamp(boarding.t / BOARD_S.train, 0, 1) : clamp(arriving / ARRIVE_S.train, 0, 1);
      const closed = 1 - Math.pow(1 - raw, 2);
      drawDoors(closed, 'train');
      if (boarding && closed > 0.35) drawRidePill('BOARDING R1 · HEADING TO 3D SEAFRONT…');
    } else if (boarding) {
      // Down the stairs (0..0.7 s), then the metro's doors close (0.7..1.2 s).
      const down = clamp(boarding.t / 0.7, 0, 1);
      drawStairCover(1 - Math.pow(1 - down, 2), boarding.t);
      const closed = 1 - Math.pow(1 - clamp((boarding.t - 0.7) / 0.45, 0, 1), 2);
      if (closed > 0) drawDoors(closed, 'metro');
      if (down > 0.5) drawRidePill(closed > 0.35 ? 'METRO L2 · HEADING TO 3D SEAFRONT…' : 'DOWN TO THE METRO…');
    } else {
      // Arriving: the doors open (1.1..0.6 s left), then up the stairs into daylight.
      const closed = 1 - Math.pow(1 - clamp((arriving - 0.6) / 0.5, 0, 1), 2);
      const up = clamp(arriving / 0.6, 0, 1);
      drawStairCover(up * up, -arriving);
      if (closed > 0) drawDoors(closed, 'metro');
    }
    c.restore();
  }

  function drawRetroDisplays(x0: number, x1: number) {
    const t = retroClock;
    c.save();
    c.imageSmoothingEnabled = false;
    const snap2 = (v: number) => Math.round(v / 2) * 2;
    let corDrawn = false;
    for (const l of world.stops) {
      if (l.type !== 'shop' || l.x + l.w < x0 - 20 || l.x > x1 + 20) continue;
      const id = l.stop.id;
      const w1x = l.x + 18, w2x = l.x + l.w / 2 + 16, wy = 90, ww = l.w / 2 - 34, wh = 24;
      if (id === 'eat-prey-nap') {
        const ms = eatSim.getMouseState();
        const pal = CAT_PALETTES[ms.palette];
        c.fillStyle = pal.bg;
        c.fillRect(w1x, wy, ww, wh);
        c.fillStyle = pal.mound;
        for (const [mx, my] of [[0.2, 0.72], [0.8, 0.3], [0.52, 0.22]]) {
          c.fillRect(snap2(w1x + mx * (ww - 8)), snap2(wy + my * (wh - 4)), 6, 4);
        }
        if (ms.visible) {
          c.fillStyle = pal.mouse;
          c.fillRect(snap2(w1x + 4 + ms.u * (ww - 10)), snap2(wy + 3 + ms.v * (wh - 8)), 6, 4);
        }
        c.fillStyle = pal.bg;
        c.fillRect(w2x, wy, ww, wh);
        c.fillStyle = pal.mouse;
        c.fillRect(w2x + 8, wy + 6, 10, 8);
        c.fillRect(w2x + 8, wy + 16, 10, 4);
        c.fillStyle = '#d9403a';
        for (let k = 0; k < Math.min(4, ms.catches + 1); k++) c.fillRect(w2x + 24 + k * 8, wy + 10, 4, 4);

        // 16-bit calico Tofu waiting on the pavement, eyes locked on the screen & hopping up.
        const tx = snap2(l.x + 56 + streetTofu.offX);
        const hopY = Math.round(streetTofu.hop * 0.4);
        shadowAt(tx, FACADE + 5, 7, 3);
        const ty = FACADE + 4 - hopY;
        const wag = Math.sin(t * 7) * 3;
        c.fillStyle = '#f6efe2';
        c.fillRect(tx - 6, ty - 6, 12, 8);
        c.fillStyle = '#d97236';
        c.fillRect(tx - 5, ty - 5, 4, 4);
        c.fillRect(tx - 6, ty - 8, 3, 3);
        c.fillStyle = '#1b1d24';
        c.fillRect(tx + 1, ty - 6, 4, 3);
        c.fillRect(tx + 3, ty - 8, 3, 3);
        c.fillStyle = '#b8e04c';
        c.fillRect(tx - 3, ty - 4, 2, 2);
        c.fillRect(tx + 1, ty - 4, 2, 2);
        c.fillStyle = '#d97236';
        c.fillRect(tx - 1, ty + 2, 2, 4);
        c.fillStyle = '#1b1d24';
        c.fillRect(snap2(tx - 1 + wag * 0.6), ty + 5, 2, 3);
      } else if (id === 'dopepod') {
        const st = podSim.getState();
        c.fillStyle = '#0f162b';
        c.fillRect(w1x, wy, ww, wh);
        c.fillStyle = st.accent;
        c.fillRect(w1x + 4, wy + 4, 16, 16);
        c.fillStyle = '#14203d';
        for (let b = 0; b < 4; b++) {
          const bh = 4 + Math.round(Math.abs(Math.sin(t * (st.playing ? 7 : 2) + b * 1.1)) * 10);
          c.fillRect(w1x + 6 + b * 3, wy + 20 - bh, 2, bh);
        }
        c.fillStyle = '#f4f1ea';
        c.fillRect(w1x + 24, wy + 6, 30, 3);
        c.fillStyle = st.accent;
        c.fillRect(w1x + 24, wy + 13, 6 + Math.round(st.progress * 24), 3);

        c.fillStyle = '#0f162b';
        c.fillRect(w2x, wy, ww, wh);
        for (let r = 0; r < 3; r++) {
          c.fillStyle = r === (st.episodeIdx % 3) ? st.accent : '#2a3860';
          c.fillRect(w2x + 4, wy + 4 + r * 6, ww - 8, 4);
        }
      } else if (id === 'coriolis') {
        if (!corDrawn) {
          coriolis.renderToCanvas(cCorCtx, 1, 0);
          corDrawn = true;
        }
        c.fillStyle = '#07090e';
        c.fillRect(w1x, wy, ww, wh);
        c.drawImage(cCor, 0, 0, 128, 128, w1x + Math.floor((ww - 24) / 2), wy, 24, 24);
        c.fillStyle = '#07090e';
        c.fillRect(w2x, wy, ww, wh);
        for (let k = 0; k < 6; k++) {
          const h = 4 + Math.round(Math.abs(Math.sin(t * 4 + k)) * 16);
          c.fillStyle = k % 2 ? '#5eea8c' : '#1fc9b7';
          c.fillRect(w2x + 6 + k * 8, wy + wh - 2 - h, 5, h);
        }
      } else if (id === 'stemma') {
        const cols = ['#e5487a', '#ffb020', '#1fc9b7', '#8bcb3c'];
        const keys = ['vox', 'drums', 'bass', 'keys'] as const;
        for (const bx of [w1x, w2x]) {
          c.fillStyle = '#0b1430';
          c.fillRect(bx, wy, ww, wh);
          for (let i = 0; i < 4; i++) {
            const on = !sound.muted[keys[i]];
            const segs = on ? 1 + Math.round(Math.abs(Math.sin(t * 5 + i * 1.4 + (bx === w2x ? 1.7 : 0))) * 4) : 1;
            c.fillStyle = on ? cols[i] : '#2c3850';
            for (let s = 0; s < segs; s++) {
              c.fillRect(bx + 6 + i * 13, wy + wh - 4 - s * 4, 9, 2);
            }
          }
        }
      } else if (id === 'leash') {
        const night = isNight();
        const midX = l.x + l.w / 2;
        const nearMirror = Math.abs(dog.x - midX) < 160;
        // Left pane: mini 3D boardwalk horizon mirror reflecting Millie, her human, and the red leash.
        c.fillStyle = night ? '#0e1b3b' : '#65aae0';
        c.fillRect(w1x, wy, ww, 10);
        c.fillStyle = night ? '#12294a' : '#2f8fb0';
        c.fillRect(w1x, wy + 10, ww, 4);
        c.fillStyle = '#c29864';
        c.fillRect(w1x, wy + 14, ww, wh - 14);
        c.fillStyle = 'rgba(85, 58, 34, 0.45)';
        for (let bx = 6; bx < ww; bx += 10) c.fillRect(w1x + bx, wy + 14, 1, wh - 14);
        c.fillStyle = night ? '#eef2ff' : '#ffe88a';
        c.fillRect(w1x + (night ? 10 : ww - 14), wy + 2, 4, 4);

        const rxDog = nearMirror
          ? clamp((dog.x - midX) / 140, -1, 1)
          : Math.sin(t * 1.4) * 0.6;
        const rxHum = nearMirror
          ? clamp((human.x - midX) / 140, -1, 1)
          : rxDog - 0.35;
        const depth = nearMirror ? clamp((dog.y - WALK_TOP) / 90, 0, 1) : 0.45;
        const dyM = wy + 14 + Math.round(depth * 6);
        const dxM = snap2(w1x + ww / 2 + rxDog * (ww * 0.38));
        const hxM = snap2(w1x + ww / 2 + rxHum * (ww * 0.38));

        c.fillStyle = '#d9403a';
        const lx0 = Math.min(hxM, dxM), lw = Math.max(2, Math.abs(dxM - hxM));
        c.fillRect(lx0, dyM + 2, lw, 2);
        c.fillStyle = '#b85c70';
        c.fillRect(hxM - 2, dyM - 4, 4, 8);
        c.fillStyle = '#18181b';
        c.fillRect(dxM - 2, dyM + 1, 5, 3);
        c.fillStyle = '#d9403a';
        c.fillRect(dxM + 1, dyM + 1, 2, 2);
        if (nearMirror && fx.some((f) => f.kind === 'ring' && Math.hypot(f.x - dog.x, f.y - dog.y) < 36)) {
          c.fillStyle = '#ffb020';
          c.fillRect(dxM - 4, dyM - 4, 9, 2);
        }

        // Right pane: 3D boardwalk compass & live reflection telemetry
        c.fillStyle = '#0b1430';
        c.fillRect(w2x, wy, ww, wh);
        c.fillStyle = nearMirror ? '#5eea8c' : '#ffb020';
        c.fillRect(w2x + 4, wy + 4, 14, 4);
        c.fillStyle = '#1fc9b7';
        c.fillRect(w2x + 22, wy + 5, Math.max(6, Math.round(((Math.sin(t * 2.2) + 1) * 0.5) * (ww - 28))), 2);
        c.fillStyle = '#f4f1ea';
        const compX = snap2(w2x + ww / 2 + Math.cos(dog.heading) * 14);
        const compY = snap2(wy + 16 + Math.sin(dog.heading) * 4);
        c.fillRect(compX - 2, compY - 2, 4, 4);
        c.fillStyle = 'rgba(255, 255, 255, 0.14)';
        c.fillRect(w1x + 4, wy + 2, 4, wh - 4);
        c.fillRect(w2x + 4, wy + 2, 4, wh - 4);
      } else if (id === 'about') {
        // Warm neighborhood café interior: pendant lamps, counter, steaming espresso cups, and pastry case.
        for (const [bi, bx] of [w1x, w2x].entries()) {
          c.fillStyle = '#241c1a';
          c.fillRect(bx, wy, ww, wh);
          c.fillStyle = '#3d2c24';
          c.fillRect(bx, wy + 15, ww, wh - 15);
          // Warm pendant lamp glow
          c.fillStyle = 'rgba(255, 206, 110, 0.22)';
          c.fillRect(bx + 8, wy + 4, ww - 16, 12);
          c.fillStyle = '#ffd27a';
          c.fillRect(bx + Math.floor(ww / 2) - 4, wy + 2, 8, 3);
          if (bi === 0) {
            // Two espresso cups with animated rising steam
            for (const cx of [bx + 12, bx + 32]) {
              c.fillStyle = '#f4f1ea';
              c.fillRect(cx, wy + 11, 7, 5);
              c.fillStyle = '#6b3e26';
              c.fillRect(cx + 1, wy + 11, 5, 2);
              const s = Math.floor(t * 4 + cx) % 3;
              c.fillStyle = 'rgba(255, 248, 232, 0.55)';
              c.fillRect(cx + 2 + (s === 1 ? 1 : 0), wy + 7 - s, 2, 3);
            }
          } else {
            // Pastry tray and chalkboard menu
            c.fillStyle = '#8bcb3c';
            c.fillRect(bx + 5, wy + 5, 16, 8);
            c.fillStyle = '#f4f1ea';
            c.fillRect(bx + 7, wy + 7, 10, 2);
            c.fillRect(bx + 7, wy + 10, 7, 2);
            for (const px of [bx + 26, bx + 36, bx + 46]) {
              c.fillStyle = '#e09a48';
              c.fillRect(px, wy + 12, 6, 4);
            }
          }
        }
      } else if (id === 'how') {
        // Engineering studio: live git worktree graph on the left, CI checkmarks terminal on the right.
        c.fillStyle = '#0c1324';
        c.fillRect(w1x, wy, ww, wh);
        c.fillRect(w2x, wy, ww, wh);
        // Left window: trunk line + branching worktrees with pulsing active nodes.
        c.fillStyle = '#3d73c7';
        c.fillRect(w1x + 6, wy + 12, ww - 12, 2);
        c.fillStyle = '#1fc9b7';
        c.fillRect(w1x + 14, wy + 6, 22, 2);
        c.fillRect(w1x + 14, wy + 6, 2, 6);
        c.fillRect(w1x + 34, wy + 6, 2, 6);
        c.fillStyle = '#ffb020';
        c.fillRect(w1x + 22, wy + 17, 24, 2);
        c.fillRect(w1x + 22, wy + 13, 2, 5);
        c.fillRect(w1x + 44, wy + 13, 2, 5);
        const pulse = Math.floor(t * 3) % 3;
        for (const [ni, [nx, ny, col]] of ([[14, 11, '#5eea8c'], [25, 5, '#1fc9b7'], [34, 16, '#ffb020']] as const).entries()) {
          c.fillStyle = ni === pulse ? '#f4f1ea' : col;
          c.fillRect(w1x + nx, wy + ny, 4, 4);
        }
        // Right window: CI check rows lighting up green.
        const step = Math.floor(t * 2) % 4;
        for (let row = 0; row < 3; row++) {
          const ry = wy + 4 + row * 6;
          c.fillStyle = row <= step ? '#5eea8c' : '#3a4a75';
          c.fillRect(w2x + 5, ry, 4, 4);
          c.fillStyle = '#b7c2df';
          c.fillRect(w2x + 12, ry + 1, ww - 20 - (row === 1 ? 6 : 0), 2);
        }
      } else {
        // Blog newsstand: stacked masthead & articles with blinking cursor.
        for (const [bi, bx] of [w1x, w2x].entries()) {
          c.fillStyle = '#161b2e';
          c.fillRect(bx, wy, ww, wh);
          c.fillStyle = '#f4f1ea';
          c.fillRect(bx + 4, wy + 3, ww - 8, wh - 6);
          c.fillStyle = '#e5487a';
          c.fillRect(bx + 6, wy + 5, ww - 12, 4);
          c.fillStyle = '#2a3554';
          c.fillRect(bx + 6, wy + 11, ww - 16, 2);
          c.fillRect(bx + 6, wy + 15, ww - 22 + (bi * 4), 2);
          if (Math.floor(t * 2.5 + bi) % 2 === 0) {
            c.fillStyle = '#e5487a';
            c.fillRect(bx + ww - 14, wy + 15, 3, 4);
          }
        }
      }
    }
    c.restore();
  }

  function renderRetroDrawer() {
    if (!retroOpen || !rbCtx) return;
    rbCtx.imageSmoothingEnabled = false;
    if (retroOpen === 'eat-prey-nap') {
      eatSim.draw();
      rbCtx.drawImage(eatSim.canvas, 0, 0);
      const stat = rbCtrl?.querySelector<HTMLElement>('[data-rb-stat]');
      if (stat) {
        const ms = eatSim.getMouseState();
        const txt = tr(`Catches: ${ms.catches} · Tap screen to pounce`);
        if (stat.textContent !== txt) stat.textContent = txt;
      }
    } else if (retroOpen === 'dopepod') {
      podSim.draw();
      rbCtx.drawImage(podSim.canvas, 0, 0);
    } else if (retroOpen === 'coriolis') {
      coriolis.renderToCanvas(cCorCtx, 1, 0);
      rbCtx.drawImage(cCor, 0, 0);
    } else {
      rbCtx.fillStyle = '#0b1430';
      rbCtx.fillRect(0, 0, 160, 100);
      rbCtx.fillStyle = '#182447';
      rbCtx.fillRect(0, 0, 160, 18);
      rbCtx.fillStyle = '#1fc9b7';
      rbCtx.fillRect(0, 16, 160, 2);
      rbCtx.fillStyle = '#f4f1ea';
      rbCtx.font = '700 9px ui-monospace, monospace';
      rbCtx.fillText(tr(wantSound ? 'STEMMA 8-BIT DECK' : 'STEMMA · SOUND OFF'), 6, 11);
      const cols = ['#e5487a', '#ffb020', '#1fc9b7', '#8bcb3c'];
      const names = ['VOX', 'DRM', 'BAS', 'KEY'];
      for (let i = 0; i < 4; i++) {
        const y = 23 + i * 19;
        const stem = STREET_STEMS[i];
        const on = !sound.muted[stem];
        const lv = sound.stemLevel(stem);
        rbCtx.fillStyle = on ? cols[i] : '#3a4a75';
        rbCtx.fillText(names[i], 6, y + 10);
        const lit = Math.round(lv * 16);
        for (let s = 0; s < 16; s++) {
          const active = on && (wantSound ? s < lit || (lv > 0.05 && (s + Math.floor(retroClock * 10 + i * 3)) % 4 === 0) : false);
          rbCtx.fillStyle = active ? cols[i] : on ? '#1c2a4d' : '#121a30';
          rbCtx.fillRect(34 + s * 7, y + 3, 5, 10);
        }
      }
    }
  }

  function draw() {
    if (!cssW) return;
    const night = isNight();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas!.width, canvas!.height);
    if (offY > 0) {
      // Letterbox: rooftops above the street and below the far side.
      c.fillStyle = '#b8a888';
      c.fillRect(0, 0, canvas!.width, Math.ceil(offY * dpr));
      c.fillStyle = '#a87561';
      c.fillRect(0, Math.floor((offY + WH * scale) * dpr), canvas!.width, Math.ceil(offY * dpr) + 2);
    }
    const sx = !reduced && shakeT > 0 ? (Math.random() - 0.5) * shakeT * 14 : 0;
    const sy = !reduced && shakeT > 0 ? (Math.random() - 0.5) * shakeT * 10 : 0;
    c.drawImage(bg, camX * bgScale, 0, viewW * bgScale, WH * bgScale, Math.round(sx * dpr), Math.round((offY + sy) * dpr), canvas!.width, Math.round(WH * scale * dpr));
    c.setTransform(dpr * scale, 0, 0, dpr * scale, (-camX * scale + sx) * dpr, (offY + sy) * dpr);
    const x0 = camX, x1 = camX + viewW;
    drawRetroDisplays(x0, x1);

    c.fillStyle = 'rgba(214, 178, 60, 0.35)';
    for (const s of stains) {
      if (s.x < x0 - 10 || s.x > x1 + 10) continue;
      c.beginPath();
      c.ellipse(s.x, s.y, s.r, s.r * 0.6, 0, 0, Math.PI * 2);
      c.fill();
    }
    if (near && playing && (near.type === 'shop' || near.type === 'station')) {
      c.fillStyle = 'rgba(255, 176, 32, 0.9)';
      c.fillRect(doorX(near) - 11, 88, 22, FACADE - 88);
      c.fillStyle = 'rgba(255, 176, 32, 0.5)';
      c.fillRect(doorX(near) - 18, FACADE, 36, 9);
    } else if (near && playing && near.type === 'metro') {
      c.fillStyle = 'rgba(255, 176, 32, 0.9)';
      c.fillRect(near.x - 8, near.y, 8, near.h);
      c.fillStyle = 'rgba(255, 176, 32, 0.4)';
      c.fillRect(near.x - 22, near.y - 2, 14, near.h + 4);
    }

    drawFx(x0, x1);
    drawBones(x0, x1);
    drawParkThings(x0, x1);
    for (const v of vehicles) if (v.x > x0 - 60 && v.x < x1 + 60) drawVehicle(v, night);
    for (const g of pigeons) if (!g.flying) drawPigeon(g);
    for (const p of peds) {
      if (p.x < x0 - 60 || p.x > x1 + 60) continue;
      if (p.pet) {
        c.strokeStyle = '#3a4a75';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.pet.x, p.pet.y);
        c.stroke();
        drawDogBody(p.pet.x, p.pet.y, p.pet.heading, 7, p.pet.color, performance.now() / 70, p.pause <= 0, false, '#1fc9b7');
      }
      drawPerson(p.x, p.y, p.dir === 1 ? 0 : Math.PI, PED_R, p.coat, p.hair, performance.now() / 110 + p.x, p.pause <= 0, p.prop, night);
    }
    if (!offLeash) drawRope();
    drawPerson(human.x, human.y, human.heading, HUMAN_R, '#1fc9b7', '#5b3a29', human.step, human.walking, 'phone', night, human.bagging);
    if (human.stumble > 0) {
      // Orbiting dizzy stars above the human after a pole fling.
      c.save();
      c.globalAlpha = Math.min(1, human.stumble * 1.8);
      for (let k = 0; k < 3; k++) {
        const a = retroClock * 7 + (k * TAU) / 3;
        const dx = Math.cos(a) * 11;
        const dy = Math.sin(a) * 4.5 - 15;
        c.fillStyle = '#ffd24a';
        c.beginPath();
        c.arc(human.x + dx, human.y + dy, 2.2, 0, TAU);
        c.fill();
      }
      c.restore();
    }
    drawDogBody(dog.x, dog.y, dog.heading, DOG_R, '#1b1b1f', dog.step, dog.moving, dog.peeing > 0, '#ffb020', dog.idle, dog.dig);
    if (dog.dig || dog.squat > 0) {
      // Scuff marks behind her paws while she digs in or squats.
      c.strokeStyle = 'rgba(90, 70, 50, 0.45)';
      c.lineWidth = 1.2;
      const bx = dog.x - Math.cos(dog.heading) * DOG_R * 1.4, by = dog.y - Math.sin(dog.heading) * DOG_R * 1.4;
      for (const o of [-4, 0, 4]) {
        c.beginPath();
        c.moveTo(bx + Math.sin(dog.heading) * o, by - Math.cos(dog.heading) * o);
        c.lineTo(bx + Math.sin(dog.heading) * o - Math.cos(dog.heading) * 5, by - Math.cos(dog.heading) * o - Math.sin(dog.heading) * 5);
        c.stroke();
      }
    }
    if (dog.peeing > 0) {
      c.fillStyle = 'rgba(240, 200, 60, 0.8)';
      c.beginPath();
      c.arc(dog.x - Math.cos(dog.heading) * 6 + Math.sin(dog.heading) * 10, dog.y - Math.sin(dog.heading) * 6 - Math.cos(dog.heading) * 10 + 2, 1.6, 0, Math.PI * 2);
      c.fill();
    }
    const m = world.metro;
    if (m && boarding?.ride === 'metro') {
      // Walking down: the deeper they go, the darker they get.
      const g = c.createLinearGradient(m.x, 0, m.x + m.w, 0);
      g.addColorStop(0, 'rgba(22, 23, 28, 0)');
      g.addColorStop(1, 'rgba(22, 23, 28, 0.85)');
      c.fillStyle = g;
      c.fillRect(m.x, m.y - 14, m.w, m.h + 22);
    }
    // Occasional passing R1 commuter train gliding behind Estació's roof pediment.
    for (const lot of world.stops) {
      if (lot.type !== 'station') continue;
      if (lot.x + lot.w < x0 - 20 || lot.x > x1 + 20) continue;
      const cycle = retroClock % 14;
      if (cycle < 4.5) {
        const cx = lot.x + lot.w / 2;
        const tLen = 190;
        const tx = lot.x - tLen + (cycle / 4.5) * (lot.w + tLen + 16);
        c.save();
        c.beginPath();
        c.rect(lot.x + 8, 2, cx - 48 - (lot.x + 8), 12);
        c.rect(cx + 48, 2, lot.x + lot.w - 8 - (cx + 48), 12);
        c.clip();
        c.fillStyle = '#eaedf2';
        c.fillRect(tx, 2.5, tLen, 11.5);
        c.fillStyle = '#e5302a';
        c.fillRect(tx, 10, tLen, 3.8);
        c.fillStyle = '#2a2f3d';
        for (let wx = tx + 10; wx < tx + tLen - 16; wx += 20) c.fillRect(wx, 4.2, 12, 4.6);
        c.fillStyle = '#ffe9a8';
        c.fillRect(tx + tLen - 4, 8.5, 4, 2.5);
        c.restore();
      }
    }
    drawTops(c, world, x0, x1, night);
    if (m && m.x + m.w > x0 - 40 && m.x - 40 < x1) drawMetroTop(c, m);
    for (const g of pigeons) if (g.flying && g.y > -20) drawPigeon(g);

    if (night) {
      c.fillStyle = 'rgba(11, 20, 48, 0.5)';
      c.fillRect(x0, -offY / scale - 1, viewW, WH + (2 * offY) / scale + 2);
      drawNightLights(c, world, x0, x1);
      c.globalCompositeOperation = 'lighter';
      for (const v of vehicles) {
        const reach = v.kind === 'car' ? 40 : 22, size = v.kind === 'car' ? 40 : 20;
        const g = c.createRadialGradient(v.x + v.dir * reach, v.y, 2, v.x + v.dir * reach, v.y, size);
        g.addColorStop(0, 'rgba(255, 240, 190, 0.35)');
        g.addColorStop(1, 'rgba(255, 240, 190, 0)');
        c.fillStyle = g;
        c.fillRect(v.x + v.dir * reach - size, v.y - size, size * 2, size * 2);
        // Tail lights: one on a bike, a pair on a car.
        const tx = v.x - v.dir * (v.kind === 'car' ? 26 : 15);
        for (const ty of v.kind === 'car' ? [v.y - 7.5, v.y + 7.5] : [v.y]) {
          const r = c.createRadialGradient(tx, ty, 1, tx, ty, v.kind === 'car' ? 8 : 9);
          r.addColorStop(0, 'rgba(255, 60, 50, 0.55)');
          r.addColorStop(1, 'rgba(255, 60, 50, 0)');
          c.fillStyle = r;
          c.fillRect(tx - 9, ty - 9, 18, 18);
        }
      }
      c.globalCompositeOperation = 'source-over';
    } else {
      // Subtle drifting daytime cloud shadows across the sunlit street.
      c.fillStyle = 'rgba(20, 32, 61, 0.036)';
      const span = world.width + 420;
      for (let i = 0; i < 3; i++) {
        const cx = ((retroClock * (9 + i * 2.5) + i * 760) % span) - 210;
        if (cx + 220 < x0 || cx - 220 > x1) continue;
        const cy = 175 + i * 78;
        c.beginPath();
        c.ellipse(cx, cy, 170 + i * 24, 52 + i * 10, -0.08, 0, Math.PI * 2);
        c.fill();
      }
    }
    for (const b of bubbles) drawBubble(b);
    drawHud();
    drawTransitDoors();
    renderRetroDrawer();
  }

  // ---- Loop and events ---------------------------------------------------------------
  let last = 0, raf = 0, onScreen = true;
  const still = () => reduced && !playing;
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (!still()) update(dt);
    draw();
    raf = onScreen && !still() && document.visibilityState === 'visible' ? requestAnimationFrame(frame) : 0;
  }
  function start() {
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  function takeLeash() {
    if (!playing) { playing = true; sayCaption(); start(); }
    if (wantSound && !sound.on) sound.enable();
  }
  function setSound(on: boolean) {
    wantSound = on;
    try { localStorage.setItem('street-sound', on ? 'on' : 'off'); } catch { /* storage blocked */ }
    if (on) sound.enable();
    else {
      sound.disable();
      podcast.stop();
    }
    if (soundBtn) {
      soundBtn.setAttribute('aria-pressed', String(on));
      soundBtn.textContent = on ? (soundBtn.dataset.labelOn ?? 'Sound on') : (soundBtn.dataset.labelOff ?? 'Sound off');
    }
  }
  // Two fullscreen modes: "window" fills the browser window (works everywhere),
  // "screen" asks for real fullscreen and falls back to filling the window. A
  // page change (the train to 3D) drops real fullscreen, so the mode rides along
  // in the URL (?fs=) and is restored on arrival.
  type FsMode = 'off' | 'window' | 'screen';
  const fsButtons = Array.from(fig.querySelectorAll<HTMLButtonElement>('[data-fs]'));
  const canRealFs = !!fig.requestFullscreen && document.fullscreenEnabled !== false;
  if (!canRealFs) fsButtons.filter((b) => b.dataset.fs === 'screen').forEach((b) => { b.hidden = true; });
  let fsMode: FsMode = 'off';
  const isFull = () => fsMode !== 'off';
  const syncFs = () => {
    for (const b of fsButtons) b.setAttribute('aria-pressed', String(b.dataset.fs === fsMode));
  };
  let untrackViewport: (() => void) | null = null;
  function immersive(on: boolean) {
    fig.classList.toggle('immersive', on);
    if (on && !untrackViewport) untrackViewport = trackVisibleViewport(fig);
    else if (!on && untrackViewport) { untrackViewport(); untrackViewport = null; }
    document.documentElement.style.overflow = on ? 'hidden' : '';
  }
  function setFsMode(mode: FsMode) {
    if (mode === fsMode) return;
    fsMode = mode;
    if (mode === 'off') {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      immersive(false);
    } else if (mode === 'window') {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      immersive(true);
    } else {
      // Fill the window until (and unless) the browser grants real fullscreen;
      // some browsers and embedded views refuse or ignore the request silently.
      immersive(true);
      fig.requestFullscreen?.().catch(() => { if (fsMode === 'screen') { fsMode = 'window'; syncFs(); } });
    }
    if (mode !== 'off') { takeLeash(); fig.focus({ preventScroll: true }); }
    syncFs();
  }
  function toggleFullscreen() {
    setFsMode(isFull() ? 'off' : canRealFs ? 'screen' : 'window');
  }
  fsButtons.forEach((b) => b.addEventListener('click', () => {
    const m = b.dataset.fs as FsMode;
    setFsMode(fsMode === m ? 'off' : m);
  }));
  // Leaving real fullscreen with the browser's own Escape or gesture: back to the page.
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && fsMode === 'screen') setFsMode('off'); });
  // After the train: fill the window at once, and go real fullscreen on the
  // first key or tap (browsers only allow it in response to one).
  function restoreFs(mode: string | null) {
    if (mode !== 'window' && mode !== 'screen') return;
    setFsMode('window');
    if (mode !== 'screen' || !canRealFs) return;
    const upgrade = (e: Event) => {
      if (e instanceof KeyboardEvent && e.code === 'Escape') return;
      fig.removeEventListener('keydown', upgrade, true);
      fig.removeEventListener('pointerdown', upgrade, true);
      if (fsMode === 'window') setFsMode('screen');
    };
    fig.addEventListener('keydown', upgrade, true);
    fig.addEventListener('pointerdown', upgrade, true);
  }

  if (soundBtn) {
    soundBtn.setAttribute('aria-pressed', String(wantSound));
    soundBtn.textContent = wantSound ? (soundBtn.dataset.labelOn ?? 'Sound on') : (soundBtn.dataset.labelOff ?? 'Sound off');
    soundBtn.addEventListener('click', () => setSound(!wantSound));
  }
  fig.querySelector<HTMLButtonElement>('[data-restart]')?.addEventListener('click', () => { takeLeash(); restart(); });
  function goIn() {
    if (!near || boarding) return;
    podcast.stop();
    const a = links.get(near.stop.id);
    if (near.stop.id === 'station' || near.stop.id === 'metro') {
      const url = new URL(a?.getAttribute('href') || near.stop.href, location.origin);
      if (wantSound) url.searchParams.set('sound', '1');
      if (fsMode !== 'off') url.searchParams.set('fs', fsMode);
      if (!reduced && !streetTest) {
        const href = url.pathname + url.search + url.hash;
        if (!document.head.querySelector(`link[rel="prefetch"][href="${url.pathname}"]`)) {
          const link = document.createElement('link');
          link.rel = 'prefetch';
          link.as = 'document';
          link.href = url.pathname;
          document.head.appendChild(link);
        }
        sound.stationChime();
        boarding = { href, t: 0, sent: false, ride: near.stop.id === 'metro' ? 'metro' : 'train' };
        return;
      }
      location.href = url.pathname + url.search + url.hash;
      return;
    }
    a?.click();
  }

  // The real game's default bindings (autoload/game.gd, the default layout).
  const HOLD = new Set(['ShiftLeft', 'ShiftRight', 'BracketRight', 'Space', 'Enter', 'NumpadEnter', 'KeyF', 'End']);
  fig.addEventListener('keydown', (e) => {
    const inDrawer = !!retroOpen && !!rbEl?.contains(e.target as Node);
    if (e.target !== fig && !inDrawer) return;
    const code = e.code;
    if (code === 'Escape') {
      if (retroOpen) { closeRetroBooth(); return; }
      if (fig.classList.contains('immersive')) { toggleFullscreen(); return; }
      fig.blur();
      return;
    }
    if (!e.repeat && code === 'KeyX') {
      if (retroOpen) { closeRetroBooth(); return; }
      if (near && isRetroId(near.stop.id)) { takeLeash(); openRetroBooth(near.stop.id); return; }
    }
    if (retroOpen) {
      // Tab reaches the drawer's controls; dopepod's own buttons and links keep Enter and Space.
      if (code === 'Tab') return;
      if (retroOpen === 'dopepod' && inDrawer && ['Enter', 'NumpadEnter', 'Space'].includes(code)) return;
      e.preventDefault();
      if (retroOpen === 'coriolis') {
        const ck: Record<string, SimKey> = {
          ArrowUp: 'Up', KeyW: 'Up', ArrowDown: 'Down', KeyS: 'Down',
          ArrowLeft: 'Left', KeyA: 'Left', ArrowRight: 'Right', KeyD: 'Right',
          Enter: 'Select', NumpadEnter: 'Select', Backspace: 'Back',
        };
        const nowMs = performance.now();
        if (!e.repeat && code === 'KeyM') { coriolis.command('Menu', nowMs); return; }
        if (!e.repeat && code === 'KeyS') { coriolis.command('Settings', nowMs); return; }
        if (!e.repeat && code === 'KeyC') { coriolis.command('Overlay', nowMs); return; }
        if (!e.repeat && code === 'KeyR') { coriolis.rotate(nowMs); return; }
        if (!e.repeat && code === 'Space') { coriolis.command('Next', nowMs); return; }
        if (ck[code]) {
          coriolis.setHeld(ck[code], true);
          coriolis.key(ck[code], nowMs);
        }
      } else if (!e.repeat && retroOpen === 'eat-prey-nap') {
        if (code === 'KeyP' || code === 'KeyC') { eatSim.cyclePalette(); sound.pickup(); syncRetroControls(); }
        else if (code === 'KeyS') { eatSim.cycleSize(); sound.pickup(); syncRetroControls(); }
        else if (code === 'KeyW') { eatSim.toggleWatchOnly(); sound.hey(); syncRetroControls(); }
        else if (code === 'Space' || code === 'Enter') {
          const ms = eatSim.getMouseState();
          if (eatSim.pawAt(ms.u, ms.v) === 'catch') sound.pickup();
          syncRetroControls();
        }
      } else if (!e.repeat && retroOpen === 'stemma' && code.startsWith('Digit')) {
        const idx = Number(code.slice(5)) - 1;
        if (idx >= 0 && idx < STREET_STEMS.length) {
          if (!wantSound) setSound(true);
          sound.toggleStem(STREET_STEMS[idx]);
          sound.hey();
          syncRetroControls();
        }
      } else if (!e.repeat && retroOpen === 'dopepod' && code === 'Space') {
        togglePod();
      } else if (!e.repeat && retroOpen === 'dopepod' && (code === 'ArrowRight' || code === 'ArrowLeft')) {
        if (code === 'ArrowRight') podcast.next(); else podcast.prev();
      } else if (retroOpen === 'dopepod' && (code === 'ArrowUp' || code === 'ArrowDown')) {
        podcast.seek(podcast.time + (code === 'ArrowUp' ? 15 : -15));
      }
      return;
    }
    if (code === 'Tab') {
      if (e.shiftKey || !playing) return; // let Shift+Tab (and Tab before playing) move focus as usual
      e.preventDefault();
      goalsOpen = !goalsOpen;
      return;
    }
    if ((code === 'Enter' || code === 'NumpadEnter') && near) {
      e.preventDefault();
      goIn();
      return;
    }
    if (code in MOVE || HOLD.has(code)) {
      e.preventDefault();
      takeLeash();
      held.add(code);
      return;
    }
    if (e.repeat) return;
    if (code === 'KeyE' || code === 'ControlLeft' || code === 'ControlRight') { takeLeash(); doBark(); }
    else if (code === 'KeyQ' || code === 'Delete') { takeLeash(); doPee(); }
    else if (code === 'KeyG' || code === 'PageDown') { takeLeash(); doPickup(); }
    else if (code === 'KeyR' && playing) restart();
  });
  fig.addEventListener('keyup', (e) => {
    held.delete(e.code);
    if (retroOpen === 'coriolis') {
      const ck: Record<string, SimKey> = {
        ArrowUp: 'Up', KeyW: 'Up', ArrowDown: 'Down', KeyS: 'Down',
        ArrowLeft: 'Left', KeyA: 'Left', ArrowRight: 'Right', KeyD: 'Right',
        Enter: 'Select', NumpadEnter: 'Select', Backspace: 'Back',
      };
      if (ck[e.code]) coriolis.setHeld(ck[e.code], false);
    }
  });
  fig.addEventListener('blur', () => {
    held.clear();
    coriolis.clearHeld();
  });
  let steerId: number | null = null;
  // How far up a tap can send her: the shopfronts stop her at the pavement, but the park is open lawn.
  const topAt = (wx: number) => (wx > world.park.x + 12 ? 36 : WALK_TOP);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('touchstart', (e) => {
    coarse = true;
    if (!playing) return;
    const rect = canvas.getBoundingClientRect();
    const btns = buttons();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      const sx = t.clientX - rect.left, sy = t.clientY - rect.top;
      const onGoal = sx >= goalsRect.x - 10 && sx <= goalsRect.x + goalsRect.w + 10 && sy >= goalsRect.y - 10 && sy <= goalsRect.y + goalsRect.h + 10;
      const onBtn = btns.some((b) => Math.hypot(b.x - sx, b.y - sy) < b.r + 8);
      if (onGoal || onBtn || isFull()) { e.preventDefault(); break; }
    }
  }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') coarse = true;
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    fig.focus({ preventScroll: true });
    const wasPlaying = playing;
    takeLeash();
    if (wasPlaying && sx >= goalsRect.x - 10 && sx <= goalsRect.x + goalsRect.w + 10 && sy >= goalsRect.y - 10 && sy <= goalsRect.y + goalsRect.h + 10) {
      goalsOpen = !goalsOpen;
      return;
    }
    if (coarse && wasPlaying) {
      const b = buttons().find((b) => Math.hypot(b.x - sx, b.y - sy) < b.r + 8);
      if (b) {
        e.preventDefault();
        const cap = () => { try { canvas.setPointerCapture(e.pointerId); } catch {} };
        if (b.id === 'run') { touchSprint = e.pointerId; cap(); }
        else if (b.id === 'dig') { touchDig = e.pointerId; cap(); }
        else if (b.id === 'pee' && natureCalls) { touchSquat = e.pointerId; cap(); }
        else if (b.id === 'pee') doPee();
        else if (b.id === 'grab') doPickup();
        else if (b.id === 'enter') goIn();
        else if (b.id === 'try' && near && isRetroId(near.stop.id)) openRetroBooth(near.stop.id);
        else doBark();
        return;
      }
    }
    const wx = camX + sx / scale, wy = (sy - offY) / scale;
    // Shops: tap the facade. The park is open ground (the bone and the ball are in
    // it), so only its sign counts as "going in"; anywhere else there just walks.
    const onParkSign = (l: (typeof world.stops)[number]) => wx >= l.x + 14 && wx < l.x + 146 && wy >= 86 && wy < 134;
    const onMetro = (l: (typeof world.stops)[number]) => wx >= l.x - 32 && wx < l.x + l.w + 4 && wy >= 350 && wy < 404;
    const lot = world.stops.find((l) => (l.type === 'park' ? onParkSign(l) : l.type === 'metro' ? onMetro(l) : wx >= l.x && wx < l.x + l.w && wy < FACADE));
    if (lot) {
      if (wasPlaying && near === lot) { goIn(); return; }
      target = { x: doorX(lot), y: doorY(lot) };
      return;
    }
    steerId = e.pointerId;
    target = { x: wx, y: clamp(wy, topAt(wx), FAR_EDGE - 8) };
    spawnFx('ring', target.x, target.y, 0, 0, 0.45);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== steerId) return;
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    const wx = camX + sx / scale, wy = (sy - offY) / scale;
    target = { x: wx, y: clamp(wy, topAt(wx), FAR_EDGE - 8) };
  });
  const endTouch = (e: PointerEvent) => {
    if (e.pointerId === steerId) steerId = null;
    if (e.pointerId === touchSprint) touchSprint = null;
    if (e.pointerId === touchDig) touchDig = null;
    if (e.pointerId === touchSquat) touchSquat = null;
  };
  canvas.addEventListener('pointerup', endTouch);
  canvas.addEventListener('pointercancel', endTouch);

  new ResizeObserver(() => { resize(); draw(); }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) start();
  }).observe(fig);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { start(); sound.resume(); }
    else sound.pause();
  });
  const rebuild = () => { buildBg(); draw(); };
  darkMq.addEventListener('change', rebuild);
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.fonts?.ready.then(rebuild);

  resize();
  const params = new URLSearchParams(location.search);
  const via = params.get('via');
  const viaRide: Ride | null = via === 'train' || (via === 'metro' && world.metro) ? via : null;
  if (params.get('sound') === '1' && !wantSound) setSound(true);
  if (viaRide) {
    const st = world.stops.find((l) => l.stop.id === 'station');
    if (viaRide === 'metro' && world.metro) {
      // Up the stairs from the metro, heading west along the far sidewalk.
      const m = world.metro;
      dog.x = m.x - 40; dog.y = m.y + m.h / 2; dog.heading = Math.PI;
      human.x = m.x - 16; human.y = m.y + m.h / 2 + 4; human.heading = Math.PI;
      resetRope();
      camX = clamp(dog.x - viewW * 0.45, 0, Math.max(0, W - viewW));
    } else if (st) {
      dog.x = doorX(st); dog.y = 152; dog.heading = Math.PI * 0.5;
      human.x = doorX(st) - 24; human.y = 150; human.heading = 0;
      resetRope();
      camX = clamp(dog.x - viewW * 0.45, 0, Math.max(0, W - viewW));
    }
    playing = true;
    arrivedBy = viaRide;
    if (!reduced && !streetTest) arriving = ARRIVE_S[viaRide];
    const fsWanted = params.get('fs');
    const from = viaRide === 'metro' ? 'Up from the metro!' : 'Arrived from 3D Estació!';
    toast = { text: fsWanted === 'screen' && canRealFs ? 'Arrived from 3D! Press any key for fullscreen' : from, t: 3 };
    if (fsWanted === 'window' || fsWanted === 'screen') restoreFs(fsWanted);
    else fig.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    // Arriving by train continues the walk: take the keys without another click.
    fig.focus({ preventScroll: true });
    if (!streetTest) {
      params.delete('via');
      params.delete('sound');
      params.delete('fs');
      const qs = params.toString();
      history.replaceState(null, '', location.pathname + (qs ? `?${qs}` : '') + location.hash);
    }
  }
  sayCaption();
  start();

  // A frame-stepping hook for automated tests: ?streettest in the URL.
  if (new URLSearchParams(location.search).has('streettest')) {
    (window as unknown as { __street: unknown }).__street = {
      dog, human, peds, vehicles, pigeons, goals,
      get playing() { return playing; },
      get marked() { return marked; },
      get bonesGot() { return bonesGot; },
      get goalsOpen() { return goalsOpen; },
      get banner() { return bannerText(); },
      get offLeash() { return offLeash; },
      get whirl() { return whirl; },
      get spins() { return spins; },
      get flings() { return flings; },
      line,
      get pee() { return pee; },
      get natureCalls() { return natureCalls; },
      set nature(v: number) { nature = v; },
      get poops() { return poops.length; },
      ball, world,
      bones, croissant, alleyCat,
      get celebrateT() { return celebrateT; },
      completeAll() {
        playing = true;
        marked = 5;
        bonesGot = 5;
        croissant.got = true;
        for (const k of Object.keys(goals) as (keyof typeof goals)[]) goals[k] = true;
        finale();
      },
      get near() { return near?.stop.id ?? null; },
      get retroBooth() { return retroOpen; },
      openBooth(id: RetroBoothId | null) {
        if (!id) closeRetroBooth();
        else openRetroBooth(id);
      },
      eatSim,
      podSim,
      podcast,
      get view() { return { camX, scale, offY }; },
      get target() { return target; },
      buttons: () => buttons(),
      restart: () => restart(),
      // Move Millie (and her human, just behind) and straighten the leash.
      teleport(x: number, y: number) {
        Object.assign(dog, { x, y });
        Object.assign(human, { x: x - 30, y });
        resetRope();
        camX = clamp(dog.x - viewW * 0.45, 0, Math.max(0, W - viewW));
      },
      get boarding() { return boarding; },
      get arriving() { return arriving; },
      // Play a ride's cutscene without leaving the page (tests skip it otherwise).
      rehearse(ride: Ride, phase: 'board' | 'arrive') {
        if (phase === 'board') boarding = { href: '', t: 0, sent: true, ride };
        else { boarding = null; arrivedBy = ride; arriving = ARRIVE_S[ride]; }
      },
      key(code: string, down: boolean) { fig.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code === 'Space' ? ' ' : code, bubbles: true })); },
      tick(n: number) { for (let i = 0; i < n; i++) update(1 / 60); draw(); },
    };
  }
}
