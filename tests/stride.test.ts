import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ANKLE, BALL, SHIN, THIGH, footAt, hipAt, strideAt } from '../src/scripts/walk/gait.ts';
import { reachWith } from '../src/scripts/walk/limbs.ts';

describe('walking and running', () => {
  for (const v of [0.6, 1.3, 2, 2.6, 4]) it(`plants its feet at ${v} m/s`, () => {
    const st = strideAt(v);
    // The ball of the foot must travel back exactly as fast as the body moves forward.
    const ball = (ph: number) => { const f = footAt(ph, st); return f.x + BALL * Math.cos(f.pitch) + ANKLE * Math.sin(f.pitch); };
    const speed = st.travel / st.duty * st.hz;
    for (let ph = st.duty * 0.25; ph < st.duty * 0.95; ph += 0.02) {
      const slide = (ball(ph + 0.01) - ball(ph)) / 0.01 * st.hz + speed;
      assert.ok(Math.abs(slide) < 0.03, `slides ${slide.toFixed(3)} m/s at ${ph.toFixed(2)}`);
    }
    if (v < 3.5) assert.ok(Math.abs(speed - v) < 0.02, `stride ${speed.toFixed(2)} for ${v}`);
  });

  it('never needs a leg longer than it has while the foot is down', () => {
    for (let v = 0.2; v < 4.5; v += 0.2) {
      const st = strideAt(v);
      for (let ph = 0; ph < st.duty * 0.8; ph += 0.02) {
        const f = footAt(ph, st), need = Math.hypot(f.x, hipAt(ph, st) - f.y);
        assert.ok(need < THIGH + SHIN + 0.025, `${need.toFixed(3)} at ${v.toFixed(1)} m/s, ${ph.toFixed(2)}`);
      }
    }
  });

  it('moves without a jump anywhere in the stride', () => {
    for (const v of [0.8, 1.4, 2.4, 4]) {
      const st = strideAt(v);
      for (let i = 0; i < 400; i++) {
        const a = footAt(i / 400, st), b = footAt((i + 1) / 400, st);
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.02 && Math.abs(a.pitch - b.pitch) < 0.07, `jump at ${i / 400}, ${v} m/s`);
      }
    }
  });
});

describe('reaching', () => {
  it('puts a hand or a foot where it is asked, bending the right way', () => {
    const at = new THREE.Vector3();
    for (const bend of [1, -1] as const) for (const [x, y, z] of [[0.3, -0.5, 0.1], [-0.2, -0.4, -0.2], [0.1, 0.5, 0.2], [0.5, 0, 0]]) {
      const root = new THREE.Group(), upper = new THREE.Group(), lower = new THREE.Group(), end = new THREE.Group();
      lower.position.y = -0.44; end.position.y = -0.4;
      root.add(upper); upper.add(lower); lower.add(end);
      const pole = new THREE.Vector3(0.3, 0.2, 1);
      reachWith(upper, lower, 0.44, 0.4, new THREE.Vector3(x, y, z), pole, bend);
      root.updateMatrixWorld(true);
      end.getWorldPosition(at);
      assert.ok(at.distanceTo(new THREE.Vector3(x, y, z)) < 1e-4, `${bend}: ${at.toArray()}`);
      const mid = lower.getWorldPosition(new THREE.Vector3()), dir = new THREE.Vector3(x, y, z).normalize();
      mid.addScaledVector(dir, -mid.dot(dir));
      assert.ok(mid.dot(pole) > 0, 'the joint points along the pole');
    }
  });
});
