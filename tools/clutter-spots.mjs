/*
  Picks where parked scooters and recycling containers stand on /walk, and writes
  src/scripts/walk/data/clutter.json. Run it after moving buildings, walking paths or scenery:

    echo '[]' > src/scripts/walk/data/clutter.json
    npx astro build && npx astro preview --port 4321   (in another terminal)
    node tools/clutter-spots.mjs                        the whole map again
    node tools/clutter-spots.mjs santpau gavines        only these districts; the rest keep what they have

  With district names, take only those districts' lines out of clutter.json first, not all of them.
  A spot is against a wall in front of a closed roller shutter or a plain side wall, with free
  ground around it, 4 m of open street in front, and nobody's walking path, quest or goal nearby.
  Needs Playwright with a Chromium.
*/
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { sideWalls, standing } from '../src/scripts/walk/sideWalls.ts';
import { STREET_ZEBRAS } from '../src/scripts/walk/townRoadsGeom.ts';
import { LOAD_SPOT } from './load-spot.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const layout = JSON.parse(fs.readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'));
const OUT = new URL('../src/scripts/walk/data/clutter.json', import.meta.url);
const only = process.argv.slice(2);
const kept = only.length ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : [];
for (const id of only) if (!layout.districts.some((d) => d.id === id) || kept.some((s) => s[5] === id)) throw new Error(`${id}: no such district, or its old lines are still in clutter.json`);
const all = layout.districts.flatMap((d) => standing(d.blocks));

// Stretches of side wall with nothing on them, for containers: [x, z, outward turn].
const bare = [];
for (const d of layout.districts) {
  if (d.id === 'hill') continue;
  for (const b of standing(d.blocks)) {
    if (!b.groundFloor) continue;
    const { cells } = sideWalls(b, all, true);
    for (const f of ['+x', '-x', '+z', '-z']) {
      if (b.faces.includes(f)) continue;
      const along = f[1] === 'z', n = f[0] === '+' ? 1 : -1;
      const a0 = along ? b.x0 : b.z0, a1 = along ? b.x1 : b.z1;
      const fixed = f === '+z' ? b.z1 : f === '-z' ? b.z0 : f === '+x' ? b.x1 : b.x0;
      const used = cells.filter((c) => c.face === f && c.floor < 0).map((c) => [c.s, c.kind === 'mural' ? 4.6 : 1.7]);
      for (let s = a0 + 3.6; s <= a1 - 3.6; s += 1) {
        if (used.some(([u, h]) => Math.abs(u - s) < h + 3.1)) continue;
        const mid = fixed + n * 0.75;
        if ([-3.1, 0, 3.1].some((t) => all.some((o) => { const [x, z] = along ? [s + t, mid] : [mid, s + t]; return x > o.x0 - 0.7 && x < o.x1 + 0.7 && z > o.z0 - 0.7 && z < o.z1 + 0.7 && o !== b; }))) continue;
        bare.push(along ? [s, fixed, n > 0 ? 0 : Math.PI] : [fixed, s, n > 0 ? Math.PI / 2 : -Math.PI / 2]);
      }
    }
  }
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 200, height: 120 } });
await page.addInitScript(LOAD_SPOT);
await page.goto(`http://127.0.0.1:${process.env.PORT ?? 4321}/walk?walktest&fx=off`);
await page.waitForFunction(() => window.__walk && window.__walk.goals, null, { timeout: 120000 });
// Places to keep clear: what one can look at, and both ends of every zebra.
const pois = [...layout.districts.flatMap((d) => (d.pois ?? []).map((p) => [p.x, p.z])),
  ...STREET_ZEBRAS.flatMap((q) => [-1, 1].map((s) => (q.along === 'x' ? [q.x, q.z + s * (q.half + 1)] : [q.x + s * (q.half + 1), q.z])))];
