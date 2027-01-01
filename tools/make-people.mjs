/*
  Makes src/scripts/walk/data/people.bin: the bodies, heads and faces of everybody in the walk.

    git clone --depth 1 https://github.com/makehumancommunity/makehuman ../makehuman
    npm install --no-save meshoptimizer
    node tools/make-people.mjs ../makehuman

  The source is the base mesh of MakeHuman and its shapes ("targets"), which are CC0. Nobody in it is
  a real person. Here a woman, a man and a child are mixed from it, bent into the pose the walk's
  people are built in (humans.ts: arms and legs held out straight, fingers relaxed), and packed with
  the shapes that make one face different from the next, what a face can do, and how much light
  reaches each point. Everything is symmetric, so only one side of each shape is kept.
*/
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MeshoptSimplifier } from 'meshoptimizer';

import { BIND_ARM, BIND_LEG, HEAD_Y, JOINTS as J, SHOULDER } from '../src/scripts/walk/humans.ts';

const SRC = `${process.argv[2] ?? '../makehuman'}/makehuman/data/`;
const OUT = new URL('../src/scripts/walk/data/people.bin', import.meta.url);

// ---------- The source ----------
const V0 = [], quads = [];
{
  let g = '';
  for (const line of readFileSync(`${SRC}3dobjs/base.obj`, 'utf8').split('\n')) {
    const t = line.trim().split(/\s+/);
    if (t[0] === 'v') V0.push(+t[1], +t[2], +t[3]);
    else if (t[0] === 'g') g = t[1];
    else if (t[0] === 'f') quads.push({ g, v: t.slice(1).map((q) => +q.split('/')[0] - 1) });
  }
}
const targets = new Map();
const target = (name) => {
  if (!targets.has(name)) targets.set(name, readFileSync(`${SRC}targets/${name}.target`, 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.trim().split(/\s+/).map(Number)));
  return targets.get(name);
};
/** The base mesh with shapes added: [name, how much]. */
const mix = (list, from = V0) => {
  const p = Float64Array.from(from);
  for (const [name, k] of list) for (const [i, x, y, z] of target(name)) { p[i * 3] += x * k; p[i * 3 + 1] += y * k; p[i * 3 + 2] += z * k; }
  return p;
};
const RACES = ['caucasian', 'african', 'asian'];
const macro = (sex, age, share = [0.5, 0.25, 0.25]) => [
  ...RACES.map((r, i) => [`macrodetails/${r}-${sex}-${age}`, share[i]]),
  [`macrodetails/universal-${sex}-${age}-averagemuscle-averageweight`, 1],
];
const CAST = { f: macro('female', 'young'), m: macro('male', 'young'), k: macro('male', 'child') };

const rig = JSON.parse(readFileSync(`${SRC}rigs/default.mhskel`, 'utf8'));
const weights = JSON.parse(readFileSync(`${SRC}rigs/default_weights.mhw`, 'utf8')).weights;
const jointOf = (p, bone, end = 'head') => { const ix = rig.joints[rig.bones[bone][end]], o = [0, 0, 0]; for (const i of ix) for (let k = 0; k < 3; k++) o[k] += p[i * 3 + k] / ix.length; return o; };

// ---------- Small math ----------
const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map((v) => v * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), unit = (a) => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The frame with `a` as its first axis and `b` as near as can be to its second. */
const frame = (a, b) => { const x = unit(a), z = unit(cross(x, b)), y = cross(z, x); return [x, y, z]; };
/** The map that takes frame `from` at `p` to frame `to` at `q`, stretched by `k` along each axis. */
const carry = (from, p, to, q, k) => (v) => { const d = sub(v, p), c = from.map((a, i) => dot(d, a) * k[i]); return [0, 1, 2].map((i) => q[i] + to[0][i] * c[0] + to[1][i] * c[1] + to[2][i] * c[2]); };
const turn = (v, axis, a) => { const c = Math.cos(a), s = Math.sin(a), d = dot(v, axis) * (1 - c), x = cross(axis, v); return v.map((q, i) => q * c + x[i] * s + axis[i] * d); };

