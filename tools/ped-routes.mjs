/*
  Walks every pedestrian path on /walk through the running game's colliders and, where one runs
  through scenery, finds a way around. Writes src/scripts/walk/data/ped-routes.json, which level.ts
  uses in place of the drawn path as long as that path has not been edited since. Run it after
  moving scenery (and after tools/solid-audit.mjs and tools/clutter-spots.mjs):

    npx astro build && npx astro preview --port 4321   (in another terminal)
    node tools/ped-routes.mjs            route and write
    node tools/ped-routes.mjs --check    only list where walkers still touch something

  Needs Playwright with a Chromium.
*/
import { createRequire } from 'node:module';
import fs from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const CHECK = process.argv.includes('--check');
const OUT = new URL('../src/scripts/walk/data/ped-routes.json', import.meta.url);
const PAGES = 3;

/** Runs in the page: routes the paths whose number is `part` modulo `parts`. */
function route([part, parts, check]) {
  const w = window.__walk, L = w.level;
  w.fx.render = () => {};
  const R = 0.32, C = 0.4, out = [];
  // Millie stands in for the walker: go there only when a district around the spot is not built.
  const gap = (b, x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));
  const load = (x, z) => {
    const missing = () => L.districts.some((d) => !d.built && d.build && gap(d.bounds, x, z) < 20);
    if (!missing()) return;
    w.teleport(x, z);
    // Build what is round the spot to the end, however slow the machine: a half-built district has no colliders yet.
    for (const _ of w.streamer.warm(x, z));
    for (let i = 0; i < 40 && missing(); i++) w.tick(10);
    if (missing()) throw new Error(`not built round ${x}, ${z}`);
  };
  const push = (x, z, r) => { const p = { x, z }; w.collide(p, r, L.floor(x, z, 0.5)); return Math.hypot(p.x - x, p.z - z); };
  const free = (x, z, r = R) => push(x, z, r) < 0.01;
  const clear = (a, b, r = R) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2));
    for (let i = 0; i <= n; i++) {
      const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n;
      if (!free(x, z, r)) return false;
    }
    return true;
  };
  const nearestFree = (p) => {
    if (free(...p)) return p;
    for (let d = 0.3; d < 8; d += 0.3) for (let k = 0; k < 24; k++) {
      const a = k / 24 * Math.PI * 2, q = [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d];
      if (free(...q)) return q;
    }
    return null;
  };
  // A* on a grid along the leg, then straightened wherever the way is clear.
  const find = (a, b, M = 16) => {
    const x0 = Math.min(a[0], b[0]) - M, z0 = Math.min(a[1], b[1]) - M;
    const nx = Math.ceil((Math.abs(a[0] - b[0]) + 2 * M) / C), nz = Math.ceil((Math.abs(a[1] - b[1]) + 2 * M) / C);
    const pos = (i) => [x0 + (i % nx) * C, z0 + Math.floor(i / nx) * C], ok = new Map();
    const open = (i) => { let v = ok.get(i); if (v === undefined) { const [x, z] = pos(i); v = free(x, z); ok.set(i, v); } return v; };
    const cell = (p) => {
      let best = -1, bd = 1e9; const cx = Math.round((p[0] - x0) / C), cz = Math.round((p[1] - z0) / C);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = cx + i + (cz + j) * nx, d = Math.hypot(i, j); if (d < bd && open(k)) { bd = d; best = k; } }
      return best;
    };
    const s = cell(a), t = cell(b);
    if (s < 0 || t < 0) return null;
    const g = new Map([[s, 0]]), from = new Map(), done = new Set(), buckets = [];
    const [tx, tz] = pos(t), h = (i) => { const [x, z] = pos(i); return Math.hypot(x - tx, z - tz); };
    const add = (i, f) => { (buckets[Math.floor(f * 5)] ??= []).push(i); };
    add(s, h(s));
    for (let b2 = 0; b2 < buckets.length; b2++) while (buckets[b2]?.length) {
      const i = buckets[b2].pop();
      if (done.has(i)) continue;
      done.add(i);
      if (i === t) {
        const line = [b]; let c = t;
        while (c !== s) { line.push(pos(c)); c = from.get(c); }
        line.push(a); line.reverse();
        const kept = [a]; let k = 0;
        while (k < line.length - 1) { let j = line.length - 1; while (j > k + 1 && !clear(line[k], line[j])) j--; kept.push(line[j]); k = j; }
        return kept;
      }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const X = i % nx + dx, Z = Math.floor(i / nx) + dz, k = X + Z * nx;
        if (X < 0 || Z < 0 || X >= nx || Z >= nz || done.has(k) || !open(k)) continue;
        if (dx && dz && (!open(i + dx) || !open(i + dz * nx))) continue;
        const [ax, az] = pos(i), [bx, bz] = pos(k);
        if (Math.abs(L.floor(ax, az, 0.5) - L.floor(bx, bz, 0.5)) > 0.45) continue;
        const v = g.get(i) + C * Math.hypot(dx, dz);
        if (v < (g.get(k) ?? 1e9)) { g.set(k, v); from.set(k, i); add(k, v + h(k)); }
      }
      if (done.size > 60000) return null;
    }
    return null;
  };
  const r2 = (n) => Math.round(n * 100) / 100;
  L.pedPaths.forEach((path, pi) => {
    if (pi % parts !== part) return;
    const src = check ? path : L.pedSources[pi];
    const line = [], bad = [];
    let changed = false;
    const stops = src.map((p) => { load(p[0], p[1]); const q = check ? [p[0], p[1]] : nearestFree([p[0], p[1]]); if (!q) bad.push(`stop ${p}`); else if (q[0] !== p[0] || q[1] !== p[1]) changed = true; return q ?? [p[0], p[1]]; });
    line.push([...stops[0].map(r2)]);
    for (let k = 0; k + 1 < stops.length; k++) {
      const [a, b] = [stops[k], stops[k + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 24));
      let prev = a;
      for (let j = 1; j <= n; j++) {
        let q = [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n];
        load((prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2);
        if (check) { if (!clear(prev, q, 0.22)) bad.push(`near ${prev.map(r2)} to ${q.map(r2)}`); prev = q; continue; }
        if (j < n) q = nearestFree(q) ?? q;
        if (!clear(prev, q)) {
          changed = true;
          let via = find(prev, q);
          // No way to this point (it may lie over water): look wider, for the leg's end itself.
          if (!via) { q = b; j = n; via = find(prev, q, 32); }
          if (!via) bad.push(`no way ${prev.map(r2)} to ${q.map(r2)}`);
          else for (const v of via.slice(1, -1)) line.push([r2(v[0]), r2(v[1]), 1]);
        }
        line.push(j < n ? [r2(q[0]), r2(q[1]), 1] : q.map(r2));
        prev = q;
      }
    }
    // Drop in-between points that lie on a straight line.
    const keep = line.filter((p, i) => {
      if (!p[2]) return true;
      const a = line[i - 1], b = line[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / d > 0.02;
    });
    out.push({ pi, changed, from: src.map((p) => [r2(p[0]), r2(p[1])]), line: keep, bad });
  });
  return out;
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const parts = await Promise.all(Array.from({ length: PAGES }, async (_, i) => {
  const page = await browser.newPage({ viewport: { width: 200, height: 120 } });
  await page.goto(`http://127.0.0.1:${process.env.PORT ?? 4321}/walk?walktest&fx=off`);
  await page.waitForFunction(() => window.__walk && window.__walk.goals, null, { timeout: 120000 });
  return page.evaluate(route, [i, PAGES, CHECK]);
}));
await browser.close();
const all = parts.flat().sort((a, b) => a.pi - b.pi);
for (const r of all) if (r.bad.length) console.log(`path ${r.pi}: ${r.bad.length} ${r.bad.slice(0, 3).join('; ')}`);
if (!CHECK) {
  const routed = all.filter((r) => r.changed && !r.bad.some((b) => b.startsWith('no way')));
  fs.writeFileSync(OUT, `[\n${routed.map((r) => `  ${JSON.stringify({ from: r.from, line: r.line })}`).join(',\n')}\n]\n`);
  console.log(`${routed.length} of ${all.length} paths routed around scenery`);
} else if (!all.some((r) => r.bad.length)) console.log('every path is clear');
