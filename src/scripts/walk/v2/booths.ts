/*
  The boardwalk booths on /walk?v2, at runtime: the live screens on each pavilion (v1's
  booths.ts textures and the Coriolis LED wall), the four booth panels that open in place
  with X (v1's boothPanels.ts: Coriolis, Eat Prey Nap, dopepod, stemma), stemma's level
  bars, and Tofu on her cushion outside Eat Prey Nap. Positions come from boothLayout.ts.
*/
import * as THREE from 'three';
import { CoriolisSimulator, type SimKey, type SimCommand } from '../../coriolis/sim';
import { PodcastPlayer } from '../../podcast/player';
import { readPodLabels } from '../../podcast/controls';
import projectMeta from '../../../data/project-meta.json';
import type { WalkAudio } from '../audio';
import type { Hud } from '../hud';
import { createBoothPanels } from '../boothPanels';
import { EatPreyNapSim, DopepodSim, createBoardwalkBoothScreens } from '../booths';
import { makeTofu } from '../props';
import { collapseRig } from '../bake';
import type { SkyMode } from '../theme';
import type { TownMapV2 } from './schema';
import { anchorsByKindV2 } from './anchors';
import { boothLayout, type BoothLayout } from './boothLayout';

const CORIOLIS_KEYS: Record<string, SimKey> = {
  ArrowUp: 'Up', KeyW: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', KeyA: 'Left', ArrowRight: 'Right', KeyD: 'Right',
  Enter: 'Select', Backspace: 'Back',
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const angLerp = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

export interface BoothsV2Opts {
  scene: THREE.Scene;
  map: TownMapV2;
  root: HTMLElement;
  host: HTMLElement;
  hud: Hud;
  audio: WalkAudio;
  completeGoal: (id: string) => void;
  setSound: (on: boolean) => void;
  getTimeMs: () => number;
}

/** What the camera should frame while a booth is open: the spot, its width, and the closest pull-back. */
export interface BoothFrame { x: number; y: number; z: number; span: number; minBack: number }

export interface BoothActor {
  x: number; y: number; z: number; heading: number; speed: number;
}

export function createBoothsV2(opts: BoothsV2Opts) {
  const { scene, map, root, host, hud, audio } = opts;
  const groundY = map.manifest.groundY;
  const layouts = new Map<string, BoothLayout>();
  for (const a of anchorsByKindV2(map, 'booth')) layouts.set(a.id, boothLayout(a));
  const L = (id: string) => layouts.get(id);

  // ---- Simulators and screen textures (shared with v1) ----------------------------------
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cCanvas.height = 512;
  const cCtx = cCanvas.getContext('2d')!;
  const coriolis = new CoriolisSimulator('coriolis');
  const coriolisTex = new THREE.CanvasTexture(cCanvas);
  coriolisTex.colorSpace = THREE.SRGBColorSpace;
  coriolisTex.magFilter = THREE.NearestFilter;
  const catSim = new EatPreyNapSim();
  const podcast = new PodcastPlayer();
  const podLabels = readPodLabels(root.querySelector('[data-pod-panel]'));
  const podSim = new DopepodSim({ player: podcast, labels: podLabels });
  const polrMeta = (projectMeta as { projects: Record<string, { commits?: number; mainWalks?: number }> }).projects['path-of-leash-resistance'];
  let blogTitles: string[] | undefined;
  try {
    const raw = root.dataset.blogTitles ? JSON.parse(root.dataset.blogTitles) : undefined;
    if (Array.isArray(raw)) blogTitles = raw.filter((x): x is string => typeof x === 'string');
  } catch { /* no titles */ }
  const screens = createBoardwalkBoothScreens({
    catSim,
    podSim,
    commits: polrMeta?.commits ?? 2295,
    mainWalks: polrMeta?.mainWalks ?? 55,
    blogTitles,
  });

  // ---- Screen meshes on the pavilion fronts -------------------------------------------
  let catScreen: THREE.Mesh | null = null;
  for (const [id, lay] of layouts) {
    const tex = id === 'coriolis' ? coriolisTex : screens.textures[id];
    if (!tex) continue;
    const s = lay.screen;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(s.x, groundY + s.y, s.z);
    m.name = `booth-${id}`;
    scene.add(m);
    if (id === 'eat-prey-nap') catScreen = m;
  }

  // stemma: four live level bars in the window, left of the screen.
  const stemmaBars: THREE.Mesh[] = [];
  const stem = L('stemma');
  if (stem) {
    const barCols = [0xe5487a, 0xffb020, 0x1fc9b7, 0x8bcb3c];
    const bx = stem.x0 + 1.2;
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1, 0.08), new THREE.MeshStandardMaterial({ color: barCols[i], emissive: barCols[i], emissiveIntensity: 1 }));
      m.position.set(bx + i * 0.42, groundY + 0.6, stem.z1 + 0.12);
      m.scale.y = 0.2;
      scene.add(m);
      stemmaBars.push(m);
    }
  }

  // Tofu on her straw cushion outside Eat Prey Nap, stalking the mouse on the screen.
  const eat = L('eat-prey-nap');
  const tofuAnchor = eat ? { x: eat.use.x, z: eat.z1 + 1.1 } : { x: 0, z: 0 };
  const padY = groundY + 0.07;
  const tofuM = makeTofu();
  const tofu = {
    x: tofuAnchor.x, z: tofuAnchor.z, heading: -Math.PI / 2, speed: 0,
    jumpY: 0, vy: 0, pounceCooldown: 2, swatted: false,
  };
  if (eat) {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.68, 0.07, 18),
      new THREE.MeshStandardMaterial({ color: 0xe3d39d, roughness: 0.9 }),
    );
    pad.position.set(tofuAnchor.x, groundY + 0.035, tofuAnchor.z);
    pad.receiveShadow = true;
    scene.add(pad);
    scene.add(collapseRig(tofuM.group));
    tofuM.group.position.set(tofu.x, padY, tofu.z);
  }

  // ---- Panels (v1's DOM drawers and focus modes) ---------------------------------------
  const panels = createBoothPanels({
    root,
    host,
    hud,
    audio,
    coriolis,
    catSim,
    podcast,
    podLabels,
    completeGoal: opts.completeGoal,
    setSound: opts.setSound,
    onCatPounce: () => { tofu.vy = Math.max(tofu.vy, 2.8); },
    getTimeMs: opts.getTimeMs,
  });

  const near = (id: string, p: { x: number; z: number }) => {
    const lay = L(id);
    return !!lay && Math.hypot(p.x - lay.use.x, p.z - lay.use.z) < lay.use.r;
  };
  /** Coriolis, Eat Prey Nap or dopepod has the controls: Millie stands still. */
  const focused = () => panels.coriolisFocus || panels.catFocus || panels.podOpen;

  let stemmaBarkPulse = 0;
  const raycaster = new THREE.Raycaster();
  const tapNdc = new THREE.Vector2();

  return {
    panels,
    podcast,
    focused,
    /** Any booth panel is open, stemma's mixer included (movement is held, as in v1). */
    anyOpen: () => panels.anyOpen(),

    /** Keys while a booth has focus. Returns true when the booth used the key. */
    onKey(code: string, e: KeyboardEvent | undefined, repeat: boolean, timeMs: number): boolean {
      if (panels.coriolisFocus) {
        if (code === 'Escape' || code === 'KeyX') { e?.preventDefault(); if (!repeat) panels.toggleCoriolis(); return true; }
        const cmd: SimCommand | null = code === 'KeyM' ? 'Menu' : code === 'KeyS' ? 'Settings' : code === 'KeyC' ? 'Overlay' : code === 'Space' ? 'Next' : code === 'KeyH' ? 'Home' : null;
        if (cmd) { e?.preventDefault(); if (!repeat) coriolis.command(cmd, timeMs); return true; }
        if (code === 'KeyR') { e?.preventDefault(); if (!repeat) coriolis.rotate(timeMs); return true; }
        const ck = CORIOLIS_KEYS[code];
        if (ck) { e?.preventDefault(); coriolis.setHeld(ck, true); coriolis.key(ck, timeMs); }
        return true;
      }
      if (panels.catFocus) {
        if (code === 'Escape' || code === 'KeyX') { e?.preventDefault(); if (!repeat) panels.setCat(false); return true; }
        if (!repeat && (code === 'KeyP' || code === 'KeyC')) { e?.preventDefault(); catSim.cyclePalette(); audio.click(); panels.syncCatUi(); return true; }
        if (!repeat && (code === 'KeyS' || code === 'Tab')) { e?.preventDefault(); catSim.cycleSize(); audio.click(); panels.syncCatUi(); return true; }
        if (!repeat && code === 'KeyW') { e?.preventDefault(); catSim.toggleWatchOnly(); audio.click(); panels.syncCatUi(); return true; }
        if (!repeat && (code === 'Space' || code === 'Enter')) {
          e?.preventDefault();
          const ms = catSim.getMouseState();
          panels.triggerCatPounce(ms.u, ms.v);
        }
        return true;
      }
      if (panels.podOpen) {
        if (code === 'Escape' || code === 'KeyX') { e?.preventDefault(); if (!repeat) panels.setPod(false); return true; }
        if (!repeat && (code === 'Space' || code === 'KeyK')) { e?.preventDefault(); panels.togglePod(); audio.click(); return true; }
        if (!repeat && (code === 'ArrowRight' || code === 'KeyL')) { e?.preventDefault(); podcast.next(); audio.click(); return true; }
        if (!repeat && (code === 'ArrowLeft' || code === 'KeyJ')) { e?.preventDefault(); podcast.prev(); audio.click(); return true; }
        if (code === 'ArrowUp' || code === 'ArrowDown') { e?.preventDefault(); podcast.seek(podcast.time + (code === 'ArrowUp' ? 15 : -15)); return true; }
        if (!repeat && code.startsWith('Digit')) {
          const n = Number(code.slice(5)) - 1;
          if (podcast.shows[n]) { e?.preventDefault(); podcast.selectShow(n); audio.click(); return true; }
        }
        return true;
      }
      return false;
    },
    onKeyUp(code: string) {
      const ck = CORIOLIS_KEYS[code];
      if (ck) coriolis.setHeld(ck, false);
    },
    clearHeld() { coriolis.clearHeld(); },

    /** X: open or close the booth Millie stands at. Returns true if there was one. */
    toggleNear(p: { x: number; z: number }): boolean {
      if (near('coriolis', p)) panels.toggleCoriolis();
      else if (near('eat-prey-nap', p)) panels.setCat(!panels.catFocus);
      else if (near('dopepod', p)) panels.setPod(!panels.podOpen);
      else if (near('stemma', p) || panels.stemmaOpen) panels.setStemma(!panels.stemmaOpen);
      else return false;
      return true;
    },
    /** Escape: close the stemma mixer (the focus modes close in onKey). */
    escape(): boolean {
      if (panels.stemmaOpen) { panels.setStemma(false); return true; }
      return false;
    },

    /** The banner while a booth has focus, and the X prompt when Millie is at one. */
    banner(): string | null {
      if (panels.coriolisFocus) return 'Coriolis LED wall: arrows, Enter, [M] menu, [X] step back';
      if (panels.catFocus) return 'Eat Prey Nap: click or tap the screen to pounce, [P] palette, [S] size, [X] step back';
      if (panels.podOpen) return podLabels.banner;
      return null;
    },
    prompt(p: { x: number; z: number }): { key: string; label: string } | null {
      if (focused()) return null;
      if (near('coriolis', p)) return { key: 'X', label: 'Play the LED wall' };
      if (near('eat-prey-nap', p)) return { key: 'X', label: 'Play Eat Prey Nap' };
      if (near('dopepod', p)) return { key: 'X', label: podLabels.prompt };
      if (near('stemma', p)) return { key: 'X', label: panels.stemmaOpen ? 'Close the mixer' : 'Pick the music' };
      return null;
    },

    /** v1's framing for an open booth (camera straight in front, wide enough for the screen). */
    frame(): BoothFrame | null {
      const cor = L('coriolis');
      if (panels.coriolisFocus && cor) return { x: cor.screen.x, y: groundY + cor.screen.y, z: cor.screen.z, span: 4.7, minBack: 6.4 };
      if (panels.catFocus && eat) return { x: eat.screen.x, y: groundY + eat.screen.y, z: eat.screen.z, span: 4.4, minBack: 5.4 };
      const pod = L('dopepod');
      if (panels.podOpen && pod) return { x: pod.use.x - 1.0, y: groundY + 1.5, z: pod.use.z - 1.5, span: 4.4, minBack: 5.8 };
      if (panels.stemmaOpen && stem) return { x: stem.use.x - 1.2, y: groundY + 1.5, z: stem.use.z - 1.5, span: 4.6, minBack: 5.8 };
      return null;
    },

    /** A tap or click on the canvas: pounce where it lands on the Eat Prey Nap screen. */
    tap(clientX: number, clientY: number, canvas: HTMLCanvasElement, camera: THREE.Camera, p: { x: number; z: number }) {
      if (!catScreen || !eat) return;
      if (!panels.catFocus && Math.hypot(p.x - eat.use.x, p.z - eat.use.z) >= 9) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      tapNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      tapNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(tapNdc, camera);
      const hit = raycaster.intersectObject(catScreen, false)[0];
      if (hit?.uv) panels.triggerCatPounce(hit.uv.x, 1 - hit.uv.y);
    },

    /** A bark near stemma kicks its level bars. */
    bark(p: { x: number; z: number }) {
      if (stem && Math.hypot(p.x - stem.use.x, p.z - stem.use.z) < 10) stemmaBarkPulse = 1;
    },

    update(dt: number, time: number, dog: BoothActor, human: BoothActor, cam: THREE.Vector3, mirror: {
      offLeash: boolean; taut: number; barkT: number; sky: SkyMode;
    }) {
      // Coriolis texture, only when nearby or focused.
      const cor = L('coriolis');
      if (cor && coriolis.tick(time * 1000) && (panels.coriolisFocus || (Math.abs(cam.z - cor.z1) < 45 && Math.abs(cam.x - cor.screen.x) < 60))) {
        coriolis.renderToCanvas(cCtx, 4, 1);
        coriolisTex.needsUpdate = true;
      }
      // Podcasts fade with the distance from their booth. iOS ignores volume, so past earshot they stop.
      const pod = L('dopepod');
      if (pod && podcast.status !== 'stopped') {
        const d = Math.hypot(dog.x - pod.use.x, dog.z - pod.use.z);
        if (d > 34) podcast.stop();
        else podcast.setVolume(Math.max(0, Math.min(1, 1 - (d - 4) / 28)) ** 1.5);
      }
      // Idling screens and the Leash booth's 2D mirror of Millie and her human.
      stemmaBarkPulse = Math.max(0, stemmaBarkPulse - dt * 2.2);
      const activeId = eat && (panels.catFocus || Math.hypot(dog.x - eat.use.x, dog.z - eat.use.z) < 16)
        ? 'eat-prey-nap'
        : panels.podOpen ? 'dopepod' : null;
      const leash = L('leash');
      const lx = leash ? leash.use.x : 0;
      const lz = leash ? leash.z1 + 1.2 : 0;
      const ldx = dog.x - lx;
      const ldz = dog.z - lz;
      screens.update(dt, audio.playhead(), audio.muted, audio.on && audio.musicOn, activeId, {
        active: !!leash && Math.abs(ldx) < 10 && Math.abs(ldz) < 9.5,
        dx: ldx,
        dz: ldz,
        dogHeading: dog.heading,
        dogSpeed: dog.speed,
        hx: human.x - lx,
        hz: human.z - lz,
        humanState: human.speed > 0.1 ? 'walk' : 'idle',
        taut: mirror.taut,
        barkT: mirror.barkT,
        offLeash: mirror.offLeash,
        sky: mirror.sky,
      }, stemmaBarkPulse);

      // stemma's bars follow the four stems.
      const groups = ['vocals', 'drums', 'bass', 'other'] as const;
      stemmaBars.forEach((b, i) => {
        const lv = audio.on && audio.musicOn ? audio.level(groups[i]) : 0;
        b.scale.y = lerp(b.scale.y, 0.15 + lv * 2.4 + stemmaBarkPulse * 0.35, Math.min(1, dt * 14));
      });
      panels.drawLanes();

      // Tofu stalks the mouse on the screen, pounces, and sometimes swats it.
      if (eat) {
        const ms = catSim.getMouseState();
        const dBooth = Math.hypot(dog.x - tofu.x, dog.z - tofu.z);
        const targetX = panels.catFocus
          ? eat.screen.x - 1.55
          : eat.screen.x + ((ms.visible ? ms.u : 0.5 + Math.sin(time * 0.7) * 0.22) - 0.5) * eat.screen.w * 0.65;
        const dxB = targetX - tofu.x;
        tofu.x += dxB * Math.min(1, dt * (ms.state === 'dart' ? 7 : 3.4));
        tofu.speed = Math.abs(dxB) * 2.5;
        tofu.z = lerp(tofu.z, panels.catFocus ? tofuAnchor.z + 0.35 : tofuAnchor.z - (tofu.jumpY > 0 ? 0.22 : 0), Math.min(1, dt * 4));
        const lookX = panels.catFocus ? eat.screen.x : targetX;
        tofu.heading = angLerp(tofu.heading, Math.atan2(eat.screen.z - tofu.z, lookX - tofu.x), dt * 6);
        tofu.pounceCooldown -= dt;
        if (!panels.catFocus && tofu.jumpY <= 0 && tofu.pounceCooldown <= 0 && (ms.state === 'creep' || ms.state === 'freeze' || ms.state === 'dart')) {
          tofu.vy = clamp(2.3 + (1 - ms.v) * 2.4, 2.3, 4.4);
          tofu.pounceCooldown = 1.7 + Math.random() * 1.4;
          tofu.swatted = false;
        }
        if (tofu.jumpY > 0 || tofu.vy > 0) {
          tofu.jumpY += tofu.vy * dt;
          tofu.vy -= 14 * dt;
          if (!tofu.swatted && tofu.vy < 0.7 && tofu.jumpY > 0.22) {
            tofu.swatted = true;
            catSim.pawAt(ms.u + (Math.random() - 0.5) * 0.14, ms.v + (Math.random() - 0.5) * 0.14, true);
            if (dBooth < 9 && Math.random() < 0.35) audio.meow({ x: tofu.x, z: tofu.z });
          }
          if (tofu.jumpY <= 0) { tofu.jumpY = 0; tofu.vy = 0; }
        }
        tofuM.group.visible = dBooth < 60;
        if (tofuM.group.visible) {
          tofuM.group.position.set(tofu.x, padY + tofu.jumpY, tofu.z);
          tofuM.group.rotation.y = -tofu.heading;
          tofuM.animate(time, tofu.jumpY > 0.05 ? 4 : tofu.speed, ms.state === 'creep' || ms.state === 'dart' || dBooth < 6);
        }
      }
    },
  };
}