// ---------- Which of the source's bones belong to which of ours ----------
const groupOf = (bone) => {
  const side = bone.endsWith('.L') ? 'L' : bone.endsWith('.R') ? 'R' : '', b = bone.replace(/\.[LR]$/, '');
  if (/^(root|pelvis|spine05)/.test(b)) return ['hips', side];
  if (/^(spine|breast|clavicle|neck01)/.test(b)) return ['torso', side];
  if (b === 'shoulder01') return ['shoulder', side];
  if (/^upperarm/.test(b)) return ['upper', side];
  if (b === 'lowerarm01') return ['fore', side];
  if (b === 'lowerarm02') return ['wrist', side];
  if (/^(wrist|metacarpal)/.test(b)) return ['hand', side];
  if (/^finger/.test(b)) return [b, side];
  if (/^upperleg/.test(b)) return ['thigh', side];
  if (/^lowerleg/.test(b)) return ['shin', side];
  if (/^(foot|toe)/.test(b)) return ['foot', side];
  return [b === 'neck02' ? 'neck' : 'head', side];
};
const COUNT = V0.length / 3;
const share = Array.from({ length: COUNT }, () => new Map());
for (const [bone, list] of Object.entries(weights)) { const [g, s] = groupOf(bone), key = /^(hips|torso|head|neck)$/.test(g) ? g : `${g}.${s}`; for (const [i, w] of list) share[i].set(key, (share[i].get(key) ?? 0) + w); }

/** Arm and leg directions of the pose the walk's people are built in. `s` is -1 on the left. */
const armDir = (s) => [0, -Math.cos(BIND_ARM), s * Math.sin(BIND_ARM)], legDir = (s) => [0, -Math.cos(BIND_LEG), s * Math.sin(BIND_LEG)];
const WRIST = 0.575;
/** How far each joint of a closed hand bends: round a bar, the thumb over the fingers from the other side. */
const FIST = { finger: [1.15, 1.45, 0.85], thumb: [0.55, 0.75, 0.55] };
/** From the source's axes (x to the left, z forward) to the walk's (x forward, left is -z). */
const swap = ([x, y, z]) => [z, y, -x];

