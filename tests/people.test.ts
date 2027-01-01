import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadTestPeople } from './people.ts';
import { bodyOf, EYE, GRIP_SCALE, HOLD, holdOfStore, KIND, MOVE_SCALE, refit, skinSurface, skullOf, type Build } from '../src/scripts/walk/people.ts';
import { HEAD_Y, humanBody, JOINTS, PARTS, type BodySpec } from '../src/scripts/walk/humans.ts';
import { faceFor, headFor } from '../src/scripts/walk/faces.ts';

loadTestPeople();
const BUILDS: Build[] = ['f', 'm', 'k'];
const all = () => false;

describe('the bodies under the clothes', () => {
  it('are the same on both sides', () => {
    for (const b of BUILDS) {
      const p = bodyOf(b, { old: 0.6, jaw: 0.4, african: 0.3 }).position, cells = new Map<string, number[]>(), key = (x: number, y: number, z: number) => `${Math.round(x * 250)},${Math.round(y * 250)},${Math.round(z * 250)}`;
      for (let v = 0; v < p.length; v += 3) { const k = key(p[v], p[v + 1], p[v + 2]); cells.set(k, [...(cells.get(k) ?? []), v]); }
      let off = 0;
      for (let v = 0; v < p.length; v += 3) {
        const x = p[v], y = p[v + 1], z = -p[v + 2];
        let near = 9;
        for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const k of [-1, 0, 1]) for (const w of cells.get(key(x + i / 250, y + j / 250, z + k / 250)) ?? []) near = Math.min(near, Math.hypot(p[w] - x, p[w + 1] - y, p[w + 2] - z));
        if (near > 0.002) off++;
      }
      assert.ok(off < p.length / 3 / 50, `${b}: ${off} points without a mirror image`);
    }
  });

  it('change heads and leave the body below the neck alone', () => {
    const base = bodyOf('f', {}).position, other = bodyOf('f', { old: 1, fat: 1, chinLong: 1, asian: 1 }).position;
    let face = 0;
    for (let v = 0; v < base.length; v += 3) {
      const d = Math.hypot(base[v] - other[v], base[v + 1] - other[v + 1], base[v + 2] - other[v + 2]);
      if (base[v + 1] < HEAD_Y - 0.16) assert.ok(d < 0.002, `a point at ${base[v + 1].toFixed(2)} moved ${d.toFixed(4)}`);
      else face = Math.max(face, d);
    }
    assert.ok(face > 0.006 && face < 0.05, `the face moved ${face}`);
  });

  it('have eyes where they are painted, and lids that close over them', () => {
    for (const b of BUILDS) {
      const s = skinSurface(bodyOf(b, {}), true, all);
      let eyes = 0, closed = 0;
      for (let i = 0; i < s.kind.length; i++) {
        const [x, y, z] = s.ref.slice(i * 4, i * 4 + 3), d = Math.hypot(x - EYE.x, y - EYE.y, Math.abs(z) - EYE.z);
        if (s.kind[i] === KIND.eye) { eyes++; assert.ok(d < EYE.r * 1.1, `an eye point ${d} from its middle`); }
        if (s.kind[i] === KIND.skin) closed = Math.min(closed, s.moves[0][i * 4 + 1] * MOVE_SCALE);
      }
      assert.ok(eyes > 30, `${eyes} eye points`);
      assert.ok(closed < -0.006, `the lids come down ${closed}`);
    }
  });

  it('leave out the skin that clothes cover', () => {
    const body = bodyOf('m', {}), whole = skinSurface(body, true, all), part = skinSurface(body, true, (_x, y) => y < 1.4);
    assert.ok(part.kind.length < whole.kind.length * 0.8);
    assert.ok(part.index.every((i) => i < part.kind.length));
  });

  it('fit a hat made for one head to another', () => {
    const from = skullOf(bodyOf('m', {}), HEAD_Y), to = skullOf(bodyOf('m', { fat: 1, round: 1 }), HEAD_Y);
    const one = { position: new Float32Array([0.1, HEAD_Y + 0.13, 0]), normal: new Float32Array(3), skinIndex: new Uint16Array(4), skinWeight: new Float32Array(4), index: [] };
    assert.deepEqual([...refit(one, from, from, HEAD_Y).position], [...one.position]);
    const moved = refit(one, from, to, HEAD_Y).position;
    assert.ok(Math.hypot(moved[0] - 0.1, moved[1] - HEAD_Y - 0.13) < 0.03 && moved.every(Number.isFinite));
  });
});

describe('heads', () => {
  const mixFor = (seed: number, build: Build = 'f') => headFor(faceFor(seed, build, 0x6b4026, false), seed, build, 0xe0ac7e, 0x6b4026);

  it('are each their own, and the same for the same person', () => {
    const ids = new Set(Array.from({ length: 200 }, (_, i) => mixFor(i * 7919 + 3).id));
    assert.ok(ids.size > 195, `${ids.size} different heads in 200`);
    assert.deepEqual(mixFor(42), mixFor(42));
  });

  it('stay within what the shapes can bear', () => {
    for (let i = 0; i < 200; i++) {
      const { mix } = mixFor(i * 104729 + 1, BUILDS[i % 3]);
      assert.ok(Math.abs(mix.african! + mix.asian! + mix.european! - 1) < 0.05);
      for (const [k, v] of Object.entries(mix)) assert.ok(Math.abs(v!) <= 1.6, `${k} is ${v}`);
    }
  });
});

