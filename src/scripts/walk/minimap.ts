/*
  The minimap: a top-down plan of the level drawn once from the level data,
  with live markers on top. Small in the corner (centered on Millie, sea up,
  like the street camera), or the whole town when enlarged with [M].
*/
import { t } from '../../i18n/game';
import { standing } from './sideWalls';
import { COAST_HALF, COAST_WORLD } from './coastGeom';
import { BRIDGES, C31, C31_LINE, SIDE_ROAD, deckOf } from './c31Geom';
import { HARBOR_END, HARBOR_ROADS, TOWN_ROADS } from './townRoadsGeom';
import { BRIDGE_LINE, COAST_ROUND, JETTY_ROWS, LOOP_LINE, TOWER_HOUSE, YARD2_HALL } from './farCoastGeom';
import { XEM_BODY, XEM_HALL, XEM_TOWERS } from './xemeneiesGeom';
import type { Level } from './level';

export interface MapMarker {
  x: number;
  z: number;
  color: string;
  label?: string;
  /** Shorter name for the small map. */
  short?: string;
  kind: 'stop' | 'quest' | 'threat' | 'place' | 'train';
}

const PPM = 4; // plan pixels per meter

const C = {
  track: '#3d3a35', building: '#7d6e60', pavilion: '#5b4a3c', wall: '#4d463e', fence: '#2f6b4f',
};

export class Minimap {
  readonly el: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private plan: HTMLCanvasElement;
  private bounds: Level['layout']['mapBounds'];
  private big = false;
  onToggle?: (big: boolean) => void;

  constructor(stage: HTMLElement, level: Level) {
    this.el = document.createElement('div');
    this.el.className = 'minimap';
    this.el.innerHTML = `<canvas role="img" aria-label="${t('Map of the seafront and town')}"></canvas><span class="mm-key"><kbd>M</kbd> ${t('Map')}</span>`;
    stage.appendChild(this.el);
    this.canvas = this.el.querySelector('canvas')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.el.addEventListener('click', (e) => { e.stopPropagation(); this.toggle(); });
    this.bounds = level.layout.mapBounds;
    this.plan = this.drawPlan(level);
  }

  get enlarged() { return this.big; }

  toggle(force?: boolean) {
    this.big = force ?? !this.big;
    this.el.classList.toggle('big', this.big);
    this.onToggle?.(this.big);
  }

