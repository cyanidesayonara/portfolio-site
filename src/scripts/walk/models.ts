/*
  Low-poly, rounded models for the 3D walk. Characters face +X at rest
  (heading 0), and their parts are exposed so the game can animate them.
  Colors follow Path of Leash Resistance (entities/dog.gd, human.gd, bike.gd).
*/
import * as THREE from 'three';
import { barkTextures, palmTrunkTexture, herasMeshTexture, rng } from './textures';
import { sampleGaitSpeed, gaitSpeed, isLocoPose } from './gaitLogic';
import { ANKLE, SHIN, STAND, THIGH, footAt, hipAt, strideAt } from './gait';
import { reachWith } from './limbs';
import { collapseRig, vcMaterial } from './bake';
import { addBody } from './solid';
import { fallMix } from './fall';
import type { HumanId } from './humanChoice';
import { FaceMotion, HUMAN_FACES, faceFor, headFor, setShape } from './faces';
import { HOLD, MOVES, REF_SPAN } from './people';
import { HEAD_Y, SHOULDER, SKATE_LIFT, hairFlow, BIND_ARM, BIND_LEG, PARTS, PART_SURFACE, forgetBody, hasBody, humanBody, keepBody, packFace, specKey, type BodySpec, type HairStyle, type HumanBody } from './humans';
import { PLAIN_FIGURE, boneShape, dressFor, fact, figureFor, oneOf, packPrint, shapeMatrix, type BoneKind, type Figure, type Outfit } from './wardrobe';
import { buildAnimal, type AnimalLook, type AnimalModel } from './animals';
import { canopyGeometry, foliageMaterial, frondGeometry } from './foliage';
import { flagShadow, fliesInWind } from './flagWind';
import { trackPersonShadows } from './personShadows';
import { inView } from './inView';

// ---- Shared materials & primitives -------------------------------------------------
const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function M(color: number, rough = 0.8, metal = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const key = `${color}|${rough}|${metal}|${JSON.stringify(extra)}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
    matCache.set(key, m);
  }
  return m;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
const G = <T extends THREE.BufferGeometry>(key: string, make: () => T): T => {
  let g = geoCache.get(key) as T | undefined;
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
};

export const box = (w: number, h: number, d: number, m: THREE.Material) =>
  new THREE.Mesh(G(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m);
export const sphere = (r: number, m: THREE.Material, ws = 14, hs = 10) =>
  new THREE.Mesh(G(`s${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs)), m);
export const cyl = (rt: number, rb: number, h: number, m: THREE.Material, seg = 12) =>
  new THREE.Mesh(G(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m);
export const capsule = (r: number, len: number, m: THREE.Material, seg = 10) =>
  new THREE.Mesh(G(`k${r},${len},${seg}`, () => new THREE.CapsuleGeometry(r, len, 4, seg)), m);

const UP = new THREE.Vector3(0, 1, 0);
/** A cylinder from a to b (local coordinates of the parent). */
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, seg = 8) {
  const len = a.distanceTo(b);
  const mesh = cyl(r, r, 1, m, seg);
  mesh.scale.y = len;
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
  return mesh;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function shadowed<T extends THREE.Object3D>(o: T, cast = true, receive = false): T {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      const m = (c as THREE.Mesh).material as THREE.Material | undefined;
      c.castShadow = cast && !(m && ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial || m.transparent));
      c.receiveShadow = receive;
    }
  });
  return o;
}