const districts = layout.districts.filter((d) => d.blocks.length && d.id !== 'hill' && d.id !== 'seafront' && (!only.length || only.includes(d.id))).map((d) => ({ id: d.id, ...d.bounds }));
const spots = await page.evaluate(({ bare, pois, districts, kept }) => {
  const w = window.__walk, L = w.level;
  w.fx.render = () => {};
  const V = w.camera.position.constructor, M = w.camera.matrixWorld.constructor;
  const segs = [];
  for (const p of L.pedPaths) for (let i = 0; i + 1 < p.length; i++) segs.push([p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]]);
  const toPath = (x, z) => Math.min(...segs.map(([ax, az, bx, bz]) => {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - t * dx, z - az - t * dz);
  }));
  const free = (x, z, r) => { const p = { x, z }; w.collide(p, r, L.floor(x, z, 0)); return Math.hypot(p.x - x, p.z - z) < 0.01; };
  const out = [...kept], hash = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
  const seen = new Set();
  // Ground that can be walked to from a walking path (some yards in the plan are closed off).
  let reach = new Set();
  const cell = (x, z) => `${Math.round(x)},${Math.round(z)}`;
  const flood = (b) => {
    reach = new Set();
    const todo = L.pedPaths.flat().filter(([x, z]) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1).map(([x, z]) => [Math.round(x), Math.round(z)]);
    while (todo.length) {
      const [x, z] = todo.pop();
      if (reach.has(cell(x, z)) || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
      const p = { x, z, y: L.floor(x, z, 0) };
      L.clampBounds(p);
      if (Math.hypot(p.x - x, p.z - z) > 0.01 || !free(x, z, 0.3)) continue;
      reach.add(cell(x, z));
      todo.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
    }
  };
  const clear = (x, z, ry, half, depth) => {
    if (!reach.has(cell(x + Math.sin(ry) * 2.4, z + Math.cos(ry) * 2.4))) return false;
    const nx = Math.sin(ry), nz = Math.cos(ry), tx = Math.cos(ry), tz = -Math.sin(ry);
    for (let s = -half; s <= half + 0.01; s += half / 3) {
      for (const o of [depth, depth + 0.9, 2.4, 3.2, 4]) if (!free(x + tx * s + nx * o, z + tz * s + nz * o, 0.3)) return false;
      if (toPath(x + tx * s + nx * depth, z + tz * s + nz * depth) < depth + 0.75) return false;
    }
    const y0 = L.floor(x + nx * depth, z + nz * depth, 0);
    if ([-half, half].some((s) => Math.abs(L.floor(x + tx * s + nx * 1.5, z + tz * s + nz * 1.5, 0) - y0) > 0.05)) return false;
    return pois.every(([a, b]) => Math.hypot(a - x, b - z) > 4);
  };
  for (const b of districts) {
    // Built to the end, however slow the machine: half a district has shutters missing, and things that stand before them.
    window.__loadSpot((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 1);
    flood(b);
    const shutters = [], art = [];
    w.scene.updateMatrixWorld(true);
    w.scene.traverse((o) => {
      if (!o.isInstancedMesh) return;
      const kind = o.geometry.parameters?.width === 3 ? 'art' : /shop-roller/.test(o.material.customProgramCacheKey?.() ?? '') ? 'roller' : null;
      if (!kind) return;
      const m = new M(), p = new V(), z = new V();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m); m.premultiply(o.matrixWorld);
        p.setFromMatrixPosition(m); z.set(m.elements[8], 0, m.elements[10]).normalize();
        (kind === 'art' ? art : shutters).push([p.x, p.z, Math.atan2(z.x, z.z)]);
      }
    });
    const inside = ([x, z]) => x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1;
    const put = (kind, x, z, ry, k) => out.push([kind, +x.toFixed(2), +z.toFixed(2), +ry.toFixed(4), k, b.id]);
    let groups = 0;
    for (const [x, z, ry] of bare.filter(inside)) {
      if (groups >= 2 || out.some((o) => o[0] === 1 && Math.hypot(o[1] - x, o[2] - z) < 25)) continue;
      if (!clear(x, z, ry, 3.1, 0.75)) continue;
      groups++;
      for (let i = 0; i < 4; i++) { const s = (i - 1.5) * 1.55; put(1, x + Math.cos(ry) * s + Math.sin(ry) * 0.75, z - Math.sin(ry) * s + Math.cos(ry) * 0.75, ry, [0, 1, 2, 4][i]); }
    }
    let n = 0;
    for (const [x, z, ry] of shutters.filter(inside)) {
      const id = `${x.toFixed(1)},${z.toFixed(1)}`;
      if (n >= 9 || seen.has(id) || hash(x, z) > 0.75) continue;
      seen.add(id);
      if (art.some((a) => Math.hypot(a[0] - x, a[1] - z) < 0.5) || !clear(x, z, ry, 1.1, 0.55)) continue;
      if (out.some((o) => Math.hypot(o[1] - x, o[2] - z) < 5)) continue;
      n++;
      put(0, x + Math.sin(ry) * 0.5, z + Math.cos(ry) * 0.5, ry + (hash(z, x) > 0.5 ? Math.PI : 0), Math.floor(hash(x + 3, z) * 7));
    }
  }
  return out;
}, { bare, pois, districts, kept });
await browser.close();
fs.writeFileSync(OUT, `[\n${spots.map((s) => `  ${JSON.stringify(s)}`).join(',\n')}\n]\n`);
console.log(`${spots.filter((s) => !s[0]).length} scooters, ${spots.filter((s) => s[0]).length} containers`);