/** Takes points of one person of the source to the walk's pose and size (meters). */
function conform(key, cast = CAST[key], fist = false) {
  const p = mix(cast), at = (b, e) => swap(jointOf(p, b, e));
  let [lo, hi] = [1e9, -1e9];
  for (let i = 0; i < 13380; i++) { lo = Math.min(lo, p[i * 3 + 1]); hi = Math.max(hi, p[i * 3 + 1]); }
  const size = 1.9 / (hi - lo), eye = at('eye.L'), shoulderY = at('upperarm01.L')[1];
  // A child's head is scaled up with the joint (models.ts), so here it is the size of anybody's.
  const headSize = key === 'k' ? size * 0.89 : size;
  const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const maps = new Map();
  const head = carry(I, [eye[0], eye[1], 0], I, [0.0735 - (key === 'k' ? 0.004 : 0), HEAD_Y + 0.0755, 0], [headSize, headSize, headSize]);
  // The trunk, from the crotch to the shoulders. The hips of the rig sit low, and the trunk follows them.
  const crotch = at('upperleg01.L')[1] - 1.15, k = (1.5 - 0.835) / (shoulderY - crotch), mid = at('spine03')[0];
  const trunk = carry(I, [mid, shoulderY, 0], I, [-0.03, 1.5, 0], [size, k, size]);
  maps.set('head', head); maps.set('torso', trunk); maps.set('hips', trunk);
  maps.set('neck', (v) => mul(add(trunk(v), head(v)), 0.5));
  for (const [L, s] of [['L', -1], ['R', 1]]) {
    const sh = at(`upperarm01.${L}`), el = at(`lowerarm01.${L}`), wr = at(`wrist.${L}`), mc = at(`finger3-1.${L}`), dir = armDir(s);
    const pivot = [0, 1.5, s * SHOULDER], joint = (d) => add(pivot, mul(dir, d));
    const up = unit(sub(el, sh)), fo = unit(sub(wr, el)), bend = sub(fo, mul(up, dot(fo, up))), X = [1, 0, 0];
    // The elbow bends forward; the thumb leads.
    const thumb = sub(at(`finger2-1.${L}`), at(`finger5-1.${L}`)), to = frame(dir, X);
    maps.set(`upper.${L}`, carry(frame(up, bend), sh, to, pivot, [0.33 / len(sub(el, sh)), size, size]));
    const fk = [(WRIST - 0.33) / len(sub(wr, el)), size, size];
    maps.set(`fore.${L}`, carry(frame(fo, bend), el, to, joint(0.33), fk));
    const axis = unit(sub(mc, wr)), hand = carry(frame(axis, thumb), wr, to, joint(WRIST), [size * 0.95, size * 0.95, size * 0.95]);
    const half2 = unit(add(unit(bend), unit(sub(thumb, mul(fo, dot(thumb, fo))))));
    maps.set(`wrist.${L}`, carry(frame(fo, half2), el, to, joint(0.33), fk));
    maps.set(`hand.${L}`, hand);
    // Relaxed fingers: each joint bends a little toward the palm, the little finger most.
    for (let f = 1; f <= 5; f++) {
      const bends = fist ? (f === 1 ? FIST.thumb : FIST.finger) : f === 1 ? [0.34, 0.3, 0.3] : [0.3 + f * 0.05, 0.46 + f * 0.04, 0.3 + f * 0.02];
      let chainTo = [];
      for (let q = 1; q <= 3; q++) {
        const root = hand(at(`finger${f}-${q}.${L}`));
        chainTo = [...chainTo, [root, bends[q - 1]]];
        const chain = chainTo;
        // Fingers stand fanned out in the source; lay them side by side.
        const seg = sub(hand(at(`finger${f}-3.${L}`)), hand(at(`finger${f}-1.${L}`))), fan = f === 1 ? 0 : [0.035, 0, -0.035, -0.08][f - 2] - Math.atan2(dot(seg, X), dot(seg, dir));
        maps.set(`finger${f}-${q}.${L}`, (v) => {
          let w = hand(v);
          for (let c = chain.length - 1; c >= 0; c--) w = add(chain[c][0], fist && f === 1 ? turn(sub(w, chain[c][0]), dir, -s * chain[c][1]) : turn(sub(w, chain[c][0]), f === 1 ? unit([0.55, 0, 0.8 * -s]) : X, (f === 1 ? -0.6 : 1) * s * chain[c][1]));
          const r0 = chain[0][0];
          return add(r0, turn(sub(w, r0), unit(cross(dir, X)), fan));
        });
      }
    }
    maps.set(`shoulder.${L}`, (v) => mul(add(trunk(v), maps.get(`upper.${L}`)(v)), 0.5));
    // Legs: the thigh starts at the crotch, since that is where the rig bends.
    const hip = at(`upperleg01.${L}`), kn = at(`lowerleg01.${L}`), an = at(`foot.${L}`), ld = legDir(s), hipTo = [0, 0.9, s * 0.09], J2 = (d) => add(hipTo, mul(ld, d));
    const top = add(hip, mul(sub(kn, hip), 0.16)), fwd = [1, 0, 0];
    maps.set(`thigh.${L}`, carry(frame(sub(kn, hip), fwd), top, frame(ld, fwd), J2(0.0), [0.44 / len(sub(kn, top)), size, size]));
    maps.set(`shin.${L}`, carry(frame(sub(an, kn), fwd), kn, frame(ld, fwd), J2(0.44), [0.4 / len(sub(an, kn)), size, size]));
    const ankle = J2(0.84), sole = lo;
    maps.set(`foot.${L}`, (v) => { const d = sub(v, an); return [ankle[0] + d[0] * size * 0.97, Math.max(0.002, (v[1] - sole) * (ankle[1] / (an[1] - sole))), ankle[2] + d[2] * size]; });
  }
  return (q) => {
    const out = new Float64Array(q.length);
    for (let i = 0; i < COUNT; i++) {
      const v = swap([q[i * 3], q[i * 3 + 1], q[i * 3 + 2]]);
      const list = share[i].size ? [...share[i]] : [['head', 1]];
      let sum = 0, o = [0, 0, 0];
      for (const [g, w] of list) { o = add(o, mul((maps.get(g) ?? head)(v), w)); sum += w; }
      for (let c = 0; c < 3; c++) out[i * 3 + c] = o[c] / sum;
    }
    return out;
  };
}
const pose = Object.fromEntries(Object.keys(CAST).map((k) => [k, conform(k)]));
const body = Object.fromEntries(Object.keys(CAST).map((k) => [k, pose[k](mix(CAST[k]))]));

// ---------- What is kept ----------
/** Kinds of point: skin, eyeball, teeth. */
const KIND = { body: 0, 'helper-l-eye': 1, 'helper-r-eye': 1, 'helper-upper-teeth': 2 };
const tris = { 0: [], 1: [], 2: [] };
for (const { g, v } of quads) {
  if (!(g in KIND)) continue;
  const list = tris[KIND[g]];
  list.push(v[0], v[1], v[2]);
  if (v.length === 4) list.push(v[0], v[2], v[3]);
}
const kind = new Uint8Array(COUNT).fill(255);
for (const [k, list] of Object.entries(tris)) for (const v of list) kind[v] = +k;

