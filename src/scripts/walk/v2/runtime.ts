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
import { followRecenterRate, easeYawToward } from '../camera';
import { makeDog, makePerson, blobShadow, MILLIE, HUMAN_LOOK, type DogModel, type PersonModel } from '../models';
import { collapseRig } from '../bake';
import { Streamer } from '../world';
import { applyNearFade, fadeUniforms } from '../fade';
import { trackVisibleViewport } from '../../viewport';
import type { WalkOptions } from '../game3d';
import { buildTownMapV2 } from './builder';
import { MinimapV2 } from './minimapV2';
import { TOWN_MAP_V2 } from './mapData';
import {
  BOOTH_HREFS, METRO_STATIONS_V2, findAnchorV2, nearestAnchorV2, v2DistrictToArea,
} from './anchors';
import { collideFreeWalkV2, sampleFloorV2, sampleSurfaceV2 } from './worldPhysics';

type CamMode = 'street' | 'follow';

const DOG_R = 0.3;
const HUMAN_R = 0.3;
const WALK = 3.0;
const RUN = 5.6;
const HUMAN_WALK = 1.45;
const STEP_UP = 0.35;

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

  skySys.bindTargets({
    waterMat: built.waterMat,
    lampGlass: [],
    litWindowMat: new THREE.MeshStandardMaterial({ color: 0xffd27a }),
    underpassLight: new THREE.PointLight(0xffd27a, 0, 12),
    wetMats: [],
    phoneScreen: null,
    riderLights: [],
  });

  const streamer = new Streamer(built.districts, built.grid);
  const audio = new WalkAudio();
  const hud = new Hud(host);
  const minimap = new MinimapV2(host, built.map);

  let bones = 0;
  let marked = 0;
  const saving = !walktest || searchParams.has('walksave');
  const goalSys = createGoalSystem({
    hud,
    audio,
    saving,
    getBones: () => bones,
    addBones: (n) => { bones += n; },
    setBones: (n) => { bones = n; },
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

  const dog = {
    x: startPos.x, y: startY, z: startPos.z + 0.5, vx: 0, vz: 0, vy: 0,
    heading: -Math.PI / 2, onGround: true, speed: 0,
  };
  const human = {
    x: startPos.x + 0.7, y: startY, z: startPos.z + 2.2, vx: 0, vz: 0,
    heading: -Math.PI / 2,
  };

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
  const whirlDet = new WhirlDetector();
  const nearbyPoles = (x: number, z: number, r: number): Obstacle[] =>
    built.grid.circlesNear(x, z, r).filter((c) => c.obstacle).map((c) => c.obstacle!);
  let camMode: CamMode = 'street';
  let camYaw = 0;
  let controlYaw = 0;
  let followDrag = 0;
  const camPos = new THREE.Vector3(dog.x, dog.y + 8, dog.z + 11);
  const camLook = new THREE.Vector3(dog.x, dog.y + 0.6, dog.z);

  const keys = new Set<string>();
  let active = walktest;

  const setActive = (on: boolean) => {
    active = on;
    host.classList.toggle('focused', on);
  };
  setActive(walktest);

  host.addEventListener('pointerdown', () => {
    setActive(true);
    host.focus();
  });

  const teleportTo = (x: number, z: number, yHint?: number) => {
    const y = sampleFloorV2(built.map, x, z, yHint ?? dog.y);
    dog.x = x; dog.z = z; dog.y = y; dog.vx = 0; dog.vz = 0;
    human.x = x + 0.7; human.z = z + 1.8; human.y = y;
    leash.reset(dog, human);
    camPos.set(x, y + 8.5, z + 11.5);
    camLook.set(x, y + 0.6, z - 2.0);
  };

  const triggerBark = () => {
    audio.bark();
    hud.shout('WOOF!', 'plain');
    const church = findAnchorV2(built.map, 'church');
    if (church && Math.hypot(dog.x - church.x, dog.z - church.z) < 18 && dog.y > 8) {
      finishGoal('hill_quests', 3, 'Campanar bell!', 'hill:bell');
    }
  };

  const triggerMark = () => {
    const spots = built.grid.circlesNear(dog.x, dog.z, 2.0);
    const target = spots.find((c) => c.canPee && !c.marked);
    if (!target) return;
    target.marked = true;
    marked++;
    audio.pee();
    hud.shout('MARKED!', 'good');
    goalSys.bumpGoal('mark', marked);
  };

  const triggerInteract = (keyDigit?: number) => {
    const near = nearestAnchorV2(built.map, dog.x, dog.z, ['booth', 'metro', 'station'], 9);
    if (!near) return;
    if (near.kind === 'booth') {
      const href = BOOTH_HREFS[near.id];
      if (href) window.location.href = href;
    } else if (near.kind === 'station') {
      window.location.href = '/?via=train';
    } else if (near.kind === 'metro') {
      if (keyDigit && keyDigit >= 1 && keyDigit <= METRO_STATIONS_V2.length) {
        const dest = METRO_STATIONS_V2[keyDigit - 1];
        const target = findAnchorV2(built.map, dest.id);
        if (target) {
          teleportTo(target.x, target.z - 4, built.map.manifest.groundY);
          hud.toast('Metro L2', dest.label, '#9b2d8f');
        }
      } else {
        window.location.href = '/?via=metro';
      }
    }
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { setActive(false); return; }
    if (!active && !walktest) return;
    if (e.code === 'KeyM') { minimap.toggle(); return; }
    if (e.code === 'Tab') { e.preventDefault(); hud.toggleGoals(); return; }
    if (e.code === 'KeyE') { triggerBark(); return; }
    if (e.code === 'Space') { e.preventDefault(); triggerMark(); return; }
    if (e.code === 'Enter') { triggerInteract(); return; }
    if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') {
      triggerInteract(Number(e.code.slice(-1)));
      return;
    }
    if (e.code === 'KeyC') {
      camMode = camMode === 'street' ? 'follow' : 'street';
      updateCamBtn();
      return;
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  const camBtn = root.querySelector<HTMLButtonElement>('[data-cam]');
  const updateCamBtn = () => {
    if (camBtn) camBtn.textContent = `Cam: ${camMode === 'street' ? 'Street' : 'Follow'}`;
  };
  camBtn?.addEventListener('click', () => {
    camMode = camMode === 'street' ? 'follow' : 'street';
    updateCamBtn();
  });
  updateCamBtn();

  root.querySelector<HTMLButtonElement>('[data-restart]')?.addEventListener('click', () => {
    teleportTo(defaultSpawn.x, defaultSpawn.z + 0.5, built.map.manifest.groundY);
  });

  trackVisibleViewport(root);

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

  const stepPhysics = (dt: number) => {
    stepCount++;

    let ix = 0;
    let iz = 0;
    for (const [k, [dx, dz]] of Object.entries(MOVE)) {
      if (keys.has(k)) { ix += dx; iz += dz; }
    }
    const len = Math.hypot(ix, iz);
    if (len > 0) {
      ix /= len;
      iz /= len;
    }

    const yaw = camMode === 'follow' ? controlYaw : 0;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const wx = ix * c - iz * s;
    const wz = ix * s + iz * c;

    const speedBoost = offLeash ? 1.35 : 1;
    const targetSpeed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN : WALK) * speedBoost;
    const tvx = wx * targetSpeed;
    const tvz = wz * targetSpeed;
    dog.vx += (tvx - dog.vx) * Math.min(1, 14 * dt);
    dog.vz += (tvz - dog.vz) * Math.min(1, 14 * dt);

    dog.x += dog.vx * dt;
    dog.z += dog.vz * dt;
    collideFreeWalkV2(built.grid, built.map, dog, DOG_R, dog.y, STEP_UP);

    const floorY = sampleFloorV2(built.map, dog.x, dog.z, dog.y);
    const surf = sampleSurfaceV2(built.map, dog.x, dog.z, dog.y);
    if (surf === 'water') {
      dog.y += (built.map.manifest.seaLevel - 0.35 - dog.y) * Math.min(1, 10 * dt);
    } else if (floorY > dog.y && floorY - dog.y <= STEP_UP) {
      dog.y = floorY;
    } else {
      dog.y += (floorY - dog.y) * Math.min(1, 16 * dt);
    }

    dog.speed = Math.hypot(dog.vx, dog.vz);
    if (dog.speed > 0.25) {
      const targetHeading = Math.atan2(dog.vz, dog.vx);
      dog.heading = angLerp(dog.heading, targetHeading, Math.min(1, 12 * dt));
    }

    // Check off-leash pipicà zones
    const nearPipica = nearestAnchorV2(built.map, dog.x, dog.z, ['pipica'], 13);
    if (!offLeash && nearPipica && nearPipica.dist < 11) {
      offLeash = true;
      hud.shout('OFF LEASH!', 'good');
    } else if (offLeash && (!nearPipica || nearPipica.dist > 13)) {
      offLeash = false;
      leash.reset(dog, human);
    }

    // Human follows Millie comfortably outside tight leash slack
    const hdx = dog.x - human.x;
    const hdz = dog.z - human.z;
    const dist = Math.hypot(hdx, hdz);
    if (!offLeash && dist > 2.4) {
      const sp = Math.min(HUMAN_WALK, (dist - 2.4) * 1.8);
      human.x += (hdx / dist) * sp * dt;
      human.z += (hdz / dist) * sp * dt;
      human.heading = angLerp(human.heading, Math.atan2(hdz, hdx), Math.min(1, 8 * dt));
    }
    collideFreeWalkV2(built.grid, built.map, human, HUMAN_R, human.y, STEP_UP);
    human.y = sampleFloorV2(built.map, human.x, human.z, human.y);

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
    const lighthouse = findAnchorV2(built.map, 'lighthouse');
    if (lighthouse && Math.hypot(dog.x - lighthouse.x, dog.z - lighthouse.z) < 10) {
      finishGoal('marina_lighthouse', 3, 'Far del Port!', 'marina:lighthouse');
    }
    const mirador = findAnchorV2(built.map, 'mirador');
    if (mirador && Math.hypot(dog.x - mirador.x, dog.z - mirador.z) < 8 && dog.y > 9) {
      finishGoal('hill_quests', 3, 'Mirador!', 'hill:mirador');
    }
    const home = findAnchorV2(built.map, 'home');
    if (home && Math.hypot(dog.x - home.x, dog.z - home.z) < 5 && dog.y > 9) {
      finishGoal('hill_top', 5, 'Home!', 'hill:home');
    }

    // Contextual anchor prompt
    const nearPrompt = nearestAnchorV2(built.map, dog.x, dog.z, ['booth', 'metro', 'station'], 9);
    if (nearPrompt?.kind === 'booth') {
      hud.banner(`[Enter] Visit ${nearPrompt.label}`);
    } else if (nearPrompt?.kind === 'metro') {
      hud.banner('[Enter] Metro to 2D street · [1] Pompeu Fabra [2] Pep Ventura [3] Gorg');
    } else if (nearPrompt?.kind === 'station') {
      hud.banner('[Enter] R1 Train to 2D street');
    } else {
      hud.banner(null);
    }

    hud.update(dt);

    if (camMode === 'follow') {
      const recenter = dog.speed > 0.4 ? followRecenterRate(dog.heading - camYaw) : 0;
      if (recenter > 0) camYaw = angLerp(camYaw, dog.heading + Math.PI / 2, Math.min(1, dt * recenter));
      if (len === 0 || followDrag <= 0) controlYaw = easeYawToward(controlYaw, camYaw, dt * 2.0);
      else controlYaw = easeYawToward(controlYaw, camYaw, dt * 0.6);
    }
  };

  const renderFrame = (dt: number) => {
    dogM.group.position.set(dog.x, dog.y, dog.z);
    dogM.group.rotation.y = -dog.heading + Math.PI / 2;
    dogShadow.position.set(dog.x, dog.y + 0.02, dog.z);

    humanM.group.position.set(human.x, human.y, human.z);
    humanM.group.rotation.y = -human.heading + Math.PI / 2;
    humanShadow.position.set(human.x, human.y + 0.02, human.z);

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

    if (camMode === 'street') {
      camPos.lerp(new THREE.Vector3(dog.x, dog.y + 8.5, dog.z + 11.5), Math.min(1, 8 * dt));
      camLook.lerp(new THREE.Vector3(dog.x, dog.y + 0.6, dog.z - 2.0), Math.min(1, 10 * dt));
    } else {
      const dist = 6.2;
      const desired = new THREE.Vector3(
        dog.x + Math.sin(camYaw) * dist,
        dog.y + 2.9,
        dog.z + Math.cos(camYaw) * dist,
      );
      camPos.lerp(desired, Math.min(1, 10 * dt));
      camLook.lerp(new THREE.Vector3(dog.x, dog.y + 0.9, dog.z), Math.min(1, 12 * dt));
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    fadeUniforms.uFadeA.value.copy(camPos);
    fadeUniforms.uFadeB.value.set(dog.x, dog.y + 0.5, dog.z);
    fadeUniforms.uFadeC.value.set(human.x, human.y, human.z);
    applyNearFade(scene);

    skySys.followTarget(camLook);
    skySys.updateRain(dt, camLook);
    streamer.update(dog.x, dog.z);
    minimap.draw(dog, human, camMode === 'follow' ? camYaw : 0);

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
        collideFreeWalkV2(built.grid, built.map, p, r, y, STEP_UP);
        return p;
      },
      render: () => renderer.render(scene, camera),
      get info() { return renderer.info.render; },
    };
  }

  let prev = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    stepPhysics(dt);
    renderFrame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
