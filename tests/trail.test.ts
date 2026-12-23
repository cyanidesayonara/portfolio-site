import test from 'node:test';
import assert from 'node:assert/strict';
import { Trail, alongLeash, clearLine, wayRound } from '../src/scripts/walk/trail.ts';
import type { Ground } from '../src/scripts/walk/pocket.ts';

/** A stairwell: a wall along x = 0 from z -10 to 0, sunken on the far side of it. */
const stairwell: Ground = {
  floor: (x, z) => (x > 0 && z < 0 ? Math.max(-2.7, z * 0.35) : 0),
  collide: (p, r) => { if (p.z > -10 && p.z < r && Math.abs(p.x) < r) p.x = p.x < 0 ? -r : r; },
};

test('a straight line is clear only when nothing solid and no ledge is on it', () => {
  assert.equal(clearLine(stairwell, { x: -1, y: 0, z: -5 }, { x: -1, z: 4 }, 0.3), true);
  assert.equal(clearLine(stairwell, { x: -1, y: 0, z: -5 }, { x: 2, z: -5 }, 0.3), false);
  const ledge: Ground = { floor: (x) => (x > 0 ? -1.2 : 0), collide: () => {} };
  assert.equal(clearLine(ledge, { x: -2, y: 0, z: 0 }, { x: 2, z: 0 }, 0.3), false);
});

test('the human beside the stairwell goes back round to its mouth and down after Millie', () => {
  const trail = new Trail(), human = { x: -1, y: 0, z: -4 };
  for (let z = -4; z <= 2; z += 0.2) trail.add({ x: -1, z });
  for (let x = -1; x <= 2; x += 0.2) trail.add({ x, z: 2 });
  for (let z = 2; z >= -8; z -= 0.2) trail.add({ x: 2, z });
  const millie = { x: 2, z: -8 };
  let steps = 0;
  while (Math.hypot(millie.x - human.x, millie.z - human.z) > 1 && steps++ < 400) {
    const to = clearLine(stairwell, human, millie, 0.3) ? millie : trail.next(stairwell, human, 0.3) ?? wayRound(stairwell, human, millie, 0.3)?.[0];
    assert.ok(to, 'there is always somewhere to go');
    const d = Math.hypot(to.x - human.x, to.z - human.z) || 1;
    human.x += ((to.x - human.x) / d) * 0.1; human.z += ((to.z - human.z) / d) * 0.1;
    stairwell.collide(human, 0.3, 0);
    human.y = stairwell.floor(human.x, human.z, 0);
  }
  assert.ok(steps < 400, `reached her in ${steps} steps`);
});

/** A pocket nothing of the trail can be seen from: walls at x = 0 and z = 0, a table across its top, another past its mouth. */
const pocket: Ground = {
  floor: () => 0,
  collide: (p, r) => {
    for (const [x0, x1, z0, z1] of [[-0.2, 0, -1, 1], [-5, 5, -0.4, -0.2], [-0.2, 1, 0.9, 1.3], [2.1, 2.5, -0.2, 1.3]]) {
      const cx = Math.max(x0, Math.min(x1, p.x)), cz = Math.max(z0, Math.min(z1, p.z));
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < r && d > 0) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
    }
  },
};

test('the human in a pocket behind a table finds the way out of it to Millie', () => {
  const human = { x: 0.4, y: 0, z: 0.4 }, millie = { x: -4, z: 1.8 }, trail = new Trail();
  for (let x = 4; x >= -4; x -= 0.2) trail.add({ x, z: 1.8 });
  assert.equal(clearLine(pocket, human, millie, 0.3), false);
  assert.equal(trail.next(pocket, human, 0.3), null, 'none of her trail is in sight');
  const way = wayRound(pocket, human, millie, 0.3);
  assert.ok(way, 'there is a way');
  let last = { x: human.x, z: human.z };
  for (const p of way) {
    const q = { ...p };
    pocket.collide(q, 0.3, 0);
    assert.deepEqual(q, p, 'every step of it is free');
    assert.ok(Math.hypot(p.x - last.x, p.z - last.z) < 0.5);
    last = p;
  }
  assert.ok(Math.hypot(last.x - millie.x, last.z - millie.z) < 0.8);
});

test('no way is made up when there is none', () => {
  const sealed: Ground = { floor: () => 0, collide: (p, r) => { if (Math.abs(p.x - 2) < r + 0.1) p.x = p.x < 2 ? 1.9 - r : 2.1 + r; } };
  assert.equal(wayRound(sealed, { x: 0, y: 0, z: 0 }, { x: 4, z: 0 }, 0.3), null);
});

test('a jump across the map starts a new trail, and an old one does not grow for ever', () => {
  const trail = new Trail();
  for (let x = 0; x < 200; x += 0.5) trail.add({ x, z: 0 });
  assert.ok(trail.points.length <= 48);
  trail.add({ x: 0, z: 100 });
  assert.deepEqual(trail.points, [{ x: 0, z: 100 }]);
});

test('a leash hooked round a pole is walked round the pole on the side it passes', () => {
  const pole = { x: 0, z: 0, r: 0.15 };
  // Millie at (-1, -1), the hand at (1, -1), and the leash up and over the pole between them.
  const pts = [[-1, -1], [-0.6, -0.5], [-0.15, 0.1], [0, 0.17], [0.15, 0.1], [0.6, -0.5], [1, -1]].map(([x, z]) => ({ x, z }));
  const near = alongLeash(pts, { x: 1, z: -1 }, [pole], 0.3);
  assert.ok(near.z > -0.6 && near.x > 0, 'up along the leash first');
  const over = alongLeash(pts, { x: 1, z: -1 }, [pole], 0.3, 1.5);
  assert.ok(over.z >= 0.55, 'then over the far side of the pole, with room for the body');
});

test('a low wall is climbed only by someone who can, and only when going round is far', () => {
  // The seawall along z = 0, half a meter high, with a ramp at x = 3 or none at all.
  const wall = (ramp: number): Ground => ({ floor: (x, z) => (Math.abs(x - ramp) < 1 ? Math.max(0, Math.min(0.5, (z + 1.5) / 3)) : z > 0 ? 0.5 : 0), collide: () => {} });
  const from = { x: 0, y: 0, z: -1 }, up = { x: 0, z: 2 };
  assert.equal(wayRound(wall(99), from, up, 0.3), null);
  const over = wayRound(wall(99), from, up, 0.3, 0.75);
  assert.ok(over && over.length < 12, 'straight up it');
  const round = wayRound(wall(2), from, up, 0.3, 0.75);
  assert.ok(round?.some((p) => p.x > 0.9), 'by the ramp when that is close');
});

test('a gap only Millie fits through does not hold the human up', () => {
  const gap: Ground = { floor: () => 0, collide: (p, r) => { if (Math.abs(p.x) < r && p.z < 3 && Math.abs(p.z) > 0.55 - r) p.x = p.x < 0 ? -r : r; } };
  const trail = new Trail(), human = { x: -0.6, y: 0, z: 0 };
  for (let x = -3; x <= 3; x += 0.2) trail.add({ x, z: 0 });
  assert.equal(trail.next(gap, human, 0.6), null);
  assert.ok(wayRound(gap, human, { x: 3, z: 0 }, 0.6), 'round the end of the wall');
});
