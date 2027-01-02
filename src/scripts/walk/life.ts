/*
  Ambient life: the people (and dogs) who make the town feel lived in.

  - Dog walkers whose dogs come over to sniff Millie and bark back at her.
  - Joggers on the promenade, a coconut seller working the beach, a pair
    playing palas, swimmers and a paddle boarder.
  - Neighbors sitting out on chairs in the side streets, kids playing tag on
    the Rambla.
  - On the promenade: people on the benches, couples hand in hand on their
    evening stroll, a skater, people on roller skates, and bathers rinsing off at the beach showers (Millie can
    stand under the water too).

  Everyone beyond VIEW meters of Millie is hidden and skipped, so the crowd
  only costs draw calls where you can actually see it.
*/
import * as THREE from 'three';
import type { Hud } from './hud';
import type { WalkAudio } from './audio';
import { holdAt, makeDog, makePerson, NPC_HAIRS, NPC_SKINS, NPC_TOPS, M, type DogLook } from './models';
import { collapseRig } from './bake';
import { makeSkateboard } from './props';
import { asPair, joined, joinHands } from './companions';
import { classifyGate, GATE_BANDS, gateDuckScale, gateJumpY, type RopeCrossing } from './leashGate';
import { sidestepAround } from './giveWay';

const VIEW = 48;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const angLerp = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

type P = { x: number; z: number };
type Path = [number, number][];

/**
 * Where everyone goes. v1's positions are V1_LIFE_LAYOUT below.
 * Paths are walked back and forth.
 */
export interface LifeLayout {
  /** The sea's surface, for the swimmers and the paddle boarder. */
  waterY: number;
  /** Four dog walkers (Coco, Lola, Rocky, Bimba), in that order. */
  dogPaths: Path[];
  /** Three joggers. */
  joggerPaths: Path[];
  /** The coconut seller's beat on the sand, and the point on it where she starts. */
  sellerPath: Path;
  sellerStart: number;
  /** The two palas players. */
  palas: [P, P];
  /** The swimmers' patch of sea, and the paddle boarder's line beyond it. */
  swimArea: { x0: number; x1: number; z0: number; z1: number };
  sup: { x0: number; x1: number; z: number };
  /** Neighbors on chairs; face +1 looks toward +z, -1 toward -z. */
  seats: { x: number; z: number; face: number }[];
  /** Where the two kids play tag. */
  tag: P;
  /** People sitting on the promenade's benches, looking out to sea (-z). */
  benchSitters?: P[];
  /** Couples strolling side by side, walked back and forth. */
  strollPaths?: Path[];
  /** A skater cruising the promenade, back and forth. */
  skaterPath?: Path;
  /** People on roller skates, back and forth: in-line, or a pair on old-fashioned ones. */
  bladers?: { path: Path; kind: 'inline' | 'pair' }[];
  /** The lifeguard tower that has a lifeguard on duty (seat facing the sea). */
  lifeguard?: P;
}

export const V1_LIFE_LAYOUT: LifeLayout = {
  waterY: -1.6,
  dogPaths: [
    [[-86, 1.6], [-50, 1.2], [-6, 1.6]],
    // Over the road to the beach, as far as where it comes up.
    [[6, 1.4], [40, 1.6], [55, 1.6]],
    [[-86, 23.8], [-62, 23.6], [-36, 24.2]],
    [[0.6, 38], [0.4, 62], [0.6, 84]],
  ],
  joggerPaths: [
    [[6, -0.2], [38, -0.2], [45, 0.6], [55, 0.8]],
    [[6, 0.7], [38, 0.7], [45, 1.5], [55, 1.6]],
    [[-86, -0.4], [-6, -0.6]],
  ],
  sellerPath: [[-44, -45.5], [-34, -45.6], [-26, -44.2], [58, -44.2], [62, -42.4], [66, -44.2], [86, -44.2]],
  sellerStart: 3,
  palas: [{ x: -15, z: -48.5 }, { x: -8.5, z: -48.5 }],
  swimArea: { x0: -75, x1: 75, z0: -84, z1: -68 },
  sup: { x0: -60, x1: 60, z: -98 },
  seats: [
    { x: -24, z: 50.6, face: 1 }, { x: 24, z: 55.4, face: -1 }, { x: -8, z: 73.4, face: -1 }, { x: 8, z: 86.6, face: 1 }, { x: -22, z: 91.4, face: -1 },
  ],
  tag: { x: -44, z: 26.5 },
  // On the concrete benches at x -60, -12, 12 and 72 (level.ts), seat top 0.48 m.
  benchSitters: [{ x: -60.4, z: -8.55 }, { x: -11.2, z: -8.55 }, { x: -12.2, z: -8.55 }, { x: 12.3, z: -8.55 }, { x: 71.6, z: -8.55 }],
  // Between the cycle lane (z -4.5) and the joggers' lines, clear of the underpass at x 0.
  strollPaths: [
    [[-84, -2.3], [-46, -2.1], [-8, -2.3]],
    [[8, -2.4], [24, -2.6], [40, -2.4]],
  ],
  // Between the second couple and the cycle lane; the light masts stand on z -1.5.
  skaterPath: [[8, -3.4], [40, -3.4]],
  // Long clear lines: by the cycle lane, toward the port, past the port and on the Montgat side.
  bladers: [
    { path: [[-84, -3.3], [-8, -3.3]], kind: 'inline' },
    { path: [[112, -12.9], [200, -12.9], [294, -12.9]], kind: 'inline' },
    { path: [[682, -8.2], [800, -8.2], [918, -8.2]], kind: 'inline' },
    { path: [[-304, -7], [-250, -7], [-208, -7]], kind: 'pair' },
  ],
  lifeguard: { x: 8, z: -46 },
};

export interface LifeCollider {
  x: number; z: number; r: number; top: number; kind: string; canPee: boolean; canWhirl: boolean; marked: boolean;
}

export interface LifeCtx {
  scene: THREE.Scene;
  layout: LifeLayout;
  /** The walkable floor height at (x, z), given a height hint. */
  floor: (x: number, z: number, y: number) => number;
  /** Add a collider for someone who stands still (palas players, neighbors' chairs). */
  addCircle: (c: LifeCollider) => void;
  hud: Hud;
  audio: WalkAudio;
  dog: { x: number; y: number; z: number; wet: number };
  human: { x: number; z: number };
  collide: (p: P, r: number, feetY: number) => void;
  /** The beach showers (level.ts), for the bathers rinsing off. */
  showers?: P[];
  /** Whether Millie is in the sea (the lifeguard whistles her out). */
  dogInSea?: () => boolean;
  /** Millie made a new friend (first sniff with each dog). */
  onFriend: (name: string) => void;
  /** Query whether a taut leash crosses ahead of a wheeled passerby. */
  gateCheck?: (x: number, z: number, dx: number, dz: number, floorY: number, lookAhead: number) => RopeCrossing | null;
}

const collarAt = new THREE.Vector3();

interface Pather { x: number; z: number; heading: number; path: [number, number][]; i: number; dir: number; speed: number; pause: number }

/** Walk a path back and forth; returns the speed actually moved. */
function walkPath(w: Pather, dt: number, speed: number) {
  const [tx, tz] = w.path[w.i];
  const dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
  if (w.pause > 0) { w.pause -= dt; return 0; }
  if (d < 0.3) {
    w.i += w.dir;
    if (w.i >= w.path.length || w.i < 0) { w.dir = -w.dir; w.i = clamp(w.i + w.dir * 2, 0, w.path.length - 1); }
    return 0;
  }
  if (speed <= 0) return 0;
  const step = Math.min(d, speed * dt);
  w.x += (dx / d) * step; w.z += (dz / d) * step;
  w.heading = angLerp(w.heading, Math.atan2(dz, dx), Math.min(1, dt * 6));
  return speed;
}

