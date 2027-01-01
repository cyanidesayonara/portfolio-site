import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTestPeople } from './people.ts';
import { humanBody, JOINTS, PARTS, type BodySpec } from '../src/scripts/walk/humans.ts';

loadTestPeople();

test('a short sleeve goes with the upper arm alone, so a bent elbow does not tear it', () => {
  for (const build of ['m', 'f', 'k'] as const) for (const fine of [false, true]) {
    const b = humanBody({ build, shorts: false, longSleeves: false, hair: 'short' } as BodySpec, fine);
    let top = 0;
    for (let i = 0; i < b.part.length; i++) {
      if (b.part[i] !== PARTS.top) continue;
      top++;
      for (let c = 0; c < 4; c++) if (b.skinWeight[i * 4 + c] > 0.01) assert.ok(![JOINTS.foreL, JOINTS.foreR, JOINTS.wristL, JOINTS.wristR].includes(b.skinIndex[i * 4 + c] as 10), `${build}: a point of the sleeve follows the forearm`);
    }
    assert.ok(top > 100);
  }
});
