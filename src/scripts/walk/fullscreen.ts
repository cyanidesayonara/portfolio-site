/*
  The 3D walk's two fullscreen modes for /walk.

  "window" fills the browser window (works everywhere, keeps the tabs and address bar);
  "screen" also asks for real fullscreen. A page change (the train or metro to the 2D
  street) always drops real fullscreen, so the mode rides along in the URL (?fs=) and
  restoreFs() brings it back on arrival.
*/
import { trackVisibleViewport } from '../viewport';

export type FsMode = 'off' | 'window' | 'screen';

export interface FullscreenOpts {
  root: HTMLElement;
  host: HTMLElement;
  /** Called when a fullscreen mode is entered from the page (v1 kicks its camera). */
  onEnter?: () => void;
}

/** Wires the [data-fs] toolbar buttons and returns the fullscreen state. */
export function createFullscreen(opts: FullscreenOpts) {
  const { root, host } = opts;
  const fsButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-fs]'));
  const docEl = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
    webkitFullscreenEnabled?: boolean;
    webkitExitFullscreen?: () => Promise<void> | void;
  };
  const fsElement = () => document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
  const requestRealFs = (): Promise<void> => {
    try {
      const res = docEl.requestFullscreen?.() ?? docEl.webkitRequestFullscreen?.();
      return res ? Promise.resolve(res) : Promise.reject(new Error('No fullscreen API'));
    } catch (err) {
      return Promise.reject(err);
    }
  };
  const exitRealFs = (): Promise<void> => {
    try {
      const res = document.exitFullscreen?.() ?? doc.webkitExitFullscreen?.();
      return res ? Promise.resolve(res) : Promise.resolve();
    } catch {
      return Promise.resolve();
    }
  };
  const canRealFs =
    (!!docEl.requestFullscreen || !!docEl.webkitRequestFullscreen) &&
    document.fullscreenEnabled !== false &&
    doc.webkitFullscreenEnabled !== false;
  if (!canRealFs) fsButtons.filter((b) => b.dataset.fs === 'screen').forEach((b) => { b.hidden = true; });
  let fsMode: FsMode = 'off';
  let full = false;
  let untrackViewport: (() => void) | null = null;
  let cancelPendingUpgrade: (() => void) | null = null;

  const syncFsButtons = () => {
    for (const b of fsButtons) b.setAttribute('aria-pressed', String(b.dataset.fs === fsMode));
  };

  const setFsMode = (mode: FsMode) => {
    if (mode === fsMode) return;
    if (mode !== 'screen') {
      cancelPendingUpgrade?.();
      cancelPendingUpgrade = null;
    }
    const wasFull = full;
    fsMode = mode;
    full = mode !== 'off';
    if (full && !wasFull) {
      const from = root.getBoundingClientRect();
      root.classList.add('immersive');
      untrackViewport = trackVisibleViewport(root);
      document.documentElement.style.overflow = 'hidden';
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const inset = `inset(${from.top}px ${vw - from.right}px ${vh - from.bottom}px ${from.left}px round 28px)`;
      root.animate([{ clipPath: inset }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
      opts.onEnter?.();
    } else if (!full && wasFull) {
      root.classList.remove('immersive');
      untrackViewport?.();
      untrackViewport = null;
      document.documentElement.style.overflow = '';
    }
    if (mode === 'screen' && !fsElement()) {
      // Refused (no user gesture, or the browser said no): stay window-filling.
      requestRealFs().catch(() => { if (fsMode === 'screen') { fsMode = 'window'; syncFsButtons(); } });
    } else if (mode !== 'screen' && fsElement()) {
      void exitRealFs();
    }
    if (full) host.focus({ preventScroll: true });
    syncFsButtons();
  };

  const setFull = (on: boolean) => setFsMode(on ? (canRealFs ? 'screen' : 'window') : 'off');

  // Pressing the active mode's button leaves it; the other switches modes.
  fsButtons.forEach((b) => b.addEventListener('click', () => {
    const m = b.dataset.fs as FsMode;
    setFsMode(fsMode === m ? 'off' : m);
  }));
  // Leaving real fullscreen with the browser's own Escape or gesture: back to the page.
  const onFsChange = () => { if (!fsElement() && fsMode === 'screen') setFsMode('off'); };
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  // Restore the mode after the train: window-filling at once, real fullscreen on
  // the first key or tap (browsers only allow it in response to one).
  const restoreFs = (mode: string | null) => {
    if (mode !== 'window' && mode !== 'screen') return;
    setFsMode('window');
    if (mode !== 'screen' || !canRealFs) return;
    const cleanup = () => {
      window.removeEventListener('keydown', upgrade, true);
      window.removeEventListener('click', upgrade, true);
      window.removeEventListener('touchend', upgrade, true);
      cancelPendingUpgrade = null;
    };
    const upgrade = (e: Event) => {
      if (e instanceof KeyboardEvent && e.code === 'Escape') return;
      cleanup();
      if (fsMode === 'window') setFsMode('screen');
    };
    cancelPendingUpgrade?.();
    cancelPendingUpgrade = cleanup;
    window.addEventListener('keydown', upgrade, true);
    window.addEventListener('click', upgrade, true);
    window.addEventListener('touchend', upgrade, true);
  };

  return {
    canRealFs,
    get mode() { return fsMode; },
    get full() { return full; },
    setFsMode,
    setFull,
    restoreFs,
  };
}
