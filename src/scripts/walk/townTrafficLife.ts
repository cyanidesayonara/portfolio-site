/* The town's cars and buses (townTraffic.ts), drawn while Millie is near enough to see them. */
import type * as THREE from 'three';
import { makeMoving } from './vehicles';
import { SANT_PAU, trafficDrop } from './townRoadsGeom';
import { TownTraffic, outOfVehicle } from './townTraffic';

interface P { x: number; z: number; y?: number }
export interface TownTrafficLifeCtx {
  scene: THREE.Object3D;
  groundY: number;
  dog: P;
  human?: P;
  /** The town's walkers, and whoever else is out in a road just now. */
  walkers: () => readonly P[];
  others: () => readonly P[];
  /** Something is rolling down Carrer de Sant Pau: nobody drives in. */
  santPauShut: () => boolean;
  honk: (at: P) => void;
  /** Dark, or raining: they drive with their lights on. */
  lightsOn: () => boolean;
}

const FAR = 100, NONE: readonly number[] = [], GATE: readonly number[] = [SANT_PAU.gate];

export function createTownTrafficLife(ctx: TownTrafficLifeCtx) {
  const traffic = new TownTraffic();
  const meshes = traffic.cars.map((v, i) => {
    const m = makeMoving(v.kind, i);
    m.group.visible = false;
    ctx.scene.add(m.group);
    return m;
  });
  const people: P[] = [], feet = (p: P): P => ({ x: p.x, z: p.z, y: (p.y ?? ctx.groundY) - ctx.groundY });
  return {
    traffic,
    /** Is nobody driving on the stretch of Carrer de Sant Pau where the bottles roll? */
    santPauClear: () => { const s = SANT_PAU.street; return !traffic.cars.some((v) => v.x > s.x0 && v.x < s.x1 && v.z > s.z0 && v.z < s.z1); },
    reset: () => traffic.reset(),
    update(dt: number) {
      const { dog, human } = ctx;
      people.length = 0;
      people.push(feet(dog));
      if (human) people.push(feet(human));
      people.push(...ctx.walkers(), ...ctx.others());
      const loud = traffic.step(dt, people, ctx.santPauShut() ? GATE : NONE);
      if (loud && Math.hypot(loud.x - dog.x, loud.z - dog.z) < FAR) ctx.honk(loud);
      const lit = ctx.lightsOn();
      traffic.cars.forEach((v, i) => {
        const { group: m, lights } = meshes[i];
        m.visible = Math.hypot(v.x - dog.x, v.z - dog.z) < FAR;
        if (!m.visible) return;
        lights.visible = lit;
        // On the way down to the beach or the harbor a car tips with the road: read under its front and its back wheels.
        const w = v.half * 0.62, f = trafficDrop(v.x + v.dx * w, v.z + v.dz * w, v.dz), b = trafficDrop(v.x - v.dx * w, v.z - v.dz * w, v.dz);
        m.position.set(v.x, ctx.groundY - (f + b) / 2, v.z);
        m.rotation.set(0, Math.atan2(-v.dz, v.dx), Math.atan2(b - f, w * 2), 'YXZ');
        for (const [who, r] of [[dog, 0.3], [human, 0.28]] as const) {
          // Whoever is up on the street while the car is down in the tunnel, or the other way round, is out of its way.
          const to = who && Math.abs((who.y ?? ctx.groundY) - ctx.groundY + (f + b) / 2) < 1.3 && outOfVehicle(v, who, r);
          if (who && to) { who.x = to.x; who.z = to.z; }
        }
      });
    },
  };
}
