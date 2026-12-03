/*
  Stage 5 runtime for /walk?v2: boots the schema-driven TownMapV2 world with
  collider-bounded free walking, curb step-up, 120 Hz leash physics, off-leash
  pipicàs, anchor-driven goals (walk3d-progress-v1), boardwalk booths,
  L2 metro & R1 train transit, and ?walktest telemetry.
*/
import * as THREE from 'three';
import { createSkySystem } from '../sky';
import { WalkAudio } from '../audio';
import { createGoalSystem } from '../goals';
import { Hud } from '../hud';
import { Leash, applyTug, capStretch, WhirlDetector, type Obstacle } from '../leash';
import { ROPE_SIDES, ropeRingCount, tubeIndex, sampleCatmullRom, writeTube } from '../ropeTube';
import { followRecenterRate, easeYawToward, easeBoom } from '../camera';
import { PROGRESS_KEY_V2 } from '../progress';
import {
  makeDog, makePerson, makeTrain, makeHurdle, makeSandMound, makeFountain, makeWaterBowl,
  makeBench, makeKiosk, makeCafeSet, box, M, blobShadow, MILLIE, HUMAN_LOOK, NPC_TOPS, NPC_HAIRS, NPC_SKINS,
  type DogModel, type PersonModel, type PersonLook,
} from '../models';
import { collapseRig } from '../bake';
import { Streamer } from '../world';
import { applyNearFade, fadeUniforms } from '../fade';
import { createFullscreen } from '../fullscreen';
import { playDepartureDoors } from '../transit';
import type { WalkOptions } from '../game3d';
import { buildTownMapV2 } from './builder';
import { createBoothsV2 } from './booths';
import { MinimapV2 } from './minimapV2';
import { TOWN_MAP_V2 } from './mapData';
import {
  BOOTH_HREFS, METRO_STATIONS_V2, anchorsByKindV2, findAnchorV2, nearestAnchorV2, v2DistrictToArea,
} from './anchors';
import { collideFreeWalkV2, sampleFloorV2, sampleSurfaceV2, sampleWaterV2 } from './worldPhysics';
import { pipicaAtV2, pipicasV2 } from './pipicaLayout';
import { createLife, type LifeLayout } from '../life';
import lifeLayout from './data/life.json';
import { TelegraphPool, FeelState } from '../telegraph';
import { createParticles } from '../particles';
import { createSeafrontEventsV2 } from './seafrontEvents';
import { createPlazaLife } from '../plazaLife';
import { plazaLayoutV2 } from './plazaLayout';
import { createHillLife } from '../hillLife';
import { createStrays } from '../strays';
import { hillLayoutV2, straySpotsV2 } from './hillLayout';
import { createMarinaLife } from '../marinaLife';
import { portLayoutV2 } from './portLayout';
import { createGorgLife } from '../gorgLife';
import { gorgLayoutV2 } from './gorgLayout';
import { createRondaLife } from '../rondaLife';
import { rondaLayoutV2 } from './rondaLayout';
import { createFabricaLife } from '../fabricaLife';
import { fabricaLayoutV2 } from './fabricaLayout';
import { createSantPauLife } from '../santpauLife';
import { santpauLayoutV2 } from './santpauLayout';

type CamMode = 'street' | 'follow';

const DOG_R = 0.3;
const HUMAN_R = 0.3;
const WALK = 3.0;
const RUN = 5.6;
const DIG_SPEED = 1.0;
const JUMP_VY = 6.5;
const GRAVITY = 17.5;
// Swimming, as in v1: how deep the water must be before each swims, and how low they sit in it.
const SWIM_DEPTH = 0.42;
const SWIM_SINK = 0.38;
const HUMAN_SWIM_DEPTH = 0.78;
const HUMAN_SWIM_SINK = 0.68;
const HUMAN_SWIM_SPEED = 1.15;
const HUMAN_WALK = 1.45;
const STEP_UP = 0.35;
const FOLLOW_BACK = 6.5;

const MOVE: Record<string, [number, number]> = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

const angLerp = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