/** Sidestep around Millie and her human. */
function giveWay(w: Pather, ctx: LifeCtx, dt: number, r = 1.0) {
  sidestepAround(w, [ctx.dog, ctx.human], dt, r);
}

const handOf = (x: number, z: number, h: number) => ({ x: x + 0.3 * Math.cos(h) + 0.25 * Math.sin(h), z: z + 0.3 * Math.sin(h) - 0.25 * Math.cos(h) });

export function createLife(ctx: LifeCtx) {
  const { scene, layout, hud, audio, dog } = ctx;
  const floorAt = (x: number, z: number, y = 0.5) => ctx.floor(x, z, y);
  const bubbles: { id: string; x: number; y: number; z: number }[] = [];
  const person = (look: Parameters<typeof makePerson>[0]) => {
    const m = makePerson(look);
    scene.add(collapseRig(m.group));
    return m;
  };
  const anyone = (extra: Partial<Parameters<typeof makePerson>[0]> = {}) => person({
    top: pickOne(NPC_TOPS), hair: pickOne(NPC_HAIRS), skin: pickOne(NPC_SKINS),
    hairStyle: pickOne(['short', 'ponytail', 'short', 'bun', 'long', 'short', 'ponytail', 'bald', 'long']), prop: 'none',
    height: rand(0.94, 1.05), trousers: pickOne([0x40455c, 0x2a2f3d, 0x6b5a48, 0x3d73c7]), ...extra,
  });
  const near = (x: number, z: number) => Math.hypot(x - dog.x, z - dog.z) < VIEW;
  let barkPending = false; // Millie barked since the last update
  let clock = 0;

  // ---- Dog walkers ------------------------------------------------------------------------
  const DOGS: { name: string; look: DogLook; path: Path }[] = [
    { name: 'Coco', look: { breed: 'corgi', fur: 0xc8803a, dark: 0x8a5226, muzzle: 0xf4efe2, paws: 0xf4efe2, chest: 0xf4efe2, collar: 0x1fc9b7, scale: 0.86 }, path: layout.dogPaths[0] },
    { name: 'Lola', look: { breed: 'fluffy', fur: 0xf4f1ea, dark: 0xe8e0d2, muzzle: 0xf4f1ea, paws: 0xf4f1ea, collar: 0xe5487a, scale: 0.72 }, path: layout.dogPaths[1] },
    { name: 'Rocky', look: { breed: 'lab', fur: 0x4a2f1e, dark: 0x2a1a12, muzzle: 0x6a4a34, paws: 0x3a2418, collar: 0xffb020, scale: 1.1 }, path: layout.dogPaths[2] },
    { name: 'Bimba', look: { breed: 'galgo', fur: 0xb39a78, dark: 0x5a4632, muzzle: 0xd8c8ac, paws: 0xe6dccb, collar: 0x3d73c7, scale: 1.05 }, path: layout.dogPaths[3] },
  ];
  const walkers = DOGS.map((def, k) => {
    const p = anyone({ prop: Math.random() < 0.4 ? 'phone' : 'none', leash: true });
    const d = makeDog(def.look);
    scene.add(collapseRig(d.group));
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3)), new THREE.LineBasicMaterial({ color: def.look.collar }));
    line.frustumCulled = false;
    scene.add(line);
    const i = Math.floor(Math.random() * def.path.length);
    const [x, z] = def.path[i];
    return {
      ...def, p, d, line, id: `dw${k}`, seed: rand(0, 10),
      w: { x, z, heading: 0, path: def.path, i, dir: 1, speed: 1.05, pause: 0 } as Pather,
      dx: x + 1, dz: z, dh: 0, dsp: 0, met: false, saidT: 0, barkT: -1, sniffT: 0,
    };
  });

  // ---- Joggers ----------------------------------------------------------------------------
  const joggers = [0, 1, 2].map((k) => {
    const p = anyone({ shorts: true, sport: true, top: pickOne([0xe5487a, 0x1fc9b7, 0xffb020, 0xf4f1ea, 0x3d73c7]), casual: true, hairStyle: pickOne(['ponytail', 'short', 'bun']) });
    const path = layout.joggerPaths[k];
    const i = k % 2;
    return { p, id: `jg${k}`, saidT: 0, w: { x: path[i][0], z: path[i][1], heading: 0, path, i: 1 - i, dir: 1, speed: rand(2.6, 3.1), pause: 0 } as Pather };
  });

  // ---- The coconut seller -----------------------------------------------------------------
  /** Held out from the leg, so it swings free. */
  const PAIL = [holdAt(0.05, 0.86, -0.38, [1, 0, 0]), null] as const;
  const seller = (() => {
    const p = anyone({ top: 0xf4f1ea, trousers: 0xc7bda8, hair: 0x1a1a1a, hairStyle: 'short' });
    // A bucket by its wire handle, with the coconuts on top.
    const pail = new THREE.Group(), bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.125, 0.26, 18), M(0x1fc9b7, 0.6)), wire = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.005, 5, 20, Math.PI), M(0x9aa0a8, 0.4, 0.6)), grip = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.1, 8), M(0xf4f1ea, 0.6));
    bucket.position.y = -0.29;
    wire.position.y = -0.15;
    grip.rotation.z = Math.PI / 2;
    pail.add(bucket, wire, grip);
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M(0x6b4a2a, 0.9));
      c.position.set(-0.065 + k * 0.065, -0.15 + (k % 2) * 0.01, (k % 2 ? 0.05 : -0.035));
      pail.add(c);
    }
    p.hang(0, pail);
    const path = layout.sellerPath;
    const i = layout.sellerStart;
    // v1 starts her between path points, at x 0 on the long straight.
    const sx = layout === V1_LIFE_LAYOUT ? 0 : path[i][0];
    return { p, id: 'coco', callT: rand(2, 6), w: { x: sx, z: path[i][1], heading: 0, path, i, dir: 1, speed: 0.75, pause: 0 } as Pather };
  })();

  // ---- Palas on the beach -----------------------------------------------------------------
  const batAt = holdAt(0, 0, 0, [1, 0, 0]);
  /** The bat: waiting in front, or forward and up to the ball. */
  const palasHold = (k: number) => { batAt.set(0.3 + k * 0.24, 1.08 + k * 0.24, 0.3 - k * 0.14); batAt.thumb.set(0.35 - k * 0.2, 1, 0.25 - k * 0.55).normalize(); return batAt; };
  const palas = (() => {
    const [a, b] = layout.palas;
    const players = [a, b].map((pos, k) => {
      const p = anyone({ swim: true, top: k ? 0x1fc9b7 : 0xffb020, trousers: k ? 0x2a5aa8 : 0xe5487a });
      // A wooden bat: the handle runs through the fist, the blade stands past the thumb.
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.014, 20), M(k ? 0xe5487a : 0x3d73c7, 0.5)), handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.17, 8), M(0xb98a5a, 0.7));
      blade.rotation.x = Math.PI / 2;
      blade.scale.x = 1.12;
      blade.position.x = 0.19;
      handle.rotation.z = Math.PI / 2;
      handle.position.x = 0.03;
      p.palms[1].add(blade, handle);
      p.closed[1] = 1;
      p.group.position.set(pos.x, floorAt(pos.x, pos.z), pos.z);
      p.group.rotation.y = k ? Math.PI : 0;
      return p;
    });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M(0xffe08a, 0.4));
    scene.add(ball);
    ctx.addCircle({ x: a.x, z: a.z, r: 0.3, top: 2, kind: 'person', canPee: false, canWhirl: false, marked: false });
    ctx.addCircle({ x: b.x, z: b.z, r: 0.3, top: 2, kind: 'person', canPee: false, canWhirl: false, marked: false });
    return { a, b, players, ball, t: 0, from: 0, hits: 0, paused: 0, saidT: 0 };
  })();

  // ---- Swimmers and a paddle boarder ------------------------------------------------------
  const WATER_Y = layout.waterY;
  const SW = layout.swimArea;
  const capCols = [0xe5487a, 0xffb020, 0xf4f1ea, 0x3d73c7, 0x1fc9b7];
  const capGeo = new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, 0, 1.75);
  const swimmers = Array.from({ length: 6 }, (_, k) => {
    const p = makePerson({
      swim: true,
      top: capCols[k % capCols.length],
      trousers: pickOne([0x1b1b1f, 0x2a5aa8, 0xe5487a, 0x1fc9b7]),
      skin: pickOne(NPC_SKINS),
      hairStyle: 'bald',
      prop: 'none',
      height: rand(0.94, 1.04),
    });
    const cap = new THREE.Mesh(capGeo, M(capCols[k % capCols.length], 0.5));
    cap.scale.set(1.13, 1, 0.93);
    cap.position.set(-0.016, 0.113, 0);
    cap.rotation.z = 0.3;
    p.head.add(cap);
    scene.add(collapseRig(p.group));
    return { p, x: rand(SW.x0 + 5, SW.x1 - 5), z: rand(SW.z0, SW.z1), dir: Math.random() < 0.5 ? 1 : -1, speed: rand(0.3, 0.6), seed: rand(0, 6) };
  });
  const supHold = [holdAt(0, 0, 0, [0, 1, 0]), holdAt(0, 0, 0, [0, 1, 0])];
  const sup = (() => {
    const p = anyone({ swim: true, top: 0x3d3d45 });
    p.animate(0, { speed: 0, pose: 'stand' });
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.7), M(0xf4f1ea, 0.4));
    board.position.y = -0.05;
    p.group.add(board);
    const paddle = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.72, 7), M(0x2a2f3d, 0.5)), top = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.11, 7), M(0x2a2f3d, 0.5));
    shaft.position.y = -0.09;
    top.position.y = 0.77;
    top.rotation.z = Math.PI / 2;
    paddle.add(shaft, top);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.2), M(0xffb020, 0.5));
    blade.position.y = -0.95;
    paddle.add(blade);
    paddle.position.set(0.2, 1.0, 0.35);
    p.group.add(paddle);
    return { p, paddle, x: (layout.sup.x0 + layout.sup.x1) / 2 - 20, z: layout.sup.z, dir: 1 }; // out beyond the buoy line
  })();

  // ---- Neighbors sitting out in the side streets -----------------------------------------
  const SEATS = layout.seats;
  const chairM = M(0x8a5a3a, 0.8);
  const seniors = SEATS.map((s, k) => {
    const p = anyone({ hair: pickOne([0x8a8a8a, 0xd8d8d8, 0xb0b0b0]), hairStyle: pickOne(['short', 'bun', 'short', 'long', 'bald']), top: pickOne([0x667a5c, 0x855c85, 0x4c6185, 0xc7bda8, 0x9e4c47]), height: 0.95 });
    const ry = s.face > 0 ? -Math.PI / 2 : Math.PI / 2; // facing +Z or −Z (heading → rotation.y = −heading)
    p.group.position.set(s.x, floorAt(s.x, s.z), s.z);
    p.group.rotation.y = ry;
    const chair = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.46), chairM);
    seat.position.set(-0.1, 0.46, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.46), chairM);
    back.position.set(-0.32, 0.72, 0);
    chair.add(seat, back);
    for (const [lx, lz] of [[-0.3, -0.2], [-0.3, 0.2], [0.1, -0.2], [0.1, 0.2]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.46, 0.04), chairM);
      leg.position.set(lx, 0.23, lz);
      chair.add(leg);
    }
    p.group.add(chair);
    ctx.addCircle({ x: s.x, z: s.z, r: 0.4, top: 1.6, kind: 'chair', canPee: false, canWhirl: false, marked: false });
    return { p, s, id: `sn${k}`, saidT: rand(0, 4), look: 0 };
  });

  // ---- People on the promenade benches, watching the sea --------------------------------
  const benchers = (layout.benchSitters ?? []).map((b, k) => {
    const p = anyone({ prop: pickOne(['phone', 'coffee', 'none', 'none']) });
    p.group.position.set(b.x, floorAt(b.x, b.z) + 0.02, b.z);
    p.group.rotation.y = Math.PI / 2; // heading -z
    p.animate(0, { speed: 0, pose: 'sit' });
    return { p, b, id: `bs${k}`, saidT: rand(0, 6), look: 0 };
  });

  // ---- Couples on their passeig ------------------------------------------------------------
  // Two people side by side at an unhurried pace, chatting; they stop to admire Millie.
  const CHAT = [
    ['I llavors li vaig dir…', 'No me digas!'], ['Quina calor, eh?', 'I encara és aviat.'],
    ['Has vist què val un pis ara?', 'Una bogeria.'], ['Dissabte anem a Montgat?', 'Si no plou…'],
    ['¿Y tu madre qué tal?', 'Bien, bien, ahí va.'], ['Mira el mar avui.', 'Preciós.'],
  ];
  const strollers = (layout.strollPaths ?? []).map((path, k) => {
    const old = k !== 1;
    const look = () => ({ hairStyle: pickOne(old ? ['bald', 'bun', 'short', 'short', 'bun'] as const : ['short', 'long', 'ponytail'] as const), height: rand(old ? 0.92 : 0.96, old ? 1.0 : 1.05), prop: 'none' as const });
    const pair = [anyone(look()), anyone(look())];
    const i = 1 + (k % Math.max(1, path.length - 1));
    const [x, z] = path[i - 1];
    return { pair, hands: joined(), id: `st${k}`, saidT: rand(3, 9), turn: 0, stopT: 0, metT: 0, w: { x, z, heading: 0, path, i, dir: 1, speed: old ? 0.72 : 0.9, pause: 0 } as Pather };
  });

  // ---- A skater on the promenade ---------------------------------------------------------
  const skater = (() => {
    const path = layout.skaterPath;
    if (!path) return null;
    const root = new THREE.Group();
    const board = makeSkateboard();
    root.add(board);
    const p = makePerson({ top: pickOne([0x2a2f3d, 0xe5487a, 0x3d73c7, 0xf4f1ea]), trousers: 0x6b5a48, hair: pickOne(NPC_HAIRS), skin: pickOne(NPC_SKINS), hairStyle: 'short', prop: 'none', shoes: 0x1b1b1f });
    // Side-on to the board, as a skater rides.
    p.group.position.y = 0.11;
    p.group.rotation.y = Math.PI / 2;
    root.add(p.group);
    scene.add(collapseRig(root));
    return { root, board, p, id: 'sk0', saidT: 0, pushT: rand(1, 3), push: 0, speed: 0, gate: { kind: null as 'jump' | 'duck' | null, t: 0, dur: 0, cd: 0 }, w: { x: path[0][0], z: path[0][1], heading: 0, path, i: 1, dir: 1, speed: 4.2, pause: 0 } as Pather };
  })();

  // ---- Roller skaters ---------------------------------------------------------------------
  const bladers = (layout.bladers ?? []).map(({ path, kind }, k) => {
    const on = (skates: 'inline' | 'quad', extra: Partial<Parameters<typeof makePerson>[0]> = {}) => makePerson({
      top: pickOne([0xe5487a, 0x1fc9b7, 0xffb020, 0x3d73c7, 0xeeebe2, 0x1f2a44]), hair: pickOne(NPC_HAIRS), skin: pickOne(NPC_SKINS), hairStyle: pickOne(['ponytail', 'short', 'short', 'long']),
      prop: 'none', height: rand(0.95, 1.05), casual: true, sport: true, skates, ...extra,
    });
    const m = kind === 'pair'
      ? asPair(on('quad', { shoes: 0xf2ede0 }), on('quad', { shoes: pickOne([0x6d3b47, 0xf2ede0]) }), 0.84)
      : on('inline', { shoes: pickOne([0x2b2b30, 0xd8d2c4]), ...(k % 2 ? {} : { hatKind: 'helmet' as const, hatColor: pickOne([0x2b2b30, 0xeeebe2, 0x1fc9b7]) }) });
    scene.add(collapseRig(m.group));
    const lo = Math.min(path[0][0], path[path.length - 1][0]);
    const hi = Math.max(path[0][0], path[path.length - 1][0]);
    let x = rand(lo, hi);
    if (Math.abs(path[0][1] - dog.z) < 4 && Math.abs(x - dog.x) < 14) {
      x = Math.abs(lo - dog.x) > Math.abs(hi - dog.x) ? rand(lo, Math.min(hi, dog.x - 16)) : rand(Math.max(lo, dog.x + 16), hi);
    }
    return { m, kind, id: `bl${k}`, saidT: 0, speed: 0, gate: { kind: null as 'jump' | 'duck' | null, t: 0, dur: 0, cd: 0 }, w: { x, z: path[0][1], heading: 0, path, i: path.findIndex(([px]) => px > x), dir: 1, speed: kind === 'pair' ? 2.2 : rand(3.4, 4.4), pause: 0 } as Pather };
  });

  // ---- Bathers rinsing off at the beach showers -----------------------------------------
  // Two showers near the start each get a bather who comes up from the sand, rinses, and
  // goes back. The water only runs while someone stands under it, and Millie gets soaked if
  // she joins in.
  const waterMat = new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.55, depthWrite: false });
  const streamGeo = new THREE.CylinderGeometry(0.04, 0.2, 2.1, 10, 1, true);
  const showerSpots = [...(ctx.showers ?? [])].sort((a, b) => Math.abs(a.x + 22) - Math.abs(b.x + 22)).slice(0, 2);
  const bathers = showerSpots.map((sh, k) => {
    const p = anyone({ swim: true, top: pickOne([0xe5487a, 0x1fc9b7, 0xffb020, 0x3d73c7]), hairStyle: pickOne(['short', 'long', 'short', 'ponytail', 'bald']) });
    const stream = new THREE.Mesh(streamGeo, waterMat);
    stream.visible = false;
    scene.add(stream);
    const home = { x: sh.x + rand(-3, 3), z: sh.z - rand(6, 9) };
    return { p, sh, home, stream, id: `bt${k}`, state: 'away' as 'away' | 'going' | 'rinse' | 'back', t: rand(2, 10) + k * 6, x: home.x, z: home.z, h: Math.PI / 2, saidT: 0, soaked: 0 };
  });

  // ---- The lifeguard on the tower --------------------------------------------------------
  // Sits up in the chair scanning the water, and whistles Millie out of the sea: dogs are
  // not allowed to swim off the main beach.
  const lifeguard = (() => {
    const at = layout.lifeguard;
    if (!at) return null;
    const p = anyone({ top: 0xd62429, trousers: 0xffb020, shorts: true, hairStyle: pickOne(['short', 'ponytail']), height: rand(0.97, 1.04) });
    // The chair's seat top is 2.65 m above the sand; the seated pose sits 0.48 m up.
    p.group.position.set(at.x, floorAt(at.x, at.z, 0.4) + 2.17, at.z + 0.02);
    p.group.rotation.y = Math.PI / 2; // facing the sea (-z)
    return { p, at, id: 'lg0', saidT: 0, raise: 0, look: 0 };
  })();

  // ---- Kids playing tag on the Rambla -----------------------------------------------------
  const tag = (() => {
    const c = layout.tag;
    const kids = [0, 1].map((k) => anyone({ height: 0.6, shorts: true, top: k ? 0xe5487a : 0x8bcb3c, hairStyle: k ? 'ponytail' : 'short' }));
    return { c, kids, a: 0, w: 1.4, flipT: 5, stop: 0, saidT: 0, pos: [{ x: c.x, z: c.z, h: 0 }, { x: c.x, z: c.z, h: 0 }] };
  })();

  const say = (id: string, text: string, ttl = 1.6, tone: 'paper' | 'win' | 'loud' = 'paper') => hud.say(id, text, ttl, tone);

  function update(dt: number, time: number, sky: 'day' | 'sunset' | 'rain' | 'night' = 'day') {
    clock = time;
    bubbles.length = 0;
    // Who's out depends on the weather: the beach crowd goes home in rain and at night,
    // neighbors and joggers stay out on a warm night, dog walkers go out whatever happens.
    const beachOut = sky === 'day' || sky === 'sunset', streetOut = sky !== 'rain';

    // Dog walkers.
    for (const dw of walkers) {
      const vis = near(dw.w.x, dw.w.z);
      dw.p.group.visible = dw.d.group.visible = dw.line.visible = vis;
      if (dw.saidT > 0) dw.saidT -= dt;
      const md = Math.hypot(dog.x - dw.dx, dog.z - dw.dz);
      const curious = md < 5.5;
      if (curious) dw.sniffT += dt; else dw.sniffT = Math.max(0, dw.sniffT - dt);
      // The owner stops for a chat while the dogs say hello, then moves on.
      const chatting = curious && dw.sniffT < 7 && md < 4;
      const sp = walkPath(dw.w, dt, chatting ? 0 : dw.w.speed);
      giveWay(dw.w, ctx, dt);
      if (chatting && dw.saidT <= 0 && md < 3.5) {
        say(dw.id, pickOne([`${dw.name}, quieta!`, `Hola! Es diu ${dw.name}.`, `Tranquil, ${dw.name}…`, 'Ui, quina energia!']), 1.8);
        dw.saidT = 7;
      }
      // Their dog: sniffs toward Millie, otherwise noses about ahead of the owner.
      const hand = handOf(dw.w.x, dw.w.z, dw.w.heading);
      let tx: number, tz: number;
      if (curious && dw.sniffT < 8) {
        const ax = dw.dx - dog.x, az = dw.dz - dog.z, ad = Math.hypot(ax, az) || 1;
        tx = dog.x + (ax / ad) * 0.75; tz = dog.z + (az / ad) * 0.75;
      } else {
        const lat = Math.sin(time * 0.6 + dw.seed) * 1.0;
        tx = dw.w.x + Math.cos(dw.w.heading) * 1.4 - Math.sin(dw.w.heading) * lat;
        tz = dw.w.z + Math.sin(dw.w.heading) * 1.4 + Math.cos(dw.w.heading) * lat;
      }
      const ddx = tx - dw.dx, ddz = tz - dw.dz, dd = Math.hypot(ddx, ddz);
      const want = dd > 0.25 ? Math.min(3, dd * 1.6) : 0;
      dw.dsp += (want - dw.dsp) * Math.min(1, dt * 5);
      if (dd > 1e-3) { dw.dx += (ddx / dd) * dw.dsp * dt; dw.dz += (ddz / dd) * dw.dsp * dt; }
      // The leash holds her to 2.4 m from the hand.
      const lx = dw.dx - hand.x, lz = dw.dz - hand.z, ld = Math.hypot(lx, lz);
      if (ld > 2.4) { dw.dx = hand.x + (lx / ld) * 2.4; dw.dz = hand.z + (lz / ld) * 2.4; }
      const dp = { x: dw.dx, z: dw.dz };
      ctx.collide(dp, 0.22, floorAt(dw.dx, dw.dz));
      // Don't stand inside Millie.
      const mx = dp.x - dog.x, mz = dp.z - dog.z, mdd = Math.hypot(mx, mz);
      if (mdd < 0.55 && mdd > 1e-3) { dp.x = dog.x + (mx / mdd) * 0.55; dp.z = dog.z + (mz / mdd) * 0.55; }
      dw.dx = dp.x; dw.dz = dp.z;
      if (dw.dsp > 0.2) dw.dh = angLerp(dw.dh, Math.atan2(ddz, ddx), Math.min(1, dt * 8));
      else if (curious) dw.dh = angLerp(dw.dh, Math.atan2(dog.z - dw.dz, dog.x - dw.dx), Math.min(1, dt * 4));
      if (!dw.met && md < 1.3) {
        dw.met = true;
        ctx.onFriend(dw.name);
      }
      // Barks back when Millie barks nearby.
      if (barkPending && md < 10 && dw.barkT < 0) dw.barkT = 0.35;
      if (dw.barkT >= 0) {
        dw.barkT -= dt;
        if (dw.barkT < 0) {
          if (vis) audio.smallBark(dw.look.scale, { x: dw.dx, z: dw.dz });
          say(`${dw.id}d`, pickOne(['Guau!', 'Bup bup!', 'Arf!']), 1, 'loud');
        }
      }
      if (vis) {
        const fy = floorAt(dw.w.x, dw.w.z);
        dw.p.group.position.set(dw.w.x, fy, dw.w.z);
        dw.p.group.rotation.y = -dw.w.heading;
        dw.p.animate(time + dw.seed, { speed: sp, pose: 'walk' });
        const dfy = floorAt(dw.dx, dw.dz);
        dw.d.group.position.set(dw.dx, dfy, dw.dz);
        dw.d.group.rotation.y = -dw.dh;
        dw.d.animate(time, { speed: dw.dsp, wag: curious ? 1 : 0.5, barkT: Math.max(0, dw.barkT) });
        // Leash: hand to collar with a little sag.
        const arr = (dw.line.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
        const { x: cx, y: cy, z: cz } = dw.d.collarAnchor.getWorldPosition(collarAt);
        const hy = fy + 0.95;
        const slack = clamp(1 - Math.hypot(cx - hand.x, cz - hand.z) / 2.4, 0, 1) * 0.45;
        for (let s = 0; s < 8; s++) {
          const t = s / 7;
          arr[s * 3] = hand.x + (cx - hand.x) * t;
          // It may sag beside the dog, but not down through its back.
          const off = Math.hypot(cx - hand.x, cz - hand.z) * (1 - t);
          arr[s * 3 + 1] = Math.max(hy + (cy - hy) * t - Math.sin(t * Math.PI) * slack, cy + 0.02 * Math.min(1, off * 8) - Math.max(0, off - 0.45));
          arr[s * 3 + 2] = hand.z + (cz - hand.z) * t;
        }
        dw.line.geometry.attributes.position.needsUpdate = true;
        bubbles.push({ id: dw.id, x: dw.w.x, y: fy + 2.1, z: dw.w.z }, { id: `${dw.id}d`, x: dw.dx, y: dfy + 1.0, z: dw.dz });
      }
    }

    barkPending = false;

    // Joggers.
    for (const j of joggers) {
      const vis = streetOut && near(j.w.x, j.w.z);
      j.p.group.visible = vis;
      if (j.saidT > 0) j.saidT -= dt;
      const sp = walkPath(j.w, dt, j.w.speed);
      giveWay(j.w, ctx, dt * 1.5, 1.2);
      if (vis && j.saidT <= 0 && Math.hypot(j.w.x - dog.x, j.w.z - dog.z) < 2) { say(j.id, pickOne(['Perdó!', 'Bon dia!', 'Compte, guapa!']), 1.2); j.saidT = 8; }
      if (!vis) continue;
      const fy = floorAt(j.w.x, j.w.z);
      j.p.group.position.set(j.w.x, fy, j.w.z);
      j.p.group.rotation.y = -j.w.heading;
      j.p.animate(time * 1.25 + j.w.speed, { speed: sp * 1.2, pose: 'walk' });
      bubbles.push({ id: j.id, x: j.w.x, y: fy + 2.1, z: j.w.z });
    }

    // The coconut seller.
    {
      const s = seller;
      const vis = beachOut && near(s.w.x, s.w.z);
      s.p.group.visible = vis;
      const sp = walkPath(s.w, dt, s.w.speed);
      giveWay(s.w, ctx, dt);
      if (sp === 0 && s.w.pause <= 0 && Math.random() < dt * 0.3) s.w.pause = rand(2, 4);
      s.callT -= dt;
      if (s.callT <= 0) {
        s.callT = rand(7, 11);
        if (vis && Math.hypot(s.w.x - dog.x, s.w.z - dog.z) < 30) say(s.id, pickOne(['Coco! Coco fresco!', 'Cocoooo!', 'Coco, aigua, cervesa!']), 2.2, 'loud');
      }
      if (vis) {
        const fy = floorAt(s.w.x, s.w.z);
        s.p.group.position.set(s.w.x, fy, s.w.z);
        s.p.group.rotation.y = -s.w.heading;
        s.p.animate(time, { speed: sp, pose: 'walk', reach: PAIL });
        bubbles.push({ id: s.id, x: s.w.x, y: fy + 2.1, z: s.w.z });
      }
    }

    // Palas.
    {
      const pl = palas;
      const mid = { x: (pl.a.x + pl.b.x) / 2, z: pl.a.z };
      const vis = beachOut && near(mid.x, mid.z);
      pl.players.forEach((p) => { p.group.visible = vis; });
      pl.ball.visible = vis;
      if (pl.saidT > 0) pl.saidT -= dt;
      const millieClose = vis && Math.hypot(dog.x - mid.x, dog.z - mid.z) < 4;
      if (millieClose && pl.paused <= 0) {
        pl.paused = 3;
        if (pl.saidT <= 0) { say('pal0', pickOne(['Ei, gosseta!', 'Atenta, que va la pilota!']), 1.6); pl.saidT = 8; }
      }
      if (pl.paused > 0) pl.paused -= dt;
      const FLIGHT = 1.1;
      if (pl.paused <= 0) {
        pl.t += dt;
        if (pl.t >= FLIGHT) {
          pl.t -= FLIGHT; pl.from = 1 - pl.from; pl.hits++;
          if (vis && Math.hypot(dog.x - mid.x, dog.z - mid.z) < 24) audio.pock();
        }
      }
      const src = pl.from ? pl.b : pl.a, dst = pl.from ? pl.a : pl.b;
      const t = pl.paused > 0 ? 0 : pl.t / FLIGHT;
      const y0 = floorAt(src.x, src.z) + 1.1;
      if (vis) {
        pl.ball.position.set(src.x + (dst.x - src.x) * t, y0 + Math.sin(t * Math.PI) * 1.6, src.z + (dst.z - src.z) * t);
        pl.players.forEach((p, k) => {
          p.animate(time + k, { speed: 0, pose: 'stand', busy: true });
          // Swing as the ball arrives (or just left).
          const mine = (pl.from === k ? 1 - t : t);
          const swing = pl.paused > 0 ? 0 : Math.max(0, mine - 0.82) * 5.5;
          p.take(1, palasHold(swing));
        });
        bubbles.push({ id: 'pal0', x: pl.a.x, y: floorAt(pl.a.x, pl.a.z) + 2.1, z: pl.a.z });
      }
    }

    // Swimmers.
    for (const s of swimmers) {
      s.x += s.dir * s.speed * dt;
      if (s.x > SW.x1) s.dir = -1;
      if (s.x < SW.x0) s.dir = 1;
      const vis = beachOut && Math.hypot(s.x - dog.x, s.z - dog.z) < 62;
      s.p.group.visible = vis;
      if (!vis) continue;
      s.p.group.position.set(s.x, WATER_Y - 0.68, s.z);
      s.p.group.rotation.y = s.dir > 0 ? 0 : Math.PI;
      s.p.animate(time + s.seed, { speed: s.speed * 2.2, pose: 'swim' });
    }
    {
      sup.x += sup.dir * 0.6 * dt;
      if (sup.x > layout.sup.x1) sup.dir = -1;
      if (sup.x < layout.sup.x0) sup.dir = 1;
      sup.p.group.visible = beachOut && Math.hypot(sup.x - dog.x, sup.z - dog.z) < 70;
      if (sup.p.group.visible) {
        sup.p.group.position.set(sup.x, WATER_Y + 0.1 + Math.sin(time * 1.1) * 0.05, sup.z);
        sup.p.group.rotation.y = sup.dir > 0 ? 0 : Math.PI;
        sup.p.group.rotation.x = Math.sin(time * 0.9) * 0.03;
        const stroke = time * 1.3;
        // Two strokes a side: reach ahead, pull back, and the upper hand over the board.
        const side = Math.sin(stroke * 0.5) > 0 ? 1 : -1, pull = Math.sin(stroke);
        sup.paddle.rotation.set(-side * 0.3, 0, pull * 0.34);
        sup.paddle.position.set(0.3, 0.82 + Math.max(0, Math.cos(stroke)) * 0.1, side * 0.34);
        sup.paddle.updateMatrix();
        for (const [i, y] of [[side > 0 ? 1 : 0, 0.05], [side > 0 ? 0 : 1, 0.77]] as const) {
          const h = supHold[i];
          h.set(0, y, 0).applyMatrix4(sup.paddle.matrix);
          if (y > 0.5) h.thumb.set(0, 0, side).applyQuaternion(sup.paddle.quaternion); else h.thumb.set(0, 1, 0).applyQuaternion(sup.paddle.quaternion);
          sup.p.take(i, h);
        }
      }
    }

    // Neighbors.
    for (const sn of seniors) {
      const vis = streetOut && near(sn.s.x, sn.s.z);
      sn.p.group.visible = vis;
      if (!vis) continue;
      if (sn.saidT > 0) sn.saidT -= dt;
      const d = Math.hypot(dog.x - sn.s.x, dog.z - sn.s.z);
      sn.p.animate(time, { speed: 0, pose: 'sit', look: sn.look });
      // Watch Millie go by.
      const want = d < 9 ? clamp(angLerp(0, Math.atan2(dog.z - sn.s.z, dog.x - sn.s.x) - (sn.s.face > 0 ? Math.PI / 2 : -Math.PI / 2), 1), -1.1, 1.1) : 0;
      sn.look = angLerp(sn.look, -want, Math.min(1, dt * 3));
      if (d < 4 && sn.saidT <= 0) {
        say(sn.id, pickOne(['Ai, que maca!', 'Quina gossa més bonica!', 'Bon dia, maca!', 'On vas tan de pressa?', 'En el meu temps…']), 1.8);
        sn.saidT = 14;
      }
      bubbles.push({ id: sn.id, x: sn.s.x, y: floorAt(sn.s.x, sn.s.z) + 1.7, z: sn.s.z });
    }

    for (const bs of benchers) {
      const vis = streetOut && near(bs.b.x, bs.b.z);
      bs.p.group.visible = vis;
      if (!vis) continue;
      if (bs.saidT > 0) bs.saidT -= dt;
      bs.p.animate(time, { speed: 0, pose: 'sit', look: bs.look });
      const d = Math.hypot(dog.x - bs.b.x, dog.z - bs.b.z);
      // Turn to look at Millie when she comes close behind or beside the bench.
      const want = d < 7 ? clamp(angLerp(0, Math.atan2(dog.z - bs.b.z, dog.x - bs.b.x) + Math.PI / 2, 1), -1.1, 1.1) : 0;
      bs.look = angLerp(bs.look, -want, Math.min(1, dt * 3));
      if (d < 3.5 && bs.saidT <= 0) {
        say(bs.id, pickOne(['Hola, guapa!', 'Quin dia més bo, eh?', 'Vigila amb les bicis!', 'Que maca que ets!']), 1.8);
        bs.saidT = 16;
      }
      bubbles.push({ id: bs.id, x: bs.b.x, y: floorAt(bs.b.x, bs.b.z) + 1.6, z: bs.b.z });
    }

    // Couples.
    for (const st of strollers) {
      const vis = streetOut && near(st.w.x, st.w.z);
      st.pair.forEach((p) => { p.group.visible = vis; });
      if (st.saidT > 0) st.saidT -= dt;
      if (st.metT > 0) st.metT -= dt;
      const md = Math.hypot(dog.x - st.w.x, dog.z - st.w.z);
      // Millie close: they stop, turn to her and say so (then carry on, however long she stays).
      if (vis && md < 3 && st.metT <= 0 && st.stopT <= 0) {
        st.stopT = 3.5; st.metT = 25;
        say(`${st.id}a`, pickOne(['Mira quina gossa!', 'Ai, que bonica!', '¡Qué mona!', 'Hola, preciosa!']), 1.8);
      }
      if (st.stopT > 0) st.stopT -= dt;
      const sp = walkPath(st.w, dt, st.stopT > 0 ? 0 : st.w.speed);
      giveWay(st.w, ctx, dt, 1.3);
      ctx.collide(st.w, 0.5, floorAt(st.w.x, st.w.z));
      if (vis && st.stopT <= 0 && st.saidT <= 0 && md < 14) {
        const line = pickOne(CHAT);
        say(`${st.id}a`, line[0], 2.2);
        setTimeout(() => say(`${st.id}b`, line[1], 1.8), 1400);
        st.saidT = rand(9, 15);
      }
      if (!vis) continue;
      const h = st.w.heading;
      const face = st.stopT > 0 ? Math.atan2(dog.z - st.w.z, dog.x - st.w.x) : h;
      st.turn = angLerp(st.turn, face, Math.min(1, dt * 4));
      // Side by side, 0.62 m apart, across the direction of travel.
      st.pair.forEach((p, k) => {
        const off = (k ? -0.31 : 0.31);
        const x = st.w.x - Math.sin(h) * off, z = st.w.z + Math.cos(h) * off;
        const fy = floorAt(x, z);
        p.group.position.set(x, fy, z);
        p.group.rotation.y = -st.turn;
        bubbles.push({ id: `${st.id}${k ? 'b' : 'a'}`, x, y: fy + 2.0, z });
      });
      // Hand in hand.
      const r = joinHands(st.pair[0], st.pair[1], time, sp, st.hands);
      st.pair.forEach((p, k) => p.animate(time * 0.9 + k * 0.4, { speed: sp, pose: 'walk', reach: k ? r.b : r.a }));
    }

    // The skater: cruises, kicks every few seconds, swerves round Millie, turns at the ends.
    if (skater) {
      const sk = skater;
      const vis = streetOut && near(sk.w.x, sk.w.z);
      sk.root.visible = vis;
      if (sk.saidT > 0) sk.saidT -= dt;
      if (sk.gate.cd > 0) sk.gate.cd -= dt;
      const md = Math.hypot(dog.x - sk.w.x, dog.z - sk.w.z);
      const fy = floorAt(sk.w.x, sk.w.z);
      const skBand = GATE_BANDS.skater;
      const gateHit = vis && ctx.gateCheck
        ? ctx.gateCheck(sk.w.x, sk.w.z, Math.cos(sk.w.heading), Math.sin(sk.w.heading), fy, 3.4)
        : null;
      const gateAct = gateHit ? classifyGate('skater', gateHit.height) : 'ignore';
      let want = md < 3.5 ? 1.6 : sk.w.speed;
      if (gateHit && !sk.gate.kind) {
        if (gateAct === 'stop') {
          want = 0;
          if (sk.saidT <= 0) { say(sk.id, pickOne(['Frena!', 'Ep, la corretja!', 'Uep!']), 1.3); sk.saidT = 3.5; }
        } else if (gateAct === 'jump' && gateHit.dist <= skBand.jumpDist && sk.gate.cd <= 0 && sk.speed > 1.2) {
          sk.gate.kind = 'jump'; sk.gate.t = 0; sk.gate.dur = skBand.jumpDur; sk.gate.cd = 1.4;
          audio.jump();
          say(sk.id, pickOne(['Ollie!', 'Upa!', 'Hop!']), 1.1); sk.saidT = 3;
        } else if (gateAct === 'duck' && gateHit.dist <= skBand.duckDist && sk.gate.cd <= 0 && sk.speed > 1.0) {
          sk.gate.kind = 'duck'; sk.gate.t = 0; sk.gate.dur = skBand.duckDur; sk.gate.cd = 1.4;
          audio.whoosh(0.85);
          say(sk.id, pickOne(['Ajup-te!', 'Whoa!', 'Compte!']), 1.1); sk.saidT = 3;
        }
      }
      sk.speed += clamp(want - sk.speed, -(gateAct === 'stop' ? 10 : 6) * dt, 1.8 * dt);
      walkPath(sk.w, dt, sk.speed);
      giveWay(sk.w, ctx, dt * 2.2, 1.8);
      ctx.collide(sk.w, 0.4, fy);
      if (vis && md < 3 && sk.saidT <= 0) { say(sk.id, pickOne(['Ep, ep!', 'Perdona, guapa!', 'Uaaa, quin gos!']), 1.2); sk.saidT = 8; }
      sk.pushT -= dt;
      if (sk.pushT <= 0) { sk.push = 0.6; sk.pushT = rand(2.5, 4.5); }
      if (sk.push > 0) sk.push -= dt;
      let jumpY = 0, duckS = 1, olliePitch = 0;
      if (sk.gate.kind) {
        sk.gate.t += dt;
        const u = sk.gate.t / sk.gate.dur;
        if (u >= 1) {
          if (sk.gate.kind === 'jump') audio.land();
          sk.gate.kind = null;
        } else if (sk.gate.kind === 'jump') {
          jumpY = gateJumpY(u, skBand.jumpPeak);
          olliePitch = Math.sin(Math.PI * u) * 0.24 * (1 - u * 0.8);
        } else {
          duckS = gateDuckScale(u);
        }
      }
      if (vis) {
        sk.root.position.set(sk.w.x, fy + jumpY, sk.w.z);
        sk.root.rotation.y = -sk.w.heading;
        // Carve a little: the board rolls with the turns and a lazy weave.
        sk.root.rotation.x = Math.sin(time * 1.3) * 0.05;
        sk.root.rotation.z = olliePitch;
        sk.p.animate(time, { speed: 0, pose: 'skate', kick: sk.push > 0 && !sk.gate.kind ? (0.6 - sk.push) / 0.6 : 0 });
        sk.p.group.position.y = 0.11;
        sk.p.group.scale.y = duckS;
        bubbles.push({ id: sk.id, x: sk.w.x, y: fy + jumpY + 2.1 * duckS, z: sk.w.z });
      }
    }

    // Roller skaters: long strokes, and round Millie in a wide curve.
    for (const b of bladers) {
      const vis = streetOut && near(b.w.x, b.w.z);
      b.m.group.visible = vis;
      if (b.saidT > 0) b.saidT -= dt;
      if (b.gate.cd > 0) b.gate.cd -= dt;
      const md = Math.hypot(dog.x - b.w.x, dog.z - b.w.z), [ex] = b.w.path[b.w.i], end = Math.abs(ex - b.w.x);
      const fy = floorAt(b.w.x, b.w.z);
      const blBand = GATE_BANDS.blader;
      const gateHit = vis && ctx.gateCheck
        ? ctx.gateCheck(b.w.x, b.w.z, Math.cos(b.w.heading), Math.sin(b.w.heading), fy, 3.2)
        : null;
      const gateAct = gateHit ? classifyGate('blader', gateHit.height) : 'ignore';
      // Slower before turning round.
      const last = b.w.i === (b.w.dir > 0 ? b.w.path.length - 1 : 0);
      let want = Math.min(md < 3.5 ? 1.8 : b.w.speed, last ? 0.9 + end * 0.6 : 99);
      if (gateHit && !b.gate.kind) {
        if (gateAct === 'stop') {
          want = 0;
          if (b.saidT <= 0) { say(b.id, pickOne(['Frena!', 'Ep, la corretja!', 'Compte!']), 1.3); b.saidT = 3.5; }
        } else if (gateAct === 'jump' && gateHit.dist <= blBand.jumpDist && b.gate.cd <= 0 && b.speed > 1.0) {
          b.gate.kind = 'jump'; b.gate.t = 0; b.gate.dur = blBand.jumpDur; b.gate.cd = 1.4;
          audio.jump();
          say(b.id, pickOne(['Hop!', 'Upa!']), 1.0); b.saidT = 3;
        } else if (gateAct === 'duck' && gateHit.dist <= blBand.duckDist && b.gate.cd <= 0 && b.speed > 0.9) {
          b.gate.kind = 'duck'; b.gate.t = 0; b.gate.dur = blBand.duckDur; b.gate.cd = 1.4;
          audio.whoosh(0.85);
          say(b.id, pickOne(['Ajup-te!', 'Whoa!']), 1.0); b.saidT = 3;
        }
      }
      b.speed += clamp(want - b.speed, -(gateAct === 'stop' ? 9 : 5) * dt, 1.5 * dt);
      const sp = walkPath(b.w, dt, b.speed);
      giveWay(b.w, ctx, dt * 2.2, 1.8);
      ctx.collide(b.w, 0.4, fy);
      let jumpY = 0, duckS = 1;
      if (b.gate.kind) {
        b.gate.t += dt;
        const u = b.gate.t / b.gate.dur;
        if (u >= 1) {
          if (b.gate.kind === 'jump') audio.land();
          b.gate.kind = null;
        } else if (b.gate.kind === 'jump') {
          jumpY = gateJumpY(u, blBand.jumpPeak);
        } else {
          duckS = gateDuckScale(u);
        }
      }
      if (!vis) continue;
      if (md < 3 && b.saidT <= 0) { say(b.id, pickOne(['Ep!', 'Compte, guapa!', 'Uep, perdona!']), 1.2); b.saidT = 9; }
      b.m.group.position.set(b.w.x, fy + jumpY, b.w.z);
      b.m.group.rotation.y = -b.w.heading;
      b.m.group.scale.y = duckS;
      b.m.animate(time, { speed: sp, pose: 'glide' });
      bubbles.push({ id: b.id, x: b.w.x, y: fy + jumpY + 2.2 * duckS, z: b.w.z });
    }

    // The lifeguard.
    if (lifeguard) {
      const lg = lifeguard;
      const vis = beachOut && near(lg.at.x, lg.at.z);
      lg.p.group.visible = vis;
      if (lg.saidT > 0) lg.saidT -= dt;
      if (lg.raise > 0) lg.raise -= dt;
      const md = Math.hypot(dog.x - lg.at.x, dog.z - lg.at.z);
      if (beachOut && md < 70 && ctx.dogInSea?.() && lg.saidT <= 0) {
        audio.whistle();
        say(lg.id, pickOne(["Ei! El gos, fora de l'aigua!", 'Els gossos no es poden banyar aquí!', 'Fora, fora! Aquí no!']), 2.2, 'loud');
        lg.saidT = 9; lg.raise = 1.6;
      }
      if (vis) {
        lg.p.animate(time, { speed: 0, pose: 'sit', look: lg.look });
        // Scans the water slowly; turns to Millie when she is close or in trouble.
        const scan = Math.sin(time * 0.35) * 0.7;
        const want = lg.raise > 0 || md < 12 ? clamp(angLerp(0, Math.atan2(dog.z - lg.at.z, dog.x - lg.at.x) + Math.PI / 2, 1), -1.2, 1.2) : scan;
        lg.look = angLerp(lg.look, -want, Math.min(1, dt * 2.5));
        // Whistle hand up to the mouth, the other arm pointing her back to the sand.
        if (lg.raise > 0) { lg.p.arms[1].rotation.set(0, 0, 2.3); lg.p.arms[0].rotation.set(0, 0, 1.3); }
        bubbles.push({ id: lg.id, x: lg.at.x, y: lg.p.group.position.y + 1.7, z: lg.at.z });
      }
    }

    // Bathers at the showers.
    for (const bt of bathers) {
      const vis = beachOut && near(bt.sh.x, bt.sh.z);
      bt.p.group.visible = vis;
      if (bt.saidT > 0) bt.saidT -= dt;
      bt.t -= dt;
      const goTo = (tx: number, tz: number) => {
        const dx = tx - bt.x, dz = tz - bt.z, d = Math.hypot(dx, dz);
        if (d < 0.08) return true;
        const step = Math.min(d, 0.9 * dt);
        bt.x += (dx / d) * step; bt.z += (dz / d) * step;
        bt.h = angLerp(bt.h, Math.atan2(dz, dx), Math.min(1, dt * 6));
        return false;
      };
      let moving = false;
      if (!beachOut) { bt.state = 'away'; bt.x = bt.home.x; bt.z = bt.home.z; bt.t = 4; }
      else if (bt.state === 'away' && bt.t <= 0) bt.state = 'going';
      else if (bt.state === 'going') { moving = !goTo(bt.sh.x, bt.sh.z - 0.52); if (!moving) { bt.state = 'rinse'; bt.t = rand(7, 11); } }
      else if (bt.state === 'rinse') {
        bt.h = angLerp(bt.h, Math.PI / 2, Math.min(1, dt * 4));
        if (bt.t <= 0) bt.state = 'back';
      } else if (bt.state === 'back') { moving = !goTo(bt.home.x, bt.home.z); if (!moving) { bt.state = 'away'; bt.t = rand(14, 24); } }
      const on = bt.state === 'rinse';
      bt.stream.visible = on && vis;
      // Millie under the running water: soaked, and the bather finds it funny.
      const md = Math.hypot(dog.x - bt.sh.x, dog.z - (bt.sh.z - 0.5));
      if (on && md < 0.75) {
        dog.wet = 1;
        if (bt.saidT <= 0) { say(bt.id, pickOne(['Ha, tu també vols dutxa?', 'Ei, que és la meva!', 'Mira, una gossa remullada!']), 1.8); bt.saidT = 10; }
        if (bt.soaked <= 0) { hud.shout('SHOWER', 'plain'); bt.soaked = 6; }
      }
      if (bt.soaked > 0) bt.soaked -= dt;
      if (!vis) continue;
      const fy = floorAt(bt.x, bt.z);
      bt.p.group.position.set(bt.x, fy, bt.z);
      bt.p.group.rotation.y = -bt.h;
      bt.p.animate(time, { speed: moving ? 0.9 : 0, pose: on || moving ? 'walk' : 'stand' });
      if (on) {
        // Hands up rubbing the hair, a little sway under the spray.
        bt.p.arms.forEach((a, k) => a.rotation.set(0, 0, 2.6 + Math.sin(time * 6 + k * 2) * 0.25));
        bt.p.group.rotation.z = Math.sin(time * 1.7) * 0.03;
        const sy = floorAt(bt.sh.x, bt.sh.z);
        bt.stream.position.set(bt.sh.x, sy + 1.2, bt.sh.z - 0.44);
        bt.stream.scale.set(1 + Math.sin(time * 23) * 0.06, 1, 1 + Math.cos(time * 19) * 0.06);
      } else bt.p.group.rotation.z = 0;
      bubbles.push({ id: bt.id, x: bt.x, y: fy + 2.0, z: bt.z });
    }

    // Tag.
    {
      const tg = tag;
      const vis = beachOut && near(tg.c.x, tg.c.z);
      tg.kids.forEach((k) => { k.group.visible = vis; });
      if (tg.saidT > 0) tg.saidT -= dt;
      const md = Math.hypot(dog.x - tg.c.x, dog.z - tg.c.z);
      if (vis && md < 4.5) {
        if (tg.stop <= 0 && tg.saidT <= 0) { say('kid0', pickOne(['Un gos! Un gos!', 'Mira, un gosset!']), 1.6, 'loud'); tg.saidT = 10; }
        tg.stop = 1.5;
      }
      if (tg.stop > 0) tg.stop -= dt;
      else {
        tg.a += tg.w * dt;
        tg.flipT -= dt;
        if (tg.flipT <= 0) {
          tg.flipT = rand(4, 8); tg.w = -tg.w;
          if (vis && md < 25) say(Math.random() < 0.5 ? 'kid0' : 'kid1', pickOne(["T'he pillat!", 'Para, para!', 'Tu pagues!']), 1.2);
        }
      }
      if (vis) {
        tg.kids.forEach((k, i) => {
          const a = tg.a - i * 1.1 * Math.sign(tg.w);
          const r = 2.2 + Math.sin(clock * 0.7 + i) * 0.3;
          let x = tg.c.x + Math.cos(a) * r, z = tg.c.z + Math.sin(a) * r;
          if (tg.stop > 0) { x = tg.pos[i].x; z = tg.pos[i].z; }
          const h = tg.stop > 0 ? Math.atan2(dog.z - z, dog.x - x) : a + Math.PI / 2 * Math.sign(tg.w);
          tg.pos[i] = { x, z, h };
          k.group.position.set(x, floorAt(x, z), z);
          k.group.rotation.y = -angLerp(-k.group.rotation.y, h, Math.min(1, dt * 10));
          k.animate(clock * 1.4 + i, { speed: tg.stop > 0 ? 0 : 3, pose: 'walk' });
          bubbles.push({ id: `kid${i}`, x, y: floorAt(x, z) + 1.4, z });
        });
      }
    }
  }

  return {
    update,
    bubbles: () => bubbles,
    bark: () => { barkPending = true; },
    /** Dogs on the map, for the minimap. */
    dogs: () => walkers.map((w) => ({ x: w.dx, z: w.dz, name: w.name, met: w.met })),
    /** Where the promenade people are (walktest). */
    debug: () => ({
      strollers: strollers.map((st) => ({ x: st.w.x, z: st.w.z })),
      bladers: bladers.map((b) => ({ x: b.w.x, z: b.w.z, h: b.w.heading, kind: b.kind })),
      skater: skater && { x: skater.w.x, z: skater.w.z, h: skater.w.heading },
      bathers: bathers.map((b) => ({ x: b.x, z: b.z, state: b.state, sh: b.sh })),
    }),
  };
}