/** Soft round blob shadow, cheap and readable under characters. */
const blobTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(20,14,8,0.55)');
    grd.addColorStop(1, 'rgba(20,14,8,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    t = new THREE.CanvasTexture(c);
    return t;
  };
})();
export function blobShadow(r: number) {
  const m = new THREE.Mesh(
    G('blob', () => new THREE.PlaneGeometry(1, 1)),
    new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.scale.set(r * 2, r * 2, 1);
  m.renderOrder = 1;
  return m;
}

// ---- Dogs and cats --------------------------------------------------------------------
/** A dog's or a cat's looks; the breed sets its build and coat (animals.ts). */
export type DogLook = AnimalLook;
export type DogModel = AnimalModel;
export const MILLIE: DogLook = { breed: 'millie', fur: 0x111013, dark: 0x17161a, muzzle: 0x93623d, paws: 0xe9e4da, collar: 0xa51a20, harness: 0x9e141e, eyes: 0x5e2f10, scale: 1 };
export const TOFU: AnimalLook = { breed: 'tofu', fur: 0xf6f2ec, dark: 0x857c78, muzzle: 0xffffff, paws: 0xffffff, collar: 0xd4207a, harness: 0xd4207a, eyes: 0xa8ac52, scale: 0.6 };

const solidAnimal = <T extends { group: THREE.Group }>(a: T): T => { addBody(a.group, { x0: -0.24, x1: 0.24, r: 0.15, top: 0.6, polite: true }); return a; };
/** A dog: Millie on the finest mesh, everyone else a little coarser. */
export const makeDog = (look: DogLook = MILLIE): DogModel => solidAnimal(buildAnimal(look, { M, sphere }, look.breed === 'millie'));
/** Tofu the cat, a dilute calico in a pink vest. */
export const makeTofu = () => solidAnimal(buildAnimal(TOFU, { M, sphere }, true));
/** A stray cat, with no collar. */
export function makeCat(color = 0xd98a3a) {
  const dark = new THREE.Color(color).multiplyScalar(0.42).getHex();
  const pale = new THREE.Color(color).lerp(new THREE.Color(0xf4efe6), new THREE.Color(color).r < 0.1 ? 0.04 : 0.75).getHex();
  return solidAnimal(buildAnimal({ breed: 'cat', fur: color, dark, muzzle: pale, paws: pale, scale: 0.56 }, { M, sphere }));
}

/** World-space pose of a dog's animated mouth anchor, updated every frame after `dogM.animate()`. */
export interface MouthPose {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}
const mouthOffV = new THREE.Vector3();
const mouthExtraQ = new THREE.Quaternion();
const mouthExtraE = new THREE.Euler();

/** Place a carried mesh in Millie's jaws so it bobs, nods and turns with her head. */
export function placeInMouth(
  obj: THREE.Object3D,
  mouth: MouthPose,
  localOffset: readonly [number, number, number] = [0.03, 0, 0],
  extraEuler: readonly [number, number, number] = [0, 0, 0],
) {
  if (!obj.userData.noCull) {
    obj.userData.noCull = true;
    obj.traverse((c) => c.layers.enable(0));
  }
  mouthOffV.set(localOffset[0], localOffset[1], localOffset[2]).applyQuaternion(mouth.quat);
  obj.position.copy(mouth.pos).add(mouthOffV);
  if (extraEuler[0] || extraEuler[1] || extraEuler[2]) {
    mouthExtraE.set(extraEuler[0], extraEuler[1], extraEuler[2], 'YXZ');
    mouthExtraQ.setFromEuler(mouthExtraE);
    obj.quaternion.copy(mouth.quat).multiply(mouthExtraQ);
  } else {
    obj.quaternion.copy(mouth.quat);
  }
}

// ---- People -------------------------------------------------------------------------
export interface PersonLook {
  top: number;
  trousers?: number;
  skin?: number;
  hair?: number;
  hairStyle?: HairStyle;
  /** Something sits on the head, so the hair must lie flat. */
  hat?: boolean;
  shoes?: number;
  height?: number;
  prop?: 'phone' | 'coffee' | 'bag' | 'rod' | 'none';
  shorts?: boolean;
  /** Holds a dog's leash in the left hand (the left arm stays forward instead of swinging). */
  leash?: boolean;
  /** Dressed for the water: trunks, a swimsuit or a bikini, and bare feet. */
  swim?: boolean;
  /** Sleeve length; mixed through the crowd when left out. */
  sleeves?: 'short' | 'long';
  /** Build; taken from the hair style when left out. */
  build?: 'f' | 'm';
  /** A sash wound round the waist (castellers), in this color. */
  sash?: number;
  /** Everyday clothes, chosen in wardrobe.ts from `top` on. Left out: yes when `top` is one of NPC_TOPS. */
  casual?: boolean;
  /** Out walking, so they may wear a hat or carry a bag. */
  about?: boolean;
  /** Running or on skates: sports clothes. */
  sport?: boolean;
  /** Thin to heavy (wardrobe.ts); mixed through the crowd when left out. */
  figure?: Figure;
  skates?: 'inline' | 'quad';
  hatKind?: BodySpec['hat'];
  hatColor?: number;
}
/** The two looks Millie's human comes in (humanChoice.ts); PoLR 1 has the same pair. */
export const HUMAN_LOOKS: Record<HumanId, PersonLook> = {
  him: { sleeves: 'short', build: 'm', top: 0x3d73c7, trousers: 0x40455c, skin: 0xf2c49e, hair: 0x6b4026, hairStyle: 'short', shoes: 0xf2ede0, height: 1, prop: 'phone', leash: true },
  her: { sleeves: 'long', build: 'f', top: 0xb85c70, trousers: 0x40455c, skin: 0xf2c49e, hair: 0x6b4026, hairStyle: 'ponytail', shoes: 0xf2ede0, height: 1, prop: 'phone', leash: true },
};

/** Where people glance when it is close by (Millie, in world coordinates); the game sets it each frame. */
const attention = { x: 0, z: 0, on: false };
export function setAttention(x: number, z: number) {
  attention.x = x;
  attention.z = z;
  attention.on = true;
}
/** Poses in which a person is free to turn their head toward Millie. */
const GLANCE_POSES = new Set<Pose>(['walk', 'stand', 'sit', 'fish']);
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const NPC_TOPS = [0x4c6185, 0x9e4c47, 0x667a5c, 0xc7bda8, 0x3d3d45, 0xb28f4c, 0x855c85, 0x1fc9b7, 0xe5487a, 0xeeebe2, 0x1f2a44, 0x3f6b5c, 0xd98c5f, 0x8fb3c9, 0x6d3b47, 0xeae2d2];
export const NPC_HAIRS = [0x2a1d14, 0x6b4026, 0x1a1a1a, 0xb08850, 0x8a8a8a, 0x5b3a29, 0x1c1512, 0x3a2418, 0xcfcac2, 0x7a3a1e];
export const NPC_SKINS = [0xf2c49e, 0xe0ac7e, 0xc68a5e, 0x8d5a3b, 0xf5d2b5, 0xe8b48c, 0xa87148, 0x6b4229, 0xefbd96];

export type Pose = 'skate' | 'walk' | 'phone' | 'selfie' | 'sit' | 'whirl' | 'stumble' | 'ride' | 'fish' | 'lie' | 'stand' | 'scoot' | 'swim' | 'yank' | 'fall' | 'glide';

/**
  What a hand holds on to: the middle of the fist, in the person's own space (x ahead, y up, z to
  their right), which way the thumb points along it, and how far the fingers close (1 is a fist).
*/
export type Hold = THREE.Vector3 & { thumb: THREE.Vector3; close: number };
export const holdAt = (x: number, y: number, z: number, thumb: readonly [number, number, number], close = 1): Hold => Object.assign(new THREE.Vector3(x, y, z), { thumb: new THREE.Vector3(...thumb).normalize(), close });
/** What each hand (left, right) keeps hold of while walking or skating, or null to swing free. */
export type Reach = readonly [Hold | null, Hold | null];

export interface PersonModel {
  group: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  legs: THREE.Group[];
  arms: THREE.Group[];
  /** The middle of each fist (left, right), for what it holds: +x is where the thumb points, -y down the hand. */
  palms: THREE.Group[];
  /** How far each hand is closed when it does nothing else. Set by whoever puts something in it. */
  closed: [number, number];
  /** Hang something from a hand by a handle that runs along x through its origin. It stays upright. */
  hang: (i: 0 | 1, thing: THREE.Group) => void;
  /** After animate(): take hold of something with one hand. */
  take: (i: 0 | 1, hold: Hold) => void;
  phone: THREE.Mesh | null;
  phoneScreen: THREE.MeshStandardMaterial | null;
  ponytail: THREE.Object3D | null;
  /**
    `pull` 0–1: how hard the leash drags them forward (lean back, leash arm out). `busy`: their
    hands are taken by whatever the caller does next. `kick` 0–1: how far through a push on a board.
    `fallT`: seconds into a fall (fall.ts).
  */
  animate: (t: number, s: { speed: number; pose: Pose; look?: number; pull?: number; scared?: boolean; busy?: boolean; kick?: number; fallT?: number; reach?: Reach }) => void;
  /** A short cheer (arms up, two little hops; arms only when seated), played over the current pose. */
  cheer: () => void;
  /** Move their mouth for a while (the bubble over their head says what). */
  talk: (seconds: number) => void;
  /** Whether they are standing or sitting still (not walking). */
  still: () => boolean;
}

/** Everyone built with makePerson, for finding who is near something (game3d.ts cheers). */
export const PEOPLE: PersonModel[] = [];
const CHEER_TIME = 1.6;

/** Millie's human and people nearby get the fine mesh; it is swapped for a coarse one farther off. */
const FINE_PX = 240, COARSE_PX = 200;
/** Below this height on screen (CSS px), what people hold and wear is no longer drawn. */
const DETAIL_PX = 40;

type Shape = Pick<HumanBody, 'part' | 'ref' | 'sky' | 'position'> & { geometry: THREE.BufferGeometry };
/** From afar nobody can tell one head from another, so there people of the same build in the same kind of clothes share a shape. */
const farShapes = new Map<string, Shape>();
function shapeOf(spec: BodySpec, fine: boolean): Shape {
  if (!fine) spec = { ...spec, head: undefined };
  const key = specKey(spec, fine), known = farShapes.get(key);
  if (known) return known;
  const b = humanBody(spec, fine), n = b.part.length, g = new THREE.BufferGeometry();
  // The numbers are as small as they can be: 50 bytes a point from afar, 62 near.
  const normal = new Int16Array(n * 4), joints = Uint8Array.from(b.skinIndex), weights = new Uint8Array(n * 4), ref = new Int16Array(n * 4);
  for (let i = 0; i < n * 4; i += 4) {
    const v = (i / 4) * 3;
    for (let c = 0; c < 3; c++) { normal[i + c] = b.normal[v + c] * 32767; ref[i + c] = Math.max(-1, Math.min(1, b.ref[i + c] / REF_SPAN)) * 32767; }
    ref[i + 3] = b.ref[i + 3] * 32767;
    let left = 255, big = 0;
    for (let c = 0; c < 4; c++) { left -= weights[i + c] = Math.round(b.skinWeight[i + c] * 255); if (b.skinWeight[i + c] > b.skinWeight[i + big]) big = c; }
    weights[i + big] += left;
  }
  g.setAttribute('position', new THREE.BufferAttribute(b.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
  g.setIndex(b.index);
  g.setAttribute('chRef', new THREE.BufferAttribute(ref, 4, true));
  // Nobody sees a blink from afar either.
  if (fine) MOVES.forEach((m, i) => g.setAttribute(`ch${m[0].toUpperCase()}${m.slice(1)}`, new THREE.BufferAttribute(b.moves[i], 4)));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.25);
  forgetBody(key);
  const shape: Shape = { part: b.part, ref: b.ref, sky: b.sky, position: b.position, geometry: g };
  if (!fine) farShapes.set(key, shape);
  return shape;
}

/** Somebody's body, in their own colors (indexed by PARTS). */
function personGeometry(spec: BodySpec, fine: boolean, palette: THREE.Color[], face: number, prints: readonly [number, number]) {
  const b = shapeOf(spec, fine), part = b.part, n = part.length, g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(b.geometry.attributes)) g.setAttribute(name, a);
  g.setIndex(b.geometry.index);
  g.boundingSphere = b.geometry.boundingSphere;
  const col = new Uint16Array(n * 3), uv = new Float32Array(n * 2), flow = hairFlow(spec.hair);
  for (let i = 0; i < n; i++) {
    const c = palette[part[i]], lit = b.sky[i], shade = lit >= 1 ? 1 : 0.02 + 0.14 * smoothStep(0, 0.12, lit) + 0.84 * lit;
    // Where little light gets in, what does has been through skin: it is red.
    col[i * 3] = c.r * 65535 * shade ** 0.72; col[i * 3 + 1] = c.g * 65535 * shade ** 1.05; col[i * 3 + 2] = c.b * 65535 * shade ** 1.1;
    uv[i * 2] = PART_SURFACE[part[i]];
    if (part[i] === PARTS.skin || part[i] === PARTS.eye) uv[i * 2 + 1] = b.ref[i * 4 + 1] > -0.9 ? face : 0;
    else if (part[i] === PARTS.hair) uv[i * 2 + 1] = flow;
    else if (part[i] === PARTS.top) uv[i * 2 + 1] = prints[0];
    else if (part[i] === PARTS.trousers) uv[i * 2 + 1] = prints[1];
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Shaping a fine body takes a moment, so the game has a worker do it; until it is ready people keep the coarse one. */
let shaper: Worker | null = null;
const asked = new Set<string>();
export function setBodyWorker(w: Worker | null) {
  shaper = w;
  if (!w) return;
  w.onmessage = (e: MessageEvent<{ key: string; body: HumanBody }>) => { asked.delete(e.data.key); keepBody(e.data.key, e.data.body); };
  // Without the worker, bodies are shaped here, one at a time.
  w.onerror = () => { shaper = null; };
}
let fineAt = 0;
function fineReady(spec: BodySpec) {
  const key = specKey(spec, true);
  if (shaper) {
    if (hasBody(key)) return true;
    if (!asked.has(key)) { asked.add(key); shaper.postMessage({ key, spec }); }
    return false;
  }
  const now = performance.now();
  if (now < fineAt) return false;
  fineAt = now + 120;
  return true;
}

/** Where a bike's handlebar is, from whoever rides it (makeBike). */
const BAR = { x: 0.64, y: 1.13 };
/** From elbow to wrist. */
const FORE = 0.245;
/** Length of a bike's cranks. */
const CRANK = 0.15;
const smoothStep = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

let faceCount = 0;
/** Some people wear glasses, some sunglasses, most neither. */
function wearGlasses(head: THREE.Object3D, who: number) {
  const pick = (who * 0.61803) % 1;
  if (pick > 0.3) return;
  const sun = pick > 0.17, frame = M(sun ? 0x141416 : [0x2a2320, 0x6b4026, 0x8a8f98][who % 3], 0.4);
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(G('rim', () => new THREE.TorusGeometry(0.0225, 0.0021, 5, 20)), frame);
    rim.position.set(0.1, 0.0735, s * 0.0335);
    if (sun) rim.scale.setScalar(1.12);
    rim.rotation.y = Math.PI / 2 - s * 0.24;
    rim.scale.y *= 0.86;
    head.add(rim);
    if (sun) {
      const lens = new THREE.Mesh(G('lens', () => new THREE.CircleGeometry(0.0225, 20)), M(0x15171c, 0.12));
      lens.position.copy(rim.position);
      lens.rotation.copy(rim.rotation);
      lens.scale.copy(rim.scale);
      head.add(lens);
    }
    head.add(rod(V(0.093, 0.08, s * 0.0555), V(0.05, 0.079, s * 0.0885), 0.0016, frame), rod(V(0.05, 0.079, s * 0.0885), V(-0.012, 0.075, s * 0.0955), 0.0016, frame));
  }
  head.add(rod(V(0.1065, 0.079, -0.0125), V(0.1065, 0.079, 0.0125), 0.0018, frame));
}

/** Colorings that go together: fair hair and pale eyes are rare on darker skin. */
function natural(look: PersonLook): PersonLook {
  const skin = look.skin ?? 0xf2c49e, hair = look.hair ?? 0x6b4026;
  const deep = ((skin >> 16) & 255) < 0xd0, fair = ((hair >> 16) & 255) > 0x9a && ((hair >> 16) & 255) - (hair & 255) > 40;
  return deep && fair && look.top % 7 ? { ...look, hair: skin < 0xa00000 ? 0x1c1512 : 0x3a2418 } : look;
}

export function makePerson(asked: PersonLook): PersonModel {
  const look = natural(asked);
  const isHuman = look === HUMAN_LOOKS.him || look === HUMAN_LOOKS.her;
  // The joints; the body itself is one skin over them (humans.ts).
  const group = new THREE.Group();
  const joint = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const j = new THREE.Group();
    j.position.set(x, y, z);
    parent.add(j);
    return j;
  };
  const hips = joint(group, 0, 0.92, 0);
  const torso = joint(hips, 0, 0.08, 0);
  const head = joint(torso, 0, HEAD_Y - 1, 0);
  const legs: THREE.Group[] = [], knees: THREE.Group[] = [], feet: THREE.Group[] = [], arms: THREE.Group[] = [], fores: THREE.Group[] = [], wrists: THREE.Group[] = [], palms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const pivot = joint(hips, 0, -0.02, s * 0.09);
    const knee = joint(pivot, 0, -0.44, 0);
    legs.push(pivot);
    knees.push(knee);
    feet.push(joint(knee, 0, -0.4, 0));
    const shoulder = joint(torso, 0, 0.5, s * SHOULDER);
    const fore = joint(shoulder, 0, -0.33, 0);
    fore.name = 'fore';
    arms.push(shoulder);
    fores.push(fore);
    const wrist = joint(fore, 0, -FORE, 0);
    wrists.push(wrist);
    palms.push(joint(wrist, HOLD[0], -HOLD[1], -s * HOLD[2]));
  }
  // When the current 'yank' pose started and was last drawn (its arm snap plays once).
  let yankT0 = 0, yankSeen = Number.NEGATIVE_INFINITY;
  const style = look.hairStyle ?? 'short';
  const hairTie = joint(head, -0.12, 0.12, 0);
  const ponytail: THREE.Object3D | null = style === 'ponytail' || style === 'bun' ? hairTie : null;

  // A crowd of mixed cuts: a plain `short` or `long` becomes one of several.
  const pickCut = ((look.top % 991) * 7 + ((look.hair ?? 0) % 997) * 3 + ((look.skin ?? 0) % 983)) % 8;
  const cut: HairStyle = isHuman ? style
    : style === 'short' ? (look.hat ? 'crop' : (['short', 'crop', 'curly', 'short', 'crop', 'short', 'curly', 'short'] as const)[pickCut])
    : style === 'long' && pickCut % 3 === 1 ? 'bob' : style;

  const height = look.height ?? 1;
  const skinC = new THREE.Color(look.skin ?? 0xf2c49e), topC = new THREE.Color(look.top);
  const palette: THREE.Color[] = [];
  palette[PARTS.skin] = skinC;
  palette[PARTS.top] = topC;
  palette[PARTS.foot] = skinC;
  palette[PARTS.collar] = topC.clone().multiplyScalar(0.8);
  palette[PARTS.hair] = new THREE.Color(look.hair ?? 0x6b4026);
  const build: BodySpec['build'] = height < 0.8 ? 'k' : look.build ?? (style === 'short' || style === 'bald' ? 'm' : 'f');
  const gray = look.hair ?? 0, elder = !isHuman && build !== 'k' && (gray >> 16) > 0x78 && (gray >> 16) - (gray & 255) < 24;
  // Nobody has quite the same face, clothes, figure or proportions of the head.
  const who = isHuman ? 0 : (look.top % 9973) + ((look.hair ?? 0) % 7919) * 3 + ((look.skin ?? 0) % 6151) * 5 + Math.round(height * 1000) * 7 + faceCount++ * 13;
  const casual = !isHuman && !look.swim && (look.casual ?? NPC_TOPS.includes(look.top));
  const wear: Outfit = casual ? dressFor(who, { build, elder, top: look.top, deep: ((look.skin ?? 0xffffff) >> 16) < 0xe4, shorts: look.shorts, sleeves: look.sleeves, hat: look.hat || !!look.hatKind || !!look.skates, about: look.about && !look.skates, sport: look.sport }) : {};
  const shoes = look.shoes ?? wear.shoes ?? 0xf2ede0;
  palette[PARTS.trousers] = new THREE.Color(wear.trousers ?? look.trousers ?? 0x40455c);
  palette[PARTS.shoe] = new THREE.Color(shoes);
  palette[PARTS.sole] = new THREE.Color(look.skates ? oneOf([0xe5487a, 0x1fc9b7, 0xffb020, 0xe8e4da], fact(who, 3.3)) : shoes > 0x888888 ? 0xd9d5cb : 0x1c1c1f);
  palette[PARTS.hat] = new THREE.Color(look.hatColor ?? wear.hatColor ?? 0x2b2b30);
  palette[PARTS.pack] = new THREE.Color(look.sash ?? wear.packColor ?? 0x2b2b30);
  palette[PARTS.metal] = new THREE.Color(0x8d939c);
  palette[PARTS.eye] = new THREE.Color(0xffffff);
  palette[PARTS.teeth] = new THREE.Color(0xd8cfbf);
  const prints = [packPrint(...(wear.topPrint ?? ['plain', 0] as const)), packPrint(...(wear.legPrint ?? ['plain', 0] as const))] as const;
  const hat = look.hatKind ?? wear.hat;
  const shape = isHuman ? HUMAN_FACES[look === HUMAN_LOOKS.him ? 'him' : 'her'] : faceFor(who, build, look.hair ?? 0x6b4026, style === 'bald');
  const spec: BodySpec = {
    build,
    shorts: wear.legs ? wear.legs === 'shorts' : !!look.shorts,
    longSleeves: wear.cut ? wear.cut === 'long' || wear.cut === 'hoodie' : look.sleeves ? look.sleeves === 'long' : !look.shorts && (look.top + (look.hair ?? 0)) % 5 < 2,
    hair: hat && (cut === 'short' || cut === 'curly') ? 'crop' : cut,
    ...(wear.legs === 'skirt' ? { skirt: 'knee' as const } : wear.legs === 'long skirt' ? { skirt: 'long' as const } : {}),
    ...(wear.cut === 'tank' || wear.cut === 'hoodie' ? { cut: wear.cut } : {}),
    ...(hat ? { hat } : {}), ...(wear.pack ? { pack: wear.pack } : {}), ...(look.sash !== undefined ? { sash: true } : {}), ...(look.skates ? { skates: look.skates } : {}),
    ...(look.swim ? { swim: (look.top + (look.trousers ?? 0)) % 2 ? 'one' as const : 'two' as const, shorts: true, longSleeves: false } : {}),
    head: headFor(shape, isHuman ? 7 : who, build, look.skin ?? 0xf2c49e, look.hair ?? 0x6b4026, !['short', 'bald'].includes(style)),
  };
  const packed = packFace(look.hair ?? 0x6b4026, ((look.skin ?? 0xffffff) >> 16) < 0xd0 ? (look.top >> 3) % 3 : (look.top >> 3) + (look.hair ?? 0), spec.build, style === 'bald');
  // Bound with the arms and legs held out, the way the body is built.
  arms.forEach((a, i) => { a.rotation.x = (i ? -1 : 1) * BIND_ARM; });
  legs.forEach((l, i) => { l.rotation.x = (i ? -1 : 1) * BIND_LEG; feet[i].rotation.x = (i ? 1 : -1) * BIND_LEG; });
  group.updateMatrixWorld(true);
  // Four spare bones on the head carry the face (faces.ts).
  const [mood, gaze, shapeA, shapeB] = [0, 1, 2, 3].map(() => joint(head, 0, 0, 0));
  group.updateMatrixWorld(true);
  const joints0 = [hips, torso, head, legs[0], knees[0], feet[0], legs[1], knees[1], feet[1], arms[0], fores[0], arms[1], fores[1], hairTie, mood, gaze, shapeA, shapeB, ...wrists];
  const lods: Partial<Record<'fine' | 'coarse', THREE.BufferGeometry>> = {};
  const lod = (fine: boolean) => (lods[fine ? 'fine' : 'coarse'] ??= personGeometry(spec, fine, palette, packed, prints));
  const body = new THREE.SkinnedMesh(lod(false), vcMaterial(THREE.FrontSide, false, false, true));
  // Their figure is in the inverse bind matrices: each bone stretches its own skin, and the joints stay free of it.
  const figure = look.figure ?? (isHuman ? PLAIN_FIGURE : figureFor(who, build, elder));
  const BONES: BoneKind[] = ['hips', 'torso', 'other', 'thigh', 'shin', 'other', 'thigh', 'shin', 'other', 'upper', 'fore', 'upper', 'fore'];
  const inverses = joints0.map((j, i) => new THREE.Matrix4().fromArray(shapeMatrix(boneShape(figure, BONES[i] ?? 'other'))).multiply(j.matrixWorld.clone().invert()));
  body.bind(new THREE.Skeleton(joints0 as unknown as THREE.Bone[], inverses), new THREE.Matrix4());
  const chest = boneShape(figure, 'torso'), seat = boneShape(figure, 'hips');
  arms.forEach((a, i) => { a.position.z = (i ? 1 : -1) * SHOULDER * (1 + (chest.z - 1) * 0.85); });
  legs.forEach((l, i) => { l.position.z = (i ? 1 : -1) * 0.09 * (1 + (seat.z - 1) * 0.8); });
  setShape(shapeA, shapeB, shape);
  const odd = (k: number) => (isHuman ? 0 : Math.sin(who * k));
  // A child's head is large for the body.
  const big = build === 'k' ? 1.2 : 1;
  head.scale.set(big * (1 + 0.02 * odd(1.3)), big * (1 + 0.03 * odd(2.1)), big * (1 + 0.035 * odd(3.7)));
  if (!isHuman && spec.build !== 'k' && !look.swim) wearGlasses(head, who);
  body.boundingSphere = body.geometry.boundingSphere!.clone();
  body.userData.dynamic = true;
  group.add(body);
  // The joints are bones now: no bake may drop them.
  group.userData.dynamic = true;
  for (const j of joints0) { j.userData.dynamic = true; j.rotation.set(0, 0, 0); }
  // Detail by size on screen (detailCull.ts).
  let details = true;
  group.userData.detail = (px: number) => {
    const isFine = body.geometry === lods.fine;
    if (!isFine && px > FINE_PX && fineReady(spec)) body.geometry = lod(true);
    else if (isFine && px < COARSE_PX) { body.geometry = lod(false); lods.fine!.dispose(); delete lods.fine; }
    const want = px > DETAIL_PX;
    if (want !== details) details = want;
    return details;
  };

  let phone: THREE.Mesh | null = null;
  /** Its place in the hand, and whether a fall has taken it out. */
  const phoneAt = { on: 0, out: false, pos: new THREE.Vector3(), rot: new THREE.Quaternion(), at: new THREE.Matrix4() };
  let phoneScreen: THREE.MeshStandardMaterial | null = null;
  const propHand = palms[1], closed: [number, number] = [look.leash ? 1 : 0.22, 0.22];
  /** What hangs from each hand, straight down whatever the arm does. */
  const hanging: [THREE.Group | null, THREE.Group | null] = [null, null];
  const hang1 = (i: 0 | 1, thing: THREE.Group) => { thing.userData.dynamic = true; palms[i].add(thing); hanging[i] = thing; closed[i] = 1; };
  let tackle: THREE.Group | null = null, line: THREE.Object3D | null = null;
  if (look.prop === 'phone') {
    phone = box(0.075, 0.14, 0.012, M(0x292933, 0.4));
    phoneScreen = new THREE.MeshStandardMaterial({ color: 0x0c1220, emissive: 0xccedff, emissiveIntensity: 0.6 });
    const screen = new THREE.Mesh(G('phoneScreen', () => new THREE.PlaneGeometry(0.064, 0.125)), phoneScreen);
    screen.position.z = 0.007;
    phone.add(screen);
    // Seated in the right palm, upright toward the eyes, fingers curled round the back.
    phone.position.set(0.004, -0.022, -0.016);
    phone.rotation.set(Math.PI, 0, 0, 'XYZ');
    closed[1] = 0.56;
    phoneAt.pos.copy(phone.position); phoneAt.rot.copy(phone.quaternion);
    propHand.add(phone);
  } else if (look.prop === 'coffee') {
    // Its lid is on the thumb's side.
    const cup = cyl(0.036, 0.028, 0.105, M(0xf4f1ea, 0.6), 14), lid = cyl(0.037, 0.038, 0.01, M(0x3a2a22, 0.6), 14), sleeve = cyl(0.0345, 0.0315, 0.045, M(0xb98a5a, 0.9), 14);
    cup.position.x = 0.012; lid.position.x = 0.068; sleeve.position.x = 0.012;
    for (const q of [cup, lid, sleeve]) { q.rotation.z = -Math.PI / 2; q.position.z = -0.008; propHand.add(q); }
    closed[1] = 0.5;
  } else if (look.prop === 'bag') {
    // A paper bag by its two cords.
    const sack = new THREE.Group();
    const bag = box(0.25, 0.27, 0.1, M(0xd9b46a, 0.85)), cord = M(0xa8854a, 0.9);
    bag.position.y = -0.245;
    sack.add(bag);
    for (const z of [-0.035, 0.035]) sack.add(rod(V(-0.055, -0.115, z), V(-0.03, 0, 0), 0.0035, cord, 5), rod(V(0.055, -0.115, z), V(0.03, 0, 0), 0.0035, cord, 5));
    sack.add(rod(V(-0.03, 0, 0), V(0.03, 0, 0), 0.006, cord, 5));
    hang1(1, sack);
  } else if (look.prop === 'rod') {
    // A fishing rod, from the butt under the right hand out over the water, with its line.
    tackle = new THREE.Group();
    const cork = M(0xb98a5a, 0.9), blank = M(0x1f2a3a, 0.35, 0.3), bend = (d: number) => -0.035 * Math.max(0, d - 0.6) ** 2;
    tackle.add(rod(V(-0.22, 0, 0), V(0.3, 0, 0), 0.015, cork, 7));
    for (let d = 0.3; d < 2.9; d += 0.52) tackle.add(rod(V(d, bend(d), 0), V(d + 0.52, bend(d + 0.52), 0), 0.0085 - d * 0.0022, blank, 5));
    const reel = cyl(0.032, 0.032, 0.05, M(0x8d939c, 0.35, 0.6), 12);
    reel.position.set(0.1, -0.055, 0); reel.rotation.x = Math.PI / 2;
    tackle.add(reel, rod(V(0.1, 0, 0), V(0.1, -0.05, 0), 0.006, blank, 5));
    tackle.userData.dynamic = true;
    line = rod(V(0, 0, 0), V(0, -4.2, 0), 0.0022, M(0xdfe6ea, 0.5), 3);
    line.userData.dynamic = true;
    group.add(tackle, line);
  }

  group.scale.setScalar(look.height ?? 1);
  shadowed(group);
  // One mesh per material under each joint, whoever builds the person (the phone and its screen,
  // the ponytail pivot and the hand anchor are not plain leaves and stay as they are).
  collapseRig(group);

  // Gait phase is accumulated, so speed changes never make the legs jump.
  // Ground speed is also measured from the group's local position, so a person slid or pushed
  // without a matching reported speed still steps (walking poses only, see gaitLogic.ts).
  // A 'stand' person moved directly would read as walking: the SUP paddler is safe only because
  // it is animated once, at t = 0. People inside a moving parent keep a static local position.
  let lastT = Number.NaN, walkF = Math.random() * 6;
  let px = Number.NaN, pz = Number.NaN, vMeas = 0;
  const lf = arms[0].getObjectByName('fore') as THREE.Group;
  const rf = arms[1].getObjectByName('fore') as THREE.Group;
  // Pose changes (and starting or stopping) blend over a short window instead of snapping.
  const joints: THREE.Object3D[] = [hips, torso, head, ...legs, ...knees, ...feet, ...arms, lf, rf, ...wrists];
  const prevRot = joints.map(() => new THREE.Quaternion());
  const prevHips = new THREE.Vector3(0, 0.92, 0);
  const face = new FaceMotion();
  let talkT = 0;
  let lastPose = '', blendT = 1;
  // Everyone has their own rhythm and way of moving.
  const seed = Math.random() * 100, lookSide = Math.random() < 0.5 ? -1 : 1;
  const own = (k: number) => { const n = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return n - Math.floor(n); };
  const armAmp = 0.75 + own(3.1) * 0.5, sway = (spec.build === 'f' ? 1.15 : 0.85) + own(5.3) * 0.3, stoop = (own(7.7) - 0.6) * 0.09 - (elder ? 0.05 + own(8.9) * 0.16 : 0);
  const cadence = 0.95 + own(2.3) * 0.1, turnout = 0.08 + own(4.9) * 0.14, sitWay = Math.floor(own(11.3) * 2.999), lieWay = Math.floor(own(9.1) * 3.999);
  // Hands full of something built on by others (a bat, a fork) are not free to fold.
  const free = () => (look.prop ?? 'none') === 'none' && !leashed && palms.every((p) => p.children.length === 0);
  let headYaw = 0, vs = 0, cycle = Math.random(), armLag = 0, cheerT = 0;
  const leashed = look.leash ?? false;
  const target = new THREE.Vector3(), pole = new THREE.Vector3(), from = new THREE.Vector3(), q = new THREE.Quaternion(), qFoot = new THREE.Quaternion(), e = new THREE.Euler();
  /** Put a foot down: ankle at (x, y, z) in the person's own space, pitched toes up (+), turned out. */
  const step = (i: number, x: number, y: number, z: number, pitch = 0, out = turnout, knee?: THREE.Vector3, foot?: THREE.Quaternion) => {
    const side = i ? 1 : -1, l = legs[i];
    q.copy(hips.quaternion).invert();
    target.set(x, y, z).sub(hips.position).applyQuaternion(q).sub(l.position);
    pole.copy(knee ?? from.set(1, 0, side * out * 1.3)).applyQuaternion(q);
    reachWith(l, knees[i], THIGH, SHIN, target, pole, -1);
    // The sole keeps to the ground whatever the leg does.
    if (foot) qFoot.copy(foot); else qFoot.setFromEuler(e.set(0, -side * out, pitch, 'YZX'));
    feet[i].quaternion.copy(q.copy(hips.quaternion).multiply(l.quaternion).multiply(knees[i].quaternion).invert()).multiply(qFoot);
  };
  /** Bring a hand to a point of the chest's space (y 0 at the waist, 0.5 at the shoulders), elbow toward (ex, ey, ez). */
  const handTo = (i: number, x: number, y: number, z: number, ex: number, ey: number, ez: number) => {
    // Round the belly and the hips, not through them.
    const low = Math.max(0, Math.min(1, 1 - y / 0.5));
    if (x > 0.1) x += (0.12 * Math.max(0, chest.x - 1) + figure.belly) * low;
    else if (Math.abs(z) > 0.1) z *= 1 + Math.max(0, chest.z - 1) * low;
    target.set(x, y, z).sub(arms[i].position);
    reachWith(arms[i], fores[i], 0.33, 0.29, target, pole.set(ex, ey, ez), 1);
  };
  /** The same, from a point of the person's space (handlebars, the ground). */
  const handAt = (i: number, x: number, y: number, z: number, ex: number, ey: number, ez: number) => {
    target.set(x, y, z).sub(hips.position).applyQuaternion(q.copy(hips.quaternion).invert()).sub(torso.position).applyQuaternion(q.copy(torso.quaternion).invert()).sub(arms[i].position);
    reachWith(arms[i], fores[i], 0.33, 0.29, target, pole.set(ex, ey, ez), 1);
  };
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const fist = [0, 0], closing = [0, 0];
  /** The sine of how far a wrist gives to either side (23 degrees). */
  const SIDEWAYS = 0.39, wanted = new THREE.Vector3();
  const at = new THREE.Vector3(), along = new THREE.Vector3(), down = new THREE.Vector3(), over = new THREE.Vector3(), toChest = new THREE.Quaternion(), turn = new THREE.Matrix4(), roll = new THREE.Quaternion();
  /**
    Close a hand on something: the middle of the fist at (x, y, z) and the thumb pointing along
    (tx, ty, tz). The hand turns round what it holds until it lies as near to the forearm's line as
    it can, and half of the turn that is left is the forearm's. `chest`: both are in the chest's space.
  */
  const hold = (i: number, x: number, y: number, z: number, tx: number, ty: number, tz: number, close: number, ex = -0.55, ey = -0.8, ez = i ? 0.25 : -0.25, chest = false) => {
    at.set(x, y, z); along.set(tx, ty, tz).normalize();
    if (!chest) {
      q.copy(hips.quaternion).invert(); at.sub(hips.position).applyQuaternion(q).sub(torso.position); along.applyQuaternion(q);
      q.copy(torso.quaternion).invert(); at.applyQuaternion(q); along.applyQuaternion(q);
    }
    const a = arms[i], f = fores[i], w = wrists[i], side = i ? 1 : -1;
    wanted.copy(along);
    reachWith(a, f, 0.33, 0.33, target.copy(at).sub(a.position), pole.set(ex, ey, ez), 1);
    for (let n = 0; n < 3; n++) {
      down.set(0, -1, 0).applyQuaternion(toChest.copy(a.quaternion).multiply(f.quaternion));
      // A wrist bends sideways only so far; past that the hand lies at a slant on what it holds.
      along.copy(wanted);
      const bent = along.dot(down);
      if (Math.abs(bent) > SIDEWAYS) along.addScaledVector(down, -bent).normalize().multiplyScalar(Math.sqrt(1 - SIDEWAYS * SIDEWAYS)).addScaledVector(down, Math.sign(bent) * SIDEWAYS);
      down.addScaledVector(along, -down.dot(along));
      if (down.lengthSq() < 0.01) down.set(0, -1, 0).addScaledVector(along, along.y);
      down.normalize();
      // The hand's own axes, as they stand in the chest's space.
      turn.makeBasis(along, down.negate(), over.crossVectors(along, down));
      target.copy(at).addScaledVector(along, -HOLD[0]).addScaledVector(down, HOLD[1]).addScaledVector(over, side * HOLD[2]).sub(a.position);
      reachWith(a, f, 0.33, FORE, target, pole.set(ex, ey, ez), 1);
    }
    w.quaternion.copy(toChest.copy(a.quaternion).multiply(f.quaternion).invert()).multiply(q.setFromRotationMatrix(turn));
    const t = wrapAngle(2 * Math.atan2(w.quaternion.y, w.quaternion.w)) / 2;
    f.quaternion.multiply(roll.setFromAxisAngle(UP, t));
    w.quaternion.premultiply(roll.invert());
    closing[i] = close;
  };
  /** Hands on something: a pram's bar, another hand. The elbows hang. */
  const keepHands = (to?: Reach) => {
    if (to) for (const i of [0, 1]) { const p = to[i]; if (p) hold(i, p.x, p.y, p.z, p.thumb.x, p.thumb.y, p.thumb.z, p.close); }
  };
  /** A hand laid flat on something (a thigh): palm down, thumb in. */
  const lay = (i: number, x: number, y: number, z: number, ex: number, ey: number, ez: number) => hold(i, x, y, z, 0.45, 0, i ? -1 : 1, 0.12, ex, ey, ez);
  /** The phone in front of them, its screen angled up to the face. */
  const readPhone = (bob: number) => hold(1, 0.25 + figure.belly, 0.30 + bob, 0.10, 0.15, 0.45, 0.88, closed[1], -0.25, -1, 0.38, true);
  const bump = (x: number) => (x <= 0 || x >= 1 ? 0 : Math.min(1, Math.min(x, 1 - x) * 5));
  /** Now and then lift the cup and drink. */
  const coffee = (t: number, sitting: boolean) => {
    const k0 = bump(((t + seed * 1.7) % 13) / 3), k = k0 * k0 * (3 - 2 * k0);
    // Level, and tipped to drink.
    const tip = 0.95 * k;
    hold(1, mix(sitting ? 0.34 : 0.3, 0.175, k) + figure.belly * (1 - k), mix(0.17, 0.655, k), mix(0.17, 0.035, k), -Math.sin(tip), Math.cos(tip), 0, 0.5, -0.3, -1, mix(0.25, 0.8, k), true);
    head.rotation.z += 0.12 * k;
  };
  /** What idle hands do; `way` changes every so often. */
  const rest = (way: number, t: number) => {
    const w = Math.sin(t * 1.9 + seed) * 0.006;
    if (way === 1) for (const i of [0, 1]) handTo(i, 0.05, 0.05 + w, (i ? 1 : -1) * 0.2, -0.45, 0.1, i ? 1 : -1);
    else if (way === 2) { handTo(0, 0.2, 0.25 + w, 0.09, 0.1, -1, -0.8); handTo(1, 0.235, 0.215 + w, -0.09, 0.1, -1, 0.8); }
    else if (way === 3) for (const i of [0, 1]) handTo(i, 0.19, -0.05 + w, (i ? 1 : -1) * 0.035, -0.35, -0.4, i ? 1 : -1);
    else if (way === 4) for (const i of [0, 1]) handTo(i, -0.17, -0.03 + w, (i ? 1 : -1) * 0.04, -0.4, 0, i ? 1 : -1);
    else if (way === 5) {
      // Making a point.
      const g = Math.sin(t * 3.1 + seed) * Math.sin(t * 1.3);
      handTo(1, 0.3 + g * 0.04, 0.2 + Math.sin(t * 4.3 + seed) * 0.05, 0.2 + g * 0.08, -0.3, -1, 0.5);
    }
  };

  const solid = addBody(group, { x0: 0, x1: 0, r: 0.2, top: 1.75, polite: true });
  let posed = '';
  const animate: PersonModel['animate'] = (t, s) => {
    // Out of view they keep the pose they had; the player's own hand holds the leash, so that one always moves.
    if (!isHuman && s.pose === posed && !inView(group)) return;
    posed = s.pose;
    const rawDt = t - lastT;
    const dtA = Number.isFinite(lastT) ? Math.max(0, Math.min(0.1, rawDt)) : 0;
    lastT = t;
    joints.forEach((j, i) => prevRot[i].copy(j.quaternion));
    prevHips.copy(hips.position);
    const gx = group.position.x, gz = group.position.z;
    vMeas = Number.isFinite(px) ? sampleGaitSpeed(vMeas, Math.hypot(gx - px, gz - pz), rawDt) : 0;
    px = gx; pz = gz;
    const v = gaitSpeed(s.speed, vMeas, s.pose) * (solid.pace ?? 1);
    // Setting off and stopping take a step or so.
    vs = dtA > 0 ? vs + (v - vs) * (1 - Math.exp(-dtA * 7)) : v;
    const tt = t + seed * 3.1;
    walkF += dtA * (s.pose === 'swim' ? 2.6 + Math.min(v, 3) * 0.7 : s.pose === 'ride' ? 2.2 + Math.min(v, 6) * 1.2 : 3 + Math.min(v, 4.5) * 2.2);
    const moving = v > 0.15, pull = s.pull ?? 0;
    const way = !moving && s.pose === 'stand' && !s.busy && !s.scared && free() ? Math.floor(own(Math.floor(tt / (9 + own(6.1) * 7)) * 1.7 + 0.37) * 7.99) : 0;
    const now = `${s.pose}${way}`;
    if (now !== lastPose) blendT = 0;
    lastPose = now;
    blendT += dtA;
    // How they take up room (solid.ts): lying along the towel, knees out on a chair, or upright.
    const lying = s.pose === 'lie' || s.pose === 'swim', sitting = s.pose === 'sit' || s.pose === 'fish';
    solid.x0 = lying ? -0.7 : 0; solid.x1 = lying ? 0.7 : sitting ? 0.3 : 0;
    solid.top = lying ? 0.45 : sitting ? 1.25 : 1.75;
    solid.polite = s.pose === 'walk' || s.pose === 'stand' || s.pose === 'phone';
    if (phone) phone.visible = s.pose !== 'swim' && s.pose !== 'lie';
    for (const j of joints) j.rotation.set(0, 0, 0);
    closing[0] = closed[0]; closing[1] = closed[1];
    hips.position.set(0, 0.92, 0);
    torso.position.y = 0.08;
    const breath = Math.sin(tt * 1.7);
    torso.scale.set(1 + breath * 0.008, 1, 1 + breath * 0.005);
    switch (s.pose) {
      case 'swim':
        if (leashed || own(8.3) < 0.3) {
          // Breaststroke, head up: pull, gather, kick, glide.
          const c = (walkF / (Math.PI * 2)) * 0.9 % 1;
          const pullK = smoothStep(0, 0.35, c) * (1 - smoothStep(0.45, 0.7, c)), kick = smoothStep(0.3, 0.55, c) * (1 - smoothStep(0.58, 0.72, c));
          hips.position.y = 0.34 + pullK * 0.05 + Math.sin(t * 2.4) * 0.015;
          hips.rotation.z = -1.22 + pullK * 0.2;
          torso.rotation.z = 0.18 + pullK * 0.15;
          head.rotation.z = 0.85 - pullK * 0.12;
          for (const i of [0, 1]) {
            const o = i ? 1 : -1;
            handTo(i, 0.12 + pullK * 0.18, 0.98 - pullK * 0.62, o * (0.07 + Math.sin(Math.PI * smoothStep(0, 0.7, c)) * 0.3), 0.1, 0.2, o);
            legs[i].rotation.set(-o * (0.06 + kick * 0.55), -o * kick * 0.5, 0.05 + kick * 0.85);
            knees[i].rotation.z = -0.1 - kick * 1.5;
            feet[i].rotation.z = -1 + kick * 0.9;
          }
        } else {
          // Front crawl: long, rolling with each arm, a small quick kick, a breath every other stroke.
          const ph = walkF, roll = Math.sin(ph) * 0.42;
          hips.position.y = 0.6 + Math.sin(t * 1.9 + seed) * 0.015;
          hips.rotation.set(roll * 0.7, 0, -Math.PI / 2 + 0.07);
          torso.rotation.y = roll * 0.45;
          const breathe = Math.pow(Math.max(0, Math.sin(ph * 0.5 + 0.4)), 8);
          head.rotation.set(0, -roll + breathe * 1.15, 0.22);
          for (const i of [0, 1]) {
            const o = i ? 1 : -1, a = Math.PI - (ph + (i ? Math.PI : 0) + 0.45 * Math.sin(ph + (i ? Math.PI : 0)));
            const back = Math.max(0, -Math.sin(a));
            arms[i].rotation.set(-o * (0.12 + back * 0.5), 0, a);
            fores[i].rotation.z = 0.25 + back * 1.35 + Math.max(0, Math.sin(a)) * 0.45;
            const f = Math.sin(ph * 3 + (i ? Math.PI : 0));
            legs[i].rotation.set(-o * 0.03, 0, 0.02 + f * 0.17);
            knees[i].rotation.z = -0.14 - Math.max(0, -f) * 0.25;
            feet[i].rotation.z = -1.05;
          }
        }
        break;
      case 'sit': {
        // Weight on the seat: a soft back, hands in the lap, feet wherever they like.
        const fidget = Math.sin(tt * 0.31) * Math.sin(tt * 0.13 + 1);
        hips.position.set(-0.03, 0.5, 0);
        hips.rotation.set(fidget * 0.02, 0, 0.14);
        torso.rotation.set(-fidget * 0.05, fidget * 0.1, (sitWay === 1 ? 0.06 : -0.16) + breath * 0.012);
        head.rotation.set(fidget * 0.06, 0, look.prop === 'phone' ? -0.32 : 0.02 + Math.sin(tt * 0.23) * 0.06);
        const tap = sitWay === 2 ? Math.max(0, Math.sin(tt * 7)) * bump(((tt * 0.1) % 1) * 2) * 0.22 : 0;
        // Knees together in a skirt.
        if (spec.skirt && sitWay !== 1) { step(0, 0.4, ANKLE, -0.045, 0, 0.06); step(1, 0.46, ANKLE, 0.045, tap, -0.06); }
        else if (sitWay === 0) { step(0, 0.4, ANKLE, -0.12); step(1, 0.45, ANKLE, 0.13); }
        else if (sitWay === 1) { step(0, 0.63, 0.075, -0.015, 0.3, 0.1); step(1, 0.58, 0.115, 0.045, 0.28, -0.05); }
        else { step(0, 0.27, 0.105, -0.1, -0.55); step(1, 0.47, ANKLE, 0.12, tap, 0.2); }
        lay(0, 0.3 + fidget * 0.02, 0.6, -0.12, -0.4, -0.4, -1);
        if (look.prop === 'phone') readPhone(0);
        else if (look.prop === 'coffee') coffee(t, true);
        else lay(1, 0.33, 0.6, 0.12, -0.4, -0.4, 1);
        break;
      }
      case 'ride': {
        // On the saddle, feet turning the pedals, hands on the bar (the places are makeBike's).
        const a = -walkF;
        hips.position.set(0.02, 1.1, Math.sin(a) * 0.012);
        hips.rotation.set(Math.sin(a) * 0.045, 0, -0.18);
        torso.rotation.set(-Math.sin(a) * 0.04, 0, -0.42 + breath * 0.01);
        head.rotation.z = 0.45;
        for (const i of [0, 1]) {
          const c = a + (i ? Math.PI : 0);
          step(i, 0.13 + Math.cos(c) * CRANK, 0.5 + Math.sin(c) * CRANK, (i ? 1 : -1) * 0.105, -0.2 + Math.cos(c) * 0.18, 0.02);
          hold(i, BAR.x, BAR.y, (i ? 1 : -1) * 0.185, 0, 0, i ? -1 : 1, 1, -0.3, -0.8, i ? 0.7 : -0.7);
        }
        if (group.userData.crank) (group.userData.crank as THREE.Object3D).rotation.z = a;
        break;
      }
      case 'scoot': {
        // Kick scooter: knees soft, riding the bumps, hands on the bar.
        const soft = Math.sin(tt * 5.1) * 0.006 + Math.sin(tt * 1.1) * 0.012;
        hips.position.set(0.02, 0.86 + soft, 0);
        hips.rotation.set(Math.sin(tt * 0.9) * 0.03, 0.12, -0.12);
        torso.rotation.set(0, -0.1, -0.16 + soft);
        head.rotation.set(0, 0, 0.2);
        step(0, 0.16, ANKLE, -0.03, 0, 0.05);
        step(1, -0.22, ANKLE + 0.035, 0.04, -0.35, 0.35);
        for (const i of [0, 1]) hold(i, 0.43, 0.89, (i ? 1 : -1) * 0.17, 0, 0, i ? -1 : 1, 1, -0.5, -0.7, i ? 0.8 : -0.8);
        break;
      }
      case 'skate': {
        // Side on to the board, knees bent, arms balancing; `kick` pushes off the ground.
        const c = s.kick ?? 0, lean = Math.sin(t * 1.3), low = 0.77 + Math.sin(t * 2.1) * 0.015;
        const push = Math.sin(Math.PI * Math.min(1, c));
        hips.position.set(mix(-0.02, 0.1, push), low + push * 0.03, lean * 0.03);
        hips.rotation.set(lean * 0.08, mix(-0.95, -0.25, push), -0.16);
        torso.rotation.set(-lean * 0.12, mix(0.35, 0.12, push), -0.2 - push * 0.12);
        head.rotation.set(0, mix(0.55, 0.12, push), 0.22);
        const side = new THREE.Vector3(0.6, 0, 0.8);
        step(0, 0.25, ANKLE, 0, 0, -0.5, side);
        step(1, mix(-0.27, 0.3 - c * 0.85, push), mix(ANKLE, ANKLE - 0.1, push), mix(0.02, 0.2, push), mix(0, -0.35, push), mix(0.9, 0.1, push), side);
        for (const i of [0, 1]) {
          const o = i ? 1 : -1;
          arms[i].rotation.set(-o * (0.62 + lean * o * 0.16 - push * 0.25), 0, 0.12 + (i ? -push : push) * 0.6);
          fores[i].rotation.z = 0.45;
        }
        break;
      }
      case 'glide': {
        // On skates: one leg carries, the other pushes out to the side and comes back behind it.
        const k = Math.min(1, vs / 1.2), fast = Math.min(1, vs / 4), lift = SKATE_LIFT;
        cycle = (cycle + dtA * mix(0.45, 0.72, fast) * cadence * (vs > 0.05 ? 1 : 0)) % 1;
        const carry = Math.sin(cycle * Math.PI * 2), turn = Math.cos(cycle * Math.PI * 2);
        hips.position.set(-0.05 * fast, mix(0.9, 0.79, k) + lift + Math.abs(carry) * 0.02 * k, -carry * 0.085 * k);
        hips.rotation.set(-carry * 0.07 * k, turn * 0.1 * k, -0.1 - 0.14 * fast);
        torso.rotation.set(carry * 0.05 * k, -turn * 0.16 * k, -0.06 - 0.26 * fast + breath * 0.01);
        head.rotation.set(0, turn * 0.05 * k, 0.1 + 0.36 * fast);
        for (const i of [0, 1]) {
          // 0 to 0.5: rolling, then pushing away; 0.5 to 1: off the ground, back under the body.
          const side = i ? 1 : -1, c = (cycle + (i ? 0.5 : 0)) % 1, push = smoothStep(0.2, 0.52, c) * (1 - smoothStep(0.55, 0.92, c)), up = c > 0.52 ? Math.sin(Math.PI * (c - 0.52) / 0.48) : 0;
          step(i, mix(i ? 0.09 : -0.05, 0.07 - push * 0.3 - up * 0.16, k), ANKLE + lift + up * 0.09 * k, side * mix(0.1, 0.035 + push * 0.34, k), -up * 0.3 * k, 0.12 + push * 0.5 * k);
        }
        for (const i of [0, 1]) {
          const side = i ? 1 : -1, w = carry * side * k;
          arms[i].rotation.set(-side * (0.3 + 0.16 * Math.abs(w)), side * 0.25 * fast, 0.14 + w * (0.35 + 0.55 * fast));
          fores[i].rotation.z = 0.45 + 0.4 * fast + Math.max(0, w) * 0.35;
        }
        keepHands(s.reach);
        break;
      }
      case 'lie':
        lieDown(tt);
        break;
      case 'fish': {
        // Both hands on the rod, now and then a turn of the reel or a tug.
        const tug = bump(((tt * 0.11) % 1) * 3);
        settle(tt, 1);
        torso.rotation.z += 0.06 * tug - 0.03;
        const up = 0.5 + tug * 0.12, cx = Math.cos(up), cy = Math.sin(up);
        hold(1, 0.2 + figure.belly, 0.99, 0.07, cx, cy, -0.05, 1, -0.4, -0.8, 1);
        hold(0, 0.2 + figure.belly + cx * 0.24, 0.99 + cy * 0.24, 0.058, cx, cy, -0.05, 1, -0.2, -1, -0.7);
        if (tackle && line) {
          tackle.position.set(0.2 + figure.belly, 0.99, 0.07);
          tackle.rotation.set(0, 0.05, up);
          line.position.set(2.9, -0.185, 0).applyQuaternion(tackle.quaternion).add(tackle.position);
        }
        head.rotation.z = 0.04;
        break;
      }
      case 'whirl': {
        // Swung round a pole on a short leash.
        const st = strideAt(2.4), c = (walkF * 1.6) / (Math.PI * 2);
        hips.position.y = hipAt(c, st) + 0.02;
        hips.rotation.set(0.12, 0, -0.05);
        torso.rotation.set(0.22, 0.15, 0);
        head.rotation.z = 0.12;
        for (const i of [0, 1]) { const f = footAt(c + i * 0.5, st); step(i, f.x, f.y, (i ? 1 : -1) * 0.1, f.pitch); }
        arms[0].rotation.set(0.9, 0, 1.4);
        arms[1].rotation.set(-1.2 + Math.sin(walkF) * 0.2, 0, 0.6);
        lf.rotation.z = 0.15; rf.rotation.z = 0.5;
        break;
      }
      case 'yank': {
        // Leash correction: feet planted (the back foot takes one step), leaning back away
        // from the dog, the leash arm snapping from reaching out to bent at the hip. No walk
        // cycle, since the body is moving backward. It eases out toward the standing pose.
        if (!(t - yankSeen < 0.25)) yankT0 = t;
        yankSeen = t;
        const y = t - yankT0, snap = 1 - (1 - Math.min(1, y / 0.15)) ** 2, stepK = Math.min(1, y / 0.25);
        const back = Math.max(0, Math.min(1, (y - 0.32) / 0.18)), hold = 1 - back * back * (3 - 2 * back);
        hips.position.set(-0.05 * hold, 0.92 - 0.075 * hold, 0);
        hips.rotation.z = 0.1 * hold;
        torso.rotation.z = 0.32 * hold;
        head.rotation.z = -0.2 * hold;
        step(0, 0.24 * stepK * hold, ANKLE, -0.11, 0.12 * hold);
        step(1, -0.26 * stepK * hold, ANKLE + Math.sin(Math.PI * stepK) * 0.09, 0.12, -0.1 * hold, 0.3);
        arms[0].rotation.z = mix(mix(1.3, -0.3, snap), 0.6, back);
        lf.rotation.z = mix(mix(0.1, 1.6, snap), 0.6, back);
        if (look.prop === 'phone') readPhone(0);
        else { arms[1].rotation.set(-0.35 * hold, 0, -0.4 * hold); rf.rotation.z = 0.25 + 0.4 * hold; }
        break;
      }
      case 'fall': {
        // Onto the front, then up over the hands and one knee; each part mixes the same three poses.
        const { stand: S, down: D, kneel: K, rising, phone: gone } = fallMix(s.fallT ?? 0);
        const of = (st: number, dn: number, kn: number) => st * S + dn * D + kn * K;
        hips.position.set(of(0, -0.1, -0.08), of(STAND, 0.14, 0.52), 0);
        hips.rotation.set(0, 0, of(-0.05, -1.52, -0.95));
        torso.rotation.set(0, 0, of(-0.08, 0.1, 0.05));
        head.rotation.set(0, Math.sin(tt * 3) * 0.12 * D, of(-0.1, 0.55, 0.35));
        step(0, of(0.05, -0.93, 0.14), of(ANKLE, 0.1, ANKLE), of(-0.11, -0.2, -0.13), of(0, -1.35, 0), 0.12);
        step(1, of(-0.06, -0.9, -0.48), of(ANKLE, 0.1, 0.11), of(0.11, 0.17, 0.12), of(0, -1.35, -1.2), 0.12);
        // The arms fly out ahead on the way down.
        const fling = rising ? 0 : Math.sin(Math.min(1, D) * Math.PI) * 0.35;
        handAt(0, of(0.22, 0.78, 0.44), of(1.0, 0.05, 0.05) + fling, of(-0.24, -0.32, -0.2), -0.2, rising ? 0.6 : -0.4, -0.8);
        handAt(1, of(0.24, 0.92, 0.5), of(1.1, 0.05, 0.05) + fling, of(0.2, 0.26, 0.18), -0.2, rising ? 0.6 : -0.4, 0.8);
        phoneAt.on = gone;
        break;
      }
      case 'stumble':
        hips.position.y = 0.86;
        hips.rotation.z = -0.12;
        for (const i of [0, 1]) {
          const c = Math.sin(t * 15 + i * Math.PI), up = Math.max(0, Math.cos(t * 15 + i * Math.PI));
          step(i, c * 0.3 + 0.08, ANKLE + up * 0.12, (i ? 1 : -1) * 0.12, -up * 0.5, 0.25);
        }
        torso.rotation.set(Math.sin(t * 7) * 0.12, Math.sin(t * 9) * 0.15, -0.25 + Math.sin(t * 9) * 0.15);
        arms[0].rotation.set(0.9 + Math.sin(t * 14) * 0.4, 0, 0.7 + Math.sin(t * 12) * 0.7);
        arms[1].rotation.set(-0.9 + Math.cos(t * 13) * 0.4, 0, 0.7 + Math.cos(t * 11) * 0.7);
        lf.rotation.z = rf.rotation.z = 0.5;
        break;
      default: {
        // Walking, running or standing; how much of each follows the speed.
        const sp = vs / (look.height ?? 1), st = strideAt(sp), k = st.k, run = st.run;
        cycle = (cycle + dtA * st.hz * (sp > 0.03 ? cadence : 0)) % 1;
        const c = cycle, tau = Math.PI * 2, mid = Math.cos(tau * (c - 0.3)), lead = Math.cos(tau * c);
        settle(tt, 1 - k);
        const still = 1 - k;
        hips.position.y += (hipAt(c, st) + 0.02 - pull * 0.05 - (STAND + 0.02)) * (k > 0 ? 1 : 0) + (STAND + 0.02 - hips.position.y) * k;
        // The hips swing over the standing foot, drop on the free side and turn with the leading leg.
        hips.position.z = hips.position.z * still - mid * 0.02 * sway * k * (1 - run * 0.5);
        hips.rotation.x += mid * 0.055 * sway * k;
        hips.rotation.y = -lead * mix(0.11, 0.16, run) * k;
        hips.rotation.z = -run * 0.1 * (1 - pull) + pull * 0.12;
        // The chest turns against them, and the head stays with where it is going.
        const twist = lead * mix(0.2, 0.32, run) * k;
        torso.rotation.set(torso.rotation.x * still - mid * 0.06 * sway * k, twist, torso.rotation.z + stoop - run * 0.1 * (1 - pull) + pull * 0.3 + Math.cos(tau * 2 * c + 0.5) * 0.018 * k - (s.scared ? 0.14 : 0));
        head.rotation.set(-hips.rotation.x - torso.rotation.x * 0.8, 0, head.rotation.z - (torso.rotation.z + hips.rotation.z) * 0.7);
        for (const i of [0, 1]) {
          const side = i ? 1 : -1, f = footAt(c + i * 0.5, st), r = standing[i];
          step(i, mix(r.x, f.x + pull * 0.08, k), mix(r.y, f.y, k), mix(r.z, side * mix(0.066, 0.045, run), k), mix(r.pitch, f.pitch, k), mix(turnout + 0.06, turnout * 0.7, k));
        }
        // Arms hang and swing against the legs, a little behind them; elbows close when running.
        const wide = 0.09 + own(1.9) * 0.05 + Math.max(0, figure.girth) * 0.07;
        const swingOf = (i: number, late: number) => (i ? 1 : -1) * Math.cos(tau * c - 0.35 - late) * mix(0.36, 0.75, run) * armAmp * k;
        const hang = (i: number) => {
          const w = swingOf(i, 0), late = swingOf(i, 0.45);
          arms[i].rotation.set((i ? -1 : 1) * (wide + run * 0.08), (i ? 1 : -1) * run * 0.25, w + mix(0.04, -0.12, run) + breath * 0.01 - (i ? pull * 0.5 : 0) + (s.scared ? 0.35 : 0));
          fores[i].rotation.z = mix(0.2 + Math.max(0, late) * 0.55, 1.5 + late * 0.45, run) + (s.scared ? 0.4 : 0) + pull * 0.5;
        };
        armLag += ((leashed ? swingOf(0, 0) : 0) - armLag) * Math.min(1, dtA * 10);
        if (leashed) {
          // The leash arm hangs relaxed by the hip when slack and reaches toward the dog when pulled.
          arms[0].rotation.set(0.08, 0, 0.08 + armLag * 0.25 * (1 - pull) + pull * 1.05 + (s.scared ? 0.25 : 0));
          lf.rotation.z = 0.48 * (1 - pull) + 0.12 + armLag * 0.14;
          wrists[0].rotation.set(0, 0.18 * (1 - pull), -0.18 * (1 - pull));
        } else hang(0);
        if (s.pose === 'selfie') {
          arms[1].rotation.set(0.15, 0.2, 1.35 + Math.sin(tt * 1.4) * 0.02);
          rf.rotation.z = 0.55;
          head.rotation.set(0.12 + Math.sin(tt * 0.8) * 0.05, 0, 0.08);
        } else if (look.prop === 'phone' && !s.scared) {
          const bob = Math.sin(tau * 2 * c) * 0.03 * k;
          readPhone(bob * 0.3 + Math.sin(tt * 0.6) * 0.006);
          head.rotation.z = (s.pose === 'phone' ? -0.42 : -0.25) + Math.sin(tt * 0.27) * 0.06;
        } else if (look.prop === 'coffee' && run < 0.5 && !s.scared) {
          coffee(t, false);
        } else hang(1);
        if (way) rest(way, t);
        keepHands(s.reach);
      }
    }
    // Cheering: both arms thrown up and two little hops (seated people just raise their arms).
    if (cheerT > 0 && dtA > 0) {
      cheerT = Math.max(0, cheerT - dtA);
      const k = Math.min(1, (CHEER_TIME - cheerT) * 6) * Math.min(1, cheerT * 4);
      const ph = (CHEER_TIME - cheerT) / CHEER_TIME;
      arms.forEach((a, i) => {
        a.quaternion.slerp(q.setFromEuler(e.set((i === 0 ? -1 : 1) * 0.35, 0, 2.75 + Math.sin(ph * Math.PI * 6 + i) * 0.16, 'XYZ')), k);
        fores[i].rotation.z += (0.3 + Math.sin(ph * Math.PI * 6 + i + 1) * 0.15 - fores[i].rotation.z) * k;
      });
      if (isLocoPose(s.pose) && !moving) {
        // Knees bend before each hop and on landing.
        const hop = Math.sin(ph * Math.PI * 4) * 0.1 * k;
        hips.position.y += hop;
        for (const i of [0, 1]) step(i, 0, ANKLE + Math.max(0, hop) * 0.8, (i ? 1 : -1) * 0.11, -Math.max(0, hop) * 5);
      }
    }
    // Head: an explicit look wins; otherwise glance at Millie when she is close, and now and
    // then look around while standing.
    let yaw = 0;
    if (s.look !== undefined) yaw = s.look;
    else {
      const m = group.matrixWorld.elements;
      const dx = attention.x - m[12], dz = attention.z - m[14];
      const d = Math.hypot(dx, dz);
      if (attention.on && GLANCE_POSES.has(s.pose) && d > 0.6 && d < 5.5) {
        yaw = Math.max(-1.0, Math.min(1.0, wrapAngle(Math.atan2(-dz, dx) - Math.atan2(-m[2], m[0]))));
      } else if (!moving && GLANCE_POSES.has(s.pose)) {
        const ph = tt % 7;
        if (ph < 2.4) yaw = Math.sin((ph / 2.4) * Math.PI) * 0.55 * lookSide * (Math.floor(tt / 7) % 2 ? 1 : -0.7);
      }
    }
    headYaw += (yaw - headYaw) * (dtA > 0 ? Math.min(1, dtA * 4) : 1);
    if (GLANCE_POSES.has(s.pose) || s.look !== undefined || s.pose === 'phone') {
      const y = s.look !== undefined ? s.look : headYaw;
      // The shoulders follow a long look a little.
      if (s.pose !== 'walk') torso.rotation.y += y * 0.18;
      head.rotation.y = y - hips.rotation.y - torso.rotation.y + (s.pose === 'walk' ? 0 : y * 0.18);
      head.rotation.x += y * 0.06;
    }
    // The face: eyes lead the head, people brighten near Millie, and trouble shows.
    {
      const m = group.matrixWorld.elements, d = attention.on && !isHuman ? Math.hypot(attention.x - m[12], attention.z - m[14]) : 99;
      const screen = s.pose === 'phone' || (s.pose === 'selfie' ? false : isHuman && s.pose === 'walk' && !!phone);
      const trouble = s.pose === 'yank' || s.pose === 'stumble' || s.pose === 'fall' || s.pose === 'whirl' || !!s.scared;
      if (talkT > 0) talkT -= dtA;
      face.step({
        dt: dtA, t: tt, yaw: screen ? 0 : yaw - headYaw, pitch: screen ? -0.75 : d < 4 ? -0.35 : 0,
        smile: trouble ? -0.4 : cheerT > 0 || s.pose === 'selfie' ? 1 : d < 4.5 ? 0.75 : own(12.7) * 0.4 - 0.05,
        surprise: trouble ? 1 : 0, talking: talkT > 0 || (way === 5 && Math.sin(tt * 0.9) > -0.3), asleep: s.pose === 'lie' && lieWay !== 2 && lieWay !== 3 && own(13.1) < 0.7,
      });
      face.write(mood, gaze);
    }
    // Hair follows late.
    if (ponytail) {
      const c = cycle * Math.PI * 2, st = s.pose === 'ride' || s.pose === 'swim' ? 0 : Math.min(1, vs);
      ponytail.rotation.set(Math.sin(c - 0.9) * 0.3 * st, 0, (Math.sin(c * 2 - 1.2) * 0.12 - 0.1 * Math.min(1, vs / 3)) * st + Math.sin(tt * 1.1) * 0.015);
    }
    // Blend from the last frame's pose for a moment after a pose change.
    if (blendT < 0.6 && dtA > 0) {
      const k = 1 - Math.exp(-dtA * (s.pose === 'yank' || s.pose === 'stumble' || s.pose === 'fall' ? 22 : 9));
      joints.forEach((j, i) => { q.copy(j.quaternion); j.quaternion.copy(prevRot[i]).slerp(q, k); });
      target.copy(hips.position);
      hips.position.copy(prevHips).lerp(target, k);
    }
    // Fingers close and open in a moment; the shader reads it off the mood bone.
    for (const i of [0, 1]) { fist[i] += (closing[i] - fist[i]) * (dtA > 0 ? 1 - Math.exp(-dtA * 12) : 1); mood.scale.setComponent(i, 1 + fist[i]); }
    for (const i of [0, 1]) hanging[i]?.quaternion.copy(q.copy(hips.quaternion).multiply(torso.quaternion).multiply(arms[i].quaternion).multiply(fores[i].quaternion).multiply(wrists[i].quaternion).invert());
    // In a fall the phone skids out of the hand and lies face up ahead until they grab it.
    if (phone && (phoneAt.on > 0 || phoneAt.out)) {
      phone.position.copy(phoneAt.pos); phone.quaternion.copy(phoneAt.rot);
      const k = s.pose === 'fall' ? phoneAt.on : 0;
      if (k > 0) {
        propHand.updateWorldMatrix(true, false);
        phoneAt.at.copy(propHand.matrixWorld).invert().multiply(group.matrixWorld);
        target.set(1.18, 0.02, 0.34).applyMatrix4(phoneAt.at);
        q.setFromRotationMatrix(phoneAt.at).multiply(qFoot.setFromEuler(e.set(-Math.PI / 2, 0, 0.7, 'YXZ')));
        phone.position.lerp(target, k); phone.quaternion.slerp(q, k);
      }
      phoneAt.out = k > 0;
      phoneAt.on = 0;
    }
  };

  // Where each foot rests while standing, for `settle` to change.
  const standing = [{ x: 0, y: ANKLE, z: -0.1, pitch: 0 }, { x: 0, y: ANKLE, z: 0.1, pitch: 0 }];
  /** Standing about: weight on one leg, the other loose, changing over now and then. */
  function settle(tt: number, k: number) {
    const w = Math.tanh(2.6 * (Math.sin(tt * 0.31) + 0.35 * Math.sin(tt * 0.83 + seed))), a = Math.abs(w), loose = w > 0 ? 0 : 1;
    const drift = Math.sin(tt * 0.9) * 0.006;
    hips.position.set(drift - 0.01 * a, STAND + 0.02 - 0.012 * a, w * 0.05 * k);
    hips.rotation.set(-w * 0.075 * k, w * 0.05 * k, 0);
    torso.rotation.set(w * 0.1 * k, -w * 0.05 * k, Math.sin(tt * 1.7) * 0.012 * k - drift);
    head.rotation.set(-w * 0.04 * k, 0, 0.02 * k);
    for (const i of [0, 1]) {
      const r = standing[i], f = i === loose ? a : 0, side = i ? 1 : -1;
      r.x = 0.01 + 0.11 * f; r.z = side * (0.1 + 0.045 * f); r.y = ANKLE; r.pitch = 0;
    }
    if (k === 1) for (const i of [0, 1]) step(i, standing[i].x, standing[i].y, standing[i].z, 0, turnout + 0.06);
  }

  /** On the sand: on the back with a knee up, dozing flat, reading on the elbows, or sitting back on the hands. */
  function lieDown(tt: number) {
    const breath = Math.sin(tt * 1.3), up = new THREE.Vector3(0, 1, 0);
    if (lieWay === 2) {
      hips.position.set(0, 0.125, 0);
      hips.rotation.z = -Math.PI / 2 - 0.05;
      torso.rotation.z = 0.62 + breath * 0.01;
      head.rotation.set(0, Math.sin(tt * 0.4) * 0.12, 0.42 + Math.sin(tt * 0.23) * 0.1);
      for (const i of [0, 1]) {
        // Heels in the air, swinging.
        const f = Math.sin(tt * 1.25 + i * 2.4);
        legs[i].rotation.set((i ? -1 : 1) * 0.07, 0, 0.05);
        knees[i].rotation.z = -1.35 - f * 0.4 * (0.6 + 0.4 * Math.sin(tt * 0.21));
        feet[i].rotation.z = -0.7;
        handAt(i, 0.83, 0.05, (i ? 1 : -1) * 0.07, 0, -1, i ? 0.35 : -0.35);
      }
      return;
    }
    if (lieWay === 3) {
      hips.position.set(-0.05, 0.13, 0);
      hips.rotation.z = 0.28;
      torso.rotation.z = 0.24 + breath * 0.012;
      head.rotation.set(0, Math.sin(tt * 0.27) * 0.35, -0.3);
      step(0, 0.73, 0.075, -0.13, 0.95, 0.3, up);
      step(1, 0.42, ANKLE, 0.12, 0, 0.12, up);
      for (const i of [0, 1]) handAt(i, -0.44, 0.075, (i ? 1 : -1) * 0.25, -0.6, 0, i ? 0.6 : -0.6);
      return;
    }
    // On the back, head the same way as when lying on the front.
    hips.position.set(0, 0.125, 0);
    hips.quaternion.setFromEuler(e.set(0, Math.PI, Math.PI / 2, 'YXZ'));
    torso.rotation.z = -0.04;
    head.rotation.set(0, Math.sin(tt * 0.17) * 0.3, lieWay ? 0.05 : -0.22);
    const flop = Math.sin(tt * 0.4) * 0.05;
    // Straight legs roll outward at the feet.
    const toes = (i: number) => new THREE.Quaternion().copy(hips.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (i ? -1 : 1) * (0.5 + flop), -0.35)));
    const knee = Math.max(0, Math.min(1, Math.sin(tt * 0.09) * 3 + 0.6));
    if (lieWay === 0) step(0, mix(-0.83, -0.45, knee), mix(0.07, ANKLE, knee), -0.12, 0, 0.1, up, knee > 0.5 ? undefined : toes(0));
    else step(0, -0.83, 0.07, -0.16, 0, 0, up, toes(0));
    if (lieWay === 0 && knee > 0.5) feet[0].quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0)));
    step(1, -0.83, 0.07, 0.15, 0, 0, up, toes(1));
    for (const i of [0, 1]) {
      const o = i ? 1 : -1;
      if (lieWay === 0) handTo(i, -0.07, 0.83, o * 0.07, -0.25, 0.4, o);
      else if (i === 0) handTo(i, 0.12, 0.16 + breath * 0.008, 0.02, -0.2, 0, o);
      else handTo(i, -0.06, 0.02, o * 0.36, -0.2, 0, o);
    }
  }

  trackPersonShadows(group);
  const model: PersonModel = {
    group, hips, torso, head, legs, arms, palms, closed, phone, phoneScreen, ponytail, animate,
    hang: hang1,
    take: (i, h) => { hold(i, h.x, h.y, h.z, h.thumb.x, h.thumb.y, h.thumb.z, h.close); fist[i] = h.close; mood.scale.setComponent(i, 1 + h.close); },
    cheer: () => { cheerT = CHEER_TIME; },
    talk: (seconds) => { talkT = Math.max(talkT, seconds); },
    still: () => vMeas < 0.3,
  };
  PEOPLE.push(model);
  return model;
}

