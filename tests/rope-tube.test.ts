import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ROPE_SIDES, ropeRingCount, tubeIndex, sampleCatmullRom, writeTube, LOOP_MAX, loopRadius, slackLoop, ROPE_PAD, slideTo, layRound, easeKinks } from '../src/scripts/walk/ropeTube.ts';

const N = 24;
const RADIUS = 0.018;

/** A sagging rope bent sideways in XZ and down in Y, like the leash between collar and hand. */
function bentRope() {
  const pts = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    pts[i * 3] = t * 4;
    pts[i * 3 + 1] = 0.6 + 0.3 * t - Math.sin(Math.PI * t) * 0.5;
    pts[i * 3 + 2] = Math.sin(t * Math.PI * 1.5) * 1.2;
  }
  return pts;
}

function buildTube(ctl: Float32Array) {
  const rings = ropeRingCount(N);
  const center = new Float32Array(rings * 3);
  const pos = new Float32Array(rings * ROPE_SIDES * 3);
  const nor = new Float32Array(rings * ROPE_SIDES * 3);
  sampleCatmullRom(ctl, N, center, rings);
  writeTube(center, rings, RADIUS, pos, nor);
  return { rings, center, pos, nor };
}

describe('Leash rope tube (single preallocated mesh)', () => {
  it('indexes every quad between rings with in-range indices', () => {
    const rings = ropeRingCount(N);
    assert.equal(rings, 47);
    const idx = tubeIndex(rings);
    assert.equal(idx.length, (rings - 1) * ROPE_SIDES * 6);
    let max = 0;
    for (const v of idx) max = Math.max(max, v);
    assert.equal(max, rings * ROPE_SIDES - 1);
  });

  it('passes through every control point and stays straight on a straight rope', () => {
    const ctl = bentRope();
    const { center } = buildTube(ctl);
    for (let i = 0; i < N; i++) {
      for (let c = 0; c < 3; c++) assert.ok(Math.abs(center[i * 2 * 3 + c] - ctl[i * 3 + c]) < 1e-5, `ring ${i * 2} hits point ${i}`);
    }
    const line = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { line[i * 3] = i * 0.2; line[i * 3 + 1] = 0.5; line[i * 3 + 2] = -i * 0.1; }
    const straight = buildTube(line).center;
    for (let r = 0; r < straight.length / 3; r++) {
      assert.ok(Math.abs(straight[r * 3 + 1] - 0.5) < 1e-5);
      assert.ok(Math.abs(straight[r * 3 + 2] + straight[r * 3] * 0.5) < 1e-5, 'no overshoot off the line');
    }
  });

  it('puts every vertex one radius out from its ring with a unit outward normal', () => {
    const { rings, center, pos, nor } = buildTube(bentRope());
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < ROPE_SIDES; j++) {
        const k = (i * ROPE_SIDES + j) * 3;
        const ox = pos[k] - center[i * 3], oy = pos[k + 1] - center[i * 3 + 1], oz = pos[k + 2] - center[i * 3 + 2];
        assert.ok(Math.abs(Math.hypot(ox, oy, oz) - RADIUS) < 1e-5, 'vertex on the ring');
        assert.ok(Math.abs(Math.hypot(nor[k], nor[k + 1], nor[k + 2]) - 1) < 1e-4, 'unit normal');
        assert.ok(ox * nor[k] + oy * nor[k + 1] + oz * nor[k + 2] > RADIUS * 0.99, 'normal points out');
      }
    }
  });

  it('winds every triangle outward, so the tube is not drawn inside out', () => {
    const { rings, pos, nor } = buildTube(bentRope());
    const idx = tubeIndex(rings);
    for (let f = 0; f < idx.length; f += 3) {
      const [a, b, c] = [idx[f] * 3, idx[f + 1] * 3, idx[f + 2] * 3];
      const e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
      const e2 = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
      const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const vn = [nor[a] + nor[b] + nor[c], nor[a + 1] + nor[b + 1] + nor[c + 1], nor[a + 2] + nor[b + 2] + nor[c + 2]];
      assert.ok(fn[0] * vn[0] + fn[1] * vn[1] + fn[2] * vn[2] > 0, `triangle ${f / 3} faces out`);
    }
  });

  it('stays finite when points coincide or the rope hangs straight down', () => {
    const ctl = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { ctl[i * 3] = i < 12 ? 0 : 1; ctl[i * 3 + 1] = i < 12 ? 1 - i * 0.05 : 0.4; ctl[i * 3 + 2] = 0; }
    ctl[3] = ctl[0]; ctl[4] = ctl[1]; // a duplicated point
    const { pos, nor } = buildTube(ctl);
    for (const v of pos) assert.ok(Number.isFinite(v));
    for (const v of nor) assert.ok(Number.isFinite(v));
  });
});