const P = body.m, Y = (v) => (body.f[v * 3 + 1] + body.m[v * 3 + 1]) / 2;
const headish = (v) => (share[v].get('head') ?? 0) + (share[v].get('neck') ?? 0) + (kind[v] ? 1 : 0);
const handish = (v) => [...share[v]].reduce((s, [g, w]) => s + (/^(hand|finger)/.test(g) ? w : 0), 0);

// ---------- Light: how much of the sky each point of the head and hands sees ----------
function skyOf(pos, list, centers) {
  const N = COUNT, seen = new Float64Array(N), total = new Float64Array(N), normal = new Float64Array(N * 3);
  for (let i = 0; i < list.length; i += 3) {
    const [a, b, c] = [list[i], list[i + 1], list[i + 2]].map((v) => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]), n = cross(sub(b, a), sub(c, a));
    for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) normal[list[i + q] * 3 + k] += n[k];
  }
  const VIEWS = 180, G = 260;
  for (const [center, reach, pick] of centers) {
    const part = [];
    for (let i = 0; i < list.length; i += 3) if (len(sub([pos[list[i] * 3], pos[list[i] * 3 + 1], pos[list[i] * 3 + 2]], center)) < reach) part.push(list[i], list[i + 1], list[i + 2]);
    const verts = [...new Set(part)].filter(pick);
    for (let s = 0; s < VIEWS; s++) {
      const y = 1 - (2 * s + 1) / VIEWS, r = Math.sqrt(1 - y * y), az = s * 2.399963, d = [r * Math.cos(az), y, r * Math.sin(az)];
      const u = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), w = cross(d, u), depth = new Float32Array(G * G).fill(-9);
      const see = (v, off = 0) => { const n = off ? unit([normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]]) : [0, 0, 0], q = [0, 1, 2].map((k) => pos[v * 3 + k] + n[k] * off - center[k]); return [(dot(q, u) / reach / 2.1 + 0.5) * G, (dot(q, w) / reach / 2.1 + 0.5) * G, dot(q, d)]; };
      for (let i = 0; i < part.length; i += 3) {
        const [A, B, C] = [see(part[i]), see(part[i + 1]), see(part[i + 2])], area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
        if (Math.abs(area) < 1e-7) continue;
        for (let j = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))); j <= Math.min(G - 1, Math.max(A[1], B[1], C[1])); j++) for (let h = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))); h <= Math.min(G - 1, Math.max(A[0], B[0], C[0])); h++) {
          const b = ((h + 0.5 - A[0]) * (C[1] - A[1]) - (j + 0.5 - A[1]) * (C[0] - A[0])) / area, c = ((B[0] - A[0]) * (j + 0.5 - A[1]) - (B[1] - A[1]) * (h + 0.5 - A[0])) / area;
          if (b < 0 || c < 0 || b + c > 1) continue;
          const z = A[2] + (B[2] - A[2]) * b + (C[2] - A[2]) * c;
          if (z > depth[h + j * G]) depth[h + j * G] = z;
        }
      }
      for (const v of verts) {
        const facing = dot(unit([normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]]), d);
        if (facing < 0.05) continue;
        total[v] += facing;
        const [h, j, z] = see(v, 0.0015), known = depth[Math.floor(h) + Math.floor(j) * G] ?? -9;
        if (z > known - 0.0008) seen[v] += facing;
      }
    }
  }
  return Float64Array.from(seen, (v, i) => (total[i] ? v / total[i] : 1));
}
const shell = [...tris[0], ...tris[1]];
const handAt = (s) => add([0, 1.5, s * SHOULDER], mul(armDir(s), WRIST + 0.07));
const sky = skyOf(P, shell, [[[0, HEAD_Y + 0.06, 0], 0.24, (v) => Y(v) > 1.56], [handAt(-1), 0.14, (v) => handish(v) > 0.3 && P[v * 3 + 2] < 0], [handAt(1), 0.14, (v) => handish(v) > 0.3 && P[v * 3 + 2] > 0]]);

