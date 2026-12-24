/*
  Where the delivery marker goes on screen (pure, so node --test can check it): over the recipient
  while they are in view, otherwise at the edge of the screen in their direction. Either way it stays
  clear of the controls and cards, which cover much of the edge on a phone.
*/
export interface ScreenBox { left: number; top: number; right: number; bottom: number }
export interface WaypointTarget {
  /** In front of the camera, so x and y are a real spot on screen. */
  inFront: boolean;
  x: number; y: number;
  /** Which way to look for it, right and down, when it is behind the camera. */
  dirX: number; dirY: number;
}
export interface WaypointSpot { x: number; y: number; offscreen: boolean; angle: number }

/** How near the marker's center may come to the edge of the screen. */
export const EDGE_PAD = { x: 48, top: 64, bottom: 78 } as const;
/** Half the marker's size, with a little air round it. */
export const MARKER_HALF = { x: 40, y: 18 } as const;
const STEP = 6;

const covered = (x: number, y: number, boxes: readonly ScreenBox[]) => boxes.some((b) =>
  x + MARKER_HALF.x > b.left && x - MARKER_HALF.x < b.right && y + MARKER_HALF.y > b.top && y - MARKER_HALF.y < b.bottom);

export function placeWaypoint(t: WaypointTarget, w: number, h: number, boxes: readonly ScreenBox[]): WaypointSpot {
  const { x: padX, top, bottom } = EDGE_PAD;
  if (t.inFront && t.x >= padX && t.x <= w - padX && t.y >= top && t.y <= h - bottom && !covered(t.x, t.y, boxes)) {
    return { x: t.x, y: t.y, offscreen: false, angle: Math.PI / 2 };
  }
  const cx = w * 0.5, cy = h * 0.5;
  let dx = t.inFront ? t.x - cx : t.dirX;
  let dy = t.inFront ? t.y - cy : t.dirY;
  if (Math.hypot(dx, dy) < 1e-3) { dx = 0; dy = 1; }
  const rx = Math.max(1, cx - padX), ry = Math.max(1, Math.min(cy - top, h - bottom - cy));
  let scale = Math.min(rx / Math.max(1e-4, Math.abs(dx)), ry / Math.max(1e-4, Math.abs(dy)));
  // A target in view but under a control: start there, not out at the edge.
  if (t.inFront) scale = Math.min(scale, 1);
  const angle = Math.atan2(dy, dx);
  // In from there toward the middle, to the first place nothing covers.
  const step = STEP / Math.hypot(dx, dy);
  for (let s = scale; s > 0; s -= step) {
    const x = cx + dx * s, y = cy + dy * s;
    if (!covered(x, y, boxes)) return { x, y, offscreen: true, angle };
  }
  return { x: cx + dx * scale, y: cy + dy * scale, offscreen: true, angle };
}
