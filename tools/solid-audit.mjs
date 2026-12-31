/*
  Finds scenery on /walk that is drawn at Millie's height but does not block her, and writes
  colliders for it to src/scripts/walk/data/solids.json. Run it after adding or moving scenery:

    npx astro build && npx astro preview --port 4321   (in another terminal)
    node tools/solid-audit.mjs                          list and write
    node tools/solid-audit.mjs --check                  only list what the written file misses

  Needs Playwright with a Chromium. It samples every static mesh between 0.28 m and 0.95 m above
  the floor into 0.2 m cells and keeps the cells where the game's own collide() lets a small body
  stand. Every spot is sampled in two separate loads of the page, and only what both saw counts:
  anything that moves drops out, and so do seated customers, who sit elsewhere on every load.
  Before sampling, every district round the spot is built to the end, and the run stops with an error
  if one is not, so the result does not depend on the machine's speed or the order of the spots.
*/
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const CHECK = process.argv.includes('--check');
const URL_ = `http://127.0.0.1:${process.env.PORT ?? 4321}/walk?walktest&fx=off`;
const OUT = new URL('../src/scripts/walk/data/solids.json', import.meta.url);
const LOADS = 2, PAGES = 2, STEP = 60, CELL = 0.2;
const spots = [];
// Out to every edge Millie can reach: the far side of the port, Gorg and Ronda, and the end of the pier.
for (let x = -240; x <= 480; x += STEP) for (let z = -90; z <= 270; z += STEP) spots.push([x, z]);
spots.push([520, -90]); // the end of the port's pier

function sample([X, Z, C, check]) {
  const w = window.__walk, R = 31;
  const V = w.camera.position.constructor, a = new V(), b = new V(), c = new V(), q = new V();
  // Props that Millie knocks over (topple.ts) must stay reachable, so they get no colliders.
  const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible || n.userData.detail || n.name === 'toppleProps') return false; return true; };
  const named = (o) => { for (let n = o; n; n = n.parent) if (n.name) return true; return false; };
  if (!check) w.level.grid.removeDistrict('solids');
  // Nothing here looks at the picture, and drawing it is slow.
  w.fx.render = () => {};
  const pass = () => {
    const S = new Map(), free = new Map();
    const pt = (x, y, z) => {
      if (Math.abs(x - X) > R || Math.abs(z - Z) > R) return;
      const f = w.level.floor(x, z, y);
      if (y < f + 0.28 || y > f + 2.2) return;
      const ix = Math.round(x / C), iz = Math.round(z / C), k = `${ix},${iz},${Math.round(f)}`;
      const s = S.get(k);
      if (s) { s.lo = Math.min(s.lo, y - f); s.hi = Math.max(s.hi, y); return; }
      let ok = free.get(k);
      if (ok === undefined) {
        const t = { x: ix * C, z: iz * C, y: f };
        w.level.clampBounds(t);
        const inside = Math.hypot(t.x - ix * C, t.z - iz * C) < 0.3; // Farther past the bounds Millie cannot touch it.
        t.x = ix * C; t.z = iz * C;
        w.collide(t, 0.14, f);
        ok = inside && Math.hypot(t.x - ix * C, t.z - iz * C) < 1e-6 && w.level.surface(x, z, f) !== 'water';
        free.set(k, ok);
      }
      if (ok) S.set(k, { ix, iz, f, lo: y - f, hi: y });
    };
    w.scene.updateMatrixWorld(true);
    w.scene.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || !shown(o) || !named(o)) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m.isShaderMaterial || (m.transparent && m.opacity < 0.5) || m.alphaTest > 0) return;
      const g = o.geometry, P = g.attributes.position;
      if (!P) return;
      const ix = g.index, n = Math.min(ix ? ix.count : P.count, g.drawRange.count), cnt = o.isInstancedMesh ? o.count : 1;
      const T = o.matrixWorld.clone(), v = (i) => (ix ? ix.getX(i) : i);
      if (!g.boundingSphere) g.computeBoundingSphere();
      for (let k = 0; k < cnt; k++) {
        if (o.isInstancedMesh) { o.getMatrixAt(k, T); T.premultiply(o.matrixWorld); }
        q.copy(g.boundingSphere.center).applyMatrix4(T);
        const s = g.boundingSphere.radius * T.getMaxScaleOnAxis();
        if (Math.abs(q.x - X) > R + s || Math.abs(q.z - Z) > R + s) continue;
        for (let t = 0; t + 2 < n; t += 3) {
          a.fromBufferAttribute(P, v(t)).applyMatrix4(T);
          b.fromBufferAttribute(P, v(t + 1)).applyMatrix4(T);
          c.fromBufferAttribute(P, v(t + 2)).applyMatrix4(T);
          if (Math.min(a.x, b.x, c.x) > X + R || Math.max(a.x, b.x, c.x) < X - R || Math.min(a.z, b.z, c.z) > Z + R || Math.max(a.z, b.z, c.z) < Z - R) continue;
          const L = Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c));
          if (L > 60) continue;
          const u = Math.max(1, Math.ceil(L / 0.15));
          for (let i = 0; i <= u; i++) for (let j = 0; i + j <= u; j++) {
            const e = i / u, f = j / u, h = 1 - e - f;
            pt(a.x * h + b.x * e + c.x * f, a.y * h + b.y * e + c.y * f, a.z * h + b.z * e + c.z * f);
          }
        }
      }
    });
    return S;
  };
  // Many spots lie inside a block, where the game would move Millie to the nearest street it knows of,
  // up to 240 m off, and load the districts there instead. Put her where she can stand close by.
  const stays = (x, z) => { const t = { x, z, y: w.level.floor(x, z, 5) }; w.level.clampBounds(t); return Math.hypot(t.x - x, t.z - z) < 1e-6; };
  const stand = () => {
    for (let d = 0; d < R * 1.5; d++) for (let i = 0; i < 32; i++) {
      const x = X + Math.cos(i / 16 * Math.PI) * d, z = Z + Math.sin(i / 16 * Math.PI) * d;
      if (stays(x, z)) return [x, z];
    }
    return [X, Z]; // Nothing here is in her reach.
  };
  w.teleport(...stand());
  // Build everything round the spot to the end, however slow the machine: until a district is built its
  // stand-in is drawn, which has no colliders and would pass for a gap.
  for (const _ of w.streamer.warm(X, Z));
  w.tick(200);
  w.streamer.update(X, Z); // Show what lies round the spot, not round Millie.
  const gap = (b) => Math.max(b.x0 - X, X - b.x1, b.z0 - Z, Z - b.z1);
  const missing = w.level.districts.filter((d) => gap(d.bounds) < R && !(d.built && d.state === 'live')).map((d) => d.id);
  if (missing.length) throw new Error(`not loaded round ${X}, ${Z}: ${missing}`);
  return [...pass()].filter(([, s]) => s.lo <= 0.95).map(([k, s]) => ({ k, ...s }));
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const found = Array.from({ length: LOADS }, () => new Map()), next = found.map(() => 0);
await Promise.all(Array.from({ length: LOADS * PAGES }, async (_, i) => {
  const load = i % LOADS, order = load ? [...spots].reverse() : spots;
  const p = await browser.newPage({ viewport: { width: 320, height: 240 } });
  p.on('pageerror', (e) => console.log(e.message));
  await p.goto(URL_);
  await p.waitForFunction(() => window.__walk && window.__walk.goals, null, { timeout: 120000 });
  while (next[load] < order.length) for (const c of await p.evaluate(sample, [...order[next[load]++], CELL, CHECK])) found[load].set(c.k, c);
}));
await browser.close();
const cells = new Map([...found[0]].filter(([k]) => found.every((m) => m.has(k))));

