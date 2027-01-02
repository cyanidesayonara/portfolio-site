/*
  Three loose towable props near spawn for the 2c Towing prototype:
  - A cafe chair on La Rambla (light, scrapes & wobbles)
  - A wooden market hand-cart on the promenade (medium, rolls on wheels)
  - A small wooden dinghy at the edge of the sand/shoreline (heavy on sand, glides in water)
*/
import * as THREE from 'three';
import {
  TOW_SPECS,
  createTowBody,
  nearestTowable,
  stepTowBody,
  type DogPuller,
  type TowBody,
  type TowKind,
} from './leashTow';

export interface TowCtx {
  scene: THREE.Scene;
  floor: (x: number, z: number, y: number) => number;
  surface: (x: number, z: number, y: number) => string;
  waterY: number;
  collide: (p: { x: number; z: number }, r: number, feetY: number) => void;
  audio: { click(): void; splash(at?: { x: number; z: number }): void };
}

interface TowVisual {
  body: TowBody;
  group: THREE.Group;
  wheels: THREE.Object3D[];
  hitchY: number;
  hitchFwd: number;
  wasInWater: boolean;
}

function makeChairMesh(): { group: THREE.Group; wheels: THREE.Object3D[]; hitchY: number; hitchFwd: number } {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.45, metalness: 0.4 });
  const slat = new THREE.MeshStandardMaterial({ color: 0xc97b4b, roughness: 0.72 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.44), slat);
  seat.position.y = 0.45;
  seat.castShadow = true;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.42), slat);
  back.position.set(-0.2, 0.68, 0);
  back.castShadow = true;
  g.add(back);
  const legGeo = new THREE.CylinderGeometry(0.018, 0.016, 0.45, 6);
  for (const lx of [-0.18, 0.18]) {
    for (const lz of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(legGeo, metal);
      leg.position.set(lx, 0.225, lz);
      g.add(leg);
    }
  }
  return { group: g, wheels: [], hitchY: 0.46, hitchFwd: 0.22 };
}

function makeCartMesh(): { group: THREE.Group; wheels: THREE.Object3D[]; hitchY: number; hitchFwd: number } {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xb07c4f, roughness: 0.82 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x2e3440, roughness: 0.5, metalness: 0.45 });
  const crate = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.85 });

  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.62), wood);
  bed.position.y = 0.34;
  bed.castShadow = true;
  g.add(bed);

  const sideGeo = new THREE.BoxGeometry(0.95, 0.26, 0.05);
  for (const sz of [-0.285, 0.285]) {
    const s = new THREE.Mesh(sideGeo, wood);
    s.position.set(0, 0.5, sz);
    s.castShadow = true;
    g.add(s);
  }
  const endGeo = new THREE.BoxGeometry(0.05, 0.26, 0.56);
  for (const sx of [-0.45, 0.45]) {
    const e = new THREE.Mesh(endGeo, wood);
    e.position.set(sx, 0.5, 0);
    g.add(e);
  }
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.38), crate);
  cargo.position.set(-0.1, 0.5, 0);
  cargo.castShadow = true;
  g.add(cargo);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), iron);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0.68, 0.42, 0);
  g.add(handle);

  const wheels: THREE.Object3D[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 12);
  wheelGeo.rotateX(Math.PI / 2);
  for (const wz of [-0.34, 0.34]) {
    const w = new THREE.Mesh(wheelGeo, iron);
    w.position.set(-0.08, 0.2, wz);
    w.castShadow = true;
    g.add(w);
    wheels.push(w);
  }
  return { group: g, wheels, hitchY: 0.42, hitchFwd: 0.88 };
}

function makeBoatMesh(): { group: THREE.Group; wheels: THREE.Object3D[]; hitchY: number; hitchFwd: number } {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xeae4d7, roughness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.6 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0xa67346, roughness: 0.8 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.32, 0.92), hullMat);
  hull.position.y = 0.18;
  hull.castShadow = true;
  g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.62, 4), hullMat);
  bow.rotation.set(0, Math.PI / 4, -Math.PI / 2);
  bow.scale.set(1, 1, 0.52);
  bow.position.set(1.06, 0.2, 0);
  bow.castShadow = true;
  g.add(bow);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.07, 0.95), trimMat);
  stripe.position.y = 0.32;
  g.add(stripe);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.82), seatMat);
  bench.position.set(0.05, 0.28, 0);
  g.add(bench);
  return { group: g, wheels: [], hitchY: 0.34, hitchFwd: 1.25 };
}