describe('clothes', () => {
  const base: BodySpec = { build: 'f', shorts: false, longSleeves: false, hair: 'short' };
  const outfits: Partial<BodySpec>[] = [{}, { longSleeves: true }, { shorts: true }, { cut: 'tank' }, { cut: 'hoodie' }, { skirt: 'knee' }, { skirt: 'long', longSleeves: true }, { pack: 'back' }, { pack: 'cross', cut: 'tank' }, { hat: 'scarf' }, { skates: 'inline' }];

  it('clear the skin they are worn on', () => {
    for (const build of BUILDS) for (const o of outfits) {
      const b = humanBody({ ...base, build, ...o }, true), skin = bodyOf(build, {}), P = skin.position, N = skin.normal, cells = new Map<string, number[]>(), C = 0.02;
      const key = (x: number, y: number, z: number) => `${Math.floor(x / C)},${Math.floor(y / C)},${Math.floor(z / C)}`;
      for (let v = 0; v < P.length; v += 3) { const k = key(P[v], P[v + 1], P[v + 2]), l = cells.get(k); if (l) l.push(v); else cells.set(k, [v]); }
      let under = 0, n = 0;
      for (let i = 0; i < b.part.length; i++) {
        if (b.part[i] !== PARTS.top) continue;
        const [x, y, z] = b.position.slice(i * 3, i * 3 + 3);
        if (y < 1.1 || y > 1.45) continue;
        let near = 9, d = 0;
        for (const q of [-1, 0, 1]) for (const r of [-1, 0, 1]) for (const s of [-1, 0, 1]) for (const v of cells.get(key(x + q * C, y + r * C, z + s * C)) ?? []) {
          const e = Math.hypot(x - P[v], y - P[v + 1], z - P[v + 2]);
          if (e < near) { near = e; d = (x - P[v]) * N[v] + (y - P[v + 1]) * N[v + 1] + (z - P[v + 2]) * N[v + 2]; }
        }
        n++;
        if (d < -0.001) under++;
      }
      // Hems are turned in, so a few points may touch.
      assert.ok(n > 300 && under < n * 0.04, `${build} ${JSON.stringify(o)}: ${under} of ${n} under the skin`);
    }
  });

  it('leave the forearms of a tank top bare', () => {
    for (const build of BUILDS) {
      const b = humanBody({ ...base, build, cut: 'tank' }, true);
      for (let i = 0; i < b.part.length; i++) if (b.part[i] === PARTS.top) for (let c = 0; c < 4; c++) {
        const j = b.skinIndex[i * 4 + c];
        if (([JOINTS.foreL, JOINTS.foreR, JOINTS.wristL, JOINTS.wristR] as number[]).includes(j)) assert.ok(b.skinWeight[i * 4 + c] < 0.01, `${build}: cloth on a forearm`);
      }
    }
  });

  it('stay as light as the people they replace', () => {
    for (const build of BUILDS) for (const o of outfits) {
      const near = humanBody({ ...base, build, hair: 'long', ...o }, true).part.length, far = humanBody({ ...base, build, hair: 'long', ...o }, false).part.length;
      assert.ok(near < 35000, `${build} ${JSON.stringify(o)}: ${near} up close`);
      assert.ok(far < 8000, `${build} ${JSON.stringify(o)}: ${far} from afar`);
    }
  });

  it('close a hand without moving anything else, left and right alike, round where a bar runs', () => {

    const s = skinSurface(bodyOf('m', {}), true, () => false), at = { left: [] as number[], right: [] as number[] };
    let moved = 0;
    for (let i = 0; i < s.kind.length; i++) {
      const whose = s.ref[i * 4 + 1] > -0.9 ? 0 : s.moves[1][i * 4 + 3];
      if (!whose) continue;
      assert.equal(Math.abs(whose), 127);
      assert.equal(whose < 0, s.position[i * 3 + 2] < 0);
      const far = Math.hypot(s.moves[1][i * 4], s.moves[1][i * 4 + 1], s.moves[1][i * 4 + 2]) * GRIP_SCALE;
      if (far < 0.002) continue;
      moved++;
      (whose < 0 ? at.left : at.right).push(far);
      // Nothing above the wrist.
      assert.ok(s.position[i * 3 + 1] < 1.03, `a point at ${s.position[i * 3 + 1]} moves`);
    }
    assert.ok(moved > 400, `${moved} points move`);
    assert.equal(at.left.length, at.right.length);
    assert.ok(Math.max(...at.left) > 0.06 && Math.max(...at.left) < 0.12);
    holdOfStore().forEach((q, c) => assert.ok(Math.abs(q - HOLD[c]) < 0.0015, 'HOLD is what the tool measured'));
  });
});