// ---- Bikes, scooters, sweeper, train -----------------------------------------------
export type BikeStyle = 'city' | 'shared' | 'road' | 'scooter' | 'courier';
export function makeBike(style: BikeStyle, rider: PersonModel) {
  const group = new THREE.Group();
  addBody(group, { x0: -0.55, x1: 0.55, r: 0.24, top: 1.6 });
  const tyre = M(0x1b1b1f, 0.7);
  const frameCol = style === 'shared' ? 0xd8322b : style === 'road' ? 0xe5487a : style === 'courier' ? 0x2a2f3d : style === 'scooter' ? 0x2a2f3d : 0x3d73c7;
  const frame = M(frameCol, 0.45, 0.3);
  const wheels: THREE.Object3D[] = [];
  if (style === 'scooter') {
    for (const x of [-0.42, 0.42]) {
      const w = new THREE.Mesh(G('scw', () => new THREE.TorusGeometry(0.11, 0.035, 6, 14)), tyre);
      w.position.set(x, 0.12, 0);
      w.userData.dynamic = true;
      group.add(w);
      wheels.push(w);
    }
    const deck = box(0.75, 0.05, 0.16, frame);
    deck.position.y = 0.14;
    group.add(deck);
    group.add(rod(V(0.42, 0.14, 0), V(0.38, 1.05, 0), 0.025, frame));
    group.add(rod(V(0.38, 1.05, -0.22), V(0.38, 1.05, 0.22), 0.02, frame));
    rider.group.position.set(-0.05, 0.16, 0);
    rider.animate(0, { speed: 0, pose: 'scoot' });
  } else {
    for (const x of [-0.52, 0.52]) {
      const w = new THREE.Mesh(G('bw', () => new THREE.TorusGeometry(0.33, 0.03, 6, 20)), tyre);
      w.position.set(x, 0.34, 0);
      w.userData.dynamic = true;
      group.add(w);
      const hub = cyl(0.04, 0.04, 0.06, M(0x9aa0a8, 0.3, 0.8));
      hub.rotation.x = Math.PI / 2;
      w.add(hub);
      wheels.push(w);
    }
    const bb = V(0, 0.34, 0), seat = V(-0.18, 0.92, 0), head = V(0.42, 0.98, 0);
    group.add(rod(V(-0.52, 0.34, 0), bb, 0.022, frame));
    group.add(rod(bb, seat, 0.025, frame));
    group.add(rod(bb, head, 0.026, frame));
    // The shared bikes (AmbiGos, props.ts): one low tube to step through and a shell on the back wheel.
    if (style === 'shared') {
      group.add(rod(bb.clone().setY(0.42), V(0.4, 0.8, 0), 0.042, frame));
      const shell = new THREE.Mesh(G('sbshell', () => new THREE.CylinderGeometry(0.385, 0.385, 0.13, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2)), M(0x2b2f86, 0.5, 0.1));
      shell.position.set(-0.52, 0.34, 0);
      group.add(shell);
    } else group.add(rod(seat.clone().setY(0.84), head.clone().setY(0.9), 0.024, frame));
    group.add(rod(V(-0.52, 0.34, 0), seat.clone().setY(0.84), 0.018, frame));
    group.add(rod(head, V(0.52, 0.34, 0), 0.02, frame));
    group.add(rod(V(0.42, 1.05, -0.24), V(0.42, 1.05, 0.24), 0.018, M(0x2a2f3d, 0.5)));
    const saddle = capsule(0.04, 0.12, M(0x1b1b1f, 0.6));
    saddle.rotation.z = Math.PI / 2;
    saddle.position.copy(seat).add(V(0, 0.03, 0));
    group.add(saddle);
    if (style === 'shared' || style === 'city') {
      const basket = box(0.26, 0.18, 0.3, M(style === 'shared' ? 0x2b2f86 : 0x6b5a48, 0.7));
      basket.position.set(0.62, 0.9, 0);
      group.add(basket);
    }
    if (style === 'courier') {
      // A delivery backpack, strapped to the back (it leans with the rider).
      const crate = box(0.36, 0.42, 0.4, M(0x1fc9b7, 0.7));
      crate.position.set(-0.31, 0.3, 0);
      rider.torso.add(crate);
      const lid = box(0.38, 0.03, 0.42, M(0x168f83, 0.7));
      lid.position.set(-0.31, 0.52, 0);
      rider.torso.add(lid);
    }
    rider.group.position.set(-0.22, -0.08, 0);
    const crank = new THREE.Group();
    crank.position.copy(bb);
    for (const i of [0, 1]) {
      const o = i ? 1 : -1, z = o * 0.07;
      crank.add(rod(V(0, 0, z), V(-o * CRANK, 0, z), 0.012, frame));
      const pedal = box(0.09, 0.02, 0.09, tyre);
      pedal.position.set(-o * CRANK, 0, o * 0.115);
      crank.add(pedal);
    }
    const ring = cyl(0.085, 0.085, 0.012, frame, 18);
    ring.rotation.x = Math.PI / 2;
    ring.position.z = 0.05;
    crank.add(ring);
    collapseRig(crank);
    crank.userData.dynamic = true;
    group.add(crank);
    rider.group.userData.crank = crank;
  }
  // Helmet for most riders.
  const helmetCols = [0xeb4c38, 0xfad642, 0x428fdb];
  if (style !== 'shared') {
    // A shell over the crown, tipped back off the brow.
    const helmet = new THREE.Mesh(
      G('helmet', () => new THREE.SphereGeometry(0.118, 18, 9, 0, Math.PI * 2, 0, 1.62)),
      M(helmetCols[Math.floor(Math.random() * 3)], 0.4),
    );
    helmet.scale.set(1.2, 1.02, 1.03);
    helmet.position.set(-0.014, 0.132, 0);
    helmet.rotation.z = 0.13;
    rider.head.add(helmet);
  }
  group.add(rider.group);
  const light = sphere(0.04, new THREE.MeshStandardMaterial({ color: 0xfffbe6, emissive: 0xfffbe6, emissiveIntensity: 0.2 }));
  // On the front of the bars, or of the basket.
  if (style === 'shared' || style === 'city') light.position.set(0.77, 0.92, 0);
  else light.position.set(style === 'scooter' ? 0.42 : 0.48, 0.97, 0);
  group.add(light);
  shadowed(group);
  return { group, wheels, rider, light: light.material as THREE.MeshStandardMaterial };
}