// ---------- Shapes ----------
const two = (n) => [[`${n}-incr`, 0.5], [`${n}-decr`, -0.5]], pair = (folder, a, b, k = 1) => [[`${folder}-${a}`, k / 2], [`${folder}-${b}`, -k / 2]];
const LR = (folder, name) => ['l', 'r'].map((s) => `${folder}/${s}-${name}`);
/** Each is a difference from the cast above: something added to anybody, or somebody else's head on the same neck. */
const other = (age, share2) => ({ cast: { f: macro('female', age, share2), m: macro('male', age, share2) } });
const SHAPES = {
  african: other('young', [0, 1, 0]),
  asian: other('young', [0, 0, 1]),
  european: other('young', [1, 0, 0]),
  old: other('old'),
  fat: two('head/head-fat'),
  round: [['head/head-round', 0.6], ['head/head-rectangular', -0.4]],
  square: [['head/head-square', 0.7], ['head/head-triangular', -0.3]],
  oval: [['head/head-oval', 0.6], ['head/head-diamond', -0.4]],
  noseWide: [...two('nose/nose-scale-horiz'), ...two('nose/nose-flaring')],
  noseLong: [...two('nose/nose-scale-depth'), ...pair('nose/nose-point', 'down', 'up')],
  noseHump: two('nose/nose-hump'),
  noseCurve: pair('nose/nose-curve', 'convex', 'concave'),
  noseBroad: [...two('nose/nose-width1'), ...two('nose/nose-width2')],
  mouthWide: two('mouth/mouth-scale-horiz'),
  lipsFull: [...two('mouth/mouth-lowerlip-volume'), ...two('mouth/mouth-upperlip-volume'), ...two('mouth/mouth-lowerlip-height'), ...two('mouth/mouth-upperlip-height')],
  mouthHigh: pair('mouth/mouth-trans', 'up', 'down', 0.7),
};
const has = (n) => { try { target(n); return true; } catch { return false; } };
const maybe = (names) => names.filter(([n]) => has(n) || !console.warn('no such shape:', n));
SHAPES.chinLong = maybe(two('chin/chin-height'));
SHAPES.chinOut = maybe([...two('chin/chin-prominent')]);
SHAPES.chinWide = maybe(two('chin/chin-width'));
SHAPES.jaw = maybe([['chin/chin-bones-incr', 0.5], ['chin/chin-bones-decr', -0.5]]);
SHAPES.cheekBones = maybe(LR('cheek', 'cheek-bones').flatMap((n) => two(n)));
SHAPES.cheekFull = maybe(LR('cheek', 'cheek-volume').flatMap((n) => two(n)));
SHAPES.eyesBig = maybe(LR('eyes', 'eye-scale').flatMap((n) => two(n)));
SHAPES.eyesTilt = maybe(LR('eyes', 'eye-corner2').flatMap((n) => pair(n, 'up', 'down')));
SHAPES.brow = maybe(pair('forehead/forehead-trans', 'forward', 'backward'));
SHAPES.foreheadHigh = maybe(two('forehead/forehead-scale-vert'));
SHAPES.girl = { cast: { k: macro('female', 'child') } };
/** What a face can do. */
const U = 'expression/units/caucasian/';
const MOVES = {
  blink: [[`${U}eye-left-closure`, 1], [`${U}eye-right-closure`, 1]],
  smile: [[`${U}mouth-corner-puller`, 1], [`${U}mouth-retraction`, 0.25]],
  open: [[`${U}mouth-open`, 0.55], [`${U}mouth-parling`, 0.3]],
};
const change = (key, list) => { const a = pose[key](mix(list, mix(CAST[key]))), b = body[key]; return a.map((v, i) => v - b[i]); };

// ---------- Left and right ----------
// Who is whose mirror image, found on the man and held to for everything.
const used = [...new Set(Object.values(tris).flat())];
const twin = new Int32Array(COUNT).fill(-1);
{
  const cell = (x, y, z) => `${Math.round(x * 400)},${Math.round(y * 400)},${Math.round(z * 400)}`, cells = new Map(), flat = mix(CAST.m);
  const at = (v) => [flat[v * 3] * 0.1, flat[v * 3 + 1] * 0.1, flat[v * 3 + 2] * 0.1];
  for (const v of used) { const k = cell(...at(v)); cells.set(k, [...(cells.get(k) ?? []), v]); }
  for (const v of used) {
    const [x, y, z] = at(v);
    let best = 0.0045;
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const k of [-1, 0, 1]) for (const o of cells.get(cell(-x + i / 400, y + j / 400, z + k / 400)) ?? []) {
      const q = at(o), d = Math.hypot(q[0] + x, q[1] - y, q[2] - z);
      if (kind[o] === kind[v] && d < best) { best = d; twin[v] = o; }
    }
  }
  // A pair has to agree that it is one.
  for (const v of used) if (twin[v] < 0 || twin[twin[v]] !== v) twin[v] = -1;
}
const lost = used.filter((v) => twin[v] < 0);
console.log(`${used.length} points, ${lost.length} without a mirror image`);
const even = (p) => { const o = p.slice(); for (const v of used) { const t = twin[v]; if (t < 0) continue; o[v * 3] = (p[v * 3] + p[t * 3]) / 2; o[v * 3 + 1] = (p[v * 3 + 1] + p[t * 3 + 1]) / 2; o[v * 3 + 2] = t === v ? 0 : (p[v * 3 + 2] - p[t * 3 + 2]) / 2; } return o; };
for (const k of Object.keys(body)) body[k] = even(body[k]);

