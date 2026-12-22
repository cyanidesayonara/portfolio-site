import test from 'node:test';
import assert from 'node:assert/strict';
import { Trail, clearLine } from '../src/scripts/walk/trail.ts';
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
    const to = clearLine(stairwell, human, millie, 0.3) ? millie : trail.next(stairwell, human, 0.3);
    assert.ok(to, 'there is always somewhere to go');
    const d = Math.hypot(to.x - human.x, to.z - human.z) || 1;
    human.x += ((to.x - human.x) / d) * 0.1; human.z += ((to.z - human.z) / d) * 0.1;
    stairwell.collide(human, 0.3, 0);
    human.y = stairwell.floor(human.x, human.z, 0);
  }
  assert.ok(steps < 400, `reached her in ${steps} steps`);
});

test('a jump across the map starts a new trail, and an old one does not grow for ever', () => {
  const trail = new Trail();
  for (let x = 0; x < 200; x += 0.5) trail.add({ x, z: 0 });
  assert.ok(trail.points.length <= 48);
  trail.add({ x: 0, z: 100 });
  assert.deepEqual(trail.points, [{ x: 0, z: 100 }]);
});