/** La Neteja: a small municipal street sweeper with spinning brushes. */
export function makeSweeper() {
  const group = new THREE.Group();
  const white = M(0xf2f2ee, 0.5), green = M(0x2f8a4f, 0.6), dark = M(0x2a2f3d, 0.6);
  const bodyMesh = box(2.4, 1.3, 1.3, white);
  bodyMesh.position.set(-0.3, 1.05, 0);
  group.add(bodyMesh);
  const cab = box(1.1, 1.2, 1.25, white);
  cab.position.set(1.3, 1.45, 0);
  group.add(cab);
  const glass = box(0.06, 0.7, 1.1, M(0x38475a, 0.15, 0.4));
  glass.position.set(1.86, 1.65, 0);
  group.add(glass);
  const stripe = box(3.5, 0.18, 1.32, green);
  stripe.position.set(0.25, 0.75, 0);
  group.add(stripe);
  const beacon = sphere(0.1, new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xffa000, emissiveIntensity: 1 }));
  beacon.position.set(1.3, 2.12, 0);
  group.add(beacon);
  const wheels: THREE.Mesh[] = [];
  for (const [x, z] of [[-1.1, -0.62], [-1.1, 0.62], [1.2, -0.62], [1.2, 0.62]]) {
    const w = cyl(0.32, 0.32, 0.22, dark, 14);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.32, z);
    group.add(w);
    wheels.push(w);
  }
  const brushes: THREE.Mesh[] = [];
  for (const z of [-0.7, 0.7]) {
    const b = cyl(0.35, 0.35, 0.08, M(0x3a7bd5, 0.9), 16);
    b.position.set(2.0, 0.1, z);
    b.userData.dynamic = true;
    group.add(b);
    brushes.push(b);
  }
  shadowed(group);
  return { group, wheels, brushes, beacon: beacon.material as THREE.MeshStandardMaterial };
}

