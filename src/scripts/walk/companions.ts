/*
  What people push, pull or lean on, and who they walk with: a pram, a shopping trolley on two
  wheels, a suitcase, a walking stick, and somebody's hand.

  Each takes a person from makePerson() and gives back the same person with it: the thing hangs
  on their group, and `animate` puts their hands where it is. Whoever moves them need not know.
*/
import * as THREE from 'three';
import { collapseRig } from './bake';
import { M, NPC_HAIRS, NPC_SKINS, NPC_TOPS, box, cyl, holdAt, makePerson, rod, sphere, type Hold, type PersonLook, type PersonModel, type Reach } from './models';
import { addBody } from './solid';
import { strideAt } from './gait';
import { oneOf, fact } from './wardrobe';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type State = Parameters<PersonModel['animate']>[1];

/** Something whose wheels turn with the ground it covers, hung on its owner at their own scale. */
function rolling(m: PersonModel, thing: THREE.Group, wheels: THREE.Object3D[], r: number) {
  // The person is scaled to their height; what they push is not.
  thing.scale.setScalar(1 / m.group.scale.y);
  m.group.add(collapseRig(thing));
  let last = Number.NaN;
  return (t: number, speed: number) => {
    const dt = Number.isFinite(last) ? Math.max(0, Math.min(0.1, t - last)) : 0;
    last = t;
    for (const w of wheels) w.rotation.z -= (speed * dt) / r;
  };
}

function wheel(r: number, w: number, tire: THREE.Material, hub: THREE.Material) {
  const g = new THREE.Group(), a = cyl(r, r, w, tire, 16), b = cyl(r * 0.62, r * 0.62, w * 1.08, hub, 10);
  a.rotation.x = b.rotation.x = Math.PI / 2;
  g.add(a, b);
  for (let i = 0; i < 3; i++) { const s = box(r * 1.5, r * 0.14, w * 1.16, tire); s.rotation.z = (i * Math.PI) / 3; g.add(s); }
  // Turned every frame, so no bake may take it apart.
  g.userData.dynamic = true;
  return g;
}

const FABRICS = [0x2f3b52, 0x6d3b47, 0x3f6b5c, 0x4a4a50, 0xb8452f, 0x7a6a8a];