export async function startWalk3DV2(root: HTMLElement, _options: WalkOptions = {}) {
  const host = root.querySelector<HTMLElement>('[data-stage]');
  if (!host) return;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    root.classList.add('no-webgl');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.className = 'gl';
  host.prepend(renderer.domElement);
  root.classList.add('live');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.15, 1800);
  const skySys = createSkySystem(scene, renderer, root);

  const searchParams = new URLSearchParams(location.search);
  const walktest = searchParams.has('walktest');
  const viaTrain = searchParams.get('via') === 'train';
  const viaMetro = searchParams.get('via') === 'metro';
  const atParam = searchParams.get('at') ?? '';

  const t0 = performance.now();
  const built = buildTownMapV2(scene, TOWN_MAP_V2);
  const buildMs = performance.now() - t0;

  const streamer = new Streamer(built.districts, built.grid);
  const audio = new WalkAudio();
  const hud = new Hud(host);
  const minimap = new MinimapV2(host, built.map);

  let bones = 0;
  let marked = 0;
  const saving = !walktest || searchParams.has('walksave');
  const goalSys = createGoalSystem({
    // v2 is a closed experiment (docs/3d-walk-handover.md): it has no Pep Ventura or Montgat quests.
    exclude: ['progres_quests', 'montgat_quests'],
    hud,
    audio,
    saving,
    getBones: () => bones,
    addBones: (n) => { bones += n; },
    setBones: (n) => { bones = n; },
    storageKey: PROGRESS_KEY_V2,
  });
  const { goals, completeGoal, markDone } = goalSys;

  const finishGoal = (id: string, reward: number, shoutText: string, doneKey?: string) => {
    if (doneKey) markDone(doneKey);
    if (!goalSys.goal(id).done) {
      bones += reward;
      hud.shout(`${shoutText} +${reward}`, 'good');
      completeGoal(id);
    }
  };

  // Resolve initial spawn from ?via=train, ?via=metro&at=..., or default boardwalk spawn
  const defaultSpawn = findAnchorV2(built.map, 'spawn') ?? { x: -32, z: -15 };
  let startPos: { x: number; z: number } = defaultSpawn;
  if (viaTrain) {
    const st = findAnchorV2(built.map, 'station');
    if (st) startPos = { x: st.x, z: st.z - 5 };
  } else if (viaMetro) {
    const mDef = METRO_STATIONS_V2.find((m) => m.key === atParam) ?? METRO_STATIONS_V2[0];
    const ma = findAnchorV2(built.map, mDef.id);
    if (ma) startPos = { x: ma.x, z: ma.z - 4 };
  }
  const startY = sampleFloorV2(built.map, startPos.x, startPos.z, built.map.manifest.groundY);

  const dogM: DogModel = makeDog(MILLIE);
  scene.add(collapseRig(dogM.group));
  const dogShadow = blobShadow(0.45);
  scene.add(dogShadow);

  const humanM: PersonModel = makePerson(HUMAN_LOOK);
  scene.add(collapseRig(humanM.group));
  const humanShadow = blobShadow(0.4);
  scene.add(humanShadow);

  // Night lamp light pool (6 reusable lights so shader programs compile once at startup)
  const lampPool = Array.from({ length: 6 }, () => {
    const l = new THREE.PointLight(0xffc98a, 0, 22, 1.3);
    scene.add(l);
    return l;
  });
  const lampDistances = built.lampSpots.map((spot) => ({ spot, d2: 0 }));

  // R1 commuter train running back and forth along the twin tracks
  const train = makeTrain(3);
  const trainObj = collapseRig(train.group);
  scene.add(trainObj);
  let trainX = -320;
  let trainDir = 1;
  let trainStopTimer = 0;
  let trainStoppedAtStation = false;
  const stationX = findAnchorV2(built.map, 'station')?.x ?? 75;

  // Ambient strolling pedestrians along open streets and squares
  const patrolSpecs: Array<{ x0: number; z0: number; x1: number; z1: number; speed: number; phase: number; look: PersonLook }> = [
    { x0: -110, z0: -14, x1: -50, z1: -14, speed: 1.25, phase: 0.1, look: { top: NPC_TOPS[0], hair: NPC_HAIRS[0], skin: NPC_SKINS[0] } },
    { x0: -10, z0: -14, x1: 70, z1: -14, speed: 1.35, phase: 0.45, look: { top: NPC_TOPS[1], hair: NPC_HAIRS[1], skin: NPC_SKINS[1], shorts: true } },
    { x0: 120, z0: -14, x1: 210, z1: -14, speed: 1.2, phase: 0.7, look: { top: NPC_TOPS[2], hair: NPC_HAIRS[2], skin: NPC_SKINS[2], hairStyle: 'ponytail' } },
    { x0: -140, z0: 56, x1: -40, z1: 56, speed: 1.3, phase: 0.25, look: { top: NPC_TOPS[3], hair: NPC_HAIRS[3], skin: NPC_SKINS[3] } },
    { x0: 20, z0: 56, x1: 120, z1: 56, speed: 1.4, phase: 0.6, look: { top: NPC_TOPS[4], hair: NPC_HAIRS[4], skin: NPC_SKINS[4], hairStyle: 'bun' } },
    { x0: 180, z0: 56, x1: 280, z1: 56, speed: 1.15, phase: 0.9, look: { top: NPC_TOPS[5], hair: NPC_HAIRS[5], skin: NPC_SKINS[0] } },
    { x0: -2, z0: 80, x1: -2, z1: 155, speed: 1.25, phase: 0.35, look: { top: NPC_TOPS[6], hair: NPC_HAIRS[0], skin: NPC_SKINS[1] } },
    { x0: -32, z0: 196, x1: 32, z1: 196, speed: 1.2, phase: 0.5, look: { top: NPC_TOPS[7], hair: NPC_HAIRS[1], skin: NPC_SKINS[2], hairStyle: 'ponytail' } },
    { x0: -24, z0: 212, x1: 28, z1: 212, speed: 1.35, phase: 0.15, look: { top: NPC_TOPS[8], hair: NPC_HAIRS[2], skin: NPC_SKINS[3], shorts: true } },
    { x0: 484, z0: 190, x1: 484, z1: 310, speed: 1.3, phase: 0.8, look: { top: NPC_TOPS[0], hair: NPC_HAIRS[3], skin: NPC_SKINS[4] } },
    { x0: -290, z0: 372, x1: -200, z1: 372, speed: 1.15, phase: 0.2, look: { top: NPC_TOPS[2], hair: NPC_HAIRS[4], skin: NPC_SKINS[0], hairStyle: 'bun' } },
    { x0: -260, z0: 408, x1: -190, z1: 408, speed: 1.25, phase: 0.65, look: { top: NPC_TOPS[5], hair: NPC_HAIRS[5], skin: NPC_SKINS[1] } },
  ];
  const pedestrians = patrolSpecs.map((p) => {
    const model = makePerson(p.look);
    const group = collapseRig(model.group);
    scene.add(group);
    const y = sampleFloorV2(built.map, p.x0, p.z0, built.map.manifest.groundY);
    return { ...p, model, group, y };
  });

  // Beach finds (dig with Space) and pipicà hurdles (jump with V), placed from map anchors.
  // Done keys match v1's (find:<n>, hurdle:<n>), with n from each anchor's meta.index.
  const lootMesh = (kind: string) => {
    const mat = (color: number, rough: number, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    if (kind === 'coin') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 18), mat(0xd8b04a, 0.3, 0.8));
      m.rotation.x = Math.PI / 2;
      return m;
    }
    if (kind === 'sunglasses') return new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.05), mat(0x1b1b1f, 0.3));
    return new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.38, 10),
      new THREE.MeshStandardMaterial({ color: 0x6fae8a, transparent: true, opacity: 0.7, roughness: 0.1 }),
    );
  };
  const mounds = anchorsByKindV2(built.map, 'find').map((a) => {
    const index = Number(a.meta?.index ?? 0);
    const y = sampleFloorV2(built.map, a.x, a.z, built.map.manifest.groundY);
    const mesh = makeSandMound();
    mesh.position.set(a.x, y, a.z);
    scene.add(mesh);
    const loot = lootMesh(String(a.meta?.loot ?? 'bottle'));
    loot.position.set(a.x, y + 0.9, a.z);
    loot.visible = false;
    scene.add(loot);
    const m = { x: a.x, z: a.z, index, label: a.label, dug: false, mesh, loot };
    if (goalSys.doneKeys.has(`find:${index}`)) { m.dug = true; mesh.scale.y = 0.12; }
    return m;
  });
  const hurdles = anchorsByKindV2(built.map, 'hurdle').map((a) => {
    const index = Number(a.meta?.index ?? 0);
    const y = sampleFloorV2(built.map, a.x, a.z, built.map.manifest.groundY);
    const g = makeHurdle();
    g.position.set(a.x, y, a.z);
    scene.add(collapseRig(g));
    built.grid.addBox({ x0: a.x - 0.05, x1: a.x + 0.05, z0: a.z - 0.6, z1: a.z + 0.6, minY: y, top: y + 0.5, kind: 'hurdle', district: a.districtId });
    return { x: a.x, z: a.z, y, index, cleared: goalSys.doneKeys.has(`hurdle:${index}`) };
  });
  // Drinking fountains and the pipicà's water bowl: Millie drinks to refill her pee.
  const fountains = anchorsByKindV2(built.map, 'fountain').map((a) => {
    const y = sampleFloorV2(built.map, a.x, a.z, built.map.manifest.groundY);
    const bowl = !!a.meta?.bowl;
    const g = bowl ? makeWaterBowl() : makeFountain();
    g.position.set(a.x, y, a.z);
    if (!bowl) g.rotation.y = Math.PI / 2;
    scene.add(collapseRig(g));
    if (!bowl) {
      built.grid.addCircle({ x: a.x, z: a.z, r: 0.25, top: y + 1.1, kind: 'fountain', canPee: true, canWhirl: false, marked: false, district: a.districtId });
    }
    return { x: a.x, z: a.z };
  });
  const countDone = (prefix: string) => [...goalSys.doneKeys].filter((k) => k.startsWith(prefix)).length;
  goalSys.bumpGoal('finds', countDone('find:'));
  goalSys.bumpGoal('hurdles', countDone('hurdle:'));

  const dog = {
    x: startPos.x, y: startY, z: startPos.z + 0.5, vx: 0, vz: 0, vy: 0,
    heading: -Math.PI / 2, onGround: true, speed: 0, digging: false, wet: 0, carrying: null as string | null,
  };
  const human = {
    x: startPos.x + 0.7, y: startY, z: startPos.z + 2.2, vx: 0, vz: 0,
    heading: -Math.PI / 2, phones: 3, stumbleT: 0,
  };

  // Speech bubbles: the human's, and everyone in life.ts.
  const humanSay = (t: string, ttl = 2, tone: 'paper' | 'win' | 'loud' = 'paper') => hud.say('human', t, ttl, tone);
  const life = createLife({
    scene,
    layout: lifeLayout as LifeLayout,
    floor: (x, z, y) => sampleFloorV2(built.map, x, z, y),
    addCircle: (c) => {
      const d = built.map.districts.find((q) => c.x >= q.bounds.x0 && c.x <= q.bounds.x1 && c.z >= q.bounds.z0 && c.z <= q.bounds.z1);
      built.grid.addCircle({ ...c, district: d?.id });
    },
    hud,
    audio,
    dog,
    human,
    collide: (p, r, y) => collideFreeWalkV2(built.grid, built.map, p, r, y, STEP_UP),
    onFriend: (name) => {
      bones += 1;
      hud.shout('NEW FRIEND', 'good');
      humanSay(`Aww, hi ${name}!`, 1.6);
    },
  });

  const telegraphs = new TelegraphPool(scene);
  const feel = new FeelState();
  const particleSys = createParticles(scene);
  let plazaBusy = false;
  let hillBusy = false;
  let marinaBusy = false;
  let gorgBusy = false;
  let rondaBusy = false;
  let fabricaBusy = false;
  let santpauBusy = false;
  const events = createSeafrontEventsV2({
    scene,
    map: built.map,
    grid: built.grid,
    hud,
    audio,
    telegraphs,
    feel,
    dog,
    human,
    offLeash: () => offLeash,
    otherBusy: () => plazaBusy || hillBusy || marinaBusy || gorgBusy || rondaBusy || fabricaBusy || santpauBusy,
    humanSay,
    addBones: (n) => { bones += n; },
    completeGoal,
    markDone,
    burst: particleSys.burst,
  });
  if (goalSys.doneKeys.size) events.restore(goalSys.doneKeys);

  // Plaça del Mercat: quest props (kiosk, grandpa's bench, café terrace, butcher counter) & runtime.
  const pLay = plazaLayoutV2(built.map);
  {
    const py = pLay.groundY;
    const propsGroup = new THREE.Group();
    const k = makeKiosk(0x2a5aa8);
    k.position.set(pLay.kiosk.x, py, pLay.kiosk.z);
    propsGroup.add(k);
    built.grid.addBox({ x0: pLay.kiosk.x - 1.6, x1: pLay.kiosk.x + 1.6, z0: pLay.kiosk.z - 1.2, z1: pLay.kiosk.z + 1.2, top: py + 3, kind: 'kiosk', district: 'plaza' });

    const gb = makeBench();
    gb.position.set(pLay.grandpa.x, py, pLay.grandpa.z);
    gb.rotation.y = -Math.PI / 2;
    propsGroup.add(gb);
    built.grid.addBox({ x0: pLay.grandpa.x - 0.35, x1: pLay.grandpa.x + 0.35, z0: pLay.grandpa.z - 0.95, z1: pLay.grandpa.z + 0.95, top: py + 0.5, kind: 'bench', district: 'plaza' });

    for (const [tx, tz] of pLay.tables) {
      const cs = makeCafeSet(0xe5487a);
      cs.position.set(tx, py, tz);
      propsGroup.add(cs);
      built.grid.addCircle({ x: tx, z: tz, r: 0.45, top: py + 0.8, kind: 'table', canPee: false, canWhirl: false, marked: false, district: 'plaza' });
    }

    const sw = pLay.stall.x1 - pLay.stall.x0;
    const sd = pLay.stall.z1 - pLay.stall.z0;
    const sx = (pLay.stall.x0 + pLay.stall.x1) / 2;
    const sz = (pLay.stall.z0 + pLay.stall.z1) / 2;
    const counter = box(sw, 1.0, sd, M(0xf4f1ea, 0.7));
    counter.position.set(sx, py + 0.5, sz);
    propsGroup.add(counter);
    const awning = box(sw + 0.3, 0.14, sd + 0.4, M(0xc23b32, 0.7));
    awning.position.set(sx, py + 2.35, sz);
    propsGroup.add(awning);
    built.grid.addBox({ x0: pLay.stall.x0, x1: pLay.stall.x1, z0: pLay.stall.z0, z1: pLay.stall.z1, top: py + 1.1, kind: 'stall', district: 'plaza' });
    scene.add(collapseRig(propsGroup));
  }
  const plaza = createPlazaLife({
    scene,
    hud,
    audio,
    dog,
    human,
    humanSay,
    addBones: (n) => { bones += n; },
    completeGoal,
    bumpGoal: goalSys.bumpGoal,
    onDone: markDone,
    burst: particleSys.burst,
    offLeash: () => offLeash,
    chaseFree: () => events.chaseFree() && !hillBusy && !marinaBusy && !gorgBusy && !rondaBusy && !fabricaBusy && !santpauBusy,
    chaseEnded: () => events.setChaseCooldown(10),
    collide: (p, r, y) => collideFreeWalkV2(built.grid, built.map, p, r, y, STEP_UP, events.dynamicBoxes()),
    feel,
    layout: pLay,
  });
  plazaBusy = false;
  if (goalSys.doneKeys.size) plaza.restore(goalSys.doneKeys);

  // Dalt de la Vila: Museu school trip, Senglars, church bell, mirador, Home door & stray cats.
  const hill = createHillLife({
    scene,
    hud,
    audio,
    telegraphs,
    feel,
    dog,
    humanSay,
    addBones: (n) => { bones += n; },
    completeGoal,
    bumpGoal: goalSys.bumpGoal,
    onDone: markDone,
    burst: particleSys.burst,
    offLeash: () => offLeash,
    canStartThreat: () => events.chaseFree() && !plazaBusy && !marinaBusy && !gorgBusy && !rondaBusy && !fabricaBusy && !santpauBusy,
    onHitDog: (vx, vz, vy = 2.0) => {
      dog.vx += vx;
      dog.vz += vz;
      dog.vy = Math.max(dog.vy, vy);
      dog.onGround = false;
    },
    layout: hillLayoutV2(built.map),
  });
  const strays = createStrays({
    scene,
    audio,
    dog,
    floor: (x, z, y) => sampleFloorV2(built.map, x, z, y),
    collide: (p, r, y) => collideFreeWalkV2(built.grid, built.map, p, r, y, STEP_UP, events.dynamicBoxes()),
    onScared: (n) => goalSys.bumpGoal('cats', n),
    onDone: markDone,
    spots: straySpotsV2(),
  });
  hillBusy = false;
  if (goalSys.doneKeys.size) {
    hill.restore(goalSys.doneKeys);
    strays.restore(goalSys.doneKeys);
  }

  // El Port: fish crates, terrace café set, moored boats, lighthouse beacon, kickabout & swell.
  const portL = portLayoutV2(built.map);
  {
    const portProps = new THREE.Group();
    const my = portL.groundY;
    const cx = portL.cratePos.x;
    const cz = portL.cratePos.z;
    const crate1 = box(2.6, 0.95, 2.0, M(0x8c6442, 0.85));
    crate1.position.set(cx, my + 0.475, cz);
    const crate2 = box(1.6, 0.5, 1.2, M(0x284c75, 0.85));
    crate2.position.set(cx - 0.3, my + 1.2, cz);
    portProps.add(crate1, crate2);
    built.grid.addBox({ x0: cx - 1.4, x1: cx + 1.4, z0: cz - 1.1, z1: cz + 1.1, minY: my, top: my + 1.45, kind: 'crates', district: 'port' });

    const cs = makeCafeSet(0x284c75);
    cs.position.set(portL.terraceLocal.x, my, portL.terraceLocal.z);
    portProps.add(cs);
    built.grid.addCircle({ x: portL.terraceLocal.x, z: portL.terraceLocal.z, r: 0.5, top: my + 0.8, kind: 'table', canPee: false, canWhirl: false, marked: false, district: 'port' });
    scene.add(collapseRig(portProps));
  }
  const marina = createMarinaLife({
    scene,
    hud,
    audio,
    telegraphs,
    feel,
    dog,
    human,
    humanSay,
    addBones: (n) => { bones += n; },
    completeGoal,
    bumpGoal: goalSys.bumpGoal,
    onDone: markDone,
    burst: particleSys.burst,
    offLeash: () => offLeash,
    canStartThreat: () => events.chaseFree() && !plazaBusy && !hillBusy && !gorgBusy && !rondaBusy && !fabricaBusy && !santpauBusy,
    onWet: () => { dog.wet = 1; },
    onHitDog: (vx, vz, vy = 2.5) => {
      dog.vx += vx;
      dog.vz += vz;
      dog.vy = Math.max(dog.vy, vy);
      dog.onGround = false;
    },
    layout: portL,
  });
  if (goalSys.doneKeys.size) marina.restore(goalSys.doneKeys);

  // Canal i Galeria (Gorg): streetball hoop prop, tramway, bridges, treat bag, Nala, and trolley rush.
  const gorgL = gorgLayoutV2(built.map);
  {
    const hoopGroup = new THREE.Group();
    const gy = gorgL.groundY;
    const hx = gorgL.hoopPos.x;
    const hz = gorgL.hoopPos.z;
    const post = box(0.18, 3.6, 0.18, M(0x3b444b, 0.6));
    post.position.set(hx + 0.5, gy + 1.8, hz);
    const board = box(0.08, 0.9, 1.35, M(0xf4f1ea, 0.7));
    board.position.set(hx + 0.35, gy + 3.3, hz);
    const rim = box(0.45, 0.06, 0.45, M(0xe67222, 0.5));
    rim.position.set(hx + 0.08, gy + 3.05, hz);
    hoopGroup.add(post, board, rim);
    built.grid.addCircle({ x: hx + 0.5, z: hz, r: 0.25, top: gy + 3.6, kind: 'pole', canPee: true, canWhirl: true, marked: false, district: 'gorg' });
    scene.add(collapseRig(hoopGroup));
  }
  const gorg = createGorgLife({
    scene,
    hud,
    audio,
    telegraphs,
    feel,
    dog,
    humanSay,
    addBones: (n) => { bones += n; },
    completeGoal,
    bumpGoal: goalSys.bumpGoal,
    onDone: markDone,
    burst: particleSys.burst,
    offLeash: () => offLeash,
    canStartThreat: () => events.chaseFree() && !plazaBusy && !hillBusy && !marinaBusy && !rondaBusy && !fabricaBusy && !santpauBusy,
    onHitDog: (vx, vz, vy = 2.3) => {
      dog.vx += vx;
      dog.vz += vz;
      dog.vy = Math.max(dog.vy, vy);
      dog.onGround = false;
    },
    layout: gorgL,
  });
  if (goalSys.doneKeys.size) gorg.restore(goalSys.doneKeys);

  // Ronda i Parc: skate quarter-pipe prop, trench traffic, Pont de vianants, park fetch, pipica 6 & scooters.
  const rondaL = rondaLayoutV2(built.map);
  {
    const skateGroup = new THREE.Group();
    const ry = rondaL.groundY;
    const rx = rondaL.skater.x;
    const rz = rondaL.skater.z + 10;
    const base = box(6.0, 0.35, 3.2, M(0xc4beb0, 0.85));
    base.position.set(rx, ry + 0.175, rz);
    const lip = box(6.0, 0.9, 1.4, M(0xa69f91, 0.85));
    lip.position.set(rx, ry + 0.625, rz + 0.9);
    const coping = box(6.1, 0.08, 0.14, M(0x3b444b, 0.5));
    coping.position.set(rx, ry + 1.09, rz + 0.25);
    skateGroup.add(base, lip, coping);
    built.grid.addBox({ x0: rx - 3.0, x1: rx + 3.0, z0: rz + 0.2, z1: rz + 1.6, minY: ry, top: ry + 1.15, kind: 'ramp', district: 'ronda' });
    scene.add(collapseRig(skateGroup));
  }
  const ronda = createRondaLife({
    scene,
    hud,
    audio,
    telegraphs,
    feel,
    dog,
    humanSay,
    addBones: (n) => { bones += n; },
    completeGoal,
    bumpGoal: goalSys.bumpGoal,
    onDone: markDone,
    burst: particleSys.burst,
    offLeash: () => offLeash,
    canStartThreat: () => events.chaseFree() && !plazaBusy && !hillBusy && !marinaBusy && !gorgBusy && !fabricaBusy && !santpauBusy,
    onHitDog: (vx, vz, vy = 2.3) => {
      dog.vx += vx;
      dog.vz += vz;
      dog.vy = Math.max(dog.vy, vy);
      dog.onGround = false;
    },
    layout: rondaL,
  });
  if (goalSys.doneKeys.size) ronda.restore(goalSys.doneKeys);

  // La Fàbrica: bread bag, kid's ball, Ferreteria shutter, chimney sniff, pipica 7 & delivery rush.
  const fabrica = createFabricaLife({
    scene,
    hud,
    audio,
    telegraphs,
    feel,
    dog,
    humanSay,
    addBones: (n) => { bones += n; },
    completeGoal,
    bumpGoal: goalSys.bumpGoal,
    onDone: markDone,
    burst: particleSys.burst,
    offLeash: () => offLeash,
    canStartThreat: () => events.chaseFree() && !plazaBusy && !hillBusy && !marinaBusy && !gorgBusy && !rondaBusy && !santpauBusy,
    onHitDog: (vx, vz, vy = 2.2) => {
      dog.vx += vx;
      dog.vz += vz;
      dog.vy = Math.max(dog.vy, vy);
      dog.onGround = false;
    },
    layout: fabricaLayoutV2(built.map),
  });
  if (goalSys.doneKeys.size) fabrica.restore(goalSys.doneKeys);

  // Sant Pau i Prim: bedsheet, accordion player, knife sharpener, pipica 8 & storm runoff.
  const santpau = createSantPauLife({
    scene,
    hud,
    audio,
    telegraphs,
    feel,
    dog,
    humanSay,
    addBones: (n) => { bones += n; },
    completeGoal,
    bumpGoal: goalSys.bumpGoal,
    onDone: markDone,
    burst: particleSys.burst,
    offLeash: () => offLeash,
    canStartThreat: () => events.chaseFree() && !plazaBusy && !hillBusy && !marinaBusy && !gorgBusy && !rondaBusy && !fabricaBusy,
    onHitDog: (vx, vz, vy = 2.0) => {
      dog.vx += vx;
      dog.vz += vz;
      dog.vy = Math.max(dog.vy, vy);
      dog.onGround = false;
    },
    layout: santpauLayoutV2(built.map),
  });
  if (goalSys.doneKeys.size) santpau.restore(goalSys.doneKeys);
  skySys.bindTargets({
    waterMat: built.waterMat,
    lampGlass: [],
    litWindowMat: new THREE.MeshStandardMaterial({ color: 0xffd27a }),
    underpassLight: new THREE.PointLight(0xffd27a, 0, 12),
    wetMats: [],
    phoneScreen: null,
    riderLights: events.riderLights,
  });

  const leash = new Leash(dog, human);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd9403a, roughness: 0.6 });
  const ropeRings = ropeRingCount(leash.N);
  const ropeCtl = new Float32Array(leash.N * 3);
  const ropeCenter = new Float32Array(ropeRings * 3);
  const ropeGeo = new THREE.BufferGeometry();
  const ropePosAttr = new THREE.BufferAttribute(new Float32Array(ropeRings * ROPE_SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const ropeNorAttr = new THREE.BufferAttribute(new Float32Array(ropeRings * ROPE_SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  ropeGeo.setAttribute('position', ropePosAttr);
  ropeGeo.setAttribute('normal', ropeNorAttr);
  ropeGeo.setIndex(new THREE.BufferAttribute(tubeIndex(ropeRings), 1));
  const rope = new THREE.Mesh(ropeGeo, ropeMat);
  rope.castShadow = true;
  rope.frustumCulled = false;
  rope.userData.noFade = true;
  scene.add(rope);

  let offLeash = false;
  // The fenced pipicàs: which one Millie is running in, and whether the human has sat down on its bench.
  const pipicas = pipicasV2(built.map);
  let pipIdx = -1;
  let humanSeated = false;
  const whirlDet = new WhirlDetector();
  const nearbyPoles = (x: number, z: number, r: number): Obstacle[] =>
    built.grid.circlesNear(x, z, r).filter((c) => c.obstacle).map((c) => c.obstacle!);
  // Cameras, with v1's rules (camera.ts). followYaw is the heading the follow camera looks
  // along; camYaw is the matching control frame (forward is (sin, -cos)), 0 for the street camera.
  let camMode: CamMode = 'street';
  let camYaw = 0;
  let controlYaw = 0;
  let followYaw = -Math.PI / 2;
  let camPitch = 1;
  let camZoom = 1;
  let camHandsOff = 0;
  let followBack = FOLLOW_BACK;
  let camSnap = true;
  const camPos = new THREE.Vector3(dog.x, dog.y + 8, dog.z + 11);
  const camLook = new THREE.Vector3(dog.x, dog.y + 0.6, dog.z);
  const camWantPos = new THREE.Vector3();
  const camWantLook = new THREE.Vector3();

  const camBtn = root.querySelector<HTMLButtonElement>('[data-camera]');
  const camLabel = () => (camMode === 'street'
    ? (camBtn?.dataset.camStreet ?? 'Cam: Street')
    : (camBtn?.dataset.camFollow ?? 'Cam: Follow'));
  const setCamMode = (m: CamMode) => {
    camMode = m;
    if (camBtn) camBtn.textContent = camLabel();
  };
  const toggleCam = () => setCamMode(camMode === 'street' ? 'follow' : 'street');
  camBtn?.addEventListener('click', toggleCam);
  setCamMode('street');

  // Wheel, - and = zoom in any camera.
  const zoomBy = (f: number) => { camZoom = Math.min(1.9, Math.max(0.55, camZoom * f)); };

  // Drag or [ ] to orbit (switching to the follow camera); the auto-follow waits while you look around.
  const orbitBy = (dYaw: number, dPitch = 0) => {
    if (camMode !== 'follow') { followYaw = -Math.PI / 2; setCamMode('follow'); }
    followYaw += dYaw;
    camPitch = Math.min(2.2, Math.max(0.45, camPitch + dPitch));
    camHandsOff = 2;
  };

  // Shorten the follow boom so walls don't come between the camera and Millie.
  const followSafeBack = (back: number) => {
    const cx = Math.cos(followYaw);
    const cz = Math.sin(followYaw);
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = dog.x - cx * back * t;
      const pz = dog.z - cz * back * t;
      const hit = built.grid.boxesNear(px, pz, 0.3).some((b) =>
        b.top > dog.y + 3 && px > b.x0 - 0.3 && px < b.x1 + 0.3 && pz > b.z0 - 0.3 && pz < b.z1 + 0.3);
      if (hit) return back * Math.max(0.25, (i - 1) / steps);
    }
    return back;
  };

  // v1's framing for an open booth: straight in front, pulled back to fit the screen.
  const frameBooth = (sx: number, sy: number, sz: number, spanW: number, minBack: number) => {
    const vw = host.clientWidth || 1;
    const vh = host.clientHeight || 1;
    const aspect = vw / vh;
    const portrait = vh > vw * 1.05;
    const compact = vw < 760 || vh < 520;
    const halfTanY = Math.tan(THREE.MathUtils.degToRad(camera.fov) * 0.5);
    const needZ = (spanW * 0.5) / (halfTanY * Math.max(0.32, aspect));
    const back = Math.max(minBack, needZ * (compact ? 1.12 : 1.0));
    const visH = 2 * back * halfTanY;
    const lookDrop = portrait ? visH * 0.16 : compact ? visH * 0.13 : 0;
    camWantPos.set(sx, Math.max(built.map.manifest.groundY + 1.25, sy + (compact ? 0.3 : 0)), sz + back);
    camWantLook.set(sx, sy - lookDrop, sz);
  };

  const updateCamera = (dt: number, moveHeld: boolean) => {
    const bf = booths.frame();
    if (bf) {
      camYaw = 0;
      frameBooth(bf.x, bf.y, bf.z, bf.span, bf.minBack);
    } else if (camMode === 'follow') {
      if (keys.has('BracketLeft')) orbitBy(-dt * 1.8);
      if (keys.has('BracketRight')) orbitBy(dt * 1.8);
      if (camHandsOff > 0) camHandsOff -= dt;
      else if (dog.speed > 0.4) {
        followYaw = angLerp(followYaw, dog.heading, Math.min(1, dt * followRecenterRate(dog.heading - followYaw)));
      }
      camYaw = followYaw + Math.PI / 2;
      const safe = followSafeBack(FOLLOW_BACK * camZoom);
      followBack = camSnap ? safe : easeBoom(followBack, safe, dt);
      const bx = dog.x - Math.cos(followYaw) * followBack;
      const bz = dog.z - Math.sin(followYaw) * followBack;
      const camFloor = sampleFloorV2(built.map, bx, bz, dog.y + 12);
      camWantPos.set(bx, Math.max(dog.y + 3.2 * camPitch * Math.sqrt(camZoom), camFloor + 1.2), bz);
      camWantLook.set(dog.x + Math.cos(followYaw) * 3, dog.y + 0.9, dog.z + Math.sin(followYaw) * 3);
    } else {
      camYaw = 0;
      camWantPos.set(dog.x, dog.y + 8.5 * camZoom, dog.z + 11.5 * camZoom);
      camWantLook.set(dog.x, dog.y + 0.6, dog.z - 2.0);
    }
    // Controls keep their yaw while a direction is held, easing toward the camera; snap when let go.
    if (!moveHeld || camSnap || camMode !== 'follow') controlYaw = camYaw;
    else controlYaw = easeYawToward(controlYaw, camYaw, camHandsOff > 0 ? dt * 6 : dt);
    if (camSnap) {
      camPos.copy(camWantPos);
      camLook.copy(camWantLook);
      camSnap = false;
    } else if (bf) {
      camPos.lerp(camWantPos, Math.min(1, 5 * dt));
      camLook.lerp(camWantLook, Math.min(1, 5 * dt));
    } else {
      const follow = camMode === 'follow';
      camPos.lerp(camWantPos, Math.min(1, (follow ? 10 : 8) * dt));
      camLook.lerp(camWantLook, Math.min(1, (follow ? 12 : 10) * dt));
    }
  };

  const keys = new Set<string>();
  const touchVec = { x: 0, z: 0 };
  let digPulse = 0;
  let drag: { id: number; x: number; y: number; moved: boolean } | null = null;
  const releaseAll = () => {
    keys.clear();
    booths.clearHeld();
    drag = null;
    touchVec.x = touchVec.z = 0;
    root.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach((b) => b.classList.remove('held'));
    root.querySelector('[data-stick]')?.classList.remove('sprinting');
    const knob = root.querySelector<HTMLElement>('[data-knob]');
    if (knob) knob.style.transform = '';
  };

  host.addEventListener('pointerdown', (e) => {
    if (e.target !== renderer.domElement) return;
    host.focus({ preventScroll: true });
    if (e.pointerType !== 'touch' && e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  });
  host.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) {
      drag.moved = true;
      try { renderer.domElement.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    }
    drag.x = e.clientX;
    drag.y = e.clientY;
    orbitBy(dx * 0.006, dy * 0.006);
  });
  const endDrag = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasTap = !drag.moved && e.type === 'pointerup';
    drag = null;
    if (wasTap) booths.tap(e.clientX, e.clientY, renderer.domElement, camera, dog);
  };
  host.addEventListener('pointerup', endDrag);
  host.addEventListener('pointercancel', endDrag);

  const teleportTo = (x: number, z: number, yHint?: number) => {
    const y = sampleFloorV2(built.map, x, z, yHint ?? dog.y);
    dog.x = x; dog.z = z; dog.y = y; dog.vx = 0; dog.vz = 0; dog.vy = 0; dog.onGround = true;
    human.x = x + 0.7; human.z = z + 1.8; human.y = y;
    offLeash = false;
    humanSeated = false;
    leash.reset(dog, human);
    camSnap = true;
    updateCamera(0, false);
  };

  let simTime = 0;
  let barkT = 0;
  let peeT = 0;
  let humanSpeed = 0;
  let dogInWater = false;
  let humanSwimming = false;
  let humanToldCold = false;
  // v1's pee meter: each mark costs a quarter, a drink refills it; quick marks build a streak.
  let pee = 0.8;
  let streak = 0;
  let streakT = 0;
  const humanActor = { x: 0, y: 0, z: 0, heading: 0, speed: 0 };
  const bubbleV = new THREE.Vector3();
  let digSfxCd = 0;

  const triggerBark = () => {
    barkT = 0.45;
    audio.bark();
    booths.bark(dog);
    life.bark();
    events.bark();
    plaza.bark();
    hill.bark();
    strays.bark();
    marina.bark();
    gorg.bark();
    ronda.bark();
    fabrica.bark();
    santpau.bark();
    particleSys.burst(dog.x + Math.cos(dog.heading) * 0.5, dog.y + 0.75, dog.z + Math.sin(dog.heading) * 0.5, 0xffb020, 5, 1.5, 1.2, 0.4, 2);
    hud.shout('WOOF!', 'plain');
  };

  const triggerMark = () => {
    if (peeT > 0 || !dog.onGround || dogInWater) return;
    if (pee < 0.2) {
      audio.whine();
      hud.banner('Out of pee: drink at a fountain', 'news');
      return;
    }
    pee = Math.max(0, pee - 0.25);
    peeT = 1.1;
    audio.pee();
    const spots = built.grid.circlesNear(dog.x, dog.z, 2.0);
    const target = spots.find((c) => c.canPee && !c.marked);
    if (!target) return;
    target.marked = true;
    marked++;
    streak = streakT > 0 ? streak + 1 : 1;
    streakT = 8;
    bones += streak;
    hud.shout(streak > 1 ? `MARKED x${streak}` : 'MARKED', 'good');
    goalSys.bumpGoal('mark', marked);
  };

  const doJump = () => {
    if (!dog.onGround || dogInWater || booths.focused()) return;
    dog.vy = JUMP_VY;
    dog.onGround = false;
    audio.jump();
  };

  // Sound, music and fullscreen (the toolbar).
  const soundBtn = root.querySelector<HTMLButtonElement>('[data-sound]');
  const setSound = (on: boolean) => {
    if (on) audio.enable();
    else {
      audio.disable();
      booths.podcast.stop();
    }
    if (soundBtn) {
      soundBtn.setAttribute('aria-pressed', String(on));
      soundBtn.textContent = on ? (soundBtn.dataset.labelOn ?? 'Sound on') : (soundBtn.dataset.labelOff ?? 'Sound off');
    }
  };
  soundBtn?.addEventListener('click', () => setSound(!audio.on));
  const booths = createBoothsV2({
    scene,
    map: built.map,
    root,
    host,
    hud,
    audio,
    completeGoal,
    setSound,
    getTimeMs: () => simTime * 1000,
  });
  const fs = createFullscreen({ root, host });

  // Leaving for the 2D street (train or metro) or a page (booths), keeping the locale,
  // the sound and the fullscreen mode.
  const localePrefix = root.dataset.localePrefix ?? '';
  const withLocale = (href: string) =>
    localePrefix && href.startsWith('/') && !href.startsWith(`${localePrefix}/`) && href !== localePrefix
      ? `${localePrefix}${href}`
      : href;
  let departing = false;
  const depart = (href: string, ride: 'train' | 'metro') => {
    if (departing) return;
    departing = true;
    releaseAll();
    booths.podcast.stop();
    if (ride === 'train') audio.trainHorn(); else audio.chime();
    const dest = new URL(withLocale(href), location.origin);
    if (audio.on) dest.searchParams.set('sound', '1');
    if (fs.mode !== 'off') dest.searchParams.set('fs', fs.mode);
    const label = ride === 'train' ? 'Boarding R1 · Back to 2D street…' : 'Metro L2 · Back to 2D street…';
    void playDepartureDoors(host, label, matchMedia('(prefers-reduced-motion: reduce)').matches, ride).then(() => {
      location.href = dest.pathname + dest.search + dest.hash;
    });
  };
  // Coming back with the browser's back button: the page may be restored from the cache.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    departing = false;
    host.querySelectorAll('.loading.depart').forEach((el) => el.remove());
  });

  const nearMetro = () => nearestAnchorV2(built.map, dog.x, dog.z, ['metro'], 9);
  const rideMetro = (n: number) => {
    const dest = METRO_STATIONS_V2[n];
    const target = dest && findAnchorV2(built.map, dest.id);
    if (!target) return;
    teleportTo(target.x, target.z - 4, built.map.manifest.groundY);
    hud.toast('Metro L2', dest.label, '#9b2d8f');
  };
  const triggerInteract = () => {
    const near = nearestAnchorV2(built.map, dog.x, dog.z, ['booth', 'metro', 'station'], 9);
    if (!near) return;
    if (near.kind === 'booth') {
      const href = BOOTH_HREFS[near.id];
      if (href) location.href = withLocale(href);
    } else if (near.kind === 'station') {
      depart('/?via=train', 'train');
    } else if (near.kind === 'metro') {
      depart('/?via=metro', 'metro');
    }
  };
  const restart = () => {
    events.reset();
    plaza.reset();
    hill.reset();
    marina.reset();
    gorg.reset();
    ronda.reset();
    fabrica.reset();
    santpau.reset();
    dog.carrying = null;
    teleportTo(defaultSpawn.x, defaultSpawn.z + 0.5, built.map.manifest.groundY);
  };

  // v1's key map. Keys drive the game only while the stage has focus; buttons inside it keep
  // Enter, Space and Tab for themselves.
  const onKey = (code: string, e?: KeyboardEvent) => {
    const repeat = e?.repeat ?? false;
    if (booths.onKey(code, e, repeat, simTime * 1000)) return;
    if (MOVE[code] || ['Space', 'Tab', 'Enter', 'ShiftLeft', 'ShiftRight'].includes(code)) e?.preventDefault();
    keys.add(code);
    if (repeat) return;
    switch (code) {
      case 'KeyV': doJump(); break;
      case 'KeyQ': case 'Delete': triggerMark(); break;
      case 'KeyE': triggerBark(); break;
      case 'KeyG': {
        const fx = dog.x + Math.cos(dog.heading) * 0.65;
        const fz = dog.z + Math.sin(dog.heading) * 0.65;
        if (dog.carrying) {
          if (!plaza.drop(fx, fz) && !marina.drop(fx, fz) && !gorg.drop(fx, fz) && !ronda.drop(fx, fz) && !fabrica.drop(fx, fz)) santpau.drop(fx, fz);
        } else if (!plaza.pickup() && !marina.pickup() && !gorg.pickup() && !ronda.pickup() && !fabrica.pickup()) {
          santpau.pickup();
        }
        break;
      }
      case 'KeyC': toggleCam(); break;
      case 'Tab': hud.toggleGoals(); break;
      case 'KeyM': minimap.toggle(); break;
      case 'KeyN': void booths.panels.nextSong(); break;
      case 'KeyX': booths.toggleNear(dog); break;
      case 'Minus': case 'NumpadSubtract': zoomBy(1.15); break;
      case 'Equal': case 'NumpadAdd': zoomBy(1 / 1.15); break;
      case 'BracketLeft': case 'BracketRight': orbitBy(0); break;
      case 'Digit1': case 'Digit2': case 'Digit3': {
        const n = Number(code.slice(5)) - 1;
        if (nearMetro()) rideMetro(n);
        else skySys.applySky((['day', 'rain', 'night'] as const)[n]);
        break;
      }
      case 'KeyR': restart(); break;
      case 'Escape':
        if (minimap.enlarged) minimap.toggle(false);
        else if (booths.escape()) break;
        else if (fs.full) fs.setFull(false);
        else host.blur();
        break;
      case 'Enter': case 'NumpadEnter': triggerInteract(); break;
    }
  };
  host.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t !== host && !(t.closest('button') && !['Enter', 'NumpadEnter', 'Space', 'Tab'].includes(e.code))) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Tab' && e.shiftKey) return;
    onKey(e.code, e);
  });
  const onKeyUp = (code: string) => {
    keys.delete(code);
    booths.onKeyUp(code);
  };
  host.addEventListener('keyup', (e) => onKeyUp(e.code));
  // The HUD's prompt pills are tappable: they press their key.
  hud.onPrompt = (k) => {
    const code = ({ X: 'KeyX', Enter: 'Enter', E: 'KeyE', G: 'KeyG', Space: 'Space', 1: 'Digit1', 2: 'Digit2', 3: 'Digit3' } as Record<string, string>)[k];
    if (!code) return;
    if (code === 'Space') digPulse = Math.max(digPulse, 0.3);
    onKey(code);
    onKeyUp(code);
  };
  // After clicking a toolbar button, hand the keyboard straight back to the game.
  host.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b && host.contains(b) && !b.closest('[data-touch]') && e.detail > 0) host.focus({ preventScroll: true });
  });
  host.addEventListener('blur', releaseAll);
  window.addEventListener('blur', releaseAll);
  host.addEventListener('wheel', (e) => {
    // Only while playing, so the page still scrolls past the game.
    if (!host.contains(document.activeElement) && !fs.full) return;
    e.preventDefault();
    zoomBy(Math.exp(e.deltaY * 0.0012));
  }, { passive: false });
  // ?walktest drives the game straight away, so take focus (and drop the "Click to play" hint).
  if (walktest) host.focus({ preventScroll: true });

  root.querySelector<HTMLButtonElement>('[data-restart]')?.addEventListener('click', restart);

  // Touch: v1's virtual stick, action buttons and toolbar menu (same markup in Walk3D.astro).
  if (matchMedia('(pointer: coarse), (hover: none)').matches) root.classList.add('has-touch');
  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') root.classList.add('has-touch');
  });
  const menuBtn = root.querySelector<HTMLButtonElement>('[data-tb-menu]');
  const setMenu = (open: boolean) => menuBtn?.setAttribute('aria-expanded', String(open));
  menuBtn?.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  root.querySelectorAll('[data-restart], [data-fs]').forEach((b) => b.addEventListener('click', () => setMenu(false)));
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as Element | null)?.closest?.('.toolbar')) setMenu(false);
  });
  const stick = root.querySelector<HTMLElement>('[data-stick]');
  const knob = root.querySelector<HTMLElement>('[data-knob]');
  if (stick && knob) {
    let id: number | null = null;
    const move = (e: PointerEvent) => {
      const r = stick.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let dx = (e.clientX - cx) / (r.width / 2);
      let dy = (e.clientY - cy) / (r.height / 2);
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      touchVec.x = dx;
      touchVec.z = dy;
      knob.style.transform = `translate(${dx * 28}px, ${dy * 28}px)`;
      const sprint = l > 0.82;
      if (sprint) keys.add('ShiftLeft'); else keys.delete('ShiftLeft');
      stick.classList.toggle('sprinting', sprint);
    };
    stick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      id = e.pointerId;
      try { stick.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      move(e);
    });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      touchVec.x = touchVec.z = 0;
      knob.style.transform = '';
      keys.delete('ShiftLeft');
      stick.classList.remove('sprinting');
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
  }
  root.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach((b) => {
    const code = b.dataset.touch!;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { b.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      b.classList.add('held');
      if (code === 'Space') digPulse = Math.max(digPulse, 0.28);
      onKey(code);
    });
    const up = () => { b.classList.remove('held'); onKeyUp(code); };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
  });

  const resize = () => {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();

  const loadingEl = host.querySelector<HTMLElement>('.loading');
  if (loadingEl) loadingEl.classList.add('done');

  const perfEl = document.createElement('div');
  if (walktest) {
    perfEl.className = 'perf';
    host.appendChild(perfEl);
  }

  let stepCount = 0;
  let lastShake = { x: 0, y: 0 };

  const stepPhysics = (rawDt: number) => {
    const fStep = feel.step(rawDt);
    lastShake = { x: fStep.shakeX, y: fStep.shakeY };
    const dt = rawDt * fStep.simScale;
    telegraphs.beginFrame();
    stepCount++;
    simTime += dt;
    barkT = Math.max(0, barkT - dt);
    peeT = Math.max(0, peeT - dt);

    digPulse = Math.max(0, digPulse - dt);
    let ix = touchVec.x;
    let iz = touchVec.z;
    for (const [k, [dx, dz]] of Object.entries(MOVE)) {
      if (keys.has(k)) { ix += dx; iz += dz; }
    }
    if (booths.anyOpen()) ix = iz = 0;
    let len = Math.hypot(ix, iz);
    if (len < 0.05) {
      ix = iz = 0;
      len = 0;
    } else if (len > 1) {
      ix /= len;
      iz /= len;
    }
    dog.digging = (keys.has('Space') || digPulse > 0) && dog.onGround && !dogInWater;

    const c = Math.cos(controlYaw);
    const s = Math.sin(controlYaw);
    const wx = ix * c - iz * s;
    const wz = ix * s + iz * c;

    const speedBoost = offLeash ? 1.35 : 1;
    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const surfMul = dogInWater ? 0.52 : sampleSurfaceV2(built.map, dog.x, dog.z, dog.y) === 'sand' ? 0.82 : 1;
    const targetSpeed = dog.digging ? DIG_SPEED : (running ? RUN : WALK) * speedBoost * surfMul;
    const tvx = wx * targetSpeed;
    const tvz = wz * targetSpeed;
    dog.vx += (tvx - dog.vx) * Math.min(1, 14 * dt);
    dog.vz += (tvz - dog.vz) * Math.min(1, 14 * dt);

    dog.x += dog.vx * dt;
    dog.z += dog.vz * dt;
    collideFreeWalkV2(built.grid, built.map, dog, DOG_R, dog.y, STEP_UP, events.dynamicBoxes());

    const groundUnder = sampleFloorV2(built.map, dog.x, dog.z, dog.y);
    const surf = sampleSurfaceV2(built.map, dog.x, dog.z, dog.y);
    const waterY = sampleWaterV2(built.map, dog.x, dog.z, dog.y);
    const wasInWater = dogInWater;
    dogInWater = waterY !== null && waterY - groundUnder > SWIM_DEPTH;
    if (dogInWater && !wasInWater) audio.splash({ x: dog.x, z: dog.z });
    if (waterY !== null) {
      if (dog.wet < 1 && Math.random() < dt * 8 && dog.speed > 0.5) {
        particleSys.burst(dog.x, waterY + 0.1, dog.z, 0xcfeeff, 3, 1, 1.5, 0.4, 6);
      }
      if (dog.wet < 0.1) audio.splash({ x: dog.x, z: dog.z });
      dog.wet = 1;
    } else if (dog.wet > 0) {
      dog.wet = Math.max(0, dog.wet - dt * 0.25);
      if (dog.wet > 0.2 && dog.wet < 0.23 && dog.speed < 0.5) {
        particleSys.burst(dog.x, dog.y + 0.5, dog.z, 0xcfeeff, 18, 2.5, 1.5, 0.5, 6);
        hud.say('dog', 'Shake shake', 1);
      }
    }
    // Swimming, she floats at the surface; otherwise she stands on the ground (or the sea floor).
    const floorY = dogInWater && waterY !== null ? waterY - SWIM_SINK : groundUnder;
    if (dog.vy > 0 || !dog.onGround || dog.y - floorY > STEP_UP) {
      // In the air: a jump, or a drop taller than a curb.
      dog.vy -= GRAVITY * dt;
      dog.y += dog.vy * dt;
      if (dog.y <= floorY) {
        dog.y = floorY;
        dog.vy = 0;
        if (!dog.onGround) audio.land();
        dog.onGround = true;
      } else {
        dog.onGround = false;
      }
    } else if (floorY > dog.y && floorY - dog.y <= STEP_UP) {
      dog.y = floorY;
    } else {
      dog.y += (floorY - dog.y) * Math.min(1, 16 * dt);
    }

    // Digging on the beach: the sand scrapes, and a mound gives up its find.
    if (dog.digging) {
      digSfxCd -= dt;
      if (digSfxCd <= 0 && surf === 'sand') {
        audio.dig();
        digSfxCd = 0.32 + Math.random() * 0.18;
      }
      for (const m of mounds) {
        if (m.dug || Math.hypot(m.x - dog.x, m.z - dog.z) >= 1.3) continue;
        m.dug = true;
        m.loot.visible = true;
        m.mesh.scale.y = 0.12;
        markDone(`find:${m.index}`);
        audio.dig();
        audio.pickup();
        digSfxCd = 0.5;
        hud.toast('Dug up', m.label, '#ffb020');
        bones += 3;
        goalSys.bumpGoal('finds', countDone('find:'));
      }
    } else {
      digSfxCd = 0;
    }

    // Hurdles: cleared by jumping over them.
    if (!dog.onGround) {
      for (const h of hurdles) {
        if (h.cleared || Math.abs(dog.x - h.x) >= 0.3 || Math.abs(dog.z - h.z) >= 0.7 || dog.y <= h.y + 0.35) continue;
        h.cleared = true;
        markDone(`hurdle:${h.index}`);
        hud.shout('HUP!', 'good');
        audio.pickup();
        goalSys.bumpGoal('hurdles', countDone('hurdle:'));
      }
    }

    dog.speed = Math.hypot(dog.vx, dog.vz);
    if (dog.speed > 0.25) {
      const targetHeading = Math.atan2(dog.vz, dog.vx);
      dog.heading = angLerp(dog.heading, targetHeading, Math.min(1, 12 * dt));
    }

    // Pipicà gate (as in v1): off the leash inside the fence, clipped back on the moment she leaves.
    const inP = pipicaAtV2(pipicas, dog.x, dog.z);
    if (inP >= 0 && !offLeash) {
      offLeash = true;
      pipIdx = inP;
      hud.shout('OFF LEASH!', 'good');
      audio.pickup();
    } else if (inP < 0 && offLeash) {
      offLeash = false;
      humanSeated = false;
      if (Math.hypot(dog.x - human.x, dog.z - human.z) > leash.rest * 1.1) {
        // She left some other way than past the bench: the human catches up first.
        human.x = dog.x - Math.cos(dog.heading) * 1.5;
        human.z = dog.z - Math.sin(dog.heading) * 1.5;
        collideFreeWalkV2(built.grid, built.map, human, HUMAN_R, dog.y + 0.3, STEP_UP, events.dynamicBoxes());
        human.y = sampleFloorV2(built.map, human.x, human.z, dog.y + 0.3);
      }
      leash.reset(dog, human);
      humanSay('Leash back on!', 1.4);
      audio.click();
    }

    // Human follows Millie comfortably outside tight leash slack
    const hdx = dog.x - human.x;
    const hdz = dog.z - human.z;
    const dist = Math.hypot(hdx, hdz);
    humanSpeed = 0;
    if (offLeash && pipicas[pipIdx]) {
      // Wait on the bench by the pipicà's gate.
      const b = pipicas[pipIdx].bench;
      const bd = Math.hypot(b.x - human.x, b.z - human.z);
      // Near the bench they walk through its collider (see onBench below) and sit down.
      if (!humanSeated && bd > 0.3) {
        const sp = Math.min(HUMAN_WALK, bd * 2.5);
        humanSpeed = sp;
        human.x += ((b.x - human.x) / bd) * sp * dt;
        human.z += ((b.z - human.z) / bd) * sp * dt;
        human.heading = angLerp(human.heading, Math.atan2(b.z - human.z, b.x - human.x), Math.min(1, 8 * dt));
      } else {
        humanSeated = true;
        human.x += (b.x - human.x) * Math.min(1, 10 * dt);
        human.z += (b.z - human.z) * Math.min(1, 10 * dt);
        human.heading = angLerp(human.heading, b.heading, Math.min(1, 8 * dt));
      }
    } else if (human.stumbleT > 0) {
      human.stumbleT = Math.max(0, human.stumbleT - dt);
      human.x += human.vx * dt;
      human.vx *= Math.max(0, 1 - dt * 5);
    } else if (events.chase?.kind !== 'neteja' && !offLeash && dist > 2.4) {
      const maxSp = humanSwimming ? HUMAN_SWIM_SPEED : events.chase?.kind === 'correfoc' ? 3.4 : HUMAN_WALK;
      const sp = Math.min(maxSp, (dist - 2.4) * 1.8);
      humanSpeed = sp;
      human.x += (hdx / dist) * sp * dt;
      human.z += (hdz / dist) * sp * dt;
      human.heading = angLerp(human.heading, Math.atan2(hdz, hdx), Math.min(1, 8 * dt));
    }
    // Sitting, or just getting up, the human is inside the bench's collider: let them walk off it.
    const onBench = humanSeated || (pipicas[pipIdx] !== undefined
      && Math.hypot(pipicas[pipIdx].bench.x - human.x, pipicas[pipIdx].bench.z - human.z) < 1.25);
    if (!onBench) collideFreeWalkV2(built.grid, built.map, human, HUMAN_R, human.y, STEP_UP, events.dynamicBoxes());
    {
      const hGround = sampleFloorV2(built.map, human.x, human.z, human.y);
      const hWater = sampleWaterV2(built.map, human.x, human.z, human.y);
      const wasSwimming = humanSwimming;
      humanSwimming = hWater !== null && hWater - hGround > HUMAN_SWIM_DEPTH;
      if (humanSwimming && !wasSwimming) {
        audio.splash({ x: human.x, z: human.z });
        if (!humanToldCold) {
          humanSay(['Wait up, I’m swimming!', 'Hold on, coming in!', 'Brrr, okay, I’m swimming!'][Math.floor(Math.random() * 3)], 2.0);
          humanToldCold = true;
        }
      } else if (hWater === null || hWater - hGround < 0.2) {
        humanToldCold = false;
      }
      human.y = humanSwimming && hWater !== null ? hWater - HUMAN_SWIM_SINK : hGround;
    }

    // Pee: streaks run out, and a drink at a fountain or the bowl refills it.
    if (streakT > 0) streakT -= dt;
    else streak = 0;
    for (const f of fountains) {
      if (pee < 0.97 && Math.hypot(f.x - dog.x, f.z - dog.z) < 1.0) {
        pee = 1;
        audio.slurp();
        hud.shout('SLURP', 'plain');
      }
    }

    life.update(dt, simTime, skySys.getMode());
    plazaBusy = plaza.chasing();
    hillBusy = hill.busy();
    marinaBusy = marina.busy();
    gorgBusy = gorg.busy();
    rondaBusy = ronda.busy();
    fabricaBusy = fabrica.busy();
    santpauBusy = santpau.busy();
    events.update(dt, simTime, skySys.getMode());
    plaza.update(dt, simTime);
    hill.update(dt, simTime);
    strays.update(dt, simTime);
    marina.update(dt, simTime);
    gorg.update(dt, simTime);
    ronda.update(dt, simTime);
    fabrica.update(dt, simTime);
    santpau.update(dt, simTime);
    particleSys.update(dt);

    // R1 train movement & station dwell
    if (trainStopTimer > 0) {
      trainStopTimer = Math.max(0, trainStopTimer - dt);
      const openAmt = Math.sin((1 - trainStopTimer / 3.5) * Math.PI);
      for (const door of train.doors) {
        const z0 = door.userData.z0 as number;
        door.position.z = z0 + Math.sign(z0) * 0.45 * openAmt;
      }
    } else {
      const prevX = trainX;
      trainX += trainDir * 18 * dt;
      if (!trainStoppedAtStation && ((trainDir > 0 && prevX <= stationX && trainX >= stationX) || (trainDir < 0 && prevX >= stationX && trainX <= stationX))) {
        trainX = stationX;
        trainStopTimer = 3.5;
        trainStoppedAtStation = true;
      }
      if (trainDir > 0 && trainX > 660) {
        trainDir = -1;
        trainStoppedAtStation = false;
      } else if (trainDir < 0 && trainX < -420) {
        trainDir = 1;
        trainStoppedAtStation = false;
      }
    }

    if (!offLeash) {
      const obs = nearbyPoles(dog.x, dog.z, 6);
      const humanPoles = nearbyPoles(human.x, human.z, 2.5);
      const subDt = dt / 2;
      for (let k = 0; k < 2; k++) {
        leash.step(dog, human, obs, subDt);
        applyTug(leash, dog, human, {
          dogMass: 1, humanMass: 4, dogPulling: len > 0, planted: false, dt: subDt, poles: humanPoles,
        });
        capStretch(leash, dog, human, 1, 4);
        if (whirlDet.update(leash, human, subDt)) {
          finishGoal('whirl', 3, 'POLE WHIRL!');
        }
      }
    }

    // Update current goal area from Millie's district
    const curDist = built.map.districts.find(
      (d) => dog.x >= d.bounds.x0 && dog.x <= d.bounds.x1 && dog.z >= d.bounds.z0 && dog.z <= d.bounds.z1,
    );
    if (curDist) goalSys.setArea(v2DistrictToArea(curDist.id));

    // Proximity goals
    const pier = findAnchorV2(built.map, 'pier');
    if (pier && Math.abs(dog.x - pier.x) < 10 && dog.z < -178) {
      finishGoal('pier', 3, 'Pont del Petroli!');
    }

    // Prompts (tappable pills, as in v1) and the banner.
    const prompts: { key: string; label: string }[] = [];
    const bp = booths.prompt(dog);
    if (bp) prompts.push(bp);
    const nearPrompt = booths.focused() ? null : nearestAnchorV2(built.map, dog.x, dog.z, ['booth', 'metro', 'station'], 9);
    if (nearPrompt?.kind === 'booth') {
      prompts.push({ key: 'Enter', label: `Visit ${nearPrompt.label}` });
    } else if (nearPrompt?.kind === 'metro') {
      prompts.push({ key: 'Enter', label: 'Metro to 2D street' });
      METRO_STATIONS_V2.forEach((m, i) => {
        if (m.id !== nearPrompt.id) prompts.push({ key: String(i + 1), label: `Metro to ${m.label}` });
      });
    } else if (nearPrompt?.kind === 'station') {
      prompts.push({ key: 'Enter', label: 'Ride train to 2D street' });
    }
    if (!booths.focused() && mounds.some((m) => !m.dug && Math.hypot(m.x - dog.x, m.z - dog.z) < 1.8)) prompts.push({ key: 'Space', label: 'Dig' });
    if (!booths.focused()) {
      prompts.push(...events.prompts());
      const pp = plaza.prompt();
      if (pp) prompts.push({ key: 'G', label: pp });
      const pb = plaza.barkPrompt();
      if (pb) prompts.push({ key: 'E', label: pb });
      const hp = hill.prompt();
      if (hp) prompts.push(hp);
      const mp = marina.prompt();
      if (mp) prompts.push(mp);
      const gp = gorg.prompt();
      if (gp) prompts.push({ key: 'G', label: gp });
      const gb = gorg.barkPrompt();
      if (gb) prompts.push({ key: 'E', label: gb });
      const rp = ronda.prompt();
      if (rp) prompts.push({ key: 'G', label: rp });
      const rb = ronda.barkPrompt();
      if (rb) prompts.push({ key: 'E', label: rb });
      const fp = fabrica.prompt();
      if (fp) prompts.push({ key: 'G', label: fp });
      const fb = fabrica.barkPrompt();
      if (fb) prompts.push({ key: 'E', label: fb });
      const sp = santpau.prompt();
      if (sp) prompts.push({ key: 'G', label: sp });
      const sb = santpau.barkPrompt();
      if (sb) prompts.push({ key: 'E', label: sb });
    }
    hud.prompts(prompts);
    hud.banner(booths.banner() ?? events.banner() ?? hill.banner() ?? marina.banner() ?? gorg.banner() ?? ronda.banner() ?? fabrica.banner() ?? santpau.banner());

    hud.update(dt);
    updateCamera(dt, len > 0);
  };

  const renderFrame = (dt: number) => {
    dogM.group.position.set(dog.x, dog.y, dog.z);
    dogM.group.rotation.y = -dog.heading + Math.PI / 2;
    dogM.animate(simTime, {
      speed: dog.speed,
      dig: dog.digging,
      peeing: peeT > 0,
      wag: offLeash ? 1 : 0.4,
      air: !dog.onGround,
      swim: dogInWater,
      barkT,
    });
    dogShadow.position.set(dog.x, sampleFloorV2(built.map, dog.x, dog.z, dog.y) + 0.02, dog.z);
    for (const m of mounds) if (m.dug && m.loot.visible) m.loot.rotation.y += dt * 2;

    humanM.group.position.set(human.x, human.y, human.z);
    humanM.group.rotation.y = -human.heading + Math.PI / 2;
    humanM.animate(simTime, {
      speed: humanSpeed,
      pose: humanSwimming ? 'swim' : human.stumbleT > 0 ? 'stumble' : humanSeated ? 'sit' : events.chase?.kind === 'neteja' ? 'phone' : 'walk',
      scared: !!events.chase || plaza.chasing() || hill.busy() || marina.busy() || gorg.busy() || ronda.busy() || fabrica.busy() || santpau.busy(),
    });
    humanShadow.visible = !humanSwimming;
    humanShadow.position.set(human.x, human.y + 0.02, human.z);
    dogShadow.visible = !dogInWater;

    // Night lamp light pool: place 6 lights on closest lampSpots at night
    if (skySys.getMode() === 'night' && lampDistances.length > 0) {
      for (let i = 0; i < lampDistances.length; i++) {
        const s = lampDistances[i].spot;
        const dx = s.x - dog.x;
        const dz = s.z - dog.z;
        lampDistances[i].d2 = dx * dx + dz * dz;
      }
      lampDistances.sort((a, b) => a.d2 - b.d2);
      for (let i = 0; i < lampPool.length; i++) {
        if (i < lampDistances.length) {
          lampPool[i].position.copy(lampDistances[i].spot);
          lampPool[i].intensity = 12;
        } else {
          lampPool[i].intensity = 0;
        }
      }
    } else {
      for (let i = 0; i < lampPool.length; i++) lampPool[i].intensity = 0;
    }

    // R1 train positioning & visibility culling
    const trackZ = trainDir > 0 ? (built.map.manifest.tracks[0] ?? 22) : (built.map.manifest.tracks[1] ?? 26);
    trainObj.position.set(trainX, built.map.manifest.groundY + 0.16, trackZ);
    trainObj.rotation.y = trainDir > 0 ? 0 : Math.PI;
    trainObj.visible = Math.abs(trainX - dog.x) < 180 && Math.abs(trackZ - dog.z) < 140;

    // Ambient pedestrians ping-pong patrol with distance culling
    for (let i = 0; i < pedestrians.length; i++) {
      const p = pedestrians[i];
      const span = Math.hypot(p.x1 - p.x0, p.z1 - p.z0);
      const travel = (simTime * p.speed + p.phase * span) % (2 * span);
      const forward = travel <= span;
      const u = forward ? travel / span : (2 * span - travel) / span;
      const px = p.x0 + (p.x1 - p.x0) * u;
      const pz = p.z0 + (p.z1 - p.z0) * u;
      const visible = Math.hypot(px - dog.x, pz - dog.z) < 55;
      p.group.visible = visible;
      if (visible) {
        const heading = Math.atan2(forward ? p.z1 - p.z0 : p.z0 - p.z1, forward ? p.x1 - p.x0 : p.x0 - p.x1);
        p.group.position.set(px, p.y, pz);
        p.group.rotation.y = -heading + Math.PI / 2;
        p.model.animate(simTime + p.phase, { speed: p.speed, pose: 'walk' });
      }
    }

    rope.visible = !offLeash;
    if (!offLeash) {
      const pts = leash.pts;
      for (let i = 0; i < leash.N; i++) {
        ropeCtl[i * 3] = pts[i].x;
        ropeCtl[i * 3 + 1] = dog.y + (human.y - dog.y) * (i / (leash.N - 1)) + 0.38 - Math.sin((i / (leash.N - 1)) * Math.PI) * 0.25;
        ropeCtl[i * 3 + 2] = pts[i].z;
      }
      sampleCatmullRom(ropeCtl, leash.N, ropeCenter, ropeRings);
      writeTube(ropeCenter, ropeRings, 0.022, ropePosAttr.array as Float32Array, ropeNorAttr.array as Float32Array);
      ropePosAttr.needsUpdate = true;
      ropeNorAttr.needsUpdate = true;
      ropeGeo.computeBoundingSphere();
    }

    camera.position.copy(camPos);
    camera.position.x += lastShake.x;
    camera.position.y += lastShake.y;
    camera.lookAt(camLook);

    fadeUniforms.uFadeA.value.copy(camPos);
    fadeUniforms.uFadeB.value.set(dog.x, dog.y + 0.5, dog.z);
    fadeUniforms.uFadeC.value.set(human.x, human.y, human.z);
    applyNearFade(scene);

    skySys.followTarget(camLook);
    skySys.updateRain(dt, camLook);
    streamer.update(dog.x, dog.z);
    minimap.draw(dog, human, camYaw, events.threatMarkers());

    humanActor.x = human.x;
    humanActor.y = human.y;
    humanActor.z = human.z;
    humanActor.heading = human.heading;
    humanActor.speed = humanSpeed;
    booths.update(dt, simTime, dog, humanActor, camPos, {
      offLeash, taut: leash.taut, barkT, sky: skySys.getMode(),
    });

    // Speech bubbles follow whoever is talking.
    const place = (id: string, x: number, y: number, z: number) => {
      if (!hud.hasBubble(id)) return;
      bubbleV.set(x, y, z).project(camera);
      const w = host.clientWidth;
      const h = host.clientHeight;
      hud.placeBubble(id, (bubbleV.x * 0.5 + 0.5) * w, (-bubbleV.y * 0.5 + 0.5) * h, bubbleV.z < 1 && bubbleV.z > -1);
    };
    place('dog', dog.x, dog.y + 0.9, dog.z);
    place('human', human.x, human.y + (humanSwimming ? 1.15 : 2.1), human.z);
    for (const b of life.bubbles()) place(b.id, b.x, b.y, b.z);
    for (const b of events.bubbles()) place(b.id, b.x, b.y, b.z);
    for (const b of plaza.bubbles()) place(b.id, b.x, b.y, b.z);
    for (const b of hill.bubbles()) place(b.id, b.x, b.y, b.z);
    for (const b of marina.bubbles()) place(b.id, b.x, b.y, b.z);
    for (const b of gorg.bubbles()) place(b.id, b.x, b.y, b.z);
    for (const b of ronda.bubbles()) place(b.id, b.x, b.y, b.z);
    for (const b of fabrica.bubbles()) place(b.id, b.x, b.y, b.z);
    for (const b of santpau.bubbles()) place(b.id, b.x, b.y, b.z);
    hud.setVitals({ phones: human.phones, bones, pee, marked: Math.min(5, marked), streak, zoomies: 0, zoomMode: offLeash ? 'free' : 'normal', time: simTime });

    renderer.render(scene, camera);

    if (walktest && stepCount % 10 === 0) {
      const info = renderer.info.render;
      const distLabel = built.map.districts.find(
        (d) => dog.x >= d.bounds.x0 && dog.x <= d.bounds.x1 && dog.z >= d.bounds.z0 && dog.z <= d.bounds.z1,
      )?.label ?? 'Outside';
      perfEl.textContent = `v2 · ${info.calls} calls · ${Math.round(info.triangles / 1000)}k tris · build ${Math.round(buildMs)} ms · ${distLabel}`;
    }
  };

  if (walktest) {
    (window as unknown as { __walk: unknown }).__walk = {
      version: 'v2',
      dog,
      human,
      leash,
      grid: built.grid,
      goals,
      get area() { return goalSys.getArea(); },
      get offLeash() { return offLeash; },
      pipicas,
      get humanSeated() { return humanSeated; },
      lampCount: built.lampSpots.length,
      map: built.map,
      camera,
      hud,
      key: (code: string, down: boolean) => { if (down) keys.add(code); else keys.delete(code); },
      tick: (frames: number) => {
        for (let i = 0; i < frames; i++) stepPhysics(1 / 60);
        renderFrame(1 / 60);
      },
      teleport: (x: number, z: number) => {
        teleportTo(x, z);
        renderFrame(1 / 60);
      },
      collide: (p: { x: number; z: number }, r = DOG_R, y = dog.y) => {
        collideFreeWalkV2(built.grid, built.map, p, r, y, STEP_UP, events.dynamicBoxes());
        return p;
      },
      dimoni: events.dimoni,
      tabalers: events.tabalers,
      get chase() { return events.chase; },
      startChase: events.startChase,
      fishBucket: events.fishBucket,
      gullThreat: events.gullThreat,
      get sweeper() { return events.sweeper; },
      get correfocX() { return events.correfocX; },
      beachDevils: events.beachDevils,
      riders: events.riders,
      plaza,
      hill,
      strays,
      marina,
      gorg,
      ronda,
      fabrica,
      santpau,
      render: () => renderer.render(scene, camera),
      get info() { return renderer.info.render; },
    };
  }

  // Run only while the game is on screen and the tab is visible (as in v1).
  let onScreen = true;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting || fs.full; }).observe(host);
  let prev = performance.now();
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    if (!onScreen || document.hidden) {
      prev = now;
      return;
    }
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    stepPhysics(dt);
    renderFrame(dt);
  };
  requestAnimationFrame(loop);

  // Arriving from the 2D street: keep its sound and fullscreen mode, then tidy the URL.
  if (searchParams.get('sound') === '1' && !audio.on) setSound(true);
  if (viaTrain || viaMetro) {
    const fsWanted = searchParams.get('fs');
    fs.restoreFs(fsWanted);
    hud.toast(viaMetro ? 'Up from the metro' : 'Arrived at Estació', fsWanted === 'screen' && fs.canRealFs ? 'Welcome to the 3D seafront! Press any key for fullscreen.' : 'Welcome to the 3D seafront!');
    host.focus({ preventScroll: true });
    if (!walktest) {
      searchParams.delete('via');
      searchParams.delete('sound');
      searchParams.delete('fs');
      const qs = searchParams.toString();
      history.replaceState(null, '', location.pathname + (qs ? `?${qs}` : '') + location.hash);
    }
  }
}