// ---- Street furniture -------------------------------------------------------------
const iron = () => M(0x2a2f3d, 0.5, 0.5);

/** Barcelona-style fanal: column with four arms and lanterns (main.gd lamppost). */
export function makeFanal() {
  const g = new THREE.Group();
  const base = cyl(0.22, 0.26, 0.5, M(0x3d3d45, 0.6, 0.4), 10);
  base.position.y = 0.25;
  g.add(base);
  const col = cyl(0.09, 0.12, 4.2, M(0x4c4c54, 0.5, 0.5), 10);
  col.position.y = 2.6;
  g.add(col);
  const bulbs: THREE.Mesh[] = [];
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xdbe0e6, emissive: 0xffd88a, emissiveIntensity: 0.05, roughness: 0.2 });
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const arm = rod(V(0, 4.55, 0), V(Math.cos(a) * 0.55, 4.75, Math.sin(a) * 0.55), 0.03, M(0x4c4c54, 0.5, 0.5));
    g.add(arm);
    const lantern = cyl(0.13, 0.09, 0.32, glassMat, 8);
    lantern.position.set(Math.cos(a) * 0.62, 4.62, Math.sin(a) * 0.62);
    g.add(lantern);
    bulbs.push(lantern);
    const cap = cyl(0.02, 0.16, 0.1, M(0x4c4c54, 0.5, 0.5), 8);
    cap.position.set(Math.cos(a) * 0.62, 4.83, Math.sin(a) * 0.62);
    g.add(cap);
  }
  const finial = sphere(0.08, M(0x4c4c54, 0.5, 0.5));
  finial.position.y = 4.9;
  g.add(finial);
  shadowed(g);
  return { group: g, glass: glassMat, lightY: 4.6, radius: 0.12 };
}

