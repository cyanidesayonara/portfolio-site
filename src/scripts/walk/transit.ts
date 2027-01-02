/*
  Commuter train loading cutscene and sliding door reveals between the 2D street
  and the 3D seafront walk. Driven by actual build/streaming progress, with a
  minimum scenic ride when arriving via Estació and an immediate Skip button once
  the 3D world is ready.

  The metro (`?via=metro`) gets its own: a ride through the tunnel in an L2-style
  car into an underground platform on the way in, and a walk down the stairs
  before the doors close on the way out (`playDepartureDoors(..., 'metro')`).
*/
import { loadHuman } from './humanChoice';
import { t } from '../../i18n/game';

export type Ride = 'train' | 'metro';

export interface TransitOpts {
  viaTrain: boolean;
  viaMetro?: boolean;
  night: boolean;
  reduced: boolean;
  walktest: boolean;
}

export interface TransitOverlay {
  setProgress: (pct: number, label?: string) => void;
  finish: () => Promise<void>;
}

const LOGICAL_W = 560;
const LOGICAL_H = 290;
const DWELL_MS = 750;
const DOOR_MS = 260;

export function createTransitOverlay(host: HTMLElement, opts: TransitOpts): TransitOverlay {
  const el = document.createElement('div');
  const metro = !!opts.viaMetro && !opts.viaTrain;
  // Either ride plays the scenic version and opens doors at the end.
  const riding = opts.viaTrain || metro;
  const scene = metro ? drawMetroCutscene : drawCutscene;
  el.className = riding ? `loading via-train${metro ? ' metro' : ''}` : 'loading';

  const cv = document.createElement('canvas');
  cv.className = 'transit-cv';
  cv.setAttribute('aria-hidden', 'true');

  const labelEl = document.createElement('span');
  labelEl.className = 'transit-msg';
  labelEl.textContent = t(metro ? 'Metro L2 · Heading to the seafront…' : opts.viaTrain ? 'R1 · Heading to the seafront…' : 'Building the seafront…');

  const track = document.createElement('i');
  const bar = document.createElement('b');
  track.appendChild(bar);

  const skipBtn = document.createElement('button');
  skipBtn.type = 'button';
  skipBtn.className = 'skip';
  skipBtn.textContent = t('Skip');
  skipBtn.hidden = true;

  const doorL = document.createElement('div');
  doorL.className = 'door l';
  const doorR = document.createElement('div');
  doorR.className = 'door r';

  el.append(cv, labelEl, track, skipBtn, doorL, doorR);
  host.appendChild(el);

  const ctx = cv.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(LOGICAL_W * dpr);
  cv.height = Math.round(LOGICAL_H * dpr);

  const t0 = performance.now();
  let loadPct = 0;
  let customLabel: string | null = null;
  let worldReady = false;
  let skipped = false;
  let visP = 0;
  let raf = 0;
  let resolveSkip: (() => void) | null = null;

  skipBtn.addEventListener('click', () => {
    skipped = true;
    resolveSkip?.();
  });

  const drawFrame = (now: number) => {
    if (!ctx) return;
    const elapsed = now - t0;
    if (riding && !opts.reduced && !opts.walktest) {
      const targetP = worldReady ? Math.min(1, Math.max(loadPct / 100, elapsed / DWELL_MS)) : (loadPct / 100) * 0.86;
      visP += (targetP - visP) * 0.16;
      if (elapsed > DWELL_MS * 0.56 && visP > 0.55) {
        labelEl.textContent = t(metro ? 'Arriving at the metro…' : 'Approaching Estació…');
      }
    } else {
      visP = Math.max(visP, loadPct / 100);
      if (customLabel) labelEl.textContent = t(customLabel);
    }

    scene(ctx, dpr, visP, elapsed / 1000, opts.night, opts.reduced);
    if (!worldReady || (riding && !skipped && elapsed < DWELL_MS + 40 && visP < 0.99)) {
      raf = requestAnimationFrame(drawFrame);
    }
  };

  if (ctx) {
    scene(ctx, dpr, 0, 0, opts.night, opts.reduced);
    if (!opts.reduced && !opts.walktest) {
      raf = requestAnimationFrame(drawFrame);
    }
  }

  return {
    setProgress(pct: number, label?: string) {
      loadPct = Math.max(0, Math.min(100, pct));
      bar.style.width = `${loadPct}%`;
      if (label) customLabel = label;
    },
    async finish() {
      worldReady = true;
      loadPct = 100;
      bar.style.width = '100%';

      if (riding && !opts.reduced && !opts.walktest) {
        const remain = DWELL_MS - (performance.now() - t0);
        if (remain > 80) {
          skipBtn.hidden = false;
          await new Promise<void>((resolve) => {
            resolveSkip = resolve;
            window.setTimeout(resolve, remain);
          });
          resolveSkip = null;
        }
        skipBtn.hidden = true;
        cancelAnimationFrame(raf);
        visP = 1;
        if (ctx) scene(ctx, dpr, 1, (performance.now() - t0) / 1000, opts.night, false);
        el.classList.add('doors-open');
        await new Promise<void>((resolve) => window.setTimeout(resolve, DOOR_MS));
      } else {
        cancelAnimationFrame(raf);
      }

      el.remove();
    },
  };
}