/** A pram with a hood and a baby in it, pushed with both hands. */
export function withPram(m: PersonModel, seed = 0): PersonModel {
  const g = new THREE.Group(), frame = M(0xb9bec5, 0.35, 0.6), dark = M(0x26272b, 0.85), cloth = M(oneOf(FABRICS, fact(seed, 1)), 0.9), skin = M(oneOf([0xf2c49e, 0xe0ac7e, 0xc68a5e, 0x8d5a3b], fact(seed, 2)), 0.6);
  const X = 0.86, wheels: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    for (const [x, r] of [[X - 0.3, 0.125], [X + 0.36, 0.09]]) {
      const w = wheel(r, 0.045, dark, frame);
      w.position.set(x, r, s * 0.24);
      g.add(w);
      wheels.push(w);
    }
    // From the back wheel up to the seat, from the front wheel up to the bar.
    g.add(rod(V(X - 0.3, 0.125, s * 0.215), V(X + 0.12, 0.62, s * 0.215), 0.012, frame), rod(V(X + 0.36, 0.09, s * 0.215), V(0.37, 1.0, s * 0.215), 0.012, frame));
  }
  g.add(rod(V(X - 0.3, 0.125, -0.215), V(X - 0.3, 0.125, 0.215), 0.01, frame), rod(V(X + 0.36, 0.09, -0.215), V(X + 0.36, 0.09, 0.215), 0.01, frame));
  const bar = rod(V(0.37, 1.0, -0.235), V(0.37, 1.0, 0.235), 0.019, dark);
  g.add(bar);
  // The bassinet: a tub with rounded ends, a cover over the legs and a hood over the head.
  const tub = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.42, 6, 14, 1), cloth);
  tub.rotation.z = Math.PI / 2;
  tub.scale.set(0.62, 1, 1.06);
  tub.position.set(X + 0.04, 0.68, 0);
  const rim = new THREE.Mesh(new THREE.CapsuleGeometry(0.192, 0.42, 4, 14, 1), M(0xe9e3d6, 0.95));
  rim.rotation.z = Math.PI / 2;
  rim.scale.set(0.2, 1, 1.02);
  rim.position.set(X + 0.04, 0.77, 0);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.235, 16, 8, 0, Math.PI, 0, Math.PI * 0.62), cloth.clone());
  hood.material.side = THREE.DoubleSide;
  hood.rotation.set(0, Math.PI, 0);
  hood.rotation.order = 'YXZ';
  hood.rotation.set(-0.18, -Math.PI / 2, 0);
  hood.scale.set(0.92, 1.18, 1.02);
  hood.position.set(X + 0.1, 0.76, 0);
  g.add(tub, rim, hood);
  // The baby looks back at whoever pushes.
  const head = sphere(0.075, skin, 12, 9);
  head.position.set(X + 0.16, 0.84, 0);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.079, 12, 6, 0, Math.PI * 2, 0, 1.5), M(oneOf([0xf4f1ea, 0xd98c5f, 0x8fb3c9, 0xd9a441], fact(seed, 3)), 0.95));
  cap.position.copy(head.position);
  cap.rotation.z = -0.5;
  const blanket = sphere(0.17, M(oneOf([0xe8d9b8, 0xb9cfd8, 0xd9b0a4, 0xbfd0b4], fact(seed, 4)), 0.98), 14, 8);
  blanket.scale.set(1.35, 0.5, 0.98);
  blanket.position.set(X - 0.08, 0.775, 0);
  g.add(head, cap, blanket);
  for (const s of [-1, 1]) { const eye = sphere(0.0075, M(0x1c1410, 0.3), 6, 5); eye.position.set(X + 0.091, 0.85, s * 0.027); g.add(eye); }
  // Shopping in the net underneath, and a bag on the bar.
  const net = box(0.42, 0.13, 0.34, dark);
  net.position.set(X + 0.02, 0.3, 0);
  g.add(net);
  if (fact(seed, 5) < 0.6) { const bag = box(0.1, 0.26, 0.3, M(oneOf(FABRICS, fact(seed, 6)), 0.9)); bag.position.set(0.48, 0.83, 0); g.add(bag); }
  const roll = rolling(m, g, wheels, 0.11);
  const k = 1 / m.group.scale.y, reach: Reach = [holdAt(0.37 * k, k, -0.15, [0, 0, 1]), holdAt(0.37 * k, k, 0.15, [0, 0, -1])];
  addBody(g, { x0: 0.5, x1: 1.25, r: 0.26, top: 1.0, polite: true });
  return { ...m, animate: (t: number, s: State) => { roll(t, s.speed); m.animate(t, { ...s, pose: s.pose === 'stand' ? 'walk' : s.pose, reach }); } };
}

/** A two-wheeled shopping trolley, or a suitcase, pulled along behind in the right hand. */
export function withTrolley(m: PersonModel, kind: 'shopping' | 'suitcase', seed = 0): PersonModel {
  const g = new THREE.Group(), frame = M(0x8d939c, 0.4, 0.5), dark = M(0x26272b, 0.85), wheels: THREE.Object3D[] = [];
  const color = oneOf(kind === 'shopping' ? [0x8a2f3a, 0x2f4a6b, 0x3f6b5c, 0x5a4a6b] : [0x2b2b30, 0x1f5a5a, 0xb8452f, 0xc7bda8], fact(seed, 1)), cloth = M(color, kind === 'shopping' ? 0.92 : 0.45);
  const r = kind === 'shopping' ? 0.085 : 0.035, high = 1.0, held = 0.87 * m.group.scale.y;
  // Built upright over its wheels, then leaned toward the hand.
  for (const s of [-1, 1]) {
    const w = wheel(r, 0.035, dark, frame);
    w.position.set(0, r, s * 0.17);
    g.add(w);
    wheels.push(w);
    g.add(rod(V(0.02, r, s * 0.14), V(0.02, high + 0.06, s * (kind === 'shopping' ? 0.14 : 0.09)), 0.01, frame));
  }
  g.add(rod(V(0.02, high + 0.06, -0.14), V(0.02, high + 0.06, 0.14), 0.014, dark), rod(V(0, r, -0.17), V(0, r, 0.17), 0.009, frame));
  const body = box(0.24, kind === 'shopping' ? 0.56 : 0.58, 0.36, cloth);
  body.position.set(0.13, 0.42, 0);
  g.add(body);
  if (kind === 'shopping') {
    const flap = box(0.27, 0.05, 0.38, M(new THREE.Color(color).multiplyScalar(0.72).getHex(), 0.92));
    flap.position.set(0.14, 0.715, 0);
    const pocket = box(0.03, 0.22, 0.26, M(new THREE.Color(color).multiplyScalar(0.82).getHex(), 0.92));
    pocket.position.set(0.265, 0.36, 0);
    g.add(flap, pocket);
    // The top of a leek and a loaf that would not fit.
    if (fact(seed, 4) < 0.6) for (let i = 0; i < 3; i++) g.add(rod(V(0.1, 0.7, 0.1), V(0.12 + i * 0.05, 0.95 - i * 0.03, 0.13 + (i - 1) * 0.05), 0.011, M(0x5a7a3a, 0.9)));
    if (fact(seed, 5) < 0.6) g.add(rod(V(0.13, 0.66, -0.08), V(0.1, 0.96, -0.12), 0.03, M(0xc08a4a, 0.85)));
  } else for (const y of [0.25, 0.42, 0.59]) { const rib = box(0.252, 0.014, 0.372, M(new THREE.Color(color).multiplyScalar(0.8).getHex(), 0.5)); rib.position.set(0.13, y, 0); g.add(rib); }
  // It stands turned round: what was its front trails behind.
  const lean = new THREE.Group();
  const k = 1 / m.group.scale.y, hand = holdAt(-0.13 * k, held * k, 0.29, [0, 0, -1]);
  const tilt = Math.acos(Math.min(1, held / (high + 0.06)));
  g.rotation.set(0, Math.PI, 0);
  const tip = new THREE.Group();
  tip.add(g);
  tip.rotation.z = -tilt;
  tip.position.set(-0.12 - Math.sin(tilt) * (high + 0.06), 0, 0.29 / k);
  lean.add(tip);
  const roll = rolling(m, lean, wheels, r);
  const reach: Reach = [null, hand];
  addBody(lean, { x0: -0.95, x1: -0.6, r: 0.2, top: 0.8, polite: true });
  return { ...m, animate: (t: number, s: State) => { roll(t, -s.speed); m.animate(t, { ...s, pose: s.pose === 'stand' ? 'walk' : s.pose, reach }); } };
}