/** Seafront lamp: tall slim pole with a single curved head. */
export function makeSeaLamp() {
  const g = new THREE.Group();
  const pole = cyl(0.07, 0.11, 6.5, M(0xd9dde2, 0.4, 0.6), 10);
  pole.position.y = 3.25;
  g.add(pole);
  const arm = rod(V(0, 6.4, 0), V(0.9, 6.7, 0), 0.05, M(0xd9dde2, 0.4, 0.6));
  g.add(arm);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, emissive: 0xfff0c8, emissiveIntensity: 0.05, roughness: 0.2 });
  const head = cyl(0.32, 0.18, 0.18, glassMat, 12);
  head.position.set(1.0, 6.62, 0);
  g.add(head);
  shadowed(g);
  return { group: g, glass: glassMat, lightY: 6.5, radius: 0.1 };
}

export function makePalm(seed: number, height = 9) {
  const r = rng(seed);
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ map: palmTrunkTexture(), roughness: 0.95 });
  trunkMat.map!.repeat.set(1, height * 1.4);
  const segs = 7;
  const lean = (r() - 0.5) * 0.18;
  let prev = V(0, 0, 0);
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const p = V(Math.sin(t * 1.4) * lean * height, t * height, Math.cos(t * 1.1) * lean * height * 0.4);
    const s = rod(prev, p, 0.24 - t * 0.07, trunkMat, 9);
    g.add(s);
    prev = p;
  }
  const crown = new THREE.Group();
  crown.position.copy(prev);
  g.add(crown);
  // A Washingtonia-like head: long fronds plus a skirt of a few drooping old ones.
  crown.add(new THREE.Mesh(frondGeometry(rng(seed * 7 + 3), 16, 3.4, 1.5, 1.2), foliageMaterial('frond')));
  const boss = sphere(0.32, M(0x6b5a3a, 0.95), 10, 8);
  boss.scale.y = 0.8;
  boss.position.y = -0.15;
  crown.add(boss);
  shadowed(g);
  return { group: g, crown, radius: 0.26 };
}

