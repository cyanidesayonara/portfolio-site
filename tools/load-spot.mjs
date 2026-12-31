/*
  For the audits that sample /walk spot by spot (solid-audit.mjs, ghost-audit.mjs). Runs in the page
  as window.__loadSpot(X, Z, R): everything within R of the spot is built, shown and settled after it.
  Add it with page.addInitScript(LOAD_SPOT) before opening the page.

  Many spots lie inside a block, where the game would move Millie to the nearest street it knows of,
  up to 240 m off, and load the districts there instead. A district that is not built has no colliders,
  and its stand-in is drawn in its place, so a sample taken then says nothing about the real one.
*/
function loadSpot(X, Z, R) {
  const w = window.__walk, L = w.level;
  const stays = (x, z) => { const t = { x, z, y: L.floor(x, z, 5) }; L.clampBounds(t); return Math.hypot(t.x - x, t.z - z) < 1e-6; };
  // On the very edge of a district one step could send her off again, so she needs room on every side.
  const roomy = (x, z) => [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([a, b]) => stays(x + a, z + b));
  // The nearest place where Millie can stand; the spot itself when none of it is in her reach.
  const stand = () => {
    for (let d = 0; d < 46; d++) for (let i = 0; i < 32; i++) {
      const x = X + Math.cos(i / 16 * Math.PI) * d, z = Z + Math.sin(i / 16 * Math.PI) * d;
      if (roomy(x, z)) return [x, z];
    }
    return [X, Z];
  };
  w.teleport(...stand());
  // Build everything round the spot to the end, however slow the machine.
  for (const _ of w.streamer.warm(X, Z));
  w.tick(200);
  w.streamer.update(X, Z); // Show what lies round the spot, not round Millie.
  const gap = (b) => Math.max(b.x0 - X, X - b.x1, b.z0 - Z, Z - b.z1);
  const missing = L.districts.filter((d) => gap(d.bounds) < R && !(d.built && d.state === 'live')).map((d) => d.id);
  if (missing.length) throw new Error(`not loaded round ${X}, ${Z}: ${missing}`);
}

export const LOAD_SPOT = `window.__loadSpot = ${loadSpot};`;