// Chests are smoothed: clothes lie over them and nobody needs more.
{
  const near = Array.from({ length: COUNT }, () => new Set());
  for (let i = 0; i < tris[0].length; i += 3) for (let q = 0; q < 3; q++) { const [a, b] = [tris[0][i + q], tris[0][i + ((q + 1) % 3)]]; near[a].add(b); near[b].add(a); }
  for (const [k, rounds] of [['f', 26], ['m', 24], ['k', 40]]) {
    const p = body[k];
    for (let n = 0; n < rounds; n++) {
      const o = p.slice();
      for (const v of used) {
        if (kind[v]) continue;
        const w = smooth(1.2, 1.26, o[v * 3 + 1]) * smooth(1.45, 1.4, o[v * 3 + 1]) * smooth(0.03, 0.06, o[v * 3]) * smooth(0.155, 0.14, Math.abs(o[v * 3 + 2]));
        if (w > 0) for (let c = 0; c < 3; c++) { let q = 0; for (const a of near[v]) q += o[a * 3 + c]; p[v * 3 + c] += (q / near[v].size - o[v * 3 + c]) * 0.7 * w; }
      }
    }
    // Where the points sit close together it takes many more rounds to get as even.
    const dense = used.filter((v) => !kind[v] && p[v * 3 + 1] > 1.22 && p[v * 3 + 1] < 1.44 && p[v * 3] > 0.04 && Math.abs(p[v * 3 + 2]) < 0.15 && [...near[v]].reduce((d, a) => d + Math.hypot(p[a * 3] - p[v * 3], p[a * 3 + 1] - p[v * 3 + 1], p[a * 3 + 2] - p[v * 3 + 2]), 0) / near[v].size < 0.0115);
    for (let n = 0; n < 200; n++) for (const v of dense) for (let c = 0; c < 3; c++) { let q = 0; for (const a of near[v]) q += p[a * 3 + c]; p[v * 3 + c] += (q / near[v].size - p[v * 3 + c]) * 0.8; }
  }
}

// ---------- Lower detail ----------
await MeshoptSimplifier.ready;
const ref = body.f.map((v, i) => (v + body.m[i]) / 2);
const thin = (list, share2, weight) => {
  const ix = [...new Set(list)], at = new Map(ix.map((v, i) => [v, i])), pos = new Float32Array(ix.length * 3), attr = new Float32Array(ix.length * 2);
  ix.forEach((v, i) => { for (let c = 0; c < 3; c++) pos[i * 3 + c] = ref[v * 3 + c]; attr[i * 2] = sky[v]; attr[i * 2 + 1] = lips[v]; });
  const [out] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(list, (v) => at.get(v)), pos, 3, attr, 2, [weight, weight], null, Math.round((list.length * share2) / 3) * 3, 1, ['LockBorder']);
  return Array.from(out, (i) => ix[i]);
};
/** The red of the lips: what the lips' own shapes move. */
const lips = new Float64Array(COUNT);
let eye;
{
  const reach = (names) => { const d = new Float64Array(COUNT); for (const n of names) for (const [i, x, y, z] of target(n)) d[i] = Math.max(d[i], Math.hypot(x, y, z)); const top = d.reduce((a, b) => Math.max(a, b), 0); return d.map((v) => v / top); };
  const a = reach(['mouth/mouth-lowerlip-volume-incr']), b = reach(['mouth/mouth-upperlip-volume-incr']);
  for (let v = 0; v < COUNT; v++) lips[v] = smooth(0.12, 0.45, Math.max(a[v], b[v]));
}
/** The edge of the upper lid, where the lashes grow: skin that touches the eyeball and comes down in a blink. */
const lash = new Float64Array(COUNT);
{
  const balls = [-1, 1].map((s) => { const q = [...new Set(tris[1])].filter((v) => ref[v * 3 + 2] * s > 0), c = [0, 1, 2].map((k) => (Math.min(...q.map((v) => ref[v * 3 + k])) + Math.max(...q.map((v) => ref[v * 3 + k]))) / 2); return { c, r: Math.max(...q.map((v) => len(sub([ref[v * 3], ref[v * 3 + 1], ref[v * 3 + 2]], c)))) }; });
  const fall = change('m', [[`expression/units/caucasian/eye-left-closure`, 1], [`expression/units/caucasian/eye-right-closure`, 1]]);
  eye = { c: [balls[1].c[0], balls[1].c[1] - HEAD_Y, balls[1].c[2]], r: balls[1].r };
  const most = used.reduce((m, v) => Math.min(m, fall[v * 3 + 1]), 0);
  for (const v of tris[0]) {
    const p = [ref[v * 3], ref[v * 3 + 1], ref[v * 3 + 2]], b = balls[p[2] < 0 ? 0 : 1], d = len(sub(p, b.c)) / b.r;
    lash[v] = smooth(1.12, 1.03, d) * smooth(0.25, 0.6, fall[v * 3 + 1] / most);
  }
}
const part = (ok) => { const o = []; for (let i = 0; i < tris[0].length; i += 3) { const t = [tris[0][i], tris[0][i + 1], tris[0][i + 2]]; if (ok(t)) o.push(...t); } return o; };
const isHead = (t) => t.every((v) => headish(v) > 0.35), isHand = (t) => t.every((v) => handish(v) > 0.45);
const headTris = part(isHead), handTris = part(isHand), restTris = part((t) => !isHead(t) && !isHand(t));
const coarse = [...thin(headTris, 0.17, 0.02), ...thin(handTris, 0.13, 0), ...thin(restTris, 0.16, 0), ...tris[1]];