let planeBark: THREE.MeshStandardMaterial | null = null;
/**
  London plane (Platanus x hispanica), the street tree of Catalan towns: a
  mottled trunk forking at about three meters into limbs that splay up and out,
  under a broad canopy of leaf-cluster cards (foliage.ts).
*/
export function makePlaneTree(seed: number) {
  const r = rng(seed);
  const g = new THREE.Group();
  // One bark material for every plane tree: painting the texture is the slow part.
  const bark = planeBark ??= (() => {
    const b = barkTextures();
    return new THREE.MeshStandardMaterial({
      map: b.map, normalMap: b.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.92,
    });
  })();
  const forkY = 2.7 + r() * 0.7;
  const lean = V((r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25);
  const fork = V(lean.x, forkY, lean.z);
  g.add(rod(V(0, -0.05, 0), V(lean.x * 0.4, forkY * 0.5, lean.z * 0.4), 0.25, bark, 10));
  g.add(rod(V(lean.x * 0.4, forkY * 0.5, lean.z * 0.4), fork, 0.21, bark, 10));
  const crownC = V(lean.x * 1.5, forkY + 3.1 + r() * 0.5, lean.z * 1.5);
  const radii = V(3.1 + r() * 0.6, 2.3 + r() * 0.4, 3.1 + r() * 0.6);
  const twigEnds: THREE.Vector3[] = [];
  const limbs = 3 + Math.floor(r() * 2);
  const a0 = r() * Math.PI * 2;
  for (let k = 0; k < limbs; k++) {
    const a = a0 + (k / limbs) * Math.PI * 2 + (r() - 0.5) * 0.5;
    const up = 0.62 + r() * 0.3;
    const len = 2.2 + r() * 0.7;
    const end = V(fork.x + Math.cos(a) * Math.sin(up) * len, fork.y + Math.cos(up) * len, fork.z + Math.sin(a) * Math.sin(up) * len);
    g.add(rod(fork, end, 0.13 - k * 0.006, bark, 8));
    // Each limb splits into twigs that reach the canopy's shell.
    const twigs = 3 + Math.floor(r() * 2);
    for (let j = 0; j < twigs; j++) {
      const ta = a + (r() - 0.5) * 1.6;
      const ty = 0.15 + r() * 0.75;
      const dir = V(Math.cos(ta) * Math.sqrt(1 - ty * ty), ty, Math.sin(ta) * Math.sqrt(1 - ty * ty));
      const tip = crownC.clone().add(dir.multiply(radii).multiplyScalar(0.72 + r() * 0.12));
      g.add(rod(end, tip, 0.06, bark, 6));
      twigEnds.push(tip);
    }
  }
  // Fill the top and the middle so the crown reads as one mass.
  twigEnds.push(crownC.clone().add(V(0, radii.y * 0.55, 0)), crownC.clone());
  for (let k = 0; k < 6; k++) {
    const a = r() * Math.PI * 2;
    twigEnds.push(crownC.clone().add(V(Math.cos(a) * radii.x * 0.45, radii.y * (r() * 0.5 - 0.1), Math.sin(a) * radii.z * 0.45)));
  }
  g.add(new THREE.Mesh(canopyGeometry(rng(seed * 13 + 1), twigEnds, crownC, radii, 10, 2.2), foliageMaterial('leaves')));
  // Square tree pit (escocell) with light-stone kerb rim.
  const kerb = box(1.42, 0.035, 1.42, M(0xc4bcb0, 0.9));
  kerb.position.y = 0.002;
  const pit = box(1.26, 0.02, 1.26, M(0x7a6a50, 0.95));
  pit.position.y = 0.012;
  g.add(kerb, pit);
  shadowed(g);
  kerb.castShadow = false;
  kerb.receiveShadow = true;
  pit.castShadow = false;
  pit.receiveShadow = true;
  return { group: g, radius: 0.24 };
}

/** Banc romàntic: wooden slats on cast-iron legs with armrests. */
export function makeBench(paint = 0x946b42) {
  const g = new THREE.Group();
  const wood = M(paint, 0.8), ir = iron();
  for (let i = 0; i < 3; i++) {
    const slat = box(1.8, 0.05, 0.11, wood);
    slat.position.set(0, 0.45, -0.15 + i * 0.13);
    g.add(slat);
  }
  for (let i = 0; i < 2; i++) {
    const back = box(1.8, 0.1, 0.04, wood);
    back.position.set(0, 0.62 + i * 0.16, -0.24);
    back.rotation.x = -0.2;
    g.add(back);
  }
  for (const x of [-0.75, 0.75]) {
    const leg = box(0.06, 0.45, 0.45, ir);
    leg.position.set(x, 0.22, -0.05);
    g.add(leg);
    g.add(rod(V(x, 0.45, -0.22), V(x, 0.9, -0.3), 0.025, ir));
    g.add(rod(V(x, 0.45, 0.12), V(x, 0.64, 0.12), 0.022, ir));
    g.add(rod(V(x, 0.64, 0.12), V(x, 0.64, -0.24), 0.024, ir));
  }
  shadowed(g);
  return g;
}

export function makeBollard() {
  const g = new THREE.Group();
  const b = cyl(0.09, 0.11, 0.85, M(0x3b4560, 0.5, 0.4), 10);
  b.position.y = 0.42;
  g.add(b);
  const cap = sphere(0.1, M(0x3b4560, 0.5, 0.4), 10, 6);
  cap.position.y = 0.85;
  g.add(cap);
  shadowed(g);
  return g;
}

export function makeBin() {
  const g = new THREE.Group();
  const b = cyl(0.24, 0.2, 0.85, M(0x5c6473, 0.6, 0.3), 12);
  b.position.y = 0.48;
  g.add(b);
  const post = cyl(0.04, 0.04, 1.0, iron(), 6);
  post.position.set(0, 0.5, -0.28);
  g.add(post);
  shadowed(g);
  return g;
}

/** Row of recycling containers in the game's colors. */
export function makeContainers() {
  const g = new THREE.Group();
  const cols = [0x336b3d, 0xebc72e, 0x335ca8, 0x7a5238, 0x666b70];
  cols.forEach((c, i) => {
    const body = box(1.5, 1.45, 1.6, M(c, 0.6));
    body.position.set(i * 1.62, 0.78, 0);
    g.add(body);
    const lid = box(1.52, 0.08, 1.62, M(new THREE.Color(c).multiplyScalar(0.75).getHex(), 0.6));
    lid.position.set(i * 1.62, 1.54, 0);
    g.add(lid);
  });
  shadowed(g);
  return g;
}

/** Quiosc: a newspaper kiosk, open at the front (+z), its shutter propped up as a canopy. */
export function makeKiosk(accent = 0xe5487a) {
  const g = new THREE.Group();
  const green = M(0x2f5a46, 0.55, 0.2), deep = M(0x234636, 0.6, 0.2), brass = M(0xd8b56a, 0.4, 0.5), wood = M(0xb98a58, 0.7), dark = M(0x18202a, 0.8), cap = M(accent, 0.6);
  const put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  put(box(2.7, 0.16, 1.9, M(0x8f8a80, 0.9)), 0, 0.08, 0);
  // The stall: a paneled base, corner posts, and an opening you can see into.
  put(box(2.6, 0.8, 1.8, green), 0, 0.56, 0);
  put(box(2.6, 1.4, 0.08, green), 0, 1.66, -0.86);
  for (const s of [-1, 1]) {
    put(box(0.08, 1.4, 1.8, green), s * 1.26, 1.66, 0);
    put(box(0.14, 2.2, 0.14, deep), s * 1.26, 1.26, 0.86);
    put(box(0.14, 2.2, 0.14, deep), s * 1.26, 1.26, -0.86);
    for (const y of [0.56, 1.66]) for (const z of [-0.42, 0.42]) put(box(0.04, y < 1 ? 0.5 : 1.0, 0.62, deep), s * 1.31, y, z);
  }
  for (const x of [-0.8, 0, 0.8]) put(box(0.66, 1.0, 0.04, deep), x, 1.66, -0.91);
  put(box(2.4, 1.3, 0.04, dark), 0, 1.66, -0.78);
  put(box(2.9, 0.07, 0.5, wood), 0, 1.0, 0.98);
  const cols = [0xffb020, 0x1fc9b7, 0xe5487a, 0x8bcb3c, 0xf4f1ea, 0x3d73c7, 0xc8452e];
  // Magazines on shelves inside, laid out on the counter, and in the rack below it.
  for (let r = 0; r < 3; r++) {
    put(box(2.4, 0.03, 0.2, wood), 0, 1.2 + r * 0.36, -0.66);
    for (let i = 0; i < 9; i++) put(box(0.2, 0.27, 0.02, M(cols[(i * 3 + r * 2) % 7], 0.7)), -1.04 + i * 0.26, 1.36 + r * 0.36, -0.62).rotation.x = -0.15;
  }
  for (let i = 0; i < 7; i++) put(box(0.28, 0.02 + (i % 3) * 0.02, 0.36, M(cols[(i * 2 + 1) % 7], 0.7)), -1.14 + i * 0.38, 1.05, 0.98);
  for (let i = 0; i < 12; i++) {
    const cover = put(box(0.32, 0.3, 0.02, M(cols[(i * 5) % 7], 0.7)), -1.05 + (i % 6) * 0.42, 0.4 + Math.floor(i / 6) * 0.33, 0.94);
    cover.rotation.x = -0.12;
    // A masthead and a picture, so it reads as a cover.
    const x = cover.position.x, y = cover.position.y;
    put(box(0.26, 0.05, 0.02, i % 3 ? M(0xf4f1ea, 0.7) : dark), x, y + 0.1, 0.945).rotation.x = -0.12;
    put(box(0.12 + (i % 4) * 0.04, 0.13, 0.02, M(cols[(i * 3 + 4) % 7], 0.7)), x + ((i % 3) - 1) * 0.04, y - 0.04, 0.952).rotation.x = -0.12;
  }
  // The propped shutter, the fascia, and a hipped roof with a small lantern on top.
  const flap = put(box(2.5, 0.05, 0.95, cap), 0, 2.42, 1.28);
  flap.rotation.x = 0.16;
  for (const s of [-1, 1]) g.add(rod(new THREE.Vector3(s * 1.2, 1.95, 0.92), new THREE.Vector3(s * 1.2, 2.36, 1.6), 0.016, brass, 5));
  put(box(2.9, 0.26, 2.1, green), 0, 2.5, 0);
  put(box(3.1, 0.07, 2.3, brass), 0, 2.66, 0);
  const hip = new THREE.CylinderGeometry(0.42, 1, 0.55, 4, 1).rotateY(Math.PI / 4).scale(2.12, 1, 1.56);
  put(new THREE.Mesh(hip.toNonIndexed(), cap), 0, 2.96, 0).geometry.computeVertexNormals();
  put(box(1.0, 0.2, 0.7, green), 0, 3.3, 0);
  put(box(1.2, 0.06, 0.9, brass), 0, 3.42, 0);
  put(sphere(0.09, brass, 8, 6), 0, 3.52, 0);
  shadowed(g);
  return g;
}

/** Where the two chairs of a makeCafeSet() at (x, z) turned by ry stand: block them there, so they turn with it. */
export const cafeChairs = (x: number, z: number, ry: number) => [0.6, -0.6].map((d) => [x + Math.cos(ry) * d, z - Math.sin(ry) * d] as const);

export function makeCafeSet(accent: number) {
  const g = new THREE.Group();
  const base = cyl(0.16, 0.22, 0.045, iron(), 10);
  base.position.y = 0.022;
  g.add(base);
  const top = cyl(0.38, 0.38, 0.04, M(0xc9c2b4, 0.5, 0.3), 16);
  top.position.y = 0.74;
  g.add(top);
  const leg = cyl(0.03, 0.03, 0.72, iron(), 6);
  leg.position.y = 0.36;
  g.add(leg);
  for (const a of [0, Math.PI]) {
    const chair = new THREE.Group();
    const seat = box(0.4, 0.04, 0.4, M(0x8a8f99, 0.4, 0.6));
    seat.position.y = 0.45;
    chair.add(seat);
    // The table is on the side of -x, so the back is on the other.
    for (const s of [-1, 1]) chair.add(rod(V(0.18, 0.45, s * 0.18), V(0.23, 0.87, s * 0.17), 0.014, M(0xa6abb3, 0.35, 0.7), 5));
    for (const [x, y] of [[0.193, 0.58], [0.206, 0.69], [0.219, 0.8]]) {
      const slat = box(0.016, 0.07, 0.36, M(0x8a8f99, 0.4, 0.6));
      slat.position.set(x, y, 0);
      slat.rotation.z = -0.12;
      chair.add(slat);
    }
    for (const [x, z] of [[-0.17, -0.17], [-0.17, 0.17], [0.17, -0.17], [0.17, 0.17]]) {
      const l = cyl(0.015, 0.015, 0.45, iron(), 5);
      l.position.set(x, 0.22, z);
      chair.add(l);
    }
    chair.position.set(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6);
    chair.rotation.y = -a;
    g.add(chair);
  }
  // Keep pole and parasol as the last two children (makeTerrace strips slice(-2)).
  const pole = cyl(0.025, 0.025, 2.3, M(0xe8e4da, 0.5), 6);
  pole.position.y = 1.15;
  g.add(pole);
  const parasol = new THREE.Mesh(G('parasol', () => new THREE.ConeGeometry(1.35, 0.45, 8, 1, true)), M(accent, 0.8, 0, { side: THREE.DoubleSide }));
  parasol.position.y = 2.3;
  g.add(parasol);
  shadowed(g);
  return g;
}

export function makeBeachUmbrella(a: number, b: number) {
  const g = new THREE.Group();
  const pole = cyl(0.025, 0.025, 2.1, M(0xe8e4da, 0.5), 6);
  pole.position.y = 1.05;
  pole.rotation.z = 0.12;
  g.add(pole);
  const seg = 8;
  for (let i = 0; i < seg; i++) {
    const wedge = new THREE.Mesh(
      G('umbw', () => new THREE.ConeGeometry(1.2, 0.4, 2, 1, true, 0, (Math.PI * 2) / seg)),
      M(i % 2 ? a : b, 0.8, 0, { side: THREE.DoubleSide }),
    );
    wedge.rotation.y = (i * Math.PI * 2) / seg;
    wedge.position.set(0.12, 2.1, 0);
    g.add(wedge);
  }
  shadowed(g);
  return g;
}

export function makeTowel(color: number) {
  const t = box(1, 0.02, 1.95, M(color, 0.95));
  t.position.y = 0.01;
  t.receiveShadow = true;
  return t;
}

/** The lifeguard towers' flag: one material, so a change of weather recolors every flag. */
export const SAFETY_FLAG_MAT = fliesInWind(new THREE.MeshStandardMaterial({ color: 0x38b85a, roughness: 0.8, side: THREE.DoubleSide }), 0.55);

export function makeLifeguardTower() {
  const g = new THREE.Group();
  const wood = M(0xe8e4da, 0.7), red = M(0xd62429, 0.6);
  for (const [x, z] of [[-0.6, -0.6], [-0.6, 0.6], [0.6, -0.6], [0.6, 0.6]]) {
    g.add(rod(V(x, 0, z), V(x * 0.6, 2.2, z * 0.6), 0.06, wood));
  }
  // Wooden ladder rungs up the inland side (+z).
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const y = t * 2.15;
    const span = 0.6 * (1 - t * 0.4);
    const z = 0.6 * (1 - t * 0.4);
    g.add(rod(V(-span, y, z), V(span, y, z), 0.028, wood, 6));
  }
  const deck = box(1.25, 0.1, 1.25, wood);
  deck.position.y = 2.2;
  g.add(deck);
  // Lifeguard chair: seat, backrest, and armrests.
  const seat = box(0.76, 0.14, 0.72, red);
  seat.position.y = 2.58;
  g.add(seat);
  const back = box(0.76, 0.62, 0.1, red);
  back.position.set(0, 2.92, 0.31);
  g.add(back);
  for (const sx of [-0.36, 0.36]) {
    const arm = box(0.08, 0.08, 0.68, wood);
    arm.position.set(sx, 2.86, 0.02);
    g.add(arm);
    const post = box(0.06, 0.36, 0.06, wood);
    post.position.set(sx, 2.42, -0.26);
    g.add(post);
  }
  // Red lifebuoy ring hung on the side rail.
  const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 6, 14), red);
  buoy.rotation.y = Math.PI / 2;
  buoy.position.set(0.56, 1.55, 0);
  g.add(buoy);
  // Beach-safety flag on a corner mast: it flies in the wind, and its color follows the
  // weather (SAFETY_FLAG_MAT; game3d.ts sets green, or red in a storm).
  g.add(rod(V(-0.55, 2.2, 0.55), V(-0.55, 4.1, 0.55), 0.022, M(0xb8bec8, 0.4, 0.6), 6));
  const flag = new THREE.Mesh(G('safetyFlag', () => new THREE.PlaneGeometry(0.55, 0.34, 14, 4).translate(0.275, 0, 0)), SAFETY_FLAG_MAT);
  flag.position.set(-0.55, 3.88, 0.55);
  flagShadow(flag, 0.55);
  flag.userData.dynamic = true; // keep it out of the bake: shared material, animated
  g.add(flag);
  const umbrella = new THREE.Mesh(G('lgu', () => new THREE.ConeGeometry(0.95, 0.32, 8, 1, true)), M(0xffb020, 0.8, 0, { side: THREE.DoubleSide }));
  umbrella.position.y = 3.55;
  g.add(umbrella);
  g.add(rod(V(0, 2.2, 0), V(0, 3.55, 0), 0.03, wood));
  shadowed(g);
  return g;
}