/** How long the metro's walk down the stairs takes before its doors close (matches the CSS). */
const STAIRS_MS = 640;

export function playDepartureDoors(host: HTMLElement, label: string, reduced: boolean, ride: Ride = 'train'): Promise<void> {
  const el = document.createElement('div');
  el.className = ride === 'metro' ? 'loading depart metro' : 'loading depart';
  // The metro: steps rise over the view from the bottom (walking down), then the doors close.
  el.innerHTML = `${ride === 'metro' ? '<div class="stairs"></div>' : ''}<div class="door l"></div><div class="door r"></div><span class="transit-msg"></span>`;
  el.querySelector('.transit-msg')!.textContent = t(label);
  host.appendChild(el);
  if (reduced) return Promise.resolve();
  void el.offsetWidth;
  el.classList.add('closing');
  return new Promise<void>((resolve) => window.setTimeout(resolve, DOOR_MS + 40 + (ride === 'metro' ? STAIRS_MS : 0)));
}

function drawCutscene(
  c: CanvasRenderingContext2D,
  dpr: number,
  p: number,
  t: number,
  night: boolean,
  reduced: boolean,
) {
  c.save();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Train speed tapers to a halt as we pull into Estacio.
  const speed = p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
  const bump = reduced ? 0 : (Math.sin(t * 28) * 0.9 + Math.sin(t * 11.5) * 0.45) * speed;

  // Window viewport coordinates.
  const wx = 26;
  const wy = 22;
  const ww = LOGICAL_W - 52;
  const wh = 172;

  // 1. Exterior world clipped inside the train window.
  c.save();
  c.beginPath();
  c.roundRect(wx, wy, ww, wh, 18);
  c.clip();

  const tunnelMid = 0.46;
  const tunnelSpan = 0.1;
  const inTunnel = Math.max(0, 1 - Math.abs(p - tunnelMid) / tunnelSpan);

  // Sky / backdrop
  if (inTunnel > 0.7) {
    c.fillStyle = '#101522';
    c.fillRect(wx, wy, ww, wh);
  } else {
    const skyG = c.createLinearGradient(0, wy, 0, wy + wh);
    if (night) {
      skyG.addColorStop(0, '#091229');
      skyG.addColorStop(0.55, '#192b52');
      skyG.addColorStop(1, '#2b406c');
    } else {
      skyG.addColorStop(0, '#59aee5');
      skyG.addColorStop(0.62, '#a7d6ee');
      skyG.addColorStop(1, '#e8f1ef');
    }
    c.fillStyle = skyG;
    c.fillRect(wx, wy, ww, wh);

    if (night) {
      // Twinkling stars & warm moon halo
      for (let i = 0; i < 18; i++) {
        const sx = wx + ((i * 73 + 19) % ww);
        const sy = wy + 10 + ((i * 37) % 58);
        const tw = reduced ? 0.7 : 0.45 + 0.55 * Math.sin(t * 3.2 + i * 1.7);
        c.fillStyle = `rgba(244, 240, 224, ${(0.35 + tw * 0.55).toFixed(2)})`;
        c.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.4, i % 3 === 0 ? 2 : 1.4);
      }
      const mx = wx + ww - 68;
      const my = wy + 34;
      const halo = c.createRadialGradient(mx, my, 8, mx, my, 36);
      halo.addColorStop(0, 'rgba(244, 239, 224, 0.35)');
      halo.addColorStop(1, 'rgba(244, 239, 224, 0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(mx, my, 36, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f4efe0';
      c.beginPath();
      c.arc(mx, my, 11, 0, Math.PI * 2);
      c.fill();
    } else {
      // Warm sun glow and drifting Mediterranean clouds
      const sunX = wx + ww - 76;
      const sunY = wy + 32;
      const sunG = c.createRadialGradient(sunX, sunY, 4, sunX, sunY, 54);
      sunG.addColorStop(0, 'rgba(255, 248, 214, 0.85)');
      sunG.addColorStop(0.35, 'rgba(255, 232, 168, 0.28)');
      sunG.addColorStop(1, 'rgba(255, 232, 168, 0)');
      c.fillStyle = sunG;
      c.beginPath();
      c.arc(sunX, sunY, 54, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = 'rgba(255, 253, 246, 0.72)';
      const cloudShift = reduced ? 0 : t * 7 + p * 40;
      for (let i = 0; i < 4; i++) {
        const cx = wx + (((i * 145 - cloudShift) % (ww + 120)) + ww + 120) % (ww + 120) - 60;
        const cy = wy + 24 + (i % 2) * 18;
        c.beginPath();
        c.ellipse(cx, cy, 28 + (i % 3) * 8, 8, 0, 0, Math.PI * 2);
        c.ellipse(cx + 16, cy - 4, 18, 7, 0, 0, Math.PI * 2);
        c.ellipse(cx - 14, cy + 1, 16, 6, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  const scroll = p < 0.85 ? p * 980 : 0.85 * 980 + (p - 0.85) * 320;

  if (p < 0.48) {
    // Distant hillside silhouette behind the city
    c.fillStyle = night ? '#14203b' : '#94b7cc';
    c.beginPath();
    c.moveTo(wx, wy + wh);
    for (let x = 0; x <= ww + 40; x += 24) {
      const hx = x + scroll * 0.12;
      const hy = wy + 78 - Math.sin(hx * 0.012) * 16 - Math.cos(hx * 0.029) * 8;
      c.lineTo(wx + x, hy);
    }
    c.lineTo(wx + ww, wy + wh);
    c.closePath();
    c.fill();

    // City rush: warm Catalan facades, balconies, striped awnings
    const baseY = wy + wh - 24;
    const cols = ['#efe6d3', '#e3b45c', '#d9705a', '#eadcc0', '#b9c3c9'];
    const awnings = ['#ffb020', '#1fc9b7', '#e5487a', '#8bcb3c'];
    const step = 92;
    const startIdx = Math.floor((scroll - 120) / step);
    for (let i = startIdx; i < startIdx + 9; i++) {
      const bx = wx + i * step - scroll;
      const h = 72 + ((Math.abs(i * 37) % 4) * 14);
      c.fillStyle = night ? '#273049' : cols[Math.abs(i) % cols.length];
      c.fillRect(bx, baseY - h, 84, h);
      // Roof cornice & chimney
      c.fillStyle = night ? '#1c2336' : 'rgba(90, 72, 56, 0.25)';
      c.fillRect(bx - 1, baseY - h, 86, 4);
      if (Math.abs(i) % 2 === 0) {
        c.fillRect(bx + 56, baseY - h - 10, 9, 10);
      }
      // Windows with little balcony rails
      for (let r = 0; r < 2; r++) {
        for (let k = 0; k < 3; k++) {
          const lit = night && ((i * 7 + r * 3 + k) % 3 !== 0);
          c.fillStyle = lit ? 'rgba(255, 214, 130, 0.88)' : night ? '#171f33' : '#3b4560';
          const wx0 = bx + 10 + k * 24;
          const wy0 = baseY - h + 12 + r * 22;
          c.fillRect(wx0, wy0, 12, 13);
          c.fillStyle = night ? '#101524' : 'rgba(42, 48, 66, 0.55)';
          c.fillRect(wx0 - 2, wy0 + 12, 16, 2);
        }
      }
      // Striped shop awning
      c.fillStyle = awnings[Math.abs(i) % awnings.length];
      c.fillRect(bx + 4, baseY - 22, 76, 8);
      c.fillStyle = 'rgba(255, 255, 255, 0.28)';
      for (let s = 8; s < 74; s += 14) c.fillRect(bx + s, baseY - 22, 6, 8);
    }
    c.fillStyle = night ? '#363a47' : '#9b9182';
    c.fillRect(wx, baseY, ww, 26);
  }

  if (p >= 0.42) {
    // Seafront reveal: shimmering Mediterranean, beach foam, sailboats, Xemeneies, pier & palms.
    const coastAlpha = p < 0.56 ? Math.max(0, (p - 0.42) / 0.14) : 1;
    c.save();
    c.globalAlpha = coastAlpha;

    const horY = wy + 86;

    // Distant Les Tres Xemeneies silhouette on the horizon
    const xemX = wx + 220 - scroll * 0.14;
    c.fillStyle = night ? '#2b344b' : '#9ca5b0';
    c.fillRect(xemX - 18, horY - 12, 46, 12);
    for (const dx of [-10, 5, 20]) {
      c.fillRect(xemX + dx, horY - 38, 4.5, 28);
      if (night || !reduced) {
        const blink = 0.45 + 0.55 * Math.sin(t * 4.5 + dx);
        c.fillStyle = `rgba(255, 72, 64, ${blink.toFixed(2)})`;
        c.fillRect(xemX + dx + 1, horY - 40, 2.5, 2.5);
        c.fillStyle = night ? '#2b344b' : '#9ca5b0';
      }
    }

    // Sea band with depth gradient
    const seaG = c.createLinearGradient(0, horY, 0, horY + 32);
    if (night) {
      seaG.addColorStop(0, '#102940');
      seaG.addColorStop(1, '#1b4769');
    } else {
      seaG.addColorStop(0, '#1f5e88');
      seaG.addColorStop(1, '#3a86b0');
    }
    c.fillStyle = seaG;
    c.fillRect(wx, horY, ww, 32);

    // Animated water shimmer glints
    c.fillStyle = night ? 'rgba(210, 230, 255, 0.25)' : 'rgba(255, 255, 255, 0.34)';
    const waveShift = reduced ? 0 : t * 18;
    for (let sx = 0; sx < ww; sx += 30) {
      const rx = wx + (((sx - scroll * 0.25 - waveShift * 0.3) % ww) + ww) % ww;
      const shimmerW = 10 + 8 * Math.sin(t * 3 + sx * 0.1);
      c.fillRect(rx, horY + 6 + ((sx * 7) % 18), shimmerW, 1.8);
    }

    // Tiny distant sailboats bobbing
    for (let b = 0; b < 2; b++) {
      const bx = wx + 130 + b * 210 - scroll * 0.18;
      const by = horY + 11 + b * 6 + (reduced ? 0 : Math.sin(t * 2.4 + b * 2) * 1.1);
      c.fillStyle = night ? '#cad4e2' : '#fff8ec';
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(bx + 7, by);
      c.lineTo(bx + 1, by - 11);
      c.closePath();
      c.fill();
      c.fillStyle = night ? '#3c4558' : '#7b5542';
      c.fillRect(bx - 1, by, 9, 2.2);
    }

    // Gliding coastal gulls
    c.strokeStyle = night ? 'rgba(220, 230, 245, 0.5)' : 'rgba(255, 255, 255, 0.85)';
    c.lineWidth = 1.4;
    for (let g = 0; g < 3; g++) {
      const gx = wx + (((90 + g * 135 - scroll * 0.32 + (reduced ? 0 : t * 12)) % ww) + ww) % ww;
      const gy = wy + 46 + (g % 2) * 14 + (reduced ? 0 : Math.sin(t * 5 + g * 2) * 2.5);
      const flap = reduced ? 2 : Math.sin(t * 7 + g * 1.8) * 3;
      c.beginPath();
      c.moveTo(gx - 5, gy - flap);
      c.quadraticCurveTo(gx - 2, gy - 3, gx, gy);
      c.quadraticCurveTo(gx + 2, gy - 3, gx + 5, gy - flap);
      c.stroke();
    }

    // Pont del Petroli pier & brick chimney landmark
    const landX = wx + 360 - scroll * 0.22;
    c.fillStyle = night ? '#594b3d' : '#8d7356';
    c.fillRect(landX - 28, horY + 11, 56, 4.5);
    for (let px = -22; px <= 22; px += 11) c.fillRect(landX + px, horY + 15, 2, 5);
    c.fillStyle = '#e5483a';
    c.fillRect(landX - 28, horY + 7, 3, 4);
    c.fillStyle = night ? '#734436' : '#b5694e';
    c.fillRect(landX + 115, horY - 28, 7, 56);

    // Beach sand, white surf foam, and promenade curb
    c.fillStyle = night ? '#6f6653' : '#dfc893';
    c.fillRect(wx, horY + 32, ww, 26);
    c.fillStyle = night ? 'rgba(200, 220, 240, 0.22)' : 'rgba(255, 255, 255, 0.65)';
    const foamY = horY + 31.5 + (reduced ? 0 : Math.sin(t * 3.5) * 1.1);
    c.fillRect(wx, foamY, ww, 2.2);
    c.fillStyle = night ? '#484a54' : '#cfc9bb';
    c.fillRect(wx, horY + 56, ww, 30);

    // Date palms along the Rambla with gentle sea-breeze sway
    const pStep = 110;
    const pStart = Math.floor((scroll - 160) / pStep);
    for (let i = pStart; i < pStart + 8; i++) {
      const px = wx + i * pStep - scroll * 0.85;
      const breeze = reduced ? 0 : Math.sin(t * 2.8 + i) * 0.08;
      c.fillStyle = night ? '#2e2a25' : '#785a3a';
      c.fillRect(px - 2.5, horY + 8, 5, 52);
      c.fillStyle = night ? '#264430' : '#4a8844';
      for (let a = -2; a <= 2; a++) {
        c.beginPath();
        c.ellipse(px + a * 8, horY + 8 + Math.abs(a) * 2.5, 11, 3.2, a * 0.35 + breeze, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Estacio platform canopy, hanging clock & R1 sign easing in near p >= 0.72
    if (p > 0.72) {
      const arrive = Math.min(1, (p - 0.72) / 0.28);
      const sx = wx + ww - arrive * (ww - 84);
      c.fillStyle = '#9aa0a8';
      c.fillRect(sx - 20, wy + 26, 260, 7);
      c.fillStyle = '#7b828c';
      for (let kx = 18; kx < 230; kx += 68) c.fillRect(sx + kx, wy + 33, 5, 112);
      // Yellow platform safety strip
      c.fillStyle = '#f2c230';
      c.fillRect(sx - 20, wy + wh - 16, 280, 4);
      // Hanging station clock
      c.fillStyle = '#252c3d';
      c.fillRect(sx + 166, wy + 33, 2, 12);
      c.beginPath();
      c.arc(sx + 167, wy + 52, 8.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f7f4ec';
      c.beginPath();
      c.arc(sx + 167, wy + 52, 6.5, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#1b2234';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(sx + 167, wy + 52);
      c.lineTo(sx + 167, wy + 47.5);
      c.moveTo(sx + 167, wy + 52);
      c.lineTo(sx + 170.5, wy + 53.5);
      c.stroke();

      c.fillStyle = '#e5302a';
      c.beginPath();
      c.roundRect(sx + 54, wy + 52, 84, 22, 4);
      c.fill();
      c.fillStyle = '#f4f1ea';
      c.font = '800 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('Estació · R1', sx + 96, wy + 63.5);
    }

    c.restore();
  }

  // Tunnel overlay flash with strobing ceiling lights
  if (inTunnel > 0) {
    c.save();
    c.globalAlpha = inTunnel * 0.92;
    c.fillStyle = '#141926';
    c.fillRect(wx, wy, ww, wh);
    c.fillStyle = '#ffb020';
    for (let i = -1; i < 6; i++) {
      const lx = wx + (((i * 110 - scroll * 1.9) % (ww + 110)) + ww + 110) % (ww + 110) - 55;
      c.fillRect(lx, wy + 12, 34, 4);
    }
    c.restore();
  }

  // Overhead rail catenary wires + passing steel masts
  const wireDip = reduced ? 0 : Math.sin(scroll * 0.04) * 2.2;
  c.strokeStyle = night ? 'rgba(180, 200, 230, 0.25)' : 'rgba(20, 32, 61, 0.42)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(wx, wy + 15);
  c.quadraticCurveTo(wx + ww / 2, wy + 18 + wireDip, wx + ww, wy + 15);
  c.moveTo(wx, wy + 22);
  c.lineTo(wx + ww, wy + 22);
  c.stroke();

  if (inTunnel < 0.5 && p < 0.88) {
    c.fillStyle = night ? 'rgba(35, 44, 64, 0.7)' : 'rgba(65, 76, 94, 0.55)';
    const mastStep = 195;
    for (let i = -1; i < 4; i++) {
      const mx = wx + ((((i * mastStep - scroll * 1.45) % (ww + mastStep)) + ww + mastStep) % (ww + mastStep)) - 40;
      c.fillRect(mx, wy, 5, wh);
      c.fillRect(mx - 10, wy + 14, 15, 2.5);
    }
  }

  c.restore(); // end window clip

  // 2. Commuter train interior framing, moving light sweeps, hanging straps, human & Millie.
  c.save();
  c.translate(0, bump);

  const wallCol = night ? '#222b42' : '#dde1e8';
  const trimCol = night ? '#394666' : '#aeb6c4';
  c.fillStyle = wallCol;
  c.beginPath();
  c.rect(0, -4, LOGICAL_W, LOGICAL_H + 8);
  c.roundRect(wx, wy, ww, wh, 18);
  c.fill('evenodd');

  // Subtle top luggage rack rail
  c.fillStyle = night ? '#313d5a' : '#c6ccd8';
  c.fillRect(0, 0, LOGICAL_W, 11);

  // Moving diagonal sunbeam / lamp light sweep across the cabin wall & seat
  if (!reduced && inTunnel < 0.5) {
    const beamX = ((scroll * 1.35) % (LOGICAL_W + 220)) - 110;
    const beamAlpha = (1 - inTunnel * 2) * (night ? 0.08 : 0.14);
    c.save();
    c.fillStyle = night ? `rgba(255, 218, 148, ${beamAlpha.toFixed(3)})` : `rgba(255, 248, 224, ${beamAlpha.toFixed(3)})`;
    c.beginPath();
    c.moveTo(beamX, wy + wh);
    c.lineTo(beamX + 68, wy + wh);
    c.lineTo(beamX + 128, LOGICAL_H);
    c.lineTo(beamX + 60, LOGICAL_H);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Metallic window bezel
  c.strokeStyle = trimCol;
  c.lineWidth = 4;
  c.beginPath();
  c.roundRect(wx, wy, ww, wh, 18);
  c.stroke();

  // Window reflection sheen (drifts subtly with train motion)
  const sheenOff = reduced ? 0 : Math.sin(t * 2.1) * 4 * speed;
  c.strokeStyle = night ? 'rgba(200, 220, 255, 0.1)' : 'rgba(255, 255, 255, 0.22)';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(wx + 24 + sheenOff, wy + wh - 12);
  c.lineTo(wx + 86 + sheenOff, wy + 14);
  c.moveTo(wx + 54 + sheenOff, wy + wh - 12);
  c.lineTo(wx + 116 + sheenOff, wy + 14);
  c.stroke();

  // Overhead grab pole and swaying straps (slight phase offset for natural motion)
  c.fillStyle = '#9aa3b2';
  c.fillRect(0, 10, LOGICAL_W, 4);
  for (const [idx, sx] of [136, 424].entries()) {
    const sway = reduced
      ? 0
      : (Math.sin(t * 5.2 + idx * 0.7) * 0.15 + Math.sin(t * 10.4 + idx) * 0.035) * (0.25 + 0.75 * speed);
    c.save();
    c.translate(sx, 14);
    c.rotate(sway);
    c.strokeStyle = '#5c6473';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 18);
    c.stroke();
    c.strokeStyle = '#ffb020';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 24, 6, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  // Seat bench along bottom cabin with cushion seam highlight
  c.fillStyle = '#3a4a75';
  c.beginPath();
  c.roundRect(14, 198, LOGICAL_W - 28, 84, [12, 12, 0, 0]);
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.08)';
  c.fillRect(24, 202, LOGICAL_W - 48, 3);
  c.fillStyle = '#273457';
  c.fillRect(14, 232, LOGICAL_W - 28, 56);

  drawRiders(c, t, speed, p, night || inTunnel > 0.35, reduced);

  c.restore();
  c.restore();
}

/** Millie and her human on the seat: shared by the train and the metro rides. */
function drawRiders(
  c: CanvasRenderingContext2D,
  t: number,
  speed: number,
  p: number,
  dimCabin: boolean,
  reduced: boolean,
) {
  const her = loadHuman() === 'her';
  const swayX = reduced ? 0 : Math.sin(t * 3.8) * 1.1 * (0.3 + 0.7 * speed);
  const breath = reduced ? 0 : Math.sin(t * 2.4) * 0.8;
  const hx = 192 + swayX;
  const hy = 208;

  // Human torso & jacket collar
  c.fillStyle = her ? '#b85c70' : '#3d73c7';
  c.beginPath();
  c.roundRect(hx - 19, hy - 36 + breath * 0.4, 38, 44, 10);
  c.fill();
  c.fillStyle = her ? '#9c4558' : '#2d5aa3';
  c.beginPath();
  c.roundRect(hx - 10, hy - 36 + breath * 0.4, 20, 7, 3);
  c.fill();

  // Head with subtle nod while reading the phone
  const nod = reduced ? 0 : Math.sin(t * 1.9) * 1.2;
  c.fillStyle = '#f2c8a2';
  c.beginPath();
  c.arc(hx + 1, hy - 50 + nod, 13, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#6b4026';
  c.beginPath();
  c.arc(hx, hy - 53 + nod, 13.5, Math.PI, Math.PI * 2);
  c.fill();
  if (her) {
    c.beginPath();
    c.ellipse(hx - 16, hy - 46 + nod, 4.5, 11, 0.25, 0, Math.PI * 2);
    c.fill();
  }

  // Phone + soft screen glow on face + animated scrolling thumb
  const phoneX = hx + 13;
  const phoneY = hy - 35 + breath * 0.3;
  const glowR = dimCabin ? 26 : 16;
  const glow = c.createRadialGradient(phoneX + 2, phoneY + 4, 2, phoneX + 2, phoneY + 4, glowR);
  glow.addColorStop(0, dimCabin ? 'rgba(180, 255, 248, 0.45)' : 'rgba(200, 255, 248, 0.24)');
  glow.addColorStop(1, 'rgba(180, 255, 248, 0)');
  c.fillStyle = glow;
  c.beginPath();
  c.arc(phoneX + 2, phoneY + 4, glowR, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#1b2234';
  c.beginPath();
  c.roundRect(phoneX - 1, phoneY - 1, 8, 13, 2);
  c.fill();
  c.fillStyle = '#d6fff9';
  c.fillRect(phoneX, phoneY, 6, 11);
  // Hand & scrolling thumb
  const thumbY = reduced ? 0 : Math.sin(t * 6.5) * 1.6;
  c.fillStyle = '#f2c8a2';
  c.beginPath();
  c.arc(phoneX + 1, phoneY + 7 + thumbY, 2.3, 0, Math.PI * 2);
  c.fill();

  // Millie perched next to her human with paws on the window sill, excited as the stop nears
  const mx = 294 + swayX * 0.8;
  const my = 194;
  const excited = p > 0.72 ? 1.55 : 1;
  const headBob = reduced ? 0 : Math.sin(t * 6.5 * excited) * 1.3;
  const earBob = reduced ? 0 : Math.sin(t * 14) * 1.6 * (0.35 + 0.65 * speed);
  const wag = reduced ? 0 : Math.sin(t * 16 * excited) * (0.48 * excited);

  // Wagging tail
  c.save();
  c.translate(mx - 20, my - 4);
  c.rotate(-0.6 + wag);
  c.strokeStyle = '#1b1b1f';
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(-13, -10);
  c.stroke();
  c.restore();

  // Front paws resting eagerly on the sill
  c.fillStyle = '#1b1b1f';
  c.beginPath();
  c.roundRect(mx + 14, my - 4, 8, 7, 3);
  c.roundRect(mx + 22, my - 4, 8, 7, 3);
  c.fill();

  // Sausage body + head + snout
  c.beginPath();
  c.ellipse(mx, my, 22, 11, -0.18, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.roundRect(mx + 10, my - 22 + headBob, 18, 17, 7);
  c.fill();
  c.beginPath();
  c.roundRect(mx + 22, my - 19 + headBob, 13, 9, 4);
  c.fill();

  // Happy panting pink tongue
  if (!reduced) {
    const pant = 2.5 + Math.max(0, Math.sin(t * 9.5)) * 2.5;
    c.fillStyle = '#f27996';
    c.beginPath();
    c.ellipse(mx + 30.5, my - 9.5 + headBob + pant * 0.35, 2.2, pant * 0.65, 0.25, 0, Math.PI * 2);
    c.fill();
  }

  // Perked ear
  c.fillStyle = '#2d2d34';
  c.beginPath();
  c.ellipse(mx + 14, my - 13 + headBob + earBob, 4.5, 8.2, 0.25, 0, Math.PI * 2);
  c.fill();

  // Bright eye (with an occasional blink)
  const blink = !reduced && (t % 3.6) > 3.48;
  c.fillStyle = '#f4f1ea';
  if (blink) {
    c.fillRect(mx + 23.5, my - 16 + headBob, 3.2, 1);
  } else {
    c.beginPath();
    c.arc(mx + 25, my - 16 + headBob, 1.6, 0, Math.PI * 2);
    c.fill();
  }

  // Collar & gently swaying slack red leash to owner's hand
  c.strokeStyle = '#ffb020';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(mx + 12, my - 8 + headBob * 0.5);
  c.lineTo(mx + 21, my - 4 + headBob * 0.5);
  c.stroke();
  const leashSway = reduced ? 0 : Math.sin(t * 5.2) * 2.4 * speed;
  c.strokeStyle = '#d9403a';
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(mx + 14, my - 6 + headBob * 0.5);
  c.quadraticCurveTo((hx + mx) / 2 + leashSway, my + 24 + Math.abs(leashSway) * 0.5, hx + 11, hy - 22);
  c.stroke();
}

/**
 * The metro ride: an L2-style car (stainless, a purple stripe, a vertical grab
 * pole) running through the tunnel, its lights streaking past the window, and
 * pulling into an underground platform as `p` nears 1. The platform's sign
 * just says Metro: the real station stays unnamed.
 */
function drawMetroCutscene(
  c: CanvasRenderingContext2D,
  dpr: number,
  p: number,
  t: number,
  night: boolean,
  reduced: boolean,
) {
  c.save();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

  const speed = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
  const bump = reduced ? 0 : (Math.sin(t * 34) * 0.8 + Math.sin(t * 14) * 0.35) * speed;
  const wx = 26;
  const wy = 22;
  const ww = LOGICAL_W - 52;
  const wh = 172;
  const scroll = p < 0.85 ? p * 1400 : 0.85 * 1400 + (p - 0.85) * 260;

  // 1. Through the window: the tunnel, then the platform sliding in.
  c.save();
  c.beginPath();
  c.roundRect(wx, wy, ww, wh, 18);
  c.clip();
  const tunG = c.createLinearGradient(0, wy, 0, wy + wh);
  tunG.addColorStop(0, '#0a0c12');
  tunG.addColorStop(0.5, '#131620');
  tunG.addColorStop(1, '#0b0d14');
  c.fillStyle = tunG;
  c.fillRect(wx, wy, ww, wh);

  // Tunnel wall: shaded concrete ribs and cable runs, scrolling fast.
  for (let i = -1; i < 12; i++) {
    const rx = wx + ((((i * 60 - scroll * 1.6) % (ww + 60)) + ww + 60) % (ww + 60)) - 30;
    c.fillStyle = '#1b1f2b';
    c.fillRect(rx, wy, 10, wh);
    c.fillStyle = 'rgba(255, 255, 255, 0.04)';
    c.fillRect(rx, wy, 2, wh);
  }
  c.strokeStyle = '#2c3140';
  c.lineWidth = 3;
  for (const cy of [wy + 46, wy + 58, wy + 130]) {
    c.beginPath();
    c.moveTo(wx, cy);
    c.lineTo(wx + ww, cy);
    c.stroke();
  }

  // Occasional trackside signal light zipping past in the dark
  if (p < 0.68) {
    const sigX = wx + ((((240 - scroll * 2.0) % (ww + 360)) + ww + 360) % (ww + 360)) - 60;
    c.fillStyle = 'rgba(60, 230, 140, 0.25)';
    c.beginPath();
    c.arc(sigX, wy + 96, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5eea8c';
    c.beginPath();
    c.arc(sigX, wy + 96, 3.2, 0, Math.PI * 2);
    c.fill();
  }

  // Tunnel lights streaking past (longer the faster the train goes).
  const streak = 10 + 74 * speed;
  for (let i = -1; i < 4; i++) {
    const lx = wx + ((((i * 170 - scroll * 2.2) % (ww + 170)) + ww + 170) % (ww + 170)) - 85;
    c.fillStyle = 'rgba(255, 230, 168, 0.88)';
    c.fillRect(lx, wy + 30, streak, 5);
    c.fillStyle = 'rgba(255, 224, 150, 0.16)';
    c.fillRect(lx - 14, wy + 20, streak + 28, 25);
  }

  // The platform: white tiles with L2 purple band, ceiling light cones, bench & sign.
  if (p > 0.62) {
    const arrive = Math.min(1, (p - 0.62) / 0.38);
    const px = wx + ww - arrive * ww * 1.05;
    c.fillStyle = night ? '#d8dbe2' : '#eceef1';
    c.fillRect(px, wy, ww * 1.4, wh);
    c.strokeStyle = 'rgba(120, 130, 145, 0.24)';
    c.lineWidth = 1;
    c.beginPath();
    for (let gx = 0; gx < ww * 1.4; gx += 14) {
      c.moveTo(px + gx, wy);
      c.lineTo(px + gx, wy + wh);
    }
    for (let gy = wy; gy < wy + wh; gy += 10) {
      c.moveTo(px, gy);
      c.lineTo(px + ww * 1.4, gy);
    }
    c.stroke();

    // Soft ceiling light cones on the tiled wall
    for (let lx = 30; lx < ww * 1.4; lx += 120) {
      const cone = c.createLinearGradient(0, wy + 12, 0, wy + 100);
      cone.addColorStop(0, 'rgba(255, 246, 214, 0.38)');
      cone.addColorStop(1, 'rgba(255, 246, 214, 0)');
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(px + lx, wy + 14);
      c.lineTo(px + lx + 70, wy + 14);
      c.lineTo(px + lx + 92, wy + 100);
      c.lineTo(px + lx - 22, wy + 100);
      c.closePath();
      c.fill();
      c.fillStyle = '#fff6dc';
      c.fillRect(px + lx, wy + 8, 70, 6);
    }

    c.fillStyle = '#9b2d8f';
    c.fillRect(px, wy + 96, ww * 1.4, 14);

    // Platform bench silhouette
    c.fillStyle = '#7d838f';
    c.fillRect(px + 340, wy + 126, 54, 7);
    c.fillRect(px + 348, wy + 133, 5, 20);
    c.fillRect(px + 382, wy + 133, 5, 20);

    // Sign: the red diamond, "Metro" and the line badge.
    const sx = px + 140;
    c.fillStyle = '#14203d';
    c.beginPath();
    c.roundRect(sx, wy + 52, 180, 32, 5);
    c.fill();
    c.save();
    c.translate(sx + 22, wy + 68);
    c.rotate(Math.PI / 4);
    c.fillStyle = '#d52b1e';
    c.fillRect(-9, -9, 18, 18);
    c.restore();
    c.fillStyle = '#f4f1ea';
    c.font = '900 13px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('M', sx + 22, wy + 68.5);
    c.textAlign = 'left';
    c.font = '800 15px system-ui, sans-serif';
    c.fillText('Metro', sx + 42, wy + 68.5);
    c.fillStyle = '#9b2d8f';
    c.beginPath();
    c.roundRect(sx + 100, wy + 58, 30, 20, 4);
    c.fill();
    c.fillStyle = '#f4f1ea';
    c.textAlign = 'center';
    c.font = '800 12px system-ui, sans-serif';
    c.fillText('L2', sx + 115, wy + 68.5);
    c.textAlign = 'left';
    c.font = '700 9px system-ui, sans-serif';
    c.fillText('SORTIDA', sx + 138, wy + 68.5);
    // The platform edge
    c.fillStyle = '#f2c230';
    c.fillRect(px, wy + wh - 18, ww * 1.4, 5);
    c.fillStyle = '#8a8c90';
    c.fillRect(px, wy + wh - 13, ww * 1.4, 13);
  }
  c.restore();

  // 2. The car: stainless walls, pulsing tunnel light sweep, animated L2 route dots, pole, seat.
  c.save();
  c.translate(0, bump);
  c.fillStyle = night ? '#3a4152' : '#c9ced6';
  c.beginPath();
  c.rect(0, -4, LOGICAL_W, LOGICAL_H + 8);
  c.roundRect(wx, wy, ww, wh, 18);
  c.fill('evenodd');

  // Tunnel lamp glow sweeping across the stainless car wall
  if (!reduced && p < 0.72) {
    const sweep = ((scroll * 2.2) % (LOGICAL_W + 180)) - 90;
    const sweepG = c.createLinearGradient(sweep - 50, 0, sweep + 50, 0);
    sweepG.addColorStop(0, 'rgba(255, 232, 175, 0)');
    sweepG.addColorStop(0.5, 'rgba(255, 232, 175, 0.14)');
    sweepG.addColorStop(1, 'rgba(255, 232, 175, 0)');
    c.fillStyle = sweepG;
    c.fillRect(0, wy + wh, LOGICAL_W, LOGICAL_H - wy - wh);
  }

  c.strokeStyle = night ? '#596173' : '#9aa1ab';
  c.lineWidth = 4;
  c.beginPath();
  c.roundRect(wx, wy, ww, wh, 18);
  c.stroke();
  c.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(wx + 30, wy + wh - 12);
  c.lineTo(wx + 92, wy + 14);
  c.stroke();
  c.fillStyle = '#9b2d8f';
  c.fillRect(0, wy + wh + 2, LOGICAL_W, 8);

  // Animated L2 line map strip above the window: stops light up as you approach
  c.fillStyle = '#9b2d8f';
  c.fillRect(150, 7, 260, 3);
  const activeStop = Math.min(8, Math.floor(p * 8.6));
  for (let k = 0; k < 9; k++) {
    const dx = 150 + k * 32.5;
    const isNext = k === activeStop;
    const pulse = isNext && !reduced ? 0.65 + 0.35 * Math.sin(t * 9) : 1;
    c.fillStyle = k < activeStop ? '#a8b0be' : isNext ? `rgba(255, 198, 72, ${pulse.toFixed(2)})` : '#f4f1ea';
    c.beginPath();
    c.arc(dx, 8.5, isNext ? 4.1 : 2.8, 0, Math.PI * 2);
    c.fill();
  }

  // Vertical grab pole by the door.
  c.fillStyle = '#e2e6ea';
  c.fillRect(LOGICAL_W - 92, 0, 6, LOGICAL_H);
  c.fillStyle = 'rgba(0, 0, 0, 0.15)';
  c.fillRect(LOGICAL_W - 87, 0, 1.5, LOGICAL_H);
  // Seat (the metro's moulded seats, in the line's color).
  c.fillStyle = '#7a2370';
  c.beginPath();
  c.roundRect(14, 198, LOGICAL_W - 120, 84, [12, 12, 0, 0]);
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.08)';
  c.fillRect(24, 202, LOGICAL_W - 140, 3);
  c.fillStyle = '#5e1b57';
  c.fillRect(14, 232, LOGICAL_W - 120, 56);

  drawRiders(c, t, speed, p, p < 0.72, reduced);

  c.restore();
  c.restore();
}
