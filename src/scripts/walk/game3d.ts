/*
  Path of Leash Resistance in 3D: a walk along a Catalan seafront town.
  Millie pulls her human around town, through the rail underpass and out
  along the Rambla, the beach and the old pier. The leash, the
  human's moods and the pole whirl follow the real game's rules (leash.ts).
*/
import { gameTextMisses, setGameLocale, t } from '../../i18n/game';
import * as THREE from 'three';
import { waterUniforms } from './waterShaders';
import { inUnderpass, underpassAt } from './underpassGeom';
import { COVER, SEA_ROAD, betweenWalls, inRoad, roadAt, roadCamera, roadDrop, roadSpot } from './seaRoadGeom';
import { TUNNEL_SEEN } from './underpass';
import { foliageUniforms } from './foliage';
import { CoriolisSimulator, type SimKey, type SimCommand } from '../coriolis/sim';
import { WalkAudio, STEM_GROUPS } from './audio';
import { Hud } from './hud';
import { exemptPersonShadows, updatePersonShadows } from './personShadows';
import { PEOPLE } from './models';
import { FALL_TIME } from './fall';
import { gatherBodies, pushOut, stepAside, touching } from './solid';
import { Squeeze } from './squeeze';
import { updateDetailCull } from './detailCull';
import { Occlusion, occludersFor } from './occlusion';
import { SEAFRONT_LAYOUT, solidBlocks } from './layout';
import { createPersonBlobs } from './personBlobs';
import { createParticles } from './particles';
import { createSkySystem } from './sky';
import { createPostFx } from './postfx';
import { createGoalSystem } from './goals';
import { shutIn, wayOut } from './pocket';
import { Trail, alongLeash, clearLine, wayRound } from './trail';
import { createBoothPanels } from './boothPanels';
import { createArcadeLife } from './arcadeLife';
import { lookFrom } from './inView';
import { createBoothLife } from './boothLife';
import { ArcadeTofu } from './arcadeTofu';
import { TelegraphPool, FeelState, inRing } from './telegraph';
import {
  Leash, applyTug, capStretch, WhirlDetector, whirlBudget, type Obstacle,
  YANK_TIME, YANK_SHORTEN, YANK_REACT, YANK_HUMAN_MASS, yankRest, yankReact, reelToward,
} from './leash';
import { ROPE_SIDES, ropeRingCount, tubeIndex, sampleCatmullRom, writeTube, loopRadius, slackLoop, slideTo, layRound, layOver, easeKinks } from './ropeTube';
import { classifyGate, GATE_BANDS, gateDuckScale, gateJumpY, ropeAcrossPath, ropeShadowIndex, writeRopeShadow } from './leashGate';
import { SlingshotState } from './leashSlingshot';
import { createTowProps } from './towProps';
import { stepTop } from './stepTops';
import { Ending } from './ending';
import { PadReader, isPlaystation, padButton } from './gamepad';
import { createEndingCard } from './endingCard';
import { followRecenterRate, nextControlYaw, easeBoom } from './camera';
import { placeWaypoint, type ScreenBox } from './waypoint';
import { makeTrain, VEHICLE_GLASS } from './vehicles';
import { CHURCH_GLASS } from './church';
import { buildLevelSteps, runSliced, LEVEL_STEPS, PIPICA, WATER_Y, RAMBLA_Y, GROUND_Y, TRAIN_Y, TRAIN_Z, type Level, type PedPoint } from './level';
import { Streamer, type District, freeTree } from './world';
import peopleUrl from './data/people.bin?url';
import { loadPeople, unpackPeople } from './people';
import {
  makeDog, makeTofu, makePerson, setBodyWorker, makeBike, makeSweeper, makeBird, makeBone, makeBall, makeFruitCrate, SAFETY_FLAG_MAT,
  blobShadow, MILLIE, HUMAN_LOOKS, NPC_TOPS, NPC_HAIRS, NPC_SKINS, M, sphere, setAttention, placeInMouth,
  type DogModel, type PersonModel, type Pose, type BikeStyle, type MouthPose, type Reach,
} from './models';
import { makeDevil } from './props';
import { Minimap, type MapMarker } from './minimap';
import { createLife, V1_LIFE_LAYOUT } from './life';
import { makePasserby } from './companions';
import { createFootprints } from './footprints';
import { createUmbrellas } from './umbrellas';
import { Cinema, type View } from './cinema';
import { createPlazaLife, type PlazaItem } from './plazaLife';
import { createHillLife } from './hillLife';
import { HILL } from './hill';
import { PLAZA } from './plaza';
import { boneSpots, mapPlaceMarks, poiPos } from './placements';
import { createMarinaLife, type MarinaItem } from './marinaLife';
import { MARINA } from './marina';
import { inRise } from './portRiseGeom';
import { MARINA_DX, GORG_DX, RONDA_DX, RONDA_DZ } from './marinaOffset';
import { localFrame } from './localFrame';
import { createGorgLife, type GorgItem } from './gorgLife';
import { GORG } from './gorg';
import { createRondaLife, type RondaItem } from './rondaLife';
import { createTownTrafficLife } from './townTrafficLife';
import { RONDA } from './ronda';
import { createFabricaLife, type FabricaItem } from './fabricaLife';
import { FABRICA } from './fabrica';
import { createSantPauLife, type SantPauItem } from './santpauLife';
import { SANTPAU } from './santpau';
import { createPepVenturaLife, PV_QUESTS, type PepVenturaItem } from './pepVenturaLife';
import { createMontgatLife, MONTGAT_QUESTS, type MontgatItem } from './montgatLife';
import { createFarCoastLife, type FarCoastItem } from './farCoastLife';
import { FAR_QUESTS } from './farCoastLogic';
import { createDimoniBoss } from './dimoniBoss';
import { createTabalers, playDrum, wearDrum } from './tabalers';
import { buildFurgoneta } from './furgoneta';
import { FURGONETA_WORD_TIME } from './furgonetaGeom';
import { createToppleSystem } from './topple';
import { bakeStatic, collapseRig } from './bake';
import { DirectBuilder } from './meshbuilder';
import { applyNearFade, fadeUniforms, setWhole } from './fade';
import { Sightline } from './sightline';
import { makeOutline } from './outline';
import { SKY } from './theme';
import { loadHuman, otherHuman, saveHuman, type HumanId } from './humanChoice';
import { createTransitOverlay, playDepartureDoors } from './transit';
import { createFullscreen } from './fullscreen';
import { areaOfDistrict } from './progress';
import { createStrays } from './strays';
import { createLazyLife } from './lazyLife';
import {
  EatPreyNapSim, DopepodSim, createBoardwalkBoothScreens,
} from './booths';
import projectMeta from '../../data/project-meta.json';
import { PodcastPlayer } from '../podcast/player';
import { readPodLabels } from '../podcast/controls';

type CamMode = 'street' | 'follow' | 'overhead';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const angLerp = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** The covered part of the avenue's road to the beach, for the camera, the lamp and the echo. */
const ROAD_PASS = { id: 'road', x: SEA_ROAD.x, sea0: COVER.sea, rambla1: COVER.town };
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

const MOVE: Record<string, [number, number]> = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
const CORIOLIS_KEYS: Record<string, SimKey> = {
  ArrowUp: 'Up', KeyW: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', KeyA: 'Left', ArrowRight: 'Right', KeyD: 'Right',
  Enter: 'Select', Backspace: 'Back',
};

const DOG_R = 0.3;
const HUMAN_R = 0.3;
const WALK = 3.0, RUN = 5.6, HUMAN_WALK = 1.35;
/** How long the human takes to sit down or stand up (s). */
const SIT_TIME = 0.55;
const STEP_UP = 0.35;
/** The highest wall the human climbs when Millie is up on it (the seawall is 0.5 m), and how long that takes. */
const CLIMB = 0.75;
const CLIMB_TIME = 0.9;
/** How fast the human runs from the correfoc, and how fast it comes on: slower, since stepping out of its fire rings costs ground (m/s). */
const CORREFOC_FLEE = 3.6, CORREFOC_RUN = 2.8;
// Swimming: both characters float/swim once the water gets deep enough.
const SWIM_DEPTH = 0.42, SWIM_SINK = 0.38;
/** Seconds Millie stands still before she sits, and before she lies down. */
const DOG_SIT_AFTER = 3, DOG_LIE_AFTER = 12;
const HUMAN_SWIM_DEPTH = 0.78, HUMAN_SWIM_SINK = 0.68, HUMAN_SWIM_SPEED = 1.15;

export interface WalkOptions { home?: boolean }

