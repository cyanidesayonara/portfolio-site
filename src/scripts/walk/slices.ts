/*
  Heavy work inside one step of a district's build (a normal map, thousands of grass tufts) runs
  in slices, so streaming a district in never holds up a frame. The build step calls sliced() and
  carries on; the streamer runs the slices, a few per frame, before it takes the build's next
  step. So by the time a later step, or the screen, needs the result, it is there.
  Anywhere else (the loading screen, tests) sliced() does the work on the spot.
*/
type Work = Generator<void, void, void>;

const queue: Work[] = [];
let collecting = false;

export function sliced(work: Work): void {
  if (collecting) queue.push(work);
  else while (!work.next().done);
}

/** Take one step of a build, putting off the sliced work it asks for. True when the build is done. */
export function stepBuild(g: Generator<void, unknown, void>): boolean {
  collecting = true;
  try { return !!g.next().done; } finally { collecting = false; }
}

/** Run one slice of what was put off. False when there is none left. */
export function stepSlices(): boolean {
  if (!queue.length) return false;
  if (queue[0].next().done) queue.shift();
  return true;
}

export const hasSlices = () => queue.length > 0;

export function finishSlices(): void { while (stepSlices()); }
