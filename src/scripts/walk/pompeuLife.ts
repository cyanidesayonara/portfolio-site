/* The cars going round Plaça de Pompeu Fabra and down the avenue to the beach (pompeuTraffic.ts), drawn while Millie is near enough to see them. */
import type * as THREE from 'three';
import { makeCar } from './vehicles';
import { outOfVehicle } from './rondaLogic';
import { POMPEU_BOUNDS as B } from './pompeuGeom';
import { RingTraffic, laneDrop } from './pompeuTraffic';
import { PUJOL as A } from './pujolGeom';
import { CAR_PARK } from './seaRoadGeom';

interface P { x: number; z: number; y?: number }
export interface PompeuLifeCtx {
  scene: THREE.Object3D;
  groundY: number;
  dog: P;
  human?: P;
  walkers: () => readonly P[];
  honk: (at: P) => void;
}

const VIEW = 70, FAR = 100;
/** From the lower end of the avenue to the car park by the beach. */
const S = { x0: A.x0, x1: CAR_PARK.x1, z0: CAR_PARK.z0, z1: A.z0 };

export function createPompeuLife(ctx: PompeuLifeCtx) {
  const traffic = new RingTraffic();
  const meshes = traffic.cars.map((v, i) => {
    const m = makeCar(v.kind, i * 3 + 4);
    m.visible = false;
    ctx.scene.add(m);
    return m;
  });
  const people: P[] = [], feet = (p: P): P => ({ x: p.x, z: p.z, y: (p.y ?? ctx.groundY) - ctx.groundY });
  return {
    traffic,
    reset: () => traffic.reset(),
    update(dt: number) {
      const { dog, human } = ctx;
      const near = (p: P, b: { x0: number; x1: number; z0: number; z1: number }, pad: number) => p.x > b.x0 - pad && p.x < b.x1 + pad && p.z > b.z0 - pad && p.z < b.z1 + pad;
      const seen = near(dog, B, VIEW) || near(dog, A, VIEW) || near(dog, S, VIEW);
      for (const m of meshes) m.visible = seen;
      if (!seen) return;
      people.length = 0;
      people.push(feet(dog));
      if (human) people.push(feet(human));
      for (const w of ctx.walkers()) if (near(w, B, 2) || near(w, A, 0) || near(w, S, 0)) people.push(w);
      const loud = traffic.step(dt, people);
      if (loud) ctx.honk(loud);
      traffic.cars.forEach((v, i) => {
        // On the ramp a car tips with the road: read under its front and its back wheels.
        const w = v.half * 0.62, f = laneDrop(v.x + v.dx * w, v.z + v.dz * w), b = laneDrop(v.x - v.dx * w, v.z - v.dz * w);
        meshes[i].position.set(v.x, ctx.groundY - (f + b) / 2, v.z);
        meshes[i].rotation.set(0, Math.atan2(-v.dz, v.dx), Math.atan2(b - f, w * 2), 'YXZ');
        meshes[i].visible = Math.hypot(v.x - dog.x, v.z - dog.z) < FAR;
        for (const [who, r] of [[dog, 0.3], [human, 0.28]] as const) {
          // Whoever is up on the street while the car is down in the tunnel, or the other way round, is out of its way.
          const to = who && Math.abs((who.y ?? ctx.groundY) - ctx.groundY + (f + b) / 2) < 1.3 && outOfVehicle(v, who, r);
          if (who && to) { who.x = to.x; who.z = to.z; }
        }
      });
    },
  };
}
