/*
  Finds colliders on /walk that move when a district is built again. Districts are torn down and
  rebuilt as Millie comes and goes, so anything placed with the shared random numbers (r()) lands
  somewhere else on every visit, sometimes in a walker's way. Take it from the place instead.

    npx astro build && npx astro preview --port 4321   (in another terminal)
    node tools/rebuild-audit.mjs

  Needs Playwright with a Chromium. It builds every district that streams three times and compares
  the colliders. Exits with an error if any differ.
*/
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const PAGES = 3;

/** Runs in the page: the districts whose number is `part` modulo `parts`. */
function rebuild([part, parts]) {
  const w = window.__walk, G = w.level.grid, out = [];
  w.fx.render = () => {};
  const tearDown = (d) => { d.unload(); G.removeDistrict(d.id); d.built = d.baked = false; };
  const colliders = (d) => {
    const all = new Set();
    for (const c of G.cells.values()) for (const q of [...c.boxes, ...c.circles]) {
      if (q.district === d.id) all.add(`${q.kind} ${(q.r ? [q.x, q.z, q.r] : [q.x0, q.x1, q.z0, q.z1]).map((n) => n.toFixed(2)).join(' ')}`);
    }
    return all;
  };
  // Finish what the streamer is in the middle of first.
  for (const _ of w.streamer.warm(w.dog.x, w.dog.z));
  w.level.districts.filter((d) => d.build && d.unload).forEach((d, i) => {
    if (i % parts !== part) return;
    const runs = [0, 1, 2].map(() => {
      if (d.built) tearDown(d);
      for (const _ of d.build());
      d.built = true;
      return colliders(d);
    });
    tearDown(d);
    const moved = [...new Set(runs.flatMap((r) => [...r]))].filter((q) => !runs.every((r) => r.has(q)));
    out.push({ id: d.id, count: runs[0].size, moved });
  });
  return out;
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const all = (await Promise.all(Array.from({ length: PAGES }, async (_, i) => {
  const page = await browser.newPage({ viewport: { width: 200, height: 120 } });
  await page.goto(`http://127.0.0.1:${process.env.PORT ?? 4321}/walk?walktest&fx=off`);
  await page.waitForFunction(() => window.__walk && window.__walk.goals, null, { timeout: 120000 });
  return page.evaluate(rebuild, [i, PAGES]);
}))).flat();
await browser.close();
const bad = all.filter((d) => d.moved.length);
for (const d of bad) console.log(`${d.id}: ${d.moved.length} places for colliders that move, such as ${d.moved.slice(0, 3).join('; ')}`);
console.log(`${all.length} districts, ${all.reduce((n, d) => n + d.count, 0)} colliders, ${bad.length ? `${bad.length} districts differ` : 'the same on every build'}`);
if (bad.length) process.exitCode = 1;