// ---------- Order: the coarse points first, heads before the rest ----------
const order = [], place = new Int32Array(COUNT).fill(-1);
const take = (v) => { if (place[v] < 0) { place[v] = order.length; order.push(v); } };
const coarseSet = [...new Set(coarse)], moving = (v) => headish(v) > 0.02;
coarseSet.filter(moving).forEach(take);
const few = () => order.length;
const coarseHead = few();
coarseSet.forEach(take);
const coarseAll = few();
used.filter(moving).forEach(take);
const fineHead = few();
used.forEach(take);
const N = order.length;
// Heads are [0, coarseHead) and [coarseAll, fineHead): one list of points that shapes move.
const heads = [...order.slice(0, coarseHead), ...order.slice(coarseAll, fineHead)];

// ---------- Packing ----------
const blob = [];
let length = 0;
const put = (a) => { const o = length, b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), gap = (4 - (b.length % 4)) % 4; blob.push(b, Buffer.alloc(gap)); length += b.length + gap; return o; };
/** Only one side is kept. For each point of a list: which row holds it, and MIRROR when that is its twin's. */
const MIRROR = 0x8000;
const halves = (list) => {
  const kept = [], row = new Map();
  for (const v of list) if (twin[v] < 0 || !row.has(twin[v])) { row.set(v, kept.length); kept.push(v); } else row.set(v, row.get(twin[v]) | MIRROR);
  return { kept, table: Uint16Array.from(list, (v) => row.get(v)) };
};
const hands = order.filter((v) => handish(v) > 0.02);
const half = new Map([[order, halves(order)], [heads, halves(heads)], [hands, halves(hands)]]);
const pack = (d, list, Kind, top) => { const all = half.get(list).kept.flatMap((v) => [d[v * 3], d[v * 3 + 1], d[v * 3 + 2]]), scale = all.reduce((m, q) => Math.max(m, Math.abs(q)), 0) / top || 1; return { at: put(Kind.from(all, (q) => Math.round(q / scale))), scale }; };

const OURS = { hips: [J.hips], torso: [J.torso], head: [J.head], neck: [J.torso, J.head] };
const skinI = new Uint8Array(N * 4), skinW = new Uint8Array(N * 4);
order.forEach((v, i) => {
  const w = new Map(), give = (b, k) => w.set(b, (w.get(b) ?? 0) + k);
  for (const [g, k] of share[v].size && !kind[v] ? share[v] : [['head', 1]]) {
    const [n, s] = g.split('.'), L = s === 'L';
    if (OURS[n]) for (const b of OURS[n]) give(b, k / OURS[n].length);
    else if (n === 'shoulder') { give(J.torso, k * 0.5); give(L ? J.armL : J.armR, k * 0.5); }
    else if (n === 'upper') give(L ? J.armL : J.armR, k);
    else if (/^(fore|wrist|hand|finger)/.test(n)) {
      // The forearm turns more the nearer it is to the wrist.
      const s0 = L ? -1 : 1, p = body.m.slice(v * 3, v * 3 + 3), w1 = /^(hand|finger)/.test(n) ? 1 : smooth(0.43, WRIST, dot(sub(p, [0, 1.5, s0 * SHOULDER]), armDir(s0)));
      give(L ? J.foreL : J.foreR, k * (1 - w1)); give(L ? J.wristL : J.wristR, k * w1);
    }
    else if (n === 'thigh') give(L ? J.legL : J.legR, k);
    else if (n === 'shin') give(L ? J.kneeL : J.kneeR, k);
    else give(L ? J.footL : J.footR, k);
  }
  const best = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = best.reduce((a, b) => a + b[1], 0);
  let left = 255;
  best.forEach(([b, k], c) => { const q = c === best.length - 1 ? left : Math.round((k / sum) * 255); skinI[i * 4 + c] = b; skinW[i * 4 + c] = q; left -= q; });
});

