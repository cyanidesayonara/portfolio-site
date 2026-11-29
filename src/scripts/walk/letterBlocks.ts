/*
  Pure helper for solid 3D lettering: turn a bitmap mask (text drawn on a canvas, thresholded)
  into as few axis-aligned rectangles as possible, so the letters can be extruded as boxes and
  merged into one mesh. Free of Three.js and the DOM so node --test can exercise it.
*/

export interface PixelRect { x0: number; x1: number; y0: number; y1: number }

/**
 * Cover every set pixel of a w x h mask (row-major, nonzero = set) with rectangles: each row is
 * split into runs, and a run that exactly matches one in the row above extends it downward.
 * Rectangles are half-open: x0 <= x < x1, y0 <= y < y1.
 */
export function maskToRects(mask: ArrayLike<number>, w: number, h: number): PixelRect[] {
  const done: PixelRect[] = [];
  let open = new Map<string, PixelRect>();
  for (let y = 0; y < h; y++) {
    const next = new Map<string, PixelRect>();
    let x = 0;
    while (x < w) {
      if (!mask[y * w + x]) { x++; continue; }
      const x0 = x;
      while (x < w && mask[y * w + x]) x++;
      const key = `${x0},${x}`;
      const prev = open.get(key);
      if (prev) {
        prev.y1 = y + 1;
        open.delete(key);
        next.set(key, prev);
      } else {
        next.set(key, { x0, x1: x, y0: y, y1: y + 1 });
      }
    }
    for (const r of open.values()) done.push(r);
    open = next;
  }
  for (const r of open.values()) done.push(r);
  return done;
}