/** A walking stick in the right hand, set down with every other step. */
export function withStick(m: PersonModel): PersonModel {
  const g = new THREE.Group(), wood = M(0x5a3a22, 0.6);
  g.add(rod(V(0, 0, 0), V(0, 0.84, 0), 0.011, wood), rod(V(-0.05, 0.85, 0), V(0.07, 0.845, 0), 0.014, wood));
  g.userData.dynamic = true;
  g.scale.setScalar(1 / m.group.scale.y);
  m.group.add(g);
  const k = 1 / m.group.scale.y, hand = holdAt(0.2, 0.855 * k, 0.3, [1, 0, 0]), reach: Reach = [null, hand];
  let last = Number.NaN, ph = 0, amp = 0;
  return {
    ...m,
    animate: (t: number, s: State) => {
      const dt = Number.isFinite(last) ? Math.max(0, Math.min(0.1, t - last)) : 0;
      last = t;
      // On the ground for the longer part of the step, sliding back under the body, then swung forward.
      ph = (ph + dt * strideAt(s.speed * k).hz * (s.speed > 0.05 ? 1 : 0)) % 1;
      amp += ((s.speed > 0.05 ? 1 : 0) - amp) * Math.min(1, dt * 6);
      const down = ph < 0.62, u = down ? ph / 0.62 : (ph - 0.62) / 0.38, reachX = (down ? 0.5 - u : u - 0.5) * 2;
      const span = Math.min(0.34, s.speed * 0.3) * amp, lift = down ? 0 : Math.sin(Math.PI * u) * 0.06 * amp;
      const foot = 0.22 + reachX * span, top = 0.18 + reachX * span * 0.45;
      hand.set(top, 0.855 * k + lift, 0.3);
      g.position.set(foot, lift, 0.3);
      g.rotation.z = Math.atan2(foot - top, 0.86);
      m.animate(t, { ...s, pose: s.pose === 'stand' ? 'walk' : s.pose, reach });
    },
  };
}