  private drawPlan(level: Level) {
    const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = level.layout.mapBounds;
    const cv = document.createElement('canvas');
    cv.width = (X1 - X0) * PPM;
    cv.height = (Z1 - Z0) * PPM;
    const g = cv.getContext('2d')!;
    const R = (x0: number, z0: number, x1: number, z1: number, col: string) => {
      g.fillStyle = col;
      g.fillRect((Math.min(x0, x1) - X0) * PPM, (Math.min(z0, z1) - Z0) * PPM, Math.abs(x1 - x0) * PPM, Math.abs(z1 - z0) * PPM);
    };
    // Zones from the layout data (sea, beach, boardwalk, promenade, rail, Rambla, town, pipicà, underpass, pier).
    for (const z of level.layout.zones) {
      if (z.shape === 'ring') {
        const rOut = Math.min(z.x1 - z.x0, z.z1 - z.z0) / 2, rIn = z.rIn ?? 0;
        g.strokeStyle = z.mapColor;
        g.lineWidth = (rOut - rIn) * PPM;
        g.beginPath();
        g.arc(((z.x0 + z.x1) / 2 - X0) * PPM, ((z.z0 + z.z1) / 2 - Z0) * PPM, ((rOut + rIn) / 2) * PPM, 0, Math.PI * 2);
        g.stroke();
        continue;
      }
      R(z.x0, z.z0, z.x1, z.z1, z.mapColor);
      if (z.id === 'rail') for (const tz of level.layout.tracks) R(X0, tz - 0.4, X1, tz + 0.4, C.track);
    }
    const way = (lines: readonly (readonly (readonly [number, number])[])[], w: number, col: string) => {
      g.strokeStyle = col;
      g.lineWidth = w * PPM;
      g.beginPath();
      for (const l of lines) l.forEach(([x, z], i) => { if (i) g.lineTo((x - X0) * PPM, (z - Z0) * PPM); else g.moveTo((x - X0) * PPM, (z - Z0) * PPM); });
      g.stroke();
    };
    // The motorway with its verges, and the street along it (c31Geom.ts).
    g.fillStyle = '#62584c';
    g.beginPath();
    const near = C31_LINE.filter(([x]) => x < 432);
    near.forEach(([x, z], i) => { if (i) g.lineTo((x - X0) * PPM, (z - Z0) * PPM); else g.moveTo((x - X0) * PPM, (z - Z0) * PPM); });
    g.lineTo((432 - X0) * PPM, cv.height); g.lineTo(0, cv.height);
    g.fill();
    way([C31_LINE], 20, '#7a9a5e');
    way([C31_LINE], C31.half * 2, '#5a564c');
    way([SIDE_ROAD], 5.8, '#6d6a66');
    { const c = BRIDGES.find((b) => !b.walk)!; R(c.x - 2.9, 335, c.x + 2.9, 372, '#6d6a66'); } // Carrer de Pau Claris goes over it
    for (const b of BRIDGES) if (b.walk) { const d = deckOf(b); R(d.x0, d.z0 - 3, d.x1, d.z1, '#bdb19e'); }
    // The streets' roadways (townRoadsGeom.ts).
    for (const r of [...TOWN_ROADS, ...HARBOR_ROADS]) R(r.x0, r.z0, r.x1, r.z1, '#6d6a66');
    R(HARBOR_END.x - HARBOR_END.out, HARBOR_END.z - HARBOR_END.out, HARBOR_END.x + HARBOR_END.out, HARBOR_END.z + HARBOR_END.out, '#6d6a66');
    // Carrer d'Eduard Maristany along the coast.
    way([COAST_WORLD, LOOP_LINE, BRIDGE_LINE], COAST_HALF * 2, '#6d6a66');
    const disc = (x: number, z: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc((x - X0) * PPM, (z - Z0) * PPM, r * PPM, 0, Math.PI * 2); g.fill(); };
    disc(COAST_ROUND.x, COAST_ROUND.z, COAST_ROUND.out, '#6d6a66');
    disc(COAST_ROUND.x, COAST_ROUND.z, COAST_ROUND.island, '#7a9a5e');
    // Out there, what is not in the layout data: the jetty's houses, the yard's hall, the tower house and the power station.
    for (const b of [...JETTY_ROWS, YARD2_HALL, XEM_HALL]) R(b.x0, b.z0, b.x1, b.z1, C.building);
    { const T = TOWER_HOUSE; R(T.x0, T.z1 - T.wing, T.x1, T.z1, C.building); R(T.x0, T.z0, T.x0 + T.wing, T.z1, C.building); R(T.x1 - T.wing, T.z0 + 9, T.x1, T.z1, C.building); }
    for (const x of XEM_TOWERS) { R(x - XEM_BODY.w, XEM_BODY.z - XEM_BODY.d + 2, x + XEM_BODY.w, XEM_BODY.z + XEM_BODY.d - 2, C.building); disc(x, XEM_BODY.z, 3.4, '#5b4a3c'); }
    // The swim zone's buoy line.
    const S = level.layout.swim;
    g.fillStyle = '#ff7a2a';
    for (const [x0, z0, x1, z1] of [[S.x0, S.z, S.x1, S.z], [S.x0, S.shoreZ, S.x0, S.z], [S.x1, S.shoreZ, S.x1, S.z]]) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      for (let d = 0; d <= len; d += 2.5) {
        const t = d / len;
        g.beginPath();
        g.arc((x0 + (x1 - x0) * t - X0) * PPM, (z0 + (z1 - z0) * t - Z0) * PPM, 0.5 * PPM, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Buildings, pavilions and landmarks from the layout data.
    for (const d of level.layout.districts) {
      for (const b of standing(d.blocks)) R(b.x0, b.z0, b.x1, b.z1, C.building);
      for (const p of d.pavilions) R(p.x - p.w / 2, p.z0, p.x + p.w / 2, p.z1, C.pavilion);
      for (const lm of d.landmarks) R(lm.x0, lm.z0, lm.x1, lm.z1, C.building);
    }
    // Non-building colliders: walls, fences, kiosks and containers.
    for (const b of level.boxes) {
      const col = b.kind === 'wall' ? C.wall
        : b.kind === 'fence' || b.kind === 'rail' ? C.fence
        : b.kind === 'kiosk' || b.kind === 'containers' ? C.wall
        : null;
      if (col) R(b.x0, b.z0, b.x1, b.z1, col);
    }
    // A soft edge so the plan reads as a plan.
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, cv.width - 2, cv.height - 2);
    return cv;
  }

  /** Redraw. `heading` is Millie's heading (radians, world XZ). */
  draw(dog: { x: number; z: number; heading: number }, human: { x: number; z: number }, markers: MapMarker[], camYaw = 0) {
    const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = this.bounds;
    const cv = this.canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#16233f';
    g.fillRect(0, 0, w, h);

    // World → canvas.
    // The small map turns with the follow camera (what's ahead is up); the big one stays sea-up.
    const yaw = this.big ? 0 : camYaw;
    const cosY = Math.cos(-yaw), sinY = Math.sin(-yaw);
    let scale: number, cx: number, cz: number, sx: number, sy: number;
    if (this.big) {
      scale = Math.min(w / (X1 - X0), h / (Z1 - Z0));
      cx = (X0 + X1) / 2; cz = (Z0 + Z1) / 2; sx = w / 2; sy = h / 2;
    } else {
      scale = w / 64; // 64 m across
      cx = dog.x; cz = dog.z; sx = w / 2; sy = h / 2 + 4 * scale; // a little more of what's ahead
    }
    const tf = (x: number, z: number) => {
      const dx = (x - cx) * scale, dz = (z - cz) * scale;
      return { x: sx + dx * cosY - dz * sinY, y: sy + dx * sinY + dz * cosY };
    };
    g.imageSmoothingEnabled = true;
    g.save();
    g.translate(sx, sy);
    g.rotate(-yaw);
    g.drawImage(this.plan, (X0 - cx) * scale, (Z0 - cz) * scale, (X1 - X0) * scale, (Z1 - Z0) * scale);
    g.restore();
    // Small map: only the nearest couple of pavilions get a name, so labels never pile up.
    const named = new Set<MapMarker>();
    if (!this.big) {
      markers.filter((m) => m.kind === 'stop' && Math.hypot(m.x - dog.x, m.z - dog.z) < 22)
        .sort((a, b) => Math.hypot(a.x - dog.x, a.z - dog.z) - Math.hypot(b.x - dog.x, b.z - dog.z))
        .slice(0, 2).forEach((m) => named.add(m));
    }

    const r = (this.big ? 5 : 4.5) * dpr;
    const font = (size: number) => `800 ${Math.round(size * dpr)}px "Bricolage Grotesque", system-ui, sans-serif`;
    const labels: { x: number; y: number; text: string; color: string; prio: number }[] = [];
    const markerBoxes: { x0: number; y0: number; x1: number; y1: number }[] = [];

    for (const m of markers) {
      const { x, y } = tf(m.x, m.z);
      if (!this.big && (x < -10 || y < -10 || x > w + 10 || y > h + 10)) {
        // Off the small map: an edge pip for threats and stops so you can head there.
        if (m.kind === 'threat' || m.kind === 'quest') {
          const cx = Math.max(6 * dpr, Math.min(w - 6 * dpr, x)), cy = Math.max(6 * dpr, Math.min(h - 6 * dpr, y));
          g.fillStyle = m.color;
          g.beginPath(); g.arc(cx, cy, 3 * dpr, 0, Math.PI * 2); g.fill();
        }
        continue;
      }
      g.lineWidth = 1.5 * dpr;
      g.strokeStyle = '#0b1430';
      g.fillStyle = m.color;
      if (m.kind === 'train') {
        g.save(); g.translate(x, y); g.rotate(-yaw);
        g.fillRect(-30 * scale, -1.6 * scale, 60 * scale, 3.2 * scale);
        g.strokeRect(-30 * scale, -1.6 * scale, 60 * scale, 3.2 * scale);
        g.restore();
      } else if (m.kind === 'quest') {
        // A "!" lozenge.
        g.beginPath();
        g.moveTo(x, y - r * 1.4); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.4); g.lineTo(x - r, y); g.closePath();
        g.fill(); g.stroke();
        g.fillStyle = '#0b1430';
        g.font = font(this.big ? 10 : 9);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('!', x, y + 0.5 * dpr);
      } else if (m.kind === 'threat') {
        g.beginPath(); g.arc(x, y, r * 1.1, 0, Math.PI * 2); g.fill(); g.stroke();
        g.strokeStyle = m.color; g.globalAlpha = 0.45;
        g.beginPath(); g.arc(x, y, r * 2, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 1;
      } else {
        g.beginPath(); g.arc(x, y, m.kind === 'stop' ? r : r * 0.8, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      if (m.kind !== 'train') {
        const mr = r * 1.1;
        markerBoxes.push({ x0: x - mr, y0: y - mr, x1: x + mr, y1: y + mr });
      }
      if (m.label && (this.big || named.has(m))) {
        const prio = m.kind === 'place' ? 0 : m.kind === 'stop' ? 1 : m.kind === 'quest' ? 2 : 3;
        labels.push({ x, y, text: t(this.big ? (m.short ?? m.label) : m.short ?? m.label), color: m.color, prio });
      }
    }

    // Millie and her human.
    const hp = tf(human.x, human.z), hx = hp.x, hz = hp.y;
    g.fillStyle = '#f4f1ea'; g.strokeStyle = '#0b1430'; g.lineWidth = 1.5 * dpr;
    g.beginPath(); g.arc(hx, hz, r * 0.7, 0, Math.PI * 2); g.fill(); g.stroke();
    const dp = tf(dog.x, dog.z);
    g.save();
    g.translate(dp.x, dp.y);
    g.rotate(dog.heading - yaw);
    const s = r * 1.5;
    g.beginPath();
    g.moveTo(s * 1.2, 0); g.lineTo(-s * 0.8, s * 0.75); g.lineTo(-s * 0.35, 0); g.lineTo(-s * 0.8, -s * 0.75); g.closePath();
    g.fillStyle = '#ffb020'; g.fill(); g.stroke();
    g.restore();

    // Labels last, on top, nudged apart with marker-aware collision avoidance.
    if (labels.length) {
      labels.sort((a, b) => a.prio - b.prio);
      g.font = font(this.big ? 11 : 9.5);
      g.textAlign = 'left'; g.textBaseline = 'middle';
      const placed: { x0: number; y0: number; x1: number; y1: number }[] = [...markerBoxes];
      const padX = 4 * dpr, padY = 2 * dpr;
      const hit = (b: { x0: number; y0: number; x1: number; y1: number }) => placed.some((p) => b.x0 < p.x1 && b.x1 > p.x0 && b.y0 < p.y1 && b.y1 > p.y0);
      for (const l of labels) {
        const tw = g.measureText(l.text).width, th = (this.big ? 14 : 12) * dpr, gap = r + 4 * dpr;
        const spots = [
          { x: l.x + gap, y: l.y },
          { x: l.x - gap - tw, y: l.y },
          { x: l.x - tw / 2, y: l.y - th - 2 * dpr },
          { x: l.x - tw / 2, y: l.y + th + 2 * dpr },
          { x: l.x + gap, y: l.y - th },
          { x: l.x - gap - tw, y: l.y - th },
          { x: l.x + gap, y: l.y + th },
          { x: l.x - gap - tw, y: l.y + th },
        ].map((p) => ({ x: Math.max(4 * dpr, Math.min(w - tw - 4 * dpr, p.x)), y: Math.max(th / 2 + 2 * dpr, Math.min(h - th / 2 - 2 * dpr, p.y)) }));
        const spot = spots.find((p) => !hit({ x0: p.x - padX, y0: p.y - th / 2 - padY, x1: p.x + tw + padX, y1: p.y + th / 2 + padY }));
        if (!spot) continue;
        const x = spot.x, y = spot.y;
        placed.push({ x0: x - padX, y0: y - th / 2 - padY, x1: x + tw + padX, y1: y + th / 2 + padY });
        g.lineWidth = 3.5 * dpr; g.strokeStyle = 'rgba(11,20,48,0.9)';
        g.strokeText(l.text, x, y);
        g.fillStyle = '#f4f1ea';
        g.fillText(l.text, x, y);
      }
    }
  }
}