const header = {
  points: N, coarseHead, coarseAll, fineHead,
  rows: { all: put(half.get(order).table), heads: put(half.get(heads).table), hands: put(half.get(hands).table) },
  hands: { at: put(Uint16Array.from(hands, (v) => place[v])), count: hands.length },
  base: Object.fromEntries(Object.keys(body).map((k) => [k, pack(body[k], order, Int16Array, 32767)])),
  ref: pack(ref.map((v, i) => (i % 3 === 1 ? v - HEAD_Y : v)), heads, Int16Array, 32767),
  shapes: {}, moves: {},
  skinIndex: put(skinI), skinWeight: put(skinW),
  kind: put(Uint8Array.from(order, (v) => kind[v])), sky: put(Uint8Array.from(order, (v) => Math.round(sky[v] * 255))), lips: put(Uint8Array.from(order, (v) => Math.round(lips[v] * 255))), lash: put(Uint8Array.from(order, (v) => Math.round(lash[v] * 255))), eye,
  index: {},
};
// Shapes fade out down the neck, so every head sits on every pair of shoulders.
const rooted = (d) => d.map((v, i) => v * smooth(-0.125, -0.05, ref[Math.floor(i / 3) * 3 + 1] - HEAD_Y));
for (const [name, s] of Object.entries(SHAPES)) {
  header.shapes[name] = Array.isArray(s) ? pack(rooted(even(change('m', s))), heads, Int8Array, 127)
    : Object.fromEntries(Object.entries(s.cast).map(([k, cast]) => { const a = even(conform(k, cast)(mix(cast))); return [k, pack(rooted(a.map((v, i) => v - body[k][i])), heads, Int8Array, 127)]; }));
}
{
  const closed = conform('m', CAST.m, true)(mix(CAST.m));
  header.grip = pack(even(closed.map((v, i) => v - body.m[i])), hands, Int8Array, 127);
  // The middle of the closed hand, where a bar runs: how far below the wrist, and how far to the palm's side.
  const ring = hands.filter((v) => /^finger[2-5]/.test([...share[v]].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '') && body.m[v * 3 + 2] > 0), dir = armDir(1), palm = [0, Math.sin(BIND_ARM), Math.cos(BIND_ARM)].map((q) => -q);
  const from = add([0, 1.5, SHOULDER], mul(dir, WRIST)), at = ring.map((v) => sub([closed[v * 3], closed[v * 3 + 1], closed[v * 3 + 2]], from));
  const middle = (axis) => { const q = at.map((p) => dot(p, axis)).sort((a, b) => a - b); return (q[Math.floor(q.length * 0.04)] + q[Math.floor(q.length * 0.96)]) / 2; };
  header.hold = [middle([1, 0, 0]), middle(dir), middle(palm)];
  console.log('the middle of a fist, from the wrist', header.hold.map((q) => q.toFixed(3)).join(' '));
}
for (const [name, s] of Object.entries(MOVES)) header.moves[name] = pack(even(change('m', s)), heads, Int8Array, 127);
const index = (name, list) => { header.index[name] = { at: put(Uint16Array.from(list, (v) => place[v])), count: list.length }; };
index('coarse', coarse); index('fine', tris[0]); index('eyes', tris[1]); index('teeth', tris[2]);
let json = JSON.stringify(header);
json += ' '.repeat((4 - (json.length % 4)) % 4);
const first = Buffer.alloc(4);
first.writeUInt32LE(json.length);
const raw = Buffer.concat([first, Buffer.from(json), ...blob]), small = gzipSync(raw, { level: 9 });
writeFileSync(OUT, small);
console.log(`${N} points (${heads.length} on the head), coarse ${coarseAll} points and ${coarse.length / 3} triangles, fine ${tris[0].length / 3}; ${Math.round(raw.length / 1024)} KB, ${Math.round(small.length / 1024)} KB packed`);
