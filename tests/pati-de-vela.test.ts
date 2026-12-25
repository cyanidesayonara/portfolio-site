import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PATI, PATI_LAWN, PATI_BRIDGE, PATI_STAIRS, PATI_GROUND_Y, PATI_PROFILE, RAILWAY_WIRE, RAMBLA_LAWN, DOG_PARKS, lawnColumns,
  patiFloor, onPatiSteel, onPatiSpan, stairY, patiWaypoint, type PatiStair,
} from '../src/scripts/walk/patiDeVelaGeom.ts';

const G = PATI_GROUND_Y;
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

describe('Plaça del Pati de Vela', () => {
  it('sits in the strip, open to the boardwalk, with the lawn inside it and the bridge clear of it', () => {
    assert.ok(PATI.z0 <= -10 + 1e-9 && PATI.z1 <= -4 + 1e-9);
    for (const [x0, x1, z1] of lawnColumns(PATI_LAWN)) {
      assert.ok(x0 >= PATI.x0 && x1 <= PATI.x1 && PATI_LAWN.z0 >= PATI.z0 && z1 <= PATI.z1);
    }
    assert.ok(PATI_STAIRS[0].z0 > PATI.z1 + 4, 'the street stays wide open between the square and the stairs');
  });

  it('the dog parks start level with the paving, rise to their walls, and are as long as the stairs', () => {
    for (const lawn of DOG_PARKS) {
      const cols = lawnColumns(lawn);
      assert.ok(cols.at(-1)![1] - cols[0][0] > 16);
      for (const [x0, x1, z1] of cols) {
        const x = (x0 + x1) / 2;
        assert.ok(near(patiFloor(x, lawn.z0, G)!, G));
        const top = patiFloor(x, z1, G)!;
        assert.ok(top > G + 0.2 && top <= G + lawn.rise + 1e-9);
        assert.equal(patiFloor(x, z1 + 0.05, G), null);
      }
      assert.ok(near(patiFloor((cols[0][0] + cols[0][1]) / 2, cols[0][2], G)!, G + lawn.rise));
    }
    assert.ok(RAMBLA_LAWN.z0 > PATI_STAIRS[2].z1 + 5, 'the little street and its footpaths fit between the stairs and the grass');
  });

  it('has two stairs at each end, down either way along the tracks', () => {
    assert.equal(PATI_STAIRS.length, 4);
    for (const end of [0, 1]) assert.deepEqual(PATI_STAIRS.filter((s) => s.end === end).map((s) => s.up), [1, -1]);
  });

  it('each stair climbs from the ground to the deck in steps a walker can take', () => {
    for (const s of PATI_STAIRS) {
      const z = (s.z0 + s.z1) / 2, len = s.x1 - s.x0;
      assert.ok(near(stairY(s, s.foot), G));
      assert.ok(near(stairY(s, s.foot + s.up * len), PATI_BRIDGE.y));
      // Walking up a few centimetres at a time, each step stays under the game's 0.35 m step-up.
      let y = G;
      for (let d = 0; d <= len; d += 0.05) {
        const f = patiFloor(s.foot + s.up * d, z, y)!;
        assert.ok(f >= y && f - y <= 0.35, `step ${d} from the foot at x ${s.foot}`);
        y = f;
      }
      assert.ok(near(y, PATI_BRIDGE.y));
    }
  });

  it('the masonry follows the same profile as the stairs', () => {
    const s = PATI_STAIRS[0], cx = (PATI_BRIDGE.x0 + PATI_BRIDGE.x1) / 2;
    for (const [d, h] of PATI_PROFILE) assert.ok(near(stairY(s, cx - d), G + h), `at ${d}`);
  });

  it('the deck carries walkers up top, and walkers below stay on the ground', () => {
    const x = (PATI_BRIDGE.x0 + PATI_BRIDGE.x1) / 2;
    for (const z of [4, 9, 13]) {
      assert.equal(patiFloor(x, z, PATI_BRIDGE.y), PATI_BRIDGE.y, `on the deck at z ${z}`);
      assert.equal(patiFloor(x, z, G), null, `under the deck at z ${z}`);
      assert.equal(onPatiSteel(x, z, PATI_BRIDGE.y), true);
      assert.equal(onPatiSteel(x, z, G), false);
      assert.equal(onPatiSpan(x, z, PATI_BRIDGE.y), true);
    }
    assert.equal(onPatiSpan(x, 2.5, PATI_BRIDGE.y), false, 'masonry at the stair heads');
  });

  it('crosses the whole railway, from the street to the Rambla', () => {
    assert.ok(PATI_STAIRS[0].z1 < 3.8 && PATI_STAIRS[2].z0 > 14.2, 'the stairs are clear of the fences');
    assert.ok(PATI_BRIDGE.y - G > RAILWAY_WIRE + 0.25, 'clears the wire');
  });

  it('routes the human along the stair and deck centerlines through the turns', () => {
    const [S, S2, N, N2] = PATI_STAIRS;
    const zs = (S.z0 + S.z1) / 2, zn = (N.z0 + N.z1) / 2, cx = (PATI_BRIDGE.x0 + PATI_BRIDGE.x1) / 2;
    const on = (s: PatiStair, up: number) => ({ x: s.foot + s.up * up, y: stairY(s, s.foot + s.up * up), z: (s.z0 + s.z1) / 2 });
    const deck = (z: number) => ({ x: cx, y: PATI_BRIDGE.y, z });
    // Both on the ground far from the bridge, or both on the deck: straight at Millie.
    assert.equal(patiWaypoint({ x: 0, y: G, z: 0 }, { x: 2, y: G, z: 0 }), null);
    assert.equal(patiWaypoint(deck(5), deck(8)), null);
    // Human on a stair, Millie out on the deck: keep climbing the stair's middle.
    for (const s of [S, S2]) assert.deepEqual(patiWaypoint(on(s, 3), deck(6)), { x: cx, z: zs });
    // Human on the deck, Millie on a Rambla stair: walk to the stairs' top first, then down hers.
    assert.deepEqual(patiWaypoint(deck(5), on(N, 6)), { x: cx, z: zn });
    assert.ok(patiWaypoint(deck(zn), on(N, 6))!.x < N.foot && patiWaypoint(deck(zn), on(N2, 6))!.x > N2.foot);
    // Over the top and down the other side: the human follows if they are high enough, or turns back.
    const past = { x: S2.foot + 1, y: G, z: zs };
    assert.deepEqual(patiWaypoint(on(S, 7), past), { x: cx, z: zs });
    assert.ok(patiWaypoint(on(S, 1), past)!.x < S.foot);
    // Human on the ground, Millie up on the deck: round to the nearest foot, then up its middle.
    const foot = patiWaypoint({ x: 214, y: G, z: -2 }, deck(8))!;
    assert.ok(foot.x < S.foot && near(foot.z, zs));
    assert.deepEqual(patiWaypoint({ x: S.foot - 0.5, y: G, z: zs }, deck(8)), { x: cx, z: zs });
  });

  it('a human following Millie over the bridge never leaves the stairs and deck', () => {
    // Up every stair, across, and down every stair at the other end, 1.5 m behind her.
    for (const a of PATI_STAIRS) for (const b of PATI_STAIRS) {
      if (a.end === b.end && a !== b && a.up === 1) continue; // covered the other way round
      if (a === b) continue;
      const cx = (PATI_BRIDGE.x0 + PATI_BRIDGE.x1) / 2, za = (a.z0 + a.z1) / 2, zb = (b.z0 + b.z1) / 2;
      const path = [[a.foot - a.up * 1, za], [cx, za], [cx, zb], [b.foot - b.up * 3, zb]] as const;
      const dog = { x: path[0][0], y: G, z: za }, human = { x: dog.x - a.up * 1.5, y: G, z: za };
      let leg = 1;
      for (let i = 0; i < 2000 && Math.hypot(human.x - path[3][0], human.z - path[3][1]) > 2; i++) {
        const to = path[leg];
        const dd = Math.hypot(to[0] - dog.x, to[1] - dog.z);
        if (dd < 0.05) { if (leg < 3) leg++; } else if (Math.hypot(human.x - dog.x, human.z - dog.z) < 3) { dog.x += ((to[0] - dog.x) / dd) * 0.05; dog.z += ((to[1] - dog.z) / dd) * 0.05; }
        dog.y = patiFloor(dog.x, dog.z, dog.y) ?? G;
        const w = patiWaypoint(human, dog) ?? dog, hd = Math.hypot(w.x - human.x, w.z - human.z);
        if (hd > 0.05) { human.x += ((w.x - human.x) / hd) * 0.05; human.z += ((w.z - human.z) / hd) * 0.05; }
        const f = patiFloor(human.x, human.z, human.y);
        if (human.y > G + 0.5) assert.ok(f !== null, `fell off at ${human.x.toFixed(2)}, ${human.z.toFixed(2)}`);
        human.y = f ?? G;
      }
      assert.ok(Math.hypot(human.x - path[3][0], human.z - path[3][1]) <= 2.01, `reached the foot at x ${b.foot}`);
    }
  });
});
