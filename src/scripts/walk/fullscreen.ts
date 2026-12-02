/*
  The 3D walk's two fullscreen modes, shared by /walk and /walk?v2.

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
  const canRealFs = !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;
  if (!canRealFs) fsButtons.filter((b) => b.dataset.fs === 'screen').forEach((b) => { b.hidden = true; });
  let fsMode: FsMode = 'off';
  let full = false;
  let untrackViewport: (() => void) | null = null;

  const syncFsButtons = () => {
    for (const b of fsButtons) b.setAttribute('aria-pressed', String(b.dataset.fs === fsMode));
  };

  const setFsMode = (mode: FsMode) => {
    if (mode === fsMode) return;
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
    if (mode === 'screen' && !document.fullscreenElement) {
      // Refused (no user gesture, or the browser said no): stay window-filling.
      document.documentElement.requestFullscreen?.().catch(() => { if (fsMode === 'screen') { fsMode = 'window'; syncFsButtons(); } });
    } else if (mode !== 'screen' && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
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
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && fsMode === 'screen') setFsMode('off'); });

  // Restore the mode after the train: window-filling at once, real fullscreen on
  // the first key or tap (browsers only allow it in response to one).
  const restoreFs = (mode: string | null) => {
    if (mode !== 'window' && mode !== 'screen') return;
    setFsMode('window');
    if (mode !== 'screen' || !canRealFs) return;
    const upgrade = (e: Event) => {
      if (e instanceof KeyboardEvent && e.code === 'Escape') return;
      host.removeEventListener('keydown', upgrade, true);
      host.removeEventListener('pointerdown', upgrade, true);
      if (fsMode === 'window') setFsMode('screen');
    };
    host.addEventListener('keydown', upgrade, true);
    host.addEventListener('pointerdown', upgrade, true);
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
