/*
  The reverse of solid-audit.mjs: finds colliders on /walk that Millie can bump into where nothing
  is drawn, the invisible walls left behind when scenery moves. It only lists them; fix them by hand
  (hand-written colliders sit next to their scenery, the rest are in src/scripts/walk/data/solids.json).

    npx astro build && npx astro preview --port 4321   (in another terminal)
    node tools/ghost-audit.mjs

  Needs Playwright with a Chromium. It walks round the edge of every box and circle collider in
  steps of 0.25 m, keeps the points a small body can stand beside, and looks for anything visible
  within 0.45 m between ankle and shoulder height. Small props are hidden from far away, so it goes
  back to every bare spot for a second look from close by, and only lists what is still bare.
  It covers every place Millie can reach, and builds the districts round a spot first (load-spot.mjs).
*/
import { createRequire } from 'node:module';
import { LOAD_SPOT } from './load-spot.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const URL_ = `http://127.0.0.1:${process.env.PORT ?? 4321}/walk?walktest&fx=off`;
const PAGES = 4, STEP = 60;

function sample([X, Z, R]) {
  const w = window.__walk, C = 0.2, H = 0.05; // H is fine enough to keep the ground out of what is at ankle height.
  const V = w.camera.position.constructor, a = new V(), b = new V(), c = new V(), q = new V();
  window.__loadSpot(X, Z, R);
  const seen = new Set();
  const put = (x, y, z) => {
    if (Math.abs(x - X) < R + 2 && Math.abs(z - Z) < R + 2) seen.add(`${Math.round(x / C)},${Math.round(z / C)},${Math.floor(y / H)}`);
  };
  // Millie, her human and the leash (a loose mesh) stand right by the spot in the second look; they hide nothing.
  const dog = w.scene.children.find((o) => !o.isMesh && Math.hypot(o.position.x - w.dog.x, o.position.z - w.dog.z) < 0.01);
  if (!dog) throw new Error('Millie is not in the scene');
  const shown = (o) => {
    if (o.parent === w.scene && !o.name) return false;
    for (let n = o; n; n = n.parent) if (!n.visible || n === dog || n === w.humanModel.group) return false;
    return true;
  };
  w.scene.updateMatrixWorld(true);
  w.scene.traverse((o) => {
    if (!o.isMesh || !shown(o)) return;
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
        // Ground is flat and says nothing; big flat triangles would only slow this down.
        if (Math.max(a.y, b.y, c.y) - Math.min(a.y, b.y, c.y) < 0.01 && a.distanceTo(b) > 4) continue;
        const L = Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c));
        if (L > 160) continue; // The breakwater's wall at the port is 144 m long.
        const u = Math.max(1, Math.ceil(L / 0.2));
        for (let i = 0; i <= u; i++) for (let j = 0; i + j <= u; j++) {
          const e = i / u, f = j / u, h = 1 - e - f;
          put(a.x * h + b.x * e + c.x * f, a.y * h + b.y * e + c.y * f, a.z * h + b.z * e + c.z * f);
        }
      }
    }
  });
  const near = (x, z, f) => {
    const ix = Math.round(x / C), iz = Math.round(z / C), y0 = Math.floor((f + 0.12) / H), y1 = Math.floor((f + 1.3) / H);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let y = y0; y <= y1; y++) if (seen.has(`${ix + i},${iz + j},${y}`)) return true;
    return false;
  };
  const free = (x, z, f) => { const t = { x, z }; w.collide(t, 0.14, f); return Math.hypot(t.x - x, t.z - z) < 1e-6; };
  // Farther past the bounds than this she cannot touch it.
  const inReach = (x, z, f) => { const t = { x, z, y: f }; w.level.clampBounds(t); return Math.hypot(t.x - x, t.z - z) < 0.3; };
  const out = [];
  const test = (col, pts) => {
    let reach = 0;
    const bare = [];
    for (const [x, z, ox, oz] of pts) {
      if (Math.abs(x - X) > R || Math.abs(z - Z) > R) continue;
      const px = x + ox * 0.25, pz = z + oz * 0.25, f = w.level.floor(px, pz, (col.minY ?? 0) + 1);
      if ((col.minY ?? -99) > f + 0.9 || col.top < f + 0.12 || !inReach(px, pz, f) || !free(px, pz, f) || free(x - ox * 0.05, z - oz * 0.05, f)) continue;
      reach++;
      if (!near(x, z, f)) bare.push([px, pz]);
    }
    if (bare.length < 3 || bare.length / reach < 0.5) return;
    const size = col.r ? [col.x, col.z, col.r] : [col.x0, col.x1, col.z0, col.z1];
    out.push({ id: `${col.kind} ${col.district ?? ''} ${size.map((n) => Math.round(n * 100) / 100).join(' ')} top ${col.top.toFixed(2)}`, bare, reach });
  };
  const G = w.level.grid;
  for (const o of [...G.boxesNear(X, Z, R)]) {
    const pts = [];
    for (let x = o.x0 + 0.05; x < o.x1; x += 0.25) pts.push([x, o.z0, 0, -1], [x, o.z1, 0, 1]);
    for (let z = o.z0 + 0.05; z < o.z1; z += 0.25) pts.push([o.x0, z, -1, 0], [o.x1, z, 1, 0]);
    test(o, pts);
  }
  for (const o of [...G.circlesNear(X, Z, R)]) {
    const n = Math.max(8, Math.ceil((o.r * Math.PI * 2) / 0.25)), pts = [];
    for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; pts.push([o.x + Math.cos(t) * o.r, o.z + Math.sin(t) * o.r, Math.cos(t), Math.sin(t)]); }
    test(o, pts);
  }
  return out;
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pages = await Promise.all(Array.from({ length: PAGES }, async () => {
  const p = await browser.newPage({ viewport: { width: 320, height: 240 } });
  p.on('pageerror', (e) => console.log(e.message));
  await p.addInitScript(LOAD_SPOT);
  await p.goto(URL_);
  await p.waitForFunction(() => window.__walk && window.__walk.goals, null, { timeout: 120000 });
  return p;
}));
const spots = (await pages[0].evaluate((step) => window.__reachSpots(step), STEP)).map(([x, z]) => [x, z, STEP / 2]);
const run = async (list) => {
  const all = [];
  let next = 0;
  await Promise.all(pages.map(async (p) => { while (next < list.length) all.push(...await p.evaluate(sample, list[next++])); }));
  return all;
};
// The second look: stand by the bare spots, at most one stop per 8 m.
const stops = new Map();
for (const { bare } of await run(spots)) for (const [x, z] of bare) stops.set(`${Math.round(x / 8)},${Math.round(z / 8)}`, [x, z, 9]);
const found = new Map();
for (const { id, bare, reach } of await run([...stops.values()])) {
  const was = found.get(id);
  if (!was || bare.length > was.bare) found.set(id, { bare: bare.length, reach, at: bare[Math.floor(bare.length / 2)].map((n) => n.toFixed(1)).join(',') });
}
await browser.close();
console.log(`${found.size} colliders with nothing to see, from ${spots.length} spots`);
for (const [id, { bare, reach, at }] of [...found].sort()) console.log(`${id}: ${bare} of ${reach} points bare, for one at ${at}`);
