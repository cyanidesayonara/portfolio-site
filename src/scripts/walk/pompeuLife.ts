/* The cars going round Plaça de Pompeu Fabra (pompeuTraffic.ts), drawn while Millie is near enough to see them. */
import type * as THREE from 'three';
import { makeCar } from './vehicles';
import { outOfVehicle } from './rondaLogic';
import { POMPEU_BOUNDS as B } from './pompeuGeom';
import { RingTraffic } from './pompeuTraffic';

interface P { x: number; z: number }
export interface PompeuLifeCtx {
  scene: THREE.Object3D;
  groundY: number;
  dog: P;
  human?: P;
  walkers: () => readonly P[];
  honk: (at: P) => void;
}

const VIEW = 70;

export function createPompeuLife(ctx: PompeuLifeCtx) {
  const traffic = new RingTraffic();
  const meshes = traffic.cars.map((v, i) => {
    const m = makeCar(v.kind, i * 3 + 4);
    m.visible = false;
    ctx.scene.add(m);
    return m;
  });
  const people: P[] = [];
  return {
    traffic,
    reset: () => traffic.reset(),
    update(dt: number) {
      const { dog, human } = ctx;
      const seen = dog.x > B.x0 - VIEW && dog.x < B.x1 + VIEW && dog.z > B.z0 - VIEW && dog.z < B.z1 + VIEW;
      for (const m of meshes) m.visible = seen;
      if (!seen) return;
      people.length = 0;
      people.push(dog);
      if (human) people.push(human);
      for (const w of ctx.walkers()) if (w.x > B.x0 && w.x < B.x1 && w.z > B.z0 - 2 && w.z < B.z1) people.push(w);
      const loud = traffic.step(dt, people);
      if (loud) ctx.honk(loud);
      traffic.cars.forEach((v, i) => {
        meshes[i].position.set(v.x, ctx.groundY, v.z);
        meshes[i].rotation.y = Math.atan2(-v.dz, v.dx);
        for (const [who, r] of [[dog, 0.3], [human, 0.28]] as const) {
          const to = who && outOfVehicle(v, who, r);
          if (who && to) { who.x = to.x; who.z = to.z; }
        }
      });
    },
  };
}
