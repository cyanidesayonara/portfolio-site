/*
  Picks where people leave things out in front of the houses on /walk (fronts.ts), and writes
  src/scripts/walk/data/fronts.json. Run it after moving buildings, walking paths or scenery, and after
  tools/solid-audit.mjs and tools/clutter-spots.mjs:

    echo '[]' > src/scripts/walk/data/fronts.json
    npx astro build && npx astro preview --port 4321   (in another terminal)
    node tools/front-spots.mjs

  A shop puts out what it sells, beside its door; a house has chairs, pots or a bike; a closed shutter a bike
  or what the council is to fetch. Every spot is against the wall, off everybody's walking path, clear of quests
  and doors, and leaves the pavement wide enough to pass. Needs Playwright with a Chromium.
*/
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { FRONTS, FRONT_SIZE, TRADE_FRONT } from '../src/scripts/walk/frontsGeom.ts';
import { TRADES } from '../src/scripts/walk/shopTrades.ts';
import { LOAD_SPOT } from './load-spot.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const layout = JSON.parse(fs.readFileSync(new URL('../src/scripts/walk/data/seafront.json', import.meta.url), 'utf8'));
const OUT = new URL('../src/scripts/walk/data/fronts.json', import.meta.url);
if (JSON.parse(fs.readFileSync(OUT, 'utf8')).length) throw new Error('Empty fronts.json and build first: what stands there now is in the way.');

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 200, height: 120 } });
await page.addInitScript(LOAD_SPOT);
await page.goto(`http://127.0.0.1:${process.env.PORT ?? 4321}/walk?walktest&fx=off`);
await page.waitForFunction(() => window.__walk && window.__walk.goals, null, { timeout: 120000 });
const pois = layout.districts.flatMap((d) => (d.pois ?? []).map((p) => [p.x, p.z]));
// The hill stands in a frame of its own.
const districts = layout.districts.filter((d) => d.blocks.length && d.id !== 'hill' && d.id !== 'seafront').map((d) => ({ id: d.id, ...d.bounds }));
const spots = await page.evaluate(({ pois, districts, FRONTS, FRONT_SIZE, sells }) => {
  const w = window.__walk, L = w.level;
  w.fx.render = () => {};
  const M = w.camera.matrixWorld.constructor;
  const segs = [];
  for (const p of L.pedPaths) for (let i = 0; i + 1 < p.length; i++) segs.push([p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]]);
  const toPath = (x, z) => Math.min(...segs.map(([ax, az, bx, bz]) => {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - t * dx, z - az - t * dz);
  }));
  const free = (x, z, r) => { const p = { x, z }; w.collide(p, r, L.floor(x, z, 0)); return Math.hypot(p.x - x, p.z - z) < 0.01; };
  const hash = (x, z, salt) => { const v = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453; return v - Math.floor(v); };
  const inBounds = (x, z) => { const p = { x, z, y: L.floor(x, z, 0) }; L.clampBounds(p); return Math.hypot(p.x - x, p.z - z) < 0.01; };
  const out = [], seen = new Set();
  for (const b of districts) {
    window.__loadSpot((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 1);
    const bays = [], art = [];
    w.scene.updateMatrixWorld(true);
    w.scene.traverse((o) => {
      const isArt = o.geometry?.parameters?.width === 3;
      if (!o.isInstancedMesh || (!isArt && !/^front-/.test(o.geometry.name))) return;
      const m = new M();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m); m.premultiply(o.matrixWorld);
        if (isArt) { art.push([m.elements[12], m.elements[14]]); continue; }
        const e = m.elements, deep = Math.hypot(e[8], e[10]);
        bays.push({ what: o.geometry.name.slice(6), x: e[12], z: e[14], ry: Math.atan2(e[8], e[10]), wide: Math.hypot(e[0], e[2]), k: Math.round((deep - 1) * 64) });
      }
    });
    // In no order, so that a district's share is spread over all its streets.
    bays.sort((a, c) => hash(a.x, a.z, 3) - hash(c.x, c.z, 3));
    let n = 0;
    for (const q of bays) {
      const id = `${q.x.toFixed(1)},${q.z.toFixed(1)}`;
      if (q.x < b.x0 || q.x >= b.x1 || q.z < b.z0 || q.z >= b.z1 || seen.has(id)) continue;
      seen.add(id);
      const v = hash(q.x, q.z, 1), u = hash(q.x, q.z, 2);
      const kind = q.what === 'shop' ? (v < 0.75 ? sells[q.k] : undefined) : q.what === 'door' ? (v < 0.6 ? ['chairs', 'pots', 'pots', 'bike'][Math.floor(u * 4)] : undefined)
        : v < 0.3 ? 'bike' : v > 0.93 ? 'junk' : undefined;
      // Nobody hides a painted shutter behind a mattress.
      if (!kind || (kind === 'junk' && art.some((a) => Math.hypot(a[0] - q.x, a[1] - q.z) < 0.5))) continue;
      const [hx, hz] = FRONT_SIZE[kind], nx = Math.sin(q.ry), nz = Math.cos(q.ry), tx = Math.cos(q.ry), tz = -Math.sin(q.ry);
      // Beside the way in: a shop's window is as wide as the bay, a door 1.3 m with its frame.
      const off = q.what === 'shop' ? Math.max(0, q.wide / 2 - hx) : q.what === 'door' ? 0.95 + hx : 0;
      for (const side of u < 0.5 ? [1, -1] : [-1, 1]) {
        const x = q.x + tx * off * side + nx * (hz + 0.06), z = q.z + tz * off * side + nz * (hz + 0.06);
        const y = L.floor(x, z, 0);
        let ok = L.surface(x, z, y + 0.5) === 'paving' && pois.every(([a, c]) => Math.hypot(a - x, c - z) > 2.4) && out.every((s) => Math.hypot(s[1] - x, s[2] - z) > 3.2);
        for (let s = -hx; ok && s <= hx + 0.01; s += hx / 2) {
          const at = (d) => [x + tx * s + nx * d, z + tz * s + nz * d];
          // Nothing where it is to stand, and room for two to pass in front.
          ok = [[0.02, hz * 0.8], [hz + 0.4, 0.32], [hz + 0.95, 0.32], [hz + 1.5, 0.32]].every(([d, r]) => free(...at(d), r) && inBounds(...at(d))) && toPath(...at(0)) > hz + 0.42
            && [-hz, hz].every((d) => Math.abs(L.floor(...at(d), 0) - y) < 0.02);
        }
        if (!ok) continue;
        out.push([FRONTS.indexOf(kind), +x.toFixed(2), +z.toFixed(2), +q.ry.toFixed(4), b.id]);
        n++;
        break;
      }
      if (n >= 22) break;
    }
  }
  return out;
}, { pois, districts, FRONTS, FRONT_SIZE, sells: TRADES.map((t) => TRADE_FRONT[t]) });
await browser.close();
fs.writeFileSync(OUT, `[\n${spots.map((s) => `  ${JSON.stringify(s)}`).join(',\n')}\n]\n`);
console.log(`${spots.length} things: ${FRONTS.map((f, i) => `${spots.filter((s) => s[0] === i).length} ${f}`).join(', ')}`);