/** Heras fence panel, 3.5 m long (world/obres.gd: galvanized, concrete feet). */
const herasMats = new Map<number, THREE.MeshStandardMaterial>();
export function makeHeras(len = 3.5) {
  const g = new THREE.Group();
  const galv = M(0xbdc2c2, 0.4, 0.7);
  let net = herasMats.get(len);
  if (!net) {
    const map = herasMeshTexture();
    map.repeat.set(len / 0.6, 2 / 0.6);
    net = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 });
    herasMats.set(len, net);
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.9), net);
  mesh.position.y = 1.15;
  g.add(mesh);
  g.add(rod(V(-len / 2, 0.2, 0), V(-len / 2, 2.1, 0), 0.025, galv));
  g.add(rod(V(len / 2, 0.2, 0), V(len / 2, 2.1, 0), 0.025, galv));
  g.add(rod(V(-len / 2, 2.1, 0), V(len / 2, 2.1, 0), 0.02, galv));
  g.add(rod(V(-len / 2, 0.2, 0), V(len / 2, 0.2, 0), 0.02, galv));
  for (const x of [-len / 2, len / 2]) {
    const foot = box(0.6, 0.14, 0.22, M(0x94918a, 0.9));
    foot.position.set(x, 0.07, 0);
    g.add(foot);
  }
  // Hazard tape along the top.
  const tape = box(len, 0.08, 0.01, M(0xf0751f, 0.7));
  tape.position.y = 1.6;
  g.add(tape);
  shadowed(g);
  return g;
}

export function makeCone() {
  const g = new THREE.Group();
  const c = cyl(0.03, 0.17, 0.6, M(0xf0751f, 0.6), 12);
  c.position.y = 0.33;
  g.add(c);
  const band = cyl(0.075, 0.11, 0.1, M(0xf4f1ea, 0.5), 12);
  band.position.y = 0.4;
  g.add(band);
  const base = box(0.4, 0.04, 0.4, M(0x1b1b1f, 0.8));
  base.position.y = 0.02;
  g.add(base);
  shadowed(g);
  return g;
}

/** Red and white plastic road barrier. */
export function makeBarrier() {
  const g = new THREE.Group();
  const red = M(0xd62429, 0.6), white = M(0xf4f1ea, 0.6);
  for (let i = 0; i < 4; i++) {
    const s = box(0.5, 0.8, 0.4, i % 2 ? white : red);
    s.position.set(-0.75 + i * 0.5, 0.45, 0);
    g.add(s);
  }
  shadowed(g);
  return g;
}

/** Drinking fountain (font) with a cast-iron column, brass spout, and basin. */
export function makeFountain() {
  const g = new THREE.Group();
  const castIron = M(0x2f4a3c, 0.5, 0.5);
  const brass = M(0xd8b04a, 0.35, 0.8);
  const plinth = cyl(0.24, 0.28, 0.14, castIron, 10);
  plinth.position.y = 0.07;
  g.add(plinth);
  const body = cyl(0.16, 0.22, 0.92, castIron, 10);
  body.position.y = 0.56;
  g.add(body);
  const collar = cyl(0.21, 0.18, 0.07, castIron, 10);
  collar.position.y = 0.98;
  g.add(collar);
  const cap = sphere(0.18, brass, 10, 6);
  cap.position.y = 1.07;
  g.add(cap);
  // Brass tap button and downward-curved spout facing the basin (+x).
  g.add(rod(V(0.16, 0.82, 0), V(0.32, 0.78, 0), 0.022, brass, 6));
  const tapBtn = cyl(0.028, 0.028, 0.06, brass, 8);
  tapBtn.rotation.z = Math.PI / 2;
  tapBtn.position.set(0.19, 0.92, 0);
  g.add(tapBtn);
  const basinM = M(0x8a8f99, 0.4, 0.5);
  const basin = cyl(0.36, 0.3, 0.12, basinM, 14);
  basin.position.set(0.3, 0.18, 0);
  g.add(basin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.028, 6, 14), basinM);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0.3, 0.24, 0);
  g.add(rim);
  const water = cyl(0.31, 0.31, 0.02, M(0x6ec6e8, 0.1, 0.15, { transparent: true, opacity: 0.8 }), 14);
  water.position.set(0.3, 0.24, 0);
  g.add(water);
  shadowed(g);
  return g;
}

export function makeWaterBowl() {
  const g = new THREE.Group();
  const bowl = cyl(0.2, 0.16, 0.09, M(0xe5487a, 0.5), 14);
  bowl.position.y = 0.045;
  g.add(bowl);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.016, 6, 14), M(0xd8dde4, 0.35, 0.65));
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.09;
  g.add(lip);
  const water = cyl(0.17, 0.17, 0.01, M(0x6ec6e8, 0.1, 0.15), 14);
  water.position.y = 0.088;
  g.add(water);
  return g;
}

export function makeHurdle() {
  const g = new THREE.Group();
  const white = M(0xf4f1ea, 0.6), red = M(0xd62429, 0.6);
  for (const z of [-0.6, 0.6]) {
    const foot = box(0.34, 0.05, 0.12, white);
    foot.position.set(0, 0.025, z);
    g.add(foot);
    const post = cyl(0.04, 0.04, 0.7, white, 8);
    post.position.set(0, 0.35, z);
    g.add(post);
  }
  for (let i = 0; i < 6; i++) {
    const seg = cyl(0.032, 0.032, 0.2, i % 2 ? white : red, 8);
    seg.rotation.x = Math.PI / 2;
    seg.position.set(0, 0.45, -0.5 + i * 0.2);
    g.add(seg);
  }
  shadowed(g);
  return g;
}

export function makeBall() {
  const ball = sphere(0.12, M(0xd4e157, 0.6), 14, 10);
  ball.castShadow = true;
  return ball;
}

export function makeBone() {
  const g = new THREE.Group();
  const m = M(0xf4efe2, 0.6);
  const shaft = capsule(0.035, 0.22, m);
  shaft.rotation.z = Math.PI / 2;
  g.add(shaft);
  for (const x of [-0.15, 0.15]) {
    for (const z of [-0.04, 0.04]) {
      const k = sphere(0.045, m, 8, 6);
      k.position.set(x, 0, z);
      g.add(k);
    }
  }
  shadowed(g);
  return g;
}

export function makeSandMound() {
  const m = new THREE.Mesh(
    G('mound', () => new THREE.SphereGeometry(0.6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)),
    M(0xcdb586, 0.95),
  );
  m.scale.set(1.2, 0.35, 1);
  m.receiveShadow = true;
  return m;
}

// ---- Birds -------------------------------------------------------------------------
export function makeBird(kind: 'gull' | 'pigeon') {
  const g = new THREE.Group();
  const bodyM = M(kind === 'gull' ? 0xf4f4f0 : 0x8a92a3, 0.7);
  const wingM = M(kind === 'gull' ? 0x9aa3ad : 0x6f7787, 0.7);
  const body = sphere(kind === 'gull' ? 0.16 : 0.12, bodyM, 10, 8);
  body.scale.set(1.5, 0.9, 0.9);
  body.position.y = 0.2;
  g.add(body);
  const head = sphere(kind === 'gull' ? 0.08 : 0.065, kind === 'gull' ? bodyM : M(0x5c6473, 0.6), 8, 6);
  head.position.set(0.2, 0.32, 0);
  g.add(head);
  const beak = cyl(0.0, 0.025, 0.09, M(kind === 'gull' ? 0xf2c230 : 0x3a3a3a, 0.5), 6);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.3, 0.31, 0);
  g.add(beak);
  const wings: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.25, s * 0.08);
    const w = box(0.22, 0.02, kind === 'gull' ? 0.42 : 0.26, wingM);
    w.position.z = s * (kind === 'gull' ? 0.2 : 0.13);
    pivot.add(w);
    g.add(pivot);
    wings.push(pivot);
  }
  shadowed(g);
  return { group: g, wings };
}

// ---- Landmarks ---------------------------------------------------------------------
/**
 * Merge every mesh under a group (already posed) into one mesh with the given material, so a
 * statue keeps its own metallic material as a single draw call. The mesh is marked baked so the
 * level's bake leaves it (and its sheen) alone.
 */
export function mergeIntoMesh(g: THREE.Object3D, mat: THREE.Material) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert();
  const parts: THREE.BufferGeometry[] = [];
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    let geo = m.geometry.clone();
    if (geo.index) geo = geo.toNonIndexed();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    parts.push(geo);
  });
  let n = 0;
  for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array as Float32Array, o * 3);
    nor.set(p.attributes.normal.array as Float32Array, o * 3);
    o += p.attributes.position.count;
    p.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.baked = true;
  return mesh;
}

/**
 * The bronze monkey statue (Susana Ruiz Blanch, 2012) at the root of the old pier: seated
 * on one end of a plain concrete block, facing +z here (level.ts turns him), a long-limbed monkey with a bearded, human
 * face, looking at the anise bottle raised in his left hand; the other end of the block is free
 * for a visitor to sit beside him. The bronze is one merged mesh with its own metallic material.
 */
export function makeMonkeyStatue() {
  const g = new THREE.Group();
  const block = box(1.7, 0.45, 0.72, M(0xbdb6a8, 0.9));
  block.position.y = 0.225;
  g.add(block);
  const b = new THREE.Group(); // bronze parts, merged below
  const k = M(0x000000); // placeholder material; only the geometry is kept
  const ball = (r: number, p: THREE.Vector3, sx = 1, sy = 1, sz = 1) => {
    const s = sphere(r, k, 12, 9);
    s.scale.set(sx, sy, sz);
    s.position.copy(p);
    b.add(s);
    return s;
  };
  const limb = (a: THREE.Vector3, c: THREE.Vector3, r0: number, r1: number) => {
    const len = a.distanceTo(c);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 9, 1), k);
    m.position.copy(a).add(c).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize());
    b.add(m);
    ball(r1, c);
  };
  // He sits on the -x end (his right, facing +z); his left is +x.
  const sx = -0.42, seat = 0.45;
  ball(0.19, V(sx, seat + 0.12, -0.04), 1.1, 0.8, 1);
  // A rounded, slightly hunched trunk and a soft belly.
  ball(0.2, V(sx, seat + 0.32, -0.02), 1, 1.25, 0.9);
  ball(0.15, V(sx, seat + 0.24, 0.07), 1, 1, 0.9);
  ball(0.19, V(sx + 0.01, seat + 0.5, 0.0), 1.15, 0.9, 0.85);
  // Head tilted toward the bottle: a monkey's skull and ears with a human, bearded face.
  const head = new THREE.Group();
  head.position.set(sx + 0.06, seat + 0.74, 0.07);
  head.rotation.set(0.3, 0.5, -0.2);
  b.add(head);
  const hball = (r: number, x: number, y: number, z: number, s: [number, number, number]) => {
    const m = sphere(r, k, 12, 9);
    m.scale.set(...s);
    m.position.set(x, y, z);
    head.add(m);
  };
  hball(0.14, 0, 0, 0, [1, 1.05, 0.95]);
  hball(0.1, 0, 0.05, 0.08, [1.2, 0.4, 0.7]); // heavy brow
  hball(0.09, 0, -0.05, 0.1, [1.05, 0.75, 0.8]); // muzzle
  hball(0.035, 0, 0.0, 0.17, [0.9, 1, 1]); // nose
  hball(0.1, 0, -0.12, 0.06, [1.0, 0.85, 0.75]); // beard
  for (const s of [-1, 1]) hball(0.06, s * 0.15, 0.02, -0.01, [0.45, 1, 1]); // ears
  // Legs: thighs forward along the block, shins hanging over its front edge, long feet.
  for (const side of [-1, 1]) {
    const hip = V(sx + side * 0.1, seat + 0.1, 0.0);
    const knee = V(sx + side * 0.14, seat + 0.13, 0.3);
    const ankle = V(sx + side * 0.15, seat - 0.2, 0.4);
    limb(hip, knee, 0.085, 0.07);
    limb(knee, ankle, 0.065, 0.05);
    ball(0.06, V(ankle.x, ankle.y - 0.03, ankle.z + 0.07), 0.9, 0.55, 1.9);
  }
  // Right arm: long, resting on the right knee.
  const rSh = V(sx - 0.19, seat + 0.52, 0.0), rEl = V(sx - 0.27, seat + 0.28, 0.18), rHa = V(sx - 0.16, seat + 0.19, 0.31);
  ball(0.07, rSh);
  limb(rSh, rEl, 0.06, 0.05);
  limb(rEl, rHa, 0.05, 0.04);
  ball(0.055, rHa, 1.2, 0.8, 1.2);
  // Left arm: raised, holding the bottle up where he can look at it.
  const lSh = V(sx + 0.2, seat + 0.52, 0.0), lEl = V(sx + 0.36, seat + 0.45, 0.19), lHa = V(sx + 0.28, seat + 0.7, 0.26);
  ball(0.07, lSh);
  limb(lSh, lEl, 0.06, 0.05);
  limb(lEl, lHa, 0.05, 0.04);
  ball(0.055, lHa, 1.1, 1.1, 1.1);
  const bottle = new THREE.Group();
  bottle.position.copy(lHa);
  bottle.rotation.z = 0.35;
  const body = cyl(0.045, 0.05, 0.17, k, 8);
  body.position.y = 0.07;
  bottle.add(body);
  const neck = cyl(0.016, 0.03, 0.08, k, 8);
  neck.position.y = 0.19;
  bottle.add(neck);
  b.add(bottle);
  // Tail curling down behind the block.
  const tail = [V(sx, seat + 0.08, -0.19), V(sx + 0.05, seat - 0.02, -0.38), V(sx + 0.16, seat - 0.2, -0.43), V(sx + 0.28, seat - 0.24, -0.37), V(sx + 0.32, seat - 0.12, -0.34)];
  for (let i = 0; i < tail.length - 1; i++) limb(tail[i], tail[i + 1], 0.032 - i * 0.004, 0.028 - i * 0.004);
  const bronze = new THREE.MeshStandardMaterial({ color: 0x7a5530, roughness: 0.38, metalness: 0.75 });
  g.add(mergeIntoMesh(b, bronze));
  shadowed(g);
  return g;
}

/** El Dimoni: a big papier-mâché devil on a woodpile, ready for the Cremada. */
// ---- Quest props -------------------------------------------------------------------
export function makeFruitCrate() {
  const g = new THREE.Group();
  const wood = M(0xb08a5a, 0.85);
  const crate = box(0.8, 0.35, 0.55, wood);
  crate.position.y = 0.6;
  g.add(crate);
  const stand = box(0.9, 0.42, 0.65, M(0x6b5a48, 0.85));
  stand.position.y = 0.21;
  g.add(stand);
  const oranges: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const o = sphere(0.075, M(0xf28a1e, 0.6), 10, 8);
    o.position.set(-0.26 + (i % 3) * 0.26, 0.84, -0.15 + Math.floor(i / 3) * 0.15);
    o.userData.dynamic = true;
    g.add(o);
    oranges.push(o);
  }
  shadowed(g);
  return { group: g, oranges };
}