/** What each of two people who walk hand in hand holds. */
export interface Joined { a: Hold; b: Hold }
export const joined = (): Joined => ({ a: holdAt(0, 0, 0, [1, 0, 0], 0.72), b: holdAt(0, 0, 0, [1, 0.25, 0], 0.72) });
const at = new THREE.Vector3();
/**
  Two people side by side with their hands joined: call after placing both groups, before animating.
  Returns what each passes on as `reach`. `a` walks to the right of `b`.
*/
export function joinHands(a: PersonModel, b: PersonModel, t: number, speed: number, out: Joined): { a: Reach; b: Reach } {
  const ha = a.group.scale.y, hb = b.group.scale.y;
  // As high as the shorter one's hand hangs, or as the taller one's reaches down.
  const y = Math.max(Math.min(ha, hb) * 0.87, Math.max(ha, hb) * 0.84), swing = Math.sin(t * 2.9) * Math.min(0.09, speed * 0.09);
  at.addVectors(a.group.position, b.group.position).multiplyScalar(0.5);
  const near = (m: PersonModel, o: Hold, side: number) => {
    const k = 1 / m.group.scale.y, r = m.group.rotation.y, dx = at.x - m.group.position.x, dz = at.z - m.group.position.z;
    o.set((dx * Math.cos(r) - dz * Math.sin(r) + swing) * k, Math.min(1.32, y * k + Math.abs(swing) * 0.15), (dx * Math.sin(r) + dz * Math.cos(r) + side * 0.012) * k);
    return o;
  };
  return { a: [near(a, out.a, 1), null], b: [null, near(b, out.b, -1)] };
}

/** Two people walking as one: a couple, or a parent with a child. Moved and animated like a single person. */
export function asPair(a: PersonModel, b: PersonModel, gap = 0.6): PersonModel {
  const group = new THREE.Group(), out = joined();
  a.group.position.set(0, 0, gap / 2);
  b.group.position.set(0, 0, -gap / 2);
  group.add(a.group, b.group);
  group.userData.dynamic = true;
  return {
    ...a, group,
    animate: (t, s) => {
      const r = joinHands(a, b, t, s.speed, out);
      a.animate(t, { ...s, reach: r.a });
      b.animate(t + 0.4, { ...s, look: undefined, reach: r.b });
    },
    cheer: () => { a.cheer(); b.cheer(); },
  };
}

export interface Passerby {
  m: PersonModel;
  /** Walking speed (m/s). */
  speed: number;
  /** Whether the left hand is free for an umbrella. */
  free: boolean;
}
const GRAYS = [0x8a8a8a, 0xcfcac2, 0xb0b0b0];
/**
  The `n`th person out in the streets: most walk alone, some push a pram, pull a trolley or a
  suitcase, lean on a stick, or have someone by the hand. Those who need room keep to `roomy` paths.
*/
export function makePasserby(n: number, roomy: boolean, rand: () => number = Math.random): Passerby {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)], between = (a: number, b: number) => a + rand() * (b - a);
  const look = (extra: Partial<PersonLook> = {}): PersonLook => ({
    top: pick(NPC_TOPS), hair: pick(NPC_HAIRS), skin: pick(NPC_SKINS),
    hairStyle: pick(['short', 'ponytail', 'short', 'bun', 'long', 'short', 'ponytail', 'bald', 'long'] as const), prop: 'none',
    height: between(0.92, 1.06), about: true, ...extra,
  });
  const old = (): Partial<PersonLook> => ({ hair: pick(GRAYS), hairStyle: pick(['short', 'bun', 'short', 'bald', 'bun'] as const), height: between(0.9, 0.99) });
  const kind = n % 10;
  if (roomy && kind === 0) return { m: withPram(makePerson(look({ hair: pick(NPC_HAIRS.filter((h) => !GRAYS.includes(h))) })), n), speed: between(0.9, 1.15), free: false };
  if (roomy && kind === 3) {
    const a = makePerson(look({ hairStyle: pick(['short', 'bald', 'long'] as const) })), b = makePerson(look({ hairStyle: pick(['long', 'ponytail', 'bun', 'short'] as const) }));
    return { m: asPair(a, b), speed: between(0.8, 1.05), free: false };
  }
  if (roomy && kind === 6) {
    const skin = pick(NPC_SKINS), hair = pick(NPC_HAIRS.slice(0, 4));
    const a = makePerson(look({ skin, hair })), b = makePerson(look({ skin, hair, height: between(0.6, 0.74), hairStyle: pick(['short', 'ponytail', 'bald'] as const) === 'ponytail' ? 'ponytail' : 'short', about: false }));
    return { m: asPair(a, b, 0.5), speed: between(0.75, 0.95), free: false };
  }
  if (kind === 2) return { m: withTrolley(makePerson(look({ ...(rand() < 0.7 ? old() : {}), about: false })), 'shopping', n), speed: between(0.75, 1), free: true };
  if (kind === 5) return { m: withStick(makePerson(look(old()))), speed: between(0.55, 0.75), free: true };
  if (n % 20 === 8) return { m: withTrolley(makePerson(look()), 'suitcase', n), speed: between(1.1, 1.4), free: true };
  return { m: makePerson(look({ prop: pick(['phone', 'coffee', 'bag', 'none'] as const) })), speed: between(1.0, 1.5), free: true };
}