export async function startWalk3D(root: HTMLElement, options: WalkOptions = {}) {
  // Runtime UI text follows the page's locale (src/i18n/game.ts); set it before the HUD is built.
  setGameLocale(root.dataset.locale);
  const host = root.querySelector<HTMLElement>('[data-stage]');
  if (!host) return;
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s);

  // ---- Renderer -----------------------------------------------------------------------
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    root.classList.add('no-webgl');
    const msg = document.createElement('p');
    msg.className = 'webgl-fallback';
    msg.textContent = t('This 3D walk needs WebGL, which this browser has turned off or doesn’t support.');
    host.replaceChildren(msg);
    return;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Pixel ratio, tone mapping and exposure belong to the post-processing tier (postfx.ts).
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.className = 'gl';
  host.prepend(renderer.domElement);
  root.classList.add('live');

  const scene = new THREE.Scene();
  // Far enough for the hills and the skyline (horizon.ts, up to ~1.5 km out).
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.15, 1800);

  // AO, bloom and grading; the tier follows the device and steps down if frames run long.
  const fx = createPostFx(renderer, scene, camera);
  const skySys = createSkySystem(scene, renderer, root, (mode, k) => fx.setLook(mode, k));

  // ---- Coriolis & boardwalk booth screens ---------------------------------------------
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cCanvas.height = 512;
  const cCtx = cCanvas.getContext('2d')!;
  const coriolis = new CoriolisSimulator('coriolis');
  const coriolisTex = new THREE.CanvasTexture(cCanvas);
  coriolisTex.colorSpace = THREE.SRGBColorSpace;
  coriolisTex.magFilter = THREE.NearestFilter;
  const catSim = new EatPreyNapSim();
  const podcast = new PodcastPlayer();
  const podLabels = readPodLabels(root.querySelector('[data-pod-panel]'));
  const podSim = new DopepodSim({ player: podcast, labels: podLabels });
  const polrMeta = projectMeta.projects['path-of-leash-resistance'];
  let blogTitles: string[] | undefined;
  try {
    const rawTitles = root.dataset.blogTitles ? JSON.parse(root.dataset.blogTitles) : undefined;
    if (Array.isArray(rawTitles)) blogTitles = rawTitles.filter((x): x is string => typeof x === 'string');
  } catch {}
  const boothScreens = createBoardwalkBoothScreens({
    catSim,
    podSim,
    commits: polrMeta?.commits ?? 2295,
    mainWalks: polrMeta?.mainWalks ?? 55,
    blogTitles,
  });

  // Build in slices behind a loading bar (or commuter train cutscene), then bake what's
  // near the start. The rest bakes in the background while you play (the Streamer).
  const searchParams = new URLSearchParams(location.search);
  const viaTrain = searchParams.get('via') === 'train';
  const viaMetro = searchParams.get('via') === 'metro';
  const walktest = searchParams.has('walktest');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const transit = createTransitOverlay(host, { viaTrain, viaMetro, night: skySys.getMode() === 'night', reduced: reducedMotion, walktest });
  const peopleFile = fetch(peopleUrl).then((r) => { if (!r.ok) throw new Error(`people.bin: ${r.status}`); return r.arrayBuffer(); }).then(unpackPeople);
  const buildT0 = performance.now();
  let stepsDone = 0;
  // Longest single step (the page can't respond during one): what to split next.
  const loadStats = { maxStepMs: 0, maxStep: '', steps: [] as [string, number][] };
  const counted = function* <Y, R>(g: Generator<Y, R, void>): Generator<Y, R, void> {
    let label = 'start';
    for (;;) {
      const t = performance.now();
      const r = g.next();
      const ms = performance.now() - t;
      loadStats.steps.push([label, Math.round(ms)]);
      if (ms > loadStats.maxStepMs) { loadStats.maxStepMs = ms; loadStats.maxStep = label; }
      if (r.done) return r.value;
      label = String(r.value);
      stepsDone++;
      yield r.value;
    }
  };
  const level: Level = await runSliced(counted(buildLevelSteps(scene, { coriolisTex, boothScreens: boothScreens.textures })), () => {
    transit.setProgress(Math.min(70, (stepsDone / LEVEL_STEPS) * 70));
  }, 24);
  const atParam = searchParams.get('at') ?? '';
  const metroIn = level.metroOrder.includes(atParam) ? level.metros[atParam] : level.metros[level.metroOrder[0]];
  const startDog = viaTrain ? { x: level.station.x, z: 21.8 } : viaMetro ? metroIn.dog : level.start.dog;
  const startHuman = viaTrain ? { x: level.station.x - 1.8, z: 22.0 } : viaMetro ? metroIn.human : level.start.human;
  const startHeading = viaTrain ? Math.PI : viaMetro ? metroIn.heading : -Math.PI / 2;
  const streamer = new Streamer(level.districts, level.grid);
  const occlusion = new Occlusion(occludersFor(solidBlocks(SEAFRONT_LAYOUT, GROUND_Y)));
  const cullFrustum = new THREE.Frustum();
  const cullProj = new THREE.Matrix4();
  /** Leave out what is too small to see and, unless a house front is cut away, what stands behind a block. */
  const cullUnseen = (behindBlocks: boolean, scenic = false) => {
    if (behindBlocks) {
      cullProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      cullFrustum.setFromProjectionMatrix(cullProj);
      occlusion.aim(camera.position, scenic ? null : fadeUniforms.uFadeB.value, blockShown, cullFrustum);
    } else occlusion.off();
    // The sun's shadow box as it is now, not as last drawn: Millie may have jumped across town.
    skySys.sun.updateMatrixWorld();
    skySys.sun.shadow.updateMatrices(skySys.sun);
    return updateDetailCull(scene, camera, renderer.domElement.clientHeight || 600, occlusion, renderer.shadowMap.enabled ? skySys.sun.shadow.getFrustum() : null);
  };
  const culledFrom = new THREE.Vector3(Infinity, 0, 0);
  /** Whether a district's blocks (or their far stand-ins) are on screen to hide things. */
  const blockShown = (id: string) => { const d = level.districts.find((q) => q.id === id); return !!d && (d.root.visible || !!d.standin?.visible); };
  // The rest of the scene gets this once at the end of loading; districts keep arriving after that.
  streamer.onReady = (d) => applyNearFade(d.root);
  // Warm immediate surroundings (28 m) during the loading screen; farther districts stream in under the 4 ms budget.
  await runSliced(streamer.warm(startDog.x, startDog.z, 28), (f) => {
    transit.setProgress(70 + (f ?? 0) * 30);
  }, 24);
  const people = await peopleFile;
  loadPeople(people);
  const buildMs = performance.now() - buildT0;
  const audio = new WalkAudio();
  const hud = new Hud(host);
  const feel = new FeelState();
  const telegraphs = new TelegraphPool(scene);
  let mapFrame = 0;
  const minimap = new Minimap(host, level);
  // Fixed minimap markers, looked up once from the layout data and district constants (placements.ts).
  const placeMarks: MapMarker[] = mapPlaceMarks(level.layout);
  const miradorPos = poiPos(level.layout, 'hill', 'mirador');
  const harborTagPos = { x: (MARINA.romp.x0 + MARINA.romp.x1) / 2, z: (MARINA.romp.z0 + MARINA.romp.z1) / 2 };
  // Scenery that never moves, merged by material.
  const statics = new THREE.Group();
  scene.add(statics);

  // ---- Lamp light pool (nearest lamps get real lights at night) --------------------
  const lampPool: THREE.PointLight[] = [];
  for (let i = 0; i < 10; i++) {
    const l = new THREE.PointLight(0xffc98a, 0, 20, 1.3);
    scene.add(l);
    lampPool.push(l);
  }
  const lampSorted = level.lampSpots.map((p) => ({ p, d: 0 }));

  // ---- Characters ---------------------------------------------------------------------
  const dogM: DogModel = makeDog(MILLIE);
  dogM.group.userData.noCull = true;
  scene.add(collapseRig(dogM.group));
  const sightline = new Sightline();
  const showOutline = makeOutline(dogM.group);
  const dogShadow = blobShadow(0.45);
  scene.add(dogShadow);
  try {
    const worker = new Worker(new URL('./humans.worker.ts', import.meta.url), { type: 'module' });
    worker.postMessage({ people });
    setBodyWorker(worker);
  } catch { setBodyWorker(null); }
  // Either human, built the first time they are picked; `humanM` is the one out for the walk.
  let humanId = loadHuman();
  const humans: Partial<Record<HumanId, PersonModel>> = {};
  const humanOf = (id: HumanId) => (humans[id] ??= (() => {
    const m = makePerson(HUMAN_LOOKS[id]);
    exemptPersonShadows(m.group);
    scene.add(collapseRig(m.group));
    return m;
  })());
  let humanM: PersonModel = humanOf(humanId);
  let detailCullFrame = 0;
  const personBlobs = createPersonBlobs(scene);
  let humanPull = 0;
  const humanShadow = blobShadow(0.4);
  scene.add(humanShadow);

  const dog = {
    x: startDog.x, y: RAMBLA_Y, z: startDog.z, vx: 0, vz: 0, vy: 0, heading: startHeading,
    onGround: true, planted: false, digging: false, peeing: 0, wet: 0, carrying: null as null | 'ball' | 'questBall' | PlazaItem | MarinaItem | GorgItem | RondaItem | FabricaItem | SantPauItem | PepVenturaItem | MontgatItem | FarCoastItem, zoom: 1,
    speed: 0, airStart: 0, stillTime: 0,
    mouth: { pos: new THREE.Vector3(), quat: new THREE.Quaternion() } as MouthPose,
  };
  const human = {
    x: startHuman.x, y: RAMBLA_Y, z: startHuman.z, vx: 0, vz: 0, heading: startHeading,
    state: 'walk' as 'walk' | 'phone' | 'selfie' | 'sit' | 'bench' | 'whirl' | 'stumble' | 'haul',
    stateT: 0, eventT: rand(3.5, 6.5), reelT: rand(4, 8), pendingReel: 0, reelTo: 0, patience: 1, giveIn: 0, grace: 0,
    ughSaid: false, phones: 3, stuck: 0, toldCold: false, seat: null as null | { x: number; z: number; heading: number }, seated: false,
    /** Sitting down (or standing up, `up`): slides between the bench and the spot in front of it. */
    slide: null as null | { x0: number; z0: number; h0: number; x: number; z: number; heading: number; t: number; up: boolean; /** Up a low wall: from this height to that one. */ y0?: number; y1?: number }, waits: false,
    /** Stepping around something in the way: which side, and for how long yet. */
    around: 0, side: 1, heyT: 0, fall: false, stumbleT: 0, haulT: 0, restBase: 5,
  };
  let whirl: null | { pole: Obstacle; theta: number; omega: number; swept: number; budget: number; dir: number; r: number; t: number; extra: number } = null;
  const whirlDet = new WhirlDetector();
  const slingshot = new SlingshotState();

  // Leash correction in progress: the reel eases from `from` to `to` (leash.ts yankRest).
  let yank: null | { t: number; from: number; to: number } = null;

  const leash = new Leash(dog, human);
  // The rope: one tube whose vertices are rewritten in place every frame (ropeTube.ts).
  // It gets its own material and noFade, so the see-through dither (fade.ts) never eats
  // it: the rope runs right along the camera-to-Millie line and is too thin to hide her.
  const ropeBaseCol = new THREE.Color(0xd9403a);
  const ropeTautCol = new THREE.Color(0xffb020);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd9403a, emissive: 0xff8c1a, emissiveIntensity: 0, roughness: 0.6 });
  const ropeRings = ropeRingCount(leash.N);
  const ropeCtl = new Float32Array(leash.N * 3), ropeEased = new Float32Array(leash.N * 3);
  const ropeCenter = new Float32Array(ropeRings * 3), ropeTops = new Float32Array(ropeRings);
  const ropeGeo = new THREE.BufferGeometry();
  const ropePosAttr = new THREE.BufferAttribute(new Float32Array(ropeRings * ROPE_SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const ropeNorAttr = new THREE.BufferAttribute(new Float32Array(ropeRings * ROPE_SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  ropeGeo.setAttribute('position', ropePosAttr);
  ropeGeo.setAttribute('normal', ropeNorAttr);
  ropeGeo.setIndex(new THREE.BufferAttribute(tubeIndex(ropeRings), 1));
  const rope = new THREE.Mesh(ropeGeo, ropeMat);
  rope.castShadow = true;
  rope.frustumCulled = false; // rewritten every frame and always right beside Millie
  rope.userData.noFade = true;
  scene.add(rope);
  // Flat ground shadow ribbon directly beneath the taut rope so its height reads clearly from the third-person camera.
  const ropeShadowGeo = new THREE.BufferGeometry();
  const ropeShadowPos = new THREE.BufferAttribute(new Float32Array(ropeRings * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  ropeShadowGeo.setAttribute('position', ropeShadowPos);
  ropeShadowGeo.setIndex(new THREE.BufferAttribute(ropeShadowIndex(ropeRings), 1));
  const ropeShadowMat = new THREE.MeshBasicMaterial({
    color: 0x16202a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const ropeShadow = new THREE.Mesh(ropeShadowGeo, ropeShadowMat);
  ropeShadow.frustumCulled = false;
  ropeShadow.userData.noFade = true;
  ropeShadow.visible = false;
  scene.add(ropeShadow);
  let ropeTautVis = 0;
  let loopR = 0, loopSide = 1, ropeObs: Obstacle[] = [];
  const NO_POLES: Obstacle[] = [];
  /** What the rope lies on at (x, z), `t` of the way from Millie to the hand: on stairs, the steps under that part of it. */
  const ropeGround = (x: number, z: number, t: number) => stepTop(x, z, level.floor(x, z, lerp(dog.y, human.y, t) + 0.3));
  const loopSpot = { x: 0, z: 0 }, loopAt = { along: 0, side: 0, low: 0, turn: 0 };
  let offLeash = false;
  const gateCheck = (x: number, z: number, dx: number, dz: number, floorY: number, lookAhead: number) =>
    ropeAcrossPath(ropeCtl, leash.N, leash.taut, offLeash, x, z, dx, dz, floorY, lookAhead);

  // Orbiting dizzy stars shown above the human while stumbling after a fling.
  const dizzyStars = new THREE.Group();
  const dizzyGeo = new THREE.OctahedronGeometry(0.065, 0);
  const dizzyMat = new THREE.MeshBasicMaterial({ color: 0xffd24a });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(dizzyGeo, dizzyMat);
    star.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
    dizzyStars.add(star);
  }
  dizzyStars.visible = false;
  dizzyStars.userData.noFade = true;
  scene.add(dizzyStars);

  // ---- Game state ---------------------------------------------------------------------
  let pee = 0.8;
  let bones = 0;
  let marked = 0;
  let streak = 0, streakT = 0;
  let findsGot = 0;
  let hurdlesGot = 0;
  let townDone = 0;
  let bestCombo = 0;
  let combo: null | { links: string[]; pts: number; t: number } = null;
  let camMode: CamMode = 'follow';
  let nearStop: Level['stops'][number] | null = null;
  let time = 0;
  let slowmo = 0;
  let shake = 0;
  let fireworksT = 0;
  let stemmaBarkPulse = 0;
  let leashMirrorOn = false;
  const markedSpots = new Set<object>();

  // Progress is saved in this browser (progress.ts); ?walktest starts clean
  // and never saves unless ?walksave is added too.
  const saving = !walktest || searchParams.has('walksave');
  const goalSys = createGoalSystem({
    hud,
    audio,
    saving,
    getBones: () => bones,
    getBest: () => bestCombo,
    addBones: (n) => { bones += n; },
    setBones: (n) => { bones = n; },
  });
  const { goals, goal, doneKeys, saved, completeGoal, bumpGoal, markDone: markDoneRaw } = goalSys;
  bestCombo = Math.max(0, saved?.best ?? 0);
  // A favor done: whoever is standing right there (the person Millie helped) gives a little cheer.
  // Beach finds, hurdles and cats have nobody to thank.
  const markDone = (key: string) => {
    const fresh = !doneKeys.has(key);
    markDoneRaw(key);
    if (fresh && !/^(find|hurdle|cat):/.test(key)) cheerNearest(dog.x, dog.z);
  };
  const cheerPos = new THREE.Vector3();
  /** The nearest person standing (or sitting) still within reach of (x, z), not Millie's human, cheers. */
  const cheerNearest = (x: number, z: number, reach = 4.5) => {
    let best: (typeof PEOPLE)[number] | null = null, bestD = reach;
    for (const p of PEOPLE) {
      if (p === humanM || !p.still()) continue;
      let o: THREE.Object3D | null = p.group, shown = true;
      for (; o; o = o.parent) { if (!o.visible) { shown = false; break; } if (!o.parent && !(o as THREE.Scene).isScene) shown = false; }
      if (!shown) continue;
      // Baked into static scenery: nothing left to animate.
      let hasMesh = false;
      p.group.traverse((c) => { if ((c as THREE.Mesh).isMesh) hasMesh = true; });
      if (!hasMesh) continue;
      p.group.getWorldPosition(cheerPos);
      const d = Math.hypot(cheerPos.x - x, cheerPos.z - z);
      if (d < bestD) { best = p; bestD = d; }
    }
    best?.cheer();
  };

  const addBones = (n: number, why?: string) => {
    bones += n;
    if (why) hud.shout(`${why} +${n}`, 'good');
  };
  const addCombo = (name: string, pts: number) => {
    if (!combo) combo = { links: [], pts: 0, t: 4 };
    // As in PoLR 2: a repeat in the same chain is worth half the last one.
    const again = combo.links.filter((l) => l === name).length;
    combo.links.push(name);
    combo.pts += Math.max(1, Math.round(pts / 2 ** again));
    combo.t = 4;
  };

  const particleSys = createParticles(scene);
  const { burst, addStain, ripple } = particleSys;
  const nextRipple = { dog: 0, human: 0 };

  // ---- Collectibles ---------------------------------------------------------------------
  const bonesList = boneSpots(level.layout).flatMap((g) => g.spots).map(([x, z]) => {
    const m = makeBone();
    scene.add(m);
    return { x, z, m, got: false };
  });
  const ball = { x: PIPICA.x0 + 12, z: -26, vx: 0, vz: 0, m: makeBall(), held: false };
  scene.add(ball.m);

  // ---- Town quests ------------------------------------------------------------------
  const Q = level.quests;
  const quest = { ball: false, tofu: false, crate: false, bakery: false, selfie: false };
  const finishQuest = (k: keyof typeof quest, msg: string, reward: number) => {
    if (quest[k]) return;
    quest[k] = true;
    townDone++;
    markDone(`town:${k}`);
    addBones(reward, msg);
    bumpGoal('town', townDone);
  };
  // Kid on a balcony who lost a ball; the ball lies in another side street.
  const kid = makePerson({ top: 0xffb020, hair: 0x2a1d14, hairStyle: 'short', height: 0.62, prop: 'none', shorts: true });
  kid.group.position.set(Q.kid.x, Q.kid.y, Q.kid.z);
  kid.group.rotation.y = Q.kid.ry;
  scene.add(collapseRig(kid.group));
  const questBall = { x: Q.ball.x, z: Q.ball.z, m: sphere(0.14, M(0xe5487a, 0.5)), held: false, done: false };
  questBall.m.castShadow = true;
  scene.add(questBall.m);
  // Tofu (from the real game) has got out again: herd her home, spot by spot.
  const tofuM = makeTofu();
  scene.add(collapseRig(tofuM.group));
  const tofu = { i: 0, x: Q.tofu.spots[0][0], z: Q.tofu.spots[0][1], darting: false, heading: 0, alert: 0, home: false, turning: false, look: 0 };
  // A second Tofu at the arcade, in front of Eat Prey Nap (arcadeTofu.ts).
  const boothTofuM = makeTofu();
  scene.add(collapseRig(boothTofuM.group));
  const bubbleV = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const tapNdc = new THREE.Vector2();
  // Fruit crate outside the fruiteria.
  const crate = makeFruitCrate();
  crate.group.position.set(Q.crate.x, RAMBLA_Y, Q.crate.z);
  crate.group.rotation.y = Q.crate.ry;
  scene.add(collapseRig(crate.group));
  const rolling: { m: THREE.Mesh; x: number; z: number; y: number; vx: number; vz: number; vy: number }[] = [];
  const grocer = makePerson({ top: 0x667a5c, hair: 0x8a8a8a, hairStyle: 'short', prop: 'none' });
  grocer.group.position.set(Q.grocer.x, RAMBLA_Y, Q.grocer.z);
  grocer.group.rotation.y = Q.grocer.ry;
  scene.add(collapseRig(grocer.group));
  // Baker at the forn door.
  const baker = makePerson({ top: 0xf4f1ea, trousers: 0xf4f1ea, hair: 0x2a1d14, hairStyle: 'bun', prop: 'none' });
  baker.group.position.set(Q.baker.x, RAMBLA_Y, Q.baker.z);
  baker.group.rotation.y = Q.baker.ry;
  scene.add(collapseRig(baker.group));
  let begT = 0;

  // ---- NPCs ---------------------------------------------------------------------------
  interface Walker { m: PersonModel; free: boolean; path: PedPoint[]; i: number; x: number; z: number; speed: number; pause: number; dir: number; saidT: number; id: string }
  const walkers: Walker[] = [];
  level.pedPaths.forEach((path, pi) => {
    const farPath = Math.hypot(path[0][0] - startDog.x, path[0][1] - startDog.z) > 65;
    const n = farPath ? 1 : level.pedSources[pi].length > 4 ? 3 : 2;
    // Prams and people side by side keep to La Rambla, the promenade and the seafront.
    const roomy = path.every(([, z]) => z > -16 && z < 32);
    for (let k = 0; k < n; k++) {
      const { m, speed, free } = makePasserby(walkers.length, roomy);
      scene.add(collapseRig(m.group));
      const i = Math.floor(Math.random() * path.length);
      walkers.push({ m, path, i, x: path[i][0], z: path[i][1], speed, free, pause: 0, dir: Math.random() < 0.5 ? 1 : -1, saidT: 0, id: `w${pi}-${k}` });
    }
  });
  // Three in four have an umbrella for the rain; the rest get wet.
  const umbrellas = createUmbrellas(scene, walkers.filter((w, i) => w.free && i % 4 !== 3).map((w) => w.m));
  // Ambient life: dog walkers, joggers, the beach, neighbors, kids (life.ts).
  const life = createLife({
    scene, layout: V1_LIFE_LAYOUT, floor: level.floor, addCircle: level.addRuntimeCircle, showers: level.showers, hud, audio, dog, human,
    dogInSea: () => dogSwimming || level.surface(dog.x, dog.z, dog.y) === 'water',
    collide: (p, r, y) => collide(p, r, y),
    onFriend: (name) => { addBones(1); hud.shout('NEW FRIEND', 'good'); humanSay(`Aww, hi ${name}!`, 1.6); },
    gateCheck,
  });
  const tow = createTowProps({
    scene,
    floor: level.floor,
    surface: level.surface,
    waterY: WATER_Y,
    collide: (p, r, y) => collide(p, r, y),
    audio,
  });
  const distCenter = (id: string, fallback: { x: number; z: number }) => {
    const b = level.districts.find((d) => d.id === id)?.bounds;
    return b ? { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 } : fallback;
  };
  const lazyGroup = (name: string) => {
    const g = new THREE.Group();
    g.name = `life-${name}`;
    scene.add(g);
    return g;
  };
  let dimoniBoss!: ReturnType<typeof createDimoniBoss>;
  // Plaça del Mercat: its people, quests, Castellers tower, and the butcher (plazaLife.ts).
  const plaza = createPlazaLife({
    scene, level, hud, audio, feel, dog, human, addBones, completeGoal, bumpGoal, burst,
    onDone: markDone,
    humanSay: (t, ttl, tone) => humanSay(t, ttl, tone),
    chaseFree: () => !chase && chaseCooldown <= 0 && !offLeash,
    chaseEnded: () => { chaseCooldown = 10; },
    collide: (p, r, y) => collide(p, r, y),
  });
  const anyDistrictBusy = (): boolean =>
    !!(hillL.live?.busy() || marinaL.live?.busy() || gorgL.live?.busy() || rondaL.live?.busy() || fabricaL.live?.busy() || santpauL.live?.busy());
  // Dalt de la Vila: hilltop people, church bell, mirador, Museu Guardian, and wild boars (hillLife.ts).
  const hillL = createLazyLife(distCenter('hill', HILL.center), 145, () => {
    const g = lazyGroup('hill');
    return createHillLife({
      scene: g as unknown as THREE.Scene, hud, audio, telegraphs, feel, dog, addBones, completeGoal, bumpGoal, burst,
      onDone: markDone,
      humanSay: (t, ttl, tone) => humanSay(t, ttl, tone),
      offLeash: () => offLeash,
      canStartThreat: () => !chase && chaseCooldown <= 0 && !plaza.chasing() && !anyDistrictBusy() && !dimoniBoss.active && !offLeash,
      onHitDog: (vx, vz, vy = 2.0) => {
        dog.vx += vx;
        dog.vz += vz;
        dog.vy = Math.max(dog.vy, vy);
        dog.onGround = false;
      },
    });
  }, () => applyNearFade(scene.getObjectByName('life-hill')!));
  const hillDistrict = level.districts.find((d) => d.id === HILL.id)!;
  // The Marina & Breakwater: moored boats, lighthouse, buoy, crate gulls, the kids' kickabout and the Llevant swell.
  const marinaL = createLazyLife(distCenter('marina', MARINA.center), 175, () => {
    const g = lazyGroup('marina');
    const marinaFrame = localFrame(g as unknown as THREE.Scene, MARINA_DX);
    return createMarinaLife({
      scene: marinaFrame.scene, hud, audio: marinaFrame.audio(audio), telegraphs: marinaFrame.telegraphs(telegraphs), feel,
      dog: marinaFrame.view(dog), human: marinaFrame.view(human), addBones, completeGoal, bumpGoal, burst: marinaFrame.burst(burst),
      onDone: markDone,
      humanSay: (t, ttl, tone) => humanSay(t, ttl, tone),
      offLeash: () => offLeash,
      canStartThreat: () => !chase && chaseCooldown <= 0 && !plaza.chasing() && !dimoniBoss.active && !anyDistrictBusy() && !offLeash,
      onWet: () => { dog.wet = 1; },
      onHitDog: (vx, vz, vy = 2.0) => {
        dog.vx += vx;
        dog.vz += vz;
        dog.vy = Math.max(dog.vy, vy);
        dog.onGround = false;
      },
    });
  }, () => applyNearFade(scene.getObjectByName('life-marina')!));
  // Canal i Galeria / Gorg: turquoise canal, tram, streetball court, Nala & runaway shopping carts.
  const gorgL = createLazyLife(distCenter('gorg', GORG.center), 165, () => {
    const g = lazyGroup('gorg');
    const gorgFrame = localFrame(g as unknown as THREE.Scene, GORG_DX);
    return createGorgLife({
      scene: gorgFrame.scene, hud, audio: gorgFrame.audio(audio), telegraphs: gorgFrame.telegraphs(telegraphs), feel,
      dog: gorgFrame.view(dog), addBones, completeGoal, bumpGoal, burst: gorgFrame.burst(burst),
      onDone: markDone,
      humanSay: (t, ttl, tone) => humanSay(t, ttl, tone),
      offLeash: () => offLeash,
      canStartThreat: () => !chase && chaseCooldown <= 0 && !plaza.chasing() && !dimoniBoss.active && !anyDistrictBusy() && !offLeash,
      onHitDog: (vx, vz, vy = 2.0) => {
        dog.vx += vx;
        dog.vz += vz;
        dog.vy = Math.max(dog.vy, vy);
        dog.onGround = false;
      },
    });
  }, () => applyNearFade(scene.getObjectByName('life-gorg')!));
  // Palau i Parc: the avenue and its crossing, skate park, pipica 6 & delivery scooters.
  const rondaL = createLazyLife(distCenter('ronda', RONDA.center), 165, () => {
    const g = lazyGroup('ronda');
    const rondaFrame = localFrame(g as unknown as THREE.Scene, RONDA_DX, RONDA_DZ);
    return createRondaLife({
      scene: rondaFrame.scene, hud, audio: rondaFrame.audio(audio), telegraphs: rondaFrame.telegraphs(telegraphs), feel,
      dog: rondaFrame.view(dog), human: rondaFrame.view(human), addBones, completeGoal, bumpGoal, burst: rondaFrame.burst(burst),
      onDone: markDone,
      humanSay: (t, ttl, tone) => humanSay(t, ttl, tone),
      offLeash: () => offLeash,
      canStartThreat: () => !chase && chaseCooldown <= 0 && !plaza.chasing() && !dimoniBoss.active && !anyDistrictBusy() && !offLeash,
      onHitDog: (vx, vz, vy = 2.0) => {
        dog.vx += vx;
        dog.vz += vz;
        dog.vy = Math.max(dog.vy, vy);
        dog.onGround = false;
      },
    });
  }, () => applyNearFade(scene.getObjectByName('life-ronda')!));
  // Cars and buses going round their circuits through town.
  const traffic = createTownTrafficLife({
    scene, groundY: GROUND_Y, dog, human, walkers: () => walkers, others: () => rondaL.live?.inRoad() ?? [], santPauShut: () => santpauL.live?.bottlesActive() ?? false, honk: (at) => audio.honk(at), lightsOn: () => skySys.getMode() === 'rain' || SKY[skySys.getMode()].lampsOn,
  });
  // La Fàbrica: Avinguda de la Fàbrica, the chimney square, pipicà 7 & runaway recycling bins.
  const fabricaL = createLazyLife(distCenter('fabrica', FABRICA.center), 150, () => {
    const g = lazyGroup('fabrica');
    return createFabricaLife({
      scene: g as unknown as THREE.Scene, hud, audio, telegraphs, feel, dog, addBones, completeGoal, bumpGoal, burst,
      onDone: markDone,
      humanSay: (t, ttl, tone) => humanSay(t, ttl, tone),
      offLeash: () => offLeash,
      canStartThreat: () => !chase && chaseCooldown <= 0 && !plaza.chasing() && !dimoniBoss.active && !anyDistrictBusy() && !offLeash,
      onHitDog: (vx, vz, vy = 2.0) => {
        dog.vx += vx;
        dog.vz += vz;
        dog.vy = Math.max(dog.vy, vy);
        dog.onGround = false;
      },
    });
  }, () => applyNearFade(scene.getObjectByName('life-fabrica')!));
  // Sant Pau i Prim: the bedsheet, the accordion, the knife sharpener & runaway butane bottles.
  const santpauL = createLazyLife(distCenter('santpau', SANTPAU.center), 145, () => {
    const g = lazyGroup('santpau');
    return createSantPauLife({
      scene: g as unknown as THREE.Scene, hud, audio, telegraphs, feel, dog, addBones, completeGoal, bumpGoal, burst,
      onDone: markDone,
      humanSay: (t, ttl, tone) => humanSay(t, ttl, tone),
      offLeash: () => offLeash,
      canStartThreat: () => traffic.santPauClear() && !chase && chaseCooldown <= 0 && !plaza.chasing() && !dimoniBoss.active && !anyDistrictBusy() && !offLeash,
      onHitDog: (vx, vz, vy = 2.0) => {
        dog.vx += vx;
        dog.vz += vz;
        dog.vy = Math.max(dog.vy, vy);
        dog.onGround = false;
      },
    });
  }, () => applyNearFade(scene.getObjectByName('life-santpau')!));
  // Pep Ventura (district progres) and the Montgat end of the beach: three quests each.
  const pepVenturaL = createLazyLife(distCenter('progres', PV_QUESTS.kid), 150, () => {
    const g = lazyGroup('pepVentura');
    return createPepVenturaLife({
      scene: g as unknown as THREE.Scene, hud, audio, telegraphs, dog, addBones, bumpGoal, burst, onDone: markDone,
      floor: (x, z) => level.floor(x, z, 3),
    });
  }, () => applyNearFade(scene.getObjectByName('life-pepVentura')!));
  const montgatL = createLazyLife(MONTGAT_QUESTS.castle, 160, () => {
    const g = lazyGroup('montgat');
    return createMontgatLife({
      scene: g as unknown as THREE.Scene, hud, audio, telegraphs, dog, addBones, bumpGoal, burst, onDone: markDone,
      floor: (x, z) => level.floor(x, z, 3),
      waterY: WATER_Y,
      block: (x, z, r, top) => level.grid.addCircle({ x, z, r, top, kind: 'sandcastle', canPee: false, canWhirl: false, marked: false, district: 'seafront' }),
    });
  }, () => applyNearFade(scene.getObjectByName('life-montgat')!));
  const farCoastL = createLazyLife({ x: 740, z: -20 }, 270, () => {
    const g = lazyGroup('farCoast');
    return createFarCoastLife({
      scene: g as unknown as THREE.Scene, hud, audio, telegraphs, dog, human, addBones, completeGoal, bumpGoal, burst, onDone: markDone,
      floor: (x, z, y = 2) => level.floor(x, z, y),
      collide: (p, r, y) => collide(p, r, y),
      onFriend: (name) => { addBones(1); hud.shout('NEW FRIEND', 'good'); humanSay(`Aww, hi ${name}!`, 1.6); },
    });
  }, () => applyNearFade(scene.getObjectByName('life-farCoast')!));

  // Old-town stray cats on the hill (strays.ts).
  const straysL = createLazyLife(distCenter('hill', HILL.center), 145, () => {
    const g = lazyGroup('strays');
    return createStrays({
      scene: g as unknown as THREE.Scene, audio, dog,
      floor: (x, z, y) => level.floor(x, z, y),
      collide: (p, r, y) => collide(p, r, y),
      onScared: (n) => bumpGoal('cats', n),
      onDone: markDone,
    });
  }, () => applyNearFade(scene.getObjectByName('life-strays')!));
  if (doneKeys.size) {
    for (const k of ['ball', 'tofu', 'crate', 'bakery', 'selfie'] as const) {
      if (!doneKeys.has(`town:${k}`)) continue;
      quest[k] = true;
      townDone++;
    }
    if (quest.ball) { questBall.done = true; questBall.m.visible = false; }
    if (quest.tofu) {
      const last = Q.tofu.spots[Q.tofu.spots.length - 1];
      tofu.i = Q.tofu.spots.length - 1;
      tofu.x = last[0]; tofu.z = last[1]; tofu.home = true;
      tofuM.group.position.set(tofu.x, GROUND_Y, tofu.z);
    }
    if (quest.crate) crate.oranges.forEach((o) => { o.visible = false; });
    level.mounds.forEach((m, i) => {
      if (!doneKeys.has(`find:${i}`)) return;
      m.dug = true; m.loot.visible = true; (m.mesh as THREE.Mesh).scale.y = 0.12; findsGot++;
    });
    level.hurdles.forEach((h, i) => {
      if (!doneKeys.has(`hurdle:${i}`)) return;
      h.cleared = true; hurdlesGot++;
    });
    plaza.restore(doneKeys);
    hillL.restore(doneKeys);
    marinaL.restore(doneKeys);
    gorgL.restore(doneKeys);
    rondaL.restore(doneKeys);
    fabricaL.restore(doneKeys);
    santpauL.restore(doneKeys);
    pepVenturaL.restore(doneKeys);
    montgatL.restore(doneKeys);
    farCoastL.restore(doneKeys);
    straysL.restore(doneKeys);
  }
  // Cyclists on the Rambla bike lane.
  interface Rider {
    g: THREE.Group; wheels: THREE.Object3D[]; rider: PersonModel;
    x: number; z: number; dir: number; speed: number; max: number; rang: number;
    light: THREE.MeshStandardMaterial;
    kind: 'scooter' | 'bike';
    gate: { kind: 'jump' | 'duck' | null; t: number; dur: number; cd: number };
  }
  const riders: Rider[] = [];
  const styles: BikeStyle[] = ['shared', 'city', 'road', 'scooter', 'courier', 'city'];
  styles.forEach((st, i) => {
    const rider = makePerson({ top: pickOne(NPC_TOPS), hair: pickOne(NPC_HAIRS), skin: pickOne(NPC_SKINS), hairStyle: 'short', prop: 'none', hat: true });
    const b = makeBike(st, rider);
    rider.animate(0, { speed: 2, pose: st === 'scooter' ? 'scoot' : 'ride' });
    scene.add(collapseRig(b.group));
    const dir = i % 2 ? 1 : -1;
    riders.push({
      g: b.group, wheels: b.wheels, rider,
      x: rand(-70, 36), z: dir > 0 ? -5.2 : -6.2, dir, speed: 0,
      max: st === 'road' ? 7.5 : st === 'scooter' ? 5 : 5.5, rang: 0, light: b.light,
      kind: st === 'scooter' ? 'scooter' : 'bike',
      gate: { kind: null, t: 0, dur: 0, cd: 0 },
    });
  });
  // La Neteja, the street sweeper.
  const sweeper = makeSweeper();
  scene.add(collapseRig(sweeper.group));
  const sw = { x: Q.sweeper.x, z: Q.sweeper.z0, dir: 1, speed: 1.6, sprayT: 0 };
  // The train.
  const train = makeTrain(3);
  let trainDoors = 0;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  scene.add(collapseRig(train.group));
  const tr = viaTrain
    ? { x: level.station.x, dir: 1, speed: 0, wait: 0, horned: false, rumbled: false, z: TRAIN_Z + 1.6, stop: true, stopped: true, dwell: 2.8 }
    : { x: -400, dir: 1, speed: 0, wait: 6, horned: false, rumbled: false, z: TRAIN_Z, stop: false, stopped: false, dwell: 0 };
  train.group.position.set(tr.x, TRAIN_Y + 0.35, tr.z);
  // A correfoc crew waiting on the Rambla: drummers and devils with fire forks.
  const cf = { x: level.correfoc.x0 };
  const devils = Array.from({ length: 6 }, (_, i) => {
    const d = makeDevil();
    scene.add(collapseRig(d.person.group));
    return { ...d, id: `dv${i}`, x: level.correfoc.x0 + (i % 3) * 1.4, z: level.correfoc.z - 2 + Math.floor(i / 3) * 3 + (i % 2) * 0.8, ox: (i % 3) * 1.4, oz: -2 + Math.floor(i / 3) * 3 + (i % 2) * 0.8 };
  });
  // The Dimoni's own devils: hidden until the boss wakes or celebrates.
  const beachDevils = Array.from({ length: 3 }, (_, i) => {
    const d = makeDevil();
    scene.add(collapseRig(d.person.group));
    d.person.group.visible = false;
    return { ...d, id: `bd${i}`, x: level.dimoni.x, z: level.dimoni.z, heading: 0, flank: (i - 1) * 1.6 };
  });
  dimoniBoss = createDimoniBoss({
    scene,
    hud,
    audio,
    telegraphs,
    feel,
    dog,
    dimoni: level.dimoni,
    devils: beachDevils,
    waterY: WATER_Y,
    floor: (x, z, y) => level.floor(x, z, y),
    humanSay: (t, ttl, tone) => humanSay(t, ttl, tone),
    addBones,
    completeGoal,
    onDone: markDone,
    burst,
    consumeWet: () => { dog.wet = 0; },
    onHitDog: (vx, vz, vy = 2.0) => {
      dog.vx += vx;
      dog.vz += vz;
      dog.vy = Math.max(dog.vy, vy);
      dog.onGround = false;
    },
    onVictory: () => { fireworksT = 12; },
    fireworksT: () => fireworksT,
    canStart: () => !chase && chaseCooldown <= 0 && !offLeash && !plaza.chasing() && !anyDistrictBusy(),
  });
  const tabalers = createTabalers({
    scene,
    groundY: GROUND_Y,
    hud,
    audio,
    telegraphs,
    feel,
    dog,
    humanSay: (t, ttl, tone) => humanSay(t, ttl, tone),
    addBones,
    completeGoal,
    onDone: markDone,
    burst,
    onHitDog: (vx, vz, vy = 1.9) => {
      dog.vx += vx;
      dog.vz += vz;
      dog.vy = Math.max(dog.vy, vy);
      dog.onGround = false;
    },
    busy: () => !!chase || offLeash || dimoniBoss.active || anyDistrictBusy(),
  });
  const furgoneta = buildFurgoneta(GROUND_Y, {
    onHonk: (firstTime, at) => {
      audio.awooga(at);
      hud.say('furgoneta', 'AWOOGA!', FURGONETA_WORD_TIME, 'loud');
      if (firstTime) addBones(2, 'Van honk!');
    },
  });
  scene.add(furgoneta.group);
  const topple = createToppleSystem(level.toppleSpecs, {
    floorAt: (x, z, y) => level.floor(x, z, y),
    onTopple: (it) => {
      audio.clatter(it.kind, { x: it.x, z: it.z });
      burst(it.x, it.homeY + 0.35, it.z, it.kind === 'bucket' ? 0xcdb586 : 0xf4f4f0, 10, 1.8, 1.6, 0.45, 4);
      feel.kick(0.11);
    },
  });
  scene.add(topple.group);
  if (doneKeys.size) {
    dimoniBoss.restore(doneKeys);
    tabalers.restore(doneKeys);
  }
  const swoopGulls = Array.from({ length: 3 }, (_, i) => {
    const b = makeBird('gull');
    b.group.scale.setScalar(1.25);
    b.group.visible = false;
    scene.add(b.group);
    return { ...b, id: `sg${i}`, x: level.fishBucket.x, y: 10, z: level.fishBucket.z, heading: 0 };
  });
  const gullThreat = { wave: 0, active: false, tx: 0, tz: 0, t: 0, dur: 1.3, dodged: 0, cd: 0, sx: 0, sz: 0 };
  const correfocRing = { active: false, x: 0, z: 0, t: 0, dur: 1.4, cd: 1.0, singed: false };
  const drummers = [0, 1].map((i) => {
    const p = makePerson({ top: 0x8a2f2c, trousers: 0x2a1a1a, hair: 0x1a1010, hairStyle: 'short', prop: 'none' });
    wearDrum(p, 0xc9a26b);
    p.group.position.set(level.correfoc.x0 + 4, GROUND_Y, level.correfoc.z - 1 + i * 2.4);
    p.group.rotation.y = Math.PI;
    scene.add(collapseRig(p.group));
    return p;
  });
  // People who stay put: at the café terraces, on the sand and fishing off the pier.
  const loungers: { p: PersonModel; pose: 'sit' | 'lie' | 'fish' | 'stand'; reach?: Reach }[] = [];
  for (const seat of level.terraceSeats) {
    const p = makePerson({ top: pickOne(NPC_TOPS), hair: pickOne(NPC_HAIRS), skin: pickOne(NPC_SKINS), hairStyle: pickOne(['short', 'ponytail', 'short', 'bun', 'long', 'short', 'ponytail', 'bald', 'long']), prop: pickOne(['phone', 'coffee', 'none']) });
    loungers.push({ p, pose: 'sit' });
    p.animate(0, { speed: 0, pose: 'sit' });
    p.group.position.set(seat.x, GROUND_Y, seat.z);
    p.group.rotation.y = seat.ry;
    scene.add(collapseRig(p.group));
  }

  // Chases (the real game's threat grid): La Neteja is slow and scares only
  // you, so your human dawdles; the correfoc is fast and scares you both.
  type ChaseKind = 'neteja' | 'correfoc' | 'gulls';
  let chase: null | { kind: ChaseKind; t: number; speed: number } = null;
  let chaseCooldown = 0;
  // What each prompt offers and what the key then does go by the same check, so none is offered in vain.
  const chaseReady = () => !(chase || chaseCooldown > 0 || offLeash || plaza.chasing() || anyDistrictBusy() || dimoniBoss.active);
  const chaseNear = (kind: ChaseKind) => (kind === 'gulls' ? Math.hypot(dog.x - level.fishBucket.x, dog.z - level.fishBucket.z) < 5
    : kind === 'neteja' ? Math.hypot(dog.x - sw.x, dog.z - sw.z) < 7
      : Math.hypot(dog.x - cf.x, dog.z - level.correfoc.z) < 9);
  const canCounterBark = () => chase?.kind === 'gulls' && gullThreat.active && gullThreat.t / gullThreat.dur > 0.42
    && Math.hypot(dog.x - gullThreat.tx, dog.z - gullThreat.tz) < 5.5;
  const canDig = (m: Level['mounds'][number]) => !m.dug && Math.hypot(m.x - dog.x, m.z - dog.z) < 1.6;
  const startChase = (kind: ChaseKind) => {
    if (!chaseReady()) return;
    chase = { kind, t: 0, speed: kind === 'neteja' ? 1.6 : 2.5 };
    if (kind === 'neteja') {
      hud.shout('LA NETEJA!', 'bad');
      hud.say('sweeper', 'Fora, gos!', 1.6, 'loud');
      hud.toast('Chase', 'Drag your human to the Rambla or into a side street', '#ff6b5a');
      audio.honk({ x: sw.x, z: sw.z });
    } else if (kind === 'gulls') {
      hud.shout('GAVINES!', 'loud');
      humanSay('Watch out for the gulls!', 1.8, 'loud');
      hud.toast('Gull swoop', 'Step out of the dive rings or bark [E] as they swoop, or run back to the promenade.', '#ff8a2a');
      gullThreat.wave = 0; gullThreat.active = false; gullThreat.dodged = 0; gullThreat.cd = 1.2; // time to read what this is
      audio.gull({ x: level.fishBucket.x, z: level.fishBucket.z });
      audio.flutter({ x: level.fishBucket.x, z: level.fishBucket.z });
    } else {
      hud.shout('CORREFOC!', 'loud');
      humanSay('Fire! Run!', 1.6, 'loud');
      hud.toast('Chase', 'Run for the underpass, both of you', '#ffb020');
      correfocRing.active = false; correfocRing.cd = 1.5; correfocRing.singed = false;
    }
    audio.hey();
  };
  const endChase = (won: boolean) => {
    if (!chase) return;
    const kind = chase.kind;
    chase = null;
    chaseCooldown = 10;
    if (kind === 'gulls') {
      gullThreat.active = false;
      swoopGulls.forEach((sg) => { sg.group.visible = false; });
    }
    if (kind === 'correfoc') correfocRing.active = false;
    if (won) {
      if (kind === 'gulls') {
        hud.shout('SCATTERED!', 'good');
        addBones(6);
        completeGoal('gulls');
      } else {
        hud.shout(kind === 'neteja' ? 'ESCAPED!' : 'SAFE!', 'good');
        addBones(kind === 'neteja' ? 5 : 6);
        completeGoal(kind);
      }
      feel.kick(0.18);
    } else if (kind === 'neteja') {
      hud.shout('SOAKED!', 'bad');
      burst(dog.x, dog.y + 0.6, dog.z, 0xbfe6ff, 30, 3, 3, 0.8, 7);
      dog.wet = 1;
      humanSay('Ugh, my shoes!', 1.8);
      audio.whine();
      feel.kick(0.35);
      feel.hitstop(0.08);
    } else if (kind === 'gulls') {
      hud.shout('PECKED!', 'bad');
      burst(dog.x, dog.y + 0.6, dog.z, 0xf4f4f0, 22, 2.5, 2.5, 0.7, 5);
      humanSay('Shoo!', 1.6, 'loud');
      audio.whine();
      feel.kick(0.4);
      feel.hitstop(0.08);
    } else {
      hud.shout('SINGED!', 'bad');
      burst(dog.x, dog.y + 0.6, dog.z, 0x3a3a40, 24, 2, 2.5, 0.9, 4);
      humanSay('My hair!', 1.8, 'loud');
      audio.whine();
      feel.kick(0.38);
      feel.hitstop(0.08);
    }
  };

  // Birds.
  interface Bird { wingFlap?: (t: number) => void; b: ReturnType<typeof makeBird>; hx: number; hz: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; fly: number; kind: 'gull' | 'pigeon'; baseY: number; peck?: number; hop?: number }
  const birds: Bird[] = [];
  const addBirds = (spots: [number, number][], kind: 'gull' | 'pigeon') => {
    for (const [x, z] of spots) {
      const b = makeBird(kind);
      const y = level.floor(x, z, 3);
      b.group.position.set(x, y, z);
      scene.add(collapseRig(b.group));
      birds.push({ b, hx: x, hz: z, x, y, z, vx: 0, vy: 0, vz: 0, fly: 0, kind, baseY: y });
    }
  };
  addBirds(level.birdSpots.pigeons, 'pigeon');
  addBirds(level.birdSpots.gulls, 'gull');
  // Sunbathers and anglers. The sunbathers and their towels are a group of their own: they
  // pack up when it rains, and at night.
  const beachers = new THREE.Group();
  beachers.add(level.beachTowels);
  bakeStatic(beachers);
  scene.add(beachers);
  for (const s of level.sunbathers) {
    const p = makePerson({ top: pickOne([0xe5487a, 0x1fc9b7, 0xffb020, 0x3d73c7]), skin: pickOne(NPC_SKINS), hair: pickOne(NPC_HAIRS), hairStyle: pickOne(['short', 'long', 'bun']), prop: 'none', swim: true, trousers: pickOne([0x1b1b1f, 0x2a5aa8, 0xe5487a, 0x1fc9b7, 0xffb020]) });
    loungers.push({ p, pose: 'lie' });
    p.animate(0, { speed: 0, pose: 'lie' });
    p.group.position.set(s.x, level.floor(s.x, s.z, 0) + 0.03, s.z);
    p.group.rotation.set(0, Math.PI / 2 + s.ry, s.tilt);
    beachers.add(collapseRig(p.group));
  }
  const arcadeLife = createArcadeLife(scene, { x: level.arcade.x, y: level.arcade.y, z: level.arcade.front, parts: level.arcade.parts });
  const boothLife = createBoothLife(scene, { booths: level.booths, parts: level.boothParts });
  for (const f of level.fishers) {
    const p = makePerson({ top: pickOne([0x667a5c, 0x4c6185, 0x6b5a48]), hair: 0x8a8a8a, hairStyle: pickOne(['short', 'bald']), prop: 'rod' });
    loungers.push({ p, pose: 'fish' });
    p.animate(0, { speed: 0, pose: 'fish' });
    p.group.position.set(f.x, level.floor(f.x, f.z, 3), f.z);
    p.group.rotation.y = f.ry;
    scene.add(collapseRig(p.group));
  }
  bakeStatic(statics);
  // Free dogs in the pipicà.
  const freeDogs = [
    { look: { breed: 'podenc' as const, fur: 0xb5642c, dark: 0x9a4e20, muzzle: 0xf4efe2, paws: 0xf4efe2, collar: 0x1fc9b7, scale: 0.92 } },
    { look: { breed: 'fluffy' as const, fur: 0xf4f1ea, dark: 0xe8e0d2, muzzle: 0xf4f1ea, paws: 0xf4f1ea, collar: 0xe5487a, scale: 0.75 } },
  ].map((d, i) => {
    const m = makeDog(d.look);
    scene.add(collapseRig(m.group));
    return { m, x: PIPICA.x0 + 6 + i * 6, z: -27, tx: PIPICA.x0 + 10, tz: -28, heading: 0, speed: 0, t: rand(0, 3) };
  });

  // Fireworks for the Dimoni.
  const fireworks: { x: number; y: number; z: number; t: number; color: number }[] = [];

  // Thunder rolls in after each lightning strike, later the farther out it struck (sound at 343 m/s).
  skySys.onThunder = (d) => { window.setTimeout(() => audio.rumble(2.6 + Math.random() * 1.4), Math.min(3000, (d / 343) * 1000)); };
  skySys.bindTargets({
    waterMat: level.waterMat,
    lampGlass: level.lampGlass,
    litWindowMat: level.litWindowMat,
    underpassLight: level.underpassLight,
    wetMats: level.wetMats,
    get phoneScreen() { return humanM.phoneScreen; },
    riderLights: riders.map((r) => r.light),
  });

  // ---- Helpers ------------------------------------------------------------------------
  const activeBox = (b: Level['boxes'][number], y: number) => b.minY === undefined || y >= b.minY;
  const activeCircle = (c: Level['circles'][number], y: number) => (c.minY === undefined || y >= c.minY) && (c.maxY === undefined || y < c.maxY);

  /** Push a body out of colliders. feetY lets jumps clear low things. */
  const dynBoxes: Level['boxes'] = [];
  const collide = (p: { x: number; z: number }, r: number, feetY: number) => {
    for (const b of dynBoxes) {
      const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < r && d > 1e-4) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
      else if (d <= 1e-4) p.x = p.x < (b.x0 + b.x1) / 2 ? b.x0 - r : b.x1 + r;
    }
    for (const c of level.grid.circlesNear(p.x, p.z, r + 0.05)) {
      if (!activeCircle(c, feetY) || feetY > c.top - 0.02) continue;
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + r;
      if (d < min) {
        if (d > 1e-4) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
        else p.x += min;
      }
    }
    for (const b of level.grid.boxesNear(p.x, p.z, r + 0.05)) {
      if (!activeBox(b, feetY) || feetY > b.top - 0.02) continue;
      const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d > 1e-4) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
        else {
          // Inside: leave by the nearest edge.
          const opts = [[p.x - b.x0, -1, 0], [b.x1 - p.x, 1, 0], [p.z - b.z0, 0, -1], [b.z1 - p.z, 0, 1]];
          opts.sort((a, c) => a[0] - c[0]);
          const [, ox, oz] = opts[0];
          if (ox) p.x = ox < 0 ? b.x0 - r : b.x1 + r;
          else p.z = oz < 0 ? b.z0 - r : b.z1 + r;
        }
      }
    }
  };
  /**
   * Moved from (x0, z0) by the leash, maybe a long way in one step: go there in short steps, so a
   * railing on the way stops them. In one step they came out on its far side.
   */
  const pulled = (p: { x: number; z: number }, x0: number, z0: number, r: number, feetY: number) => {
    const dx = p.x - x0, dz = p.z - z0, n = Math.min(40, Math.ceil(Math.hypot(dx, dz) / 0.1));
    if (n > 1) { p.x = x0; p.z = z0; }
    for (let i = 0; i < n; i++) {
      if (n > 1) { p.x += dx / n; p.z += dz / n; }
      collide(p, r, feetY);
    }
  };
  // Millie's and her human's floors: seabed, or swimming height where it's deep.
  // Paw and shoe prints in the sand.
  const prints = createFootprints(scene);
  let dogSwimming = false;
  let humanSwimming = false;
  const dogFloor = (x: number, z: number, y: number) => {
    const f = level.floor(x, z, y);
    return f < WATER_Y - SWIM_DEPTH && level.surface(x, z, y) === 'water' ? WATER_Y - SWIM_SINK : f;
  };
  const humanFloor = (x: number, z: number, y: number) => {
    const f = level.floor(x, z, y);
    return f < WATER_Y - HUMAN_SWIM_DEPTH && level.surface(x, z, y) === 'water' ? WATER_Y - HUMAN_SWIM_SINK : f;
  };
  const solids = { floor: level.floor, collide: (p: { x: number; z: number }, r: number, feetY: number) => collide(p, r, feetY) };
  const blockLedge = (p: { x: number; z: number }, x0: number, z0: number, feetY: number) => {
    if (level.floor(p.x, p.z, feetY) <= feetY + STEP_UP) return;
    if (level.floor(p.x, z0, feetY) <= feetY + STEP_UP) { p.z = z0; return; }
    if (level.floor(x0, p.z, feetY) <= feetY + STEP_UP) { p.x = x0; return; }
    p.x = x0; p.z = z0;
  };
  // People, animals and vehicles are solid too (solid.ts), and so are the pair to each other.
  let nearBodies: ReturnType<typeof gatherBodies> = [];
  const notHer = (o: THREE.Object3D) => o === dogM.group;
  const notThem = (o: THREE.Object3D) => o === humanM.group || o === dogM.group;
  const squeeze = new Squeeze();
  /** Out of whoever is in the way, then out of any wall that put her in. */
  const collideAll = (p: { x: number; z: number }, r: number, feetY: number) => {
    const me = p === dog;
    if (pushOut(p, r, feetY, me && !whirl && !human.seated && !human.slide && !squeeze.on ? notHer : notThem)) collide(p, r, feetY);
  };
  const nearbyPoles = (x: number, z: number, rad: number, y: number) =>
    level.grid.circlesNear(x, z, rad).filter((c) => c.obstacle && activeCircle(c, y) && Math.abs(c.x - x) < rad && Math.abs(c.z - z) < rad).map((c) => c.obstacle!);

  const debug = { wayRound, hops: 0, freed: 0, detour: null as unknown, trail: null as unknown };
  // Leash corrections: warn once before the first, explain the first few.
  let patienceWarned = false;
  let corrections = 0;
  let swHonkCd = 0;
  let nightBarks = 0;
  let dogBarkT = 0;
  let dogLandT = 0;
  let wasDogOnGround = true;
  let prevDogHeading = startHeading;
  let dogTurn = 0;
  const handPos = new THREE.Vector3();
  const collarPos = new THREE.Vector3();
  // The leash hand, computed from the body (the model's matrices lag a frame,
  // which matters after a teleport, a fling or a re-clip).
  const handXZ = () => {
    const c = Math.cos(human.heading), s = Math.sin(human.heading);
    const fwd = humanSwimming ? 0.72 : 0.3;
    return { x: human.x + fwd * c + 0.25 * s, z: human.z + fwd * s - 0.25 * c };
  };

  // ---- Input --------------------------------------------------------------------------
  const held = new Set<string>();
  const touchVec = { x: 0, z: 0 }, padVec = { x: 0, z: 0 };
  let camYaw = 0; // 0 = looking toward the sea (−Z)
  // The yaw the controls are read in. While a direction is held it only eases toward the camera
  // (CONTROL_EASE), so a camera that turns mid-run never swings the controls round with it; with
  // nothing held it snaps back to the camera. See camera.ts for the follow camera's own rules.
  let controlYaw = 0;
  let moveHeld = false;
  let forwardInput = false;
  let forwardEdge = false;

  const inputDir = () => {
    let ix = touchVec.x + padVec.x, iz = touchVec.z + padVec.z;
    for (const k of held) { const m = MOVE[k]; if (m) { ix += m[0]; iz += m[1]; } }
    const l = Math.hypot(ix, iz);
    moveHeld = l >= 0.05;
    if (l < 0.05) { forwardInput = false; forwardEdge = false; return { x: 0, z: 0, mag: 0 }; }
    if (l > 1) { ix /= l; iz /= l; }
    const isFwd = iz < -0.35;
    forwardEdge = isFwd && !forwardInput;
    forwardInput = isFwd;
    // Screen-relative: forward is where the camera looked when the keys went down.
    const fx = Math.sin(controlYaw), fz = -Math.cos(controlYaw);
    const rx = -fz, rz = fx;
    return { x: rx * ix + fx * -iz, z: rz * ix + fz * -iz, mag: Math.min(1, l) };
  };

  // ---- Actions ------------------------------------------------------------------------
  const doJump = () => {
    if (!dog.onGround || panels.coriolisFocus || panels.catFocus || panels.podOpen || dogSwimming) return;
    dog.vy = 6.5;
    dog.onGround = false;
    audio.jump();
  };

  const doMark = () => {
    if (dog.peeing > 0 || !dog.onGround || dogSwimming) return;
    if (pee < 0.2) { audio.whine(); hud.banner('Out of pee: drink at a fountain', 'news'); return; }
    pee = Math.max(0, pee - 0.25);
    dog.peeing = 0.8;
    audio.pee();
    let best: Level['circles'][number] | null = null, bd = 1.3;
    for (const c of level.grid.circlesNear(dog.x, dog.z, 2)) {
      if (!c.canPee || !activeCircle(c, dog.y)) continue;
      const d = Math.hypot(c.x - dog.x, c.z - dog.z) - c.r;
      if (d < bd) { bd = d; best = c; }
    }
    const sx = best ? lerp(best.x, dog.x, 0.55) : dog.x - Math.cos(dog.heading) * 0.35;
    const sz = best ? lerp(best.z, dog.z, 0.55) : dog.z - Math.sin(dog.heading) * 0.35;
    addStain(sx, level.floor(sx, sz, dog.y) + 0.02, sz);
    if (best && !markedSpots.has(best)) {
      markedSpots.add(best);
      marked++;
      streak = streakT > 0 ? streak + 1 : 1;
      streakT = 8;
      hud.shout(streak > 1 ? `MARKED x${streak}` : 'MARKED', 'good');
      bones += streak;
      bumpGoal('mark', marked);
    }
    if (best?.kind === 'furgoneta') furgoneta.poke(time);
  };

  const doBark = () => {
    dogBarkT = 0.24;
    if (Math.hypot(dog.x - level.stemma.x, dog.z - level.stemma.z) < 10) stemmaBarkPulse = 1;
    if (skySys.getMode() === 'night' && ++nightBarks % 3 === 0) audio.howl();
    else audio.bark();
    life.bark();
    plaza.bark();
    hillL.live?.bark();
    marinaL.live?.bark();
    gorgL.live?.bark();
    rondaL.live?.bark();
    fabricaL.live?.bark();
    santpauL.live?.bark();
    pepVenturaL.live?.bark();
    montgatL.live?.bark();
    farCoastL.live?.bark();
    straysL.live?.bark();
    furgoneta.bark(dog.x, dog.z, time);
    if (canCounterBark()) {
      gullThreat.active = false;
      gullThreat.cd = 0.7;
      gullThreat.dodged++;
      hud.shout('COUNTER-BARK!', 'good');
      feel.hitstop(0.08);
      feel.kick(0.25);
      burst(gullThreat.tx, level.floor(gullThreat.tx, gullThreat.tz, 0) + 0.6, gullThreat.tz, 0xf4f4f0, 18, 2.6, 2.2, 0.7, 5);
      audio.flutter({ x: gullThreat.tx, z: gullThreat.tz });
      audio.gull({ x: gullThreat.tx, z: gullThreat.tz });
      if (gullThreat.dodged >= 2) endChase(true);
    }
    burst(dog.x + Math.cos(dog.heading) * 0.5, dog.y + 0.75, dog.z + Math.sin(dog.heading) * 0.5, 0xffb020, 5, 1.5, 1.2, 0.4, 2);
    let scared = 0;
    for (const b of birds) {
      if (b.fly <= 0 && Math.hypot(b.x - dog.x, b.z - dog.z) < 7) {
        const dx = b.x - dog.x, dz = b.z - dog.z, d = Math.hypot(dx, dz) || 1;
        b.vx = (dx / d) * rand(4, 7); b.vz = (dz / d) * rand(4, 7); b.vy = rand(3, 5);
        b.fly = 6;
        scared++;
      }
    }
    if (scared) {
      audio.flutter({ x: dog.x, z: dog.z });
      { const g = birds.find((b) => b.kind === 'gull' && b.fly > 5.9); if (g) audio.gull({ x: g.x, z: g.z }); }
      completeGoal('birds');
    }
    dimoniBoss.bark();
    tabalers.bark();
    for (const kind of ['gulls', 'neteja', 'correfoc'] as const) if (chaseNear(kind)) startChase(kind);
    for (const w of walkers) {
      if (Math.hypot(w.x - dog.x, w.z - dog.z) < 3.5 && w.saidT <= 0) {
        hud.say(w.id, pickOne(['Ai!', 'Quin ensurt!', 'Hola, bonica!', 'Shh!']), 1.4);
        w.saidT = 4;
      }
    }
  };

  const doPickup = () => {
    if (dog.carrying) {
      // Drop.
      const fx = dog.x + Math.cos(dog.heading) * 0.55, fz = dog.z + Math.sin(dog.heading) * 0.55;
      if (plaza.drop(fx, fz)) return;
      if (marinaL.live?.drop(fx - MARINA_DX, fz)) return;
      if (gorgL.live?.drop(fx - GORG_DX, fz)) return;
      if (rondaL.live?.drop(fx - RONDA_DX, fz - RONDA_DZ)) return;
      if (fabricaL.live?.drop(fx, fz)) return;
      if (santpauL.live?.drop(fx, fz)) return;
      if (pepVenturaL.live?.drop(fx, fz)) return;
      if (montgatL.live?.drop(fx, fz)) return;
      if (farCoastL.live?.drop(fx, fz)) return;
      if (dog.carrying === 'questBall') {
        questBall.held = false;
        questBall.x = fx; questBall.z = fz;
        if (Math.hypot(fx - Q.kid.x, fz - Q.kid.z) < 3.2) {
          questBall.done = true;
          hud.say('kid', 'Gràcies, gossa!', 2.2, 'win');
          finishQuest('ball', 'BALL RETURNED', 5);
          questBall.m.visible = false;
        }
      } else {
        ball.held = false;
        ball.x = fx; ball.z = fz;
        // Bring it to your human on the bench and they'll throw it.
        if (offLeash && Math.hypot(fx - human.x, fz - human.z) < 2.2) {
          const tx = rand(PIPICA.x0 + 3, PIPICA.x1 - 2), tz = rand(PIPICA.z0 + 2, PIPICA.z1 - 2);
          ball.vx = (tx - fx) * 0.9; ball.vz = (tz - fz) * 0.9;
          hud.say('human', 'Fetch!', 1.2);
          addBones(1);
        }
      }
      dog.carrying = null;
      audio.click();
      return;
    }
    if (plaza.pickup()) return;
    if (marinaL.live?.pickup()) return;
    if (gorgL.live?.pickup()) return;
    if (rondaL.live?.pickup()) return;
    if (fabricaL.live?.pickup()) return;
    if (santpauL.live?.pickup()) return;
    if (pepVenturaL.live?.pickup()) return;
    if (montgatL.live?.pickup()) return;
    if (farCoastL.live?.pickup()) return;
    if (!ball.held && Math.hypot(ball.x - dog.x, ball.z - dog.z) < 0.9) { ball.held = true; dog.carrying = 'ball'; audio.pickup(); return; }
    if (!questBall.held && !questBall.done && Math.hypot(questBall.x - dog.x, questBall.z - dog.z) < 0.9) {
      questBall.held = true; dog.carrying = 'questBall'; audio.pickup();
      hud.banner('Take the ball back to the kid on the balcony', 'news');
      return;
    }
    tow.toggleHook(dog.x, dog.z);
  };

  // ---- Toolbar & boardwalk booth panels -----------------------------------------------
  const soundBtn = q<HTMLButtonElement>('[data-sound]');
  const setSound = (on: boolean) => {
    if (on) audio.enable();
    else {
      audio.disable();
      podcast.stop();
    }
    if (soundBtn) {
      soundBtn.setAttribute('aria-pressed', String(on));
      soundBtn.textContent = on ? (soundBtn.dataset.labelOn ?? 'Sound on') : (soundBtn.dataset.labelOff ?? 'Sound off');
    }
  };
  const arcadeTofu = new ArcadeTofu({
    model: boothTofuM, sim: catSim, screen: level.catScreen, home: level.boothTofuAnchor, floorY: GROUND_Y + 0.018,
    onSwat: (caught) => {
      const near = Math.hypot(dog.x - arcadeTofu.x, dog.z - arcadeTofu.z);
      if (caught && near < 8) hud.say('booth-tofu', 'Gotcha!', 1.1, 'win');
      if (near < 9 && Math.random() < 0.3) audio.meow({ x: arcadeTofu.x, z: arcadeTofu.z });
    },
  });
  const panels = createBoothPanels({
    root,
    host,
    hud,
    audio,
    coriolis,
    catSim,
    podcast,
    podLabels,
    completeGoal,
    setSound,
    onCatPounce: (u, v) => arcadeTofu.leapAt(u, v, true),
    getTimeMs: () => time * 1000,
  });
  soundBtn?.addEventListener('click', () => setSound(!audio.on));
  const camBtn = q<HTMLButtonElement>('[data-camera]');
  const camLabel = (m: CamMode) => {
    if (!camBtn) return '';
    return m === 'street'
      ? (camBtn.dataset.camStreet ?? 'Cam: Street')
      : m === 'follow'
        ? (camBtn.dataset.camFollow ?? 'Cam: Follow')
        : (camBtn.dataset.camOverhead ?? 'Cam: Overhead');
  };
  const cycleCam = () => {
    camMode = camMode === 'street' ? 'follow' : camMode === 'follow' ? 'overhead' : 'street';
    if (camBtn) camBtn.textContent = camLabel(camMode);
  };
  camBtn?.addEventListener('click', cycleCam);
  const humanBtn = q<HTMLButtonElement>('[data-human]');
  const labelHuman = () => { if (humanBtn) humanBtn.textContent = (humanId === 'him' ? humanBtn.dataset.humanHim : humanBtn.dataset.humanHer) ?? humanBtn.textContent; };
  labelHuman();
  humanBtn?.addEventListener('click', () => {
    const was = humanM;
    humanId = otherHuman(humanId);
    saveHuman(humanId);
    humanM = humanOf(humanId);
    was.group.visible = false;
    humanM.group.visible = true;
    humanM.group.position.copy(was.group.position);
    humanM.group.rotation.copy(was.group.rotation);
    if (humanM.phoneScreen && was.phoneScreen) humanM.phoneScreen.emissiveIntensity = was.phoneScreen.emissiveIntensity;
    labelHuman();
  });
  const setCamMode = (m: CamMode) => { if (camMode !== m) { camMode = m; if (camBtn) camBtn.textContent = camLabel(m); } };

  // Camera controls: wheel / pinch / − = zoom in any mode; left or right drag / I J K L / [ ] / right stick orbit; O / Home / middle-click recenter.
  let camZoom = 1, camPitch = 1, camHandsOff = 0, camRecenter = false, manualOrbitNow = false;
  const zoomBy = (f: number) => { camZoom = clamp(camZoom * f, 0.5, 2.2); };
  const orbitBy = (dYaw: number, dPitch = 0) => {
    if (camMode !== 'follow') { followYaw = camMode === 'street' ? -Math.PI / 2 : followYaw; setCamMode('follow'); }
    followYaw += dYaw;
    camPitch = clamp(camPitch + dPitch, 0.35, 2.2);
    camHandsOff = 4.5; // let auto-follow stay out of the way while you look around
    camRecenter = false;
    if (dYaw || dPitch) manualOrbitNow = true;
  };
  const recenterCam = () => {
    if (camMode !== 'follow') setCamMode('follow');
    camHandsOff = 0;
    camRecenter = true;
  };
  if (camBtn) camBtn.textContent = camLabel(camMode);
  host.addEventListener('wheel', (e) => {
    // Only while playing, so the page still scrolls past the game.
    if (!host.contains(document.activeElement) && !fs.full) return;
    e.preventDefault();
    zoomBy(Math.exp(e.deltaY * 0.0012));
  }, { passive: false });
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  let drag: null | { id: number; x: number; y: number; moved: boolean } = null;
  const touches = new Map<number, { x: number; y: number }>();
  let pinchDist = 0;
  const pinchSpan = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  host.addEventListener('pointerdown', (e) => {
    if (e.target !== renderer.domElement) return;
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        drag = null;
        pinchDist = pinchSpan();
      } else if (touches.size === 1) {
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      }
      return;
    }
    if (e.button === 1) { e.preventDefault(); recenterCam(); return; }
    if (e.button !== 0 && e.button !== 2) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  });
  host.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        const dist = pinchSpan();
        if (pinchDist > 10 && dist > 10) zoomBy(pinchDist / dist);
        pinchDist = dist;
        return;
      }
    }
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (panels.catFocus || panels.coriolisFocus) return;
    if (!drag.moved) { drag.moved = true; try { renderer.domElement.setPointerCapture(e.pointerId); } catch {} }
    drag.x = e.clientX; drag.y = e.clientY;
    orbitBy(dx * 0.006, dy * 0.006);
  });
  const endDrag = (e: PointerEvent) => {
    if (touches.delete(e.pointerId) && touches.size < 2) pinchDist = 0;
    if (drag && e.pointerId === drag.id) {
      const wasTap = !drag.moved && e.type === 'pointerup';
      drag = null;
      if (wasTap && level.catScreen.mesh && (panels.catFocus || Math.hypot(dog.x - level.catScreen.viewX, dog.z - level.catScreen.viewZ) < 9)) {
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          tapNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          tapNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(tapNdc, camera);
          const hits = raycaster.intersectObject(level.catScreen.mesh, false);
          if (hits.length && hits[0].uv) {
            panels.triggerCatPounce(hits[0].uv.x, 1 - hits[0].uv.y);
          }
        }
      }
    }
  };
  host.addEventListener('pointerup', endDrag);
  host.addEventListener('pointercancel', endDrag);

  // Two fullscreen modes ("window" and "screen") (fullscreen.ts).
  let camKick = 0;
  const fs = createFullscreen({ root, host, onEnter: () => { camKick = 1; } });
  const { setFull, restoreFs, canRealFs } = fs;



  // ---- Keyboard (only while the stage has focus) --------------------------------------
  const resetWalk = () => {
    dog.x = level.start.dog.x; dog.z = level.start.dog.z; dog.y = RAMBLA_Y; dog.vx = dog.vz = dog.vy = 0; dog.onGround = true; dogSwimming = false;
    unseat(); human.x = level.start.human.x; human.z = level.start.human.z; human.y = RAMBLA_Y; human.vx = human.vz = 0; humanSwimming = false;
    human.state = 'walk'; whirl = null; yank = null; slingshot.reset(); tow.reset(); offLeash = false; dog.carrying = null; ball.held = false; questBall.held = false;
    leash.reset(dog, handXZ());
    followYaw = startHeading; camPitch = 1; camZoom = 1; camHandsOff = 0; camRecenter = false; steadyWalk = 0;
    camSnap = true;
    plaza.reset();
    hillL.live?.reset();
    marinaL.live?.reset();
    gorgL.live?.reset();
    rondaL.live?.reset();
    traffic.reset();
    fabricaL.live?.reset();
    santpauL.live?.reset();
    pepVenturaL.live?.reset();
    montgatL.live?.reset();
    farCoastL.live?.reset();
    dimoniBoss.reset();
    tabalers.reset();
    hud.banner('Back where we started', 'news');
  };
  let departing = false;
  /** Whether the metro menu (pick an entrance or the 2D street) is open at a metro entrance. */
  let metroMenu = false;
  /** While a metro ride warms its destination, the per-frame streamer waits (they would race). */
  let metroWarming = false;
  /** Ride the metro to another entrance: down the stairs, build what is near it, and up again. */
  const rideMetro = (id: string) => {
    const dest = level.metros[id];
    if (!dest || departing) return;
    departing = true;
    metroMenu = false;
    releaseAll();
    audio.chime();
    void playDepartureDoors(host, `Metro L2 · ${dest.label}…`, reducedMotion, 'metro').then(async () => {
      // Behind the closed doors: move first, then build what is near the destination with the
      // per-frame streamer paused, so the two never work on the same district.
      dog.x = dest.dog.x; dog.z = dest.dog.z; dog.vx = dog.vz = dog.vy = 0; dog.onGround = true;
      dog.heading = dest.heading;
      unseat(); human.x = dest.human.x; human.z = dest.human.z; human.vx = human.vz = 0;
      metroWarming = true;
      try {
        await runSliced(streamer.warm(dest.dog.x, dest.dog.z), () => {}, 14);
      } finally {
        metroWarming = false;
      }
      dog.y = dogFloor(dog.x, dog.z, 5);
      human.y = humanFloor(human.x, human.z, 5);
      leash.reset(dog, handXZ());
      camSnap = true;
      host.querySelectorAll('.loading.depart').forEach((el) => el.remove());
      departing = false;
      hud.toast('Up from the metro', dest.label);
    });
  };
  // Back from the 2D street can restore this page from the bfcache with the doors shut.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    departing = false;
    host.querySelectorAll('.loading.depart').forEach((el) => el.remove());
  });
  const localePrefix = root.dataset.localePrefix ?? '';
  const withLocale = (href: string) =>
    localePrefix && href.startsWith('/') && !href.startsWith(`${localePrefix}/`) && href !== localePrefix
      ? `${localePrefix}${href}`
      : href;
  const goToStop = (stop: Level['stops'][number]) => {
    if (departing) return;
    podcast.stop();
    if (stop.id === 'station') {
      departing = true;
      releaseAll();
      audio.trainHorn();
      const dest = new URL(withLocale(stop.href || '/?via=train'), location.origin);
      if (audio.on) dest.searchParams.set('sound', '1');
      if (fs.mode !== 'off') dest.searchParams.set('fs', fs.mode);
      void playDepartureDoors(host, 'Boarding R1 · Back to 2D street…', reducedMotion).then(() => {
        location.href = dest.pathname + dest.search + dest.hash;
      });
      return;
    }
    if (stop.id === 'metro') {
      // Down the stairs and onto the metro, to the 2D street's own metro entrance.
      departing = true;
      releaseAll();
      audio.chime();
      const dest = new URL(withLocale(stop.href || '/?via=metro'), location.origin);
      if (audio.on) dest.searchParams.set('sound', '1');
      if (fs.mode !== 'off') dest.searchParams.set('fs', fs.mode);
      void playDepartureDoors(host, 'Metro L2 · Back to 2D street…', reducedMotion, 'metro').then(() => {
        location.href = dest.pathname + dest.search + dest.hash;
      });
      return;
    }
    location.href = stop.href?.startsWith('/') ? withLocale(stop.href) : stop.href;
  };

  // ---- Going home (ending.ts) ----------------------------------------------------------
  const homeDoor = { x: HILL.home.x - 0.7, z: HILL.home.z, y: HILL.topY };
  const ending = new Ending(homeDoor, reducedMotion);
  let endFrame: ReturnType<Ending['update']>['frame'] | null = null;
  /** The sky to go back to if the player keeps walking. */
  let skyBefore: ReturnType<typeof skySys.getMode> = 'day';
  const endCard = createEndingCard(host, withLocale, () => ending.leave());
  const nearHome = () => !ending.active && !departing && !chase && !whirl && !yank && !offLeash && doneKeys.has('hill:home')
    && dog.y > HILL.topY - 1 && Math.hypot(dog.x - HILL.home.x, dog.z - HILL.home.z) < 3;
  const goHome = () => {
    releaseAll();
    minimap.toggle(false);
    dog.carrying = null; ball.held = false; questBall.held = false;
    human.state = 'walk';
    audio.click();
    ending.start();
  };
  /** Steps the ending in place of the physics while it runs. */
  const updateEnding = (dt: number) => {
    const { frame, event } = ending.update(dt);
    endFrame = event === 'out' ? null : frame;
    if (event === 'cut') {
      skyBefore = skySys.getMode();
      if (skyBefore === 'day') skySys.applySky('sunset');
    } else if (event === 'card') {
      audio.goal();
      endCard.show({
        goals: goals.filter((g) => g.done).length, goalsTotal: goals.length, bones,
        marks: goal('mark').count ?? 0, cats: goal('cats').count ?? 0, combo: bestCombo,
      });
    } else if (event === 'out') {
      if (skySys.getMode() !== skyBefore) skySys.applySky(skyBefore);
      dog.x = homeDoor.x + 2.6; dog.z = homeDoor.z; dog.heading = 0;
      unseat(); human.x = homeDoor.x + 1.3; human.z = homeDoor.z + 0.5; human.heading = 0;
      dog.vx = dog.vz = dog.vy = human.vx = human.vz = 0;
      dog.y = dogFloor(dog.x, dog.z, HILL.topY + 1); human.y = humanFloor(human.x, human.z, HILL.topY + 1);
      dogM.group.visible = humanM.group.visible = dogShadow.visible = true;
      leash.reset(dog, handXZ());
      camSnap = true;
      host.focus({ preventScroll: true }); // the card took the keyboard with it
    }
    if (ending.phase === 'leaving') endCard.hide();
    const leaf = hillDistrict.root.getObjectByName('home-door');
    if (leaf) leaf.rotation.y = -(endFrame?.door ?? 0) * 1.75;
    // Until the cut they stand where they were.
    if (!endFrame || ending.phase === 'fade') { dog.vx = dog.vz = human.vx = human.vz = 0; return; }
    for (const [who, a] of [[dog, endFrame.dog], [human, endFrame.human]] as const) {
      who.x = a.x; who.z = a.z; who.heading = a.heading; who.y = HILL.topY;
      who.vx = Math.cos(a.heading) * a.speed; who.vz = Math.sin(a.heading) * a.speed;
    }
    dog.vy = 0; dog.onGround = true;
    dogM.group.visible = !endFrame.dog.inside;
    humanM.group.visible = !endFrame.human.inside;
    leash.reset(dog, handXZ());
  };
  host.addEventListener('pointerdown', () => ending.skip());

  q('[data-restart]')?.addEventListener('click', resetWalk);
  const PROMPT_CODE: Record<string, string> = { X: 'KeyX', Enter: 'Enter', G: 'KeyG', E: 'KeyE', Space: 'Space', 1: 'Digit1', 2: 'Digit2', 3: 'Digit3' };
  let digPulse = 0;
  let digSfxCd = 0;
  hud.onPrompt = (k) => {
    engage();
    const code = PROMPT_CODE[k];
    if (!code) return;
    if (code === 'Space') digPulse = Math.max(digPulse, 0.3);
    onKey(code);
    onKeyUp(code);
  };
  const onKey = (code: string, e?: KeyboardEvent) => {
    const repeat = e?.repeat ?? false;
    if (ending.active) {
      // Nothing to steer: any key goes to the card, and Escape on the card goes back out.
      if (code !== 'Tab') e?.preventDefault();
      if (!repeat && ending.phase === 'card') { if (code === 'Escape') ending.leave(); } else if (!repeat) ending.skip();
      return;
    }
    if (panels.coriolisFocus) {
      if (code === 'Escape' || code === 'KeyX') { e?.preventDefault(); if (!repeat) panels.toggleCoriolis(); return; }
      const cmd: SimCommand | null = code === 'KeyM' ? 'Menu' : code === 'KeyS' ? 'Settings' : code === 'KeyC' ? 'Overlay' : code === 'Space' ? 'Next' : code === 'KeyH' ? 'Home' : null;
      if (cmd) { e?.preventDefault(); if (!repeat) coriolis.command(cmd, time * 1000); return; }
      if (code === 'KeyR') { e?.preventDefault(); if (!repeat) coriolis.rotate(time * 1000); return; }
      const ck = CORIOLIS_KEYS[code];
      if (ck) { e?.preventDefault(); coriolis.setHeld(ck, true); coriolis.key(ck, time * 1000); }
      return;
    }
    if (panels.catFocus) {
      if (code === 'Escape' || code === 'KeyX') { e?.preventDefault(); if (!repeat) panels.setCat(false); return; }
      if (!repeat && (code === 'KeyP' || code === 'KeyC')) { e?.preventDefault(); catSim.cyclePalette(); audio.click(); panels.syncCatUi(); return; }
      if (!repeat && (code === 'KeyS' || code === 'Tab')) { e?.preventDefault(); catSim.cycleSize(); audio.click(); panels.syncCatUi(); return; }
      if (!repeat && code === 'KeyW') { e?.preventDefault(); catSim.toggleWatchOnly(); audio.click(); panels.syncCatUi(); return; }
      if (!repeat && (code === 'Space' || code === 'Enter')) {
        e?.preventDefault();
        const ms = catSim.getMouseState();
        panels.triggerCatPounce(ms.u, ms.v);
        return;
      }
      return;
    }
    if (panels.podOpen) {
      if (code === 'Escape' || code === 'KeyX') { e?.preventDefault(); if (!repeat) panels.setPod(false); return; }
      if (!repeat && (code === 'Space' || code === 'KeyK')) { e?.preventDefault(); panels.togglePod(); audio.click(); return; }
      if (!repeat && (code === 'ArrowRight' || code === 'KeyL')) { e?.preventDefault(); podcast.next(); audio.click(); return; }
      if (!repeat && (code === 'ArrowLeft' || code === 'KeyJ')) { e?.preventDefault(); podcast.prev(); audio.click(); return; }
      if (code === 'ArrowUp' || code === 'ArrowDown') { e?.preventDefault(); podcast.seek(podcast.time + (code === 'ArrowUp' ? 15 : -15)); return; }
      if (!repeat && code.startsWith('Digit')) {
        const n = Number(code.slice(5)) - 1;
        if (podcast.shows[n]) { e?.preventDefault(); podcast.selectShow(n); audio.click(); return; }
      }
      return;
    }
    if (MOVE[code] || ['Space', 'Tab', 'Enter', 'ShiftLeft', 'ShiftRight'].includes(code)) e?.preventDefault();
    held.add(code);
    if (repeat) return;
    switch (code) {
      case 'KeyV': doJump(); break;
      case 'KeyQ': case 'Delete': doMark(); break;
      case 'KeyE': doBark(); break;
      case 'KeyG': case 'PageDown': doPickup(); break;
      case 'KeyC': cycleCam(); break;
      case 'Tab': hud.toggleGoals(); break;
      case 'KeyM': minimap.toggle(); break;
      case 'KeyN': void panels.nextSong(); break;
      case 'Minus': case 'NumpadSubtract': zoomBy(1.15); break;
      case 'Equal': case 'NumpadAdd': zoomBy(1 / 1.15); break;
      case 'BracketLeft': case 'BracketRight':
      case 'KeyI': case 'KeyJ': case 'KeyK': case 'KeyL': orbitBy(0); break;
      case 'KeyO': case 'Home': recenterCam(); break;
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': {
        const n = Number(code.slice(5)) - 1;
        if (metroMenu && nearStop?.id === 'metro' && n < 3) {
          const id = level.metroOrder[n];
          if (id && id !== nearStop.station) rideMetro(id);
          break;
        }
        skySys.go((['day', 'sunset', 'rain', 'night'] as const)[n]);
        break;
      }
      case 'KeyR': resetWalk(); break;
      case 'KeyX':
        if (nearCoriolis()) panels.toggleCoriolis();
        else if (nearCatBooth()) panels.setCat(!panels.catFocus);
        else if (nearPodBooth()) panels.setPod(!panels.podOpen);
        else if (nearStemma() || panels.stemmaOpen) panels.setStemma(!panels.stemmaOpen);
        else if (nearHome()) goHome();
        break;
      case 'Escape':
        if (minimap.enlarged) minimap.toggle(false);
        else if (panels.stemmaOpen) panels.setStemma(false);
        else if (panels.catFocus) panels.setCat(false);
        else if (panels.podOpen) panels.setPod(false);
        else if (fs.full) setFull(false);
        else host.blur();
        break;
      case 'Enter':
        // At a metro entrance the first Enter opens the menu; Enter again takes the metro to the 2D street.
        if (nearStop?.id === 'metro' && !metroMenu) { metroMenu = true; audio.click(); }
        else if (nearStop) goToStop(nearStop);
        break;
    }
  };
  const onKeyUp = (code: string) => {
    held.delete(code);
    const ck = CORIOLIS_KEYS[code];
    if (ck) coriolis.setHeld(ck, false);
  };
  const releaseAll = () => {
    held.clear(); coriolis.clearHeld(); touchVec.x = touchVec.z = 0;
    touches.clear(); pinchDist = 0; drag = null;
    stick?.classList.remove('sprinting');
    root.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach((b) => b.classList.remove('held'));
  };
  host.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    // Buttons inside the stage keep Enter/Space/Tab for themselves; every other key drives the game.
    if (t !== host && !(t.closest('button') && !['Enter', 'NumpadEnter', 'Space', 'Tab'].includes(e.code))) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Tab' && e.shiftKey) return;
    onKey(e.code, e);
  });
  host.addEventListener('keyup', (e) => onKeyUp(e.code));
  // After clicking a toolbar or panel button, hand the keyboard straight back to the game.
  host.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b && host.contains(b) && !b.closest('[data-touch]') && e.detail > 0) host.focus({ preventScroll: true });
  });
  host.addEventListener('blur', releaseAll);
  window.addEventListener('blur', releaseAll);
  host.addEventListener('pointerdown', (e) => { if (e.target === renderer.domElement) host.focus({ preventScroll: true }); });

  // ---- Gamepad (gamepad.ts): read once a frame, and only once one has shown itself -------
  const padReader = new PadReader();
  let padSeen = false, padInUse = false;
  window.addEventListener('gamepadconnected', () => { padSeen = true; });
  /** Back to the keyboard's names as soon as a key is pressed. */
  host.addEventListener('keydown', () => { if (padInUse) { padInUse = false; hud.setKeyNames(null); } }, true);
  const activePad = () => (padSeen ? [...navigator.getGamepads()].find((p) => p?.connected && p.mapping === 'standard') : null) ?? null;
  const rumble = (strong: number, ms: number) => {
    if (padInUse && !reducedMotion) void activePad()?.vibrationActuator?.playEffect?.('dual-rumble', { strongMagnitude: strong, weakMagnitude: strong * 0.6, duration: ms })?.catch(() => {});
  };
  const updatePad = (dt: number) => {
    const pad = activePad();
    // Another window has the pad's attention, or the pad has gone.
    if (!pad || !document.hasFocus()) { padVec.x = padVec.z = 0; return; }
    const mode = panels.coriolisFocus ? 'wall' : panels.catFocus || panels.podOpen || panels.stemmaOpen ? 'panel' : metroMenu ? 'metro' : 'walk';
    const input = padReader.read(pad, mode);
    if (input.any && !padInUse) {
      // Someone typing in a field or reading further down the page is not playing.
      const r = host.getBoundingClientRect();
      if (r.bottom < 80 || r.top > innerHeight - 80) return;
      padInUse = true;
      const ps = isPlaystation(pad.id);
      hud.setKeyNames((k) => padButton(k, ps));
      hud.toast('Gamepad ready', ps ? 'Left stick to walk, R1 to run, ✕ to dig in, □ to bark, ○ to use' : 'Left stick to walk, RB to run, A to dig in, X to bark, B to use', '#1fc9b7', 6);
      host.focus({ preventScroll: true });
      engage();
    }
    if (!padInUse) return;
    if (input.any) cinema.wake();
    const still = panels.anyOpen() || ending.active;
    padVec.x = still ? 0 : input.move.x; padVec.z = still ? 0 : input.move.y;
    if (!still && (input.look.x || input.look.y)) orbitBy(input.look.x * Math.abs(input.look.x) * dt * 2.8, input.look.y * Math.abs(input.look.y) * dt * 1.6);
    for (const code of input.down) { if (ending.phase === 'card') ending.leave(); else onKey(code); }
    for (const code of input.up) onKeyUp(code);
  };

  // ---- Touch: virtual stick + action buttons -------------------------------------------
  if (matchMedia('(pointer: coarse), (hover: none)').matches) root.classList.add('has-touch');
  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') root.classList.add('has-touch');
  });
  // The touch toolbar's menu: closes on a tap elsewhere, or after restarting or changing the screen mode.
  // The toolbar wraps in a small window; the prompts sit on top of it, however tall it is.
  const bar = root.querySelector<HTMLElement>('.toolbar');
  if (bar) new ResizeObserver(() => root.style.setProperty('--toolbar-h', `${bar.offsetHeight}px`)).observe(bar);
  const menuBtn = q<HTMLButtonElement>('[data-tb-menu]');
  const setMenu = (open: boolean) => menuBtn?.setAttribute('aria-expanded', String(open));
  menuBtn?.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  root.querySelectorAll('[data-restart], [data-fs]').forEach((b) => b.addEventListener('click', () => setMenu(false)));
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as Element | null)?.closest?.('.toolbar')) setMenu(false);
  });
  const stick = q<HTMLElement>('[data-stick]');
  const knob = q<HTMLElement>('[data-knob]');
  const touchButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-touch]'));
  q<HTMLElement>('.touch')?.addEventListener('contextmenu', (e) => e.preventDefault());
  let resetStick = () => {};
  if (stick && knob) {
    let id: number | null = null;
    const move = (e: PointerEvent) => {
      const r = stick.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      touchVec.x = dx; touchVec.z = dy;
      knob.style.transform = `translate(${dx * 28}px, ${dy * 28}px)`;
      const sprint = l > 0.82;
      if (sprint) held.add('ShiftLeft'); else held.delete('ShiftLeft');
      stick.classList.toggle('sprinting', sprint);
    };
    stick.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      id = e.pointerId;
      try { stick.setPointerCapture(e.pointerId); } catch {}
      move(e);
    });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    resetStick = () => {
      id = null; touchVec.x = touchVec.z = 0; knob.style.transform = '';
      held.delete('ShiftLeft');
      stick.classList.remove('sprinting');
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      resetStick();
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
    stick.addEventListener('lostpointercapture', end);
  }
  touchButtons.forEach((b) => {
    const code = b.dataset.touch!;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { b.setPointerCapture(e.pointerId); } catch {}
      b.classList.add('held');
      if (code === 'Space') digPulse = Math.max(digPulse, 0.28);
      onKey(code);
    });
    const up = () => { b.classList.remove('held'); onKeyUp(code); };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
  });
  const resetTouch = () => {
    resetStick();
    for (const b of touchButtons) {
      if (b.classList.contains('held')) {
        b.classList.remove('held');
        onKeyUp(b.dataset.touch!);
      }
    }
  };
  window.addEventListener('blur', resetTouch);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetTouch(); });

  // ---- Proximity helpers --------------------------------------------------------------
  const nearCoriolis = () => Math.hypot(dog.x - level.coriolis.x, dog.z - (level.coriolis.z + 2.5)) < 4.2;
  const nearStemma = () => Math.hypot(dog.x - level.stemma.x, dog.z - level.stemma.z) < 3.6;
  const nearCatBooth = () => Math.hypot(dog.x - level.catScreen.viewX, dog.z - level.catScreen.viewZ) < 2.1;
  const nearPodBooth = () => Math.hypot(dog.x - level.dopepod.x, dog.z - level.dopepod.z) < 4.0;

  // ---- Human AI -----------------------------------------------------------------------
  const humanSay = (t: string, ttl = 2, tone: 'paper' | 'win' | 'loud' = 'paper') => hud.say('human', t, ttl, tone);
  const humanLevelBlocked = () => {
    // Human on the sand while the dog is up on the Rambla (or the reverse): head for a ramp.
    const onPier = (p: { x: number; z: number }) => level.onPier(p.x, p.z);
    // The sand runs from the western groin to the spit of rocks before the port; the rise beside it is not beach.
    const onBeach = (p: { x: number; z: number }) => p.x > level.beachX0 && p.x < level.beachX1 && p.z < -20.3 && !inRise(p.x, p.z) && !onPier(p);
    return onBeach(human) !== onBeach(dog);
  };

  /** A direction turned most of the way to one side (80 degrees). */
  const turned = (x: number, z: number, side: number): [number, number] => [x * 0.17 - z * 0.98 * side, z * 0.17 + x * 0.98 * side];
  /** Off the bench at once: they were moved, or something pulled them off it. */
  const unseat = () => { human.seated = false; human.seat = null; human.slide = null; };
  /** Up off the bench, onto the ground in front of it. */
  const standUp = () => {
    human.state = 'walk'; human.seated = false;
    const s = human.seat;
    if (s) human.slide = { x0: human.x, z0: human.z, h0: human.heading, x: s.x + Math.cos(s.heading) * 0.8, z: s.z + Math.sin(s.heading) * 0.8, heading: s.heading, t: 0, up: true };
    human.seat = null;
  };

  // Something solid between them: the point of her trail to walk to, looked up a few times a second.
  const trail = new Trail();
  const detour = { in: 0, to: null as { x: number; z: number } | null, lost: false };
  debug.detour = detour; debug.trail = trail;
  /** No trail in sight either: the way round to Millie, looked for at most once a second (less often while there is none) and then kept to. */
  let way: { x: number; z: number }[] = [], wayIn = 0, noWay = 0;
  const foundWay = (dt: number) => {
    wayIn -= dt;
    if (wayIn <= 0) {
      way = wayRound(solids, human, dog, HUMAN_R, CLIMB) ?? [];
      noWay = way.length ? 0 : Math.min(3, noWay + 1);
      wayIn = 1 + noWay;
    }
    while (way.length > 1 && Math.hypot(way[0].x - human.x, way[0].z - human.z) < 0.25) way.shift();
    return way[0] ?? null;
  };
  const roundTo = (dt: number) => {
    detour.in -= dt;
    if (detour.in <= 0) {
      detour.in = 0.2;
      const clear = clearLine(solids, human, dog, HUMAN_R);
      // Once on a way round they keep to it: going by the trail again halfway only leads back.
      if (clear || humanSwimming) { way = []; wayIn = 0; }
      detour.to = clear || humanSwimming ? null : (way.length ? null : trail.next(solids, human, HUMAN_R)) ?? foundWay(0.2);
      detour.lost = !clear && !detour.to;
    }
    return detour.to;
  };

  /** The way to Millie is up a low wall: climb it, as anyone would. */
  let below = 0;
  const climbUp = (dt: number, d: number) => {
    const on = detour.to ?? dog, near = Math.hypot(on.x - human.x, on.z - human.z);
    const want = !humanSwimming && dog.onGround && (detour.to ? near < 1.3 : detour.lost && d < 6);
    below = want ? below + dt : 0;
    if (below < 0.4) return;
    const to = Math.atan2(on.z - human.z, on.x - human.x);
    for (const turn of [0, 0.5, -0.5, 1, -1]) {
      const a = to + turn, p = { x: human.x + Math.cos(a) * 0.8, z: human.z + Math.sin(a) * 0.8 };
      const y = level.floor(p.x, p.z, human.y + CLIMB), rise = y - human.y, q = { ...p };
      if (rise <= STEP_UP || rise > CLIMB) continue;
      collide(q, HUMAN_R, y);
      if (Math.hypot(q.x - p.x, q.z - p.z) > 0.05) continue;
      human.slide = { x0: human.x, z0: human.z, h0: human.heading, ...p, heading: a, t: 0, up: true, y0: human.y, y1: y };
      human.vx = human.vz = 0; human.stuck = 0; below = 0;
      return;
    }
  };

  /**
   * Seconds Millie has been pulling on a leash that is hooked round something: the two of them are
   * closer than the leash is long, so the human would think she is near enough and stand there.
   */
  let hooked = 0;
  const HOOKED_WALK = 1, HOOKED_SLIP = 3.5;
  /** Seconds left of passing the leash round what it is hooked on: it straightens as if nothing were there. */
  let passing = 0;
  const PASS_TIME = 0.4;
  const unhook = (dt: number, tension: number) => {
    const round = leash.contacts > 0 && leash.length > Math.hypot(dog.x - human.x, dog.z - human.z) + 0.6;
    // The pull comes and goes as she tries this way and that; it only counts as over once the leash is free.
    if (!round) hooked = Math.max(0, hooked - dt * 2);
    else if (tension > 1.5) hooked += dt;
    if (hooked > HOOKED_SLIP) { passing = PASS_TIME; hooked = 0; debug.freed++; } // no way round: they pass it round the pole
    return round && hooked > HOOKED_WALK ? alongLeash(leash.pts, human, ropeObs, HUMAN_R) : null;
  };

  const updateHuman = (dt: number, tension: number) => {
    trail.add(dog);
    human.stateT += dt;
    if (!offLeash) human.waits = false;
    // Yanked, stumbling or off the leash: no longer sitting, whatever they were doing.
    if (human.state !== 'sit' && (human.seated || (human.slide && !human.slide.up))) {
      const now = human.state;
      standUp(); human.state = now;
    }
    if (human.grace > 0) human.grace -= dt;
    let wantX = 0, wantZ = 0, speed = HUMAN_WALK;

    if (whirl) return; // driven by the orbit
    if (offLeash) {
      // Wait on the bench by that pipicà's gate.
      const bench = level.pipicaBenches[pipIdx] ?? level.humanBench;
      const bx = bench.x, bz = bench.z;
      const d = Math.hypot(bx - human.x, bz - human.z);
      // A fence in the way (Millie ran in first): they wait on this side of it.
      if (human.stuck > 1) human.waits = true;
      if (human.waits) human.state = 'walk';
      else if (d > 0.4) { wantX = (bx - human.x) / d; wantZ = (bz - human.z) / d; human.state = 'walk'; }
      else { human.state = 'bench'; human.vx *= 0.8; human.vz *= 0.8; human.heading = bench.heading ?? 0; }
    } else if (human.state === 'stumble') {
      human.stumbleT -= dt;
      const drag = human.fall ? 3.2 : 1.4;
      // Face first, whichever way they were going.
      if (human.fall && Math.hypot(human.vx, human.vz) > 0.6) human.heading = angLerp(human.heading, Math.atan2(human.vz, human.vx), Math.min(1, dt * 12));
      human.vx *= 1 - dt * drag; human.vz *= 1 - dt * drag;
      if (human.stumbleT <= 0) { human.state = 'walk'; human.fall = false; }
      return;
    } else if (human.state === 'haul') {
      // The correction: they plant, turn to face Millie and take one short step back
      // while the reel shortens (the eased rest does the pulling, see physicsStep).
      human.haulT -= dt;
      const dx = human.x - dog.x, dz = human.z - dog.z, d = Math.hypot(dx, dz) || 1;
      const step = 1.2 * Math.max(0, human.haulT) / 0.5;
      human.vx = (dx / d) * step; human.vz = (dz / d) * step;
      human.heading = angLerp(human.heading, Math.atan2(-dz, -dx), Math.min(1, dt * 16));
      if (human.haulT <= 0) human.state = 'walk';
      return;
    } else {
      // Events, always telegraphed first (human.gd). Skip distractions in the water.
      const inWater = humanSwimming || level.surface(human.x, human.z, human.y) === 'water';
      if (humanSwimming && (human.state === 'phone' || human.state === 'selfie' || human.state === 'sit')) {
        human.state = 'walk';
        unseat();
      }
      human.eventT -= dt;
      if (!inWater && human.eventT <= 0 && human.state === 'walk') {
        human.eventT = rand(3.5, 6.5);
        const roll = Math.random();
        if (roll < 0.3) { humanSay('Ring ring…'); human.state = 'phone'; human.stateT = -0.8; }
        else if (roll < 0.45) { humanSay('Selfie time!'); human.state = 'selfie'; human.stateT = -0.8; }
        else if (roll < 0.6) {
          const bench = level.grid.boxesNear(human.x, human.z, 4).find((b) => b.kind === 'bench' && Math.hypot((b.x0 + b.x1) / 2 - human.x, (b.z0 + b.z1) / 2 - human.z) < 4);
          if (bench) {
            // Sit on the side of the bench facing away from its backrest (toward the human here).
            const cx = (bench.x0 + bench.x1) / 2, cz = (bench.z0 + bench.z1) / 2;
            const alongX = bench.x1 - bench.x0 > bench.z1 - bench.z0;
            const [nx, nz] = bench.face ?? (alongX ? [0, Math.sign(human.z - cz) || 1] : [Math.sign(human.x - cx) || 1, 0]);
            human.seat = { x: cx + nx * 0.12, z: cz + nz * 0.12, heading: Math.atan2(nz, nx) };
            human.seated = false;
            humanSay('So tired…'); human.state = 'sit'; human.stateT = -0.8;
          }
        }
      }
      // Reel: "Click!", then a new leash length 0.8 s later.
      human.reelT -= dt;
      if (human.reelT <= 0 && human.grace <= 0) {
        human.reelT = rand(4, 8);
        humanSay('Click!', 1);
        audio.click();
        human.pendingReel = 0.8;
      }
      if (human.pendingReel > 0) {
        human.pendingReel -= dt;
        if (human.pendingReel <= 0) human.reelTo = 2.5 + (rand(2.5, 6.3) - 2.5) * (0.55 + 0.45 * human.patience);
      }
      // It runs there at a set speed: changed in one step, the whole rope flicks.
      if (human.reelTo) {
        leash.rest = reelToward(leash.rest, human.reelTo, dt);
        if (leash.rest === human.reelTo) human.reelTo = 0;
      }
      const holdStill = (human.state === 'phone' && human.stateT > 0 && human.stateT < rand(1.5, 2.8)) ||
        (human.state === 'selfie' && human.stateT > 0 && human.stateT < 2.2) ||
        (human.state === 'sit' && human.seated && human.stateT < 4);
      if (human.state === 'sit' && !human.seated && human.stateT > 6) human.state = 'walk';
      if (human.state !== 'walk' && human.state !== 'sit' && human.stateT > 4.2) human.state = 'walk';
      if (human.state === 'sit' && human.seated && human.stateT > 4.2) standUp();
      // Follow the dog loosely; give in to a steady pull.
      // d is the distance to Millie; dx/dz point where to walk (via the footbridge's turns when
      // either of them is on it), scaled so dx / d stays a unit direction.
      const d = Math.hypot(dog.x - human.x, dog.z - human.z);
      const round = unhook(dt, tension);
      const wp = level.patiWaypoint(human, dog) ?? round ?? roundTo(dt);
      const ax = (wp ? wp.x : dog.x) - human.x, az = (wp ? wp.z : dog.z) - human.z, al = Math.hypot(ax, az) || 1;
      const dx = (ax / al) * d, dz = (az / al) * d;
      const pulling = tension > 3;
      human.giveIn = clamp(human.giveIn + (pulling ? dt * 0.6 : -dt * 0.4), 0, 1);
      if (!holdStill && (d > 2.4 || round)) { wantX = dx / d; wantZ = dz / d; }
      if (human.state === 'sit' && human.seat && !human.seated && human.stateT > 0) {
        // Walk up to the bench, then sit down onto it facing out.
        const sx = human.seat.x - human.x, sz = human.seat.z - human.z, sd = Math.hypot(sx, sz);
        if (sd < 1.0) {
          human.seated = true; human.stateT = 0;
          human.slide = { x0: human.x, z0: human.z, h0: human.heading, ...human.seat, t: 0, up: false };
          human.vx = human.vz = 0;
        } else { wantX = sx / sd; wantZ = sz / sd; }
      }
      if (human.seated && tension < 15) { human.vx = 0; human.vz = 0; return; }
      if (holdStill) speed = 0;
      if (humanSwimming) speed = Math.min(speed, HUMAN_SWIM_SPEED);
      if (chase?.kind === 'neteja') { wantX = 0; wantZ = 0; speed = 0; human.state = 'phone'; human.stateT = 0.5; }
      if (dimoniBoss.active && d > 1.6) {
        // Scared too: they keep right up with Millie.
        wantX = dx / d; wantZ = dz / d; speed = 3.2;
      }
      if ((plaza.chasing() || marinaL.live?.wakeActive() || hillL.live?.senglarsActive() || hillL.live?.tripActive() || gorgL.live?.cartsActive() || rondaL.live?.scootersActive() || fabricaL.live?.binsActive() || santpauL.live?.bottlesActive()) && d > 1.6) {
        // Hurry along behind Millie during active district threats & chases.
        wantX = dx / d; wantZ = dz / d; speed = 3.4;
      }
      if (chase?.kind === 'correfoc') {
        // Scared too: they bolt for the underpass.
        // Not straight into the café tables: with something just ahead they go Millie's way.
        const far = Math.hypot(human.x, 19 - human.z) || 1, look = Math.min(1, 3 / far);
        const ahead = { x: human.x - human.x * look, z: human.z + (19 - human.z) * look };
        const blocked = d > 1.2 && !clearLine(solids, human, ahead, HUMAN_R);
        const tx = blocked ? human.x + dx : 0, tz = blocked ? human.z + dz : 19;
        const dd = Math.hypot(tx - human.x, tz - human.z) || 1;
        wantX = (tx - human.x) / dd; wantZ = (tz - human.z) / dd; speed = dd > 1 || blocked ? CORREFOC_FLEE : 0;
      }
      climbUp(dt, d);
      if (detour.lost && humanLevelBlocked()) {
        const rampX = level.ramps.reduce((a, b) => (Math.abs(b - human.x) < Math.abs(a - human.x) ? b : a));
        // To this side of the ramp first, then up or down it.
        const up = human.z < -20, at = Math.hypot(rampX - human.x, (up ? -22.8 : -18.4) - human.z) < 0.9 || (Math.abs(rampX - human.x) < 1 && human.z > -22.8 && human.z < -18.4);
        const tx = rampX, tz = up === at ? -18.4 : -22.8;
        const dd = Math.hypot(tx - human.x, tz - human.z) || 1;
        wantX = (tx - human.x) / dd; wantZ = (tz - human.z) / dd; speed = HUMAN_WALK * 1.2;
      }
      // Patience (no meter: you read it from what they say).
      const tPx = tension * 68;
      if (tPx > 900 && !detour.to) {
        const back = (human.vx * (dog.x - human.x) + human.vz * (dog.z - human.z)) < 0 ? 1.5 : 1;
        human.patience -= 0.14 * clamp(tPx / 900, 1, 2) * back * dt;
      } else if (leash.taut < 0.2) human.patience = Math.min(1, human.patience + 0.18 * dt);
      if (human.patience < 0.45 && !human.ughSaid) {
        humanSay(pickOne(['Ugh.', 'Millie…', 'Seriously?']));
        human.ughSaid = true;
        // Warn before the first yank, so it never comes out of nowhere.
        if (!patienceWarned) {
          patienceWarned = true;
          hud.toast('Your human is losing patience', 'Pulling hard on the leash wears it down. Keep it up and they will yank you back.', '#ffb020', 5);
        }
      }
      if (human.patience > 0.6) human.ughSaid = false;
      if (human.patience <= 0 && human.heyT <= 0) { human.heyT = 0.8; humanSay('HEY!', 1.2, 'loud'); audio.hey(); }
      if (human.heyT > 0) {
        human.heyT -= dt;
        if (human.heyT <= 0) {
          if (dog.planted) {
            // Planted: the correction backfires and they lurch forward.
            human.vx += (dog.x - human.x) * 1.5; human.vz += (dog.z - human.z) * 1.5;
            human.state = 'stumble'; human.stumbleT = 0.6; humanSay('Whoa!');
          } else {
            human.state = 'haul'; human.haulT = 0.5;
            // Shorten the reel over YANK_TIME (physicsStep eases it), with a tug along the rope.
            yank = { t: 0, from: leash.rest, to: leash.rest * YANK_SHORTEN };
            rumble(0.7, 180);
            human.reelTo = 0;
            const { dog: dd } = leash.ends();
            dog.vx += dd.x * 3; dog.vz += dd.z * 3;
            shake = Math.max(shake, 0.12);
            humanSay('That’s enough pulling!', 1.8, 'loud');
            hud.shout('YANKED BACK', 'bad');
            audio.whine();
            // Explain it the first few times; after that the shout is enough.
            if (corrections++ < 2) {
              hud.toast('Leash correction', 'You pulled too hard for too long, so your human yanked the leash short. Walk without pulling for a while and they calm down.', '#e5487a', 6);
            }
          }
          human.patience = 0.7;
          human.grace = 8;
        }
      }
    }
    // Something in the way (a bench, a tree, a table): step around it, by the side with more room.
    if (human.around > 0) human.around -= dt;
    else if (human.stuck > 0.25 && speed > 0 && (wantX || wantZ)) {
      const room = (side: number) => {
        let free = 0;
        for (let k = 0.4; k <= 1.6; k += 0.4) {
          const [x, z] = turned(wantX, wantZ, side), p = { x: human.x + x * k, z: human.z + z * k }, q = { ...p };
          collide(q, HUMAN_R, human.y);
          if (Math.hypot(q.x - p.x, q.z - p.z) > 0.05) break;
          free = k;
        }
        return free;
      };
      const a = room(1), b = room(-1);
      human.side = a === b ? -human.side : a > b ? 1 : -1;
      human.around = 0.8;
    }
    if (human.around > 0) [wantX, wantZ] = turned(wantX, wantZ, human.side);
    // Steer toward the wish.
    const tvx = wantX * speed, tvz = wantZ * speed;
    human.vx += (tvx - human.vx) * Math.min(1, dt * 5);
    human.vz += (tvz - human.vz) * Math.min(1, dt * 5);
  };

  // ---- Whirl orbit (main.gd) ------------------------------------------------------------
  const startWhirl = (pole: Obstacle, coil: number) => {
    const r = Math.max(0.56, Math.hypot(human.x - pole.x, human.z - pole.z) - pole.r);
    const sp = Math.hypot(human.vx, human.vz);
    // Spin the way that unwinds the rope's local coil around the pole
    // (positive turning from dog->hand means hand must decrease theta to unwind).
    // If the coil cancels out, keep the human's current orbit sense around the pole.
    const rx = human.x - pole.x, rz = human.z - pole.z;
    const carry = rx * human.vz - rz * human.vx;
    const dir = Math.abs(coil) > 0.1 ? -Math.sign(coil) : carry >= 0 ? 1 : -1;
    rumble(0.45, 420);
    whirl = {
      pole, r, t: 0, swept: 0, extra: 0,
      theta: Math.atan2(human.z - pole.z, human.x - pole.x),
      omega: clamp(sp / r, 5.5, 9.5),
      budget: whirlBudget(coil),
      dir,
    };
    human.state = 'whirl';
    leash.whirl = true;
    humanSay('Wheee!', 1.4, 'loud');
    hud.shout('POLE SWING', 'loud');
    addCombo('POLE SWING', 10);
    marinaL.live?.onWhirl(pole.x, pole.z);
    hillL.live?.onWhirl(pole.x, pole.z);
  };
  let whooshAcc = 0;
  const updateWhirl = (dt: number, tension: number) => {
    if (!whirl) return;
    const w = whirl;
    w.t += dt;
    w.omega = Math.min(20, w.omega + (7 + 0.009 * tension * 68) * dt);
    w.r = lerp(w.r, 0.56, Math.min(1, dt * 2.9 / Math.max(0.1, w.r)));
    const dTheta = w.dir * w.omega * dt;
    w.theta += dTheta;
    w.swept += Math.abs(dTheta);
    whooshAcc += Math.abs(dTheta);
    if (whooshAcc > Math.PI) { whooshAcc = 0; audio.whoosh(0.75 + (w.omega / 20) * 0.75); }
    const px = w.pole.x + Math.cos(w.theta) * (w.r + w.pole.r);
    const pz = w.pole.z + Math.sin(w.theta) * (w.r + w.pole.r);
    human.vx = (px - human.x) / dt; human.vz = (pz - human.z) / dt;
    human.x = px; human.z = pz;
    human.heading = w.theta + Math.PI; // hand toward the pole
    const tx = -Math.sin(w.theta) * w.dir, tz = Math.cos(w.theta) * w.dir;
    const toDog = { x: dog.x - human.x, z: dog.z - human.z };
    const dl = Math.hypot(toDog.x, toDog.z) || 1;
    const dot = (tx * toDog.x + tz * toDog.z) / dl;
    const fling = (lx: number, lz: number) => {
      const sp = clamp(0.94 * w.omega, 5.3, 14);
      human.vx = lx * sp; human.vz = lz * sp;
      human.state = 'stumble'; human.stumbleT = 1;
      whirl = null; leash.whirl = false; leash.freeSlip = 1.4;
      whirlDet.reset(1.4);
      humanSay('Aaaah!', 1.4, 'loud');
      audio.fling();
      shake = 0.35; slowmo = 0.35;
      addBones(6);
      addCombo('FLING', 30);
      hud.shout('FLING!', 'loud');
      completeGoal('whirl');
    };
    if (w.swept >= w.budget && dot > 0.35) { fling(tx, tz); return; }
    if (w.swept >= w.budget) {
      w.extra += Math.abs(dTheta);
      if (w.extra > 0.45 * Math.PI * 2) {
        // Launch with a lean toward the dog of at most 60°.
        const a = Math.atan2(tz, tx), b = Math.atan2(toDog.z, toDog.x);
        let d = b - a;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        const lean = clamp(d, -Math.PI / 3, Math.PI / 3);
        fling(Math.cos(a + lean), Math.sin(a + lean));
        return;
      }
    }
    if (w.t > 3.5 || Math.hypot(human.x - w.pole.x, human.z - w.pole.z) > 2.2) {
      // Bail: stagger off, dizzy, no score.
      const sp = clamp(w.omega * w.r, 0.9, 3.8);
      human.vx = tx * sp; human.vz = tz * sp;
      human.state = 'stumble'; human.stumbleT = 0.7;
      whirl = null; leash.whirl = false; leash.freeSlip = 0.8;
      whirlDet.reset(0.9);
      humanSay("Ugh, I'm dizzy");
    }
  };

  // ---- Fixed-step physics -----------------------------------------------------------
  let lastTension = 0;
  let wasInPipica = false;
  let pipIdx = 0; // which pipicà she's off the leash in
  /** Trying to get somewhere for this long without leaving the spot, she may be shut in (pocket.ts). */
  const SHUT_IN_AFTER = 6;
  const tried = { x: 0, z: 0, t: 0 };
  /** People count too: in a narrow gap her own human can be the cork. */
  const ground = {
    floor: level.floor,
    collide: (p: { x: number; z: number }, r: number, feetY: number) => { pushOut(p, r, feetY, notHer); collide(p, r, feetY); },
  };
  const freeIfShutIn = (dt: number) => {
    if (Math.hypot(dog.x - tried.x, dog.z - tried.z) > 9 || whirl || ending.active) { tried.x = dog.x; tried.z = dog.z; tried.t = 0; }
    if (moveHeld) tried.t += dt;
    if (tried.t < SHUT_IN_AFTER || !dog.onGround || dogSwimming) return;
    tried.x = dog.x; tried.z = dog.z; tried.t = 0;
    if (!shutIn(ground, dog.x, dog.z, dog.y, DOG_R)) return;
    const out = wayOut(ground, dog.x, dog.z, dog.y, DOG_R);
    if (!out) return;
    debug.freed++;
    dog.x = out.x; dog.z = out.z; dog.y = dogFloor(out.x, out.z, dog.y + 0.3); dog.vx = dog.vz = dog.vy = 0;
    unseat(); human.x = out.x; human.z = out.z; collide(human, HUMAN_R, dog.y); human.y = humanFloor(human.x, human.z, dog.y + 0.3); human.vx = human.vz = 0;
    leash.reset(dog, handXZ());
    camSnap = true;
  };

  const physicsStep = (dt: number) => {
    const inp = panels.anyOpen() ? { x: 0, z: 0, mag: 0 } : inputDir();
    const wantsRun = (held.has('ShiftLeft') || held.has('ShiftRight')) && inp.mag > 0;
    const freeZoom = offLeash;
    const running = wantsRun && (dog.zoom > 0.02 || freeZoom);
    if (running && !freeZoom) dog.zoom = Math.max(0, dog.zoom - 0.16 * dt);
    else if (!running) dog.zoom = Math.min(1, dog.zoom + 0.07 * dt);
    if (digPulse > 0) digPulse = Math.max(0, digPulse - dt);
    const surf = level.surface(dog.x, dog.z, dog.y);
    const depth = Math.max(0, WATER_Y - level.floor(dog.x, dog.z, dog.y));
    dogSwimming = surf === 'water' && depth > SWIM_DEPTH;
    const slingLaunch = slingshot.step({
      pole: leash.nearestPole,
      coil: leash.nearestPoleCoil,
      taut: leash.taut,
      plantHeld: held.has('Space') && !panels.anyOpen(),
      steerX: inp.x,
      steerZ: inp.z,
      dogX: dog.x,
      dogZ: dog.z,
      blocked: offLeash || !!whirl || dogSwimming || !dog.onGround || ending.active || panels.anyOpen(),
    }, dt);
    if (slingLaunch) {
      dog.vx = slingLaunch.dx * slingLaunch.speed;
      dog.vz = slingLaunch.dz * slingLaunch.speed;
      dog.vy = slingLaunch.vy;
      dog.onGround = false;
      dog.heading = Math.atan2(slingLaunch.dz, slingLaunch.dx);
      leash.freeSlip = 1.25;
      audio.fling();
      feel.kick(0.16);
      hud.shout('SLINGSHOT!', 'good');
      burst(dog.x, dog.y + 0.12, dog.z, 0xffe0a3, 10, 2.4, 2.4, 0.45, 7);
    }
    dog.planted = (held.has('Space') && inp.mag === 0 && !offLeash) || slingshot.charging;
    dog.digging = (held.has('Space') || digPulse > 0) && !slingshot.charging;
    if (slingshot.charging) {
      const aimLen = 2.6 + slingshot.charge * 6.4;
      telegraphs.lane(
        dog.x, dog.z,
        dog.x + slingshot.aimX * aimLen, dog.z + slingshot.aimZ * aimLen,
        dog.y + 0.05, 0.55, 0.32 + slingshot.charge * 0.68, 0xffb020,
      );
    }
    const surfMul = surf === 'sand' ? 0.82 : dogSwimming ? 0.52 : surf === 'water' ? clamp(0.75 - depth, 0.35, 0.75) : 1;
    const target = slingshot.charging ? 0 : (dog.digging ? 1.0 : running ? RUN : WALK) * surfMul * inp.mag;
    const tvx = inp.x * target, tvz = inp.z * target;
    // While a yank pulls her back, her own steering barely counts and she swings toward the human.
    const yanking = !!yank && yank.t < YANK_TIME && !offLeash;
    const acc = slingshot.flightT > 0 ? 2.6 : (inp.mag > 0 ? 12 : 9) * (yanking ? 0.2 : 1);
    if (dog.onGround) {
      dog.vx += (tvx - dog.vx) * Math.min(1, dt * acc);
      dog.vz += (tvz - dog.vz) * Math.min(1, dt * acc);
    }
    if (slingshot.charging) dog.heading = angLerp(dog.heading, Math.atan2(slingshot.aimZ, slingshot.aimX), Math.min(1, dt * 10));
    else if (inp.mag > 0) dog.heading = angLerp(dog.heading, Math.atan2(inp.z, inp.x), Math.min(1, dt * (yanking ? 1.5 : 12)));
    if (yanking) dog.heading = angLerp(dog.heading, Math.atan2(human.z - dog.z, human.x - dog.x), Math.min(1, dt * 4));

    // Human desires.
    updateHuman(dt, lastTension);
    if (yank) {
      // Ease the reel in; capStretch below follows it every substep, so the pull takes a few frames.
      const was = yank.t;
      yank.t += dt;
      if (was < YANK_TIME) leash.rest = yankRest(yank.from, yank.to, yank.t);
      if (yank.t >= YANK_REACT) yank = null;
    }

    // Leash tension.
    let tension = 0;
    if (!offLeash) {
      const dogMass = dog.planted ? (surf === 'water' ? 9 : 14) : inp.mag > 0 ? 2 : 1;
      const humanMass = human.state === 'stumble' ? 8 : 4;
      const pullingAway = inp.mag > 0 && (inp.x * (dog.x - human.x) + inp.z * (dog.z - human.z)) > 0;
      const hvx = human.vx, hvz = human.vz;
      tension = applyTug(leash, dog, human, {
        dogMass, humanMass, dogPulling: pullingAway, planted: dog.planted, dt,
        poles: nearbyPoles(human.x, human.z, 2, human.y),
      });
      // Going round a wall, a pull brings them on along their own way, not into the wall.
      if (tension && detour.to && human.state !== 'stumble' && human.state !== 'haul') {
        const pull = Math.hypot(human.vx - hvx, human.vz - hvz);
        const tx = detour.to.x - human.x, tz = detour.to.z - human.z, td = Math.hypot(tx, tz) || 1;
        human.vx = hvx + (tx / td) * pull; human.vz = hvz + (tz / td) * pull;
      }
    }
    lastTension = tension;
    updateWhirl(dt, tension);

    // Integrate the dog.
    const dx0 = dog.x, dz0 = dog.z;
    dog.x += dog.vx * dt;
    dog.z += dog.vz * dt;
    nearBodies = gatherBodies(scene, dog.x, dog.z);
    collide(dog, DOG_R, dog.y);
    collideAll(dog, DOG_R, dog.y);
    squeeze.step(dt, moveHeld, touching(humanM.group, dog, DOG_R - 0.05), touching(humanM.group, dog, DOG_R));
    level.clampBounds(dog);
    blockLedge(dog, dx0, dz0, dog.y);
    const g = dogFloor(dog.x, dog.z, dog.y);
    if (!dog.onGround || dog.y > g + 0.02) {
      dog.vy -= 17.5 * dt;
      dog.y += dog.vy * dt;
      if (dog.y <= g) {
        dog.y = g; dog.vy = 0;
        if (!dog.onGround) { if (dogSwimming) audio.splash(); else audio.land(); }
        dog.onGround = true;
      } else dog.onGround = false;
    } else dog.y = g;

    // Integrate the human (unless whirling, which sets the position directly).
    if (human.slide && !whirl) {
      const s = human.slide;
      const climb = s.y1 !== undefined && s.y0 !== undefined;
      s.t = Math.min(1, s.t + dt / (climb ? CLIMB_TIME : SIT_TIME));
      // Up first, then over, when it is a wall.
      const e = climb ? THREE.MathUtils.smoothstep(s.t, 0.35, 1) : s.t * s.t * (3 - 2 * s.t);
      human.x = lerp(s.x0, s.x, e); human.z = lerp(s.z0, s.z, e); human.heading = angLerp(s.h0, s.heading, e);
      human.vx = human.vz = 0;
      if (climb) human.y = lerp(s.y0!, s.y1!, THREE.MathUtils.smoothstep(s.t, 0, 0.65));
      if (s.t === 1) human.slide = null;
    }
    if (human.slide?.y1 !== undefined) {
      // On the wall: neither on the ground below nor on the one above.
    } else if (human.seated || human.slide) {
      human.y = level.floor(human.x, human.z, human.y + 0.3);
    } else if (!whirl) {
      const hx0 = human.x, hz0 = human.z;
      human.x += human.vx * dt;
      human.z += human.vz * dt;
      collide(human, HUMAN_R, human.y);
      collideAll(human, HUMAN_R * 0.8, human.y);
      level.clampBounds(human);
      blockLedge(human, hx0, hz0, human.y);
      // Swimming: follow Millie out into deep water once past wading depth.
      const hFloor = level.floor(human.x, human.z, human.y + 0.3);
      const hDepth = Math.max(0, WATER_Y - hFloor);
      const hSurf = level.surface(human.x, human.z, human.y);
      const wasHumanSwimming = humanSwimming;
      humanSwimming = hSurf === 'water' && hDepth > HUMAN_SWIM_DEPTH;
      if (humanSwimming && !wasHumanSwimming) {
        audio.splash();
        burst(human.x, WATER_Y + 0.08, human.z, 0xcfeeff, 10, 1.6, 1.8, 0.45, 5);
        if (!human.toldCold) {
          humanSay(pickOne(['Wait up, I’m swimming!', 'Hold on, coming in!', 'Brrr… okay, I’m swimming!']), 2.0);
          human.toldCold = true;
        }
      } else if (hDepth < 0.2) {
        human.toldCold = false;
      }
      human.y = humanFloor(human.x, human.z, human.y + 0.3);
      const moved = Math.hypot(human.x - hx0, human.z - hz0);
      const wanted = Math.hypot(human.vx, human.vz) * dt;
      human.stuck = wanted > 0.01 && moved < wanted * 0.2 ? human.stuck + dt : Math.max(0, human.stuck - dt);
      if (human.stuck > 2.5 && !offLeash) {
        // Safety valve: hop to just behind the dog.
        unseat(); human.x = dog.x - Math.cos(dog.heading) * 1.6;
        human.z = dog.z - Math.sin(dog.heading) * 1.6;
        human.y = level.floor(human.x, human.z, dog.y + 0.3);
        human.stuck = 0;
        leash.reset(dog, handXZ());
        debug.hops++;
      }
      if (Math.hypot(human.vx, human.vz) > 0.2 && human.state !== 'stumble' && human.state !== 'haul') human.heading = angLerp(human.heading, Math.atan2(human.vz, human.vx), Math.min(1, dt * 8));
    }

    // Rope.
    if (!offLeash) {
      passing = Math.max(0, passing - dt);
      const obs = passing > 0 ? [] : nearbyPoles((dog.x + human.x) / 2, (dog.z + human.z) / 2, leash.rest + 2, Math.max(dog.y, human.y));
      leash.step({ x: dog.x, z: dog.z }, handXZ(), obs, dt);
      ropeObs = obs;
      // During a yank the human braces, so the shortening reel moves Millie, not them.
      const dogX = dog.x, dogZ = dog.z, humanX = human.x, humanZ = human.z;
      const over = capStretch(leash, dog, human, dog.planted ? 14 : 1, detour.to || (yank && yank.t < YANK_TIME) ? YANK_HUMAN_MASS : 4, undefined, 0.12);
      if (over > 0) {
        // The cap moves both ends; keep them out of walls afterwards.
        pulled(dog, dogX, dogZ, DOG_R, dog.y);
        if (!human.seated && !human.slide && !whirl) pulled(human, humanX, humanZ, HUMAN_R, human.y);
      }
      if (over > 0 && dog.planted && Math.hypot(human.vx, human.vz) > 1.6 && human.state === 'walk') {
        human.state = 'stumble'; human.stumbleT = 0.8; humanSay('Whoa there!'); audio.stumble();
      }
      if (!whirl && human.state !== 'stumble') {
        const hit = whirlDet.update(leash, human, dt);
        if (hit) startWhirl(hit.pole, hit.coil);
      }
    }

    // Pipicà gate: off the leash inside, clipped back on the moment she leaves.
    const inP = level.inPipica(dog.x, dog.z);
    if (inP && !wasInPipica && !offLeash) {
      offLeash = true;
      pipIdx = Math.max(0, level.pipicaAt(dog.x, dog.z));
      human.state = 'walk';
      hud.shout('OFF LEASH!', 'good');
      audio.pickup();
    } else if (!inP && offLeash) {
      offLeash = false;
      // Clipped on at whatever length reaches her, then reeled in; only from far off do they turn up beside her.
      const apart = Math.hypot(dog.x - human.x, dog.z - human.z);
      if (apart > 10) {
        human.x = dog.x - 1.5; human.z = dog.z; human.y = level.floor(human.x, human.z, dog.y + 0.3);
      } else if (apart > leash.rest) {
        human.reelTo = leash.rest;
        leash.rest = apart;
      }
      leash.reset(dog, handXZ());
      human.state = 'walk';
      humanSay('Leash back on!', 1.4);
      audio.click();
    }
    wasInPipica = inP;
  };

  // ---- Per-frame world update ---------------------------------------------------------
  const wallTarget = new THREE.Vector3();
  const camPos = new THREE.Vector3(startDog.x, 12, startDog.z + 7);
  const camLook = new THREE.Vector3(startDog.x, 1, startDog.z);
  // The opening flight and the idle views (cinema.ts). `viewFocus` is what the shadows, lamps
  // and rain gather round: the game camera's target, or the middle of the view being shown.
  const viewFocus = new THREE.Vector3().copy(camLook);
  const cinema = new Cinema((x, y, z) => y > level.floor(x, z, y) + 0.3 && !level.grid.boxesNear(x, z, 0.4).some((b) => (b.minY === undefined || y > b.minY) && y < b.top + 0.3));
  const cinemaVeil = document.createElement('div');
  cinemaVeil.className = 'cinema-veil';
  cinemaVeil.setAttribute('aria-hidden', 'true');
  const cinemaName = document.createElement('span');
  cinemaVeil.appendChild(cinemaName);
  host.appendChild(cinemaVeil);
  const gameView: View = { px: 0, py: 0, pz: 0, lx: 0, ly: 0, lz: 0, fov: 1 };
  let baseFov = 45, portraitAway = 0;
  // Any key, press, scroll or touch gives the picture back to the player.
  for (const ev of ['keydown', 'pointerdown', 'wheel'] as const) root.addEventListener(ev, () => cinema.wake(), { capture: true, passive: true });
  /** Show the opening flight or an idle view over the game camera's, when there is one. */
  const updateCinema = (dt: number) => {
    Object.assign(gameView, { px: camera.position.x, py: camera.position.y, pz: camera.position.z, lx: camLook.x, ly: camLook.y, lz: camLook.z });
    if (held.size || touchVec.x || touchVec.z || padVec.x || padVec.z) cinema.wake();
    if (ending.active && endFrame) {
      const v = endFrame.view;
      root.classList.add('cinema');
      cinemaVeil.style.setProperty('--dark', endFrame.dark.toFixed(3));
      cinemaName.textContent = '';
      const fov = baseFov * (v?.fov ?? 1);
      if (Math.abs(camera.fov - fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
      viewFocus.copy(camLook);
      if (!v) return false;
      camera.position.set(v.px, v.py, v.pz);
      tmpV.set(v.lx, v.ly, v.lz);
      camera.lookAt(tmpV);
      camera.getWorldDirection(viewFocus).multiplyScalar(Math.min(22, tmpV.distanceTo(camera.position))).add(camera.position);
      return true;
    }
    const busy = reducedMotion || panels.coriolisFocus || panels.catFocus || panels.podOpen || panels.stemmaOpen || minimap.enlarged
      || !!whirl || !!yank || !!chase || metroMenu || departing || walktest;
    // Held for the length of the idle views, so a shifting human can't swing the camera.
    if (cinema.mode !== 'scenic') portraitAway = Math.atan2(dog.z - human.z, dog.x - human.x);
    const v = cinema.update(dt, { x: dog.x, y: dog.y, z: dog.z, away: portraitAway }, gameView, !busy || cinemaDemo);
    root.classList.toggle('cinema', cinema.mode === 'intro' || cinema.mode === 'scenic');
    cinemaVeil.style.setProperty('--dark', cinema.dark.toFixed(3));
    if (cinema.caption !== cinemaName.textContent) cinemaName.textContent = cinema.caption;
    const fov = baseFov * (v?.fov ?? 1);
    if (Math.abs(camera.fov - fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
    viewFocus.copy(camLook);
    if (!v) return false;
    camera.position.set(v.px, v.py, v.pz);
    tmpV.set(v.lx, v.ly, v.lz);
    camera.lookAt(tmpV);
    // Near the target when that is close, else 22 m into the view (the shadows reach 34 m).
    const d = Math.min(22, tmpV.distanceTo(camera.position));
    camera.getWorldDirection(viewFocus).multiplyScalar(d).add(camera.position);
    viewFocus.y = Math.max(viewFocus.y, 0.5);
    return cinema.mode === 'scenic';
  };
  /** Walktest runs without the idle views unless one is asked for. */
  let cinemaDemo = false;
  const camTargetV = new THREE.Vector3();
  const camWantPos = new THREE.Vector3();
  const roadCamV = new THREE.Vector3();
  const camWantLook = new THREE.Vector3();
  let camSnap = true; // jump straight to the framing (first frame, restart, teleport)
  const tmpV = new THREE.Vector3();
  /** The controls and cards on screen, for keeping the delivery marker clear of them. Read a few times a second. */
  let hudBoxes: ScreenBox[] = [], hudBoxesAt = 0;
  const measureHud = (): ScreenBox[] => {
    const o = host.getBoundingClientRect();
    return Array.from(host.querySelectorAll('.stick, .acts, .toolbar .tb, .minimap, .vitals, .goals, .banner.show, .prompts > *'))
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0)
      .map((r) => ({ left: r.left - o.left, top: r.top - o.top, right: r.right - o.left, bottom: r.bottom - o.top }));
  };
  let lightPoolT = 0;
  let pierReached = goal('pier').done;

  let runT = 0, dogNoiseT = 0, ambT = 5;
  const listenDir = new THREE.Vector3();
  let fStep = { simScale: 1, shakeX: 0, shakeY: 0 };
  const update = (rawDt: number) => {
    updatePad(rawDt);
    if (!metroWarming) streamer.update(dog.x, dog.z);
    // Goals card follows the area Millie is in.
    goalSys.setArea(areaOfDistrict(level.districtAt(dog.x, dog.z).id));
    level.churchLandmark.visible = !hillDistrict.root.visible;
    telegraphs.beginFrame();
    fStep = feel.step(rawDt);
    const dt = (slowmo > 0 ? rawDt * 0.3 : rawDt) * fStep.simScale;
    if (slowmo > 0) slowmo -= rawDt;
    time += dt;
    dogBarkT = Math.max(0, dogBarkT - dt);
    dogLandT = Math.max(0, dogLandT - dt);

    // Physics at a fixed 120 Hz for a stable rope.
    let acc = dt;
    while (acc > 1e-5) {
      const h = Math.min(1 / 120, acc);
      if (ending.active) { updateEnding(acc); break; }
      physicsStep(h);
      acc -= h;
    }
    freeIfShutIn(dt);
    if (!wasDogOnGround && dog.onGround && !dogSwimming) dogLandT = 0.22;
    wasDogOnGround = dog.onGround;
    const hDiff = Math.atan2(Math.sin(dog.heading - prevDogHeading), Math.cos(dog.heading - prevDogHeading));
    prevDogHeading = dog.heading;
    dogTurn += (clamp(hDiff / Math.max(0.008, dt) / 5, -1, 1) - dogTurn) * Math.min(1, dt * 10);
    const sp = Math.hypot(dog.vx, dog.vz);
    dog.speed = sp;
    dog.stillTime = sp < 0.2 ? dog.stillTime + dt : 0;
    // Ambience: now and then a gull calls from somewhere along the shore, and resting
    // pigeons coo when Millie is close to them.
    ambT -= dt;
    if (ambT <= 0) {
      ambT = rand(7, 16);
      const near = (kind: 'gull' | 'pigeon', r: number) => birds.filter((b) => b.kind === kind && Math.hypot(b.x - dog.x, b.z - dog.z) < r);
      const pigeons = near('pigeon', 12).filter((b) => b.fly <= 0);
      if (pigeons.length && Math.random() < 0.6) { const b = pickOne(pigeons); audio.coo({ x: b.x, z: b.z }); }
      else { const gulls = near('gull', 90); if (gulls.length) { const b = pickOne(gulls); if (Math.random() < 0.4) audio.gullCall({ x: b.x, z: b.z }); else audio.gull({ x: b.x, z: b.z }); } }
    }
    // Little dog noises: panting after a good run, a sniff when she stops by a pole or tree.
    runT = sp > 4 ? runT + dt : Math.max(0, runT - dt * 0.5);
    dogNoiseT -= dt;
    if (dogNoiseT <= 0 && dog.stillTime > 0.35 && dog.stillTime - dt <= 0.35) {
      if (runT > 2.5) { audio.pant(); runT = 0; dogNoiseT = 5; }
      else if (level.grid.circlesNear(dog.x, dog.z, 1.2).some((c) => c.obstacle && Math.hypot(c.x - dog.x, c.z - dog.z) < 1.1)) { audio.sniff(); dogNoiseT = 4; }
    }

    lookFrom(camera);
    // Coriolis texture, only when nearby or focused.
    if (coriolis.tick(time * 1000) && (panels.coriolisFocus || Math.abs(camPos.z - level.coriolis.z) < 45)) {
      coriolis.renderToCanvas(cCtx, 4, 1);
      coriolisTex.needsUpdate = true;
    }
    // Podcasts fade with the distance from dopepod's booth. iOS ignores volume, so past earshot they stop.
    const podDist = Math.hypot(dog.x - level.dopepod.x, dog.z - level.dopepod.z);
    if (podcast.status !== 'stopped') {
      if (podDist > 34) podcast.stop();
      else podcast.setVolume(Math.max(0, Math.min(1, 1 - (podDist - 4) / 28)) ** 1.5);
    }
    level.dopepod.onAir.emissiveIntensity = podcast.status === 'playing'
      ? 1.15 + 0.4 * Math.sin(time * 5)
      : 0.42;
    const skyMode = skySys.getMode();
    level.dopepod.beacon.emissiveIntensity = skyMode === 'night' || skyMode === 'sunset'
      ? 0.45 + 1.25 * Math.max(0, Math.sin(time * 2.4))
      : 0.35;
    // Live idling UIs and 2D mirror across the boardwalk pavilions.
    stemmaBarkPulse = Math.max(0, stemmaBarkPulse - dt * 2.2);
    const activeBoothId = panels.catFocus || Math.hypot(dog.x - level.catScreen.viewX, dog.z - level.catScreen.viewZ) < 16
      ? 'eat-prey-nap'
      : panels.podOpen || podDist < 12
        ? 'dopepod'
        : null;
    const ldx = dog.x - level.leash.x;
    const ldz = dog.z - level.leash.z;
    leashMirrorOn = Math.abs(ldx) < 10 && Math.abs(ldz) < 9.5;
    boothScreens.update(dt, audio.playhead(), audio.muted, audio.on && audio.musicOn, activeBoothId, {
      active: leashMirrorOn,
      dx: ldx,
      dz: ldz,
      dogHeading: dog.heading,
      dogSpeed: sp,
      hx: human.x - level.leash.x,
      hz: human.z - level.leash.z,
      humanState: human.state,
      taut: leash.taut,
      barkT: dogBarkT,
      offLeash,
      sky: skySys.getMode(),
    }, stemmaBarkPulse);

    // Pee, streaks, drinking.
    if (dog.peeing > 0) dog.peeing -= dt;
    if (streakT > 0) streakT -= dt;
    else streak = 0;
    for (const f of level.fountains) {
      if (pee < 0.97 && Math.hypot(f.x - dog.x, f.z - dog.z) < 1.0) { pee = 1; audio.slurp(); hud.shout('SLURP', 'plain'); }
    }
    for (const f of level.bowls) {
      if (pee < 0.97 && Math.hypot(f.x - dog.x, f.z - dog.z) < 1.0) { pee = 1; audio.slurp(); hud.shout('SLURP', 'plain'); }
    }
    if (level.surface(dog.x, dog.z, dog.y) === 'water') {
      if (dog.wet < 1 && Math.random() < dt * 8 && sp > 0.5) burst(dog.x, WATER_Y + 0.1, dog.z, 0xcfeeff, 3, 1, 1.5, 0.4, 6);
      if (dog.wet < 0.1) audio.splash();
      dog.wet = 1;
    } else if (dog.wet > 0) {
      dog.wet -= dt * 0.25;
      if (dog.wet > 0.2 && dog.wet < 0.23 && sp < 0.5) {
        // Shake off.
        burst(dog.x, dog.y + 0.5, dog.z, 0xcfeeff, 18, 2.5, 1.5, 0.5, 6);
        hud.say('dog', 'Shake shake', 1);
      }
    }
    if (dogSwimming && Math.random() < dt * (sp > 0.3 ? 18 : 5)) {
      const backX = dog.x - Math.cos(dog.heading) * 0.25 + rand(-0.18, 0.18);
      const backZ = dog.z - Math.sin(dog.heading) * 0.25 + rand(-0.18, 0.18);
      burst(backX, WATER_Y + 0.04, backZ, 0xe8f7ff, 2, 0.7 + sp * 0.3, 0.45, 0.35, 2.5);
    }
    if (humanSwimming && Math.random() < dt * (Math.hypot(human.vx, human.vz) > 0.2 ? 14 : 4)) {
      burst(human.x + rand(-0.2, 0.2), WATER_Y + 0.04, human.z + rand(-0.2, 0.2), 0xe8f7ff, 2, 0.7, 0.45, 0.35, 2.5);
    }

    // Rings run out from whoever swims, closer together the faster they go.
    const ringsFrom = (who: 'dog' | 'human', x: number, z: number, speed: number, size: number) => {
      if (time < nextRipple[who]) return;
      nextRipple[who] = time + (speed > 0.3 ? 0.3 : 0.85);
      ripple(x, WATER_Y + 0.03, z, size);
    };
    if (dogSwimming) ringsFrom('dog', dog.x, dog.z, sp, 0.95);
    if (humanSwimming) ringsFrom('human', human.x, human.z, Math.hypot(human.vx, human.vz), 1.35);

    // Digging on the beach.
    if (dog.digging && dog.onGround) {
      digSfxCd -= dt;
      if (digSfxCd <= 0 && level.surface(dog.x, dog.z, dog.y) === 'sand') {
        audio.dig();
        digSfxCd = 0.32 + Math.random() * 0.18;
      }
      for (let i = 0; i < level.mounds.length; i++) {
        const m = level.mounds[i];
        if (canDig(m)) {
          m.dug = true;
          m.loot.visible = true;
          (m.mesh as THREE.Mesh).scale.y = 0.12;
          findsGot++;
          markDone(`find:${i}`);
          audio.dig(); audio.pickup();
          digSfxCd = 0.5;
          burst(m.x, level.floor(m.x, m.z, 0) + 0.1, m.z, 0xcdb586, 18, 2.2, 3);
          hud.toast('Dug up', m.name, '#ffb020');
          addBones(3);
          bumpGoal('finds', findsGot);
        }
      }
      if (Math.random() < dt * 10 && level.surface(dog.x, dog.z, dog.y) === 'sand') burst(dog.x - Math.cos(dog.heading) * 0.3, dog.y + 0.1, dog.z - Math.sin(dog.heading) * 0.3, 0xcdb586, 2, 1.2, 1.5, 0.4);
    } else {
      digSfxCd = 0;
    }
    for (const m of level.mounds) if (m.dug) m.loot.rotation.y += dt * 2;

    // Bones (auto-collected stat pickups, distinct from G carryables).
    for (const b of bonesList) {
      if (b.got) continue;
      b.m.position.set(b.x, level.floor(b.x, b.z, 3) + 0.25 + Math.sin(time * 3 + b.x) * 0.05, b.z);
      b.m.rotation.y += dt * 1.8;
      if (Math.hypot(b.x - dog.x, b.z - dog.z) < 1.0 && Math.abs(b.m.position.y - dog.y) < 1.5) {
        b.got = true; b.m.visible = false; bones++; audio.pickup();
        burst(b.x, b.m.position.y, b.z, 0xffd65a, 8, 1.6, 2.2, 0.35);
      }
    }

    // Pose Millie first so her animated mouthAnchor drives every carried item on the same frame.
    dogM.group.position.set(dog.x, dog.y, dog.z);
    dogM.group.rotation.y = -dog.heading;
    const dogRest = (): 0 | 1 | 2 => (dog.planted || yank ? 0 : dog.stillTime > DOG_LIE_AFTER ? 2 : dog.stillTime > DOG_SIT_AFTER ? 1 : 0);
    dogM.animate(time, { speed: sp, dig: dog.digging && !dogSwimming, peeing: dog.peeing > 0, wag: offLeash ? 1 : clamp(1 - leash.taut, 0.2, 0.8), air: !dog.onGround, swim: dogSwimming, turn: dogTurn, barkT: dogBarkT, landT: dogLandT, wet: dog.wet, yank: yank ? yankReact(yank.t) : 0, rest: dogRest() });
    dogM.group.updateMatrixWorld(true);
    dogM.mouthAnchor.getWorldPosition(dog.mouth.pos);
    dogM.mouthAnchor.getWorldQuaternion(dog.mouth.quat);

    // Balls: the pipicà ball and the kid's ball.
    const ballY = (x: number, z: number) => level.floor(x, z, 0) + 0.12;
    if (ball.held) {
      placeInMouth(ball.m, dog.mouth, [0.03, -0.01, 0]);
      ball.x = ball.m.position.x; ball.z = ball.m.position.z;
    } else {
      const bd = Math.hypot(ball.x - dog.x, ball.z - dog.z);
      if (bd < 0.5 && sp > 0.5) { ball.vx = (ball.x - dog.x) / bd * sp * 1.4; ball.vz = (ball.z - dog.z) / bd * sp * 1.4; }
      ball.vx *= 1 - dt * 1.2; ball.vz *= 1 - dt * 1.2;
      ball.x = clamp(ball.x + ball.vx * dt, PIPICA.x0 + 0.3, PIPICA.x1 - 0.3);
      ball.z = clamp(ball.z + ball.vz * dt, PIPICA.z0 + 0.3, PIPICA.z1 - 0.3);
      ball.m.position.set(ball.x, ballY(ball.x, ball.z), ball.z);
      ball.m.rotation.set(0, 0, 0);
    }
    if (questBall.held) {
      placeInMouth(questBall.m, dog.mouth, [0.03, -0.01, 0]);
      questBall.x = questBall.m.position.x; questBall.z = questBall.m.position.z;
    } else {
      questBall.m.position.set(questBall.x, RAMBLA_Y + 0.14, questBall.z);
      questBall.m.rotation.set(0, 0, 0);
    }

    // Hurdles: cleared by jumping over them.
    if (!dog.onGround) {
      for (let i = 0; i < level.hurdles.length; i++) {
        const h = level.hurdles[i];
        if (!h.cleared && Math.abs(dog.x - h.x) < 0.3 && Math.abs(dog.z - h.z) < 0.7 && dog.y > -0.4 + 0.5) {
          h.cleared = true;
          hurdlesGot++;
          markDone(`hurdle:${i}`);
          hud.shout('HUP!', 'good');
          audio.pickup();
          bumpGoal('hurdles', hurdlesGot);
        }
      }
    }

    // Pier end.
    if (!pierReached && Math.hypot(dog.x - level.pierEnd.x, dog.z - level.pierEnd.z) < 5 && dog.y > 0.9) {
      pierReached = true;
      completeGoal('pier');
      hud.shout('THE END OF THE PIER', 'good');
    }

    // ---- Quests ----
    // Kid on the balcony.
    kid.animate(time, { speed: 0, pose: 'stand' });
    if (!quest.ball && Math.hypot(dog.x - Q.kid.x, dog.z - Q.kid.z) < 5 && !hud.hasBubble('kid')) {
      hud.say('kid', questBall.held ? 'My ball! Drop it here!' : 'I lost my ball… have you seen it?', 2.4);
    }
    // Cat.
    // Tofu: get close and she darts to her next hiding spot, until she's home.
    {
      const spots = Q.tofu.spots;
      const d = Math.hypot(dog.x - tofu.x, dog.z - tofu.z);
      if (!tofu.home && !tofu.darting && d < 2.4 && tofu.i < spots.length - 1) {
        tofu.darting = true;
        tofu.i++;
        audio.meow({ x: tofu.x, z: tofu.z });
        if (tofu.i === 1) hud.say('tofu', 'Mrrp?', 1.2);
      }
      let tsp = 0;
      if (tofu.darting) {
        const [tx, tz] = spots[tofu.i];
        const dx = tx - tofu.x, dz = tz - tofu.z, dd = Math.hypot(dx, dz);
        if (dd < 0.2) {
          tofu.darting = false;
          if (tofu.i === spots.length - 1) {
            tofu.home = true;
            hud.say('tofu', 'Purrr', 2, 'win');
            finishQuest('tofu', "TOFU'S HOME", 6);
          }
        } else {
          tsp = 4.8;
          tofu.x += (dx / dd) * tsp * dt; tofu.z += (dz / dd) * tsp * dt;
          tofu.heading = Math.atan2(dz, dx);
        }
      } else if (!tofu.home) {
        const off = Math.atan2(dog.z - tofu.z, dog.x - tofu.x) - tofu.heading, turn = Math.atan2(Math.sin(off), Math.cos(off));
        if (Math.abs(turn) > 0.9) tofu.turning = true;
        if (tofu.turning) { tofu.heading = angLerp(tofu.heading, tofu.heading + turn, dt * 5); tofu.turning = Math.abs(turn) > 0.15; }
        tofu.look = d < 14 ? -turn : 0;
        if (d < 6 && !hud.hasBubble('tofu') && Math.random() < dt * 0.4) hud.say('tofu', pickOne(['Mrrp.', '…', 'Mew!']), 1.2);
      }
      tofuM.group.position.set(tofu.x, GROUND_Y, tofu.z);
      tofuM.group.rotation.y = -tofu.heading;
      tofuM.animate(time, { speed: tofu.darting ? tsp : 0, wag: d < 6 ? 0.7 : 0.15, rest: tofu.home ? 3 : 1, look: tofu.darting || tofu.home ? 0 : tofu.look, lookUp: 0.12 });
    }
    arcadeTofu.update(time, dt, dog, panels.catFocus);
    {
      const near = Math.hypot(dog.x - arcadeTofu.x, dog.z - arcadeTofu.z);
      if (!panels.catFocus && arcadeTofu.mode === 'watch' && near < 4.5 && !hud.hasBubble('booth-tofu') && Math.random() < dt * 0.2) hud.say('booth-tofu', pickOne(['Mrrp!', 'Pounce!', '…']), 1.1);
    }
    // The selfie mural: your human can't resist.
    if (!quest.selfie && Math.hypot(human.x - Q.mural.x, human.z - Q.mural.z) < 4 && human.state === 'walk' && !offLeash) {
      humanSay('Selfie with the monkey!', 2.2);
      human.state = 'selfie'; human.stateT = 0;
      finishQuest('selfie', 'MURAL SELFIE', 2);
    }
    // Fruit crate: bump it at speed.
    if (!quest.crate && Math.hypot(dog.x - Q.crate.x, dog.z - Q.crate.z) < 0.95 && sp > 2.2) {
      crate.oranges.forEach((o) => {
        const wp = o.getWorldPosition(new THREE.Vector3());
        o.visible = false;
        const m = sphere(0.075, M(0xf28a1e, 0.6), 10, 8);
        m.castShadow = true;
        scene.add(m);
        rolling.push({ m, x: wp.x, y: wp.y, z: wp.z, vx: rand(-2.5, 2.5) + dog.vx * 0.4, vz: rand(-2.5, 2.5) + dog.vz * 0.4, vy: rand(1, 3) });
      });
      hud.say('grocer', 'Ei! Les taronges!', 2, 'loud');
      finishQuest('crate', 'ORANGES EVERYWHERE', 2);
    }
    for (const o of rolling) {
      o.vy -= 12 * dt;
      o.x += o.vx * dt; o.z += o.vz * dt; o.y += o.vy * dt;
      const fy = RAMBLA_Y + 0.075;
      if (o.y < fy) { o.y = fy; o.vy = Math.abs(o.vy) * 0.35; o.vx *= 0.96; o.vz *= 0.96; }
      const p = { x: o.x, z: o.z };
      collide(p, 0.075, o.y);
      o.x = p.x; o.z = p.z;
      o.m.position.set(o.x, o.y, o.z);
      o.m.rotation.x += o.vz * dt * 8; o.m.rotation.z -= o.vx * dt * 8;
    }
    grocer.animate(time, { speed: 0, pose: 'stand' });
    // Baker: sit nicely (stand still) by the forn and get a biscuit.
    baker.animate(time, { speed: 0, pose: 'stand' });
    if (!quest.bakery && Math.hypot(dog.x - Q.baker.x, dog.z - Q.baker.z) < 2.6) {
      if (dog.stillTime > 0.3) begT += dt; else begT = Math.max(0, begT - dt);
      if (begT > 0.4 && !hud.hasBubble('baker')) hud.say('baker', begT > 1.5 ? 'Ai, quina cara…' : 'Hola, preciosa!', 1.6);
      if (begT > 2.6) {
        hud.say('baker', 'Una galeta per a tu!', 2, 'win');
        finishQuest('bakery', 'FREE BISCUIT', 3);
      }
    } else begT = 0;

    // ---- NPCs ----
    life.update(dt, time, skySys.getMode());
    plaza.update(dt, time);
    hillL.wake(dog.x, dog.z)?.update(dt, time);
    marinaL.wake(dog.x, dog.z)?.update(dt, time);
    gorgL.wake(dog.x, dog.z)?.update(dt, time);
    rondaL.wake(dog.x, dog.z)?.update(dt, time);
    traffic.update(dt);
    fabricaL.wake(dog.x, dog.z)?.update(dt, time);
    santpauL.wake(dog.x, dog.z)?.update(dt, time);
    pepVenturaL.wake(dog.x, dog.z)?.update(dt, time);
    montgatL.wake(dog.x, dog.z)?.update(dt, time);
    farCoastL.wake(dog.x, dog.z)?.update(dt, time, skySys.getMode());
    straysL.wake(dog.x, dog.z)?.update(dt, time);
    tabalers.update(dt, time);
    dimoniBoss.update(dt, time);
    furgoneta.update(dt, time, dog.x, dog.y, dog.z, skySys.getMode() === 'night' ? 1 : skySys.getMode() === 'sunset' ? 0.45 : 0);
    topple.update(dt, dog, DOG_R);
    for (const w of walkers) {
      if (w.saidT > 0) w.saidT -= dt;
      const wVis = Math.hypot(w.x - dog.x, w.z - dog.z) < 52;
      w.m.group.visible = wVis;
      const [tx, tz] = w.path[w.i];
      const dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
      let speed = w.speed;
      if (wVis) {
        // Step around Millie and her human.
        const hx = w.x - human.x, hz = w.z - human.z, hd = Math.hypot(hx, hz);
        if (hd < 0.9) { w.x += (hx / (hd || 1)) * dt * 1.5; w.z += (hz / (hd || 1)) * dt * 1.5; }
        const ddx = w.x - dog.x, ddz = w.z - dog.z, dd = Math.hypot(ddx, ddz);
        if (dd < 1.4) {
          w.x += (ddx / (dd || 1)) * dt * 1.5; w.z += (ddz / (dd || 1)) * dt * 1.5;
          if (w.saidT <= 0 && Math.random() < dt * 0.8) { hud.say(w.id, pickOne(['Hola, guapa!', 'Quin gos més maco!', 'Compte!', 'Aww']), 1.6); w.saidT = 6; }
        }
      }
      if (w.pause > 0) { w.pause -= dt; speed = 0; }
      else if (d < 0.3) {
        const corner = !!w.path[w.i][2];
        w.i += w.dir;
        if (w.i >= w.path.length || w.i < 0) { w.dir = -w.dir; w.i += w.dir * 2; w.i = clamp(w.i, 0, w.path.length - 1); }
        if (!corner && Math.random() < 0.25) w.pause = rand(1, 3);
      } else {
        w.x += (dx / d) * speed * dt; w.z += (dz / d) * speed * dt;
      }
      if (wVis) {
        const head = Math.atan2(dz, dx);
        w.m.group.position.set(w.x, level.floor(w.x, w.z, 0.5), w.z);
        w.m.group.rotation.y = angLerp(w.m.group.rotation.y, -head, Math.min(1, dt * 6));
        w.m.animate(time, { speed: speed > 0 && d > 0.3 ? speed : 0, pose: 'walk' });
      }
    }
    for (const l of loungers) {
      const at = l.p.group.position;
      const d = Math.hypot(at.x - dog.x, at.z - dog.z);
      l.p.group.visible = d < 55;
      if (d < 35) l.p.animate(time, { speed: 0, pose: l.pose, reach: l.reach });
    }
    for (const r of riders) {
      if (r.gate.cd > 0) r.gate.cd -= dt;
      const bodyBlocked = [dog, human].some((p) => Math.abs(p.z - r.z) < 1.0 && (p.x - r.x) * r.dir > 0 && (p.x - r.x) * r.dir < 5);
      const rVis = Math.hypot(r.x - dog.x, r.z - dog.z) < 60;
      const gBand = GATE_BANDS[r.kind];
      const gateHit = rVis ? gateCheck(r.x, r.z, r.dir, 0, RAMBLA_Y, 4.4) : null;
      const gateAct = gateHit ? classifyGate(r.kind, gateHit.height) : 'ignore';
      let ropeBlocked = false;
      if (gateHit && !r.gate.kind) {
        if (gateAct === 'stop') {
          ropeBlocked = true;
        } else if (gateAct === 'jump' && gateHit.dist <= gBand.jumpDist && r.gate.cd <= 0 && r.speed > 1.5) {
          r.gate.kind = 'jump'; r.gate.t = 0; r.gate.dur = gBand.jumpDur; r.gate.cd = 1.4;
          audio.jump();
          if (Math.abs(r.x - dog.x) < 18) hud.say(`r${r.x | 0}`, 'Hop!', 1);
        } else if (gateAct === 'duck' && gateHit.dist <= gBand.duckDist && r.gate.cd <= 0 && r.speed > 1.2) {
          r.gate.kind = 'duck'; r.gate.t = 0; r.gate.dur = gBand.duckDur; r.gate.cd = 1.4;
          audio.whoosh(0.85);
          if (Math.abs(r.x - dog.x) < 18) hud.say(`r${r.x | 0}`, 'Ajup-te!', 1);
        }
      }
      const blocked = bodyBlocked || ropeBlocked;
      r.speed += clamp((blocked ? 0 : r.max) - r.speed, -10 * dt, 3 * dt);
      if (blocked && r.rang <= 0 && Math.abs(r.x - dog.x) < 15) {
        audio.bell({ x: r.x, z: r.z });
        r.rang = 3;
        hud.say(`r${r.x | 0}`, ropeBlocked ? 'Ep, la corretja!' : 'Ring ring!', 1);
      }
      if (r.rang > 0) r.rang -= dt;
      r.x += r.dir * r.speed * dt;
      // Round and back again where the lane ends, on its other side.
      if (r.x > 38) r.dir = -1;
      if (r.x < -80) r.dir = 1;
      const side = r.dir > 0 ? -5.2 : -6.2, turn = r.dir > 0 ? 0 : Math.PI;
      r.z += (side - r.z) * Math.min(1, dt * 2.5);
      let jumpY = 0, duckS = 1;
      if (r.gate.kind) {
        r.gate.t += dt;
        const u = r.gate.t / r.gate.dur;
        if (u >= 1) {
          if (r.gate.kind === 'jump') audio.land();
          r.gate.kind = null;
        } else if (r.gate.kind === 'jump') {
          jumpY = gateJumpY(u, gBand.jumpPeak);
        } else {
          duckS = gateDuckScale(u);
        }
      }
      r.g.position.set(r.x, RAMBLA_Y + jumpY, r.z);
      r.g.rotation.y += (turn - r.g.rotation.y) * Math.min(1, dt * 4);
      r.g.visible = rVis;
      if (rVis) {
        r.rider.group.scale.y = duckS;
        r.wheels.forEach((wh) => { wh.rotation.z -= r.speed * dt * 3; });
        r.rider.animate(time, { speed: Math.max(0, r.speed), pose: r.kind === 'scooter' ? 'scoot' : 'ride' });
      }
      // A fast rider who hits the human knocks them down.
      if (r.speed > 2 && touching(r.g, human, HUMAN_R + 0.02) && human.state !== 'stumble' && !whirl) {
        human.state = 'stumble'; human.stumbleT = FALL_TIME; human.fall = true;
        human.vx += r.dir * 3;
        r.speed = -2.4; // the bike bounces back off them, clear of their legs
        human.phones = Math.max(0, human.phones - 1);
        humanSay('Ow! My phone!', 1.8, 'loud');
        hud.shout('PHONE CRACKED', 'bad');
        // The open chain goes with it.
        combo = null;
        audio.stumble();
        if (human.phones === 0) setTimeout(() => { human.phones = 3; hud.toast('New phone', 'Your human bought a new phone. Again.', '#1fc9b7'); }, 2500);
      }
    }
    // La Neteja.
    if (chaseCooldown > 0) chaseCooldown -= dt;
    if (swHonkCd > 0) swHonkCd -= dt;
    if (chase?.kind === 'neteja') {
      chase.t += dt;
      chase.speed = Math.min(3.4, chase.speed + dt * 0.6);
      sw.dir = -1;
      sw.z -= chase.speed * dt;
      telegraphs.lane(sw.x, sw.z - 1.5, sw.x, sw.z - 7.0, GROUND_Y + 0.04, 3.8, clamp(chase.t / 0.85, 0.25, 1), 0x38c9ff);
      telegraphs.beacon(0, GROUND_Y + 0.04, 32.5, 2.4, time, 0x5eea8c);
      const sideZ = [53, 71, 89].reduce((a, b) => (Math.abs(b - dog.z) < Math.abs(a - dog.z) ? b : a));
      telegraphs.beacon(dog.x >= 0 ? 6.5 : -6.5, GROUND_Y + 0.04, sideZ, 2.0, time, 0x5eea8c);
      const front = sw.z - 2.3;
      const caught = [dog, human].some((p) => Math.abs(p.x - sw.x) < 2.2 && p.z > front - 0.6 && p.z < sw.z + 1);
      const safe = (p: { x: number; z: number }) => p.z < 33 || Math.abs(p.x) > 5;
      if (caught) endChase(false);
      else if (safe(dog) && safe(human)) endChase(true);
      else if (sw.z < 38) endChase(true);
    } else {
      sw.z += sw.dir * sw.speed * dt;
      if (sw.z > Q.sweeper.z1) sw.dir = -1;
      if (sw.z < Q.sweeper.z0) sw.dir = 1;
      if (Math.hypot(sw.x - dog.x, sw.z + sw.dir * 2.2 - dog.z) < 1.4) {
        sw.z -= sw.dir * sw.speed * dt; // waits for her
        if (swHonkCd <= 0) { audio.honk({ x: sw.x, z: sw.z }); swHonkCd = 5; }
      }
    }
    sweeper.group.position.set(sw.x, RAMBLA_Y, sw.z);
    dynBoxes.length = 0;
    dynBoxes.push({ x0: sw.x - 0.7, x1: sw.x + 0.7, z0: sw.z - 1.9, z1: sw.z + 1.9, top: GROUND_Y + 2.2, kind: 'sweeper' });
    sweeper.group.rotation.y = sw.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    sweeper.brushes.forEach((b, i) => { b.rotation.y += (i ? 1 : -1) * dt * 12; });
    sweeper.beacon.emissiveIntensity = 0.6 + Math.max(0, Math.sin(time * 9)) * 1.6;
    if (Math.random() < dt * 14) burst(sw.x + rand(-0.7, 0.7), RAMBLA_Y + 0.1, sw.z + sw.dir * 2.4, 0xbfe6ff, 1, 0.6, 0.6, 0.35, 4);
    // The train: wait, then cross the whole level.
    // Rodalies trains: each one either runs straight through, whistling, or
    // brakes into the station, chimes, waits with its doors open and pulls out.
    const ST = level.station.x;
    if (tr.wait > 0) {
      tr.wait -= dt;
      if (tr.wait <= 0) {
        tr.dir = Math.random() < 0.5 ? 1 : -1;
        tr.z = tr.dir > 0 ? TRAIN_Z + 1.6 : TRAIN_Z - 1.6;
        tr.x = tr.dir > 0 ? Math.min(-280, dog.x - 250) : Math.max(460, dog.x + 250);
        tr.speed = 16;
        tr.stop = Math.random() < 0.55;
        tr.stopped = false;
        tr.dwell = 0;
        tr.horned = false; tr.rumbled = false;
      }
    } else {
      if (tr.stop && !tr.stopped) {
        const dist = (ST - tr.x) * tr.dir;
        if (dist <= 0.3) {
          tr.stopped = true; tr.speed = 0; tr.dwell = 9;
          audio.chime();
          if (Math.abs(ST - dog.x) < 40 && dog.z > -12 && dog.z < 34) hud.banner('Rodalies R1', 'news');
        } else if (dist < 70) tr.speed = Math.max(0.6, Math.min(16, Math.sqrt(4.4 * dist)));
      } else if (tr.stopped && tr.dwell > 0) {
        tr.dwell -= dt;
        if (tr.dwell <= 0) {
          audio.trainHorn({ x: tr.x, z: tr.z });
          if (Math.hypot(tr.x - dog.x, tr.z - dog.z) < 60) audio.howl(undefined, 0.85);
          tr.stop = false;
        }
      } else {
        tr.speed = Math.min(16, tr.speed + dt * (tr.stopped ? 1.6 : 4));
      }
      tr.x += tr.dir * tr.speed * dt;
      if (!tr.horned && !tr.stop && Math.abs(tr.x - dog.x) < 110) {
        audio.trainHorn({ x: tr.x, z: tr.z });
        if (Math.hypot(tr.x - dog.x, tr.z - dog.z) < 60) audio.howl(undefined, 0.85);
        tr.horned = true;
      }
      if (!tr.rumbled && Math.abs(tr.x - dog.x) < 50 && tr.speed > 4) { audio.rumble(4); tr.rumbled = true; }
      if (tr.x < Math.min(-290, dog.x - 260) || tr.x > Math.max(470, dog.x + 260)) tr.wait = rand(22, 38);
    }
    train.group.rotation.y = tr.dir > 0 ? 0 : Math.PI;
    train.group.position.set(tr.x + (tr.dir > 0 ? -1 : 1) * (train.length / 2 - 8.5), TRAIN_Y + 0.35, tr.z);
    // The doors pop out, then slide along the side.
    trainDoors = clamp(trainDoors + (tr.stopped && tr.dwell > 0.8 ? 1 : -1) * dt * 1.2, 0, 1);
    train.doors.forEach((d) => {
      d.position.z = d.userData.z0 + Math.sign(d.userData.z0) * 0.07 * Math.min(1, trainDoors * 5);
      d.position.x = d.userData.x0 + 1.25 * smooth(clamp(trainDoors * 1.25 - 0.25, 0, 1));
    });
    // The road under the tracks is an underpass too, from its mouth in the avenue to the one by the beach.
    const road = inRoad(dog.x, dog.z, dog.y - GROUND_Y);
    const pass = road ? ROAD_PASS : inUnderpass(dog.x, dog.z, dog.y);
    const inTunnel = !!pass && dog.z > pass.sea0 && dog.z < pass.rambla1;
    for (const t of level.tunnels) t.inside.visible = Math.abs(camera.position.x - t.x) < TUNNEL_SEEN;
    // One lamp serves them all: it moves to the underpass she is in.
    if (pass) { level.underpassLight.position.x = pass.x; level.underpassLight.position.z = clamp(dog.z, pass.sea0 + 3, pass.rambla1 - 3); }
    if (inTunnel && tr.wait <= 0 && tr.speed > 3 && Math.abs(tr.x - dog.x) < 30) {
      shake = Math.max(shake, 0.12);
      if (Math.random() < dt * 2) hud.shout('RUMBLE', 'plain');
    }
    audio.setEcho(inTunnel ? 1 : 0);
    // The correfoc: devils sweep west along the Rambla in a shower of sparks.
    if (chase?.kind === 'correfoc') {
      chase.t += dt;
      chase.speed = Math.min(CORREFOC_RUN, chase.speed + dt * 1.2);
      cf.x -= chase.speed * dt;
      telegraphs.lane(cf.x + 1, level.correfoc.z, cf.x - 10, level.correfoc.z, GROUND_Y + 0.04, 6.2, 0.85, 0xff6a1a);
      telegraphs.beacon(0, GROUND_Y + 0.04, 20.5, 2.6, time, 0x5eea8c);
      if (correfocRing.active) {
        correfocRing.t += dt;
        const fill = correfocRing.t / correfocRing.dur;
        telegraphs.ring(correfocRing.x, RAMBLA_Y + 0.04, correfocRing.z, 1.5, fill, 0xff6a1a);
        if (fill >= 1) {
          correfocRing.active = false;
          correfocRing.cd = 2.0;
          burst(correfocRing.x, RAMBLA_Y + 0.4, correfocRing.z, 0xff8a2a, 24, 3.2, 3.0, 0.6, 5);
          audio.firework({ x: correfocRing.x, z: correfocRing.z });
          feel.kick(0.28);
          if (inRing(dog.x, dog.z, correfocRing.x, correfocRing.z, 1.4)) {
            // The first time they get away with a fright; the second is the end of it.
            if (correfocRing.singed) endChase(false);
            else {
              correfocRing.singed = true;
              hud.shout('SINGED!', 'bad');
              hud.toast('Careful', 'Step out of the fire rings. The next one ends the chase.', '#ff6a1a');
              audio.whine();
            }
          } else if (Math.hypot(dog.x - correfocRing.x, dog.z - correfocRing.z) < 4.8) {
            hud.shout('DODGED! +2', 'good');
            addBones(2);
          }
        }
      } else {
        correfocRing.cd -= dt;
        if (correfocRing.cd <= 0 && chase?.kind === 'correfoc') {
          correfocRing.active = true;
          correfocRing.t = 0;
          correfocRing.x = clamp(dog.x + dog.vx * 0.35 - 1.2, -70, 75);
          correfocRing.z = clamp(dog.z + dog.vz * 0.35, 15.5, 32);
        }
      }
      const caught = devils.some((dv) => [dog, human].some((p) => Math.hypot(p.x - dv.x, p.z - dv.z) < 1.1));
      const inCut = (p: { x: number; z: number; y: number }) => p.z < 21.5 && !!underpassAt(p.x, p.z) && p.y < GROUND_Y;
      if (caught) endChase(false);
      else if (inCut(dog) && inCut(human)) endChase(true);
      else if (cf.x < level.correfoc.x1 - 4) endChase(true);
    } else if (cf.x < level.correfoc.x0) {
      cf.x = Math.min(level.correfoc.x0, cf.x + dt * 3);
    }
    // Gavines: swooping pier gulls telegraph dive rings and can be counter-barked mid-dive.
    if (chase?.kind === 'gulls') {
      chase.t += dt;
      telegraphs.beacon(dog.x, GROUND_Y + 0.04, -15.5, 2.5, time, 0x5eea8c);
      if (dog.z > -16.8 && dog.z < -11 && human.z > -18) {
        endChase(true);
      } else if (chase.t > 22) {
        endChase(true);
      } else if (gullThreat.active) {
        gullThreat.t += dt;
        const fill = clamp(gullThreat.t / gullThreat.dur, 0, 1);
        const gy = level.floor(gullThreat.tx, gullThreat.tz, 0);
        telegraphs.ring(gullThreat.tx, gy + 0.05, gullThreat.tz, 1.5, fill, 0xff5a36);
        const lead = swoopGulls[gullThreat.wave % swoopGulls.length];
        const diveArc = Math.sin(fill * Math.PI * 0.85);
        const px = lerp(gullThreat.sx, gullThreat.tx, fill);
        const pz = lerp(gullThreat.sz, gullThreat.tz, fill);
        const py = lerp(9.5, gy + 0.45, Math.sin(fill * Math.PI * 0.5));
        lead.group.visible = true;
        lead.group.position.set(px, py, pz);
        lead.group.rotation.y = -Math.atan2(gullThreat.tz - gullThreat.sz, gullThreat.tx - gullThreat.sx);
        lead.group.rotation.z = -0.35 * (1 - fill);
        lead.wings.forEach((w, wi) => { w.rotation.x = (wi ? -1 : 1) * Math.sin(time * 22 + diveArc) * 0.65; });
        swoopGulls.forEach((sg, idx) => {
          if (sg === lead) return;
          const a = time * 1.4 + idx * 2.1;
          sg.group.visible = true;
          sg.group.position.set(dog.x + Math.cos(a) * 6.5, 8.5 + idx * 0.8, dog.z + Math.sin(a) * 6.5);
          sg.group.rotation.y = -(a + Math.PI / 2);
          sg.group.rotation.z = 0;
          sg.wings.forEach((w, wi) => { w.rotation.x = (wi ? -1 : 1) * Math.sin(time * 10 + idx) * 0.45; });
        });
        if (gullThreat.t >= gullThreat.dur) {
          gullThreat.active = false;
          gullThreat.cd = 0.85;
          burst(gullThreat.tx, gy + 0.3, gullThreat.tz, 0xcdb586, 14, 2.2, 2.0, 0.45, 4);
          if (inRing(dog.x, dog.z, gullThreat.tx, gullThreat.tz, 1.4)) {
            endChase(false);
          } else {
            gullThreat.dodged++;
            if (Math.hypot(dog.x - gullThreat.tx, dog.z - gullThreat.tz) < 4.5) {
              hud.shout('DODGED! +2', 'good');
              addBones(2);
            }
            if (gullThreat.dodged >= 3) endChase(true);
          }
        }
      } else {
        gullThreat.cd -= dt;
        swoopGulls.forEach((sg, idx) => {
          const a = time * 1.4 + idx * 2.1;
          sg.group.visible = true;
          sg.group.position.set(dog.x + Math.cos(a) * 7, 9 + idx * 0.8, dog.z + Math.sin(a) * 7);
          sg.group.rotation.y = -(a + Math.PI / 2);
          sg.group.rotation.z = 0;
          sg.wings.forEach((w, wi) => { w.rotation.x = (wi ? -1 : 1) * Math.sin(time * 10 + idx) * 0.45; });
        });
        if (gullThreat.cd <= 0 && chase?.kind === 'gulls') {
          gullThreat.wave++;
          gullThreat.active = true;
          gullThreat.t = 0;
          gullThreat.tx = dog.x + dog.vx * 0.32;
          gullThreat.tz = clamp(dog.z + dog.vz * 0.32, -56, -12);
          const flankA = (gullThreat.wave * 2.2) % (Math.PI * 2);
          gullThreat.sx = gullThreat.tx + Math.cos(flankA) * 10;
          gullThreat.sz = gullThreat.tz + Math.sin(flankA) * 10;
          audio.gull({ x: gullThreat.sx, z: gullThreat.sz });
          audio.flutter({ x: gullThreat.sx, z: gullThreat.sz });
        }
      }
    }
    const hunting = dimoniBoss.active;
    for (const bd of beachDevils) {
      if (!bd.person.group.visible) continue;
      let tx: number, tz: number, sp: number;
      if (hunting) {
        // Aim a little ahead of Millie, fanned out so they close in from the sides.
        const px = -Math.sin(dog.heading) * bd.flank, pz = Math.cos(dog.heading) * bd.flank;
        tx = dog.x + dog.vx * 0.4 + px; tz = dog.z + dog.vz * 0.4 + pz; sp = dimoniBoss.devilSpeed();
      } else {
        // Back to the bonfire, dancing around it while it burns.
        const a = time * 0.8 + bd.flank;
        tx = level.dimoni.x + Math.cos(a) * 6.6; tz = level.dimoni.z + Math.sin(a) * 6.6; sp = 2.2;
      }
      const dd = Math.hypot(tx - bd.x, tz - bd.z);
      let ux = (tx - bd.x) / (dd || 1), uz = (tz - bd.z) / (dd || 1);
      {
        // Heading into the bonfire fence: run around it instead.
        const rx = bd.x - level.dimoni.x, rz = bd.z - level.dimoni.z, rd = Math.hypot(rx, rz) || 1;
        const inward = -(ux * rx + uz * rz) / rd;
        if (rd < 7.5 && inward > 0) {
          let sx = -rz / rd, sz = rx / rd;
          if (sx * (tx - bd.x) + sz * (tz - bd.z) < 0 || (Math.abs(sx * ux + sz * uz) < 0.05 && bd.flank < 0)) { sx = -sx; sz = -sz; }
          ux = sx; uz = sz;
        }
      }
      const step = Math.min(dd, sp * dt);
      if (dd > 0.05) { bd.x += ux * step; bd.z += uz * step; bd.heading = angLerp(bd.heading, Math.atan2(uz, ux), Math.min(1, dt * 8)); }
      // Devils stay on the dry sand and off the boardwalk.
      bd.z = clamp(bd.z, -56.5, -20.5);
      // Around the bonfire fence, not through it.
      const fx = bd.x - level.dimoni.x, fz = bd.z - level.dimoni.z, fd = Math.hypot(fx, fz);
      if (fd < 6 && fd > 1e-3) { bd.x = level.dimoni.x + (fx / fd) * 6; bd.z = level.dimoni.z + (fz / fd) * 6; }
      for (const ob of beachDevils) {
        if (ob === bd) continue;
        const ox = bd.x - ob.x, oz = bd.z - ob.z, od = Math.hypot(ox, oz);
        if (od < 0.9 && od > 1e-3) { bd.x += (ox / od) * (0.9 - od) * 0.5; bd.z += (oz / od) * (0.9 - od) * 0.5; }
      }
      bd.person.group.position.set(bd.x, level.floor(bd.x, bd.z, 0), bd.z);
      bd.person.group.rotation.y = -bd.heading;
      bd.person.animate(time + bd.flank, { speed: dd > 0.3 ? (hunting ? 4 : 2) : 0.4, pose: 'walk' });
      if (Math.random() < dt * (hunting ? 26 : 10)) {
        const sp2 = bd.spark.getWorldPosition(tmpV);
        burst(sp2.x, sp2.y, sp2.z, pickOne([0xffe08a, 0xffb020, 0xff7a2a, 0xffffff]), 2, 2.2, 2, 0.5, 6);
      }
      if (!hunting && fireworksT <= 0) bd.person.group.visible = false;
    }
    const running = chase?.kind === 'correfoc';
    const returning = !running && cf.x < level.correfoc.x0 - 1;
    for (const dv of devils) {
      const tx = cf.x + dv.ox;
      let tz = level.correfoc.z + dv.oz;
      // Steer smoothly around Rambla kiosks and other solid boxes so devils never clip through them.
      if (running || returning) {
        const dirX = running ? -1 : 1;
        for (const b of level.grid.boxesNear(dv.x + dirX * 1.5, dv.z, 3.5)) {
          if (b.top <= GROUND_Y + 0.3 || (b.minY !== undefined && b.minY > GROUND_Y + 1.5)) continue;
          const ahead = dirX < 0 ? (b.x1 >= dv.x - 3.2 && b.x0 <= dv.x + 0.6) : (b.x0 <= dv.x + 3.2 && b.x1 >= dv.x - 0.6);
          if (ahead && tz > b.z0 - 0.75 && tz < b.z1 + 0.75) {
            const dNorth = Math.abs(dv.z - (b.z1 + 0.9));
            const dSouth = Math.abs(dv.z - (b.z0 - 0.9));
            tz = dNorth < dSouth ? b.z1 + 0.9 : b.z0 - 0.9;
          }
        }
      }
      dv.x += (tx - dv.x) * Math.min(1, dt * 4);
      dv.z += (tz - dv.z) * Math.min(1, dt * 6) + (running ? Math.sin(time * 3 + dv.ox) * dt : 0);
      collide(dv, 0.5, GROUND_Y);
      dv.person.group.position.set(dv.x, GROUND_Y, dv.z);
      // Face the run (-x) while chasing, turn to walk back (+x) while returning, then sway in place.
      const devilYaw = running ? Math.PI : cf.x < level.correfoc.x0 - 1 ? 0 : Math.sin(time + dv.ox) * 0.6 + Math.PI;
      dv.person.group.rotation.y = angLerp(dv.person.group.rotation.y, devilYaw, Math.min(1, dt * 6));
      dv.person.animate(time + dv.ox, { speed: running ? 4 : 0.6, pose: 'walk' });
      if ((running || skySys.getMode() === 'night') && Math.random() < dt * (running ? 30 : 8)) {
        const sp = dv.spark.getWorldPosition(tmpV);
        burst(sp.x, sp.y, sp.z, pickOne([0xffe08a, 0xffb020, 0xff7a2a, 0xffffff]), 2, 2.2, 2, 0.5, 6);
      }
    }
    drummers.forEach((d, i) => {
      d.animate(time, { speed: 0, pose: 'stand' });
      playDrum(d, (time * 2.3 + i * 0.5) % 1);
    });
    // Birds.
    for (const b of birds) {
      if (b.fly > 0) {
        b.fly -= dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        b.vy -= 1.2 * dt;
        b.wingFlap?.(time);
        b.b.group.rotation.z = 0;
        if (b.fly <= 0) { b.x = b.hx; b.z = b.hz; b.y = b.baseY; }
      } else {
        // On the ground: peck now and then (a quick nose dip) and sometimes hop and turn.
        b.peck = (b.peck ?? rand(0.5, 2)) - dt;
        if (b.peck <= -0.28) b.peck = rand(0.6, 2.4);
        const pk = b.peck < 0 ? Math.sin((-b.peck / 0.28) * Math.PI) : 0;
        b.hop = (b.hop ?? rand(2, 6)) - dt;
        if (b.hop <= -0.3) { b.hop = rand(3, 8); b.b.group.rotation.y = rand(0, 6.28); }
        const hp = b.hop < 0 ? Math.sin((-b.hop / 0.3) * Math.PI) : 0;
        b.y = b.baseY + hp * 0.09;
        b.b.group.rotation.z = -pk * 0.55;
        b.b.wings.forEach((w, i) => { w.rotation.x = hp * (i ? 0.5 : -0.5); });
      }
      b.b.group.position.set(b.x, b.y, b.z);
      if (b.fly > 0) b.b.group.rotation.y = -Math.atan2(b.vz, b.vx);
    }
    // Free dogs romp around the pipicà.
    for (const fd of freeDogs) {
      fd.t -= dt;
      if (fd.t <= 0) {
        fd.t = rand(1.5, 4);
        const chaseBall = Math.random() < 0.4 && !ball.held;
        fd.tx = chaseBall ? ball.x : rand(PIPICA.x0 + 1, PIPICA.x1 - 1);
        fd.tz = chaseBall ? ball.z : rand(PIPICA.z0 + 1, PIPICA.z1 - 1);
      }
      const dx = fd.tx - fd.x, dz = fd.tz - fd.z, d = Math.hypot(dx, dz);
      const s = d > 0.4 ? (offLeash && Math.random() < 0.5 ? 4 : 2.5) : 0;
      if (d > 0.4) { fd.x += (dx / d) * s * dt; fd.z += (dz / d) * s * dt; fd.heading = angLerp(fd.heading, Math.atan2(dz, dx), dt * 8); }
      fd.m.group.position.set(fd.x, level.floor(fd.x, fd.z, 0), fd.z);
      fd.m.group.rotation.y = -fd.heading;
      fd.m.animate(time, { speed: s, dig: false, peeing: false, wag: 0.7, air: false });
    }
    // Particles.
    particleSys.update(dt);
    // Fireworks over the Dimoni.
    if (fireworksT > 0) {
      fireworksT -= dt;
      level.dimoni.glow.intensity = 8 + Math.sin(time * 20) * 3;
      level.dimoni.figure.rotation.y = Math.sin(time * 6) * 0.15;
      // Flames licking up the figure, then it slumps into the fire.
      const burnt = clamp((14 - fireworksT) / 12, 0, 1);
      level.dimoni.figure.position.y = 1.3 - burnt * 1.6;
      level.dimoni.figure.rotation.z = burnt * 0.25;
      if (Math.random() < dt * 40) {
        const fx = level.dimoni.x + rand(-1.6, 1.6), fz = level.dimoni.z + rand(-1.6, 1.6);
        burst(fx, level.floor(fx, fz, 0) + rand(0.5, 3 + 3 * (1 - burnt)), fz, pickOne([0xff4a1a, 0xff7a2a, 0xffb020, 0xffe08a]), 2, 0.6, 3.5, 0.7, -1);
      }
      if (Math.random() < dt * 6) burst(level.dimoni.x + rand(-1, 1), 5 + rand(0, 3), level.dimoni.z + rand(-1, 1), 0x3a3a40, 1, 0.4, 1.4, 1.6, -0.3);
      if (Math.random() < dt * 2.2) {
        const fx = level.dimoni.x + rand(-8, 8), fz = level.dimoni.z + rand(-6, 2);
        fireworks.push({ x: fx, y: 0, z: fz, t: 0, color: pickOne([0xff4a3d, 0xffb020, 0x5eea8c, 0x1fc9b7, 0xe5487a, 0xffffff]) });
        audio.firework({ x: fx, z: fz });
      }
    } else if (!dimoniBoss.active) {
      level.dimoni.glow.intensity = skySys.getMode() === 'night' ? 2 : 0;
      // Rebuilt for next year (instantly; it's a game).
      level.dimoni.figure.position.y = 1.3; level.dimoni.figure.rotation.z = 0; level.dimoni.figure.rotation.y = 0;
    }
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const f = fireworks[i];
      f.t += dt;
      if (f.t > 0.6) {
        burst(f.x, 14 + rand(-2, 4), f.z, f.color, 40, 6, 2, 1.4, 2);
        fireworks.splice(i, 1);
      } else if (Math.random() < 0.6) burst(f.x, f.t * 22, f.z, 0xffe3a0, 1, 0.2, 0, 0.3, 0);
    }
    // Combo window.
    if (combo) {
      combo.t -= dt;
      if (combo.t <= 0) {
        const total = combo.pts * combo.links.length;
        if (combo.links.length > 1) { hud.shout(`COMBO ${total}`, 'loud'); bestCombo = Math.max(bestCombo, total); }
        bones += Math.round(total / 10);
        combo = null;
      }
    }
    hud.combo(combo && combo.links.length > 1 ? `${combo.links.join(' + ')}   ${combo.pts}   x${combo.links.length}` : null, combo ? combo.t / 4 : 0);

    // Stops and prompts.
    let found: Level['stops'][number] | null = null;
    for (const s of level.stops) if (Math.hypot(dog.x - s.x, dog.z - s.z) < s.r) found = s;
    nearStop = found;
    if (found?.id !== 'metro') metroMenu = false;
    const prompts: { key: string; label: string }[] = [];
    let banner: string | null = null;
    if (panels.coriolisFocus) { banner = 'Coriolis LED wall: arrows, Enter, [M] menu, [X] step back'; }
    else if (panels.catFocus) { banner = 'Eat Prey Nap: click/tap screen to pounce, [P] palette, [S] size, [X] step back'; }
    else if (panels.podOpen) { banner = podLabels.banner; }
    else if (nearCoriolis()) { prompts.push({ key: 'X', label: 'Play the LED wall' }); }
    else if (nearCatBooth()) { prompts.push({ key: 'X', label: 'Play Eat Prey Nap' }); }
    else if (nearPodBooth()) { prompts.push({ key: 'X', label: podLabels.prompt }); }
    else if (nearStemma()) { prompts.push({ key: 'X', label: panels.stemmaOpen ? 'Close the mixer' : 'Pick the music' }); }
    else if (nearHome()) { prompts.push({ key: 'X', label: 'Go home' }); }
    if (found && !panels.coriolisFocus && !panels.catFocus && !panels.podOpen) {
      if (found.id === 'metro' && metroMenu) {
        prompts.push({ key: 'Enter', label: 'Metro to 2D street' });
        level.metroOrder.forEach((id, i) => {
          if (id !== found!.station) prompts.push({ key: String(i + 1), label: `Metro to ${level.metros[id].label}` });
        });
      } else {
        prompts.push({ key: 'Enter', label: found.id === 'station' ? 'Ride train to 2D street' : found.id === 'metro' ? 'Take the metro' : found.id === 'leash-party' ? 'Read about Leash Fiesta' : `Visit ${found.label}` });
      }
      banner = banner ?? `${found.label} · ${found.kind}`;
    }
    if (slingshot.charging) prompts.push({ key: 'Space', label: 'Release to fling' });
    else if (slingshot.ready) prompts.push({ key: 'Space', label: 'Hold to slingshot' });
    else if (!panels.coriolisFocus && !panels.catFocus && !panels.podOpen && level.mounds.some(canDig)) prompts.push({ key: 'Space', label: 'Dig' });
    if (!dog.carrying && ((!ball.held && Math.hypot(ball.x - dog.x, ball.z - dog.z) < 0.9) || (!questBall.done && Math.hypot(questBall.x - dog.x, questBall.z - dog.z) < 0.9))) prompts.push({ key: 'G', label: 'Pick up' });
    { const pl = plaza.prompt(); if (pl) prompts.push({ key: 'G', label: pl }); }
    { const bp = plaza.barkPrompt(); if (bp) prompts.push({ key: 'E', label: bp }); }
    { const hl = hillL.live?.prompt(); if (hl) prompts.push(hl); }
    { const ml = marinaL.live?.prompt(); if (ml) prompts.push(ml); }
    { const gp = gorgL.live?.prompt(); if (gp) prompts.push({ key: 'G', label: gp }); }
    { const gbp = gorgL.live?.barkPrompt(); if (gbp) prompts.push({ key: 'E', label: gbp }); }
    { const rp = rondaL.live?.prompt(); if (rp) prompts.push({ key: 'G', label: rp }); }
    { const rbp = rondaL.live?.barkPrompt(); if (rbp) prompts.push({ key: 'E', label: rbp }); }
    { const fp = fabricaL.live?.prompt(); if (fp) prompts.push({ key: 'G', label: fp }); }
    { const fbp = fabricaL.live?.barkPrompt(); if (fbp) prompts.push({ key: 'E', label: fbp }); }
    { const sp = santpauL.live?.prompt(); if (sp) prompts.push({ key: 'G', label: sp }); }
    { const sbp = santpauL.live?.barkPrompt(); if (sbp) prompts.push({ key: 'E', label: sbp }); }
    { const fgp = furgoneta.barkPrompt(dog.x, dog.z); if (fgp) prompts.push({ key: 'E', label: fgp }); }
    { const pp = pepVenturaL.live?.prompt(); if (pp) prompts.push({ key: 'G', label: pp }); }
    { const mp = montgatL.live?.prompt(); if (mp) prompts.push({ key: 'G', label: mp }); }
    { const fcp = farCoastL.live?.prompt(); if (fcp) prompts.push({ key: 'G', label: fcp }); }
    { const fcb = farCoastL.live?.barkPrompt(); if (fcb) prompts.push({ key: 'E', label: fcb }); }
    if (montgatL.live?.digPrompt() || farCoastL.live?.digPrompt()) prompts.push({ key: 'Space', label: 'Dig' });
    if (dog.carrying) prompts.push({ key: 'G', label: 'Drop' });
    else { const twp = tow.prompt(dog.x, dog.z); if (twp) prompts.push({ key: 'G', label: twp }); }
    { const dp = dimoniBoss.prompt(); if (dp) prompts.push(dp); }
    { const tp = tabalers.prompt(); if (tp) prompts.push(tp); }
    if (chaseReady() && chaseNear('gulls')) prompts.push({ key: 'E', label: 'Raid the fish bucket' });
    if (canCounterBark()) prompts.push({ key: 'E', label: 'Counter-bark!' });
    if (chaseReady() && chaseNear('neteja')) prompts.push({ key: 'E', label: 'Bark at La Neteja' });
    if (chaseReady() && chaseNear('correfoc')) prompts.push({ key: 'E', label: 'Bark at the devils' });
    // Active delivery target whenever Millie is carrying a quest item.
    const deliveryTarget = (): null | { x: number; z: number; text: string } => {
      switch (dog.carrying) {
        case 'questBall': return { x: Q.kid.x, z: Q.kid.z - 1, text: 'Take the ball back to the kid on the balcony' };
        case 'paper': return { x: PLAZA.grandpa.x, z: PLAZA.grandpa.z, text: 'Take the newspaper to the grandpa on the bench' };
        case 'buoy': return { x: MARINA.sailor.x, z: MARINA.sailor.z, text: 'Take the lifebuoy to the sailor on the east pontoon' };
        case 'gorgBag': return { x: GORG.shopper.x, z: GORG.shopper.z, text: 'Take the treat bag back to the shopper outside Galeria' };
        case 'rondaDeck': return { x: RONDA.skater.x, z: RONDA.skater.z, text: 'Take the skateboard back to the skater at the ramp' };
        case 'fabricaBread': return { x: FABRICA.baker.x, z: FABRICA.baker.z, text: 'Take the bread bag back to the Forn' };
        case 'santpauSheet': return { x: SANTPAU.neighbor.x, z: SANTPAU.neighbor.z, text: 'Take the bedsheet back to the neighbor on Carrer de Sant Pau' };
        case 'pvToy': return { x: PV_QUESTS.kid.x, z: PV_QUESTS.kid.z, text: 'Take the toy back to the kid at the playground' };
        case 'pvCard': return { x: PV_QUESTS.commuter.x, z: PV_QUESTS.commuter.z, text: 'Take the card to the commuter at the metro stairs' };
        case 'mgFlipflop': return { x: MONTGAT_QUESTS.sunbather.x, z: MONTGAT_QUESTS.sunbather.z, text: 'Take the flip-flop back to the sunbather' };
        case 'fcCap': return { x: FAR_QUESTS.rower.x, z: FAR_QUESTS.rower.z, text: 'Take the cap back to the rower on the jetty' };
        default: return null;
      }
    };
    const delivery = deliveryTarget();
    if (delivery) {
      const dy = level.floor(delivery.x, delivery.z, 12);
      telegraphs.beacon(delivery.x, dy + 0.04, delivery.z, 1.35, time, 0xffc93c);
    }
    if (chase) banner = chase.kind === 'neteja' ? 'La Neteja is coming. Get clear!' : chase.kind === 'gulls' ? 'Gavines! Dodge the dive rings or bark [E] as they swoop!' : 'Correfoc! Run for the underpass!';
    else if (dimoniBoss.active) banner = 'El Dimoni Gegant: soak in the waves, then bark [E] near the bonfire!';
    else { const tb = marinaL.live?.banner() ?? hillL.live?.banner() ?? gorgL.live?.banner() ?? rondaL.live?.banner() ?? fabricaL.live?.banner() ?? santpauL.live?.banner(); if (tb) banner = tb; }
    if (delivery && !banner) banner = delivery.text;
    if (inTunnel && !banner) banner = pass.id === 'mar' ? 'Carrer del Mar ↔ the beach' : pass.id === 'road' ? 'The avenue ↔ the beach' : 'La Rambla ↔ the beach';
    if (offLeash && !banner) banner = 'Off the leash. Run!';
    hud.banner(banner, 'prompt');
    hud.prompts(prompts);
    hud.setVitals({ phones: human.phones, bones, pee, marked: Math.min(5, marked), streak, zoomies: dog.zoom, zoomMode: offLeash ? 'free' : 'normal', time });
    hud.update(rawDt);
    // Minimap (every other frame when small; it's a cheap 2D blit either way).
    mapFrame++;
    if (minimap.enlarged || mapFrame % 2 === 0) {
      const marks: MapMarker[] = level.stops.filter((s) => s.id !== 'station' && !level.arcade.games.has(s.id)).map((s) => ({ x: s.x, z: s.z - 4, color: s.color, label: s.label, short: s.id === 'how' ? 'How I build' : undefined, kind: 'stop' as const }));
      marks.push(
        ...placeMarks,
        { x: level.arcade.x, z: level.arcade.z, color: '#c9553f', label: 'Arcade', kind: 'stop' },
        { x: HILL.home.x, z: HILL.home.z, color: '#8bcb3c', label: 'Home', kind: 'stop' },
        { x: tabalers.state.x, z: tabalers.state.z, color: '#e5487a', label: 'Tabalers', kind: 'threat' },
      );
      if (!quest.ball) marks.push({ x: Q.kid.x, z: Q.kid.z - 1, color: '#ffc93c', label: 'Lost ball', kind: 'quest' });
      if (!quest.tofu) marks.push({ x: tofu.x, z: tofu.z, color: '#ffc93c', label: 'Tofu', kind: 'quest' });
      if (!quest.crate) marks.push({ x: Q.grocer.x, z: Q.grocer.z, color: '#ffc93c', label: 'Fruiteria', kind: 'quest' });
      if (!quest.bakery) marks.push({ x: Q.baker.x, z: Q.baker.z, color: '#ffc93c', label: 'Bakery', kind: 'quest' });
      if (!quest.selfie) marks.push({ x: Q.mural.x, z: Q.mural.z, color: '#ffc93c', label: 'Mural', kind: 'quest' });
      { const pq = plaza.quests();
        if (!pq.paper) { const p = dog.carrying === 'paper' ? PLAZA.grandpa : PLAZA.paper; marks.push({ x: p.x, z: p.z, color: '#ffc93c', label: 'Newspaper', kind: 'quest' }); }
        if (!pq.terrace) marks.push({ x: (PLAZA.terrace.x0 + PLAZA.terrace.x1) / 2, z: (PLAZA.terrace.z0 + PLAZA.terrace.z1) / 2, color: '#ffc93c', label: 'Terrace', kind: 'quest' });
        if (!pq.fetch) marks.push({ x: PLAZA.regular.x, z: PLAZA.regular.z, color: '#ffc93c', label: 'Fetch', kind: 'quest' }); }
      { const hq = hillL.live?.quests();
        if (!(hq ? hq.bell : doneKeys.has('hill:bell'))) marks.push({ x: HILL.portal.x, z: HILL.portal.z, color: '#ffc93c', label: 'Church bell', kind: 'quest' });
        if (!(hq ? hq.mirador : doneKeys.has('hill:mirador'))) marks.push({ x: miradorPos.x, z: miradorPos.z, color: '#ffc93c', label: 'Mirador', kind: 'quest' });
        if (!(hq ? hq.home : doneKeys.has('hill:home'))) marks.push({ x: HILL.home.x, z: HILL.home.z, color: '#ffc93c', label: 'Home', kind: 'quest' }); }
      { const mq = marinaL.live?.quests();
        if (!(mq ? mq.buoy : doneKeys.has('marina:buoy'))) { const p = dog.carrying === 'buoy' ? MARINA.sailor : MARINA.buoyPos; marks.push({ x: p.x, z: p.z, color: '#ffc93c', label: 'Lifebuoy', kind: 'quest' }); }
        if (!(mq ? mq.gulls : doneKeys.has('marina:gulls'))) marks.push({ x: MARINA.cratePos.x, z: MARINA.cratePos.z, color: '#ffc93c', label: 'Crate gulls', kind: 'quest' });
        if (!(mq ? mq.playmate : doneKeys.has('marina:playmate'))) marks.push({ x: harborTagPos.x, z: harborTagPos.z, color: '#ffc93c', label: 'Harbor tag', kind: 'quest' }); }
      { const gq = gorgL.live?.quests();
        if (!(gq ? gq.bag : doneKeys.has('gorg:bag'))) { const p = dog.carrying === 'gorgBag' ? GORG.shopper : GORG.bagPos; marks.push({ x: p.x, z: p.z, color: '#ffc93c', label: 'Bag', kind: 'quest' }); }
        if (!(gq ? gq.hoop : doneKeys.has('gorg:hoop'))) marks.push({ x: GORG.ballPos.x, z: GORG.ballPos.z, color: '#ffc93c', label: 'Streetball', kind: 'quest' });
        if (!(gq ? gq.tram : doneKeys.has('gorg:tram'))) marks.push({ x: GORG.commuter.x, z: GORG.commuter.z, color: '#ffc93c', label: 'Tramvia', kind: 'quest' }); }
      { const rq = rondaL.live?.quests();
        if (!(rq ? rq.deck : doneKeys.has('ronda:deck'))) { const p = dog.carrying === 'rondaDeck' ? RONDA.skater : RONDA.deckPos; marks.push({ x: p.x, z: p.z, color: '#ffc93c', label: 'Skateboard', kind: 'quest' }); }
        if (!(rq ? rq.bridge : doneKeys.has('ronda:bridge'))) marks.push({ x: RONDA.timid.x, z: RONDA.timid.z, color: '#ffc93c', label: 'Crossing', kind: 'quest' });
        if (!(rq ? rq.fetch : doneKeys.has('ronda:fetch'))) marks.push({ x: RONDA.ballPos.x, z: RONDA.ballPos.z, color: '#ffc93c', label: 'Park fetch', kind: 'quest' }); }
      { const fq = fabricaL.live?.quests();
        if (!(fq ? fq.bread : doneKeys.has('fabrica:bread'))) { const p = dog.carrying === 'fabricaBread' ? FABRICA.baker : FABRICA.breadPos; marks.push({ x: p.x, z: p.z, color: '#ffc93c', label: 'Bread bag', kind: 'quest' }); }
        if (!(fq ? fq.ball : doneKeys.has('fabrica:ball'))) marks.push({ x: FABRICA.ballPos.x, z: FABRICA.ballPos.z, color: '#ffc93c', label: 'Kid\'s ball', kind: 'quest' });
        if (!(fq ? fq.shutter : doneKeys.has('fabrica:shutter'))) marks.push({ x: FABRICA.shop.x, z: FABRICA.shop.z - 2, color: '#ffc93c', label: 'Ferreteria', kind: 'quest' }); }
      { const sq = santpauL.live?.quests();
        if (!(sq ? sq.sheet : doneKeys.has('santpau:sheet'))) { const p = dog.carrying === 'santpauSheet' ? SANTPAU.neighbor : SANTPAU.sheetPos; marks.push({ x: p.x, z: p.z, color: '#ffc93c', label: 'Bedsheet', kind: 'quest' }); }
        if (!(sq ? sq.music : doneKeys.has('santpau:music'))) marks.push({ x: SANTPAU.musician.x, z: SANTPAU.musician.z, color: '#ffc93c', label: 'Accordion', kind: 'quest' });
        if (!(sq ? sq.esmolet : doneKeys.has('santpau:esmolet'))) marks.push({ x: SANTPAU.esmolet.x, z: SANTPAU.esmolet.z, color: '#ffc93c', label: 'Esmolet', kind: 'quest' }); }
      { const pq = pepVenturaL.live?.quests();
        if (!(pq ? pq.toy : doneKeys.has('pv:toy'))) { const p = dog.carrying === 'pvToy' ? PV_QUESTS.kid : PV_QUESTS.toy; marks.push({ x: p.x, z: p.z, color: '#ffc93c', label: 'Lost toy', kind: 'quest' }); }
        if (!(pq ? pq.pigeons : doneKeys.has('pv:pigeons'))) marks.push({ x: PV_QUESTS.pigeons.x, z: PV_QUESTS.pigeons.z, color: '#ffc93c', label: 'Pigeon feeder', kind: 'quest' });
        if (!(pq ? pq.card : doneKeys.has('pv:card'))) { const p = dog.carrying === 'pvCard' ? PV_QUESTS.commuter : PV_QUESTS.card; marks.push({ x: p.x, z: p.z, color: '#ffc93c', label: 'Metro card', kind: 'quest' }); } }
      { const mq = montgatL.live?.quests();
        if (!(mq ? mq.moat : doneKeys.has('mg:moat'))) marks.push({ x: MONTGAT_QUESTS.castle.x, z: MONTGAT_QUESTS.castle.z, color: '#ffc93c', label: 'Sandcastle', kind: 'quest' });
        if (!(mq ? mq.flipflop : doneKeys.has('mg:flipflop'))) { const f = dog.carrying === 'mgFlipflop' ? MONTGAT_QUESTS.sunbather : (montgatL.live?.flipflopAt() ?? MONTGAT_QUESTS.sunbather); marks.push({ x: f.x, z: f.z, color: '#ffc93c', label: 'Flip-flop', kind: 'quest' }); }
        if (!(mq ? mq.anglers : doneKeys.has('mg:anglers'))) marks.push({ x: MONTGAT_QUESTS.quiet.x, z: MONTGAT_QUESTS.quiet.z, color: '#ffc93c', label: 'Anglers', kind: 'quest' }); }
      { const fq = farCoastL.live?.quests();
        if (!(fq ? fq.cap : doneKeys.has('fc:cap'))) { const p = dog.carrying === 'fcCap' ? FAR_QUESTS.rower : FAR_QUESTS.cap; marks.push({ x: p.x, z: p.z, color: '#ffc93c', label: 'Rowing cap', kind: 'quest' }); }
        if (!(fq ? fq.dig : doneKeys.has('fc:dig'))) marks.push({ x: FAR_QUESTS.digSpots[1].x, z: FAR_QUESTS.digSpots[1].z, color: '#ffc93c', label: 'Buried ball', kind: 'quest' });
        if (!(fq ? fq.echo : doneKeys.has('fc:echo'))) marks.push({ x: FAR_QUESTS.recordist.x, z: FAR_QUESTS.recordist.z, color: '#ffc93c', label: 'Chimney echoes', kind: 'quest' }); }
      marks.push({ x: plaza.debug.butcher.x, z: plaza.debug.butcher.z, color: '#ff6b5a', label: 'Butcher', kind: 'threat' });
      marks.push({ x: sw.x, z: sw.z, color: '#5ab4ff', label: 'La Neteja', kind: 'threat' });
      marks.push({ x: cf.x, z: level.correfoc.z, color: '#ff8a2a', label: 'Correfoc', kind: 'threat' });
      marks.push({ x: level.dimoni.x, z: level.dimoni.z, color: '#ff4a3d', label: 'Dimoni', kind: 'threat' });
      marks.push({ x: level.fishBucket.x, z: level.fishBucket.z, color: '#ff8a2a', label: 'Fish bucket', kind: 'threat' });
      if (tr.x > -328 && tr.x < 320) marks.push({ x: tr.x, z: tr.z, color: '#e8e4dc', kind: 'train' });
      minimap.draw(dog, human, marks, camMode === 'follow' ? camYaw : 0);
    }

    // ---- Visuals ----
    const dg = dogFloor(dog.x, dog.z, dog.y);
    dogShadow.visible = !dogSwimming;
    dogShadow.position.set(dog.x, dg + 0.03, dog.z);
    dogShadow.scale.setScalar(0.9 * clamp(1 - (dog.y - dg) * 0.3, 0.5, 1));
    humanM.group.position.set(human.x, human.y, human.z);
    humanM.group.rotation.y = -human.heading;
    const hsp = Math.hypot(human.vx, human.vz);
    if (human.state !== 'stumble') human.fall = false;
    const pose: Pose = human.state === 'whirl' ? 'whirl'
      : humanSwimming ? 'swim'
      : human.state === 'stumble' ? (human.fall ? 'fall' : 'stumble')
      : human.state === 'haul' ? 'yank'
      : human.state === 'bench' || (human.state === 'sit' && human.seated) ? 'sit'
      : human.state === 'selfie' && human.stateT > 0 ? 'selfie'
      : human.state === 'phone' && human.stateT > 0 ? 'phone' : 'walk';
    // How hard Millie is towing them, toward where they're heading (not when they're the ones hauling).
    const towing = human.state === 'haul' ? 0 : clamp((lastTension - 2) / 14, 0, 1) * clamp(Math.cos(Math.atan2(dog.z - human.z, dog.x - human.x) - human.heading) + 0.3, 0, 1);
    humanPull += (towing - humanPull) * Math.min(1, dt * 6);
    // Whoever walks into the pair goes round them.
    stepAside([{ x: dog.x, z: dog.z, y: dog.y, r: DOG_R }, { x: human.x, z: human.z, y: human.y, r: 0.24 }], notThem);
    setAttention(dog.x, dog.z); // people nearby glance at Millie
    updatePersonShadows(dog.x, dog.z); // only people near Millie draw shadows (personShadows.ts)
    personBlobs.update(); // and the rest get one instanced blob each
    // Things too small on screen to see skip their draw call (detailCull.ts); a few frames apart is plenty.
    humanM.animate(time, { speed: hsp, pose, pull: humanPull, scared: !!chase, fallT: FALL_TIME - human.stumbleT });
    humanShadow.visible = !humanSwimming;
    humanShadow.position.set(human.x, human.y + 0.03, human.z);
    const showDizzy = human.state === 'stumble' && human.stumbleT > 0;
    dizzyStars.visible = showDizzy;
    if (showDizzy) {
      // Round the head, wherever it is.
      humanM.head.getWorldPosition(tmpV);
      dizzyStars.position.set(tmpV.x, tmpV.y + 0.3 + Math.sin(time * 9) * 0.04, tmpV.z);
      dizzyStars.rotation.y = time * 6.5;
    }

    // Rope mesh: hand to collar with a sag that disappears as it goes taut.
    dogM.collarAnchor.getWorldPosition(collarPos);
    tow.update(dog, collarPos, time, dt);
    rope.visible = !offLeash && dogM.group.visible && humanM.group.visible;
    if (rope.visible) {
      humanM.palms[0].getWorldPosition(handPos);
      const N = leash.N;
      const slack = clamp(1 - leash.stretch, 0, 1);
      // Ease the sag in and out rather than popping it over the last 5% of stretch.
      ropeTautVis += (leash.taut - ropeTautVis) * Math.min(1, dt * 8);
      const strain = clamp(ropeTautVis * 0.75 + (whirl ? 0.4 : 0), 0, 1);
      ropeMat.color.lerpColors(ropeBaseCol, ropeTautCol, strain);
      ropeMat.emissiveIntensity = strain * (whirl ? 0.45 : 0.16);
      // The physics rope starts at Millie's center; easeKinks() pulls it out to the collar.
      const whipAge = yank ? yank.t : -1;
      // Slack that reaches the ground lies in a round loop, on whichever side has room for it, in
      // place of the crumpled shape the physics gives it; never when the rope goes round something.
      const chX = handPos.x - collarPos.x, chZ = handPos.z - collarPos.z, chord = Math.hypot(chX, chZ) || 1;
      const ux = chX / chord, uz = chZ / chord;
      let want = leash.contacts || whirl || yank || dogSwimming || humanSwimming || !dog.onGround || chord < 0.5 ? 0
        : loopRadius(leash.rest - Math.hypot(chord, handPos.y - collarPos.y));
      if (want < 0.09 || leash.goesRound(ropeObs, 0.45)) want = 0;
      else {
        const room = (side: number) => {
          loopSpot.x = collarPos.x + chX * 0.5 - uz * want * side; loopSpot.z = collarPos.z + chZ * 0.5 + ux * want * side;
          const mx = loopSpot.x, mz = loopSpot.z, fy = level.floor(mx, mz, Math.min(dog.y, human.y) + 0.3);
          if (Math.abs(fy - dog.y) > 0.08 || Math.abs(human.y - dog.y) > 0.08) return false;
          collide(loopSpot, want + 0.3, fy);
          return Math.hypot(loopSpot.x - mx, loopSpot.z - mz) < 1e-4;
        };
        // Changing sides only once the old loop is gone.
        if (!room(loopSide)) { if (loopR < 0.03 && room(-loopSide)) loopSide = -loopSide; else want = 0; }
      }
      loopR += (want - loopR) * Math.min(1, dt * (want < loopR ? 9 : 2.2));
      loopR = Math.min(loopR, loopRadius(leash.rest - chord + 0.25));
      const lay = Math.min(1, loopR / 0.12), lie = lay * lay * (3 - 2 * lay);
      easeKinks(leash.pts, ropeEased, N, collarPos, handPos, ropeObs);
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1);
        const px = ropeEased[i * 3], pz = ropeEased[i * 3 + 2];
        const lp = slackLoop(t, loopR, chord, loopAt);
        const toX = i === 0 ? collarPos.x : i === N - 1 ? handPos.x
          : lerp(px, collarPos.x + chX * t + ux * lp.along - uz * loopSide * lp.side, lie);
        const toZ = i === 0 ? collarPos.z : i === N - 1 ? handPos.z
          : lerp(pz, collarPos.z + chZ * t + uz * lp.along + ux * loopSide * lp.side, lie);
        const end = i === 0 || i === N - 1;
        slideTo(ropeCtl, i * 3, end ? toX : px, end ? toZ : pz, toX, toZ, end ? NO_POLES : ropeObs);
        const x = ropeCtl[i * 3], z = ropeCtl[i * 3 + 2];
        const baseY = lerp(collarPos.y, handPos.y, t);
        let sag = Math.sin(Math.PI * t) * (0.15 + slack * leash.rest * 0.32) * (1 - ropeTautVis);
        // A yank sends a whip down the rope, from the hand to the collar.
        if (whipAge >= 0) sag += 0.12 * Math.sin(Math.PI * t) * Math.sin(20 * whipAge - 9 * (1 - t)) * Math.exp(-6 * whipAge);
        const fy = ropeGround(x, z, t) + 0.02;
        // Down on the ground in the loop, and over itself where it crosses.
        const hang = Math.max(fy, baseY - sag);
        ropeCtl[i * 3 + 1] = lerp(hang, lerp(t < 0.5 ? collarPos.y : handPos.y, fy + 0.04 * lp.turn, lp.low), lie);
      }
      sampleCatmullRom(ropeCtl, N, ropeCenter, ropeRings);
      layRound(ropeCenter, ropeRings, ropeObs);
      for (let i = 0; i < ropeRings; i++) ropeTops[i] = ropeGround(ropeCenter[i * 3], ropeCenter[i * 3 + 2], i / (ropeRings - 1));
      layOver(ropeCenter, ropeRings, ropeTops);
      writeTube(ropeCenter, ropeRings, 0.018, ropePosAttr.array as Float32Array, ropeNorAttr.array as Float32Array);
      ropePosAttr.needsUpdate = true;
      ropeNorAttr.needsUpdate = true;
      const shAlpha = clamp((ropeTautVis - 0.15) / 0.55, 0, 1) * 0.34;
      ropeShadow.visible = shAlpha > 0.01;
      if (ropeShadow.visible) {
        ropeShadowMat.opacity = shAlpha;
        writeRopeShadow(ropeCenter, ropeTops, ropeRings, 0.036, ropeShadowPos.array as Float32Array);
        ropeShadowPos.needsUpdate = true;
      }
    } else {
      ropeShadow.visible = false;
    }

    // Stemma window bars, exterior speaker cones, and panel.
    level.stemmaBars.forEach((b, i) => {
      const lv = audio.level(STEM_GROUPS[i]);
      b.scale.y = lerp(b.scale.y, 0.15 + lv * 2.4 + stemmaBarkPulse * 0.35, Math.min(1, dt * 14));
      b.position.y = RAMBLA_Y + 0.25 + b.scale.y * 0.5;
    });
    const bassPump = Math.max(audio.level('drums') * 0.08, stemmaBarkPulse * 0.07);
    level.stemmaCones.forEach((c) => { c.position.z = (level.stemma.z - 0.49) + bassPump; });
    panels.drawLanes();

    // Night lights near the camera.
    lightPoolT -= dt;
    if (lightPoolT <= 0) {
      lightPoolT = 0.4;
      const mode = skySys.getMode();
      const lit = SKY[mode].lampsOn;
      for (let i = 0; i < lampSorted.length; i++) lampSorted[i].d = lampSorted[i].p.distanceToSquared(viewFocus);
      lampSorted.sort((a, b) => a.d - b.d);
      lampPool.forEach((l, i) => {
        const s = lampSorted[i];
        l.intensity = lit && s ? (mode === 'night' ? 46 : mode === 'sunset' ? 26 : 22) : 0;
        if (s) l.position.set(s.p.x, s.p.y - 0.4, s.p.z);
      });
    }

    // Rain follows the camera.
    skySys.updateRain(dt, viewFocus);
    // The sea and surf clock (waterShaders.ts), the wind in the trees (foliage.ts), distant sailboats, and lamp halos.
    const skyModeNow = skySys.getMode();
    beachers.visible = skyModeNow === 'day' || skyModeNow === 'sunset';
    umbrellas.update(dt, time, skySys.raining());
    audio.rain(skySys.raining(), inTunnel);
    waterUniforms.uSeaTime.value = time;
    foliageUniforms.uFolTime.value = time;
    // The lifeguards' flags: green, or red when the storm is in.
    CHURCH_GLASS.emissiveIntensity = skyModeNow === 'night' ? 1.4 : skyModeNow === 'day' ? 0 : 0.5;
    VEHICLE_GLASS.emissiveIntensity = skyModeNow === 'night' ? 0.85 : skyModeNow === 'rain' ? 0.35 : skyModeNow === 'sunset' ? 0.3 : 0;
    SAFETY_FLAG_MAT.color.setHex(skyModeNow === 'rain' ? 0xd62429 : 0x38b85a);
    prints.update(time, skyModeNow === 'rain');
    prints.dog(dog.x, level.floor(dog.x, dog.z, dog.y + 0.3) + 0.012, dog.z, dog.heading,
      dog.onGround && !dogSwimming && level.surface(dog.x, dog.z, dog.y) === 'sand');
    prints.human(human.x, level.floor(human.x, human.z, human.y + 0.3) + 0.012, human.z, human.heading,
      !humanSwimming && !human.seated && level.surface(human.x, human.z, human.y) === 'sand');
    level.updateSailboats(time);
    level.arcade.update(time);
    arcadeLife.update(time, dog);
    boothLife.update(time, dog, { music: audio.level('drums') + audio.level('other') > 0.02, podcast: podcast.status === 'playing' });
    level.lampHalos.visible = SKY[skyModeNow].lampsOn;
    (level.lampHalos.material as THREE.PointsMaterial).opacity = skyModeNow === 'night' ? 0.62 : skyModeNow === 'sunset' ? 0.42 : 0.34;

    // ---- Camera ----
    updateCamera(rawDt, inTunnel);
    camera.getWorldDirection(listenDir);
    audio.setListener(camera.position.x, camera.position.z, listenDir.x, listenDir.z);

    // Speech bubbles follow heads.
    const proj = (x: number, y: number, z: number) => {
      tmpV.set(x, y, z).project(camera);
      const w = host.clientWidth, h = host.clientHeight;
      return { x: (tmpV.x * 0.5 + 0.5) * w, y: (-tmpV.y * 0.5 + 0.5) * h, vis: tmpV.z < 1 && tmpV.z > -1 };
    };
    if (hud.hasAnyBubble()) {
      const place = (id: string, x: number, y: number, z: number) => {
        if (!hud.hasBubble(id)) return;
        // Whoever the bubble belongs to moves their mouth.
        if (id !== 'dog' && !id.includes('tofu')) for (const q of PEOPLE) {
          const e = q.head.matrixWorld.elements;
          if (Math.abs(e[12] - x) < 0.6 && Math.abs(e[14] - z) < 0.6 && Math.abs(e[13] - y) < 0.9 && q.group.visible) { q.talk(0.15); break; }
        }
        const p = proj(x, y, z);
        hud.placeBubble(id, p.x, p.y, p.vis);
      };
      place('human', human.x, human.y + (humanSwimming ? 1.15 : 2.1), human.z);
      place('dog', dog.x, dog.y + 1.1, dog.z);
      place('kid', Q.kid.x, Q.kid.y + 1.4, Q.kid.z);
      place('tofu', tofu.x, GROUND_Y + 0.7, tofu.z);
      arcadeTofu.bubble(bubbleV);
      place('booth-tofu', bubbleV.x, bubbleV.y, bubbleV.z);
      for (const dv of devils) place(dv.id, dv.x, GROUND_Y + 2.3, dv.z);
      for (const bd of beachDevils) place(bd.id, bd.x, level.floor(bd.x, bd.z, 0) + 2.3, bd.z);
      place('grocer', Q.grocer.x, RAMBLA_Y + 2.1, Q.grocer.z);
      place('baker', Q.baker.x, RAMBLA_Y + 2.1, Q.baker.z);
      place('sweeper', sw.x, RAMBLA_Y + 2.8, sw.z);
      place('dimoni', level.dimoni.x, level.floor(level.dimoni.x, level.dimoni.z, 0) + 4.8, level.dimoni.z);
      place('tabalers', tabalers.state.x, GROUND_Y + 2.2, tabalers.state.z);
      { const fp = furgoneta.bubblePos(); place('furgoneta', fp.x, fp.y, fp.z); }
      for (const w of walkers) place(w.id, w.x, w.m.group.position.y + 2.1, w.z);
      for (const r of riders) place(`r${r.x | 0}`, r.x, 2.3, r.z);
      for (const b of life.bubbles()) place(b.id, b.x, b.y, b.z);
      for (const b of plaza.bubbles()) place(b.id, b.x, b.y, b.z);
      if (hillL.live) for (const b of hillL.live.bubbles()) place(b.id, b.x, b.y, b.z);
      if (marinaL.live) for (const b of marinaL.live.bubbles()) place(b.id, b.x + MARINA_DX, b.y, b.z);
      if (gorgL.live) for (const b of gorgL.live.bubbles()) place(b.id, b.x + GORG_DX, b.y, b.z);
      if (rondaL.live) for (const b of rondaL.live.bubbles()) place(b.id, b.x + RONDA_DX, b.y, b.z + RONDA_DZ);
      if (fabricaL.live) for (const b of fabricaL.live.bubbles()) place(b.id, b.x, b.y, b.z);
      if (santpauL.live) for (const b of santpauL.live.bubbles()) place(b.id, b.x, b.y, b.z);
      if (pepVenturaL.live) for (const b of pepVenturaL.live.bubbles()) place(b.id, b.x, b.y, b.z);
      if (montgatL.live) for (const b of montgatL.live.bubbles()) place(b.id, b.x, b.y, b.z);
      if (farCoastL.live) for (const b of farCoastL.live.bubbles()) place(b.id, b.x, b.y, b.z);
    }

    if (delivery) {
      const meters = Math.hypot(delivery.x - dog.x, delivery.z - dog.z);
      const wy = level.floor(delivery.x, delivery.z, 12) + 2.25;
      const w = host.clientWidth || 1, h = host.clientHeight || 1;
      // Camera view space first, so a target behind the camera still gets the right direction.
      tmpV.set(delivery.x, wy, delivery.z).applyMatrix4(camera.matrixWorldInverse);
      const inFront = tmpV.z < -0.2, dirX = tmpV.x, dirY = -tmpV.y;
      const p = inFront ? proj(delivery.x, wy, delivery.z) : { x: 0, y: 0 };
      if (time > hudBoxesAt) { hudBoxesAt = time + 0.25; hudBoxes = measureHud(); }
      hud.setWaypoint({ ...placeWaypoint({ inFront, x: p.x, y: p.y, dirX, dirY }, w, h, hudBoxes), meters });
    } else {
      hud.setWaypoint(null);
    }

    skySys.followTarget(viewFocus);
  };

  let followYaw = -Math.PI / 2;
  // Smoothed camera distances: walls that come between the camera and Millie turn see-through,
  // so the camera can ease in and out instead of snapping (camera.ts easeBoom).
  let followBack = 6.5, streetBack = 8.8, streetLift = 0;
  // The house front the street camera is behind, if any, and how far it is cut away (fade.ts).
  let cutZ = 0, cutAmount = 0, steadyWalk = 0;

  const frameBooth = (sx: number, sy: number, sz: number, spanW: number, minBack = 5.8) => {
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
    camWantPos.set(sx, Math.max(GROUND_Y + 1.25, sy + (compact ? 0.3 : 0)), sz + back);
    camWantLook.copy(wallTarget.set(sx, sy - lookDrop, sz));
    camYaw = 0;
    return 5;
  };

  const updateCamera = (dt: number, inTunnel: boolean) => {
    camTargetV.set(dog.x, dog.y, dog.z);
    let rate = 4, cutWant = 0;
    if (panels.coriolisFocus) {
      rate = frameBooth(level.coriolis.x, level.coriolis.y, level.coriolis.z, 4.7, 6.4);
    } else if (panels.catFocus) {
      rate = frameBooth(level.catScreen.x, level.catScreen.y, level.catScreen.z, 4.4, 5.4);
    } else if (panels.podOpen) {
      // The screen hangs 2.6 m inside the studio: stand far enough back that the near-camera
      // dither (fade.ts) leaves the facade and window frame whole.
      rate = frameBooth(level.dopepod.screenX, level.dopepod.screenY, level.dopepod.screenZ, 5.0, 8.8);
    } else if (panels.stemmaOpen) {
      rate = frameBooth(level.stemma.x - 1.2, GROUND_Y + 1.5, level.stemma.z - 1.5, 4.6, 5.8);
    } else if (camMode === 'follow') {
      if (!metroMenu) {
        if (held.has('BracketLeft') || held.has('KeyJ')) orbitBy(-dt * 2.1);
        if (held.has('BracketRight') || held.has('KeyL')) orbitBy(dt * 2.1);
        if (held.has('KeyI')) orbitBy(0, dt * 1.4);
        if (held.has('KeyK')) orbitBy(0, -dt * 1.4);
      }
      const movingSteadily = sp2() > 0.45 && !whirl && slingshot.flightT <= 0 && Math.abs(dogTurn) < 0.35;
      steadyWalk = movingSteadily ? Math.min(3, steadyWalk + dt) : Math.max(0, steadyWalk - dt * 3);
      if (camRecenter) {
        const k = Math.min(1, dt * 7);
        followYaw = angLerp(followYaw, dog.heading, k);
        camPitch = lerp(camPitch, 1, k);
        const rem = Math.abs(Math.atan2(Math.sin(dog.heading - followYaw), Math.cos(dog.heading - followYaw)));
        if (rem < 0.02 && Math.abs(camPitch - 1) < 0.02) camRecenter = false;
      } else if (camHandsOff > 0) {
        camHandsOff = Math.max(0, camHandsOff - dt);
      } else if (sp2() > 0.4 && !whirl) {
        const diff = Math.atan2(Math.sin(dog.heading - followYaw), Math.cos(dog.heading - followYaw));
        const recRate = followRecenterRate(diff, steadyWalk);
        if (recRate > 0) {
          // Break an exact 180-degree tie consistently so the swing never stalls or chatters.
          const targetH = Math.abs(Math.abs(diff) - Math.PI) < 0.08 ? followYaw + (dogTurn < 0 ? -Math.PI + 0.1 : Math.PI - 0.1) : dog.heading;
          followYaw = angLerp(followYaw, targetH, Math.min(1, dt * recRate));
        }
      }
      camYaw = followYaw + Math.PI / 2;
      const pitch01 = clamp((camPitch - 0.35) / (2.2 - 0.35), 0, 1);
      const back = 6.5 * camZoom * lerp(1.08, 0.72, pitch01);
      // Pull in so walls don't come between the camera and Millie, easing rather than snapping.
      // Down in an underpass the walls that count are its own, not the fences on the ground above.
      const under = dog.y < GROUND_Y - 0.1 ? underpassAt(dog.x, dog.z) ?? (inRoad(dog.x, dog.z, dog.y - GROUND_Y) ? ROAD_PASS : undefined) : undefined;
      let safe = back;
      const steps = 12;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const px = dog.x - Math.cos(followYaw) * back * t, pz = dog.z - Math.sin(followYaw) * back * t;
        if (level.grid.boxesNear(px, pz, 0.3).some((b) => (b.minY === undefined || b.minY < dog.y + 1) && (b.top > dog.y + 3 || (under && b.kind === 'wall')) && px > b.x0 - 0.3 && px < b.x1 + 0.3 && pz > b.z0 - 0.3 && pz < b.z1 + 0.3)) {
          safe = back * Math.max(0.25, (i - 1) / steps);
          break;
        }
      }
      followBack = camSnap ? safe : easeBoom(followBack, safe, dt);
      const bx = dog.x - Math.cos(followYaw) * followBack, bz = dog.z - Math.sin(followYaw) * followBack;
      const camFloor = level.floor(bx, bz, under ? dog.y : dog.y + 12);
      const camHeight = inTunnel ? 1.6 : (1.15 + camPitch * 2.15) * Math.sqrt(camZoom);
      camWantPos.set(bx, Math.max(dog.y + camHeight, camFloor + 1.15), bz);
      // In the road to the beach: between its walls, and under the deck where there is one.
      const down = inRoad(dog.x, dog.z, dog.y - GROUND_Y), along = down ? roadCamera(down) : 0;
      if (along > 0) {
        const at = betweenWalls(bx, bz, down!.s), deck = roadAt(at.x, at.z)?.covered, y = Math.max(dog.y + camHeight, GROUND_Y - roadDrop(at.x, at.z) + 1.4);
        camWantPos.lerp(roadCamV.set(at.x, deck ? Math.min(y, GROUND_Y - 0.85) : y, at.z), along);
      }
      if (under && bz > under.sea0 && bz < under.rambla1) camWantPos.y = Math.min(camWantPos.y, GROUND_Y - 0.65); // below its ceiling
      camWantLook.set(dog.x + Math.cos(followYaw) * lerp(3.4, 2.2, pitch01), dog.y + lerp(1.15, 0.55, pitch01), dog.z + Math.sin(followYaw) * lerp(3.4, 2.2, pitch01));
    } else if (camMode === 'overhead') {
      camYaw = 0;
      camWantPos.set(dog.x, dog.y + 26 * camZoom, dog.z + 8 * camZoom);
      camWantLook.copy(camTargetV);
    } else {
      camYaw = 0;
      // Street camera: behind and above, looking out to sea. It drops into the
      // underpass as Millie walks through, so the tunnel frames the sea.
      const T = inUnderpass(dog.x, dog.z, dog.y);
      // In the road to the beach it keeps between the walls and turns with the bend.
      const down = inRoad(dog.x, dog.z, dog.y - GROUND_Y), along = down ? roadCamera(down) : 0;
      const tunnelT = T ? clamp(1 - Math.abs(dog.z - (T.sea0 + T.rambla1) / 2) / ((T.rambla1 - T.sea0) / 2 + 2.5), 0, 1) : 0;
      // Portrait screens see less sideways, so pull back a little.
      const portrait = clamp(1 / Math.max(0.4, camera.aspect), 1, 1.5);
      // Out in the open by the sea the camera sits lower and looks flatter, so the horizon and
      // the sky are in the picture; in the streets it keeps its higher view down between the walls.
      const seaward = (1 - THREE.MathUtils.smoothstep(dog.z, 4, 16)) * (1 - tunnelT);
      let height = lerp(lerp(5.4, 4.4, seaward) * portrait * camZoom, 2.0, tunnelT);
      let back = lerp(lerp(8.8, 8.4, seaward) * portrait * camZoom, 6.0, tunnelT);
      // Narrow streets: pull in toward Millie and climb so walls never block the view (eased).
      const fullBack = back;
      let lift = 0;
      if (tunnelT < 0.2) {
        for (let k = 0.5; k <= back; k += 0.5) {
          const pz = dog.z + k;
          const wall = level.grid.boxesNear(dog.x, pz, 1).find((b) => b.kind === 'building' && b.top > dog.y + 4 && dog.x > b.x0 - 1 && dog.x < b.x1 + 1 && pz > b.z0 - 0.8 && pz < b.z1 + 0.8);
          if (wall) {
            // Walls in between turn see-through (fade.ts), so only ease in a little.
            const clear = Math.max(5.5, k - 0.8);
            lift = Math.min(1.6, (back - clear) * 0.5);
            back = clear;
            // Behind that wall anyway: cut its front away. Only a wall Millie has her back to, not one
            // beside her, and a new one only once the last is whole again.
            if (wall.z0 > dog.z - 0.2 && dog.x > wall.x0 - 0.3 && dog.x < wall.x1 + 0.3 && dog.z + clear > wall.z0 - 0.6) {
              if (cutAmount < 0.05 || camSnap) cutZ = wall.z0;
              if (Math.abs(cutZ - wall.z0) < 0.5) cutWant = 1;
            }
            break;
          }
        }
      }
      streetBack = camSnap ? back : easeBoom(streetBack, back, dt);
      streetLift = camSnap ? lift : easeBoom(streetLift, lift, dt, true);
      back = Math.min(fullBack, streetBack);
      height += streetLift;
      // In the tunnel, sit a little to the side so the human doesn't fill the frame.
      camWantPos.set(dog.x + tunnelT * 1.1, dog.y + height, dog.z + back);
      camWantLook.set(dog.x, dog.y + lerp(lerp(0.6, 0.8, seaward), 1.1, tunnelT), dog.z - lerp(lerp(3.2, 4.2, seaward), 9, tunnelT));
      if (dog.z < -10 && dog.y > 1.5) camWantPos.y += 1; // on the pier
      if (tunnelT < 0.2) camWantPos.y = Math.max(camWantPos.y, level.floor(camWantPos.x, camWantPos.z, dog.y + 12) + 3.0);
      if (down && along > 0) {
        const back = roadSpot(down.s - 5.8, 0.9), on = roadSpot(down.s + 5, 0.9);
        camYaw = along * (roadSpot(down.s, 0).dir + Math.PI / 2);
        camWantPos.lerp(roadCamV.set(back.x, GROUND_Y - roadDrop(back.x, back.z) + 2.1, back.z), along);
        camWantLook.lerp(roadCamV.set((dog.x + on.x) / 2, dog.y + 0.9, (dog.z + on.z) / 2), along);
      }
      if (camKick > 0) { camWantPos.y += camKick * 4; camWantPos.z += camKick * 5; camKick = Math.max(0, camKick - dt * 1.6); }
    }
    if (camMode !== 'follow') controlYaw = camYaw;
    else controlYaw = nextControlYaw({
      controlYaw, cameraYaw: camYaw, moveHeld, forwardInput, forwardEdge,
      manualOrbit: manualOrbitNow || camRecenter, snap: camSnap, dt,
    });
    forwardEdge = false;
    manualOrbitNow = false;
    cutAmount = camSnap ? cutWant : clamp(cutAmount + (cutWant ? dt : -dt) * 4, 0, 1);
    fadeUniforms.uFadeCut.value.set(cutZ, dog.y, cutAmount);
    const k = camSnap ? 1 : 1 - Math.exp(-dt * rate);
    camSnap = false;
    camPos.lerp(camWantPos, k);
    camLook.lerp(camWantLook, k);
    camera.position.copy(camPos);
    camera.position.x += fStep.shakeX;
    camera.position.y += fStep.shakeY;
    if (shake > 0) {
      shake -= dt;
      camera.position.x += (Math.random() - 0.5) * shake * 0.6;
      camera.position.y += (Math.random() - 0.5) * shake * 0.6;
    }
    camera.lookAt(camLook);
    const scenic = updateCinema(dt);
    camera.updateMatrixWorld();
    fadeUniforms.uFadeA.value.copy(camera.position);
    fadeUniforms.uFadeB.value.set(dog.x, dog.y + 0.5, dog.z);
    // An idle view isn't about Millie: only things brushing the camera turn see-through.
    if (scenic && Math.hypot(camera.position.x - dog.x, camera.position.z - dog.z) > 6) camera.getWorldDirection(fadeUniforms.uFadeB.value).add(camera.position);
    fadeUniforms.uFadeC.value.set(human.x, human.y, human.z);
    sightline.step(dt, !scenic && camMode !== 'overhead', nearBodies, camera.position, fadeUniforms.uFadeB.value, (o) => o !== dogM.group, (o) => o === humanM.group);
    setWhole(sightline.whole);
    showOutline(sightline.outline, dog.y);
    // Things too small on screen to see, or behind a block, skip their draw call (detailCull.ts). A few
    // frames apart is plenty, unless the camera has jumped or moves fast.
    const camMoved = camera.position.distanceToSquared(culledFrom);
    if (++detailCullFrame % 6 === 0 || camMoved > 1.0) {
      // After a jump, look again next frame: the sun and the districts on show follow a frame behind.
      if (camMoved > 9) detailCullFrame = 5;
      culledFrom.copy(camera.position);
      cullUnseen(cutAmount === 0 && !cutWant, scenic);
    }
    // Fade the embankment a little when the camera dips into the underpass.
    skySys.sky.position.copy(camera.position);
  };
  const sp2 = () => Math.hypot(dog.vx, dog.vz);

  // ---- Resize & loop ----------------------------------------------------------------
  const resize = () => {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    fx.setSize(r.width, r.height);
    camera.aspect = r.width / r.height;
    baseFov = camera.fov = r.width < 600 ? 55 : 45;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();

  let prev = performance.now();
  let onScreen = true;
  let rafId = 0;
  let engaged = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Perf readout (?walktest): frame rate, worst frame, render cost, build time, district.
  const perfEl = new URLSearchParams(location.search).has('walktest') ? document.createElement('pre') : null;
  const perf = { frames: 0, worst: 0, t: 0, worstWindow: 0 };
  if (perfEl) {
    perfEl.className = 'perf';
    perfEl.setAttribute('aria-hidden', 'true');
    host.appendChild(perfEl);
  }
  const perfTick = (frameMs: number, now: number) => {
    if (!perfEl) return;
    perf.frames++;
    perf.worstWindow = Math.max(perf.worstWindow, frameMs);
    if (now - perf.t < 500) return;
    const fps = (perf.frames * 1000) / (now - perf.t || 1);
    perf.worst = perf.worstWindow;
    perf.frames = 0; perf.worstWindow = 0; perf.t = now;
    const i = renderer.info;
    perfEl.textContent = `${fps.toFixed(0)} fps · worst ${perf.worst.toFixed(0)} ms · ${i.render.calls} calls · ${(i.render.triangles / 1000).toFixed(0)}k tris · ${i.memory.geometries} geos · fx ${fx.tier} · build ${buildMs.toFixed(0)} ms · ${level.districtAt(dog.x, dog.z).label} · stream ${streamer.stats.maxSliceMs.toFixed(1)} ms${streamer.busy ? ' …' : ''}`;
  };
  let shadowFrame = 0;
  const loop = (now: number) => {
    const frameMs = now - prev;
    const dt = Math.min(0.05, Math.max(0.001, frameMs / 1000));
    prev = now;
    update(dt);
    shadowFrame = (shadowFrame + 1) & 1;
    if (shadowFrame === 0) renderer.shadowMap.needsUpdate = true;
    fx.render();
    fx.frame(frameMs);
    perfTick(frameMs, now);
    rafId = requestAnimationFrame(loop);
  };
  let contextLost = false;
  let lostOverlay: HTMLElement | null = null;
  const setRunning = () => {
    const run = engaged && onScreen && !document.hidden && !contextLost;
    if (run && !rafId) { prev = performance.now(); rafId = requestAnimationFrame(loop); }
    else if (!run && rafId) { cancelAnimationFrame(rafId); rafId = 0; releaseAll(); }
  };
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    contextLost = true;
    setRunning();
    if (!lostOverlay) {
      lostOverlay = document.createElement('div');
      lostOverlay.className = 'webgl-lost';
      const box = document.createElement('div');
      box.className = 'webgl-lost-box';
      const p = document.createElement('p');
      p.textContent = t('3D view paused while the graphics context resets.');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = t('Reload page');
      btn.addEventListener('click', () => location.reload());
      box.append(p, btn);
      lostOverlay.appendChild(box);
      host.appendChild(lostOverlay);
    }
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    lostOverlay?.remove();
    lostOverlay = null;
    skySys.restore();
    fx.restore();
    fx.render();
    setRunning();
  });
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting || fs.full; setRunning(); }).observe(host);
  document.addEventListener('visibilitychange', setRunning);
  const engage = () => {
    if (audio.on && audio.ctx?.state === 'suspended') void audio.ctx.resume();
    if (!engaged) { engaged = true; setRunning(); }
  };
  host.addEventListener('focus', engage);
  root.addEventListener('pointerdown', engage);

  // Birds need a flap helper.
  birds.forEach((b) => {
    (b as Bird & { wingFlap: (t: number) => void }).wingFlap = (t: number) => {
      b.b.wings.forEach((w, i) => { w.rotation.x = Math.sin(t * 18) * 0.9 * (i ? 1 : -1); });
    };
  });

  if (searchParams.get('sound') === '1' && !audio.on) setSound(true);
  applyNearFade(scene);
  // Open over the beach and fly in to Millie (cinema.ts), unless she starts well inland.
  if (!reducedMotion && !walktest && startDog.z < 30) cinema.startIntro();
  update(1 / 60);
  fx.render();
  await transit.finish();
  if (viaTrain || viaMetro) {
    const fsWanted = searchParams.get('fs');
    restoreFs(fsWanted);
    hud.toast(viaMetro ? 'Up from the metro' : 'Arrived at Estació', fsWanted === 'screen' && canRealFs ? 'Welcome to the 3D seafront! Press any key for fullscreen.' : 'Welcome to the 3D seafront!');
    host.focus({ preventScroll: true });
    if (!walktest) {
      searchParams.delete('via');
      searchParams.delete('sound');
      searchParams.delete('fs');
      const qs = searchParams.toString();
      history.replaceState(null, '', location.pathname + (qs ? `?${qs}` : '') + location.hash);
    }
  }
  if (saved && goals.some((g) => g.done || g.count)) {
    const n = goals.filter((g) => g.done).length;
    hud.toast('Welcome back', `${n}/${goals.length} goals done so far. Progress is saved in this browser; reset it from the goals card (Tab).`, '#1fc9b7', 5);
  }
  prev = performance.now();
  setRunning();
  void options;

  if (walktest) {
    (window as unknown as Record<string, unknown>).__walk = {
      dog, human, leash, level, goals, quest, scene, train: tr,
      get offLeash() { return offLeash; }, cullUnseen, get nearBodies() { return nearBodies; }, get outline() { return sightline.outline; }, ending, goHome, completeGoal, markDone,
      get humanId() { return humanId; },
      get humanModel() { return humanM; },
      i18nMisses: gameTextMisses,
      get dogSwimming() { return dogSwimming; },
      get humanSwimming() { return humanSwimming; },
      plaza,
      get hill() { return hillL.ensure(); },
      get marina() { return marinaL.ensure(); },
      get gorg() { return gorgL.ensure(); },
      get ronda() { return rondaL.ensure(); },
      get fabrica() { return fabricaL.ensure(); },
      get santpau() { return santpauL.ensure(); },
      get strays() { return straysL.ensure(); },
      get pepVentura() { return pepVenturaL.ensure(); },
      get montgat() { return montgatL.ensure(); },
      get farCoast() { return farCoastL.ensure(); },
      townTraffic: traffic.traffic,
      get kickabout() { return marinaL.ensure().debug.kickabout; },
      get swell() { return marinaL.ensure().debug.swell; },
      get trip() { return hillL.ensure().debug.trip; },
      get senglars() { return hillL.ensure().debug.senglars; },
      dimoni: dimoniBoss,
      get castellers() { return plaza.debug.castellers; },
      tabalers,
      furgoneta,
      topple,
      get area() { return goalSys.getArea(); },
      get whirl() { return whirl; },
      get yank() { return yank; },
      get camMode() { return camMode; },
      get sky() { return skySys.getMode(); },
      get bones() { return bones; },
      shutIn: (x: number, z: number, y: number) => shutIn(ground, x, z, y, DOG_R),
      get chase() { return chase; },
      startChase: (kind: ChaseKind) => { chaseCooldown = 0; startChase(kind); },
      feel,
      fishBucket: level.fishBucket,
      gullThreat,
      telegraphs,
      setSky: (mode: 'day' | 'sunset' | 'rain' | 'night') => skySys.applySky(mode),
      /** The hour of the sun, or of the moon at night (sunPath.ts). */
      get hour() { return skySys.getHour(); },
      setHour: (h: number) => skySys.setHour(h),
      /** Ease into a sky, as the buttons do (setSky cuts straight to it). */
      goSky: (mode: 'day' | 'sunset' | 'rain' | 'night') => skySys.go(mode, true),
      /** Show the opening flight or the idle views (walktest starts with neither). */
      cinema: (m: 'intro' | 'scenic') => { cinemaDemo = true; if (m === 'intro') cinema.startIntro(); else cinema.startScenic(); },
      strike: () => skySys.strikeSoon(),
      debug,
      podcast,
      booths: {
        get coriolisFocus() { return panels.coriolisFocus; },
        get stemmaOpen() { return panels.stemmaOpen; },
        get catFocus() { return panels.catFocus; },
        get podOpen() { return panels.podOpen; },
        get leashMirrorActive() { return leashMirrorOn; },
        tofu: arcadeTofu,
        cat: catSim,
        pod: podSim,
        open: (id: 'coriolis' | 'stemma' | 'eat-prey-nap' | 'dopepod' | null) => {
          panels.closeOtherBooths();
          if (id === 'coriolis') panels.toggleCoriolis();
          else if (id === 'stemma') panels.setStemma(true);
          else if (id === 'eat-prey-nap') panels.setCat(true);
          else if (id === 'dopepod') panels.setPod(true);
          else panels.syncPanels();
        },
        pounce: (u?: number, v?: number) => {
          const ms = catSim.getMouseState();
          return panels.triggerCatPounce(u ?? ms.u, v ?? ms.v);
        },
      },
      collide: (p: { x: number; z: number }, r: number, y: number) => collide(p, r, y),
      get sweeper() { return sw; },
      get correfocX() { return cf.x; },
      correfocRing,
      buildMs, streamer, loadStats,
      /** A streamable test district far off the map (x 400–460), to exercise build/bake/unload. */
      addTestDistrict: () => {
        const d: District = {
          id: 'test', label: 'Test district', bounds: { x0: 400, x1: 460, z0: 0, z1: 60 }, root: new THREE.Group(),
          floor: () => GROUND_Y, surface: () => 'paving', built: false, baked: false, state: 'standin',
          build: function* () {
            const builder = new DirectBuilder(0);
            for (let i = 0; i < 400; i++) {
              const h = 1 + Math.random() * 3, x = 401 + Math.random() * 58, z = 1 + Math.random() * 58;
              const col = 0x888888 + (i % 7) * 0x111111;
              builder.addBox(x - 0.5, GROUND_Y, z - 0.5, x + 0.5, GROUND_Y + h, z + 0.5, col);
              level.grid.addBox({ x0: x - 0.5, x1: x + 0.5, z0: z - 0.5, z1: z + 0.5, top: GROUND_Y + h, kind: 'test', district: 'test' });
              if (i % 40 === 39) yield;
            }
            yield* builder.flushSteps(d.root);
          },
          unload: () => {
            freeTree(d.root);
            d.root.clear();
          },
        };
        d.root.name = 'test';
        level.root.add(d.root);
        level.districts.unshift(d);
        return d;
      },
      beachDevils, life, riders,
      get info() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures }; },
      key: (code: string, down: boolean) => (down ? onKey(code) : onKeyUp(code)),
      tick: (frames = 1) => { for (let i = 0; i < frames; i++) update(1 / 60); fx.render(); },
      teleport: (x: number, z: number) => {
        dog.x = x; dog.z = z; dog.y = dogFloor(x, z, 5); dog.vx = dog.vz = dog.vy = 0; dog.onGround = true;
        unseat(); human.x = x - 1.2; human.z = z + 0.5; human.y = humanFloor(human.x, human.z, 5); human.vx = human.vz = 0;
        leash.reset(dog, handXZ());
        camSnap = true;
      },
      render: () => fx.render(),
      /** Post-processing: `tier`, `setTier('high' | 'medium' | 'low' | 'off')`. */
      fx,
      camera,
    };
  }
}
