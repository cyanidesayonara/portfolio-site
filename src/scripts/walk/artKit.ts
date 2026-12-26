/* Canvas helpers for the street art (streetArt.ts, graffiti.ts): discs, ovals, smooth blobs, strokes and a fish. */
export type G = CanvasRenderingContext2D;
export type P2 = [number, number];
export const TAU = Math.PI * 2;
export const disc = (g: G, x: number, y: number, r: number, c?: string) => { if (c) g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
export const oval = (g: G, x: number, y: number, rx: number, ry: number, a = 0, c?: string) => { if (c) g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
export const poly = (g: G, pts: P2[], c: string) => { g.fillStyle = c; g.beginPath(); for (const p of pts) g.lineTo(...p); g.fill(); };
/** Smooth closed shape through points (midpoint quadratics). */
export const blob = (g: G, pts: P2[], c: string) => {
  const m = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(...m(pts[pts.length - 1], pts[0]));
  pts.forEach((p, i) => g.quadraticCurveTo(...p, ...m(p, pts[(i + 1) % pts.length])));
  g.fill();
};
export const curve = (g: G, w: number, c: string, d: string) => {
  g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D(d));
};
export const fish = (g: G, x: number, y: number, s: number, dir: 1 | -1, body: string, back: string) => {
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  blob(g, [[-34, 0], [-10, -13], [20, -11], [40, 0], [20, 11], [-10, 13]], body);
  blob(g, [[-32, -2], [-10, -13], [20, -11], [38, -1], [10, -4]], back);
  blob(g, [[-28, 0], [-50, -15], [-44, 0], [-50, 15]], back);
  disc(g, 27, -2, 3, '#101820');
  g.strokeStyle = back; g.lineWidth = 1.6; g.beginPath(); g.arc(12, 0, 9, -1, 1); g.stroke();
  g.restore();
};