// Drop specks, then cover what is left with rectangles.
const at = (ix, iz, f) => cells.get(`${ix},${iz},${f}`);
const left = new Set(), seen = new Set();
for (const [k0, c0] of cells) {
  if (seen.has(k0)) continue;
  const F = Math.round(c0.f), stack = [c0], group = [];
  seen.add(k0);
  while (stack.length) {
    const c = stack.pop();
    group.push(c.k);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const n = at(c.ix + i, c.iz + j, F);
      if (n && !seen.has(n.k)) { seen.add(n.k); stack.push(n); }
    }
  }
  if (group.length >= 3) for (const k of group) left.add(k);
}
const boxes = [], r2 = (n) => Math.round(n * 100) / 100;
for (const k of [...left].sort((p, q) => cells.get(p).iz - cells.get(q).iz || cells.get(p).ix - cells.get(q).ix)) {
  if (!left.has(k)) continue;
  const c = cells.get(k), F = Math.round(c.f), has = (x, z) => { const n = at(x, z, F); return n && left.has(n.k) && Math.abs(n.hi - c.hi) < 0.7; };
  let x1 = c.ix, z1 = c.iz;
  while (has(x1 + 1, c.iz)) x1++;
  const row = (z) => { for (let x = c.ix; x <= x1; x++) if (!has(x, z)) return false; return true; };
  while (row(z1 + 1)) z1++;
  let top = 0, floor = Infinity;
  for (let x = c.ix; x <= x1; x++) for (let z = c.iz; z <= z1; z++) { const n = at(x, z, F); left.delete(n.k); top = Math.max(top, n.hi); floor = Math.min(floor, n.f); }
  boxes.push([c.ix * CELL - CELL / 2, x1 * CELL + CELL / 2, c.iz * CELL - CELL / 2, z1 * CELL + CELL / 2, top, floor - 0.6].map(r2));
}
console.log(`${boxes.length} boxes from ${cells.size} cells`);
if (CHECK) for (const b of boxes.slice(0, 60)) console.log(b.join(' '));
else fs.writeFileSync(OUT, `[\n${boxes.map((b) => `  ${JSON.stringify(b)}`).join(',\n')}\n]\n`);