export function createTowProps(ctx: TowCtx) {
  const root = new THREE.Group();
  root.name = 'tow-props';
  ctx.scene.add(root);

  const specs: { id: string; kind: TowKind; x: number; z: number; heading: number }[] = [
    { id: 'tow-chair', kind: 'chair', x: -7.5, z: 3.6, heading: 0.4 },
    { id: 'tow-cart', kind: 'cart', x: -15.5, z: -1.8, heading: 0 },
    { id: 'tow-boat', kind: 'boat', x: -10.5, z: -27.5, heading: -Math.PI / 2 },
  ];

  const visuals: TowVisual[] = specs.map((s) => {
    const body = createTowBody(s.id, s.kind, s.x, s.z, s.heading);
    const built = s.kind === 'chair' ? makeChairMesh() : s.kind === 'cart' ? makeCartMesh() : makeBoatMesh();
    const fy = ctx.floor(s.x, s.z, 0.5);
    built.group.position.set(s.x, fy, s.z);
    built.group.rotation.y = -s.heading;
    root.add(built.group);
    return { body, ...built, wasInWater: false };
  });

  // Simple tow rope segment from Millie's collar to the hooked prop's hitch point.
  const ropeGeo = new THREE.CylinderGeometry(0.015, 0.015, 1, 6);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe6b85c, roughness: 0.7 });
  const towLine = new THREE.Mesh(ropeGeo, ropeMat);
  towLine.visible = false;
  towLine.frustumCulled = false;
  root.add(towLine);
  const aVec = new THREE.Vector3(), bVec = new THREE.Vector3(), dirVec = new THREE.Vector3(), upVec = new THREE.Vector3(0, 1, 0);

  const active = () => visuals.find((v) => v.body.hooked) ?? null;

  const toggleHook = (x: number, z: number): boolean => {
    const cur = active();
    if (cur) {
      cur.body.hooked = false;
      cur.body.tension = 0;
      ctx.audio.click();
      return true;
    }
    const near = nearestTowable(visuals.map((v) => v.body), x, z);
    if (!near) return false;
    near.hooked = true;
    ctx.audio.click();
    return true;
  };

  const prompt = (x: number, z: number): string | null => {
    if (active()) return 'Unhook';
    const near = nearestTowable(visuals.map((v) => v.body), x, z);
    if (!near) return null;
    return near.kind === 'chair' ? 'Hook chair' : near.kind === 'cart' ? 'Hook cart' : 'Hook boat';
  };

  const reset = () => {
    for (const v of visuals) {
      v.body.x = v.body.startX;
      v.body.z = v.body.startZ;
      v.body.vx = 0;
      v.body.vz = 0;
      v.body.hooked = false;
      v.body.tension = 0;
    }
    towLine.visible = false;
  };

  const update = (dog: DogPuller, collarPos: THREE.Vector3, time: number, dt: number) => {
    let hookedVis: TowVisual | null = null;
    for (const v of visuals) {
      const b = v.body;
      const spec = TOW_SPECS[b.kind];
      const fy = ctx.floor(b.x, b.z, 0.5);
      const inWater = ctx.surface(b.x, b.z, fy) === 'water';
      if (inWater && !v.wasInWater) ctx.audio.splash({ x: b.x, z: b.z });
      v.wasInWater = inWater;

      stepTowBody(b, dog, inWater, dt);
      ctx.collide(b, spec.radius, fy);

      const newFy = ctx.floor(b.x, b.z, 0.5);
      const bob = inWater && b.kind === 'boat' ? Math.sin(time * 2.3 + b.x) * 0.04 : 0;
      const y = inWater && b.kind === 'boat' ? Math.max(newFy, ctx.waterY - 0.1) + bob : newFy;
      const sp = Math.hypot(b.vx, b.vz);
      v.group.position.set(b.x, y, b.z);
      v.group.rotation.y = -b.heading;
      v.group.rotation.z = b.kind === 'chair' && sp > 0.2 ? Math.sin(time * 18) * 0.06 * Math.min(1, sp) : 0;
      for (const w of v.wheels) w.rotation.z -= sp * dt * 4.5;
      if (b.hooked) hookedVis = v;
    }

    if (hookedVis) {
      const b = hookedVis.body;
      const hx = b.x + Math.cos(b.heading) * hookedVis.hitchFwd;
      const hz = b.z + Math.sin(b.heading) * hookedVis.hitchFwd;
      aVec.copy(collarPos);
      bVec.set(hx, hookedVis.group.position.y + hookedVis.hitchY, hz);
      dirVec.subVectors(bVec, aVec);
      const len = dirVec.length();
      if (len > 0.05) {
        towLine.visible = true;
        towLine.position.copy(aVec).addScaledVector(dirVec, 0.5);
        towLine.scale.set(1, len, 1);
        towLine.quaternion.setFromUnitVectors(upVec, dirVec.divideScalar(len));
      } else {
        towLine.visible = false;
      }
    } else {
      towLine.visible = false;
    }
  };

  return { toggleHook, prompt, reset, update, hasHooked: () => active() !== null };
}
