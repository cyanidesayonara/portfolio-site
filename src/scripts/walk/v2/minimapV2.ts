/*
  Schema-driven minimap for /walk v2, rendering TownMapV2 surfaces, roads, tracks,
  walk-around parcels, barriers, crossings, and anchors onto a top-down plan canvas.
*/
import type { TownMapV2 } from './schema';
import { roadSegmentsV2 } from './worldPhysics';

const PPM = 3;

export class MinimapV2 {
  readonly el: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private plan: HTMLCanvasElement;
  private bounds: TownMapV2['manifest']['worldBounds'];
  private big = false;
  onToggle?: (big: boolean) => void;

  constructor(stage: HTMLElement, private map: TownMapV2) {
    this.el = document.createElement('div');
    this.el.className = 'minimap';
    this.el.innerHTML = '<canvas role="img" aria-label="Map of the v2 town"></canvas><span class="mm-key"><kbd>M</kbd> Map</span>';
    stage.appendChild(this.el);
    this.canvas = this.el.querySelector('canvas')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.el.addEventListener('click', (e) => { e.stopPropagation(); this.toggle(); });
    this.bounds = map.manifest.worldBounds;
    this.plan = this.drawPlan(map);
  }

  get enlarged() { return this.big; }

  toggle(force?: boolean) {
    this.big = force ?? !this.big;
    this.el.classList.toggle('big', this.big);
    this.onToggle?.(this.big);
  }

  private drawPlan(map: TownMapV2) {
    const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = map.manifest.worldBounds;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil((X1 - X0) * PPM);
    cv.height = Math.ceil((Z1 - Z0) * PPM);
    const g = cv.getContext('2d')!;
    const R = (x0: number, z0: number, x1: number, z1: number, col: string) => {
      g.fillStyle = col;
      g.fillRect((Math.min(x0, x1) - X0) * PPM, (Math.min(z0, z1) - Z0) * PPM, Math.abs(x1 - x0) * PPM, Math.abs(z1 - z0) * PPM);
    };

    for (const d of map.districts) {
      for (const s of d.surfaces) R(s.x0, s.z0, s.x1, s.z1, s.mapColor ?? '#cfc3ad');
      for (const r of d.roads) {
        for (const seg of roadSegmentsV2(r)) {
          if (seg.sidewalkLeft) R(seg.sidewalkLeft.x0, seg.sidewalkLeft.z0, seg.sidewalkLeft.x1, seg.sidewalkLeft.z1, '#d8d0c0');
          if (seg.sidewalkRight) R(seg.sidewalkRight.x0, seg.sidewalkRight.z0, seg.sidewalkRight.x1, seg.sidewalkRight.z1, '#d8d0c0');
          R(seg.carriageway.x0, seg.carriageway.z0, seg.carriageway.x1, seg.carriageway.z1, '#58544e');
        }
      }
    }
    for (const tz of map.manifest.tracks) R(X0, tz - 0.5, X1, tz + 0.5, '#3d3a35');
    for (const d of map.districts) {
      for (const c of d.crossings) R(c.x0, c.z0, c.x1, c.z1, c.kind === 'footbridge' ? '#c93b32' : '#9a9384');
      for (const p of d.parcels) R(p.x0, p.z0, p.x1, p.z1, '#7d6e60');
      g.strokeStyle = '#2f6b4f';
      g.lineWidth = Math.max(1.5, 0.35 * PPM);
      for (const b of d.barriers) {
        g.beginPath();
        b.points.forEach(([px, pz], idx) => {
          const sx = (px - X0) * PPM;
          const sz = (pz - Z0) * PPM;
          if (idx === 0) g.moveTo(sx, sz); else g.lineTo(sx, sz);
        });
        g.stroke();
      }
    }
    return cv;
  }

  draw(
    dog: { x: number; z: number; heading: number },
    human: { x: number; z: number },
    camYaw = 0,
    markers?: readonly { x: number; z: number; color: string }[],
  ) {
    const cv = this.canvas;
    const w = (this.big ? 360 : 156) * Math.min(window.devicePixelRatio || 1, 2);
    const h = this.big ? Math.round(w * ((this.bounds.z1 - this.bounds.z0) / (this.bounds.x1 - this.bounds.x0))) : w;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = this.ctx;
    g.clearRect(0, 0, w, h);

    const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = this.bounds;
    const toPlanX = (x: number) => (x - X0) * PPM;
    const toPlanY = (z: number) => (z - Z0) * PPM;

    if (this.big) {
      g.drawImage(this.plan, 0, 0, w, h);
      const sx = w / (X1 - X0);
      const sz = h / (Z1 - Z0);
      const toX = (x: number) => (x - X0) * sx;
      const toY = (z: number) => (z - Z0) * sz;
      for (const d of this.map.districts) {
        for (const a of d.anchors) {
          if (a.kind === 'find' || a.kind === 'hurdle') continue;
          g.fillStyle = a.color ?? '#ffb020';
          g.beginPath();
          g.arc(toX(a.x), toY(a.z), 4, 0, Math.PI * 2);
          g.fill();
        }
      }
      if (markers) {
        for (const m of markers) {
          g.fillStyle = m.color;
          g.beginPath();
          g.arc(toX(m.x), toY(m.z), 4.5, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.fillStyle = '#e5487a';
      g.beginPath(); g.arc(toX(human.x), toY(human.z), 4.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffb020';
      g.beginPath(); g.arc(toX(dog.x), toY(dog.z), 5.5, 0, Math.PI * 2); g.fill();
      return;
    }

    const span = 58 * PPM;
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(camYaw);
    g.scale(w / span, h / span);
    g.drawImage(this.plan, -toPlanX(dog.x), -toPlanY(dog.z));
    if (markers) {
      for (const m of markers) {
        g.fillStyle = m.color;
        g.beginPath();
        g.arc((m.x - dog.x) * PPM, (m.z - dog.z) * PPM, 4.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.fillStyle = '#e5487a';
    g.beginPath(); g.arc((human.x - dog.x) * PPM, (human.z - dog.z) * PPM, 4.5, 0, Math.PI * 2); g.fill();
    g.restore();

    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(camYaw - dog.heading + Math.PI);
    g.fillStyle = '#ffb020';
    g.strokeStyle = '#151824';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3.5); g.lineTo(-5.5, 6);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
}