describe('the slack loop', () => {
  const at = { along: 0, side: 0, low: 0, turn: 0 };
  const length = (r: number, chord: number) => {
    let len = 0, px = 0, pz = 0;
    for (let i = 1; i <= 400; i++) {
      const o = slackLoop(i / 400, r, chord, at), x = (i / 400) * chord + o.along;
      len += Math.hypot(x - px, o.side - pz); px = x; pz = o.side;
    }
    return len;
  };
  it('leaves the ends alone and never uses more rope than there is', () => {
    for (const t of [0, 1]) {
      slackLoop(t, 0.3, 1.5, at);
      assert.ok(Math.abs(at.along) < 1e-9 && Math.abs(at.side) < 1e-9 && at.low === 0);
    }
    slackLoop(0.5, 0.3, 1.5, at);
    assert.ok(Math.abs(at.side - 0.6) < 1e-9 && at.low === 1, 'the far side of the circle, on the ground');
    for (const chord of [0.8, 1.5, 3]) for (const spare of [0.3, 1, 2, 4]) assert.ok(length(loopRadius(spare), chord) <= chord + spare + 1e-6);
    assert.equal(loopRadius(0.2), 0);
    assert.equal(loopRadius(9), LOOP_MAX);
  });
});

describe('rope against a pole', () => {
  const pole = { x: 0, z: 0, r: 0.12 };
  it('slides round and never through', () => {
    const a = new Float32Array(3);
    for (const off of [-0.1, -0.04, 0.03, 0.1]) {
      slideTo(a, 0, -0.16, off, 0.05, off, [pole]);
      assert.ok(Math.hypot(a[0], a[2]) >= pole.r + ROPE_PAD - 1e-6);
      assert.ok(Math.sign(a[2]) === Math.sign(off), 'stays on its own side');
    }
    slideTo(a, 0, 1, 1, 1.4, 1.2, [pole]);
    assert.ok(Math.abs(a[0] - 1.4) < 1e-5 && Math.abs(a[2] - 1.2) < 1e-5, 'free to move away from poles');
  });
  it('lays the curve back outside, and leaves the ends', () => {
    const c = new Float32Array([-0.1, 0, 0.05, -0.05, 0, 0.1, 0.05, 0, 0.1, 0.1, 0, 0.05]);
    const ends = [c[0], c[2], c[9], c[11]];
    layRound(c, 4, [pole]);
    assert.deepEqual([c[0], c[2], c[9], c[11]], ends);
    for (const i of [1, 2]) assert.ok(Math.hypot(c[i * 3], c[i * 3 + 2]) >= pole.r + ROPE_PAD - 1e-6);
  });
  it('eases kinks without unwinding the rope from a pole', () => {
    const n = 24, out = new Float32Array(n * 3);
    // One and a half turns round the pole, every other point folded outward.
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i / (n - 1)) * Math.PI * 3, d = i % 2 ? 0.45 : 0.17;
      return { x: Math.cos(a) * d, z: Math.sin(a) * d };
    });
    easeKinks(pts, out, n, pts[0], pts[n - 1], [pole]);
    let turn = 0, sharpest = 0;
    for (let i = 1; i < n; i++) {
      const k = i * 3;
      const step = Math.atan2(out[k + 2], out[k]) - Math.atan2(out[k - 1], out[k - 3]);
      turn += Math.atan2(Math.sin(step), Math.cos(step));
      assert.ok(i === n - 1 || Math.hypot(out[k], out[k + 2]) >= pole.r + ROPE_PAD - 1e-6);
      if (i < 3 || i > n - 4) continue;
      const bend = Math.atan2(out[k + 5] - out[k + 2], out[k + 3] - out[k]) - Math.atan2(out[k + 2] - out[k - 1], out[k] - out[k - 3]);
      sharpest = Math.max(sharpest, Math.abs(Math.atan2(Math.sin(bend), Math.cos(bend))));
    }
    assert.ok(Math.abs(turn - Math.PI * 3) < 0.01, 'still one and a half turns');
    assert.ok(sharpest < 1, `sharpest bend ${sharpest.toFixed(2)} rad`);
  });
  it('moves a piece that runs through the pole between two clear points', () => {
    const c = new Float32Array([-0.6, 0, 0.02, -0.2, 0, 0.02, 0.2, 0, 0.02, 0.6, 0, 0.02]);
    layRound(c, 4, [pole]);
    for (let i = 0; i < 3; i++) for (let f = 0; f <= 1; f += 0.1) {
      const x = c[i * 3] * (1 - f) + c[i * 3 + 3] * f, z = c[i * 3 + 2] * (1 - f) + c[i * 3 + 5] * f;
      assert.ok(Math.hypot(x, z) >= pole.r + 0.018, `clear at ${i} ${f}`);
    }
  });
});
