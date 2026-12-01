/*
  Stage 1 runtime for /walk?v2: boots the schema-driven TownMapV2 vertical slice
  with collider-bounded free walking, curb step-up, 120 Hz leash physics,
  follow/street cameras, and ?walktest telemetry.
*/
import * as THREE from 'three';
import { createSkySystem } from '../sky';
import { Hud } from '../hud';
import { Leash, applyTug, capStretch } from '../leash';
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
import { VERTICAL_SLICE_V2 } from './verticalSlice';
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

  const t0 = performance.now();
  const built = buildTownMapV2(scene, VERTICAL_SLICE_V2);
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
  const hud = new Hud(host);
  const minimap = new MinimapV2(host, built.map);

  const spawn = built.map.districts[0].anchors.find((a) => a.kind === 'spawn') ?? { x: 0, z: -16 };
  const startY = sampleFloorV2(built.map, spawn.x, spawn.z, built.map.manifest.groundY);

  const dogM: DogModel = makeDog(MILLIE);
  scene.add(collapseRig(dogM.group));
  const dogShadow = blobShadow(0.45);
  scene.add(dogShadow);

  const humanM: PersonModel = makePerson(HUMAN_LOOK);
  scene.add(collapseRig(humanM.group));
  const humanShadow = blobShadow(0.4);
  scene.add(humanShadow);

  const dog = {
    x: spawn.x, y: startY, z: spawn.z + 0.5, vx: 0, vz: 0, vy: 0,
    heading: -Math.PI / 2, onGround: true, speed: 0,
  };
  const human = {
    x: spawn.x + 0.7, y: startY, z: spawn.z + 2.2, vx: 0, vz: 0,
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

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { setActive(false); return; }
    if (!active && !walktest) return;
    if (e.code === 'KeyM') { minimap.toggle(); return; }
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
    dog.x = spawn.x; dog.z = spawn.z + 0.5; dog.y = startY; dog.vx = 0; dog.vz = 0;
    human.x = spawn.x + 0.7; human.z = spawn.z + 2.2; human.y = startY;
    leash.reset(dog, human);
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

  // Hide v1 loading overlay if present
  const loadingEl = host.querySelector<HTMLElement>('.loading');
  if (loadingEl) loadingEl.classList.add('done');

  const perfEl = document.createElement('div');
  if (walktest) {
    perfEl.className = 'perf';
    host.appendChild(perfEl);
  }

  let time = 0;
  let stepCount = 0;

  const stepPhysics = (dt: number) => {
    time += dt;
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

    const targetSpeed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN : WALK;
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

    // Human follows Millie comfortably outside tight leash slack
    const hdx = dog.x - human.x;
    const hdz = dog.z - human.z;
    const dist = Math.hypot(hdx, hdz);
    if (dist > 2.4) {
      const sp = Math.min(HUMAN_WALK, (dist - 2.4) * 1.8);
      human.x += (hdx / dist) * sp * dt;
      human.z += (hdz / dist) * sp * dt;
      human.heading = angLerp(human.heading, Math.atan2(hdz, hdx), Math.min(1, 8 * dt));
    }
    collideFreeWalkV2(built.grid, built.map, human, HUMAN_R, human.y, STEP_UP);
    human.y = sampleFloorV2(built.map, human.x, human.z, human.y);

    // 120 Hz Verlet leash
    const subDt = dt / 2;
    for (let k = 0; k < 2; k++) {
      leash.step(dog, human, [], subDt);
      applyTug(leash, dog, human, {
        dogMass: 1, humanMass: 4, dogPulling: len > 0, planted: false, dt: subDt, poles: [],
      });
      capStretch(leash, dog, human, 1, 4);
    }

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

    // Update rope tube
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
      map: built.map,
      camera,
      hud,
      key: (code: string, down: boolean) => { if (down) keys.add(code); else keys.delete(code); },
      tick: (frames: number) => {
        for (let i = 0; i < frames; i++) stepPhysics(1 / 60);
        renderFrame(1 / 60);
      },
      teleport: (x: number, z: number) => {
        const y = sampleFloorV2(built.map, x, z, dog.y);
        dog.x = x; dog.z = z; dog.y = y; dog.vx = 0; dog.vz = 0;
        human.x = x + 0.7; human.z = z + 1.8; human.y = y;
        leash.reset(dog, human);
        camPos.set(x, y + 8.5, z + 11.5);
        camLook.set(x, y + 0.6, z - 2.0);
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
